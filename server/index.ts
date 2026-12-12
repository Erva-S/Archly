import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { z } from "zod";
import { env, has } from "./lib/env";
import { HttpError, requireAdmin } from "./lib/supabaseAdmin";
import { requireUser, type AuthedRequest } from "./lib/auth";
import { getRepo, listRepos, parseFullName } from "./lib/github";
import { indexRepository } from "./lib/indexRepo";
import { impactFor, isEntryPointHint } from "./lib/impact";
import { answerQuestion, generateDocs, riskNotes, type ContextFile } from "./lib/gemini";
import { selectContext, type IndexedFile } from "./lib/retrieval";

const app = express();
app.use(cors({ origin: env.clientOrigin, credentials: false }));
app.use(express.json({ limit: "1mb" }));

/* ------------------------------------------------------------------ */
/* health                                                              */
/* ------------------------------------------------------------------ */

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, github: has.github, gemini: has.gemini });
});

/* ------------------------------------------------------------------ */
/* github                                                              */
/* ------------------------------------------------------------------ */

app.get("/api/github/repos", requireUser, async (_req, res, next) => {
  try {
    res.json(await listRepos());
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* repositories                                                        */
/* ------------------------------------------------------------------ */

app.get("/api/repos", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const db = requireAdmin();
    const { data, error } = await db
      .from("repos")
      .select("*")
      .eq("user_id", req.userId)
      .order("created_at", { ascending: false });
    if (error) throw new HttpError(500, error.message);
    res.json(data ?? []);
  } catch (err) {
    next(err);
  }
});

const importSchema = z.object({
  full_name: z.string().min(3).max(200).regex(/^[\w.-]+\/[\w.-]+$/),
});

app.post("/api/repos", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const { full_name } = importSchema.parse(req.body);
    parseFullName(full_name);

    const db = requireAdmin();
    const meta = await getRepo(full_name);

    const { data: existing } = await db
      .from("repos")
      .select("*")
      .eq("user_id", req.userId)
      .eq("full_name", meta.full_name)
      .maybeSingle();

    if (existing) {
      res.json(existing);
      if (existing.status !== "ready" && existing.status !== "indexing") {
        void indexRepository(existing.id, meta.full_name, meta.default_branch);
      }
      return;
    }

    const { data, error } = await db
      .from("repos")
      .insert({
        user_id: req.userId,
        full_name: meta.full_name,
        description: meta.description,
        default_branch: meta.default_branch,
        status: "pending",
      })
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);

    void indexRepository(data.id, meta.full_name, meta.default_branch);
    res.status(201).json(data);
  } catch (err) {
    next(err);
  }
});

async function ownRepo(userId: string, repoId: string) {
  const db = requireAdmin();
  const { data, error } = await db
    .from("repos")
    .select("*")
    .eq("id", repoId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!data) throw new HttpError(404, "Repository not found.");
  return data;
}

app.get("/api/repos/:id", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    res.json(await ownRepo(req.userId!, req.params.id));
  } catch (err) {
    next(err);
  }
});

app.get("/api/repos/:id/status", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const repo = await ownRepo(req.userId!, req.params.id);
    res.json({ status: repo.status, file_count: repo.file_count, error: repo.error });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/repos/:id", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    await ownRepo(req.userId!, req.params.id);
    const db = requireAdmin();
    const { error } = await db.from("repos").delete().eq("id", req.params.id);
    if (error) throw new HttpError(500, error.message);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

app.get("/api/repos/:id/files", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    await ownRepo(req.userId!, req.params.id);
    const db = requireAdmin();
    const { data, error } = await db
      .from("repo_files")
      .select("path, language, size, imports")
      .eq("repo_id", req.params.id)
      .order("path");
    if (error) throw new HttpError(500, error.message);
    res.json(data ?? []);
  } catch (err) {
    next(err);
  }
});

app.get("/api/repos/:id/graph", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    await ownRepo(req.userId!, req.params.id);
    const db = requireAdmin();
    const [files, edges] = await Promise.all([
      db
        .from("repo_files")
        .select("path, language")
        .eq("repo_id", req.params.id)
        .order("path"),
      db
        .from("repo_edges")
        .select("from_path, to_path, resolved")
        .eq("repo_id", req.params.id),
    ]);
    if (files.error) throw new HttpError(500, files.error.message);
    if (edges.error) throw new HttpError(500, edges.error.message);

    res.json({
      nodes: files.data ?? [],
      edges: (edges.data ?? []).map((e) => ({
        from: e.from_path,
        to: e.to_path,
        resolved: e.resolved,
      })),
    });
  } catch (err) {
    next(err);
  }
});

