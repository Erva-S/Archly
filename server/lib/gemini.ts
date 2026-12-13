import { GoogleGenerativeAI } from "@google/generative-ai";
import { env, has } from "./env.js";
import { HttpError } from "./supabaseAdmin.js";

const client = has.gemini ? new GoogleGenerativeAI(env.geminiApiKey) : null;

export function requireGemini() {
  if (!client) {
    throw new HttpError(
      503,
      "GEMINI_API_KEY is not configured on the server, so AI features are unavailable.",
    );
  }
  return client;
}

export const geminiReady = () => has.gemini;

const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
];

async function generateWithFallback(
  prompt: string,
  config: { temperature?: number; responseMimeType?: string; maxOutputTokens?: number },
): Promise<string> {
  const c = requireGemini();
  const candidates = [env.geminiModel, ...FALLBACK_MODELS].filter(
    (m, i, arr) => Boolean(m) && arr.indexOf(m) === i,
  );

  let lastErr: unknown;
  for (const modelName of candidates) {
    try {
      const model = c.getGenerativeModel({
        model: modelName,
        generationConfig: config,
      });
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini request failed.");
}

/* ------------------------------------------------------------------ */
/* embeddings                                                          */
/* ------------------------------------------------------------------ */

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const c = requireGemini();
  const model = c.getGenerativeModel({ model: env.geminiEmbedModel });
  const out: number[][] = [];

  // Batch in small groups to stay well inside request limits.
  for (let i = 0; i < texts.length; i += 20) {
    const batch = texts.slice(i, i + 20);
    const res = await model.batchEmbedContents({
      requests: batch.map((text) => ({
        content: { role: "user", parts: [{ text: text.slice(0, 8000) }] },
      })),
    });
    for (const e of res.embeddings) out.push(e.values);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* grounded answer                                                     */
/* ------------------------------------------------------------------ */

export type ContextFile = {
  path: string;
  content: string;
  startLine: number;
  endLine: number;
};

export type RawAnswer = {
  answer: string;
  citations: { path: string; start_line: number | null; end_line: number | null }[];
};

function numbered(files: ContextFile[]) {
  return files
    .map(
      (f) =>
        `--- FILE: ${f.path} (lines ${f.startLine}-${f.endLine}) ---\n` +
        f.content
          .split("\n")
          .map((line, i) => `${f.startLine + i}| ${line}`)
          .join("\n"),
    )
    .join("\n\n");
}

export async function answerQuestion(
  repoName: string,
  question: string,
  files: ContextFile[],
): Promise<RawAnswer> {
  requireGemini();

  if (files.length === 0) {
    return {
      answer:
        "I could not find anything in the indexed files of this repository that answers that. Try naming a file, feature or route so I can look more specifically.",
      citations: [],
    };
  }

  const prompt = `You are Archly, answering questions about the repository "${repoName}".

STRICT RULES:
1. Answer ONLY from the repository excerpts below. Never use outside knowledge about how such projects "usually" work.
2. Every claim about the code must be traceable to an excerpt.
3. In "citations", list only paths that appear in the excerpts, with the line numbers that support the answer. Use null when a line range is not meaningful.
4. If the excerpts do not contain the answer, say so plainly and return an empty citations array. Do not guess.
5. Be concise: 2-5 sentences, concrete, naming the real files and functions.

Return JSON exactly like:
{"answer": "...", "citations": [{"path": "...", "start_line": 12, "end_line": 28}]}

QUESTION: ${question}

EXCERPTS:
${numbered(files)}`;

  const text = await generateWithFallback(prompt, {
    temperature: 0.2,
    responseMimeType: "application/json",
    maxOutputTokens: 700,
  });

  try {
    const parsed = JSON.parse(text) as RawAnswer;
    return {
      answer: String(parsed.answer ?? "").trim(),
      citations: Array.isArray(parsed.citations) ? parsed.citations : [],
    };
  } catch {
    return { answer: text.trim(), citations: [] };
  }
}

/* ------------------------------------------------------------------ */
/* documentation                                                       */
/* ------------------------------------------------------------------ */

export type DocSectionRaw = { title: string; body: string };

export async function generateDocs(
  repoName: string,
  description: string,
  facts: string,
  files: ContextFile[],
): Promise<{ title: string; sections: DocSectionRaw[] }> {
  requireGemini();

  const prompt = `Write architecture documentation for the repository "${repoName}".
${description ? `Repository description: ${description}` : ""}

Use ONLY the facts and excerpts below. Do not invent files, routes or libraries.

Return JSON exactly like:
{"title": "Architecture overview", "sections": [{"title": "Project structure", "body": "..."}]}

Produce these sections, in this order:
1. Project overview
2. Architecture
3. Directory structure
4. Important modules
5. Application workflows
6. Key dependencies

Write in plain prose, 2-4 sentences per section. Mention real file paths.

VERIFIED FACTS (extracted statically from the repository):
${facts}

EXCERPTS:
${numbered(files)}`;

  const text = await generateWithFallback(prompt, {
    temperature: 0.3,
    responseMimeType: "application/json",
    maxOutputTokens: 1600,
  });

  try {
    const parsed = JSON.parse(text) as { title?: string; sections?: DocSectionRaw[] };
    const sections = Array.isArray(parsed.sections)
      ? parsed.sections
          .filter((s) => s && typeof s.title === "string" && typeof s.body === "string")
          .map((s) => ({ title: s.title, body: s.body }))
      : [];
    return { title: parsed.title ?? "Architecture overview", sections };
  } catch {
    throw new HttpError(502, "The model returned documentation in an unexpected format.");
  }
}

/* ------------------------------------------------------------------ */
/* change-risk notes                                                   */
/* ------------------------------------------------------------------ */

export async function riskNotes(
  file: string,
  direct: string[],
  indirect: string[],
  tests: string[],
): Promise<string | null> {
  if (!has.gemini) return null;

  const prompt = `A developer is about to change "${file}" in a repository.

Statically verified dependency facts:
- Direct dependents (${direct.length}): ${direct.slice(0, 25).join(", ") || "none"}
- Indirect dependents (${indirect.length}): ${indirect.slice(0, 25).join(", ") || "none"}
- Related tests (${tests.length}): ${tests.slice(0, 10).join(", ") || "none"}

In at most 3 short sentences, describe the practical risks of this change and what to re-verify. Do not invent files that are not listed above.`;

  try {
    const text = await generateWithFallback(prompt, {
      temperature: 0.4,
      maxOutputTokens: 250,
    });
    return text.trim() || null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* repository summary (when description / README are absent)           */
/* ------------------------------------------------------------------ */

export async function summarizeRepository(
  repoName: string,
  facts: string,
  files: ContextFile[],
): Promise<string | null> {
  if (!has.gemini || files.length === 0) return null;

  const prompt = `Summarize what the repository "${repoName}" does in 1-2 concise plain-text sentences based ONLY on these verified facts and code excerpts. Mention the main file(s) and key functionality without inventing anything.

FACTS:
${facts}

EXCERPTS:
${numbered(files)}`;

  try {
    const text = await generateWithFallback(prompt, {
      temperature: 0.2,
      maxOutputTokens: 200,
    });
    return text.trim() || null;
  } catch {
    return null;
  }
}
