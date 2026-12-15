"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Button, Field, Input, Notice, Select } from "./ui";

/** Coaches, players and guardians enter the code the commissioner gave them. */
export default function LinkCodeForm() {
  const [role, setRole] = useState<"coach" | "player" | "guardian">("guardian");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const router = useRouter();

  async function submit() {
    if (!code.trim()) return;
    const supabase = supabaseBrowser();
    const { error } =
      role === "coach"
        ? await supabase.rpc("claim_coach", { p_code: code })
        : await supabase.rpc("claim_player", { p_code: code, p_as_guardian: role === "guardian" });
    if (error) return setMsg({ tone: "error", text: error.message });
    setMsg({ tone: "success", text: role === "coach" ? "You're now this team's coach." : "Linked. You'll see the player below." });
    setCode("");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Got a code from your league? Enter it here.</p>
      <Field label="I am">
        <Select value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
          <option value="guardian">A parent or guardian of a player</option>
          <option value="player">A player (13 or older)</option>
          <option value="coach">A coach or captain</option>
        </Select>
      </Field>
      <Field label="Code"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="8 letters and numbers" /></Field>
      <Button onClick={submit}>Link</Button>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
    </div>
  );
}
