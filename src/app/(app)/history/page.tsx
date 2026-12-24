import { Suspense } from "react";
import { HistoryRoot } from "@/components/history-root";
import { PageTransition } from "@/components/page-transition";

export const metadata = { title: "履歴" };

export default function Page() {
  return (
    <PageTransition>
      <Suspense>
        <HistoryRoot />
      </Suspense>
    </PageTransition>
  );
}
