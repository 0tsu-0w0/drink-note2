"use client";

import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { applyReturnScroll, handOverScroll, readFrom } from "@/lib/return-to";

const LABELS: [string, string][] = [
  ["/cafe", "カフェ"],
  ["/alcohol", "お酒"],
  ["/history", "履歴"],
];

/** 開いた元の画面へ戻るリンク。分からないとき（URLを直接開いたなど）は履歴へ */
export function BackLink({ id }: { id: string }) {
  const pathname = usePathname();
  const [from, setFrom] = useState<ReturnType<typeof readFrom>>(null);

  useLayoutEffect(() => {
    setFrom(readFrom(id));
    applyReturnScroll(pathname);
  }, [id, pathname]);

  const label = from ? (LABELS.find(([p]) => from.url.startsWith(p))?.[1] ?? "戻る") : "履歴";
  return (
    <Link
      href={from?.url ?? "/history"}
      scroll={!from}
      className="linkbtn"
      style={{ textDecoration: "none" }}
      transitionTypes={["nav-back"]}
      onClick={() => from && handOverScroll(from)}
    >
      ‹ {label}
    </Link>
  );
}
