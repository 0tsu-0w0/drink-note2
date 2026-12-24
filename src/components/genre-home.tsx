"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GENRES, kindsOf, type Genre } from "@/lib/domain";
import { fmtDay, ranking, stars, weekSummary } from "@/lib/stats";
import { forgetSent, useDrinksWithPending } from "@/lib/outbox";
import { saveSnapshot } from "@/lib/snapshot";
import { applyReturnScroll, rememberFrom } from "@/lib/return-to";
import type { Drink } from "@/lib/types";
import { DrinkRow } from "@/components/drink-row";
import { LocalRow } from "@/components/pending-row";
import { RecordSheet } from "@/components/record-sheet";
import { KindIcon } from "@/components/kind-icon";
import { GearIcon, PlusIcon } from "@/components/icons";
import { tabDirection } from "@/components/page-transition";

type Props = {
  uid: string;
  genre: Genre;
  drinks: Drink[];
  words: string[];
  editing: Drink | null;
  template: Drink | null;
};

export function GenreHome({ uid, genre, drinks: serverDrinks, words, editing, template }: Props) {
  const router = useRouter();
  const { drinks, pending } = useDrinksWithPending(uid, genre, serverDrinks);
  const [open, setOpen] = useState(!!(editing || template));
  /* 最初の一杯で選んだ種類 */
  const [startKind, setStartKind] = useState<string | null>(null);
  const [sheetSrc, setSheetSrc] = useState({ editing, template });
  /* 週の区切りは端末のタイムゾーンで計算するため、描画後に決める */
  const [now, setNow] = useState<Date | null>(null);
  /* 直前に保存した記録（一覧で一瞬だけ色づける） */
  const [freshId, setFreshId] = useState<string | null>(null);
  useLayoutEffect(() => setNow(new Date()), []);
  /* まとめが入って高さが決まってから、元の位置に戻す */
  useLayoutEffect(() => {
    if (now) applyReturnScroll(GENRES[genre].path);
  }, [now, genre]);

  /* 届いた分が一覧に載ったので、つなぎの表示をやめる */
  useLayoutEffect(() => forgetSent(), [serverDrinks]);
  /* 通信できないときのために控えておく */
  useEffect(() => saveSnapshot(genre, { uid, drinks: serverDrinks, words }), [genre, uid, serverDrinks, words]);

  const editPendingRow = useCallback((d: Drink) => {
    setSheetSrc({ editing: d, template: null });
    setOpen(true);
  }, []);

  useEffect(() => {
    if (editing || template) {
      setSheetSrc({ editing, template });
      setOpen(true);
    }
  }, [editing, template]);

  const close = useCallback(() => {
    setOpen(false);
    setStartKind(null);
    if (sheetSrc.editing || sheetSrc.template) {
      setSheetSrc({ editing: null, template: null });
      if (window.location.search) router.replace(GENRES[genre].path, { scroll: false });
    }
  }, [genre, router, sheetSrc]);

  const week = useMemo(() => (now ? weekSummary(drinks, now) : null), [drinks, now]);
  const top = useMemo(() => ranking(drinks), [drinks]);
  const recent = drinks.slice(0, 8);

  return (
    <div className={`page g-${genre}`}>
      <div className="page-head">
        <h1 className="page-title">{GENRES[genre].label}</h1>
        <Link href="/settings" className="iconlink" aria-label="設定" transitionTypes={["nav-forward"]}>
          <GearIcon />
        </Link>
      </div>

      {drinks.length === 0 && (
        <section className="start" aria-labelledby="h-start">
          <h2 id="h-start">最初の一杯は？</h2>
          <p>選んで名前を入れるだけで記録できます。</p>
          <div className="start-grid">
            {kindsOf(genre).map((k) => (
              <button
                key={k.key}
                type="button"
                onClick={() => {
                  setStartKind(k.key);
                  setOpen(true);
                }}
              >
                <KindIcon genre={genre} kind={k.key} />
                {/* 「サワー・チューハイ」は「・」でだけ折り返す */}
                <span className="kl">
                  {k.label.split("・").map((t, i) => (
                    <Fragment key={t}>
                      {i > 0 && (
                        <>
                          ・<wbr />
                        </>
                      )}
                      {t}
                    </Fragment>
                  ))}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {drinks.length > 0 && (
        <>
          <section aria-label="今週のまとめ">
            <div className="summary">
              <div className="cell">
                <div className="k">今週</div>
                <div className="v num">{week ? `${week.count}杯` : "–"}</div>
              </div>
              <div className="cell">
                <div className="k">よく飲んだ</div>
                <div className="v small">{week?.topKind ?? "–"}</div>
              </div>
              <div className="cell">
                <div className="k">いちばん</div>
                <div className="v small">
                  {week?.best ? (
                    <Link href={`/d/${week.best.id}`} style={{ textDecoration: "none" }} transitionTypes={["nav-forward"]} onClick={() => rememberFrom(week.best!.id)}>
                      {week.best.name}
                    </Link>
                  ) : (
                    "–"
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="section" aria-labelledby="h-recent">
            <h2 className="section-title" id="h-recent">
              最近の記録
            </h2>
            <ul className="drink-list">
              {recent.map((d) => {
                const p = pending.get(d.client_id);
                const shared = { d, showDay: now ? fmtDay(d.drank_at, now) : "", fresh: d.client_id === freshId };
                return p ? (
                  <LocalRow key={d.id} {...shared} waiting={p.waiting} onEdit={() => editPendingRow(d)} />
                ) : (
                  <DrinkRow key={d.id} {...shared} />
                );
              })}
            </ul>
            {drinks.length > recent.length && (
              <p style={{ textAlign: "center", margin: "8px 0 0" }}>
                <Link href={`/history?genre=${genre}`} className="linkbtn" style={{ textDecoration: "none", display: "inline-block" }} transitionTypes={tabDirection(GENRES[genre].path, "/history")}>
                  すべて見る
                </Link>
              </p>
            )}
          </section>
        </>
      )}

      {top.length > 0 && (
        <section className="section" aria-labelledby="h-top">
          <h2 className="section-title" id="h-top">
            よく飲むもの
          </h2>
          <ol className="drink-list">
            {top.map((c) => (
              <li key={c.latest.name_key}>
                <Link href={`/history?q=${encodeURIComponent(c.latest.name)}&genre=${genre}`} className={`drink-row g-${genre}`} transitionTypes={tabDirection(GENRES[genre].path, "/history")}>
                  <KindIcon genre={genre} kind={c.latest.kind} />
                  <span className="body">
                    <span className="name" style={{ display: "block" }}>
                      {c.latest.name}
                    </span>
                    <span className="meta" style={{ display: "block" }}>
                      {c.count}回{c.avg ? `・平均 ${c.avg.toFixed(1)}` : ""}
                    </span>
                  </span>
                  <span className="right">
                    <span className="stars-text">{c.avg ? stars(Math.round(c.avg)) : ""}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <button
        type="button"
        className={open ? "fab hide" : "fab"}
        aria-hidden={open}
        tabIndex={open ? -1 : 0}
        onClick={() => setOpen(true)}
      >
        <PlusIcon />
        記録する
      </button>

      {open && (
        <RecordSheet
          key={sheetSrc.editing?.id ?? sheetSrc.template?.id ?? "new"}
          uid={uid}
          genre={genre}
          drinks={drinks}
          words={words}
          editing={sheetSrc.editing}
          template={sheetSrc.template}
          startKind={startKind}
          onClose={close}
          onSaved={setFreshId}
          pending={!!sheetSrc.editing && pending.has(sheetSrc.editing.client_id)}
          onEditPending={editPendingRow}
        />
      )}
    </div>
  );
}
