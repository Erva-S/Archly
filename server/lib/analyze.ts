/**
 * Static analysis: everything in this module is derived from the repository's
 * own bytes. No model involvement, so every edge it returns is verifiable.
 */

const LANGUAGE_BY_EXT: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  jsx: "JSX",
  mjs: "JavaScript",
  cjs: "JavaScript",
  py: "Python",
  rb: "Ruby",
  go: "Go",
  rs: "Rust",
  java: "Java",
  kt: "Kotlin",
  cs: "C#",
  php: "PHP",
  swift: "Swift",
  c: "C",
  h: "C",
  cpp: "C++",
  cc: "C++",
  cxx: "C++",
  hpp: "C++",
  dart: "Dart",
  lua: "Lua",
  css: "CSS",
  scss: "SCSS",
  html: "HTML",
  vue: "Vue",
  svelte: "Svelte",
  sql: "SQL",
  sh: "Shell",
  json: "JSON",
  yml: "YAML",
  yaml: "YAML",
  md: "Markdown",
  toml: "TOML",
};

const CODE_EXTS = new Set([
  "ts", "tsx", "js", "jsx", "mjs", "cjs", "py", "rb", "go", "rs",
  "java", "kt", "cs", "php", "swift", "c", "h", "cpp", "cc", "cxx", "hpp",
  "dart", "lua", "vue", "svelte",
]);

const SKIP_DIRS = [
  "node_modules/", "dist/", "build/", ".next/", "coverage/", "vendor/",
  ".git/", "out/", "target/", "__pycache__/", ".venv/", "venv/",
  "public/", "assets/", ".cache/",
];

const SKIP_FILES = [
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb",
  "composer.lock", "Cargo.lock", "poetry.lock",
];

export function extOf(path: string) {
  const base = path.split("/").pop() ?? "";
  const dot = base.lastIndexOf(".");
  return dot === -1 ? "" : base.slice(dot + 1).toLowerCase();
}

export function languageFor(path: string): string | null {
  return LANGUAGE_BY_EXT[extOf(path)] ?? null;
}

/** Files worth reading for the graph, the index and the AI context. */
export function shouldIndex(path: string, size: number): boolean {
  const lower = path.toLowerCase();
  if (SKIP_FILES.some((f) => lower.endsWith(f.toLowerCase()))) return false;
  if (SKIP_DIRS.some((d) => lower.includes(d))) return false;
  if (size > 400_000) return false;
  const ext = extOf(path);
  if (CODE_EXTS.has(ext)) return true;
  // config + docs that help stack detection and answers
  return ["json", "md", "yml", "yaml", "toml", "sql"].includes(ext);
}

const JS_IMPORT_PATTERNS = [
  /(?:^|\n)\s*import\s+(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"']+)["']/g,
  /(?:^|\n)\s*export\s+(?:[\w*{}\s,$]+?\s+)?from\s+["']([^"']+)["']/g,
  /\brequire\(\s*["']([^"']+)["']\s*\)/g,
  /\bimport\(\s*["']([^"']+)["']\s*\)/g,
];

const PY_IMPORT_PATTERNS = [
  /^[ \t]*from[ \t]+([\w.]+)[ \t]+import/gm,
  /^[ \t]*import[ \t]+([\w.]+)/gm,
];

const C_INCLUDE_PATTERN = /^[ \t]*#include[ \t]+"([^"]+)"/gm;

export function extractImports(content: string, path: string): string[] {
  const ext = extOf(path);
  const specs = new Set<string>();

  if (["ts", "tsx", "js", "jsx", "mjs", "cjs", "vue", "svelte"].includes(ext)) {
    for (const re of JS_IMPORT_PATTERNS) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(content))) specs.add(m[1]);
    }
  } else if (ext === "py") {
    for (const re of PY_IMPORT_PATTERNS) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(content))) specs.add(m[1]);
    }
  } else if (["c", "h", "cpp", "cc", "cxx", "hpp"].includes(ext)) {
    C_INCLUDE_PATTERN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = C_INCLUDE_PATTERN.exec(content))) {
      const inc = m[1];
      specs.add(inc.startsWith(".") ? inc : `./${inc}`);
    }
  }

  return [...specs];
}

const RESOLVE_EXTS = [
  "", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".vue", ".svelte",
  ".h", ".hpp", ".c", ".cpp",
  "/index.ts", "/index.tsx", "/index.js", "/index.jsx",
];

/**
 * Resolves a relative import to a real file in the repository. Anything that
 * cannot be resolved to an indexed file is dropped rather than guessed.
 */
