import { env, has } from "./env";
import { HttpError } from "./supabaseAdmin";

const API = "https://api.github.com";

async function gh<T>(path: string, accept = "application/vnd.github+json"): Promise<T> {
  if (!has.github) {
    throw new HttpError(503, "GITHUB_TOKEN is not configured on the server.");
  }
  const res = await fetch(`${API}${path}`, {
    headers: {
      Authorization: `Bearer ${env.githubToken}`,
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "archly",
    },
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new HttpError(502, "GitHub rejected the configured token.");
    }
    if (res.status === 404) {
      throw new HttpError(404, "Repository not found, or the token cannot see it.");
    }
    if (res.status === 403) {
      const remaining = res.headers.get("x-ratelimit-remaining");
      throw new HttpError(
        429,
        remaining === "0"
          ? "GitHub rate limit reached. Try again later."
          : "GitHub refused the request (403).",
      );
    }
    throw new HttpError(502, `GitHub request failed (${res.status}).`);
  }

  if (accept.includes("raw")) {
    return (await res.text()) as unknown as T;
  }
  return (await res.json()) as T;
}

export type GhRepo = {
  full_name: string;
  description: string | null;
  private: boolean;
  default_branch: string;
};

export async function listRepos(): Promise<GhRepo[]> {
  const repos = await gh<
    { full_name: string; description: string | null; private: boolean; default_branch: string }[]
  >("/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member");
  return repos.map((r) => ({
    full_name: r.full_name,
    description: r.description,
    private: r.private,
    default_branch: r.default_branch,
  }));
}

export async function getRepo(fullName: string): Promise<GhRepo> {
  const r = await gh<{
    full_name: string;
    description: string | null;
    private: boolean;
    default_branch: string;
  }>(`/repos/${fullName}`);
  return {
    full_name: r.full_name,
    description: r.description,
    private: r.private,
    default_branch: r.default_branch,
  };
}

export type TreeEntry = { path: string; size: number; type: string };

export async function getTree(fullName: string, branch: string): Promise<TreeEntry[]> {
  const data = await gh<{ tree: TreeEntry[]; truncated: boolean }>(
    `/repos/${fullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
  );
  return data.tree.filter((e) => e.type === "blob");
}

export async function getFile(
  fullName: string,
  path: string,
  ref: string,
): Promise<string> {
  return gh<string>(
    `/repos/${fullName}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(ref)}`,
    "application/vnd.github.raw",
  );
}

export function parseFullName(fullName: string): { owner: string; name: string } {
  const [owner, name] = fullName.split("/");
  if (!owner || !name) {
    throw new HttpError(400, "Repository must be given as owner/name.");
  }
  return { owner, name };
}
