import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import SetupWizard from "@/components/SetupWizard";
import type { League } from "@/lib/types";

export const metadata = { title: "New league" };
export const dynamic = "force-dynamic";

export default async function NewLeaguePage() {
  const supabase = supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/dashboard/new");
  const { data } = await supabase.from("leagues").select("*").eq("owner_id", auth.user.id).order("created_at", { ascending: false });
  return <SetupWizard userId={auth.user.id} pastLeagues={(data ?? []) as League[]} />;
}
