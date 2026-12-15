import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Card, Empty, Input } from "@/components/ui";
import type { League } from "@/lib/types";

export const metadata = { title: "Find a league" };
export const dynamic = "force-dynamic";

export default async function LeaguesPage({ searchParams }: { searchParams: { q?: string } }) {
  const supabase = supabaseServer();
  let query = supabase.from("leagues").select("*").order("created_at", { ascending: false }).limit(60);
  const q = (searchParams.q ?? "").trim();
  if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
  const { data } = await query;
  const leagues = (data ?? []) as League[];

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold">Find a league</h1>
      <form className="mt-4">
        <Input name="q" defaultValue={q} placeholder="Search by league name" />
      </form>
      <Card className="mt-6">
        {leagues.length === 0 ? (
          <Empty>No leagues found.</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {leagues.map((l) => (
              <li key={l.id}>
                <Link href={`/l/${l.slug}`} className="flex items-center gap-3 py-3 hover:bg-slate-50">
                  <span className="h-8 w-8 rounded-md" style={{ background: l.primary_color }} />
                  <span className="flex-1">
                    <span className="font-medium">{l.name}</span>
                    <span className="block text-xs text-slate-500">{l.season_name}</span>
                  </span>
                  <Badge>{l.sport}</Badge>
                  {l.is_youth && <Badge tone="blue">youth</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </main>
  );
}
