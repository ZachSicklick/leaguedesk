import GoogleSignIn from "@/components/GoogleSignIn";
import { Card, Notice } from "@/components/ui";

export const metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Card>
        <div className="space-y-4 text-center">
          <h1 className="text-2xl font-bold">Sign in to LeagueDesk</h1>
          <p className="text-sm text-slate-600">
            Commissioners run their league. Coaches, players and families follow teams, RSVP and get alerts.
            Public scores and standings need no sign-in.
          </p>
          {searchParams.error && <Notice tone="error">Sign-in didn&apos;t finish. Please try again.</Notice>}
          <GoogleSignIn next={searchParams.next ?? "/dashboard"} />
          <p className="text-xs text-slate-500">
            Players under 13 don&apos;t get their own account. A parent or guardian signs in and links to them.
          </p>
        </div>
      </Card>
    </main>
  );
}
