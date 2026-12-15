// AI score-sheet reader (Advanced).
//
// Input: { scoresheet_id }. The commissioner has uploaded a photo of a paper
// score sheet to the private "scoresheets" bucket. This function sends the
// photo to OpenAI with the two rosters' JERSEY NUMBERS only (no names), and
// asks for each player's stats. Any cell the AI can't read clearly comes back
// as null and stays blank for the commissioner to fill in: it never guesses.
// Nothing is saved to the box score here; the commissioner reviews and saves.
import { adminClient, json, requireUser, serve } from "../_shared/common.ts";
import { jsonCompletion, VISION_MODEL } from "../_shared/openai.ts";
import { fieldsFor } from "../_shared/stats.ts";

interface AiReply {
  home_score: number | null;
  away_score: number | null;
  rows: { team: "home" | "away" | "unknown"; jersey: string; stats: Record<string, number | null> }[];
  notes: string;
}

serve(async (req) => {
  const admin = adminClient();
  const user = await requireUser(req, admin);
  const { scoresheet_id } = await req.json();

  const { data: sheet } = await admin.from("scoresheets").select("*").eq("id", scoresheet_id).maybeSingle();
  if (!sheet) throw new Error("Score sheet not found.");
  const { data: league } = await admin.from("leagues").select("*").eq("id", sheet.league_id).single();
  if (league.owner_id !== user.id) throw new Error("Only the commissioner can read score sheets.");
  if (league.tier !== "advanced") throw new Error("The AI score-sheet reader is part of Advanced.");

  const { data: game } = await admin.from("games").select("*").eq("id", sheet.game_id).single();
  const [{ data: teams }, { data: players }] = await Promise.all([
    admin.from("teams").select("id, name").in("id", [game.home_team_id, game.away_team_id]),
    admin.from("players").select("id, team_id, jersey").in("team_id", [game.home_team_id, game.away_team_id]),
  ]);
  const homeName = teams!.find((t) => t.id === game.home_team_id)?.name ?? "Home";
  const awayName = teams!.find((t) => t.id === game.away_team_id)?.name ?? "Away";
  const jerseys = (teamId: string) => players!.filter((p) => p.team_id === teamId).map((p) => p.jersey).filter(Boolean);

  // The photo, as a data URL for the vision model.
  const { data: file, error: dlErr } = await admin.storage.from("scoresheets").download(sheet.storage_path);
  if (dlErr || !file) throw new Error("Couldn't open the photo.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const dataUrl = `data:${file.type || "image/jpeg"};base64,${btoa(binary)}`;

  const fields = fieldsFor(league.sport);
  const statProps = Object.fromEntries(fields.map((f) => [f.key, { type: ["integer", "null"], description: f.name }]));
  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["home_score", "away_score", "rows", "notes"],
    properties: {
      home_score: { type: ["integer", "null"] },
      away_score: { type: ["integer", "null"] },
      rows: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["team", "jersey", "stats"],
          properties: {
            team: { type: "string", enum: ["home", "away", "unknown"] },
            jersey: { type: "string" },
            stats: { type: "object", additionalProperties: false, required: fields.map((f) => f.key), properties: statProps },
          },
        },
      },
      notes: { type: "string" },
    },
  };

  const system = `You transcribe paper ${league.sport} score sheets into data.
Rules:
- Copy only what is written. Never estimate, calculate or fill in a number that isn't clearly legible.
- If a cell is blank, smudged, crossed out ambiguously, or you are not sure of it, return null for it.
- Do not derive one stat from others (for example, don't compute made shots from points). If only a total is written, leave the parts null.
- Identify each player row by its jersey number exactly as written. If you can't read the jersey number, use "".
- Say which team each row belongs to: "home" (${homeName}) or "away" (${awayName}); "unknown" if the sheet doesn't make it clear.
- home_score and away_score: the final score only if clearly written, else null.
- notes: one or two short sentences about anything unreadable or unusual. Do not include any player names.`;

  const userText = `Stat columns: ${fields.map((f) => `${f.key} = ${f.name}`).join("; ")}.
Home team jersey numbers on the roster: ${jerseys(game.home_team_id).join(", ") || "none"}.
Away team jersey numbers on the roster: ${jerseys(game.away_team_id).join(", ") || "none"}.`;

  let reply: AiReply;
  try {
    reply = await jsonCompletion<AiReply>({
      model: VISION_MODEL,
      system,
      user: [{ type: "text", text: userText }, { type: "image_url", image_url: { url: dataUrl, detail: "high" } }],
      schemaName: "score_sheet",
      schema,
      maxTokens: 4000,
    });
  } catch (e) {
    await admin.from("scoresheets").update({ status: "failed", error: (e as Error).message }).eq("id", sheet.id);
    throw e;
  }

  // Match rows to roster players by team and jersey number. Keep only whole
  // numbers 0 or more; anything else becomes blank.
  const clean = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1000 ? v : null);
  const matched: { player_id: string; stats: Record<string, number | null> }[] = [];
  const unmatched: { jersey: string; note: string }[] = [];
  const used = new Set<string>();
  for (const row of reply.rows) {
    const jersey = row.jersey.trim().replace(/^#/, "");
    const teamIds = row.team === "home" ? [game.home_team_id] : row.team === "away" ? [game.away_team_id] : [game.home_team_id, game.away_team_id];
    const candidates = players!.filter((p) => teamIds.includes(p.team_id) && p.jersey === jersey && !used.has(p.id));
    if (!jersey || candidates.length !== 1) {
      unmatched.push({ jersey, note: !jersey ? "jersey number unreadable" : candidates.length ? "jersey number matches players on both teams" : "no player with that number" });
      continue;
    }
    used.add(candidates[0].id);
    matched.push({ player_id: candidates[0].id, stats: Object.fromEntries(fields.map((f) => [f.key, clean(row.stats[f.key])])) });
  }

  const result = {
    scoresheet_id: sheet.id,
    home_score: clean(reply.home_score),
    away_score: clean(reply.away_score),
    players: matched,
    unmatched,
    notes: reply.notes,
  };
  await admin.from("scoresheets").update({ status: "read", ai_result: result, error: null }).eq("id", sheet.id);
  return json(result);
});
