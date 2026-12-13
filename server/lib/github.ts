import { env } from "./env.js";
import { HttpError } from "./supabaseAdmin.js";

const API = "https://api.github.com";

export type GhRepoMeta = {
  owner: string;
  name: string;
  full_name: string;
  description: string | null;
  private: boolean;
  default_branch: string;
  commit_sha: string;
};

export type GhRepoListItem = {
  owner: string;
  name: string;
  full_name: string;
  description: string | null;
  private: boolean;
  default_branch: string;
};

export type TreeEntry = { path: string; size: number; type: string };

function formatRateLimitError(res: Response): string {
  const resetHeader = res.headers.get("x-ratelimit-reset");
  if (resetHeader) {
    const resetMs = Number(resetHeader) * 1000;
    if (Number.isFinite(resetMs) && resetMs > Date.now()) {
      const mins = Math.max(1, Math.ceil((resetMs - Date.now()) / 60_000));
      return `GitHub API rate limit reached. Please try again in about ${mins} minute${mins === 1 ? "" : "s"}.`;
    }
  }
  return "GitHub API rate limit reached. Please try again later.";
}

async function ghFetch<T>(
  path: string,
  options: { token?: string; accept?: string; notFoundMessage?: string } = {},
): Promise<T> {
  const accept = options.accept ?? "application/vnd.github+json";
  const headers: Record<string, string> = {
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "archly",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers });
  } catch {
    throw new HttpError(502, "Could not reach GitHub. Check your network connection and try again.");
  }

  if (!res.ok) {
    if (res.status === 401) {
      throw new HttpError(401, "GitHub authorization was rejected or expired. Please reconnect your GitHub account.");
    }
    if (res.status === 404) {
      throw new HttpError(
        404,
        options.notFoundMessage ?? "Repository not found or inaccessible.",
      );
    }
    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get("x-ratelimit-remaining");
      if (remaining === "0" || res.status === 429) {
        throw new HttpError(429, formatRateLimitError(res));
      }
      throw new HttpError(403, "GitHub refused access to this repository.");
    }
    if (res.status === 409) {
      throw new HttpError(422, "This GitHub repository is empty and has no commits to analyse.");
    }
    throw new HttpError(502, `GitHub request failed (${res.status}).`);
  }

  if (accept.includes("raw")) {
    return (await res.text()) as unknown as T;
  }
  return (await res.json()) as T;
}

/**
 * Strictly parses a GitHub repository URL (e.g. https://github.com/owner/repo)
 * and rejects non-GitHub hosts, malformed strings, or missing owner/repo segments.
 */
export function parseGithubUrl(rawInput: string): {
  owner: string;
  name: string;
  full_name: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new HttpError(400, "Please enter a GitHub repository URL.");
  }

  let normalized = trimmed;
  if (/^github\.com\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let url: URL;
  try {
    url = new URL(normalized);
  } catch {
    throw new HttpError(
      400,
      "Invalid repository URL. Enter a full GitHub URL like https://github.com/owner/repo.",
    );
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new HttpError(400, "Repository URL must use http:// or https://.");
  }

  const host = url.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    throw new HttpError(
      400,
      "Only GitHub repository URLs (github.com/owner/repo) are supported.",
    );
  }

  const segments = url.pathname
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean);

  if (segments.length < 2) {
    throw new HttpError(
      400,
      "GitHub URL must include both owner and repository name (https://github.com/owner/repo).",
    );
  }

  const owner = segments[0];
  const name = segments[1].replace(/\.git$/i, "");

  const validOwner = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
  const validRepo = /^[A-Za-z0-9_.-]+$/;
  if (
    !validOwner.test(owner) ||
    !validRepo.test(name) ||
    name === "." ||
    name === ".."
  ) {
    throw new HttpError(
      400,
      "Invalid GitHub owner or repository name in URL.",
    );
  }

  return { owner, name, full_name: `${owner}/${name}` };
}

export function parseFullName(fullName: string): { owner: string; name: string } {
  const parts = fullName.trim().split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new HttpError(400, "Repository must be given as owner/name.");
  }
  return { owner: parts[0], name: parts[1] };
}

async function getHeadCommitSha(
  fullName: string,
  branch: string,
  token?: string,
): Promise<string> {
  const commit = await ghFetch<{ sha: string }>(
    `/repos/${fullName}/commits/${encodeURIComponent(branch)}`,
    { token },
  );
  return commit.sha;
}

/**
 * Validates that a repository exists and is PUBLIC, without requiring the
 * Archly user to own it or connect a GitHub account.
 */
