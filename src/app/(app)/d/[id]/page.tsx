import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { GENRES, kindLabel } from "@/lib/domain";
import type { Drink } from "@/lib/types";
import { DRINK_COLUMNS, isUuid } from "@/lib/load";
import { DetailActions } from "@/components/detail-actions";
import { BackLink } from "@/components/back-link";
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
  const { data } = await supabase.from("drinks").select(DRINK_COLUMNS).eq("id", id).maybeSingle();
  const d = data as unknown as Drink | null;
  if (!d) notFound();

  const { data: pastData, count: others } = await supabase
    .from("drinks")
    .select("id,drank_at,rating,memo,place", { count: "exact" })
    .eq("genre", d.genre)
    .eq("name_key", d.name_key)
    .neq("id", d.id)
    .order("drank_at", { ascending: false })
    .limit(PAST);
  const past = (pastData ?? []) as unknown as PastDrink[];

  const rows: [string, React.ReactNode][] = [];
  if (d.sub_kind) rows.push(["細かい種類", d.sub_kind]);
  if (d.maker) rows.push(["作り手・お店", d.maker]);
  if (d.origin) rows.push(["産地", d.origin]);
  if (d.abv != null) rows.push(["度数", `${d.abv}%`]);
  if (d.place) rows.push(["飲んだ場所", d.place]);

  return (
    <PageTransition>
    <div className={`page g-${d.genre}`}>
      <div className="page-head">
        <BackLink id={d.id} />
      </div>

      <p className="detail-meta">
        {GENRES[d.genre].label}・{kindLabel(d.genre, d.kind)}
      </p>
      <h1 className="detail-name">{d.name}</h1>
      <p className="detail-meta">
        <DetailWhen iso={d.drank_at} />
        {others ? (
          <>
            ・<a href="#past">これまで{others + 1}回</a>
          </>
        ) : null}
      </p>
      {d.rating ? (
        <p className="stars-text" style={{ fontSize: 28, margin: "8px 0" }} aria-label={`${d.rating}つ星`}>
          {"★".repeat(d.rating)}
          <span style={{ color: "var(--line)" }}>{"★".repeat(5 - d.rating)}</span>
        </p>
      ) : null}
      {d.memo && <p style={{ whiteSpace: "pre-wrap", fontSize: 17 }}>{d.memo}</p>}

      {d.flavors.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {d.flavors.map((f) => (
            <span className="tag" key={f}>
              {f}
            </span>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <dl className="dl card section">
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}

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
    </div>
    </PageTransition>
  );
}
