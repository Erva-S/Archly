import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import crypto from "node:crypto";
import { waitUntil } from "@vercel/functions";
import { z } from "zod";
import { env, has } from "./lib/env.js";
import { HttpError, requireAdmin } from "./lib/supabaseAdmin.js";
import { requireUser, type AuthedRequest } from "./lib/auth.js";
import {
  decryptSecret,
  encryptSecret,
  signOAuthState,
  verifyOAuthState,
} from "./lib/crypto.js";
import {
  getConnectedRepo,
  listUserGithubRepos,
  parseGithubUrl,
  validateAndGetPublicRepo,
  type GhRepoMeta,
} from "./lib/github.js";
import { indexRepository } from "./lib/indexRepo.js";
import { impactFor, isEntryPointHint } from "./lib/impact.js";
import { answerQuestion, generateDocs, riskNotes, type ContextFile } from "./lib/gemini.js";
import { selectContext, type IndexedFile } from "./lib/retrieval.js";

const allowedOrigins = new Set(
  [
    env.clientOrigin,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : "",
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "",
  ]
    .filter(Boolean)
    .map((u) => u.replace(/\/+$/, "")),
);

const app = express();
app.set("trust proxy", true);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || allowedOrigins.has(origin.replace(/\/+$/, ""))) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    credentials: false,
  }),
);
app.use(express.json({ limit: "1mb" }));

function runInBackground(task: Promise<unknown>) {
  if (process.env.VERCEL) {
    waitUntil(task);
  } else {
    void task;
  }
}

function requestOrigin(req: Request): string {
  if (process.env.VERCEL) {
    const protoHeader = req.headers["x-forwarded-proto"];
    const hostHeader = req.headers["x-forwarded-host"] ?? req.headers.host;
    const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader || "https";
    const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
    if (host) return `${proto}://${host}`;
  }
  return env.clientOrigin.replace(/\/+$/, "");
}

/* ------------------------------------------------------------------ */
/* health                                                              */
/* ------------------------------------------------------------------ */

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    github: has.github,
    githubOAuth: has.githubOAuth,
    gemini: has.gemini,
  });
});

/* ------------------------------------------------------------------ */
/* github connection & oauth                                           */
/* ------------------------------------------------------------------ */

function oauthRedirectUri(req: Request) {
  return (
    env.githubOAuthRedirectUri ||
    `${requestOrigin(req)}/api/github/oauth/callback`
  );
}

async function getUserGithubConnection(userId: string) {
  const db = requireAdmin();
  const { data, error } = await db
    .from("github_connections")
    .select(
      "user_id, github_user_id, github_login, avatar_url, access_token_enc, scopes, has_private_scope, connected_at",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new HttpError(500, error.message);
  return data;
}

app.get("/api/github/connection", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const conn = await getUserGithubConnection(req.userId!);
    res.json({
      oauthConfigured: has.githubOAuth,
      connected: Boolean(conn),
      connection: conn
        ? {
            github_login: conn.github_login,
            avatar_url: conn.avatar_url,
            scopes: conn.scopes,
            has_private_scope: conn.has_private_scope,
            connected_at: conn.connected_at,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/github/connection", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const db = requireAdmin();
    const { error } = await db
      .from("github_connections")
      .delete()
      .eq("user_id", req.userId!);
    if (error) throw new HttpError(500, error.message);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const tokenConnectSchema = z.object({
  token: z.string().trim().min(10, "Enter a valid GitHub Personal Access Token."),
});

app.post("/api/github/token", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const { token } = tokenConnectSchema.parse(req.body ?? {});

    const ghUserRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "archly",
      },
    });

    if (ghUserRes.status === 401 || ghUserRes.status === 403) {
      throw new HttpError(
        401,
        "GitHub rejected this token. Check that it is active and not expired.",
      );
    }
    if (!ghUserRes.ok) {
      throw new HttpError(502, `Could not verify token with GitHub (${ghUserRes.status}).`);
    }

    const ghUser = (await ghUserRes.json()) as {
      id: number;
      login: string;
      avatar_url?: string;
    };

    const scopesHeader = ghUserRes.headers.get("x-oauth-scopes") ?? "";
    const granted = scopesHeader
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    let hasPrivateScope = granted.includes("repo");

    // Fine-grained PATs omit x-oauth-scopes; probe /user/repos?visibility=private.
    if (!hasPrivateScope && granted.length === 0) {
      const privRes = await fetch(
        "https://api.github.com/user/repos?visibility=private&per_page=1",
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "archly",
          },
        },
      );
      if (privRes.ok) {
        const privRepos = (await privRes.json()) as unknown[];
        hasPrivateScope = Array.isArray(privRepos) && privRepos.length > 0;
      }
    }

    const db = requireAdmin();
    const now = new Date().toISOString();
    const { error } = await db.from("github_connections").upsert({
      user_id: req.userId!,
      github_user_id: ghUser.id,
      github_login: ghUser.login,
      avatar_url: ghUser.avatar_url ?? null,
      access_token_enc: encryptSecret(token),
      scopes: scopesHeader || (hasPrivateScope ? "repo" : "public_repo"),
      has_private_scope: hasPrivateScope,
      updated_at: now,
    });
    if (error) throw new HttpError(500, error.message);

    res.json({
      oauthConfigured: has.githubOAuth,
      connected: true,
      connection: {
        github_login: ghUser.login,
        avatar_url: ghUser.avatar_url ?? null,
        scopes: scopesHeader || (hasPrivateScope ? "repo" : "public_repo"),
        has_private_scope: hasPrivateScope,
        connected_at: now,
      },
    });
  } catch (err) {
    next(err);
  }
});

