import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useOutletContext, useParams } from "react-router-dom";
import { ArrowLeft, GitBranch, Globe, Loader2, Lock, RefreshCw } from "lucide-react";
import { api, ApiError, type RepoSummary } from "@/lib/api";
import { ErrorState, FullPageSpinner } from "@/components/app/States";
import { Chip } from "@/components/ui";
import { StatusChip } from "./Dashboard";
import { clsx } from "@/lib/clsx";

export type RepoCtx = { repo: RepoSummary; refresh: () => void; reanalyze: () => Promise<void>; reanalyzing: boolean };

export function useRepo() {
  return useOutletContext<RepoCtx>();
}

const tabs = [
  { to: ".", label: "Overview", end: true },
  { to: "architecture", label: "Architecture" },
  { to: "assistant", label: "Assistant" },
  { to: "impact", label: "Impact" },
  { to: "docs", label: "Docs" },
];

export default function RepoLayout() {
  const { repoId } = useParams<{ repoId: string }>();
  const [repo, setRepo] = useState<RepoSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);

  const load = useCallback(async () => {
    if (!repoId) return;
    setRefreshing(true);
    try {
      const next = await api.getRepo(repoId);
      setRepo(next);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the repository.");
    } finally {
      setRefreshing(false);
    }
  }, [repoId]);

  const reanalyze = useCallback(async () => {
    if (!repoId) return;
    setReanalyzing(true);
    try {
      const next = await api.reanalyzeRepo(repoId);
      setRepo(next);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not re-analyse the repository.");
    } finally {
      setReanalyzing(false);
    }
  }, [repoId]);

  useEffect(() => {
    void load();
  }, [load]);

  // While indexing, poll so the header status and counts stay live.
  useEffect(() => {
    if (!repo || (repo.status !== "indexing" && repo.status !== "pending")) return;
    const t = setInterval(() => void load(), 3000);
    return () => clearInterval(t);
  }, [repo, load]);

  if (error && !repo) {
    return (
      <div className="flex flex-col gap-4">
        <Link
          to="/app"
          className="inline-flex w-fit items-center gap-1.5 font-sans text-[12.5px] text-muted hover:text-ink"
        >
          <ArrowLeft size={13} />
          Back to repositories
        </Link>
        <ErrorState
          message={error}
          action={
            <button
              type="button"
              onClick={() => void load()}
              className="font-sans text-[12.5px] font-medium text-ink underline underline-offset-2"
            >
              Try again
            </button>
          }
        />
      </div>
    );
  }

  if (!repo) return <FullPageSpinner label="Opening repository…" />;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 font-sans text-[14px] text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft size={14} />
            Repositories
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-[28px] font-semibold tracking-[-0.04em] text-ink sm:text-[32px]">
              {repo.full_name}
            </h1>
            <Chip tone={repo.visibility === "private" ? "rose" : "neutral"} className="!text-[12px]">
              {repo.visibility === "private" ? <Lock size={11} /> : <Globe size={11} />}
              {repo.visibility === "private" ? "Private" : "Public"}
            </Chip>
            <StatusChip status={repo.status} />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-3.5">
            <span className="flex items-center gap-1 font-mono text-[12.5px] text-muted">
              <GitBranch size={12} />
              {repo.default_branch}
            </span>
            {repo.commit_sha && (
              <span className="font-mono text-[12.5px] text-muted">
                @{repo.commit_sha.slice(0, 7)}
              </span>
            )}
            <span className="font-sans text-[13px] text-muted">
              {repo.file_count > 0 ? `${repo.file_count} files indexed` : "Awaiting index"}
            </span>
            {repo.indexed_at && (
              <span className="font-sans text-[13px] text-muted">
                Indexed {new Date(repo.indexed_at).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void reanalyze()}
            disabled={reanalyzing || repo.status === "indexing" || repo.status === "pending"}
            className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-surface px-3.5 font-sans text-[13.5px] text-ink transition-colors hover:border-rose/60 disabled:opacity-50"
          >
            {reanalyzing ? (
              <Loader2 size={13} className="animate-spin text-rose" />
            ) : (
              <RefreshCw size={13} />
            )}
            Re-analyse
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-surface px-3.5 font-sans text-[13.5px] text-muted transition-colors hover:text-ink"
          >
            {refreshing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <RefreshCw size={13} />
            )}
            Refresh
          </button>
        </div>
      </div>

      <nav className="flex gap-1.5 overflow-x-auto border-b border-line no-scrollbar" aria-label="Repository">
        {tabs.map((t) => (
          <NavLink
            key={t.label}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              clsx(
                "relative shrink-0 px-3.5 py-3 font-sans text-[15px] transition-colors",
                isActive
                  ? "font-medium text-ink after:absolute after:inset-x-2 after:-bottom-px after:h-[2px] after:rounded-full after:bg-rose"
                  : "text-muted hover:text-ink",
              )
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <Outlet
        context={
          {
            repo,
            refresh: () => void load(),
            reanalyze,
            reanalyzing,
          } satisfies RepoCtx
        }
      />
    </div>
  );
}
