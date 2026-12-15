import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { loadLeague } from "@/lib/league-data";
import { onColor } from "@/lib/format";
import LeagueNav from "@/components/LeagueNav";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const { league } = await loadLeague(params.slug);
  return {
    title: { default: league.name, template: `%s · ${league.name}` },
    description: `${league.name} ${league.season_name}: schedule, scores, standings and stats.`,
  };
}

export default async function LeagueLayout({ children, params }: { children: ReactNode; params: { slug: string } }) {
  const { league, isAdmin } = await loadLeague(params.slug);
  const style = { "--brand": league.primary_color, "--brand-2": league.secondary_color } as CSSProperties;
  const fg = onColor(league.primary_color);

  return (
    <div style={style}>
      <div style={{ backgroundColor: league.primary_color, color: fg }}>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-5">
          {league.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={league.logo_url} alt="" className="h-14 w-14 rounded-lg bg-white object-contain p-1" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-lg text-2xl font-black" style={{ backgroundColor: league.secondary_color, color: onColor(league.secondary_color) }}>
              {league.name.slice(0, 1)}
            </div>
          )}
          <div className="flex-1">
            <Link href={`/l/${league.slug}`} className="text-2xl font-extrabold leading-tight">{league.name}</Link>
            <p className="text-sm opacity-80">
              {league.season_name} · {league.sport[0].toUpperCase() + league.sport.slice(1)}
              {league.tagline ? ` · ${league.tagline}` : ""}
            </p>
          </div>
          {isAdmin && (
            <Link href={`/manage/${league.slug}`} className="rounded-md border px-3 py-1.5 text-sm font-medium no-print" style={{ borderColor: fg }}>
              Manage league
            </Link>
          )}
        </div>
        <LeagueNav slug={league.slug} />
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
