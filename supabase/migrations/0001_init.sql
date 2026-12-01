-- WHAT IF? — initial schema (Phase 1).
-- Structured identifiers and versioning around flexible JSONB inputs/outputs.
-- Every simulation version stores the exact plugin id + version, inputs, seed,
-- assumptions and sources so any result can be reproduced.

create extension if not exists "pgcrypto";

-- ---------- Users ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  locale text not null default 'en',
  preferences jsonb not null default '{}'::jsonb,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- ---------- Registry (admin-managed, readable by everyone) ----------
create table public.simulation_domains (
  id text primary key,                         -- e.g. 'physics', or 'emergent:language'
  name text not null,
  description text,
  emergent boolean not null default false,     -- created dynamically from a question
  created_at timestamptz not null default now()
);

create table public.simulation_models (
  id text not null,                            -- plugin id, e.g. 'physics.gravity-scale'
  version text not null,                       -- semver of the plugin
  title text not null,
  methods text[] not null,
  domains text[] not null,
  input_schema jsonb not null,                 -- ParamSpec[]
  output_schema jsonb,                         -- optional JSON Schema of SimResult extensions
  scenarios jsonb not null default '[]'::jsonb,
  limitations text[] not null default '{}',
  status text not null default 'active' check (status in ('draft', 'active', 'deprecated')),
  created_at timestamptz not null default now(),
  primary key (id, version)
);

create table public.simulation_templates (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  model_id text not null,
  model_version text not null,
  inputs jsonb not null default '{}'::jsonb,
  featured boolean not null default false,
  foreign key (model_id, model_version) references public.simulation_models (id, version)
);

create table public.research_sources (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  citation text not null,
  url text,
  published_year int,
  retrieved_at timestamptz,
  geography text,
  kind text check (kind in ('measured', 'estimate', 'model', 'review'))
);

-- ---------- User simulations ----------
create table public.simulation_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  question text not null,                      -- exactly as typed; never rewritten
  intent jsonb not null,                       -- Intent: change, realism, mode, domains, extracted, notes
  safety jsonb not null default '{}'::jsonb,   -- SafetyReview at creation time
  model_id text not null,
  visibility text not null default 'private' check (visibility in ('private', 'unlisted', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.simulation_sessions (user_id, updated_at desc);

create table public.simulation_versions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.simulation_sessions (id) on delete cascade,
  model_id text not null,
  model_version text not null,
  scenario_id text not null,
  inputs jsonb not null,                       -- validated inputs actually used
  seed int not null,
  created_at timestamptz not null default now(),
  foreign key (model_id, model_version) references public.simulation_models (id, version)
);

create table public.scenario_branches (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.simulation_sessions (id) on delete cascade,
  parent_branch_id uuid references public.scenario_branches (id) on delete set null,
  name text not null,
  scenario_id text not null,
  inputs jsonb not null,
  seed int not null,
  created_at timestamptz not null default now()
);

create table public.model_execution_jobs (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.simulation_versions (id) on delete cascade,
  runtime text not null check (runtime in ('browser', 'edge', 'python')),
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  error text,
  started_at timestamptz,
  finished_at timestamptz
);

create table public.simulation_results (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null unique references public.simulation_versions (id) on delete cascade,
  result jsonb not null,                       -- SimResult (metrics, visuals, consequences, graph…)
  result_hash text not null,                   -- sha256 of result, used to verify reproducibility
  created_at timestamptz not null default now()
);

create table public.assumptions (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.simulation_versions (id) on delete cascade,
  text text not null,
  evidence text not null check (evidence in ('established', 'evidence', 'model', 'conditional', 'speculative', 'fictional')),
  source_id uuid references public.research_sources (id)
);

create table public.uncertainty_records (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.simulation_versions (id) on delete cascade,
  metric_key text not null,
  method text not null,                        -- 'monte-carlo', 'parameter-sweep', 'scenario-range', 'qualitative'
  p10 double precision, p50 double precision, p90 double precision,
  note text
);

create table public.visualizations (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.simulation_versions (id) on delete cascade,
  kind text not null,
  spec jsonb not null
);

create table public.saved_simulations (
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.simulation_sessions (id) on delete cascade,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.simulation_sessions (id) on delete cascade,
  branch_ids uuid[] not null,
  created_at timestamptz not null default now()
);

create table public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  version_id uuid references public.simulation_versions (id) on delete set null,
  kind text not null check (kind in ('accuracy', 'confusing', 'harmful', 'idea', 'other')),
  body text,
  created_at timestamptz not null default now()
);

