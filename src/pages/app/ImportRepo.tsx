import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  FolderGit2,
  Loader2,
  Lock,
  Search,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api, ApiError, type RepoSummary } from "@/lib/api";
import { EmptyState, ErrorState, SetupNotice } from "@/components/app/States";
import { clsx } from "@/lib/clsx";

type GhRepo = { full_name: string; description: string | null; private: boolean };

export default function ImportRepo() {
  const navigate = useNavigate();
  const [health, setHealth] = useState<{ github: boolean } | null>(null);
  const [repos, setRepos] = useState<GhRepo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<RepoSummary | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const h = await api.health();
        if (!alive) return;
        setHealth(h);
        if (h.github) {
          const list = await api.githubRepos();
          if (alive) setRepos(list);
        }
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : "Could not reach the API.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!repos) return [];
    const q = query.trim().toLowerCase();
    return q ? repos.filter((r) => r.full_name.toLowerCase().includes(q)) : repos;
  }, [repos, query]);

  async function startImport() {
    if (!selected) return;
    setError(null);
    setImporting(true);
    try {
      const repo = await api.importRepo(selected);
      setProgress(repo);

      // Poll the index status until the server reports a terminal state.
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const status = await api.repoStatus(repo.id);
        setProgress((p) => (p ? { ...p, ...status } : p));
        if (status.status === "ready") {
          navigate(`/app/repo/${repo.id}`, { replace: true });
          return;
        }
        if (status.status === "failed") {
          setError(status.error ?? "Indexing failed.");
          setImporting(false);
          return;
        }
      }
      setError("Indexing is taking longer than expected. You can open the repository and check back.");
      setImporting(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not import the repository.");
      setImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/app"
        className="inline-flex w-fit items-center gap-1.5 font-sans text-[12.5px] text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={13} />
        Back to repositories
      </Link>

      <div>
        <h1 className="font-display text-[26px] font-semibold tracking-[-0.04em] text-ink">
          Connect a repository
        </h1>
        <p className="type-body mt-1 !text-[13.5px]">
          Pick a GitHub repository. Archly reads the files, extracts imports, and
          builds the architecture map.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      {health && !health.github && (
        <SetupNotice title="GitHub isn’t configured yet">
          Add a <code className="font-mono text-[12px]">GITHUB_TOKEN</code> with read
          access to repository contents to <code className="font-mono text-[12px]">.env</code>{" "}
          on the server, then restart the API. The token is never sent to the browser —
          only the repository list this endpoint returns.
        </SetupNotice>
      )}

      {importing && progress && (
        <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
          <div className="flex items-center gap-2">
            <Loader2 size={15} className="animate-spin text-rose" />
            <p className="font-display text-[15px] font-semibold text-ink">
              Indexing {progress.full_name}
            </p>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-rose transition-all duration-700"
              style={{ width: progress.status === "ready" ? "100%" : "60%" }}
            />
          </div>
          <p className="type-body !text-[12.5px]">
            {progress.file_count > 0
              ? `${progress.file_count} files read so far…`
              : "Fetching the repository tree…"}
          </p>
        </div>
      )}

      {health?.github && !importing && (
        <>
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b3aab6]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your repositories…"
              className="h-10 w-full rounded-btn border border-line bg-surface pl-9 pr-3 font-sans text-[13.5px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:outline-none"
            />
          </div>

          {repos === null && (
            <div className="flex items-center gap-2 py-6 text-muted">
              <Loader2 size={14} className="animate-spin text-rose" />
              <span className="type-body !text-[13px]">Loading your GitHub repositories…</span>
            </div>
          )}

          {repos?.length === 0 && (
            <EmptyState
              icon={<FolderGit2 size={22} />}
              title="No repositories available"
              message="The configured GitHub token cannot see any repositories. Check that it has read access to contents and metadata."
            />
          )}

          {filtered.length > 0 && (
            <div className="flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {filtered.map((r) => (
                <button
                  key={r.full_name}
                  type="button"
                  onClick={() => setSelected(r.full_name)}
                  className={clsx(
                    "flex items-center gap-3 px-4 py-3 text-left transition-colors",
                    selected === r.full_name ? "bg-blush/50" : "hover:bg-canvas",
                  )}
                >
                  <span
                    className={clsx(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      selected === r.full_name
                        ? "border-rose bg-rose text-white"
                        : "border-line bg-surface",
                    )}
                  >
                    {selected === r.full_name && <Check size={10} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-sans text-[13px] font-medium text-ink">
                        {r.full_name}
                      </span>
                      {r.private && (
                        <Lock size={10} className="shrink-0 text-[#b3aab6]" />
                      )}
                    </span>
                    {r.description && (
                      <span className="mt-0.5 block truncate font-sans text-[11.5px] text-muted">
                        {r.description}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-line pt-4">
            <p className="type-eyebrow">
              {selected ? `Selected: ${selected}` : "Select a repository to continue"}
            </p>
            <button
              type="button"
              onClick={() => void startImport()}
              disabled={!selected}
              className="inline-flex h-9 items-center gap-1.5 rounded-btn bg-ink px-3.5 font-sans text-[12.5px] font-medium text-surface transition-colors hover:bg-[#413647] disabled:opacity-50"
            >
              Import &amp; analyse
            </button>
          </div>
        </>
      )}
    </div>
  );
}
