import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DrinkFacts } from "@/components/drink-facts";
import { kindLabel } from "@/lib/domain";
import { loadShared } from "@/lib/shared";
import { stars } from "@/lib/stats";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await loadShared((await params).id);
  /* リンクを知っている人だけのページなので、検索には載せない */
  const robots = { index: false, follow: false };
  if (!d) return { title: "見つかりません", robots };
  const title = d.rating ? `${d.name} ${stars(d.rating)}` : d.name;
  const description = d.memo ?? `${kindLabel(d.genre, d.kind)}の記録`;
  return {
    title: d.name,
    description,
    robots,
    openGraph: { title, description, siteName: "Mug & Glass", locale: "ja_JP", type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** 共有ページ（S-09）。ログインしていない人にも見える。だれの記録かは出さない */
export default async function Page({ params }: Props) {
  const d = await loadShared((await params).id);
  if (!d) notFound();
  const [y, m, day] = d.drank_on.split("-").map(Number);
  return (
    <main className={`page shared g-${d.genre}`}>
      <DrinkFacts d={d} when={`${y}年${m}月${day}日`} />
      <p className="fineprint section">
        <Link href="/">Mug &amp; Glass で記録する</Link>
      </p>
    </main>
  );
}
