import { BarChart3, CalendarDays, Camera, Check, Globe, ShieldCheck, Sparkles } from "lucide-react";
import { LinkButton } from "@/components/ui";

const features = [
  { icon: Globe, title: "A real league website on day one", text: "Branded pages with schedule, scores, standings, brackets and stats that look professional to players, parents and sponsors." },
  { icon: Camera, title: "Stop retyping score sheets", text: "Photograph the sheet and AI fills in the box score for you to review. Cells it can't read stay blank: it never guesses." },
  { icon: BarChart3, title: "Stats players care about", text: "Every player gets a profile with season stats and a game log. League leaders update after every game." },
  { icon: CalendarDays, title: "Fewer messages", text: "Calendar sync, alerts for schedule changes and final scores, RSVPs and polls, so families check the site instead of texting you." },
  { icon: Sparkles, title: "Scouting for coaches", text: "Pro teams get advanced stats, trends, head-to-head history and an AI scouting report where every claim links to its stats." },
  { icon: ShieldCheck, title: "Built for youth leagues", text: "Minors show first name, last initial and number by default. Guardians control the rest. No accounts for players under 13." },
];

const tiers = [
  { name: "Basic", price: "$79", unit: "per league, per season", who: "The league website", items: ["Branded league site", "Schedule, scores and box scores", "Standings with tiebreakers", "Playoff bracket", "Player profiles and league leaders", "Stat error checker on every box score", "Calendar sync and alerts", "Rulebook, venues, announcements"] },
  { name: "Advanced", price: "$149", unit: "per league, per season", who: "Commissioner tools", items: ["Everything in Basic", "Schedule builder with conflict warnings", "AI score-sheet reader", "Spreadsheet import", "Weather, polls and league messaging", "Automatic playoff seeding"], highlight: true },
  { name: "Pro", price: "$39", unit: "per team, per season", who: "Coach and captain tools", items: ["Advanced stats (eFG%, AST/TO, AVG/OBP/SLG)", "AI scouting report", "Head-to-head history", "Player trends", "Game-day attendance"] },
];

export default function Home() {
  return (
    <main>
      <section className="bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-blue-300">Basketball · Baseball · Softball</p>
          <h1 className="max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl">
            Run your league. Give every player stats.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-300">
            LeagueDesk replaces the spreadsheet, the group chat, the free website builder and the paper score sheets
            with one place for organizers, coaches, players and families.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/dashboard/new" variant="secondary" className="px-5 py-3 text-base">Start your league — first season free</LinkButton>
            <LinkButton href="/leagues" variant="ghost" className="px-5 py-3 text-base text-white hover:bg-white/10">Find a league</LinkButton>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold">Why even a single league signs up</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-5">
              <Icon className="h-6 w-6 text-blue-700" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-8" id="pricing">
        <h2 className="text-2xl font-bold">Pricing</h2>
        <p className="mt-1 text-slate-600">
          The league or team pays, never the player or family. Public pages are always free.
          Every new league gets its first season free. A typical 96-player league pays about $0.82 per player for Basic.
        </p>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {tiers.map((t) => (
            <div key={t.name} className={`rounded-xl border bg-white p-6 ${t.highlight ? "border-blue-600 ring-2 ring-blue-600" : "border-slate-200"}`}>
              <h3 className="text-lg font-bold">{t.name}</h3>
              <p className="text-sm text-slate-500">{t.who}</p>
              <p className="mt-4"><span className="text-3xl font-extrabold">{t.price}</span> <span className="text-sm text-slate-500">{t.unit}</span></p>
              <ul className="mt-4 space-y-2 text-sm">
                {t.items.map((i) => (
                  <li key={i} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-green-600" />{i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
