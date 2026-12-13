/**
 * Applies supabase/schema.sql to the Supabase project configured in .env, then
 * verifies the tables are actually reachable through PostgREST.
 *
 *   npm run db:apply   apply the schema, then verify
 *   npm run db:check   verify only
 *
 * Applying needs a Supabase personal access token (dashboard -> Account ->
 * Access tokens) in SUPABASE_ACCESS_TOKEN, in .env or the environment. The
 * service role key cannot run DDL, so the Management API is the only way to do
 * this without opening the dashboard by hand.
 *
 * Verifying needs nothing beyond the keys already in .env.
 */
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const TABLES = ["repos", "repo_files", "repo_edges", "repo_docs"];

dotenv.config({ path: path.resolve(".env") });

const supabaseUrl = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const accessToken = process.env.SUPABASE_ACCESS_TOKEN || "";

if (!supabaseUrl || !serviceKey) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env");
  process.exit(1);
}

const projectRef = new URL(supabaseUrl).hostname.split(".")[0];

async function verify() {
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  let ok = true;

  for (const table of TABLES) {
    const res = await fetch(`${supabaseUrl}/rest/v1/${table}?select=*&limit=1`, {
      headers,
    });
    if (res.ok) {
      console.log(`  ok      public.${table}`);
    } else {
      ok = false;
      const body = await res.json().catch(() => ({}));
      console.log(`  missing public.${table}  (${res.status} ${body.code ?? ""})`);
    }
  }
  return ok;
}

async function apply() {
  const sql = fs.readFileSync(
    path.resolve("supabase/schema.sql"),
    "utf8",
  );
  console.log(`Applying supabase/schema.sql to project ${projectRef} ...`);

  const res = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );

  const text = await res.text();
  if (!res.ok) {
    console.error(`Management API rejected the query (${res.status}):`);
    console.error(text.slice(0, 800));
    console.error(
      "\nIf this is a 401, SUPABASE_ACCESS_TOKEN is wrong or expired. If it is\n" +
        "a 400, paste supabase/schema.sql into the Supabase SQL editor instead.",
    );
    process.exit(1);
  }
  console.log("Schema applied.");
}

if (process.argv.includes("--check")) {
  console.log(`Checking tables in project ${projectRef} ...`);
  const ok = await verify();
  process.exit(ok ? 0 : 1);
}

if (!accessToken) {
  console.error(
    "SUPABASE_ACCESS_TOKEN is not set, so the schema cannot be applied from here.\n\n" +
      "Either:\n" +
      "  1. Add SUPABASE_ACCESS_TOKEN to .env (Supabase dashboard -> Account ->\n" +
      "     Access tokens -> Generate new token) and run `npm run db:apply`.\n" +
      "  2. Or paste the contents of supabase/schema.sql into the Supabase SQL\n" +
      "     editor and press Run.\n\n" +
      "Current table state:",
  );
  await verify();
  process.exit(1);
}

await apply();
console.log("\nVerifying ...");
const ok = await verify();
if (!ok) {
  console.error(
    "\nThe tables were created but PostgREST has not reloaded its schema cache.\n" +
      "Wait a few seconds and run `npm run db:check` again.",
  );
  process.exit(1);
}
console.log("\nAll tables are live. Restart the API and reload the app.");
