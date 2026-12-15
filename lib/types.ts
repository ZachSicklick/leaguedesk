// Shapes of the rows in the database (see supabase/migrations).

export type Sport = "basketball" | "baseball" | "softball";
export type Tier = "basic" | "advanced";
export type GameStatus = "scheduled" | "final" | "postponed" | "cancelled" | "forfeit";

export interface League {
  id: string;
  slug: string;
  name: string;
  sport: Sport;
  season_name: string;
  is_youth: boolean;
  timezone: string;
  primary_color: string;
  secondary_color: string;
  logo_url: string | null;
  tagline: string | null;
  rules_md: string;
  tier: Tier;
  basic_paid: boolean;
  playoff_teams: number;
  cloned_from: string | null;
  owner_id: string;
  created_at: string;
}

export interface Venue {
  id: string;
  league_id: string;
  name: string;
  address: string;
  courts: string;
  is_outdoor: boolean;
  latitude: number | null;
  longitude: number | null;
  notes: string;
}

export interface Team {
  id: string;
  league_id: string;
  name: string;
  short_name: string;
  color: string;
  logo_url: string | null;
  coach_name: string;
  coach_user_id: string | null;
  is_pro: boolean;
}

/** A player as public pages see them (the public_players view). */
export interface PublicPlayer {
  id: string;
  league_id: string;
  team_id: string | null;
  first_name: string;
  last_name: string;
  jersey: string;
  is_minor: boolean;
}

/** A player with private details (commissioner, coach, player, guardian only). */
export interface Player extends PublicPlayer {
  email: string | null;
  birth_year: number | null;
  show_full_name: boolean;
  user_id: string | null;
  guardian_user_id: string | null;
  claim_code: string;
}

export interface Game {
  id: string;
  league_id: string;
  home_team_id: string | null;
  away_team_id: string | null;
  start_at: string;
  duration_minutes: number;
  venue_id: string | null;
  court: string;
  status: GameStatus;
  status_reason: string;
  home_score: number | null;
  away_score: number | null;
  forfeit_winner_id: string | null;
  is_playoff: boolean;
  playoff_round: number | null;
  bracket_slot: number | null;
}

export type StatLine = Record<string, number>;

export interface PlayerStatRow {
  id?: string;
  league_id: string;
  game_id: string;
  player_id: string;
  team_id: string;
  stats: StatLine;
}

export interface Announcement {
  id: string;
  league_id: string;
  title: string;
  body: string;
  created_at: string;
}

export interface Poll {
  id: string;
  league_id: string;
  question: string;
  options: string[];
  is_open: boolean;
  created_at: string;
}

export interface Message {
  id: string;
  league_id: string;
  audience: "all" | "coaches" | "team";
  team_id: string | null;
  subject: string;
  body: string;
  created_at: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}
