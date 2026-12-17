-- GSoC Preparation & Issue Radar — Supabase / PostgreSQL Schema
-- Covers 2010–present GSoC organization history, dynamic issue scoring, and trends.

create extension if not exists "pgcrypto";

create table if not exists public.organizations (
  id text primary key,
  name text not null,
  github_org text,
  website_url text not null default '',
  irc_or_chat_url text not null default '',
  description text not null default '',
  first_year integer not null check (first_year >= 2010),
  last_year integer not null check (last_year >= first_year),
  total_years integer not null check (total_years >= 1),
  returning_streak integer not null default 0,
  primary_languages text[] not null default '{}',
  categories text[] not null default '{}',
  has_contributing_md boolean not null default false,
  median_response_hours numeric(6, 1) not null default 24.0,
  recent_commits_14d integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.org_history (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.organizations(id) on delete cascade,
  year integer not null check (year >= 2010 and year <= 2035),
  projects_accepted integer not null default 0,
  tech_tags text[] not null default '{}',
  topics text[] not null default '{}',
  archive_url text not null default '',
  unique (org_id, year)
);

create table if not exists public.issues (
  id text primary key,
  org_id text not null references public.organizations(id) on delete cascade,
  repo_name text not null,
  issue_number integer not null,
  title text not null,
  url text not null,
  body_preview text not null default '',
  languages text[] not null default '{}',
  topics text[] not null default '{}',
  labels text[] not null default '{}',
  comment_count integer not null default 0,
  participant_count integer not null default 1,
  is_assigned boolean not null default false,
  has_linked_pr boolean not null default false,
  has_contributing_md boolean not null default false,
  repo_recent_commits_14d integer not null default 0,
  beginner_score integer not null check (beginner_score >= 0 and beginner_score <= 100),
  score_breakdown jsonb not null default '[]'::jsonb,
  estimated_scope text not null check (estimated_scope in ('micro', 'small', 'medium')),
  issue_type text not null check (issue_type in ('docs', 'typo', 'test', 'bug', 'feature')),
  issue_created_at timestamptz not null,
  issue_updated_at timestamptz not null
);

create table if not exists public.trends_snapshot (
  id uuid primary key default gen_random_uuid(),
  year integer not null check (year >= 2010 and year <= 2035),
  tech_tag text not null,
  org_count integer not null default 0,
  project_count integer not null default 0,
  growth_pct double precision not null default 0,
  unique (year, tech_tag)
);

-- Indexes for multi-dimensional filtering
create index if not exists idx_organizations_total_years on public.organizations (total_years desc, returning_streak desc);
create index if not exists idx_organizations_languages on public.organizations using gin (primary_languages);
create index if not exists idx_org_history_org_year on public.org_history (org_id, year desc);
create index if not exists idx_issues_score on public.issues (beginner_score desc, issue_updated_at desc);
create index if not exists idx_issues_availability on public.issues (is_assigned, has_linked_pr, comment_count);
create index if not exists idx_issues_languages on public.issues using gin (languages);
create index if not exists idx_issues_topics on public.issues using gin (topics);
create index if not exists idx_trends_year_tag on public.trends_snapshot (year desc, org_count desc);

-- Row-Level Security: public read-only access for web clients; writes via service role
alter table public.organizations enable row level security;
alter table public.org_history enable row level security;
alter table public.issues enable row level security;
alter table public.trends_snapshot enable row level security;

drop policy if exists "Public read organizations" on public.organizations;
create policy "Public read organizations" on public.organizations for select using (true);

drop policy if exists "Public read org_history" on public.org_history;
create policy "Public read org_history" on public.org_history for select using (true);

drop policy if exists "Public read issues" on public.issues;
create policy "Public read issues" on public.issues for select using (true);

drop policy if exists "Public read trends_snapshot" on public.trends_snapshot;
create policy "Public read trends_snapshot" on public.trends_snapshot for select using (true);
