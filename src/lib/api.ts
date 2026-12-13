import { supabase } from "./supabase";

export type RepoStatus = "pending" | "indexing" | "ready" | "failed";

export type RepoSummary = {
  id: string;
  owner: string | null;
  name: string | null;
  full_name: string;
  description: string | null;
  summary: string | null;
  default_branch: string;
  commit_sha: string | null;
  visibility: "public" | "private";
  import_source: "public_url" | "github_oauth";
  status: RepoStatus;
  file_count: number;
  languages: Record<string, number>;
  stack: string[];
  entry_points: string[];
  error: string | null;
  indexed_at: string | null;
  created_at: string;
};

export type GithubConnectionState = {
  oauthConfigured: boolean;
  connected: boolean;
  connection: {
    github_login: string;
    avatar_url: string | null;
    scopes: string;
    has_private_scope: boolean;
    connected_at: string;
  } | null;
};

export type GithubRepoItem = {
  owner: string;
  name: string;
  full_name: string;
  description: string | null;
  private: boolean;
  default_branch: string;
};

export type RepoFile = {
  path: string;
  language: string | null;
  size: number;
  imports: string[];
};

export type GraphEdge = {
  from: string;
  to: string;
  resolved: boolean;
};

export type RepoGraph = {
  nodes: { path: string; language: string | null }[];
  edges: GraphEdge[];
};

export type Citation = {
  path: string;
  start_line: number | null;
  end_line: number | null;
};

export type Answer = {
  answer: string;
  citations: Citation[];
  grounded: boolean;
  model?: string;
};

export type ImpactResult = {
  file: string;
  direct: string[];
  indirect: string[];
  tests: string[];
  routes: string[];
  risks: string[];
  ai_notes: string | null;
};

export type DocSection = { title: string; body: string };
export type GeneratedDoc = {
  title: string;
  sections: DocSection[];
  generated_at: string;
};

const BASE = "/api";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");

  const { data } = supabase
    ? await supabase.auth.getSession()
    : { data: { session: null } };
  if (data.session?.access_token) {
    headers.set("Authorization", `Bearer ${data.session.access_token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      "Could not reach the Archly API. Is the server running on port 8787?",
      0,
    );
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  health: () =>
    request<{ ok: boolean; github: boolean; githubOAuth: boolean; gemini: boolean }>("/health"),

  listRepos: () => request<RepoSummary[]>("/repos"),
  getRepo: (id: string) => request<RepoSummary>(`/repos/${id}`),
  repoStatus: (id: string) =>
    request<{ status: RepoStatus; file_count: number; error: string | null }>(
      `/repos/${id}/status`,
    ),

  githubConnection: () => request<GithubConnectionState>("/github/connection"),
  startGithubOAuth: (includePrivate: boolean) =>
    request<{ url: string }>("/github/oauth/start", {
      method: "POST",
      body: JSON.stringify({ include_private: includePrivate }),
    }),
  connectGithubToken: (token: string) =>
    request<GithubConnectionState>("/github/token", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),
  disconnectGithub: () =>
    request<void>("/github/connection", { method: "DELETE" }),
  githubRepos: () => request<GithubRepoItem[]>("/github/repos"),

  importPublicUrl: (url: string, reanalyze = false) =>
    request<RepoSummary>("/repos", {
      method: "POST",
      body: JSON.stringify({ source: "public_url", url, reanalyze }),
    }),

  importGithubRepo: (fullName: string, reanalyze = false) =>
    request<RepoSummary>("/repos", {
      method: "POST",
      body: JSON.stringify({ source: "github_oauth", full_name: fullName, reanalyze }),
    }),

  reanalyzeRepo: (id: string) =>
    request<RepoSummary>(`/repos/${id}/reanalyze`, { method: "POST" }),

  deleteRepo: (id: string) =>
    request<void>(`/repos/${id}`, { method: "DELETE" }),

  files: (id: string) => request<RepoFile[]>(`/repos/${id}/files`),
  graph: (id: string) => request<RepoGraph>(`/repos/${id}/graph`),
  fileContent: (id: string, path: string) =>
    request<{ path: string; content: string }>(
      `/repos/${id}/file?path=${encodeURIComponent(path)}`,
    ),

  ask: (id: string, question: string) =>
    request<Answer>(`/repos/${id}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),

  impact: (id: string, path: string) =>
    request<ImpactResult>(`/repos/${id}/impact?path=${encodeURIComponent(path)}`),

  generateDocs: (id: string) =>
    request<GeneratedDoc>(`/repos/${id}/docs`, { method: "POST" }),
  getDocs: (id: string) => request<GeneratedDoc | null>(`/repos/${id}/docs`),
};