export async function validateAndGetPublicRepo(
  owner: string,
  name: string,
): Promise<GhRepoMeta> {
  type RepoApiResponse = {
    name: string;
    owner: { login: string };
    full_name: string;
    description: string | null;
    private: boolean;
    default_branch: string;
    size: number;
  };

  const fullName = `${owner}/${name}`;
  const notFoundMsg =
    "Repository not found, or it is private. Public URL import only supports public GitHub repositories — connect your GitHub account to analyse private repositories.";

  let repo: RepoApiResponse;
  try {
    // Always probe unauthenticated first so private repos cannot be revealed or accessed.
    repo = await ghFetch<RepoApiResponse>(`/repos/${fullName}`, {
      notFoundMessage: notFoundMsg,
    });
  } catch (err) {
    if (err instanceof HttpError && err.status === 429 && env.githubToken) {
      // Only fall back to a server public-read token when anonymous rate limit is hit,
      // and still reject private repositories strictly.
      repo = await ghFetch<RepoApiResponse>(`/repos/${fullName}`, {
        token: env.githubToken,
        notFoundMessage: notFoundMsg,
      });
      if (repo.private) {
        throw new HttpError(403, notFoundMsg);
      }
    } else {
      throw err;
    }
  }

  if (repo.private) {
    throw new HttpError(
      403,
      "This repository is private. Public URL import only supports public repositories — connect your GitHub account with private repo access to analyse it.",
    );
  }

  const readToken = env.githubToken || undefined;
  const commitSha = await getHeadCommitSha(repo.full_name, repo.default_branch, readToken);

  return {
    owner: repo.owner.login,
    name: repo.name,
    full_name: repo.full_name,
    description: repo.description,
    private: false,
    default_branch: repo.default_branch,
    commit_sha: commitSha,
  };
}

/**
 * Fetches repository metadata using the authenticated user's own GitHub OAuth token.
 */
export async function getConnectedRepo(
  fullName: string,
  userToken: string,
  hasPrivateScope: boolean,
): Promise<GhRepoMeta> {
  type RepoApiResponse = {
    name: string;
    owner: { login: string };
    full_name: string;
    description: string | null;
    private: boolean;
    default_branch: string;
  };

  const repo = await ghFetch<RepoApiResponse>(`/repos/${fullName}`, {
    token: userToken,
    notFoundMessage:
      "Repository not found, or your connected GitHub account does not have access to it.",
  });

  if (repo.private && !hasPrivateScope) {
    throw new HttpError(
      403,
      "This repository is private, and your GitHub connection does not include private repository permissions. Reconnect GitHub with private repo access to analyse it.",
    );
  }

  const commitSha = await getHeadCommitSha(repo.full_name, repo.default_branch, userToken);

  return {
    owner: repo.owner.login,
    name: repo.name,
    full_name: repo.full_name,
    description: repo.description,
    private: Boolean(repo.private),
    default_branch: repo.default_branch,
    commit_sha: commitSha,
  };
}

export async function listUserGithubRepos(
  userToken: string,
  hasPrivateScope: boolean,
): Promise<GhRepoListItem[]> {
  const visibilityParam = hasPrivateScope ? "all" : "public";
  const repos = await ghFetch<
    {
      name: string;
      owner: { login: string };
      full_name: string;
      description: string | null;
      private: boolean;
      default_branch: string;
    }[]
  >(
    `/user/repos?per_page=100&sort=updated&visibility=${visibilityParam}&affiliation=owner,collaborator,organization_member`,
    { token: userToken },
  );

  return repos
    .filter((r) => hasPrivateScope || !r.private)
    .map((r) => ({
      owner: r.owner.login,
      name: r.name,
      full_name: r.full_name,
      description: r.description,
      private: Boolean(r.private),
      default_branch: r.default_branch,
    }));
}

export async function getTree(
  fullName: string,
  refOrSha: string,
  token?: string,
): Promise<{ entries: TreeEntry[]; truncated: boolean }> {
  const data = await ghFetch<{ tree: TreeEntry[]; truncated: boolean }>(
    `/repos/${fullName}/git/trees/${encodeURIComponent(refOrSha)}?recursive=1`,
    { token },
  );
  return {
    entries: data.tree.filter((e) => e.type === "blob"),
    truncated: Boolean(data.truncated),
  };
}

export async function getFile(
  fullName: string,
  path: string,
  refOrSha: string,
  options: { isPrivate: boolean; token?: string },
): Promise<string> {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");

  // For verified public repositories, raw.githubusercontent.com avoids consuming
  // GitHub REST API rate-limit quota on every source file.
  if (!options.isPrivate) {
    try {
      const rawUrl = `https://raw.githubusercontent.com/${fullName}/${encodeURIComponent(refOrSha)}/${encodedPath}`;
      const res = await fetch(rawUrl, { headers: { "User-Agent": "archly" } });
      if (res.ok) {
        return await res.text();
      }
    } catch {
      /* fall back to contents API below if needed */
    }
  }

  return ghFetch<string>(
    `/repos/${fullName}/contents/${encodedPath}?ref=${encodeURIComponent(refOrSha)}`,
    {
      token: options.token,
      accept: "application/vnd.github.raw",
    },
  );
}
