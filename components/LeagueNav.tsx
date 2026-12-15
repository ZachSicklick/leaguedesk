"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  ["", "Home"],
  ["/schedule", "Schedule"],
  ["/standings", "Standings"],
  ["/teams", "Teams"],
  ["/leaders", "Leaders"],
  ["/bracket", "Playoffs"],
  ["/venues", "Venues"],
  ["/polls", "Polls"],
  ["/rules", "Rules"],
] as const;

export default function LeagueNav({ slug }: { slug: string }) {
  const path = usePathname();
  const base = `/l/${slug}`;
  return (
    <nav className="no-print overflow-x-auto bg-black/15">
      <div className="mx-auto flex max-w-6xl gap-1 px-4">
        {tabs.map(([href, label]) => {
          const full = base + href;
          const active = href === "" ? path === base : path.startsWith(full);
          return (
            <Link
              key={href}
              href={full}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${active ? "border-current" : "border-transparent opacity-80 hover:opacity-100"}`}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