const oauthStartSchema = z.object({
  include_private: z.boolean().optional().default(false),
});

app.post("/api/github/oauth/start", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    if (!has.githubOAuth) {
      throw new HttpError(
        503,
        "GitHub OAuth is not configured on the server. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in .env.",
      );
    }
    const { include_private } = oauthStartSchema.parse(req.body ?? {});
    const state = signOAuthState({
      userId: req.userId!,
      includePrivate: include_private,
      exp: Date.now() + 10 * 60_000,
      nonce: crypto.randomBytes(12).toString("hex"),
    });

    const params = new URLSearchParams({
      client_id: env.githubClientId,
      redirect_uri: oauthRedirectUri(req),
      scope: include_private ? "repo read:user" : "read:user public_repo",
      state,
    });

    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  } catch (err) {
    next(err);
  }
});

app.get("/api/github/oauth/callback", async (req, res) => {
  const clientBase = requestOrigin(req);
  const failRedirect = (reason: string) =>
    res.redirect(`${clientBase}/app/import?github_error=${encodeURIComponent(reason)}`);

  try {
    const oauthErr = typeof req.query.error === "string" ? req.query.error : "";
    if (oauthErr) {
      const desc =
        typeof req.query.error_description === "string"
          ? req.query.error_description
          : oauthErr;
      failRedirect(desc);
      return;
    }

    const code = typeof req.query.code === "string" ? req.query.code : "";
    const stateRaw = typeof req.query.state === "string" ? req.query.state : "";
    if (!code || !stateRaw) {
      failRedirect("Missing GitHub authorization code.");
      return;
    }

    const state = verifyOAuthState(stateRaw);
    if (!state) {
      failRedirect("GitHub authorization state expired or is invalid. Please try again.");
      return;
    }

    if (!has.githubOAuth) {
      failRedirect("GitHub OAuth is not configured on the server.");
      return;
    }

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "archly",
      },
      body: JSON.stringify({
        client_id: env.githubClientId,
        client_secret: env.githubClientSecret,
        code,
        redirect_uri: oauthRedirectUri(req),
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      scope?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      failRedirect(
        tokenJson.error_description ||
          tokenJson.error ||
          "Could not complete GitHub authorization.",
      );
      return;
    }

    const ghUserRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "archly",
      },
    });
    if (!ghUserRes.ok) {
      failRedirect("Could not read your GitHub profile.");
      return;
    }

    const ghUser = (await ghUserRes.json()) as {
      id: number;
      login: string;
      avatar_url?: string;
    };

    const scopes = tokenJson.scope ?? "";
    const granted = scopes.split(/[,\s]+/).filter(Boolean);
    const hasPrivateScope = granted.includes("repo");

    const db = requireAdmin();
    const { error } = await db.from("github_connections").upsert({
      user_id: state.userId,
      github_user_id: ghUser.id,
      github_login: ghUser.login,
      avatar_url: ghUser.avatar_url ?? null,
      access_token_enc: encryptSecret(tokenJson.access_token),
      scopes,
      has_private_scope: hasPrivateScope,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      failRedirect("Could not save GitHub connection.");
      return;
    }

    res.redirect(`${clientBase}/app/import?github=connected`);
  } catch {
    failRedirect("Unexpected error during GitHub authorization.");
  }
});

app.get("/api/github/repos", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const conn = await getUserGithubConnection(req.userId!);
    if (!conn) {
      throw new HttpError(401, "Connect your GitHub account to view your repositories.");
    }

    const userToken = decryptSecret(conn.access_token_enc);
    try {
      res.json(await listUserGithubRepos(userToken, Boolean(conn.has_private_scope)));
    } catch (err) {
      if (err instanceof HttpError && err.status === 401) {
        const db = requireAdmin();
        await db.from("github_connections").delete().eq("user_id", req.userId!);
      }
      throw err;
    }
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

const importSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("public_url"),
    url: z.string().min(1).max(500),
    reanalyze: z.boolean().optional(),
  }),
  z.object({
    source: z.literal("github_oauth"),
    full_name: z.string().min(3).max(200).regex(/^[\w.-]+\/[\w.-]+$/),
    reanalyze: z.boolean().optional(),
  }),
]);

