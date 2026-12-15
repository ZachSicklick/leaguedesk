-- =============================================================================
-- Account linking, guardian controls, notifications, season cloning, storage
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Coaches link their account to a team with the code the commissioner gives them.
-- ---------------------------------------------------------------------------
create or replace function public.claim_coach(p_code text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_team_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select team_id into v_team_id from public.team_invites where code = lower(trim(p_code));
  if v_team_id is null then raise exception 'That code does not match any team'; end if;
  update public.teams set coach_user_id = auth.uid() where id = v_team_id;
  insert into public.follows (user_id, team_id) values (auth.uid(), v_team_id) on conflict do nothing;
  return v_team_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Players (13 and older) or guardians link to a player profile with its code.
--   No accounts for players under 13: their guardian links instead.
--   Birth year alone does not give an exact age, so we count the younger
--   possible age.
-- ---------------------------------------------------------------------------
create or replace function public.claim_player(p_code text, p_as_guardian boolean)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_player public.players;
  v_min_age int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into v_player from public.players where claim_code = lower(trim(p_code));
  if v_player.id is null then raise exception 'That code does not match any player'; end if;

  if p_as_guardian then
    update public.players set guardian_user_id = auth.uid() where id = v_player.id;
  else
    if v_player.is_minor then
      if v_player.birth_year is null then
        raise exception 'Ask your league to add your birth year, or have a parent or guardian link instead';
      end if;
      v_min_age := extract(year from now())::int - v_player.birth_year - 1;
      if v_min_age < 13 then
        raise exception 'Players under 13 cannot have their own account. A parent or guardian can link instead.';
      end if;
    end if;
    update public.players set user_id = auth.uid() where id = v_player.id;
  end if;

  if v_player.team_id is not null then
    insert into public.follows (user_id, team_id) values (auth.uid(), v_player.team_id) on conflict do nothing;
  end if;
  return v_player.id;
end;
$$;

-- Guardian controls: what is shown publicly about a minor.
create or replace function public.set_player_privacy(p_player_id uuid, p_show_full_name boolean)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.players
  set show_full_name = p_show_full_name
  where id = p_player_id
    and (guardian_user_id = auth.uid()
         or (not is_minor and user_id = auth.uid())
         or public.is_league_admin(league_id));
  if not found then raise exception 'Only a guardian or the commissioner can change this'; end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Notifications: schedule changes and final scores go to everyone connected
-- to the two teams (followers, coaches, players, guardians).
-- ---------------------------------------------------------------------------
create or replace function public.notify_team_users(
  p_team_ids uuid[], p_league_id uuid, p_title text, p_body text, p_link text
)
returns void
language sql
security definer set search_path = public
as $$
  insert into public.notifications (user_id, league_id, title, body, link)
  select distinct u, p_league_id, p_title, p_body, p_link
  from (
    select f.user_id as u from public.follows f where f.team_id = any(p_team_ids)
    union select t.coach_user_id from public.teams t where t.id = any(p_team_ids)
    union select p.user_id from public.players p where p.team_id = any(p_team_ids)
    union select p.guardian_user_id from public.players p where p.team_id = any(p_team_ids)
  ) users
  where u is not null;
$$;

create or replace function public.on_game_changed()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_home text;
  v_away text;
  v_slug text;
  v_tz text;
  v_title text;
  v_body text;
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.home_team_id is not null and new.away_team_id is not null then
    select name into v_home from public.teams where id = new.home_team_id;
    select name into v_away from public.teams where id = new.away_team_id;
    select slug, timezone into v_slug, v_tz from public.leagues where id = new.league_id;

    if new.status = 'final' and (old.status <> 'final'
        or new.home_score is distinct from old.home_score
        or new.away_score is distinct from old.away_score) then
      v_title := 'Final: ' || v_away || ' ' || coalesce(new.away_score, 0) || ', '
                 || v_home || ' ' || coalesce(new.home_score, 0);
      v_body := 'The final score is in.';
    elsif new.status in ('postponed', 'cancelled', 'forfeit') and new.status <> old.status then
      v_title := initcap(new.status) || ': ' || v_away || ' at ' || v_home;
      v_body := coalesce(nullif(new.status_reason, ''), 'See the game page for details.');
    elsif new.start_at <> old.start_at or new.venue_id is distinct from old.venue_id
          or new.court <> old.court then
      v_title := 'Schedule change: ' || v_away || ' at ' || v_home;
      v_body := 'New time or place: ' || to_char(new.start_at at time zone v_tz, 'Dy Mon DD, HH12:MI AM')
                || '. See the game page.';
    end if;

    if v_title is not null then
      perform public.notify_team_users(
        array[new.home_team_id, new.away_team_id], new.league_id, v_title, v_body,
        '/l/' || v_slug || '/games/' || new.id
      );
    end if;
  end if;
  return new;
end;
$$;

create trigger games_changed before update on public.games
  for each row execute function public.on_game_changed();

-- League messages also show up as notifications for their recipients.
create or replace function public.on_message_sent()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_slug text;
  v_team_ids uuid[];
begin
  select slug into v_slug from public.leagues where id = new.league_id;
  if new.audience = 'team' then
    v_team_ids := array[new.team_id];
  else
    select array_agg(id) into v_team_ids from public.teams where league_id = new.league_id;
  end if;

  if new.audience = 'coaches' then
    insert into public.notifications (user_id, league_id, title, body, link)
    select distinct coach_user_id, new.league_id, 'Message: ' || new.subject, left(new.body, 280), '/inbox'
    from public.teams where league_id = new.league_id and coach_user_id is not null;
  elsif v_team_ids is not null then
    perform public.notify_team_users(v_team_ids, new.league_id, 'Message: ' || new.subject,
                                     left(new.body, 280), '/inbox');
  end if;
  return new;
end;
$$;

create trigger messages_sent after insert on public.messages
  for each row execute function public.on_message_sent();

-- ---------------------------------------------------------------------------
-- Clone last season: copies settings, venues, teams and rosters into a new
-- league. Games, stats and plan purchases are not copied.
-- ---------------------------------------------------------------------------
create or replace function public.clone_league(p_source_id uuid, p_new_slug text, p_season_name text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_src public.leagues;
  v_new_id uuid;
  r record;
  v_team_map jsonb := '{}'::jsonb;
  v_new_team uuid;
begin
  select * into v_src from public.leagues where id = p_source_id;
  if v_src.id is null or v_src.owner_id <> auth.uid() then
    raise exception 'You can only clone your own league';
  end if;

  insert into public.leagues (slug, name, sport, season_name, is_youth, timezone, primary_color, secondary_color,
                              logo_url, tagline, rules_md, playoff_teams, cloned_from, owner_id)
  values (p_new_slug, v_src.name, v_src.sport, p_season_name, v_src.is_youth, v_src.timezone, v_src.primary_color,
          v_src.secondary_color, v_src.logo_url, v_src.tagline, v_src.rules_md, v_src.playoff_teams,
          v_src.id, auth.uid())
  returning id into v_new_id;

  insert into public.venues (league_id, name, address, courts, is_outdoor, latitude, longitude, notes)
  select v_new_id, name, address, courts, is_outdoor, latitude, longitude, notes
  from public.venues where league_id = p_source_id;

  for r in select * from public.teams where league_id = p_source_id loop
    insert into public.teams (league_id, name, short_name, color, logo_url, coach_name, coach_user_id)
    values (v_new_id, r.name, r.short_name, r.color, r.logo_url, r.coach_name, r.coach_user_id)
    returning id into v_new_team;
    v_team_map := v_team_map || jsonb_build_object(r.id::text, v_new_team);
  end loop;

  insert into public.players (league_id, team_id, first_name, last_name, jersey, email, birth_year,
                              is_minor, show_full_name, user_id, guardian_user_id)
  select v_new_id, (v_team_map ->> team_id::text)::uuid, first_name, last_name, jersey, email,
         birth_year, is_minor, show_full_name, user_id, guardian_user_id
  from public.players where league_id = p_source_id;

  return v_new_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage
--   logos (public): league and team logos, stored as <league_id>/<file>
--   scoresheets (private): score-sheet photos, stored as <league_id>/<game_id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('scoresheets', 'scoresheets', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "logos: public read" on storage.objects for select
  using (bucket_id = 'logos');
create policy "logos: admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and public.is_league_admin(((storage.foldername(name))[1])::uuid));
create policy "logos: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'logos' and public.is_league_admin(((storage.foldername(name))[1])::uuid));
create policy "logos: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and public.is_league_admin(((storage.foldername(name))[1])::uuid));

create policy "scoresheets: admin read" on storage.objects for select to authenticated
  using (bucket_id = 'scoresheets' and public.is_league_admin(((storage.foldername(name))[1])::uuid));
create policy "scoresheets: admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'scoresheets'
              and public.is_league_admin(((storage.foldername(name))[1])::uuid)
              and public.league_is_advanced(((storage.foldername(name))[1])::uuid));
create policy "scoresheets: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scoresheets' and public.is_league_admin(((storage.foldername(name))[1])::uuid));
