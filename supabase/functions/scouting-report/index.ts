// AI scouting report (Pro).
//
// Input: { team_id, opponent_id, game_id? }. The function computes a list of
// FACTS from the two teams' recorded stats (each with an id, e.g. "opp.ppg"),
// and asks OpenAI to write a matchup preview that uses only those facts and
// cites them by id. Claims that cite unknown facts are dropped, and the numbers
// shown next to each claim come from our own calculation, not from the AI.
// The AI sees jersey numbers, never player names.
import { adminClient, json, requireUser, serve } from "../_shared/common.ts";
import { jsonCompletion, TEXT_MODEL } from "../_shared/openai.ts";
import { points, sum, type StatLine } from "../_shared/stats.ts";

interface Fact { id: string; label: string; value: string; side: "team" | "opponent" }

const MIN_GAMES = 2;

serve(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const { team_id, opponent_id, game_id } = await req.json();

  const { data: team } = await admin.from("teams").select("*").eq("id", team_id).maybeSingle();
  const { data: opp } = await admin.from("teams").select("*").eq("id", opponent_id).maybeSingle();
  if (!team || !opp || team.league_id !== opp.league_id) throw new Error("Team not found.");
  const { data: league } = await admin.from("leagues").select("*").eq("id", team.league_id).single();
  if (league.owner_id !== user.id && team.coach_user_id !== user.id) throw new Error("Scouting reports are for the team's coach.");
  if (!team.is_pro) throw new Error("Scouting reports are part of Pro.");

  const { data: games } = await admin.from("games").select("*").eq("league_id", league.id).eq("status", "final");
  const finals = (games ?? []) as any[];
  const finalIds = finals.map((g) => g.id);
  const { data: statRows } = finalIds.length
    ? await admin.from("player_stats").select("game_id, player_id, team_id, stats").in("game_id", finalIds).in("team_id", [team.id, opp.id])
    : { data: [] as any[] };
  const { data: roster } = await admin.from("players").select("id, jersey, team_id").in("team_id", [team.id, opp.id]);
  const jersey = new Map((roster ?? []).map((p) => [p.id, p.jersey]));

  const facts: Fact[] = [];
  const add = (side: Fact["side"], id: string, label: string, value: string) => facts.push({ id: `${side === "team" ? "us" : "opp"}.${id}`, label, value, side });
  const fmt1 = (x: number) => x.toFixed(1);
  const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + "%" : "–");
  const avg3 = (a: number, b: number) => (b ? (a / b).toFixed(3).replace(/^0/, "") : "–");
  const isBb = league.sport === "basketball";
  const unit = isBb ? "points" : "runs";

  function teamFacts(side: Fact["side"], t: { id: string; name: string }) {
    const label = (s: string) => `${side === "team" ? "Your" : t.name} ${s}`;
    const myGames = finals.filter((g) => g.home_team_id === t.id || g.away_team_id === t.id).sort((a, b) => a.start_at.localeCompare(b.start_at));
    const gp = myGames.length;
    let w = 0, l = 0, pf = 0, pa = 0;
    const margins: number[] = [];
    for (const g of myGames) {
      const home = g.home_team_id === t.id;
      const us = home ? g.home_score : g.away_score;
      const them = home ? g.away_score : g.home_score;
      pf += us; pa += them; margins.push(us - them);
      if (us > them) w++; else if (us < them) l++;
    }
    add(side, "record", label("record"), `${w}-${l} in ${gp} games`);
    if (!gp) return gp;
    add(side, "pf", label(`${unit} per game`), fmt1(pf / gp));
    add(side, "pa", label(`${unit} allowed per game`), fmt1(pa / gp));
    const last3 = margins.slice(-3);
    if (last3.length) add(side, "last3", label("average margin, last 3 games"), (last3.reduce((a, b) => a + b, 0) / last3.length).toFixed(1));

    const rows = (statRows ?? []).filter((r) => r.team_id === t.id);
    const gamesWithStats = new Set(rows.map((r) => r.game_id)).size;
    if (!gamesWithStats) return gp;
    const tot: StatLine = sum(rows.map((r) => r.stats));
    const per = (k: string) => fmt1((tot[k] ?? 0) / gamesWithStats);
    if (isBb) {
      add(side, "efg", label("effective FG%"), tot.fga ? (((tot.fgm + 0.5 * tot.tpm) / tot.fga) * 100).toFixed(1) + "%" : "–");
      add(side, "fg3rate", label("share of shots that are 3s"), pct(tot.tpa ?? 0, tot.fga ?? 0));
      add(side, "fg3", label("3-point %"), pct(tot.tpm ?? 0, tot.tpa ?? 0));
      add(side, "ft", label("free throw %"), pct(tot.ftm ?? 0, tot.fta ?? 0));
      add(side, "reb", label("rebounds per game"), per("reb"));
      add(side, "ast", label("assists per game"), per("ast"));
      add(side, "tov", label("turnovers per game"), per("tov"));
      add(side, "astto", label("assist-to-turnover ratio"), tot.tov ? (tot.ast / tot.tov).toFixed(2) : "–");
      add(side, "stl", label("steals per game"), per("stl"));
    } else {
      const singles = (tot.h ?? 0) - (tot.d ?? 0) - (tot.t ?? 0) - (tot.hr ?? 0);
      add(side, "avg", label("batting average"), avg3(tot.h ?? 0, tot.ab ?? 0));
      add(side, "obp", label("on-base %"), avg3((tot.h ?? 0) + (tot.bb ?? 0) + (tot.hbp ?? 0), (tot.ab ?? 0) + (tot.bb ?? 0) + (tot.hbp ?? 0) + (tot.sf ?? 0)));
      add(side, "slg", label("slugging"), avg3(singles + 2 * (tot.d ?? 0) + 3 * (tot.t ?? 0) + 4 * (tot.hr ?? 0), tot.ab ?? 0));
      add(side, "hr", label("home runs"), String(tot.hr ?? 0));
      add(side, "so", label("strikeouts per game"), per("so"));
      add(side, "bb", label("walks per game"), per("bb"));
    }
    // Top scorers, by jersey number only.
    const byPlayer = new Map<string, { g: number; s: StatLine }>();
    for (const r of rows) {
      const cur = byPlayer.get(r.player_id) ?? { g: 0, s: {} };
      byPlayer.set(r.player_id, { g: cur.g + 1, s: sum([cur.s, r.stats]) });
    }
    [...byPlayer.entries()]
      .map(([id, v]) => ({ id, ppg: points(league.sport, v.s) / v.g, g: v.g }))
      .filter((x) => x.g >= Math.min(2, gamesWithStats))
      .sort((a, b) => b.ppg - a.ppg)
      .slice(0, 3)
      .forEach((x, i) => add(side, `top${i + 1}`, `${side === "team" ? "Your" : t.name} #${jersey.get(x.id) || "?"} ${unit} per game`, fmt1(x.ppg)));
    return gp;
  }

  const usGp = teamFacts("team", team);
  const themGp = teamFacts("opponent", opp);

  // Head-to-head this season
  const h2h = finals.filter((g) => (g.home_team_id === team.id && g.away_team_id === opp.id) || (g.home_team_id === opp.id && g.away_team_id === team.id));
  if (h2h.length) {
    const wins = h2h.filter((g) => (g.home_team_id === team.id ? g.home_score > g.away_score : g.away_score > g.home_score)).length;
    facts.push({ id: "h2h.record", label: `Your record vs ${opp.name}`, value: `${wins}-${h2h.length - wins}`, side: "team" });
  }

  const insufficient = usGp < MIN_GAMES || themGp < MIN_GAMES;
  const dataNote = insufficient
    ? `Only ${usGp} of your games and ${themGp} of ${opp.name}'s are final. With fewer than ${MIN_GAMES} games each, treat this as a first look, not a pattern.`
    : "";

  const reply = await jsonCompletion<{ summary: string; claims: { text: string; fact_ids: string[] }[] }>({
    model: TEXT_MODEL,
    system: `You are an assistant coach writing a short ${league.sport} scouting report for a recreational or youth league.
Use ONLY the facts provided. Do not add any number, player, play or tendency that is not in the facts.
Each claim must cite 1 to 3 fact ids that support it. Write 3 to 6 claims, each one or two plain sentences, practical for a coach.
${insufficient ? "There is little data: say so plainly in the summary, keep claims cautious, and do not describe trends." : ""}
Refer to players only by jersey number, as given.`,
    user: `Our team: ${team.name}. Opponent: ${opp.name}.\nFacts (id | description | value):\n${facts.map((f) => `${f.id} | ${f.label} | ${f.value}`).join("\n")}`,
    schemaName: "scouting_report",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["summary", "claims"],
      properties: {
        summary: { type: "string" },
        claims: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["text", "fact_ids"],
            properties: { text: { type: "string" }, fact_ids: { type: "array", items: { type: "string" } } },
          },
        },
      },
    },
  });

  // Keep only claims backed by real facts, and show OUR numbers next to them.
  const byId = new Map(facts.map((f) => [f.id, f]));
  const claims = reply.claims
    .map((c) => ({ text: c.text, refs: c.fact_ids.filter((id) => byId.has(id)).map((id) => byId.get(id)!) }))
    .filter((c) => c.refs.length > 0)
    .slice(0, 6);

  const report = {
    summary: reply.summary,
    insufficient_data: insufficient,
    data_note: dataNote,
    games_used: { team: usGp, opponent: themGp },
    claims,
  };
  const { data: saved, error } = await admin.from("scouting_reports")
    .insert({ league_id: league.id, team_id: team.id, opponent_id: opp.id, game_id: game_id ?? null, report, created_by: user.id })
    .select().single();
  if (error) throw error;
  return json(saved);
});
