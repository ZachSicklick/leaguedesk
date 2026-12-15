"use client";
import { useState } from "react";
import { Upload } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Uploads a logo to the public "logos" bucket in Supabase Storage, under the
 * league's folder, and returns its public URL.
 */
export default function LogoUpload({ leagueId, name, onUploaded }: { leagueId: string; name: string; onUploaded: (url: string) => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (file.size > 2 * 1024 * 1024) return setError("Logos must be 2 MB or smaller.");
    setBusy(true);
    const ext = (file.name.split(".").pop() ?? "png").toLowerCase();
    const path = `${leagueId}/${name}-${Date.now()}.${ext}`;
    const supabase = supabaseBrowser();
    const { error } = await supabase.storage.from("logos").upload(path, file, { contentType: file.type, upsert: true });
    if (error) {
      setError(error.message);
    } else {
      const { data } = supabase.storage.from("logos").getPublicUrl(path);
      await onUploaded(data.publicUrl);
    }
    setBusy(false);
  }

  return (
    <span className="inline-flex flex-col">
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs hover:bg-slate-50">
        <Upload className="h-3.5 w-3.5" /> {busy ? "Uploading…" : "Upload logo"}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" disabled={busy}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {error && <span className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
