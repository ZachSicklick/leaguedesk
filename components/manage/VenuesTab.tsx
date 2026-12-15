"use client";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Venue } from "@/lib/types";
import type { TabProps } from "./useLeagueAdmin";
import { Badge, Button, Card, Empty, Field, Input, Notice, Textarea } from "../ui";

export default function VenuesTab({ data, reload }: TabProps) {
  const [editing, setEditing] = useState<Venue | null>(null);
  const supabase = supabaseBrowser();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title={`Venues (${data.venues.length})`}>
        {data.venues.length === 0 ? <Empty>No venues yet.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {data.venues.map((v) => (
              <li key={v.id} className="flex items-start gap-2 py-2 text-sm">
                <div className="flex-1">
                  <p className="font-medium">{v.name} <Badge tone={v.is_outdoor ? "amber" : "slate"}>{v.is_outdoor ? "outdoor" : "indoor"}</Badge></p>
                  <p className="text-slate-500">{v.address}</p>
                  {v.courts && <p className="text-xs text-slate-500">Courts/fields: {v.courts}</p>}
                </div>
                <button onClick={() => setEditing(v)} className="p-1 text-slate-500 hover:text-ink"><Pencil className="h-4 w-4" /></button>
                <button onClick={async () => { if (confirm(`Delete ${v.name}?`)) { await supabase.from("venues").delete().eq("id", v.id); reload(); } }} className="p-1 text-slate-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <VenueForm key={editing?.id ?? "new"} venue={editing} data={data} reload={reload} onDone={() => setEditing(null)} />
    </div>
  );
}

function VenueForm({ venue, data, reload, onDone }: { venue: Venue | null; onDone: () => void } & TabProps) {
  const [f, setF] = useState({
    name: venue?.name ?? "", address: venue?.address ?? "", courts: venue?.courts ?? "", is_outdoor: venue?.is_outdoor ?? false,
    latitude: venue?.latitude?.toString() ?? "", longitude: venue?.longitude?.toString() ?? "", notes: venue?.notes ?? "",
  });
  const [msg, setMsg] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  // Finds the venue's coordinates (for the weather forecast) from its town, using
  // Open-Meteo's free geocoder.
  async function locate() {
    const town = (f.address.split(",").slice(-2, -1)[0] ?? f.address).trim();
    if (!town) return setMsg({ tone: "error", text: "Enter an address like '12 Main St, Springfield, IL' first." });
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(town)}`);
    const j = await res.json();
    const hit = j.results?.[0];
    if (!hit) return setMsg({ tone: "error", text: `Couldn't find "${town}". Enter latitude and longitude by hand.` });
    setF((x) => ({ ...x, latitude: String(hit.latitude), longitude: String(hit.longitude) }));
    setMsg({ tone: "info", text: `Located ${hit.name}${hit.admin1 ? ", " + hit.admin1 : ""}. Close enough for a forecast.` });
  }

  async function submit() {
    if (!f.name.trim()) return setMsg({ tone: "error", text: "Name is required." });
    const row = {
      ...f, league_id: data.league.id,
      latitude: f.latitude ? Number(f.latitude) : null, longitude: f.longitude ? Number(f.longitude) : null,
    };
    const supabase = supabaseBrowser();
    const { error } = venue ? await supabase.from("venues").update(row).eq("id", venue.id) : await supabase.from("venues").insert(row);
    if (error) return setMsg({ tone: "error", text: error.message });
    onDone();
    await reload();
  }

  return (
    <Card title={venue ? `Edit ${venue.name}` : "Add a venue"}>
      <div className="space-y-3">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Westside Rec Center" /></Field>
        <Field label="Address"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="120 Park Ave, Springfield, IL" /></Field>
        <Field label="Courts or fields" hint="Comma-separated, e.g. Court 1, Court 2"><Input value={f.courts} onChange={(e) => setF({ ...f, courts: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.is_outdoor} onChange={(e) => setF({ ...f, is_outdoor: e.target.checked })} /> Outdoor (show the weather forecast on game pages)
        </label>
        {f.is_outdoor && (
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <Field label="Latitude"><Input value={f.latitude} onChange={(e) => setF({ ...f, latitude: e.target.value })} /></Field>
            <Field label="Longitude"><Input value={f.longitude} onChange={(e) => setF({ ...f, longitude: e.target.value })} /></Field>
            <Button variant="secondary" onClick={locate}>Find</Button>
          </div>
        )}
        <Field label="Notes" hint="Parking, entrance, rules"><Textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div className="flex gap-2">
          <Button onClick={submit}>{venue ? "Save venue" : "Add venue"}</Button>
          {venue && <Button variant="secondary" onClick={onDone}>Cancel</Button>}
        </div>
      </div>
    </Card>
  );
}
