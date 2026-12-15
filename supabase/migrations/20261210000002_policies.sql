-- =============================================================================
-- Row Level Security policies
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.venues enable row level security;
alter table public.teams enable row level security;
alter table public.team_invites enable row level security;
alter table public.players enable row level security;
alter table public.games enable row level security;
alter table public.player_stats enable row level security;
alter table public.announcements enable row level security;
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
alter table public.messages enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;
alter table public.rsvps enable row level security;
alter table public.scoresheets enable row level security;
alter table public.scouting_reports enable row level security;
alter table public.purchases enable row level security;

-- True when the league has the Advanced tier.
create or replace function public.league_is_advanced(p_league_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (select 1 from public.leagues where id = p_league_id and tier = 'advanced');
$$;

-- ---------------------------------------------------------------------------
-- profiles: each user sees and edits only their own
-- ---------------------------------------------------------------------------
create policy "own profile: read" on public.profiles
  for select using (user_id = auth.uid());
create policy "own profile: update" on public.profiles
  for update using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Public league data: anyone can read; only the commissioner can change
-- ---------------------------------------------------------------------------
create policy "leagues: public read" on public.leagues for select using (true);
create policy "leagues: create own" on public.leagues
  for insert to authenticated with check (owner_id = auth.uid());
create policy "leagues: owner update" on public.leagues
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "leagues: owner delete" on public.leagues
  for delete using (owner_id = auth.uid());

-- Paid features (tier, Pro, Basic payment) can change only through the Stripe
-- webhook, which uses the secret key (role service_role). A commissioner
-- cannot upgrade their own league by editing the row.
create or replace function public.protect_paid_fields()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if tg_table_name = 'leagues' then
    if tg_op = 'INSERT' then
      new.tier := 'basic';
      new.basic_paid := false;
    elsif new.tier is distinct from old.tier or new.basic_paid is distinct from old.basic_paid then
      raise exception 'Plan changes go through checkout';
    end if;
  elsif tg_table_name = 'teams' then
    if tg_op = 'INSERT' then
      new.is_pro := false;
    elsif new.is_pro is distinct from old.is_pro then
      raise exception 'Plan changes go through checkout';
    end if;
  end if;
  return new;
end;
$$;

create trigger leagues_protect_paid before insert or update on public.leagues
  for each row execute function public.protect_paid_fields();
create trigger teams_protect_paid before insert or update on public.teams
  for each row execute function public.protect_paid_fields();

-- The same pattern for venues, teams, games, stats and announcements.
create policy "venues: public read" on public.venues for select using (true);
create policy "venues: admin write" on public.venues for all
  using (public.is_league_admin(league_id)) with check (public.is_league_admin(league_id));

create policy "teams: public read" on public.teams for select using (true);
create policy "teams: admin write" on public.teams for all
  using (public.is_league_admin(league_id)) with check (public.is_league_admin(league_id));

create policy "games: public read" on public.games for select using (true);
create policy "games: admin write" on public.games for all
  using (public.is_league_admin(league_id)) with check (public.is_league_admin(league_id));

create policy "stats: public read" on public.player_stats for select using (true);
create policy "stats: admin write" on public.player_stats for all
  using (public.is_league_admin(league_id)) with check (public.is_league_admin(league_id));

create policy "announcements: public read" on public.announcements for select using (true);
create policy "announcements: admin write" on public.announcements for all
  using (public.is_league_admin(league_id)) with check (public.is_league_admin(league_id));

-- Coach invite codes: only the commissioner sees them.
create policy "team invites: admin" on public.team_invites for all
  using (exists (select 1 from public.teams t where t.id = team_id and public.is_league_admin(t.league_id)));

-- ---------------------------------------------------------------------------
-- players: private. Commissioner, team coach, the player and the guardian.
-- Everyone else uses the public_players view.
-- ---------------------------------------------------------------------------
create policy "players: who may read" on public.players for select using (
  public.is_league_admin(league_id)
  or user_id = auth.uid()
  or guardian_user_id = auth.uid()
  or (team_id is not null and public.is_team_staff(team_id))
);
create policy "players: admin write" on public.players for all
  using (public.is_league_admin(league_id)) with check (public.is_league_admin(league_id));

-- ---------------------------------------------------------------------------
-- Polls (Advanced): anyone reads; signed-in users vote once; results via RPC
-- ---------------------------------------------------------------------------
create policy "polls: public read" on public.polls for select using (true);
create policy "polls: admin write" on public.polls for all
  using (public.is_league_admin(league_id))
  with check (public.is_league_admin(league_id) and public.league_is_advanced(league_id));

create policy "poll votes: own read" on public.poll_votes for select using (user_id = auth.uid());
create policy "poll votes: vote" on public.poll_votes for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.polls p where p.id = poll_id and p.is_open
              and option_index < array_length(p.options, 1))
);
create policy "poll votes: change vote" on public.poll_votes for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.polls p where p.id = poll_id and p.is_open
                and option_index < array_length(p.options, 1))
  );

