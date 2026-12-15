import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { Badge, Card, Empty } from "@/components/ui";
import MarkAllRead from "@/components/MarkAllRead";
import type { Message, Notification } from "@/lib/types";

export const metadata = { title: "Inbox" };
export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const supabase = supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/inbox");

  const [notes, msgs] = await Promise.all([
    supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
    // RLS returns only messages sent to this user's teams.
    supabase.from("messages").select("*, leagues(name)").order("created_at", { ascending: false }).limit(30),
  ]);
  const notifications = (notes.data ?? []) as Notification[];
  const messages = (msgs.data ?? []) as (Message & { leagues: { name: string } | null })[];
  const unread = notifications.filter((n) => !n.read_at).length;

  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-2">
      <Card title={`Alerts${unread ? ` (${unread} new)` : ""}`} action={unread > 0 ? <MarkAllRead /> : null}>
        {notifications.length === 0 ? <Empty>No alerts yet. Follow a team to get schedule changes and final scores.</Empty> : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <li key={n.id} className={`py-2.5 ${n.read_at ? "" : "font-medium"}`}>
                {n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}
                {!n.read_at && <span className="ml-2"><Badge tone="blue">new</Badge></span>}
                <p className="text-sm font-normal text-slate-600">{n.body}</p>
                <p className="text-xs font-normal text-slate-400">{new Date(n.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="League messages">
        {messages.length === 0 ? <Empty>No messages.</Empty> : (
          <ul className="space-y-4">
            {messages.map((m) => (
              <li key={m.id}>
                <p className="font-medium">{m.subject}</p>
                <p className="text-xs text-slate-500">{m.leagues?.name} · {m.audience === "coaches" ? "to coaches" : m.audience === "team" ? "to your team" : "to every team"} · {new Date(m.created_at).toLocaleDateString()}</p>
                <p className="mt-1 whitespace-pre-line text-sm">{m.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </main>
  );
}
