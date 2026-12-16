import { ImageResponse } from "next/og";
import { supabaseServer } from "@/lib/supabase/server";
import { dateLabel, timeLabel, timeZoneLabel } from "@/lib/format";

// Dynamic share image for a game link: a score card with both teams, the
// score (or tip-off time), and the league. Falls back to a generic
// LeagueDesk card if the league/game can't be loaded, so a shared link
// never produces a broken image.

export const runtime = "nodejs";
export const alt = "Game score card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

interface CardData {
  leagueName: string;
  seasonName: string;
  primary: string;
  secondary: string;
  awayName: string;
  homeName: string;
  awayColor: string;
  homeColor: string;
  center: string;
  detail: string;
}

const FALLBACK: CardData = {
  leagueName: "LeagueDesk",
  seasonName: "Schedules, scores, standings and stats",
  primary: "#0f3d91",
  secondary: "#f59e0b",
  awayName: "Away",
  homeName: "Home",
  awayColor: "#64748b",
  homeColor: "#64748b",
  center: "vs",
  detail: "",
};

async function loadCard(slug: string, gameId: string): Promise<CardData> {
  try {
    const supabase = supabaseServer();
    const { data: league } = await supabase
      .from("leagues")
      .select("id, name, season_name, primary_color, secondary_color, timezone")
      .eq("slug", slug)
      .maybeSingle();
    if (!league) return FALLBACK;
    const { data: game } = await supabase
      .from("games")
      .select("home_team_id, away_team_id, start_at, status, home_score, away_score, is_playoff, playoff_round")
      .eq("id", gameId)
      .eq("league_id", league.id)
      .maybeSingle();
    if (!game) return { ...FALLBACK, leagueName: league.name, seasonName: league.season_name ?? "", primary: league.primary_color, secondary: league.secondary_color };

    const ids = [game.home_team_id, game.away_team_id].filter(Boolean) as string[];
    const { data: teams } = ids.length
      ? await supabase.from("teams").select("id, name, color").in("id", ids)
      : { data: [] as { id: string; name: string; color: string }[] };
    const byId = new Map((teams ?? []).map((t) => [t.id, t]));
    const home = game.home_team_id ? byId.get(game.home_team_id) : undefined;
    const away = game.away_team_id ? byId.get(game.away_team_id) : undefined;
    const final = game.status === "final" && game.home_score != null && game.away_score != null;
    const when = `${dateLabel(game.start_at, league.timezone, { weekday: "long" })} · ${timeLabel(game.start_at, league.timezone)} ${timeZoneLabel(game.start_at, league.timezone)}`;

    return {
      leagueName: league.name,
      seasonName: league.season_name ?? "",
      primary: league.primary_color || FALLBACK.primary,
      secondary: league.secondary_color || FALLBACK.secondary,
      awayName: away?.name ?? "TBD",
      homeName: home?.name ?? "TBD",
      awayColor: away?.color ?? "#64748b",
      homeColor: home?.color ?? "#64748b",
      center: final ? `${game.away_score} – ${game.home_score}` : "vs",
      detail: final
        ? `Final${game.is_playoff ? ` · Playoffs round ${game.playoff_round}` : ""} · ${when}`
        : when,
    };
  } catch {
    return FALLBACK;
  }
}

export default async function Image({ params }: { params: { slug: string; gameId: string } }) {
  const c = await loadCard(params.slug, params.gameId);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: c.primary,
          color: "#ffffff",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 22, height: 64, backgroundColor: c.secondary, borderRadius: 6, display: "flex" }} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 44, fontWeight: 800 }}>{c.leagueName}</div>
            <div style={{ display: "flex", fontSize: 26, opacity: 0.85 }}>{c.seasonName}</div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            justifyContent: "space-between",
            gap: 32,
          }}
        >
          <TeamBlock name={c.awayName} color={c.awayColor} label="Away" />
          <div style={{ display: "flex", fontSize: 110, fontWeight: 900, whiteSpace: "nowrap" }}>{c.center}</div>
          <TeamBlock name={c.homeName} color={c.homeColor} label="Home" right />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 28, opacity: 0.9 }}>{c.detail}</div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: c.secondary }}>LeagueDesk</div>
        </div>
      </div>
    ),
    size
  );
}

function TeamBlock({ name, color, label, right }: { name: string; color: string; label: string; right?: boolean }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: right ? "flex-end" : "flex-start",
        gap: 14,
        maxWidth: 380,
      }}
    >
      <div style={{ display: "flex", width: 54, height: 54, borderRadius: 27, backgroundColor: color, border: "4px solid rgba(255,255,255,0.7)" }} />
      <div style={{ display: "flex", fontSize: 22, letterSpacing: 3, opacity: 0.75 }}>{label.toUpperCase()}</div>
      <div style={{ display: "flex", fontSize: 46, fontWeight: 800, textAlign: right ? "right" : "left" }}>{name}</div>
    </div>
  );
}