app.get("/api/repos/:id/file", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const path = z.string().min(1).parse(req.query.path);
    await ownRepo(req.userId!, req.params.id);
    const db = requireAdmin();
    const { data, error } = await db
      .from("repo_files")
      .select("path, content")
      .eq("repo_id", req.params.id)
      .eq("path", path)
      .maybeSingle();
    if (error) throw new HttpError(500, error.message);
    if (!data) throw new HttpError(404, "That file is not in the index.");
    res.json({ path: data.path, content: data.content ?? "" });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* assistant                                                           */
/* ------------------------------------------------------------------ */

const askSchema = z.object({ question: z.string().min(3).max(1000) });

app.post("/api/repos/:id/ask", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const { question } = askSchema.parse(req.body);
    const repo = await ownRepo(req.userId!, req.params.id);
    if (repo.status !== "ready") {
      throw new HttpError(409, "This repository is still being indexed.");
    }
    if (!has.gemini) {
      throw new HttpError(
        503,
        "GEMINI_API_KEY is not configured on the server, so the assistant is unavailable.",
      );
    }

    const db = requireAdmin();
    const { data, error } = await db
      .from("repo_files")
      .select("path, content, language, embedding")
      .eq("repo_id", repo.id);
    if (error) throw new HttpError(500, error.message);

    const files: IndexedFile[] = (data ?? []).map((f) => ({
      path: f.path,
      content: f.content,
      language: f.language,
      embedding: f.embedding,
    }));

    const context = await selectContext(question, files);
    const raw = await answerQuestion(repo.full_name, question, context);

    // Citations are validated against the excerpts we actually supplied, so a
    // hallucinated path can never reach the UI.
    const allowed = new Set(context.map((c) => c.path));
    const citations = raw.citations
      .filter((c) => c && typeof c.path === "string" && allowed.has(c.path))
      .map((c) => ({
        path: c.path,
        start_line: typeof c.start_line === "number" ? c.start_line : null,
        end_line: typeof c.end_line === "number" ? c.end_line : null,
      }));

    res.json({
      answer: raw.answer,
      citations,
      grounded: citations.length > 0,
      model: env.geminiModel,
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* impact                                                              */
/* ------------------------------------------------------------------ */

app.get("/api/repos/:id/impact", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const path = z.string().min(1).parse(req.query.path);
    const repo = await ownRepo(req.userId!, req.params.id);
    const db = requireAdmin();

    const [edgesRes, filesRes] = await Promise.all([
      db.from("repo_edges").select("from_path, to_path").eq("repo_id", repo.id),
      db.from("repo_files").select("path").eq("repo_id", repo.id),
    ]);
    if (edgesRes.error) throw new HttpError(500, edgesRes.error.message);
    if (filesRes.error) throw new HttpError(500, filesRes.error.message);

    const paths = (filesRes.data ?? []).map((f) => f.path);
    if (!paths.includes(path)) throw new HttpError(404, "That file is not in the index.");

    const edges = (edgesRes.data ?? []).map((e) => ({
      from_path: e.from_path,
      to_path: e.to_path,
    }));

    const result = impactFor(path, edges, paths);

    // Deterministic risk hints, derived from the graph — not model output.
    const risks: string[] = [];
    if (result.direct.length > 0) {
      risks.push(
        `${result.direct.length} file${result.direct.length === 1 ? "" : "s"} import this directly and must be re-checked.`,
      );
    }
    if (result.indirect.length > 0) {
      risks.push(
        `${result.indirect.length} more file${result.indirect.length === 1 ? "" : "s"} depend on it transitively.`,
      );
    }
    if (result.tests.length === 0) {
      risks.push("No related test files were found for this dependency chain.");
    }
    if (result.routes.length > 0) {
      risks.push(
        `${result.routes.length} route file${result.routes.length === 1 ? "" : "s"} may change behaviour.`,
      );
    }
    if (isEntryPointHint(path)) {
      risks.push("This looks like an entry point, so a change affects startup.");
    }

    const aiNotes = await riskNotes(path, result.direct, result.indirect, result.tests);

    res.json({
      file: path,
      direct: result.direct,
      indirect: result.indirect,
      tests: result.tests,
      routes: result.routes,
      risks,
      ai_notes: aiNotes,
    });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* documentation                                                       */
/* ------------------------------------------------------------------ */

app.get("/api/repos/:id/docs", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    await ownRepo(req.userId!, req.params.id);
    const db = requireAdmin();
    const { data, error } = await db
      .from("repo_docs")
      .select("title, sections, generated_at")
      .eq("repo_id", req.params.id)
      .maybeSingle();
    if (error) throw new HttpError(500, error.message);
    res.json(data ?? null);
  } catch (err) {
    next(err);
  }
});

app.post("/api/repos/:id/docs", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const repo = await ownRepo(req.userId!, req.params.id);
    if (repo.status !== "ready") {
      throw new HttpError(409, "This repository is still being indexed.");
    }
    if (!has.gemini) {
      throw new HttpError(
        503,
        "GEMINI_API_KEY is not configured on the server, so docs cannot be generated.",
      );
    }

    const db = requireAdmin();
    const { data, error } = await db
      .from("repo_files")
      .select("path, content, language")
      .eq("repo_id", repo.id);
    if (error) throw new HttpError(500, error.message);

    const edgesRes = await db
      .from("repo_edges")
      .select("from_path, to_path")
      .eq("repo_id", repo.id);

    const inbound = new Map<string, number>();
    for (const e of edgesRes.data ?? []) {
      inbound.set(e.to_path, (inbound.get(e.to_path) ?? 0) + 1);
    }
    const keyModules = [...inbound.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([p, n]) => `${p} (${n} dependents)`);

    const topDirs = new Map<string, number>();
    for (const f of data ?? []) {
      const dir = f.path.includes("/") ? f.path.split("/")[0] : ".";
      topDirs.set(dir, (topDirs.get(dir) ?? 0) + 1);
    }

    const facts = [
      `Repository: ${repo.full_name}`,
      `Default branch: ${repo.default_branch}`,
      `Indexed files: ${repo.file_count}`,
      `Languages: ${Object.entries(repo.languages ?? {})
        .map(([k, v]) => `${k} (${v})`)
        .join(", ") || "unknown"}`,
      `Detected stack: ${(repo.stack ?? []).join(", ") || "unknown"}`,
      `Entry points: ${(repo.entry_points ?? []).join(", ") || "none detected"}`,
      `Top-level directories: ${[...topDirs.entries()]
        .map(([d, n]) => `${d}/ (${n} files)`)
        .join(", ")}`,
      `Most depended-on modules: ${keyModules.join(", ") || "none"}`,
    ].join("\n");

    const candidates: IndexedFile[] = (data ?? [])
      .filter((f) => f.content)
      .map((f) => ({
        path: f.path,
        content: f.content,
        language: f.language,
        embedding: null,
      }));

    // Feed the model the most structurally important files.
    const context: ContextFile[] = candidates
      .sort(
        (a, b) => (inbound.get(b.path) ?? 0) - (inbound.get(a.path) ?? 0),
      )
      .slice(0, 8)
      .map((f) => ({
        path: f.path,
        content: (f.content ?? "").slice(0, 5000),
        startLine: 1,
        endLine: Math.min((f.content ?? "").split("\n").length, 400),
      }));

    const doc = await generateDocs(
      repo.full_name,
      repo.description ?? "",
      facts,
      context,
    );

    const generatedAt = new Date().toISOString();
    const { error: upsertError } = await db.from("repo_docs").upsert({
      repo_id: repo.id,
      title: doc.title,
      sections: doc.sections,
      generated_at: generatedAt,
    });
    if (upsertError) throw new HttpError(500, upsertError.message);

    res.json({ title: doc.title, sections: doc.sections, generated_at: generatedAt });
  } catch (err) {
    next(err);
  }
});

/* ------------------------------------------------------------------ */
/* errors                                                              */
/* ------------------------------------------------------------------ */

app.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? "Invalid request." });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : "Unexpected server error.";
  console.error("[archly]", message);
  res.status(500).json({ error: message });
});

app.listen(env.port, () => {
  console.log(`Archly API listening on http://localhost:${env.port}`);
  console.log(
    `  supabase: ${has.supabase ? "ok" : "missing"} · github: ${has.github ? "ok" : "missing"} · gemini: ${has.gemini ? "ok" : "missing"}`,
  );
});
