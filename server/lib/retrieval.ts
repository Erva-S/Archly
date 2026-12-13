import type { ContextFile } from "./gemini.js";
import { embedTexts, geminiReady } from "./gemini.js";

export type IndexedFile = {
  path: string;
  content: string | null;
  language: string | null;
  embedding?: number[] | null;
};

const STOP = new Set([
  "the", "a", "an", "is", "are", "was", "were", "do", "does", "did", "how",
  "what", "where", "when", "which", "who", "why", "in", "on", "of", "to",
  "for", "and", "or", "it", "this", "that", "there", "with", "from", "by",
  "my", "our", "their", "be", "been", "i", "we", "you", "they", "can",
  "could", "should", "would", "has", "have", "had", "app", "application",
  "code", "file", "files",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_$]+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let i = 0;
  while ((i = haystack.indexOf(needle, i)) !== -1) {
    count++;
    i += needle.length;
  }
  return count;
}

function cosine(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

/**
 * Picks the files most likely to answer the question, then returns a line
 * window around the best match so citations point at real line numbers.
 */
export async function selectContext(
  question: string,
  files: IndexedFile[],
  limit = 6,
): Promise<ContextFile[]> {
  const terms = tokenize(question);
  const scored: { file: IndexedFile; score: number }[] = [];

  // Semantic ranking when embeddings exist and Gemini is available.
  let queryVector: number[] | null = null;
  const haveVectors = geminiReady() && files.some((f) => f.embedding?.length);
  if (haveVectors) {
    try {
      const [vec] = await embedTexts([question]);
      queryVector = vec ?? null;
    } catch {
      queryVector = null;
    }
  }

  for (const file of files) {
    if (!file.content) continue;
    const lowerPath = file.path.toLowerCase();
    const lowerContent = file.content.toLowerCase();

    let score = 0;
    for (const term of terms) {
      if (lowerPath.includes(term)) score += 6;
      score += Math.min(countOccurrences(lowerContent, term), 8) * 1.5;
    }

    // Exact filename mentions are a very strong signal.
    const base = lowerPath.split("/").pop() ?? "";
    if (base && question.toLowerCase().includes(base.replace(/\.[a-z]+$/, ""))) {
      score += 20;
    }

    // Prefer source over lockfiles / long generated output.
    if (file.language) score += 1;

    if (queryVector && file.embedding?.length) {
      score += cosine(queryVector, file.embedding) * 12;
    }

    if (score > 0) scored.push({ file, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);
  if (top.length === 0) return [];

  return top.map(({ file }) => windowFor(file, terms));
}

function windowFor(file: IndexedFile, terms: string[]): ContextFile {
  const lines = (file.content ?? "").split("\n");
  const maxLines = 140;

  let best = 0;
  let bestHits = -1;
  for (let i = 0; i < lines.length; i += 10) {
    const chunk = lines.slice(i, i + maxLines).join("\n").toLowerCase();
    let hits = 0;
    for (const t of terms) hits += countOccurrences(chunk, t);
    if (hits > bestHits) {
      bestHits = hits;
      best = i;
    }
  }

  const start = Math.max(0, best - 3);
  const end = Math.min(lines.length, start + maxLines);
  return {
    path: file.path,
    content: lines.slice(start, end).join("\n"),
    startLine: start + 1,
    endLine: end,
  };
}
