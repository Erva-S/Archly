import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight,
  FileCode2,
  Folder,
  GitBranch,
  Layers,
  Loader2,
  Sparkles,
} from "lucide-react";
import { api, ApiError, type RepoFile } from "@/lib/api";
import { useRepo } from "./RepoLayout";
import { ErrorState } from "@/components/app/States";
import { Chip } from "@/components/ui";
import { clsx } from "@/lib/clsx";

/* ------------------------------------------------------------------ */
/* directory tree                                                      */
/* ------------------------------------------------------------------ */

type DirNode = { name: string; path: string; children: Map<string, DirNode>; files: RepoFile[] };

function buildTree(files: RepoFile[]): DirNode {
  const root: DirNode = { name: "", path: "", children: new Map(), files: [] };
  for (const file of files) {
    const parts = file.path.split("/");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const name = parts[i];
      const path = parts.slice(0, i + 1).join("/");
      if (!node.children.has(name)) {
        node.children.set(name, { name, path, children: new Map(), files: [] });
      }
      node = node.children.get(name)!;
    }
    node.files.push(file);
  }
  return root;
}

function TreeBranch({ node, depth = 0 }: { node: DirNode; depth?: number }) {
  const [open, setOpen] = useState(depth < 1);
  const dirs = [...node.children.values()].sort((a, b) => a.name.localeCompare(b.name));
  const files = [...node.files].sort((a, b) => a.path.localeCompare(b.path));

  return (
    <div className="flex flex-col">
      {dirs.map((dir) => (
        <div key={dir.path}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex w-full items-center gap-1.5 rounded-chip py-[3px] pr-2 text-left transition-colors hover:bg-canvas"
            style={{ paddingLeft: 4 + depth * 12 }}
          >
            <ChevronRight
              size={13}
              className={clsx("shrink-0 text-[#c3bbc6] transition-transform", open && "rotate-90")}
            />
            <Folder size={13} strokeWidth={1.7} className="shrink-0 text-lilac" />
            <span className="font-sans text-[13.5px] text-[#5f5462]">{dir.name}</span>
          </button>
          {open && <TreeBranch node={dir} depth={depth + 1} />}
        </div>
      ))}
      {files.map((file) => (
        <div
          key={file.path}
          className="flex items-center gap-1.5 rounded-chip py-[4px] pr-2"
          style={{ paddingLeft: 4 + depth * 12 }}
        >
          <span className="w-[13px] shrink-0" />
          <FileCode2 size={13} strokeWidth={1.7} className="shrink-0 text-[#b3aab6]" />
          <span className="truncate font-sans text-[13.5px] text-[#6f6572]">
            {file.path.split("/").pop()}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function Overview() {
  const { repo, reanalyze, reanalyzing } = useRepo();
  const [files, setFiles] = useState<RepoFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (repo.status !== "ready") {
      setFiles([]);
      return;
    }
    let alive = true;
    api
      .files(repo.id)
      .then((f) => alive && setFiles(f))
      .catch((err) =>
        alive
          ? setError(err instanceof ApiError ? err.message : "Could not load the file index.")
          : undefined,
      );
    return () => {
      alive = false;
    };
  }, [repo.id, repo.status]);

  const tree = useMemo(() => (files ? buildTree(files) : null), [files]);

  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of files ?? []) {
      if (!f.language) continue;
      counts.set(f.language, (counts.get(f.language) ?? 0) + 1);
    }
    const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count, pct: Math.round((count / total) * 100) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [files]);

  const keyModules = useMemo(() => {
    if (!files) return [];
    const inbound = new Map<string, number>();
    for (const f of files) {
      for (const target of f.imports) {
        inbound.set(target, (inbound.get(target) ?? 0) + 1);
      }
    }
    return [...inbound.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([path, count]) => ({ path, count }));
  }, [files]);

  return (
    <div className="flex flex-col gap-5">
      {repo.status === "indexing" || repo.status === "pending" ? (
        <div className="flex items-center gap-2.5 rounded-card border border-[#efe1c9] bg-[#fbf7ef] px-4 py-3">
          <Loader2 size={14} className="animate-spin text-tan" />
          <p className="type-body !text-[13px] text-[#7a6a4e]">
            Archly is reading {repo.full_name} and extracting dependencies. This page
            updates on its own.
          </p>
        </div>
      ) : repo.status === "failed" ? (
        <ErrorState
          title="Indexing failed"
          message={repo.error ?? "The repository could not be analysed."}
          action={
            <button
              type="button"
              onClick={() => void reanalyze()}
              disabled={reanalyzing}
              className="inline-flex h-8 items-center gap-1.5 rounded-btn bg-ink px-3 font-sans text-[12px] font-medium text-surface transition-colors hover:bg-rose disabled:opacity-50"
            >
              {reanalyzing && <Loader2 size={12} className="animate-spin" />}
              Re-analyse repository
            </button>
          }
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        {/* left column */}
        <div className="flex flex-col gap-4">
          <section className="rounded-card border border-line bg-surface p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-semibold text-ink">About</h2>
              {!repo.description && repo.summary && (
                <span className="font-sans text-[12px] text-muted">Generated from code</span>
              )}
            </div>
            <p className="mt-2.5 font-sans text-[15px] leading-[1.65] text-muted">
              {repo.description ||
                repo.summary ||
                "This repository has no description on GitHub yet."}
            </p>
            {repo.stack.length > 0 && (
              <div className="mt-3.5 flex flex-wrap gap-2">
                {repo.stack.map((s) => (
                  <Chip key={s} tone="neutral" className="!text-[12.5px]">
                    {s}
                  </Chip>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-card border border-line bg-surface p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] font-semibold text-ink">
                Directory structure
              </h2>
              <span className="font-sans text-[13px] text-muted">
                {files ? `${files.length} indexed files` : "—"}
              </span>
            </div>
            {error ? (
              <ErrorState className="mt-3" message={error} />
            ) : files === null ? (
              <div className="mt-3 flex items-center gap-2 text-muted">
                <Loader2 size={14} className="animate-spin text-rose" />
                <span className="font-sans text-[13.5px]">Reading the tree…</span>
              </div>
            ) : files.length === 0 ? (
              <p className="mt-3 font-sans text-[14.5px] text-muted">
                The file tree appears here once indexing finishes.
              </p>
            ) : (
              <div className="mt-3 max-h-[360px] overflow-auto mock-scroll">
                {tree && <TreeBranch node={tree} />}
              </div>
            )}
          </section>
        </div>

        {/* right column */}
        <div className="flex flex-col gap-4">
          <section className="rounded-card border border-line bg-surface p-6">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold text-ink">
              <Layers size={15} className="text-[#a9a0ab]" />
              Languages
            </h2>
            {languages.length === 0 ? (
              <p className="mt-2.5 font-sans text-[14.5px] text-muted">No languages detected yet.</p>
            ) : (
              <>
                <div className="mt-3.5 flex h-2 w-full overflow-hidden rounded-full bg-line">
                  {languages.map((l, i) => (
                    <span
                      key={l.name}
                      className={clsx(
                        "h-full",
                        ["bg-rose", "bg-lilac", "bg-sage", "bg-tan", "bg-[#c3bbc6]", "bg-ink/40"][i % 6],
                      )}
                      style={{ width: `${l.pct}%` }}
                    />
                  ))}
                </div>
                <ul className="mt-3.5 flex flex-col gap-2">
                  {languages.map((l, i) => (
                    <li key={l.name} className="flex items-center gap-2.5">
                      <span
                        className={clsx(
                          "h-2 w-2 rounded-full",
                          ["bg-rose", "bg-lilac", "bg-sage", "bg-tan", "bg-[#c3bbc6]", "bg-ink/40"][i % 6],
                        )}
                      />
                      <span className="font-sans text-[14px] text-[#5f5462]">{l.name}</span>
                      <span className="ml-auto font-mono text-[12.5px] text-muted">{l.pct}%</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="rounded-card border border-line bg-surface p-6">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold text-ink">
              <GitBranch size={15} className="text-[#a9a0ab]" />
              Entry points
            </h2>
            {repo.entry_points.length === 0 ? (
              <p className="mt-2.5 font-sans text-[14.5px] text-muted">None detected.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-1.5">
                {repo.entry_points.map((p) => (
                  <li key={p} className="font-mono text-[13px] text-[#5f5462]">
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-card border border-line bg-surface p-6">
            <h2 className="flex items-center gap-2 font-display text-[17px] font-semibold text-ink">
              <Sparkles size={15} className="text-rose" />
              Key modules
            </h2>
            <p className="mt-1 font-sans text-[13px] text-muted">
              {keyModules.length > 0
                ? "Most depended-upon files"
                : files && files.length > 0
                  ? "Standalone files (no internal imports)"
                  : "Most depended-upon files"}
            </p>
            {keyModules.length === 0 ? (
              files && files.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {files.slice(0, 6).map((f) => (
                    <li key={f.path} className="flex items-center gap-2">
                      <FileCode2 size={13} className="shrink-0 text-[#b3aab6]" />
                      <span className="truncate font-mono text-[13px] text-[#5f5462]">
                        {f.path}
                      </span>
                      <span className="ml-auto shrink-0 rounded-chip bg-canvas px-2 py-0.5 font-mono text-[11.5px] text-muted">
                        standalone
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 font-sans text-[14.5px] text-muted">
                  Dependency counts appear after indexing.
                </p>
              )
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {keyModules.map((m) => (
                  <li key={m.path} className="flex items-center gap-2">
                    <FileCode2 size={13} className="shrink-0 text-[#b3aab6]" />
                    <span className="truncate font-mono text-[13px] text-[#5f5462]">
                      {m.path}
                    </span>
                    <span className="ml-auto shrink-0 rounded-chip bg-canvas px-2 py-0.5 font-mono text-[11.5px] text-muted">
                      {m.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="architecture"
              className="mt-4 inline-flex items-center gap-1 font-sans text-[14px] font-medium text-ink underline underline-offset-2"
            >
              Open the architecture map
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
