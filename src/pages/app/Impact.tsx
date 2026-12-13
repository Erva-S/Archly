import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileCode2,
  FlaskConical,
  Loader2,
  Route,
  ShieldAlert,
  Sparkles,
  Waypoints,
} from "lucide-react";
import { api, ApiError, type ImpactResult, type RepoFile } from "@/lib/api";
import { useRepo } from "./RepoLayout";
import { ErrorState } from "@/components/app/States";
import { Chip } from "@/components/ui";
import { clsx } from "@/lib/clsx";

export default function Impact() {
  const { repo } = useRepo();
  const [params, setParams] = useSearchParams();
  const [files, setFiles] = useState<RepoFile[] | null>(null);
  const [query, setQuery] = useState("");
  const [path, setPath] = useState(params.get("file") ?? "");
  const [result, setResult] = useState<ImpactResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (repo.status !== "ready") return;
    api
      .files(repo.id)
      .then(setFiles)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Could not load files."),
      );
  }, [repo.id, repo.status]);

  const filtered = useMemo(() => {
    if (!files) return [];
    const q = query.trim().toLowerCase();
    return (q ? files.filter((f) => f.path.toLowerCase().includes(q)) : files).slice(0, 60);
  }, [files, query]);

  async function analyse(target: string) {
    setPath(target);
    setParams({ file: target }, { replace: true });
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api.impact(repo.id, target));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not analyse that file.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const initial = params.get("file");
    if (initial && repo.status === "ready" && !result && !busy) void analyse(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo.status]);

  if (repo.status !== "ready") {
    return (
      <div className="flex items-center gap-2 rounded-card border border-line bg-surface px-4 py-3">
        <Loader2 size={14} className="animate-spin text-rose" />
        <p className="type-body !text-[13px]">
          Impact analysis needs a finished dependency map.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[310px_1fr]">
      {/* file picker */}
      <aside className="flex h-[560px] flex-col overflow-hidden rounded-card border border-line bg-surface">
        <div className="border-b border-line p-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a file…"
            className="h-9 w-full rounded-btn border border-line bg-canvas px-3 font-sans text-[14px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:outline-none"
          />
        </div>
        <div className="flex-1 overflow-auto p-2 mock-scroll">
          {files === null ? (
            <div className="flex items-center gap-2 p-2 text-muted">
              <Loader2 size={14} className="animate-spin text-rose" />
              <span className="font-sans text-[13.5px]">Loading…</span>
            </div>
          ) : filtered.length === 0 ? (
            <p className="p-2 font-sans text-[13.5px] text-muted">No files match.</p>
          ) : (
            filtered.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => void analyse(f.path)}
                className={clsx(
                  "flex w-full items-center gap-2 rounded-chip px-2 py-1.5 text-left transition-colors",
                  path === f.path ? "bg-blush" : "hover:bg-canvas",
                )}
              >
                <FileCode2 size={13} className="shrink-0 text-[#b3aab6]" />
                <span className="truncate font-mono text-[13px] text-[#5f5462]">
                  {f.path}
                </span>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* result */}
      <div className="flex flex-col gap-3">
        {error && <ErrorState message={error} />}

        {!path && !error && (
          <div className="flex h-[560px] flex-col items-center justify-center gap-2.5 rounded-card border border-dashed border-line bg-surface px-6 text-center">
            <Waypoints size={26} className="text-[#c3bbc6]" />
            <p className="font-display text-[18px] font-semibold text-ink">
              Pick a file to trace
            </p>
            <p className="max-w-[400px] font-sans text-[14.5px] leading-[1.6] text-muted">
              Archly walks the dependency graph to find what a change could
              touch — and marks clearly what is verified versus suggested.
            </p>
          </div>
        )}

        {busy && (
          <div className="flex h-[560px] items-center justify-center gap-2.5 rounded-card border border-line bg-surface">
            <Loader2 size={17} className="animate-spin text-rose" />
            <span className="font-sans text-[15px] text-muted">Tracing the ripple effect…</span>
          </div>
        )}

        {result && !busy && (
          <div className="flex flex-col gap-4">
            <div className="rounded-card border border-line bg-surface p-5">
              <p className="font-sans text-[12px] uppercase tracking-[0.08em] text-muted">
                Selected file
              </p>
              <p className="mt-1 font-mono text-[14.5px] font-medium text-ink">{result.file}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Chip tone="rose" className="!text-[12.5px]">{result.direct.length} direct</Chip>
                <Chip tone="lilac" className="!text-[12.5px]">{result.indirect.length} indirect</Chip>
                <Chip tone="sage" className="!text-[12.5px]">{result.tests.length} tests</Chip>
                <Chip tone="tan" className="!text-[12.5px]">{result.routes.length} routes</Chip>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Panel
                title="Direct dependents"
                icon={<FileCode2 size={14} />}
                items={result.direct}
                empty="Nothing imports this file directly."
                verified
              />
              <Panel
                title="Indirect dependents"
                icon={<Waypoints size={14} />}
                items={result.indirect}
                empty="No second-degree dependents."
                verified
              />
              <Panel
                title="Related tests"
                icon={<FlaskConical size={14} />}
                items={result.tests}
                empty="No test files reference this module."
                verified
              />
              <Panel
                title="Potentially affected routes"
                icon={<Route size={14} />}
                items={result.routes}
                empty="No route files appear in the dependency chain."
                verified
              />
            </div>

            <div className="rounded-card border border-[#efe1c9] bg-[#fbf7ef] p-5">
              <div className="flex items-center gap-2">
                <ShieldAlert size={15} className="text-[#a37f4d]" />
                <p className="font-display text-[16px] font-semibold text-[#7a5f34]">
                  Potential risks
                </p>
                <span className="ml-1 rounded-chip border border-[#efe1c9] bg-[#f8f1e6] px-2 py-0.5 font-sans text-[11px] text-[#a37f4d]">
                  derived from the dependency map
                </span>
              </div>
              {result.ai_notes && (
                <p className="mt-2.5 font-sans text-[14.5px] leading-[1.65] text-[#7a6a4e]">
                  {result.ai_notes}
                </p>
              )}
              {result.risks.length > 0 ? (
                <ul className="mt-2.5 flex list-inside list-disc flex-col gap-1.5">
                  {result.risks.map((r) => (
                    <li key={r} className="font-sans text-[14.5px] text-[#7a6a4e]">
                      {r}
                    </li>
                  ))}
                </ul>
              ) : (
                !result.ai_notes && (
                  <p className="mt-2.5 font-sans text-[14.5px] text-[#7a6a4e]">
                    No risk notes were generated for this file.
                  </p>
                )
              )}
              <p className="mt-3 flex items-center gap-1.5 font-sans text-[12.5px] text-[#a37f4d]">
                <Sparkles size={11} />
                Suggestions from the model — not verified against the code.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Panel({
  title,
  icon,
  items,
  empty,
  verified,
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
  empty: string;
  verified?: boolean;
}) {
  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <div className="flex items-center gap-2">
        <span className="text-[#a9a0ab]">{icon}</span>
        <p className="font-display text-[15.5px] font-semibold text-ink">{title}</p>
        <span className="ml-auto font-mono text-[12.5px] text-muted">{items.length}</span>
      </div>
      {verified && (
        <span className="mt-1.5 inline-block rounded-chip border border-[#dbe7df] bg-[#eef3ef] px-2 py-0.5 font-sans text-[11px] text-[#5c7d69]">
          statically verified
        </span>
      )}
      {items.length === 0 ? (
        <p className="mt-2.5 font-sans text-[14px] text-muted">{empty}</p>
      ) : (
        <ul className="mt-2.5 flex max-h-[160px] flex-col gap-1.5 overflow-auto mock-scroll">
          {items.map((i) => (
            <li key={i} className="truncate font-mono text-[13px] text-[#5f5462]">
              {i}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