create or replace function public.poll_results(p_poll_id uuid)
returns table (option_index int, votes bigint)
language sql
stable
security definer set search_path = public
as $$
  select option_index, count(*) from public.poll_votes
  where poll_id = p_poll_id group by option_index;
$$;

-- ---------------------------------------------------------------------------
-- Messages (Advanced): commissioner sends; recipients read
-- ---------------------------------------------------------------------------
-- True when the signed-in user is connected to the team: coach, player,
-- guardian or follower.
create or replace function public.is_team_member(p_team_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (select 1 from public.teams where id = p_team_id and coach_user_id = auth.uid())
      or exists (select 1 from public.players where team_id = p_team_id
                 and (user_id = auth.uid() or guardian_user_id = auth.uid()))
      or exists (select 1 from public.follows where team_id = p_team_id and user_id = auth.uid());
$$;

create or replace function public.can_read_message(m public.messages)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select public.is_league_admin(m.league_id)
    or (m.audience = 'all' and exists (
          select 1 from public.teams t where t.league_id = m.league_id and public.is_team_member(t.id)))
    or (m.audience = 'coaches' and exists (
          select 1 from public.teams t where t.league_id = m.league_id and t.coach_user_id = auth.uid()))
    or (m.audience = 'team' and m.team_id is not null and public.is_team_member(m.team_id));
$$;

create policy "messages: recipients read" on public.messages for select using (public.can_read_message(messages));
create policy "messages: admin send" on public.messages for insert with check (
  public.is_league_admin(league_id) and public.league_is_advanced(league_id) and sent_by = auth.uid()
);
create policy "messages: admin delete" on public.messages for delete using (public.is_league_admin(league_id));

-- ---------------------------------------------------------------------------
-- Follows and notifications: your own rows only
-- ---------------------------------------------------------------------------
create policy "follows: own" on public.follows for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "notifications: own read" on public.notifications for select using (user_id = auth.uid());
create policy "notifications: own update" on public.notifications for update using (user_id = auth.uid());
create policy "notifications: own delete" on public.notifications for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- RSVPs: the player (or guardian) answers; the team's staff see them
-- ---------------------------------------------------------------------------
create or replace function public.can_answer_for_player(p_player_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.players
    where id = p_player_id
      and (user_id = auth.uid() or guardian_user_id = auth.uid() or public.is_league_admin(league_id))
  );
$$;

create policy "rsvps: read" on public.rsvps for select using (
  public.can_answer_for_player(player_id)
  or exists (select 1 from public.players p where p.id = player_id and p.team_id is not null
             and public.is_team_staff(p.team_id))
);
create policy "rsvps: answer" on public.rsvps for insert with check (public.can_answer_for_player(player_id));
create policy "rsvps: change" on public.rsvps for update using (public.can_answer_for_player(player_id));

-- ---------------------------------------------------------------------------
-- Score sheets: commissioner only (Advanced)
-- ---------------------------------------------------------------------------
create policy "scoresheets: admin" on public.scoresheets for all
  using (public.is_league_admin(league_id))
  with check (public.is_league_admin(league_id) and public.league_is_advanced(league_id));

-- Scouting reports: the asking team's staff. Created by the Edge Function.
create policy "scouting: team staff read" on public.scouting_reports for select
  using (public.is_team_staff(team_id));

-- Purchases: the commissioner sees the league's purchases. Created by Edge Functions.
create policy "purchases: admin read" on public.purchases for select
  using (public.is_league_admin(league_id));
