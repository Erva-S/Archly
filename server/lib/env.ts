import "dotenv/config";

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

  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
  geminiEmbedModel: process.env.GEMINI_EMBED_MODEL ?? "text-embedding-004",

  maxFiles: num(process.env.MAX_FILES, 600),
  maxFileBytes: num(process.env.MAX_FILE_BYTES, 120_000),
};

export const has = {
  supabase: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
  github: Boolean(env.githubToken),
  gemini: Boolean(env.geminiApiKey),
};
