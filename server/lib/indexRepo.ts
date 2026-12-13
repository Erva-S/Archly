import { requireAdmin, HttpError } from "./supabaseAdmin.js";
import { env } from "./env.js";
import { getTree, getFile } from "./github.js";
import {
  buildAnalysis,
  extractImports,
  fallbackSummary,
  languageFor,
  shouldIndex,
  type AnalyzedFile,
} from "./analyze.js";
import { embedTexts, geminiReady, summarizeRepository } from "./gemini.js";

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export type IndexJobParams = {
  repoId: string;
  fullName: string;
  refOrSha: string;
  isPrivate: boolean;
  token?: string;
};

/**
 * Full import pipeline shared by both Public URL import and Connected GitHub
 * account import. Runs detached from the HTTP request so the client can poll /status.
 */
export async function indexRepository({
  repoId,
  fullName,
  refOrSha,
  isPrivate,
  token,
}: IndexJobParams) {
  const db = requireAdmin();

  try {
    await db
      .from("repos")
      .update({ status: "indexing", error: null })
      .eq("id", repoId);

    const { entries: tree } = await getTree(fullName, refOrSha, token);
    const candidates = tree
      .filter((entry) => shouldIndex(entry.path, entry.size))
      .sort((a, b) => a.size - b.size)
      .slice(0, env.maxFiles);

    if (candidates.length === 0) {
      throw new HttpError(
        422,
        "No indexable source files were found in this repository.",
      );
    }

    const files: AnalyzedFile[] = await mapLimit(candidates, 6, async (entry) => {
      let content: string | null = null;
      try {
        const raw = await getFile(fullName, entry.path, refOrSha, {
          isPrivate,
          token,
        });
        content = raw.slice(0, env.maxFileBytes);
      } catch {
        content = null; // a single unreadable file must not fail the import
      }
      return {
        path: entry.path,
        language: languageFor(entry.path),
        size: entry.size,
        content,
        imports: content ? extractImports(content, entry.path) : [],
      };
    });

    const readable = files.filter((f) => f.content !== null);
    if (readable.length === 0) {
      throw new HttpError(
        422,
        "Could not read any source files from this repository.",
      );
    }

    const analysis = buildAnalysis(readable);

    // Replace any previous index for this repo.
    await db.from("repo_files").delete().eq("repo_id", repoId);
    await db.from("repo_edges").delete().eq("repo_id", repoId);

    let embeddings: (number[] | null)[] = readable.map(() => null);
    if (geminiReady()) {
      try {
        const vectors = await embedTexts(
          readable.map((f) => `${f.path}\n${(f.content ?? "").slice(0, 6000)}`),
        );
        embeddings = readable.map((_, i) => vectors[i] ?? null);
      } catch {
        embeddings = readable.map(() => null); // lexical retrieval still works
      }
    }

    const rows = readable.map((f, i) => ({
      repo_id: repoId,
      path: f.path,
      language: f.language,
      size: f.size,
      content: (f.content ?? "").slice(0, 60_000),
      imports: f.imports,
      embedding: embeddings[i],
    }));

    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await db.from("repo_files").insert(rows.slice(i, i + 100));
      if (error) throw new HttpError(500, `Could not store files: ${error.message}`);
    }

    const edgeRows = analysis.edges.map((e) => ({ repo_id: repoId, ...e }));
    for (let i = 0; i < edgeRows.length; i += 200) {
      const { error } = await db.from("repo_edges").insert(edgeRows.slice(i, i + 200));
      if (error) throw new HttpError(500, `Could not store edges: ${error.message}`);
    }

    const facts = [
      `Repository: ${fullName}`,
      `Files (${readable.length}): ${readable.slice(0, 12).map((f) => f.path).join(", ")}`,
      `Languages: ${Object.keys(analysis.languages).join(", ") || "unknown"}`,
      `Entry points: ${analysis.entryPoints.join(", ") || "none"}`,
    ].join("\n");

    const summaryExcerpts = readable.slice(0, 5).map((f) => {
      const text = (f.content ?? "").slice(0, 4000);
      return {
        path: f.path,
        content: text,
        startLine: 1,
        endLine: Math.max(1, text.split("\n").length),
      };
    });

    const aiSummary = await summarizeRepository(fullName, facts, summaryExcerpts);
    const summary = aiSummary ?? fallbackSummary(readable, analysis.languages, analysis.entryPoints);

    await db
      .from("repos")
      .update({
        status: "ready",
        summary,
        file_count: readable.length,
        languages: analysis.languages,
        stack: analysis.stack,
        entry_points: analysis.entryPoints,
        indexed_at: new Date().toISOString(),
        error: null,
      })
      .eq("id", repoId);
  } catch (err) {
    const message =
      err instanceof HttpError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Indexing failed.";
    await db
      .from("repos")
      .update({ status: "failed", error: message })
      .eq("id", repoId);
  }
}
