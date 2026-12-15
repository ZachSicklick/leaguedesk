"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellOff } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button } from "./ui";

/** Follow a team to get alerts for schedule changes and final scores. */
export default function FollowButton({ teamId, signedIn, initial }: { teamId: string; signedIn: boolean; initial: boolean }) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function toggle() {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setBusy(true);
    const supabase = supabaseBrowser();
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return router.push("/login");
    const { error } = following
      ? await supabase.from("follows").delete().eq("team_id", teamId).eq("user_id", u.user.id)
      : await supabase.from("follows").insert({ team_id: teamId, user_id: u.user.id });
    if (!error) setFollowing(!following);
    setBusy(false);
  }

  return (
    <Button variant={following ? "secondary" : "brand"} onClick={toggle} disabled={busy} className="no-print">
      {following ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
      {following ? "Following" : "Follow for alerts"}
    </Button>
  );
}
