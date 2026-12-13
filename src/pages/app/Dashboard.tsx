import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  FolderGit2,
  GitBranch,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { api, ApiError, type RepoSummary } from "@/lib/api";
import { EmptyState, ErrorState, Loading } from "@/components/app/States";
import { Chip } from "@/components/ui";
import { ArchlyMark } from "@/components/Doodles";

const statusTone = {
  ready: "sage",
  indexing: "tan",
  pending: "tan",
  failed: "rose",
} as const;

export function StatusChip({ status }: { status: RepoSummary["status"] }) {
  return (
    <Chip tone={statusTone[status]} className="capitalize">
      {status === "indexing" && <Loader2 size={9} className="animate-spin" />}
      {status}
    </Chip>
  );
}

export default function Dashboard() {
  const [repos, setRepos] = useState<RepoSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      setRepos(await api.listRepos());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load repositories.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Remove ${name} and its index from Archly?`)) return;
    setDeleting(id);
    try {
      await api.deleteRepo(id);
      setRepos((prev) => prev?.filter((r) => r.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove the repository.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-semibold tracking-[-0.04em] text-ink">
            Repositories
          </h1>
          <p className="type-body mt-1 !text-[13.5px]">
            Everything you have imported into Archly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-8 items-center gap-1.5 rounded-btn border border-line bg-surface px-2.5 font-sans text-[12.5px] text-muted transition-colors hover:text-ink"
          >
            <RefreshCw size={12} />
            Refresh
          </button>
          <Link
            to="/app/import"
            className="inline-flex h-8 items-center gap-1.5 rounded-btn bg-ink px-3 font-sans text-[12.5px] font-medium text-surface transition-colors hover:bg-[#413647]"
          >
            Connect repo
            <ArrowUpRight size={13} strokeWidth={1.6} />
          </Link>
        </div>
      </div>

      {error && (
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
      )}

      {repos === null && !error && <Loading label="Loading repositories…" />}

      {repos?.length === 0 && (
        <EmptyState
          icon={<ArchlyMark className="h-10 w-10 text-rose/60" />}
          title="No repositories yet"
          message="Connect a GitHub repository and Archly will map its structure, dependencies and modules."
          action={
            <Link
              to="/app/import"
              className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-btn bg-ink px-3.5 font-sans text-[12.5px] font-medium text-surface"
            >
              <FolderGit2 size={13} />
              Connect your first repository
            </Link>
          }
        />
      )}

      {repos && repos.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {repos.map((repo) => (
            <div
              key={repo.id}
              className="group flex flex-col gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-[#ddd5da]"
            >
              <div className="flex items-start justify-between gap-2">
                <Link to={`/app/repo/${repo.id}`} className="min-w-0">
                  <p className="truncate font-display text-[15px] font-semibold text-ink">
                    {repo.full_name}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted">
                    <span className="flex items-center gap-1">
                      <GitBranch size={9} />
                      {repo.default_branch}
                    </span>
                    {repo.commit_sha && (
                      <span>{repo.commit_sha.slice(0, 7)}</span>
                    )}
                    <span className="inline-flex items-center gap-0.5 font-sans text-[10px]">
                      {repo.visibility === "private" ? (
                        <Lock size={9} />
                      ) : (
                        <Globe size={9} />
                      )}
                      {repo.visibility === "private" ? "Private" : "Public"}
                    </span>
                  </div>
                </Link>
                <StatusChip status={repo.status} />
              </div>

              <p className="type-body line-clamp-2 min-h-[38px] !text-[12.5px] !leading-[1.55]">
                {repo.description || repo.summary || "No description on GitHub."}
              </p>

              <div className="flex flex-wrap items-center gap-1">
                {repo.stack.slice(0, 4).map((s) => (
                  <Chip key={s} className="!py-0 !text-[10px]">
                    {s}
                  </Chip>
                ))}
                {repo.stack.length === 0 && (
                  <span className="type-eyebrow">Not analysed yet</span>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-line pt-2.5">
                <span className="type-eyebrow">
                  {repo.file_count > 0 ? `${repo.file_count} files indexed` : "Not indexed"}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleDelete(repo.id, repo.full_name)}
                    disabled={deleting === repo.id}
                    className="flex h-7 w-7 items-center justify-center rounded-chip text-[#b3aab6] transition-colors hover:bg-blush hover:text-[#b06d80] disabled:opacity-50"
                    aria-label={`Remove ${repo.full_name}`}
                  >
                    {deleting === repo.id ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Trash2 size={12} />
                    )}
                  </button>
                  <Link
                    to={`/app/repo/${repo.id}`}
                    className="flex h-7 items-center gap-1 rounded-chip px-2 font-sans text-[12px] font-medium text-ink transition-colors hover:bg-canvas"
                  >
                    Open
                    <ArrowUpRight size={11} strokeWidth={1.7} />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
