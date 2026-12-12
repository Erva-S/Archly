# Archly

**See the structure behind your code.**

AI-powered codebase intelligence: import a GitHub repository, explore its
architecture, ask grounded questions about it, trace the impact of a change,
and generate structured documentation.

---

## Stack

| Layer      | Choice                                                  |
| ---------- | ------------------------------------------------------- |
| Frontend   | React 18 · Vite · TypeScript · Tailwind CSS · Framer Motion · Lucide |
| Backend    | Node.js · Express · TypeScript                          |
| Data / Auth| Supabase (PostgreSQL, Auth, RLS)                        |
| Integrations | GitHub REST API · Google Gemini (analysis + embeddings) |

---

## Getting started

```bash
npm install
cp .env.example .env      # then fill in the values below
npm run dev               # web on :5173, API on :8787
```

Other scripts:

```bash
npm run build       # production build of the client
npm run typecheck   # tsc for both the client and the server
npm run start       # run the API only
```

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Run `supabase/schema.sql` in the SQL editor. It creates `repos`,
   `repo_files`, `repo_edges`, `repo_docs` and enables row level security.
3. Copy the project URL and keys into `.env`:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — public, used by the browser.
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — server only.
4. Auth → Providers → Email: decide whether to require confirmation. With
   confirmation on, sign-up shows a "check your inbox" state instead of logging
   the user straight in.

### 2. GitHub

Create a fine-grained personal access token with **read** access to
*Contents* and *Metadata*, then set `GITHUB_TOKEN`. It is read only on the
server; the browser never receives it — the client only sees the repository
list returned by `GET /api/github/repos`.

### 3. Gemini

Create an API key at [aistudio.google.com](https://aistudio.google.com) and set
`GEMINI_API_KEY`. Optional overrides: `GEMINI_MODEL`, `GEMINI_EMBED_MODEL`.

---

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | browser | Public anon key (RLS protects the tables) |
| `SUPABASE_URL` | server | Supabase project URL |
| `SUPABASE_ANON_KEY` | server | Anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | server | Admin access — **never** in the client |
| `GITHUB_TOKEN` | server | Repository import |
| `GEMINI_API_KEY` | server | Answers, docs, risk notes, embeddings |
| `GEMINI_MODEL` | server | Default `gemini-2.0-flash` |
| `GEMINI_EMBED_MODEL` | server | Default `text-embedding-004` |
| `PORT` | server | API port, default `8787` |
| `CLIENT_ORIGIN` | server | CORS origin, default `http://localhost:5173` |
| `MAX_FILES` | server | Import cap, default `600` |
| `MAX_FILE_BYTES` | server | Per-file read cap, default `120000` |

Any integration that is not configured is reported as unavailable rather than
faked: `/api/health` returns `{ github, gemini }` flags, and the UI shows a setup
notice in place of the feature.

---

## How it works

### Import

`POST /api/repos` resolves the repository metadata, inserts a row, then starts
`indexRepository` in the background. The client polls `/api/repos/:id/status`.

Indexing:

1. Reads the git tree for the default branch.
2. Filters to source and config files, skipping `node_modules`, build output,
   lockfiles and binaries, capped by `MAX_FILES`.
3. Fetches each file's raw contents (6 at a time).
4. Extracts imports with static parsing per language.
5. Resolves relative imports to real indexed files. **Unresolved imports are
   dropped, never guessed** — every edge in the graph corresponds to a file that
   exists in the repository.
6. Detects languages, stack and entry points from `package.json` /
   `requirements.txt` and the file set.
7. Optionally embeds each file with Gemini for semantic retrieval.

### Assistant

`POST /api/repos/:id/ask`:

1. Ranks indexed files with lexical scoring (path hits, term frequency, filename
   mentions) and, when embeddings exist, cosine similarity.
2. Sends the top excerpts with real line numbers to Gemini under strict
   instructions to answer only from them.
3. Validates the returned citations against the paths that were actually
   supplied. A hallucinated path cannot reach the UI, and `grounded` is false
   when no citation survives.

### Impact

`GET /api/repos/:id/impact?path=` walks the edge table for direct and transitive
dependents and flags tests and route files in that chain. Everything in those
four panels is statically verified. The risk hints are derived from the graph;
the prose note is model output and is labelled as such in the UI.

### Docs

`POST /api/repos/:id/docs` gives the model the verified facts plus the most
depended-on files and asks for six fixed sections. Results are stored in
`repo_docs` and can be copied or exported as Markdown.

---

## Project layout

```
src/
  components/
    site/        landing page sections (nav, hero, problems, features, …)
    mockups/     product previews: repo window, architecture graph, cards
    app/         authenticated shell, states
    auth/        auth layout + field primitives
    Doodles.tsx  hand-drawn SVG decorations
    ui.tsx       Button, Eyebrow, SectionHeading, Card, Chip
  lib/           supabase client, auth context, api client, graph layout
  pages/         Landing, auth, and the app screens
server/
  lib/           env, supabase admin, github, analyzer, gemini, retrieval
  index.ts       Express routes
supabase/
  schema.sql     tables, indexes, RLS policies
```

---

## Design

The landing page reproduces the supplied Framer reference: the same palette
(`#302735` ink, `#c78fa3` rose, `#a98bae` lilac, `#789b86` sage, `#c69b63` tan,
`#faf8f6` canvas, `#eae5e7` hairlines), the same type scale (DM Sans 600 at
-0.045em, Inter for body, Caveat for the handwritten notes), the same 1184px
content width, 14px cards, 8px buttons, 96/72/64px section padding and the
810px / 1440px breakpoints. The hand-drawn heart, sparkles, arrow, laptop, bow
and flower use the reference's own SVG paths.

The product screens behind the landing page follow that same visual language
but are original work — the reference is a marketing page only.
