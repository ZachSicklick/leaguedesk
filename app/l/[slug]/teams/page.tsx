import Link from "next/link";
import { loadLeague } from "@/lib/league-data";
import { computeStandings } from "@/lib/standings";
import { Card, Empty } from "@/components/ui";
import { onColor } from "@/lib/format";

export const metadata = { title: "Teams" };

export default async function TeamsPage({ params }: { params: { slug: string } }) {
  const { league, teams, games, players } = await loadLeague(params.slug);
  const rec = new Map(computeStandings(teams, games).map((r) => [r.teamId, r]));
  if (!teams.length) return <Card><Empty>No teams yet.</Empty></Card>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Teams</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((t) => {
          const r = rec.get(t.id);
          return (
            <Link key={t.id} href={`/l/${league.slug}/teams/${t.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-400">
              {t.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.logo_url} alt="" className="h-12 w-12 rounded-lg object-contain" />
              ) : (
                <span className="flex h-12 w-12 items-center justify-center rounded-lg text-lg font-bold" style={{ background: t.color, color: onColor(t.color) }}>
                  {(t.short_name || t.name).slice(0, 3).toUpperCase()}
                </span>
              )}
              <span>
                <span className="block font-semibold">{t.name}</span>
                <span className="text-sm text-slate-500">
                  {r ? `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}` : "0-0"} · {players.filter((p) => p.team_id === t.id).length} players
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
