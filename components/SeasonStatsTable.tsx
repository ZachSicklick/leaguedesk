import Link from "next/link";
import type { PublicPlayer, Sport, StatLine } from "@/lib/types";
import type { PlayerSeason } from "@/lib/analytics";
import { battingAvg, playerScore } from "@/lib/sports";
import { playerName } from "@/lib/format";

interface Col {
  label: string;
  value: (t: StatLine, g: number) => string;
}

const pg = (v: number, g: number) => (g ? (v / g).toFixed(1) : "–");
const n = (v: number | undefined) => v ?? 0;

export function seasonColumns(sport: Sport): Col[] {
  if (sport === "basketball") {
    return [
      { label: "PTS/G", value: (t, g) => pg(playerScore(sport, t), g) },
      { label: "REB/G", value: (t, g) => pg(n(t.reb), g) },
      { label: "AST/G", value: (t, g) => pg(n(t.ast), g) },
      { label: "STL/G", value: (t, g) => pg(n(t.stl), g) },
      { label: "3PM", value: (t) => String(n(t.tpm)) },
      { label: "PTS", value: (t) => String(playerScore(sport, t)) },
    ];
  }
  return [
    { label: "AB", value: (t) => String(n(t.ab)) },
    { label: "R", value: (t) => String(n(t.r)) },
    { label: "H", value: (t) => String(n(t.h)) },
    { label: "HR", value: (t) => String(n(t.hr)) },
    { label: "RBI", value: (t) => String(n(t.rbi)) },
    { label: "AVG", value: (t) => { const a = battingAvg(t); return a === null ? "–" : a.toFixed(3).replace(/^0/, ""); } },
  ];
}

/** A roster with each player's season stats. */
export default function SeasonStatsTable({
  sport, players, seasons, slug,
}: {
  sport: Sport;
  players: PublicPlayer[];
  seasons: Map<string, PlayerSeason>;
  slug: string;
}) {
  const cols = seasonColumns(sport);
  return (
    <div className="overflow-x-auto">
      <table className="stat-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th className="num">GP</th>
            {cols.map((c) => <th key={c.label} className="num">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {players.map((p) => {
            const s = seasons.get(p.id);
            return (
              <tr key={p.id}>
                <td className="text-slate-500">{p.jersey}</td>
                <td><Link href={`/l/${slug}/players/${p.id}`} className="font-medium hover:underline">{playerName(p)}</Link></td>
                <td className="num">{s?.games ?? 0}</td>
                {cols.map((c) => <td key={c.label} className="num">{s ? c.value(s.totals, s.games) : "–"}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
