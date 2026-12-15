-- =============================================================================
-- LeagueDesk core schema
--   Who can see what is enforced here, with Row Level Security (RLS):
--   * Public pages (schedule, scores, standings, stats) are readable by anyone.
--   * Only a league's commissioner (its owner) can change the league's data.
--   * Players' private details (full names of minors, emails) are never public:
--     public pages read the public_players view, not the players table.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Profiles: one row per signed-in user (created automatically at sign-up)
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (user_id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Leagues
--   tier: basic (the league website) or advanced (commissioner tools)
-- ---------------------------------------------------------------------------
create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}$'),
  name text not null check (char_length(name) between 2 and 80),
  sport text not null check (sport in ('basketball', 'baseball', 'softball')),
  season_name text not null default 'Season 1',
  is_youth boolean not null default false,
  timezone text not null default 'America/New_York',  -- game times are shown in this zone
  primary_color text not null default '#1d4ed8' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  secondary_color text not null default '#f59e0b' check (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url text,
  tagline text,
  rules_md text not null default '',
  tier text not null default 'basic' check (tier in ('basic', 'advanced')),
  basic_paid boolean not null default false,   -- a league's first season is free; cloned seasons pay for Basic
  playoff_teams int not null default 4 check (playoff_teams in (2, 4, 8)),
  cloned_from uuid references public.leagues (id) on delete set null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index leagues_owner_idx on public.leagues (owner_id);

-- True when the signed-in user runs this league. SECURITY DEFINER so the
-- policies below can call it without recursive RLS checks.
create or replace function public.is_league_admin(p_league_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.leagues
    where id = p_league_id and owner_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Venues
-- ---------------------------------------------------------------------------
create table public.venues (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  name text not null,
  address text not null default '',
  courts text not null default '',          -- e.g. "Court 1, Court 2"
  is_outdoor boolean not null default false,
  latitude double precision,
  longitude double precision,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index venues_league_idx on public.venues (league_id);

-- ---------------------------------------------------------------------------
-- Teams
--   is_pro: the team has the Pro coach tools for this season
-- ---------------------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  name text not null,
  short_name text not null default '',
  color text not null default '#64748b' check (color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url text,
  coach_name text not null default '',
  coach_user_id uuid references auth.users (id) on delete set null,
  is_pro boolean not null default false,
  created_at timestamptz not null default now(),
  unique (league_id, name)
);
create index teams_league_idx on public.teams (league_id);

-- The code a commissioner gives a coach so the coach can link their account
-- to the team. Kept in its own table because teams are publicly readable.
create table public.team_invites (
  team_id uuid primary key references public.teams (id) on delete cascade,
  code text not null unique default substr(md5(random()::text), 1, 8)
);

create or replace function public.create_team_invite()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.team_invites (team_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_team_created
  after insert on public.teams
  for each row execute function public.create_team_invite();

-- True when the signed-in user is this team's coach or runs its league.
create or replace function public.is_team_staff(p_team_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.teams t
    join public.leagues l on l.id = t.league_id
    where t.id = p_team_id
      and (t.coach_user_id = auth.uid() or l.owner_id = auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Players
--   The players table holds private details and is NOT publicly readable.
--   Public pages read public_players (below), which applies the youth rules.
-- ---------------------------------------------------------------------------
create table public.players (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  team_id uuid references public.teams (id) on delete set null,
  first_name text not null,
  last_name text not null default '',
  jersey text not null default '',
  email text,                                 -- private: never shown publicly
  birth_year int check (birth_year between 1900 and 2100),
  is_minor boolean not null default false,
  -- Guardian controls (youth leagues). Off by default.
  show_full_name boolean not null default false,
  -- Account links
  user_id uuid references auth.users (id) on delete set null,          -- the player's own account (13+)
  guardian_user_id uuid references auth.users (id) on delete set null, -- parent or guardian
  claim_code text not null default substr(md5(random()::text), 1, 8),
  created_at timestamptz not null default now()
);
create index players_league_idx on public.players (league_id);
create index players_team_idx on public.players (team_id);

-- Public view of players. Minors show first name, last initial and jersey
-- number unless a guardian turned on show_full_name. No emails, no codes.
-- The view runs with its owner's rights, so it can read players even though
-- the players table itself is private.
create view public.public_players as
select
  p.id,
  p.league_id,
  p.team_id,
  p.first_name,
  case
    when p.is_minor and not p.show_full_name then
      case when p.last_name = '' then '' else left(p.last_name, 1) || '.' end
    else p.last_name
  end as last_name,
  p.jersey,
  p.is_minor
from public.players p;

grant select on public.public_players to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Games
--   status: scheduled, final, postponed, cancelled or forfeit
-- ---------------------------------------------------------------------------
create table public.games (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  home_team_id uuid references public.teams (id) on delete cascade,
  away_team_id uuid references public.teams (id) on delete cascade,
  start_at timestamptz not null,
  duration_minutes int not null default 60 check (duration_minutes between 10 and 600),
  venue_id uuid references public.venues (id) on delete set null,
  court text not null default '',
  status text not null default 'scheduled'
    check (status in ('scheduled', 'final', 'postponed', 'cancelled', 'forfeit')),
  status_reason text not null default '',
  home_score int check (home_score >= 0),
  away_score int check (away_score >= 0),
  forfeit_winner_id uuid references public.teams (id) on delete set null,
  is_playoff boolean not null default false,
  playoff_round int,          -- 1 = first round
  bracket_slot int,           -- position within the round, from 0
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (home_team_id is distinct from away_team_id)
);
create index games_league_idx on public.games (league_id, start_at);
create index games_home_idx on public.games (home_team_id);
create index games_away_idx on public.games (away_team_id);

-- ---------------------------------------------------------------------------
-- Player stats: one row per player per game. The stat names depend on the
-- sport (see lib/sports.ts), so they are stored as JSON.
-- ---------------------------------------------------------------------------
create table public.player_stats (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (game_id, player_id)
);
create index player_stats_player_idx on public.player_stats (player_id);
create index player_stats_league_idx on public.player_stats (league_id);

-- ---------------------------------------------------------------------------
-- Announcements, polls, messages
-- ---------------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  question text not null,
  options text[] not null check (array_length(options, 1) between 2 and 8),
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.poll_votes (
  poll_id uuid not null references public.polls (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  option_index int not null check (option_index >= 0),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  audience text not null check (audience in ('all', 'coaches', 'team')),
  team_id uuid references public.teams (id) on delete cascade,
  subject text not null,
  body text not null,
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Following teams, notifications, RSVPs
-- ---------------------------------------------------------------------------
create table public.follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, team_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  league_id uuid references public.leagues (id) on delete cascade,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.rsvps (
  game_id uuid not null references public.games (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  status text not null check (status in ('yes', 'no', 'maybe')),
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (game_id, player_id)
);

-- ---------------------------------------------------------------------------
-- Score sheets (photos in the private "scoresheets" bucket) and AI output
-- ---------------------------------------------------------------------------
create table public.scoresheets (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  game_id uuid not null references public.games (id) on delete cascade,
  storage_path text not null,
  status text not null default 'uploaded' check (status in ('uploaded', 'read', 'failed', 'applied')),
  ai_result jsonb,
  error text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- AI scouting reports (Pro)
-- ---------------------------------------------------------------------------
create table public.scouting_reports (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,      -- the team that asked
  opponent_id uuid not null references public.teams (id) on delete cascade,
  game_id uuid references public.games (id) on delete set null,
  report jsonb not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Purchases (Stripe, test mode)
-- ---------------------------------------------------------------------------
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues (id) on delete cascade,
  team_id uuid references public.teams (id) on delete cascade,
  kind text not null check (kind in ('basic', 'advanced', 'pro_team', 'pro_all')),
  stripe_session_id text unique,
  amount_cents int,
  status text not null default 'pending' check (status in ('pending', 'paid')),
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
