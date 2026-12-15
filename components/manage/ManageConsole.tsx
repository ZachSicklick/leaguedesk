"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, Lock } from "lucide-react";
import { useLeagueAdmin } from "./useLeagueAdmin";
import { Badge, Notice } from "../ui";
import CheckoutReturn from "../CheckoutReturn";
import OverviewTab from "./OverviewTab";
import SettingsTab from "./SettingsTab";
import TeamsTab from "./TeamsTab";
import VenuesTab from "./VenuesTab";
import ScheduleTab from "./ScheduleTab";
import ScoresTab from "./ScoresTab";
import PlayoffsTab from "./PlayoffsTab";
import AnnouncementsTab from "./AnnouncementsTab";
import PollsTab from "./PollsTab";
import MessagesTab from "./MessagesTab";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "teams", label: "Teams & rosters" },
  { id: "venues", label: "Venues" },
  { id: "schedule", label: "Schedule" },
  { id: "scores", label: "Scores & stats" },
  { id: "playoffs", label: "Playoffs" },
  { id: "announcements", label: "Announcements" },
  { id: "polls", label: "Polls", advanced: true },
  { id: "messages", label: "Messages", advanced: true },
  { id: "settings", label: "Settings" },
] as const;

export default function ManageConsole({ slug }: { slug: string }) {
  const { data, error, loading, reload } = useLeagueAdmin(slug);
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const tab = params.get("tab") ?? "overview";

  if (loading) return <main className="mx-auto max-w-6xl px-4 py-10 text-slate-500">Loading…</main>;
  if (error || !data) return <main className="mx-auto max-w-6xl px-4 py-10"><Notice tone="error">{error}</Notice></main>;

  const props = { data, reload };
  const advanced = data.league.tier === "advanced";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="h-10 w-10 rounded-lg" style={{ background: data.league.primary_color }} />
        <div className="mr-auto">
          <h1 className="text-xl font-bold">{data.league.name}</h1>
          <p className="text-sm text-slate-500">
            {data.league.season_name} · {data.league.sport} · <Badge tone={advanced ? "purple" : "slate"}>{advanced ? "Advanced" : "Basic"}</Badge>
          </p>
        </div>
        <Link href={`/l/${slug}`} className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline">
          View public site <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mb-4"><CheckoutReturn /></div>
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => router.replace(`${path}?tab=${t.id}`)}
            className={`flex items-center gap-1 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${tab === t.id ? "border-ink text-ink" : "border-transparent text-slate-500 hover:text-ink"}`}
          >
            {t.label} {"advanced" in t && !advanced && <Lock className="h-3 w-3" />}
          </button>
        ))}
      </div>
      {tab === "overview" && <OverviewTab {...props} />}
      {tab === "teams" && <TeamsTab {...props} />}
      {tab === "venues" && <VenuesTab {...props} />}
      {tab === "schedule" && <ScheduleTab {...props} />}
      {tab === "scores" && <ScoresTab {...props} />}
      {tab === "playoffs" && <PlayoffsTab {...props} />}
      {tab === "announcements" && <AnnouncementsTab {...props} />}
      {tab === "polls" && <PollsTab {...props} />}
      {tab === "messages" && <MessagesTab {...props} />}
      {tab === "settings" && <SettingsTab {...props} />}
    </main>
  );
}