app.post("/api/repos", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const body = importSchema.parse(req.body);
    const db = requireAdmin();

    let meta: GhRepoMeta;
    let indexToken: string | undefined;

    if (body.source === "public_url") {
      const { owner, name } = parseGithubUrl(body.url);
      meta = await validateAndGetPublicRepo(owner, name);
      indexToken = env.githubToken || undefined;
    } else {
      const conn = await getUserGithubConnection(req.userId!);
      if (!conn) {
        throw new HttpError(
          401,
          "Connect your GitHub account to import repositories from your account.",
        );
      }
      const userToken = decryptSecret(conn.access_token_enc);
      meta = await getConnectedRepo(
        body.full_name,
        userToken,
        Boolean(conn.has_private_scope),
      );
      indexToken = userToken;
    }

    const visibility = meta.private ? "private" : "public";

    const { data: existing } = await db
      .from("repos")
      .select("*")
      .eq("user_id", req.userId)
      .eq("full_name", meta.full_name)
      .maybeSingle();

    if (existing) {
      if (existing.status === "indexing") {
        res.json(existing);
        return;
      }
      if (
        existing.status === "ready" &&
        !body.reanalyze &&
        existing.commit_sha === meta.commit_sha
      ) {
        res.json(existing);
        return;
      }

      const { data: updated, error: updateErr } = await db
        .from("repos")
        .update({
          owner: meta.owner,
          name: meta.name,
          description: meta.description,
          default_branch: meta.default_branch,
          commit_sha: meta.commit_sha,
          visibility,
          import_source: body.source,
          status: "pending",
          error: null,
        })
        .eq("id", existing.id)
        .select("*")
        .single();

      if (updateErr) throw new HttpError(500, updateErr.message);

      runInBackground(
        indexRepository({
          repoId: updated.id,
          fullName: meta.full_name,
          refOrSha: meta.commit_sha,
          isPrivate: meta.private,
          token: indexToken,
        }),
      );
      res.json(updated);
      return;
    }

    const { data, error } = await db
      .from("repos")
      .insert({
        user_id: req.userId,
        owner: meta.owner,
        name: meta.name,
        full_name: meta.full_name,
        description: meta.description,
        default_branch: meta.default_branch,
        commit_sha: meta.commit_sha,
        visibility,
        import_source: body.source,
        status: "pending",
      })
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);

    runInBackground(
      indexRepository({
        repoId: data.id,
        fullName: meta.full_name,
        refOrSha: meta.commit_sha,
        isPrivate: meta.private,
        token: indexToken,
      }),
    );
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

app.post("/api/repos/:id/reanalyze", requireUser, async (req: AuthedRequest, res, next) => {
  try {
    const repo = await ownRepo(req.userId!, req.params.id);
    if (repo.status === "indexing") {
      res.json(repo);
      return;
    }

    let meta: GhRepoMeta;
    let indexToken: string | undefined;

    if (repo.import_source === "github_oauth") {
      const conn = await getUserGithubConnection(req.userId!);
      if (!conn) {
        throw new HttpError(
          401,
          "Connect your GitHub account to re-analyse this repository.",
        );
      }
      const userToken = decryptSecret(conn.access_token_enc);
      meta = await getConnectedRepo(
        repo.full_name,
        userToken,
        Boolean(conn.has_private_scope),
      );
      indexToken = userToken;
    } else {
      const [owner, name] = repo.full_name.split("/");
      meta = await validateAndGetPublicRepo(owner, name);
      indexToken = env.githubToken || undefined;
    }

    const db = requireAdmin();
    const { data: updated, error } = await db
      .from("repos")
      .update({
        owner: meta.owner,
        name: meta.name,
        description: meta.description,
        default_branch: meta.default_branch,
        commit_sha: meta.commit_sha,
        visibility: meta.private ? "private" : "public",
        status: "pending",
        error: null,
      })
      .eq("id", repo.id)
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);

    runInBackground(
      indexRepository({
        repoId: updated.id,
        fullName: meta.full_name,
        refOrSha: meta.commit_sha,
        isPrivate: meta.private,
        token: indexToken,
      }),
    );
    res.json(updated);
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
      .select("path, content, language")
      .eq("repo_id", repo.id);
    if (error) throw new HttpError(500, error.message);

    const files: IndexedFile[] = (data ?? []).map((f) => ({
      path: f.path,
      content: f.content,
      language: f.language,
      embedding: null,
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

if (!process.env.VERCEL) {
  app.listen(env.port, () => {
    console.log(`Archly API listening on http://localhost:${env.port}`);
    console.log(
      `  supabase: ${has.supabase ? "ok" : "missing"} · github: ${has.github ? "ok" : "missing"} · githubOAuth: ${has.githubOAuth ? "ok" : "missing"} · gemini: ${has.gemini ? "ok" : "missing"}`,
    );
  });
}

export default app;
