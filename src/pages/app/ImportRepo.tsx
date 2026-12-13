import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  GitBranch,
  Globe,
  Link2,
  Loader2,
  Lock,
} from "lucide-react";
import { api, ApiError, type RepoSummary } from "@/lib/api";
import { ErrorState } from "@/components/app/States";
import { Chip } from "@/components/ui";

const publicExamples = [
  "https://github.com/expressjs/express",
  "https://github.com/sindresorhus/is",
];

export default function ImportRepo() {
  const navigate = useNavigate();
  const [repoUrl, setRepoUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<RepoSummary | null>(null);

  async function pollUntilReady(repo: RepoSummary) {
    setProgress(repo);
    if (repo.status === "ready") {
      navigate(`/app/repo/${repo.id}`, { replace: true });
      return;
    }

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
    setError(
      "Indexing is taking longer than expected. You can open the repository and check back.",
    );
    setImporting(false);
  }

  async function handlePublicImport(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = repoUrl.trim();
    if (!trimmed) {
      setError("Please enter a GitHub repository URL.");
      return;
    }
    setError(null);
    setImporting(true);
    try {
      const repo = await api.importPublicUrl(trimmed);
      await pollUntilReady(repo);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not import this public repository.",
      );
      setImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/app"
        className="inline-flex w-fit items-center gap-1.5 font-sans text-[14px] text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} />
        Back to repositories
      </Link>

      <div>
        <h1 className="font-display text-[30px] font-semibold tracking-[-0.04em] text-ink">
          Import a repository
        </h1>
        <p className="mt-1 font-sans text-[15px] text-muted">
          Understand any codebase — even one you didn’t write. Analyse any public
          GitHub repository by URL.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      {importing && progress && (
        <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Loader2 size={17} className="animate-spin text-rose" />
            <p className="font-display text-[17px] font-semibold text-ink">
              Indexing {progress.full_name}
            </p>
            <Chip
              tone={progress.visibility === "private" ? "rose" : "sage"}
              className="!text-[12px]"
            >
              {progress.visibility === "private" ? (
                <Lock size={11} />
              ) : (
                <Globe size={11} />
              )}
              {progress.visibility === "private" ? "Private" : "Public"}
            </Chip>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <GitBranch size={12} />
              {progress.default_branch}
            </span>
            {progress.commit_sha && (
              <span>commit {progress.commit_sha.slice(0, 7)}</span>
            )}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-rose transition-all duration-700"
              style={{ width: progress.status === "ready" ? "100%" : "60%" }}
            />
          </div>
          <p className="type-body !text-[14px]">
            {progress.file_count > 0
              ? `${progress.file_count} files read so far…`
              : "Fetching the repository tree and source files…"}
          </p>
        </div>
      )}

      {!importing && (
        <form
          onSubmit={handlePublicImport}
          className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6"
        >
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-[18px] font-semibold text-ink">
                Analyse any public GitHub repository
              </h2>
              <Chip tone="sage" className="!text-[12px]">
                No GitHub login required
              </Chip>
            </div>
            <p className="type-body !text-[14.5px]">
              Paste any public GitHub repository URL — owned by you, another developer,
              or an organization. Archly fetches its file tree, maps dependencies, and
              builds the full architecture workspace.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Link2
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b3aab6]"
              />
              <input
                id="github-repo-url"
                name="repoUrl"
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/owner/repository"
                aria-label="GitHub repository URL"
                className="h-11 w-full rounded-btn border border-line bg-canvas pl-10 pr-3.5 font-sans text-[15px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:bg-surface focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!repoUrl.trim()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-btn bg-ink px-5 font-sans text-[14px] font-medium text-surface transition-colors hover:bg-rose disabled:opacity-50"
            >
              Import &amp; analyse
              <ArrowUpRight size={15} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-sans text-[12.5px] text-muted">
              Try a public repository:
            </span>
            {publicExamples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setError(null);
                  setRepoUrl(example);
                }}
                className="rounded-chip border border-line bg-canvas px-2.5 py-1 font-mono text-[12px] text-muted transition-colors hover:border-rose/50 hover:text-ink"
              >
                {example.replace("https://github.com/", "")}
              </button>
            ))}
          </div>
        </form>
      )}
    </div>
  );
}
