import { MapPin, Sun, Warehouse } from "lucide-react";
import { loadLeague } from "@/lib/league-data";
import { mapsLink } from "@/lib/format";
import { Badge, Card, Empty } from "@/components/ui";

export const metadata = { title: "Venues" };

export default async function VenuesPage({ params }: { params: { slug: string } }) {
  const { venues, games } = await loadLeague(params.slug);
  if (!venues.length) return <Card><Empty>No venues listed yet.</Empty></Card>;
  const now = Date.now();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Venues</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {venues.map((v) => {
          const upcoming = games.filter((g) => g.venue_id === v.id && g.status === "scheduled" && new Date(g.start_at).getTime() > now).length;
          return (
            <Card key={v.id} title={<span className="flex items-center gap-2">{v.is_outdoor ? <Sun className="h-4 w-4 text-amber-500" /> : <Warehouse className="h-4 w-4 text-slate-500" />}{v.name}</span>}>
              <div className="space-y-2 text-sm">
                {v.address && (
                  <a href={mapsLink(v.address)} target="_blank" rel="noreferrer" className="flex items-start gap-2 text-blue-700 hover:underline">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" /> {v.address}
                  </a>
                )}
                {v.courts && <p><span className="text-slate-500">Courts / fields:</span> {v.courts}</p>}
                {v.notes && <p className="text-slate-600">{v.notes}</p>}
                <div className="flex gap-2">
                  <Badge tone={v.is_outdoor ? "amber" : "slate"}>{v.is_outdoor ? "Outdoor" : "Indoor"}</Badge>
                  <Badge>{upcoming} upcoming games</Badge>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
