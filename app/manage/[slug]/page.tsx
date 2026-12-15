import { Suspense } from "react";
import ManageConsole from "@/components/manage/ManageConsole";

export const metadata = { title: "Manage league" };

export default function ManagePage({ params }: { params: { slug: string } }) {
  return (
    <Suspense>
      <ManageConsole slug={params.slug} />
    </Suspense>
  );
}
