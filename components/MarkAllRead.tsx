"use client";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function MarkAllRead() {
  const router = useRouter();
  return (
    <button
      className="text-sm text-blue-700 hover:underline"
      onClick={async () => {
        await supabaseBrowser().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
        router.refresh();
      }}
    >
      Mark all read
    </button>
  );
}
