import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Card, Empty, LinkButton, TeamDot } from "@/components/ui";
import LinkCodeForm from "@/components/LinkCodeForm";
import GuardianControls from "@/components/GuardianControls";
import type { League, Team } from "@/lib/types";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const supabase = supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/dashboard");
  const me = auth.user.id;

  const [leagues, coached, follows, myPlayers] = await Promise.all([
    supabase.from("leagues").select("*").eq("owner_id", me).order("created_at", { ascending: false }),
    supabase.from("teams").select("*, leagues(slug, name)").eq("coach_user_id", me),
    supabase.from("follows").select("team_id, teams(id, name, color, leagues(slug, name))"),
    supabase.from("players").select("id, first_name, last_name, jersey, is_minor, show_full_name, user_id, guardian_user_id, team_id, teams(name), leagues(slug, name)")
      .or(`user_id.eq.${me},guardian_user_id.eq.${me}`),
  ]);

  const own = (leagues.data ?? []) as League[];
  const coachTeams = (coached.data ?? []) as (Team & { leagues: { slug: string; name: string } })[];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold">Your dashboard</h1>
        <LinkButton href="/dashboard/new"><Plus className="h-4 w-4" /> New league</LinkButton>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Leagues you run">
            {own.length === 0 ? (
              <Empty>You don&apos;t run a league yet. <Link href="/dashboard/new" className="text-blue-700 underline">Start one</Link> — or try a ready-made demo league.</Empty>
            ) : (
              <ul className="divide-y divide-slate-100">
                {own.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="h-8 w-8 rounded-md" style={{ background: l.primary_color }} />
                    <span className="flex-1">
                      <span className="font-medium">{l.name}</span>
                      <span className="block text-xs text-slate-500">{l.season_name} · {l.sport}</span>
                    </span>
                    <Badge tone={l.tier === "advanced" ? "purple" : "slate"}>{l.tier}</Badge>
                    <LinkButton href={`/manage/${l.slug}`} variant="secondary">Manage</LinkButton>
                    <LinkButton href={`/l/${l.slug}`} variant="ghost">Public site</LinkButton>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {coachTeams.length > 0 && (
            <Card title="Teams you coach">
              <ul className="divide-y divide-slate-100">
                {coachTeams.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                    <TeamDot color={t.color} />
                    <span className="flex-1"><span className="font-medium">{t.name}</span> <span className="text-xs text-slate-500">{t.leagues?.name}</span></span>
                    {t.is_pro && <Badge tone="purple">Pro</Badge>}
                    <LinkButton href={`/l/${t.leagues?.slug}/teams/${t.id}/pro`} variant="secondary">Coach tools</LinkButton>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <GuardianControls players={(myPlayers.data ?? []) as any[]} me={me} />
        </div>

        <div className="space-y-6">
          <Card title="Link your account">
            <LinkCodeForm />
          </Card>
          <Card title="Teams you follow">
            {(follows.data ?? []).length === 0 ? <Empty>Follow a team from its page to get alerts.</Empty> : (
              <ul className="space-y-2 text-sm">
                {(follows.data ?? []).map((f: any) => f.teams && (
                  <li key={f.team_id}>
                    <Link href={`/l/${f.teams.leagues?.slug}/teams/${f.teams.id}`} className="flex items-center gap-2 hover:underline">
                      <TeamDot color={f.teams.color} /> {f.teams.name} <span className="text-xs text-slate-400">{f.teams.leagues?.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}
