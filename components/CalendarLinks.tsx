"use client";
import { useEffect, useState } from "react";

/** Links that subscribe Google or Apple Calendar to a team's games. */
export default function CalendarLinks({ teamId, teamName }: { teamId: string; teamName: string }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  if (!origin) return null;

  const feed = `${origin}/api/calendar/${teamId}`;
  const webcal = feed.replace(/^https?:/, "webcal:");
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-slate-600">Calendar sync for {teamName}:</span>
      <a href={google} target="_blank" rel="noreferrer" className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">Google Calendar</a>
      <a href={webcal} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">Apple Calendar</a>
      <a href={feed} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">Download .ics</a>
      <span className="w-full text-xs text-slate-500">Subscribed calendars update by themselves when games move.</span>
    </div>
  );
}
