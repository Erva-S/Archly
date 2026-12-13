-- =====================================================================
-- Archly schema
-- Run this in the Supabase SQL editor, then reload the API.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- repositories
-- ---------------------------------------------------------------------
create table if not exists public.repos (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  owner          text,
  name           text,
  full_name      text not null,
  description    text,
  summary        text,
  default_branch text not null default 'main',
  commit_sha     text,
  visibility     text not null default 'public'
                 check (visibility in ('public', 'private')),
  import_source  text not null default 'public_url'
                 check (import_source in ('public_url', 'github_oauth')),
  status         text not null default 'pending'
                 check (status in ('pending', 'indexing', 'ready', 'failed')),
  file_count     integer not null default 0,
  languages      jsonb not null default '{}'::jsonb,
  stack          jsonb not null default '[]'::jsonb,
  entry_points   jsonb not null default '[]'::jsonb,
  error          text,
  indexed_at     timestamptz,
  created_at     timestamptz not null default now(),
  unique (user_id, full_name)
);

alter table public.repos
  add column if not exists owner text,
  add column if not exists name text,
  add column if not exists summary text,
  add column if not exists commit_sha text,
  add column if not exists visibility text not null default 'public',
  add column if not exists import_source text not null default 'public_url';

update public.repos
set
  owner = coalesce(owner, split_part(full_name, '/', 1)),
  name = coalesce(name, split_part(full_name, '/', 2))
where owner is null or name is null;

create index if not exists repos_user_idx on public.repos (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- per-user GitHub OAuth connections (server-only access; token encrypted)
-- ---------------------------------------------------------------------
create table if not exists public.github_connections (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  github_user_id    bigint not null,
  github_login      text not null,
  avatar_url        text,
  access_token_enc  text not null,
  scopes            text not null default '',
  has_private_scope boolean not null default false,
  connected_at      timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- indexed files
-- ---------------------------------------------------------------------
create table if not exists public.repo_files (
  id         bigserial primary key,
  repo_id    uuid not null references public.repos (id) on delete cascade,
  path       text not null,
  language   text,
  size       integer not null default 0,
  content    text,
  imports    jsonb not null default '[]'::jsonb,
  embedding  jsonb,
  unique (repo_id, path)
);

create index if not exists repo_files_repo_idx on public.repo_files (repo_id);

-- ---------------------------------------------------------------------
-- dependency edges (statically resolved imports only)
-- ---------------------------------------------------------------------
create table if not exists public.repo_edges (
  id        bigserial primary key,
  repo_id   uuid not null references public.repos (id) on delete cascade,
  from_path text not null,
  to_path   text not null,
  resolved  boolean not null default true,
  unique (repo_id, from_path, to_path)
);

create index if not exists repo_edges_repo_idx on public.repo_edges (repo_id);

-- ---------------------------------------------------------------------
-- generated documentation
-- ---------------------------------------------------------------------
create table if not exists public.repo_docs (
  repo_id      uuid primary key references public.repos (id) on delete cascade,
  title        text not null,
  sections     jsonb not null default '[]'::jsonb,
  generated_at timestamptz not null default now()
);

-- =====================================================================
-- Row level security
-- The API uses the service role key and scopes every query by user_id,
-- but RLS keeps the tables safe if the anon key is ever used directly.
-- =====================================================================
alter table public.repos              enable row level security;
alter table public.repo_files         enable row level security;
alter table public.repo_edges         enable row level security;
alter table public.repo_docs          enable row level security;
alter table public.github_connections enable row level security;

drop policy if exists "repos are owned by their user" on public.repos;
create policy "repos are owned by their user"
  on public.repos for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "files follow repo ownership" on public.repo_files;
create policy "files follow repo ownership"
  on public.repo_files for all
  to authenticated
  using (exists (select 1 from public.repos r where r.id = repo_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.repos r where r.id = repo_id and r.user_id = (select auth.uid())));

drop policy if exists "edges follow repo ownership" on public.repo_edges;
create policy "edges follow repo ownership"
  on public.repo_edges for all
  to authenticated
  using (exists (select 1 from public.repos r where r.id = repo_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.repos r where r.id = repo_id and r.user_id = (select auth.uid())));

drop policy if exists "docs follow repo ownership" on public.repo_docs;
create policy "docs follow repo ownership"
  on public.repo_docs for all
  to authenticated
  using (exists (select 1 from public.repos r where r.id = repo_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.repos r where r.id = repo_id and r.user_id = (select auth.uid())));

-- =====================================================================
-- Grants & PostgREST schema cache reload
-- =====================================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on public.repos, public.repo_files, public.repo_edges, public.repo_docs, public.github_connections to service_role;
grant usage, select on sequence public.repo_files_id_seq, public.repo_edges_id_seq to service_role;
grant select, insert, update, delete on public.repos, public.repo_files, public.repo_edges, public.repo_docs to authenticated;
grant usage, select on sequence public.repo_files_id_seq, public.repo_edges_id_seq to authenticated;
revoke all on public.github_connections from anon, authenticated;

notify pgrst, 'reload schema';