-- ---------- Row-level security ----------
alter table public.profiles enable row level security;
alter table public.simulation_sessions enable row level security;
alter table public.simulation_versions enable row level security;
alter table public.scenario_branches enable row level security;
alter table public.model_execution_jobs enable row level security;
alter table public.simulation_results enable row level security;
alter table public.assumptions enable row level security;
alter table public.uncertainty_records enable row level security;
alter table public.visualizations enable row level security;
alter table public.saved_simulations enable row level security;
alter table public.comparisons enable row level security;
alter table public.user_feedback enable row level security;
alter table public.simulation_domains enable row level security;
alter table public.simulation_models enable row level security;
alter table public.simulation_templates enable row level security;
alter table public.research_sources enable row level security;

create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid() and role = 'user');

-- Sessions: owners do everything; public sessions are readable by anyone.
create policy "own sessions" on public.simulation_sessions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "public sessions readable" on public.simulation_sessions for select using (visibility = 'public');

-- Child tables inherit access from their session.
create function public.can_read_session(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.simulation_sessions s where s.id = sid and (s.user_id = auth.uid() or s.visibility = 'public'));
$$;
create function public.owns_session(sid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.simulation_sessions s where s.id = sid and s.user_id = auth.uid());
$$;
create function public.session_of_version(vid uuid) returns uuid language sql stable security definer set search_path = public as $$
  select session_id from public.simulation_versions where id = vid;
$$;

create policy "read versions" on public.simulation_versions for select using (public.can_read_session(session_id));
create policy "write versions" on public.simulation_versions for insert with check (public.owns_session(session_id));
create policy "read branches" on public.scenario_branches for select using (public.can_read_session(session_id));
create policy "write branches" on public.scenario_branches for all using (public.owns_session(session_id)) with check (public.owns_session(session_id));

create policy "read results" on public.simulation_results for select using (public.can_read_session(public.session_of_version(version_id)));
create policy "read jobs" on public.model_execution_jobs for select using (public.owns_session(public.session_of_version(version_id)));
create policy "read assumptions" on public.assumptions for select using (public.can_read_session(public.session_of_version(version_id)));
create policy "read uncertainty" on public.uncertainty_records for select using (public.can_read_session(public.session_of_version(version_id)));
create policy "read visuals" on public.visualizations for select using (public.can_read_session(public.session_of_version(version_id)));
-- Results, jobs, assumptions, uncertainty and visuals are written only by the service role (Edge Functions).

create policy "own saved" on public.saved_simulations for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own comparisons" on public.comparisons for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "submit feedback" on public.user_feedback for insert with check (user_id = auth.uid());
create policy "admins read feedback" on public.user_feedback for select using (public.is_admin());

-- Registry: everyone reads, admins write.
create policy "read domains" on public.simulation_domains for select using (true);
create policy "admin domains" on public.simulation_domains for all using (public.is_admin()) with check (public.is_admin());
create policy "read models" on public.simulation_models for select using (true);
create policy "admin models" on public.simulation_models for all using (public.is_admin()) with check (public.is_admin());
create policy "read templates" on public.simulation_templates for select using (true);
create policy "admin templates" on public.simulation_templates for all using (public.is_admin()) with check (public.is_admin());
create policy "read sources" on public.research_sources for select using (true);
create policy "admin sources" on public.research_sources for all using (public.is_admin()) with check (public.is_admin());
