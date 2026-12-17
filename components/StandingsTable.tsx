import Link from "next/link";
import type { StandingRow } from "@/lib/standings";
import { formatPct, gamesBehind } from "@/lib/standings";
import { TeamDot } from "./ui";
import type { Sport } from "@/lib/types";

export default function StandingsTable({ rows, slug, compact = false, playoffLine, sport }: { rows: StandingRow[]; slug: string; compact?: boolean; playoffLine?: number; sport?: Sport }) {
  const leader = rows[0];
  const runs = sport === "softball" || sport === "baseball";
  return (
    <div className="overflow-x-auto">
      <table className="stat-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Team</th>
            <th className="num">W</th>
            <th className="num">L</th>
            {!compact && <th className="num">T</th>}
            <th className="num">PCT</th>
            <th className="num">GB</th>
            {!compact && <th className="num">{runs ? "RS" : "PF"}</th>}
            {!compact && <th className="num">{runs ? "RA" : "PA"}</th>}
            {!compact && <th className="num">DIFF</th>}
            {!compact && <th>Streak</th>}
            {!compact && <th>Last 5</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.teamId} className={playoffLine && r.rank === playoffLine ? "border-b-2 border-dashed border-slate-400" : ""}>
              <td className="text-slate-500">{r.rank}</td>
              <td>
                <Link href={`/l/${slug}/teams/${r.teamId}`} className="flex items-center gap-2 font-medium hover:underline">
                  <TeamDot color={r.color} /> {r.teamName}
                  {r.tiebreak && !compact && <span className="text-[10px] font-normal text-slate-400" title={`Placed by ${r.tiebreak}`}>†</span>}
                </Link>
              </td>
              <td className="num">{r.w}</td>
              <td className="num">{r.l}</td>
              {!compact && <td className="num">{r.t}</td>}
              <td className="num">{formatPct(r.pct)}</td>
              <td className="num">{leader ? gamesBehind(leader, r) : "–"}</td>
              {!compact && <td className="num">{r.pf}</td>}
              {!compact && <td className="num">{r.pa}</td>}
              {!compact && <td className={`num ${r.diff > 0 ? "text-green-700" : r.diff < 0 ? "text-red-700" : ""}`}>{r.diff > 0 ? `+${r.diff}` : r.diff}</td>}
              {!compact && <td>{r.streak}</td>}
              {!compact && (
                <td className="font-mono text-xs">
                  {r.last5.split("").map((c, i) => (
                    <span key={i} className={c === "W" ? "text-green-700" : c === "L" ? "text-red-700" : "text-slate-500"}>{c}</span>
                  ))}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
