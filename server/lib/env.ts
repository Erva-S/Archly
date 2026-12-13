import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Resolve the project-root .env from this file rather than from process.cwd().
// A cwd-relative load silently yields empty keys whenever the API is started
// from another directory, which then surfaces in the UI as "not configured".
const rootEnv = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../.env",
);
if (dotenv.config({ path: rootEnv }).error) {
  dotenv.config(); // no root .env — fall back to one in the working directory
}

function num(value: string | undefined, fallback: number) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const env = {
  port: num(process.env.PORT, 8787),
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",

  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",

  githubToken: process.env.GITHUB_TOKEN ?? "",
  githubClientId: process.env.GITHUB_CLIENT_ID ?? "",
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET ?? "",
  githubOAuthRedirectUri: process.env.GITHUB_OAUTH_REDIRECT_URI ?? "",

  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  geminiEmbedModel: process.env.GEMINI_EMBED_MODEL ?? "text-embedding-004",

  maxFiles: num(process.env.MAX_FILES, 600),
  maxFileBytes: num(process.env.MAX_FILE_BYTES, 120_000),
};

export const has = {
  supabase: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
  github: Boolean(env.githubToken),
  githubOAuth: Boolean(env.githubClientId && env.githubClientSecret),
  gemini: Boolean(env.geminiApiKey),
};
