import Link from "next/link";
import { Bell, Trophy } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import SignOutButton from "./SignOutButton";

export default async function SiteHeader() {
  let email: string | null = null;
  let unread = 0;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = supabaseServer();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      email = data.user.email ?? "";
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      unread = count ?? 0;
    }
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold text-ink">
          <Trophy className="h-5 w-5" /> LeagueDesk
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/leagues" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-100">Find a league</Link>
          {email !== null ? (
            <>
              <Link href="/dashboard" className="rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-100">Dashboard</Link>
              <Link href="/inbox" className="relative rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-100" aria-label="Inbox">
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
              <SignOutButton />
            </>
          ) : (
            <Link href="/login" className="rounded-md bg-ink px-3 py-1.5 font-medium text-white hover:bg-slate-700">Sign in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
