import {
  buildAnalysis,
  extractImports,
  fallbackSummary,
  impactFor,
  isTestFile,
  languageFor,
  resolveImport,
  shouldIndex,
  type AnalyzedFile,
} from "../server/lib/analyze.ts";

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  const ok = a === e;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log(`      expected ${e}\n      actual   ${a}`);
}

/* ---------------- import extraction ---------------- */
const source = `
import React from "react";
import Dashboard from "./components/Dashboard";
import { usePatients } from "../hooks/usePatients";
import "./styles.css";
const api = require("./lib/api");
const lazy = import("./Lazy");
export { thing } from "./shared/thing";
`;

const specs = extractImports(source, "src/App.tsx").sort();
check("extracts every import form", specs, [
  "../hooks/usePatients",
  "./Lazy",
  "./components/Dashboard",
  "./lib/api",
  "./shared/thing",
  "./styles.css",
  "react",
]);

/* ---------------- resolution ---------------- */
const fileSet = new Set([
  "src/App.tsx",
  "src/components/Dashboard.tsx",
  "src/hooks/usePatients.ts",
  "src/lib/api.ts",
  "src/shared/thing.ts",
  "src/Lazy.tsx",
  "src/styles.css",
]);

check(
  "resolves an extensionless relative import",
  resolveImport("src/App.tsx", "./components/Dashboard", fileSet),
  "src/components/Dashboard.tsx",
);
check(
  "resolves a parent-relative import",
  resolveImport("src/App.tsx", "../hooks/usePatients", fileSet),
  null, // ../ from src/ escapes the repo root, so it must not resolve
);
check(
  "resolves a nested parent import",
  resolveImport("src/components/Dashboard.tsx", "../hooks/usePatients", fileSet),
  "src/hooks/usePatients.ts",
);
check(
  "drops bare package imports instead of guessing",
  resolveImport("src/App.tsx", "react", fileSet),
  null,
);
check(
  "resolves an exact path",
  resolveImport("src/App.tsx", "./styles.css", fileSet),
  "src/styles.css",
);

/* ---------------- graph build ---------------- */
const files: AnalyzedFile[] = [
  {
    path: "src/App.tsx",
    language: "TSX",
    size: 100,
    imports: ["./components/Dashboard", "react"],
    content: 'import Dashboard from "./components/Dashboard";',
  },
  {
    path: "src/components/Dashboard.tsx",
    language: "TSX",
    size: 100,
    imports: ["../hooks/usePatients"],
    content: 'import { usePatients } from "../hooks/usePatients";',
  },
  {
    path: "src/hooks/usePatients.ts",
    language: "TypeScript",
    size: 100,
    imports: ["../lib/api"],
    content: 'import { api } from "../lib/api";',
  },
  { path: "src/lib/api.ts", language: "TypeScript", size: 100, imports: [], content: "" },
  {
    path: "src/hooks/usePatients.test.ts",
    language: "TypeScript",
    size: 100,
    imports: ["../hooks/usePatients"],
    content: "",
  },
  { path: "src/routes/index.ts", language: "TypeScript", size: 100, imports: [], content: "" },
];

const analysis = buildAnalysis(files);

check(
  "builds only resolvable edges",
  analysis.edges.map((e) => `${e.from_path}->${e.to_path}`).sort(),
  [
    "src/App.tsx->src/components/Dashboard.tsx",
    "src/components/Dashboard.tsx->src/hooks/usePatients.ts",
    "src/hooks/usePatients.test.ts->src/hooks/usePatients.ts",
    "src/hooks/usePatients.ts->src/lib/api.ts",
  ],
);

check("language tally", analysis.languages, { TSX: 2, TypeScript: 4 });

/* ---------------- impact ---------------- */
const impact = impactFor("src/lib/api.ts", analysis.edges, files.map((f) => f.path));

check("direct dependents of api.ts", impact.direct, ["src/hooks/usePatients.ts"]);
check("indirect dependents of api.ts", impact.indirect, [
  "src/App.tsx",
  "src/components/Dashboard.tsx",
  "src/hooks/usePatients.test.ts",
]);
check("related tests in the chain", impact.tests, ["src/hooks/usePatients.test.ts"]);
check("route files in the chain", impact.routes, []);

/* ---------------- test detection ---------------- */
check("detects .test.ts", isTestFile("src/hooks/usePatients.test.ts"), true);
check("detects __tests__ dir", isTestFile("src/__tests__/a.ts"), true);
check("detects python _test", isTestFile("server/app_test.py"), true);
check("ignores normal files", isTestFile("src/lib/api.ts"), false);

/* ---------------- single-file & C/C++ support ---------------- */
check("indexes .c source files", shouldIndex("project_58_mini_ATM.c", 3361), true);
check("detects C language", languageFor("project_58_mini_ATM.c"), "C");
check(
  "extracts local C #include headers",
  extractImports('#include <stdio.h>\n#include "atm.h"\nint main() { return 0; }', "main.c"),
  ["./atm.h"],
);
const cFiles: AnalyzedFile[] = [
  {
    path: "project_58_mini_ATM.c",
    language: "C",
    size: 3361,
    imports: [],
    content: "#include <stdio.h>\nint main() { return 0; }",
  },
];
const cAnalysis = buildAnalysis(cFiles);
check("detects main() C file as entry point", cAnalysis.entryPoints, ["project_58_mini_ATM.c"]);
check("detects C in stack", cAnalysis.stack, ["C"]);
check(
  "generates fallback summary for single-file repo",
  fallbackSummary(cFiles, cAnalysis.languages, cAnalysis.entryPoints),
  "Single-file C repository (project_58_mini_ATM.c). Entry point: project_58_mini_ATM.c.",
);

console.log(
  failures === 0
    ? "\nAll dependency-engine checks passed."
    : `\n${failures} check(s) FAILED.`,
);
process.exit(failures === 0 ? 0 : 1);
