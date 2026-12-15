"use client";
import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "./ui";

/** Shares the current page (phone share sheet) or copies its link. */
export default function ShareButton({ title, text }: { title: string; text?: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // The user closed the share sheet; fall back to copying.
      }
    }
    await navigator.clipboard.writeText(text ? `${text}\n${url}` : url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Button variant="secondary" onClick={share} className="no-print">
      <Share2 className="h-4 w-4" /> {copied ? "Link copied" : "Share"}
    </Button>
  );
}