export function resolveImport(
  fromPath: string,
  spec: string,
  fileSet: Set<string>,
): string | null {
  if (!spec.startsWith(".")) {
    // Python absolute imports: try a path match on the module name.
    if (!spec.includes("/") && fileSet.has(spec.replace(/\./g, "/") + ".py")) {
      return spec.replace(/\./g, "/") + ".py";
    }
    return null;
  }

  const fromDir = fromPath.includes("/")
    ? fromPath.slice(0, fromPath.lastIndexOf("/"))
    : "";
  const segments = fromDir ? fromDir.split("/") : [];
  const stack = [...segments];

  for (const part of spec.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  const base = stack.join("/");

  for (const suffix of RESOLVE_EXTS) {
    const candidate = base + suffix;
    if (fileSet.has(candidate)) return candidate;
  }
  return null;
}

const STACK_RULES: { match: RegExp; label: string }[] = [
  { match: /^react$/, label: "React" },
  { match: /^next$/, label: "Next.js" },
  { match: /^vue$/, label: "Vue" },
  { match: /^svelte$/, label: "Svelte" },
  { match: /^@angular\/core$/, label: "Angular" },
  { match: /^express$/, label: "Express" },
  { match: /^fastify$/, label: "Fastify" },
  { match: /^koa$/, label: "Koa" },
  { match: /^@nestjs\/core$/, label: "NestJS" },
  { match: /^mongoose$/, label: "MongoDB" },
  { match: /^mongodb$/, label: "MongoDB" },
  { match: /^pg$/, label: "PostgreSQL" },
  { match: /^@prisma\/client$/, label: "Prisma" },
  { match: /^sequelize$/, label: "Sequelize" },
  { match: /^typeorm$/, label: "TypeORM" },
  { match: /^@supabase\/supabase-js$/, label: "Supabase" },
  { match: /^firebase$/, label: "Firebase" },
  { match: /^tailwindcss$/, label: "Tailwind CSS" },
  { match: /^typescript$/, label: "TypeScript" },
  { match: /^vite$/, label: "Vite" },
  { match: /^jest$/, label: "Jest" },
  { match: /^vitest$/, label: "Vitest" },
  { match: /^redux$|^@reduxjs\/toolkit$/, label: "Redux" },
  { match: /^graphql$|^@apollo\/client$/, label: "GraphQL" },
  { match: /^redis$|^ioredis$/, label: "Redis" },
  { match: /^django$/, label: "Django" },
  { match: /^flask$/, label: "Flask" },
  { match: /^fastapi$/, label: "FastAPI" },
];

export function detectStack(
  files: { path: string; content?: string | null; language: string | null }[],
): string[] {
  const labels = new Set<string>();
  const pkg = files.find((f) => f.path === "package.json" || f.path.endsWith("/package.json"));

  if (pkg?.content) {
    try {
      const parsed = JSON.parse(pkg.content) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = { ...parsed.dependencies, ...parsed.devDependencies };
      for (const name of Object.keys(deps)) {
        for (const rule of STACK_RULES) {
          if (rule.match.test(name)) labels.add(rule.label);
        }
      }
    } catch {
      /* malformed package.json is not fatal */
    }
  }

  const reqs = files.find((f) => /requirements(-dev)?\.txt$/.test(f.path));
  if (reqs?.content) {
    for (const line of reqs.content.split("\n")) {
      const name = line.trim().split(/[=<>!~ ]/)[0].toLowerCase();
      for (const rule of STACK_RULES) {
        if (rule.match.test(name)) labels.add(rule.label);
      }
    }
  }

  // Fall back to what the code itself tells us.
  const langs = new Set(files.map((f) => f.language).filter(Boolean) as string[]);
  if (langs.has("Python")) labels.add("Python");
  if (langs.has("Go")) labels.add("Go");
  if (langs.has("Rust")) labels.add("Rust");
  if (langs.has("Ruby")) labels.add("Ruby");
  if (langs.has("C")) labels.add("C");
  if (langs.has("C++")) labels.add("C++");
  if (langs.has("Java")) labels.add("Java");
  if (langs.has("TSX") || langs.has("TypeScript")) labels.add("TypeScript");
  if (langs.has("Vue")) labels.add("Vue");
  if (langs.has("Svelte")) labels.add("Svelte");

  return [...labels];
}

const ENTRY_CANDIDATES = [
  "src/main.tsx", "src/main.ts", "src/index.tsx", "src/index.ts",
  "src/App.tsx", "src/App.jsx", "src/app.tsx",
  "index.js", "index.ts", "main.js", "main.ts", "app.js", "app.ts",
  "server/index.ts", "server/index.js", "server.js",
  "manage.py", "main.py", "app.py", "main.go", "cmd/main.go",
  "main.c", "main.cpp", "src/main.c", "src/main.cpp",
];

export function detectEntryPoints(
  paths: string[],
  pkgContent?: string | null,
  files?: { path: string; content?: string | null }[],
): string[] {
  const set = new Set(paths);
  const found = new Set<string>();

  if (pkgContent) {
    try {
      const parsed = JSON.parse(pkgContent) as Record<string, unknown>;
      for (const key of ["main", "module", "source"]) {
        const v = parsed[key];
        if (typeof v === "string" && set.has(v)) found.add(v);
      }
    } catch {
      /* ignore */
    }
  }

  for (const candidate of ENTRY_CANDIDATES) {
    if (set.has(candidate)) found.add(candidate);
  }

  // Detect C/C++ main(), Python __main__, or single-source-file repositories.
  if (files) {
    for (const f of files) {
      if (!f.content) continue;
      const ext = extOf(f.path);
      if (["c", "cpp", "cc", "cxx"].includes(ext) && /\b(?:int|void)\s+main\s*\(/.test(f.content)) {
        found.add(f.path);
      } else if (ext === "py" && /__name__\s*==\s*['"]__main__['"]/.test(f.content)) {
        found.add(f.path);
      }
    }
  }

  if (found.size === 0) {
    const codePaths = paths.filter((p) => CODE_EXTS.has(extOf(p)));
    if (codePaths.length === 1) {
      found.add(codePaths[0]);
    }
  }

  return [...found].slice(0, 6);
}

export function isTestFile(path: string) {
  return (
    /(^|\/)(__tests__|tests?|spec)\//i.test(path) ||
    /\.(test|spec)\.[a-z]+$/i.test(path) ||
    /_test\.(py|go|rb)$/i.test(path)
  );
}

export function isRouteFile(path: string) {
  return (
    /(^|\/)(routes?|pages|app|controllers|api)\//i.test(path) ||
    /(^|\/)(routes?|router|urls)\.(ts|js|tsx|py)$/i.test(path)
  );
}

export type AnalyzedFile = {
  path: string;
  language: string | null;
  size: number;
  content: string | null;
  imports: string[];
};

export type GraphBuild = {
  edges: { from_path: string; to_path: string; resolved: boolean }[];
  languages: Record<string, number>;
  stack: string[];
  entryPoints: string[];
};

export function buildAnalysis(files: AnalyzedFile[]): GraphBuild {
  const fileSet = new Set(files.map((f) => f.path));
  const edges: { from_path: string; to_path: string; resolved: boolean }[] = [];
  const seen = new Set<string>();

  for (const file of files) {
    for (const spec of file.imports) {
      const target = resolveImport(file.path, spec, fileSet);
      if (!target) continue;
      const key = `${file.path}->${target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ from_path: file.path, to_path: target, resolved: true });
    }
  }

  const languages: Record<string, number> = {};
  for (const f of files) {
    if (!f.language) continue;
    languages[f.language] = (languages[f.language] ?? 0) + 1;
  }

  const pkg = files.find((f) => f.path === "package.json" || f.path.endsWith("/package.json"));
  return {
    edges,
    languages,
    stack: detectStack(files),
    entryPoints: detectEntryPoints([...fileSet], pkg?.content, files),
  };
}

export function fallbackSummary(
  files: AnalyzedFile[],
  languages: Record<string, number>,
  entryPoints: string[],
): string {
  const langs = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([lang]) => lang);
  const langLabel = langs.length > 0 ? langs.join(", ") : "source";
  const count = files.length;
  const entryText =
    entryPoints.length > 0 ? ` Entry point: ${entryPoints[0]}.` : "";
  if (count === 1 && files[0]) {
    return `Single-file ${langLabel} repository (${files[0].path}).${entryText}`;
  }
  return `${langLabel} repository with ${count} indexed files.${entryText}`;
}

/** Direct and transitive dependents, plus tests and route files in the chain. */
export function impactFor(
  path: string,
  edges: { from_path: string; to_path: string }[],
  allPaths: string[],
) {
  const inbound = new Map<string, string[]>();
  for (const e of edges) {
    if (!inbound.has(e.to_path)) inbound.set(e.to_path, []);
    inbound.get(e.to_path)!.push(e.from_path);
  }

  const direct = [...new Set(inbound.get(path) ?? [])].filter((p) => p !== path);

  const indirect = new Set<string>();
  const queue = [...direct];
  while (queue.length) {
    const current = queue.shift()!;
    for (const parent of inbound.get(current) ?? []) {
      if (parent === path || direct.includes(parent) || indirect.has(parent)) continue;
      indirect.add(parent);
      queue.push(parent);
    }
  }

  const chain = new Set([path, ...direct, ...indirect]);
  const tests = allPaths.filter((p) => isTestFile(p) && chain.has(p));
  const routes = allPaths.filter((p) => isRouteFile(p) && chain.has(p));

  return {
    direct: direct.sort(),
    indirect: [...indirect].sort(),
    tests,
    routes,
  };
}
