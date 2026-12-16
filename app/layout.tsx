import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  // Absolute base for share (OpenGraph/Twitter) image URLs. Set
  // NEXT_PUBLIC_SITE_URL when the production domain changes.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://leaguedesk-snowy.vercel.app"),
  title: { default: "LeagueDesk", template: "%s · LeagueDesk" },
  description: "Run your league and give every player stats: schedules, scores, standings, stats and AI tools in one place.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <SiteHeader />
        {children}
        <footer className="mt-16 border-t border-slate-200 py-6 text-center text-xs text-slate-500 no-print">
          LeagueDesk · class project · payments run in Stripe test mode
        </footer>
      </body>
    </html>
  );
}
