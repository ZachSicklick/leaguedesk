import Link from "next/link";
import { Card } from "./ui";

// "View as coach / parent / fan" preview for demo leagues (?view=coach).
//
// This is deliberately read-only and public-data-only: it renders panels
// from the same public league data every visitor sees, with a banner
// explaining what each role would additionally get with a real account.
// It never signs anyone in, never touches auth/RLS, and grants no access
// to private data (RSVPs, emails, guardian controls stay account-only).

export type DemoView = "coach" | "parent" | "fan";

export function parseDemoView(v: string | string[] | undefined): DemoView | null {
  return v === "coach" || v === "parent" || v === "fan" ? v : null;
}

export function isDemoLeague(slug: string): boolean {
  return slug.startsWith("demo-");
}

const ROLE_COPY: Record<DemoView, { blurb: string; accountOnly: string }> = {
  coach: {
    blurb: "Game days, venue and court, standings and the playoff picture — the public side of a coach's week.",
    accountOnly:
      "With a real coach account you'd also get roster RSVPs and attendance, player trends and scouting (Pro), and messages to your team. None of that is simulated here.",
  },
  parent: {
    blurb: "When and where the next game is, announcements, and how the team is doing.",
    accountOnly:
      "With a real guardian account you'd also RSVP for your player, follow the team for schedule-change alerts, and control how your child's name appears publicly. None of that is simulated here.",
  },
  fan: {
    blurb: "Scores, standings and league leaders — everything a fan needs, no account required.",
    accountOnly: "Fans can follow a team with an account to get final-score alerts.",
  },
};

export default function DemoViewSwitch({
  slug,
  view,
  isYouth,
  children,
}: {
  slug: string;
  view: DemoView | null;
  isYouth: boolean;
  /** Role-specific public panels, rendered when a view is selected. */
  children?: React.ReactNode;
}) {
  const roles: { key: DemoView; label: string }[] = [
    { key: "coach", label: "Coach" },
    { key: "parent", label: isYouth ? "Parent" : "Player" },
    { key: "fan", label: "Fan" },
  ];
  const activeLabel = roles.find((r) => r.key === view)?.label;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm">
        <span className="font-semibold">Demo preview — view as:</span>
        {roles.map((r) => (
          <Link
            key={r.key}
            href={`/l/${slug}?view=${r.key}`}
            aria-current={view === r.key ? "page" : undefined}
            className={`rounded-full border px-3 py-1 ${view === r.key ? "border-ink bg-ink text-white" : "border-slate-300 bg-white hover:border-slate-400"}`}
          >
            {r.label}
          </Link>
        ))}
        {view && (
          <Link href={`/l/${slug}`} className="text-blue-700 hover:underline">
            Exit preview
          </Link>
        )}
        <span className="w-full text-xs text-slate-500">
          Read-only preview using public data only — no account, no private information, nothing to submit.
        </span>
      </div>

      {view && (
        <Card title={`Viewing as ${activeLabel?.toLowerCase()} (preview)`}>
          <div className="space-y-4">
            <p className="text-sm text-slate-700">{ROLE_COPY[view].blurb}</p>
            {children}
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{ROLE_COPY[view].accountOnly}</p>
          </div>
        </Card>
      )}
    </div>
  );
}
