import { requireAdmin, HttpError } from "./supabaseAdmin";
import { env } from "./env";
import { getTree, getFile } from "./github";
import {
  buildAnalysis,
  extractImports,
  languageFor,
  shouldIndex,
  type AnalyzedFile,
} from "./analyze";
import { embedTexts, geminiReady } from "./gemini";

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

/**
 * Full import pipeline. Runs detached from the HTTP request so the client can
 * poll /status while it works.
 */
export async function indexRepository(
  repoId: string,
  fullName: string,
  branch: string,
) {
  const db = requireAdmin();

  try {
    await db
      .from("repos")
      .update({ status: "indexing", error: null })
      .eq("id", repoId);

    const tree = await getTree(fullName, branch);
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
        const raw = await getFile(fullName, entry.path, branch);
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

    await db
      .from("repos")
      .update({
        status: "ready",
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
