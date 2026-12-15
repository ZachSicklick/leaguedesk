import { loadLeague } from "@/lib/league-data";
import { Card, Empty } from "@/components/ui";
import Markdown from "@/components/Markdown";

export const metadata = { title: "Rulebook" };

export default async function RulesPage({ params }: { params: { slug: string } }) {
  const { league } = await loadLeague(params.slug);
  return (
    <Card title="League rulebook">
      {league.rules_md.trim() ? <Markdown text={league.rules_md} /> : <Empty>The commissioner hasn&apos;t posted the rules yet.</Empty>}
    </Card>
  );
}
