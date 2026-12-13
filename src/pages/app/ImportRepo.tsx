import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  FolderGit2,
  GitBranch,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  Search,
  Unplug,
} from "lucide-react";
import {
  api,
  ApiError,
  type GithubConnectionState,
  type GithubRepoItem,
  type RepoSummary,
} from "@/lib/api";
import { EmptyState, ErrorState } from "@/components/app/States";
import { Chip } from "@/components/ui";
import { clsx } from "@/lib/clsx";

type ImportTab = "public" | "github";

const publicExamples = [
  "https://github.com/expressjs/express",
  "https://github.com/sindresorhus/is",
];

export default function ImportRepo() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState<ImportTab>(() =>
    searchParams.get("github") || searchParams.get("github_error") ? "github" : "public",
  );

  const [repoUrl, setRepoUrl] = useState("");
  const [connState, setConnState] = useState<GithubConnectionState | null>(null);
  const [repos, setRepos] = useState<GithubRepoItem[] | null>(null);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [includePrivate, setIncludePrivate] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);
  const [patToken, setPatToken] = useState("");
  const [savingToken, setSavingToken] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [error, setError] = useState<string | null>(() => searchParams.get("github_error"));
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<RepoSummary | null>(null);

  async function loadGithubState() {
    setLoadingRepos(true);
    try {
      const state = await api.githubConnection();
      setConnState(state);
      if (state.connected) {
        const list = await api.githubRepos();
        setRepos(list);
      } else {
        setRepos(null);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load GitHub connection.",
      );
    } finally {
      setLoadingRepos(false);
    }
  }

  useEffect(() => {
    void loadGithubState();
  }, []);

  useEffect(() => {
    const ghStatus = searchParams.get("github");
    const ghError = searchParams.get("github_error");
    if (ghStatus || ghError) {
      setTab("github");
      if (ghError) setError(ghError);
      const next = new URLSearchParams(searchParams);
      next.delete("github");
      next.delete("github_error");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const filtered = useMemo(() => {
    if (!repos) return [];
    const q = query.trim().toLowerCase();
    return q ? repos.filter((r) => r.full_name.toLowerCase().includes(q)) : repos;
  }, [repos, query]);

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

  async function handleGithubImport() {
    if (!selected) return;
    setError(null);
    setImporting(true);
    try {
      const repo = await api.importGithubRepo(selected);
      await pollUntilReady(repo);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not import the repository.",
      );
      setImporting(false);
    }
  }

  async function handleConnectGithub(requestPrivate: boolean) {
    setError(null);
    setAuthorizing(true);
    try {
      const { url } = await api.startGithubOAuth(requestPrivate);
      window.location.href = url;
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not start GitHub authorization.",
      );
      setAuthorizing(false);
    }
  }

  async function handleConnectToken(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = patToken.trim();
    if (!trimmed) {
      setError("Paste a GitHub Personal Access Token to connect.");
      return;
    }
    setError(null);
    setSavingToken(true);
    try {
      const state = await api.connectGithubToken(trimmed);
      setPatToken("");
      setConnState(state);
      const list = await api.githubRepos();
      setRepos(list);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not verify that GitHub token.",
      );
    } finally {
      setSavingToken(false);
    }
  }

  async function handleDisconnectGithub() {
    setError(null);
    setDisconnecting(true);
    try {
      await api.disconnectGithub();
      setSelected(null);
      setRepos(null);
      setConnState((prev) =>
        prev ? { ...prev, connected: false, connection: null } : prev,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not disconnect GitHub account.",
      );
    } finally {
      setDisconnecting(false);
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
          GitHub repository by URL, or connect your GitHub account.
        </p>
      </div>

      {/* Mode tabs */}
      {!importing && (
        <div
          className="flex flex-wrap gap-2.5 border-b border-line pb-3.5"
          role="tablist"
          aria-label="Import method"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "public"}
            onClick={() => {
              setError(null);
              setTab("public");
            }}
            className={clsx(
              "inline-flex h-10 items-center gap-2 rounded-btn border px-4 font-sans text-[14px] font-medium transition-colors",
              tab === "public"
                ? "border-rose/60 bg-blush text-ink"
                : "border-line bg-surface text-muted hover:text-ink",
            )}
          >
            <Globe size={15} className={tab === "public" ? "text-rose" : "text-muted"} />
            Public GitHub URL
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === "github"}
            onClick={() => {
              setError(null);
              setTab("github");
            }}
            className={clsx(
              "inline-flex h-10 items-center gap-2 rounded-btn border px-4 font-sans text-[14px] font-medium transition-colors",
              tab === "github"
                ? "border-rose/60 bg-blush text-ink"
                : "border-line bg-surface text-muted hover:text-ink",
            )}
          >
            <FolderGit2 size={15} className={tab === "github" ? "text-rose" : "text-muted"} />
            Connected GitHub account
            {connState?.connected && connState.connection && (
              <span className="rounded-chip bg-sage-soft px-2 py-0.5 font-mono text-[11.5px] font-medium text-sage">
                @{connState.connection.github_login}
              </span>
            )}
          </button>
        </div>
      )}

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

      {/* ---------------- Method 1: Any Public GitHub URL ---------------- */}
      {!importing && tab === "public" && (
        <form
          onSubmit={handlePublicImport}
          className="flex flex-col gap-5 rounded-card border border-line bg-surface p-6"
        >
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[18px] font-semibold text-ink">
                Analyse any public GitHub repository
              </h2>
              <Chip tone="sage" className="!text-[12px]">No GitHub login required</Chip>
            </div>
            <p className="font-sans text-[14.5px] leading-[1.6] text-muted">
              Paste any public GitHub repository URL — owned by you, another developer,
              or an organization. Archly validates the URL, confirms public access, and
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
            <span className="font-sans text-[12.5px] text-muted">Try a public repository:</span>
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

      {/* ---------------- Method 2: Connected GitHub Account ---------------- */}
      {!importing && tab === "github" && (
        <div className="flex flex-col gap-4">
          {connState && !connState.connected && (
            <div className="flex flex-col gap-4">
              {connState.oauthConfigured && (
                <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6">
                  <div className="flex flex-col gap-1.5">
                    <h2 className="font-display text-[18px] font-semibold text-ink">
                      Connect with GitHub OAuth
                    </h2>
                    <p className="type-body !text-[14.5px]">
                      Authorize Archly to list repositories you own or collaborate on.
                      Your GitHub token stays encrypted on the server and is never exposed
                      to the browser.
                    </p>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-btn border border-line bg-canvas p-3.5">
                    <input
                      id="github-include-private"
                      name="includePrivate"
                      type="checkbox"
                      checked={includePrivate}
                      onChange={(e) => setIncludePrivate(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-line accent-rose"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-sans text-[14.5px] font-medium text-ink">
                        Include private repositories
                      </span>
                      <span className="type-body !text-[13.5px]">
                        Requests GitHub <code className="font-mono text-[12.5px]">repo</code>{" "}
                        permission. Leave unchecked to authorize public repositories only.
                      </span>
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="type-eyebrow !text-[12px]">
                      {includePrivate
                        ? "Scope: public + private repositories"
                        : "Scope: public repositories only"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleConnectGithub(includePrivate)}
                      disabled={authorizing}
                      className="inline-flex h-10 items-center gap-2 rounded-btn bg-ink px-4.5 font-sans text-[14px] font-medium text-surface transition-colors hover:bg-rose disabled:opacity-50"
                    >
                      {authorizing && <Loader2 size={15} className="animate-spin" />}
                      Authorize GitHub
                      <ArrowUpRight size={15} />
                    </button>
                  </div>

                  <p className="font-sans text-[12.5px] text-muted">
                    If GitHub shows an <em>Invalid Redirect URI</em> page, add{" "}
                    <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[11.5px] text-ink">
                      {`${window.location.origin}/api/github/oauth/callback`}
                    </code>{" "}
                    to your GitHub OAuth / GitHub App callback URLs, or connect with a token below.
                  </p>
                </div>
              )}

              <form
                onSubmit={(e) => void handleConnectToken(e)}
                className="flex flex-col gap-4 rounded-card border border-line bg-surface p-6"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-[18px] font-semibold text-ink">
                      Connect with a GitHub Personal Access Token
                    </h2>
                    <a
                      href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=Archly"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-sans text-[13px] font-medium text-rose hover:underline"
                    >
                      Create token on GitHub
                      <ArrowUpRight size={13} />
                    </a>
                  </div>
                  <p className="type-body !text-[14.5px]">
                    Paste your GitHub token to list and import your public or private
                    repositories right away. Archly verifies it on the server, encrypts
                    it with AES-256-GCM, and never returns it to the browser.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <KeyRound
                      size={15}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b3aab6]"
                    />
                    <input
                      id="github-pat-token"
                      name="githubToken"
                      type="password"
                      autoComplete="off"
                      value={patToken}
                      onChange={(e) => setPatToken(e.target.value)}
                      placeholder="ghp_... or github_pat_..."
                      aria-label="GitHub Personal Access Token"
                      className="h-11 w-full rounded-btn border border-line bg-canvas pl-10 pr-3.5 font-mono text-[14px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingToken || !patToken.trim()}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-btn bg-ink px-5 font-sans text-[14px] font-medium text-surface transition-colors hover:bg-rose disabled:opacity-50"
                  >
                    {savingToken && <Loader2 size={15} className="animate-spin" />}
                    Connect GitHub token
                  </button>
                </div>
              </form>
            </div>
          )}

          {connState?.connected && connState.connection && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-5 py-3.5">
                <div className="flex items-center gap-3">
                  {connState.connection.avatar_url ? (
                    <img
                      src={connState.connection.avatar_url}
                      alt={connState.connection.github_login}
                      className="h-8 w-8 rounded-full border border-line"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blush font-sans text-[13px] font-semibold text-ink">
                      {connState.connection.github_login[0]?.toUpperCase()}
                    </span>
                  )}
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2.5">
                      <span className="font-sans text-[15px] font-medium text-ink">
                        @{connState.connection.github_login}
                      </span>
                      <Chip
                        tone={connState.connection.has_private_scope ? "rose" : "sage"}
                        className="!text-[12px]"
                      >
                        {connState.connection.has_private_scope ? (
                          <Lock size={11} />
                        ) : (
                          <Globe size={11} />
                        )}
                        {connState.connection.has_private_scope
                          ? "Public + Private access"
                          : "Public access only"}
                      </Chip>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!connState.connection.has_private_scope && (
                    <button
                      type="button"
                      onClick={() => void handleConnectGithub(true)}
                      disabled={authorizing}
                      className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-canvas px-3 font-sans text-[13.5px] font-medium text-ink transition-colors hover:border-rose/60"
                    >
                      <Lock size={13} />
                      Grant private access
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDisconnectGithub()}
                    disabled={disconnecting}
                    className="inline-flex h-9 items-center gap-1.5 rounded-btn border border-line bg-surface px-3 font-sans text-[13.5px] text-muted transition-colors hover:text-ink disabled:opacity-50"
                  >
                    <Unplug size={13} />
                    Disconnect
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#b3aab6]"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your accessible repositories…"
                  className="h-11 w-full rounded-btn border border-line bg-surface pl-10 pr-4 font-sans text-[14.5px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:outline-none"
                />
              </div>

              {loadingRepos && repos === null && (
                <div className="flex items-center gap-2.5 py-6 text-muted">
                  <Loader2 size={16} className="animate-spin text-rose" />
                  <span className="type-body !text-[14.5px]">
                    Loading repositories from your GitHub account…
                  </span>
                </div>
              )}

              {repos?.length === 0 && (
                <EmptyState
                  icon={<FolderGit2 size={22} />}
                  title="No repositories available"
                  message="No accessible repositories were returned for your connected GitHub account."
                />
              )}

              {filtered.length > 0 && (
                <div className="flex max-h-[420px] flex-col divide-y divide-line overflow-y-auto rounded-card border border-line bg-surface mock-scroll">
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
                        <span className="flex items-center gap-2">
                          <span className="truncate font-sans text-[14.5px] font-medium text-ink">
                            {r.full_name}
                          </span>
                          <Chip tone={r.private ? "rose" : "neutral"} className="!py-0.5 !text-[11.5px]">
                            {r.private ? <Lock size={10} /> : <Globe size={10} />}
                            {r.private ? "Private" : "Public"}
                          </Chip>
                        </span>
                        {r.description && (
                          <span className="mt-0.5 block truncate font-sans text-[13px] text-muted">
                            {r.description}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-line pt-4">
                <p className="type-eyebrow !text-[12px]">
                  {selected
                    ? `Selected: ${selected}`
                    : "Select a repository to continue"}
                </p>
                <button
                  type="button"
                  onClick={() => void handleGithubImport()}
                  disabled={!selected}
                  className="inline-flex h-10 items-center gap-1.5 rounded-btn bg-ink px-4 font-sans text-[14px] font-medium text-surface transition-colors hover:bg-rose disabled:opacity-50"
                >
                  Import &amp; analyse
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
