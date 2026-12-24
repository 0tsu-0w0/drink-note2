import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import type { Drink } from "@/lib/types";
import { DRINK_COLUMNS, isUuid } from "@/lib/load";
import { DetailActions } from "@/components/detail-actions";
import { BackLink } from "@/components/back-link";
import { DrinkFacts } from "@/components/drink-facts";
import { SharePanel } from "@/components/share-panel";
import { DetailWhen } from "@/components/detail-when";
import { PastList, type PastDrink } from "@/components/past-list";
import { PageTransition } from "@/components/page-transition";

/** 詳細に並べる、同じ銘柄のほかの記録の数 */
const PAST = 10;

export const metadata = { title: "記録" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await getUser();
  if (!user) redirect("/");
  const { data } = await supabase.from("drinks").select(`${DRINK_COLUMNS},share_id,hide_place`).eq("id", id).maybeSingle();
  if (!data) notFound();
  const { share_id, hide_place, ...rest } = data as unknown as Drink;
  const d = rest as Drink;

  const { data: pastData, count: others } = await supabase
    .from("drinks")
    .select("id,drank_at,rating,memo,place", { count: "exact" })
    .eq("genre", d.genre)
    .eq("name_key", d.name_key)
    .neq("id", d.id)
    .order("drank_at", { ascending: false })
    .limit(PAST);
  const past = (pastData ?? []) as unknown as PastDrink[];

  return (
    <PageTransition>
    <div className={`page g-${d.genre}`}>
      <div className="page-head">
        <BackLink id={d.id} />
      </div>

      <DrinkFacts
        d={d}
        when={
          <>
            <DetailWhen iso={d.drank_at} />
            {others ? (
              <>
                ・<a href="#past">これまで{others + 1}回</a>
              </>
            ) : null}
          </>
        }
      />

      <div className="section">
        <DetailActions drink={d} />
      </div>

      {past.length > 0 && (
        <section className="section" id="past" aria-labelledby="h-past">
          <h2 className="section-title" id="h-past">
            ほかの日の記録
          </h2>
          <PastList items={past} />
          {(others ?? 0) > PAST && (
            <p style={{ textAlign: "center", margin: "8px 0 0" }}>
              <Link href={`/history?q=${encodeURIComponent(d.name)}&genre=${d.genre}`} className="linkbtn" style={{ textDecoration: "none", display: "inline-block" }}>
                すべて見る
              </Link>
            </p>
          )}
        </section>
      )}

      <SharePanel id={d.id} name={d.name} hasPlace={!!d.place} initial={{ share_id, hide_place }} />
    </div>
    </PageTransition>
  );
}
