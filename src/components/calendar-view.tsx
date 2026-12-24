"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DRINK_COLUMNS } from "@/lib/columns";
import { GENRES, type Genre } from "@/lib/domain";
import { monthCache } from "@/lib/history-cache";
import { applyReturnScroll } from "@/lib/return-to";
import { fmtDay } from "@/lib/stats";
import type { Drink } from "@/lib/types";
import { DrinkRow } from "@/components/drink-row";
import { HistorySwitch, replaceParams } from "@/components/history-switch";
import { DRINKS_CHANGED } from "@/components/toast";

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];
const MAX_DOTS = 3;

type Day = Record<Genre, number>;

/** "2026-12" 形式。端末のタイムゾーンで区切る */
function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** 丸は最大3つ。両方飲んだ日は、数が多くても両方の色を必ず出す */
function dots({ cafe, alcohol }: Day): Genre[] {
  let a = Math.min(alcohol, MAX_DOTS);
  const c = Math.min(cafe, MAX_DOTS - Math.min(a, 1));
  a = Math.min(a, MAX_DOTS - c);
  return [...Array<Genre>(c).fill("cafe"), ...Array<Genre>(a).fill("alcohol")];
}

export function CalendarView() {
  const params = useSearchParams();
  const now = new Date();
  const thisMonth = monthKey(now);
  const monthParam = params.get("month") ?? "";
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(monthParam) && monthParam <= thisMonth ? monthParam : thisMonth;
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5)) - 1;
  const daysInMonth = new Date(year, mon + 1, 0).getDate();
  const lead = (new Date(year, mon, 1).getDay() + 6) % 7;

  /* どの月の結果かを一緒に持ち、月を変えた直後に前の月の印を出さない */
  const [loaded, setLoaded] = useState<{ month: string; rows: Drink[] } | null>(null);
  const [error, setError] = useState(false);
  const reqId = useRef(0);
  const rows = loaded?.month === month ? loaded.rows : (monthCache.get(month) ?? null);

  useLayoutEffect(() => applyReturnScroll("/history"), []);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setError(false);
    const { data, error } = await createClient()
      .from("drinks")
      .select(DRINK_COLUMNS)
      .gte("drank_at", new Date(year, mon, 1).toISOString())
      .lt("drank_at", new Date(year, mon + 1, 1).toISOString())
      .order("drank_at", { ascending: false })
      .limit(1000);
    if (id !== reqId.current) return;
    if (error) {
      setError(true);
      return;
    }
    const list = (data ?? []) as unknown as Drink[];
    monthCache.set(month, list);
    setLoaded({ month, rows: list });
  }, [month, year, mon]);

  useEffect(() => {
    void load();
    const onChange = () => void load();
    window.addEventListener(DRINKS_CHANGED, onChange);
    return () => window.removeEventListener(DRINKS_CHANGED, onChange);
  }, [load]);

  const { days, total } = useMemo(() => {
    const days = new Map<number, Day>();
    const total: Day = { cafe: 0, alcohol: 0 };
    for (const r of rows ?? []) {
      const n = new Date(r.drank_at).getDate();
      const day = days.get(n) ?? { cafe: 0, alcohol: 0 };
      day[r.genre] += 1;
      total[r.genre] += 1;
      days.set(n, day);
    }
    return { days, total };
  }, [rows]);

  /* 日を選んでいなければ、その月で最後に記録した日を開いておく */
  const dayParam = Number(params.get("day"));
  const latest = rows?.[0] ? new Date(rows[0].drank_at).getDate() : null;
  const day =
    Number.isInteger(dayParam) && dayParam >= 1 && dayParam <= daysInMonth
      ? dayParam
      : (latest ?? (month === thisMonth ? now.getDate() : null));
  const items = (rows ?? []).filter((r) => new Date(r.drank_at).getDate() === day);

  const go = (patch: Record<string, string | null>) => replaceParams(new URLSearchParams(params), patch);
  const move = (diff: number) => go({ month: monthKey(new Date(year, mon + diff, 1)), day: null });

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">履歴</h1>
        <HistorySwitch />
      </div>

      <div className="cal-head">
        <button type="button" aria-label="前の月" onClick={() => move(-1)}>
          ‹
        </button>
        <h2 className="num" aria-live="polite">
          {year}年{mon + 1}月
        </h2>
        <button type="button" aria-label="次の月" disabled={month >= thisMonth} onClick={() => move(1)}>
          ›
        </button>
      </div>

      <p className="cal-total">
        {(Object.keys(GENRES) as Genre[]).map((g) => (
          <span key={g} className={`g-${g}`}>
            <i className="cal-dot" aria-hidden="true" />
            {GENRES[g].label} <span className="num">{rows ? `${total[g]}杯` : "–"}</span>
          </span>
        ))}
      </p>

      <div className="cal-grid" role="group" aria-label={`${mon + 1}月の日付`}>
        {WEEKDAYS.map((w) => (
          <span key={w} className="wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const n = i + 1;
          const d = days.get(n);
          const future = month === thisMonth && n > now.getDate();
          const isToday = month === thisMonth && n === now.getDate();
          const count = d
            ? (Object.keys(GENRES) as Genre[]).filter((g) => d[g]).map((g) => `、${GENRES[g].label}${d[g]}杯`).join("")
            : "";
          return (
            <button
              key={n}
              type="button"
              className="day"
              style={n === 1 ? { gridColumnStart: lead + 1 } : undefined}
              aria-label={`${mon + 1}月${n}日（${WEEKDAYS[(lead + i) % 7]}）${count}`}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={n === day}
              disabled={future && !d}
              onClick={() => go({ month, day: String(n) })}
            >
              <span className="n num">{n}</span>
              <span className="dots">
                {d && dots(d).map((g, k) => <i key={k} className={`cal-dot g-${g}`} />)}
                {d && d.cafe + d.alcohol > MAX_DOTS && <span className="plus">+</span>}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="errbox" style={{ marginTop: 16 }}>
          読み込めませんでした。通信状態を確認してください。
          <button type="button" className="linkbtn" onClick={() => void load()}>
            再試行
          </button>
        </p>
      )}

      {!rows && !error && <p className="empty">読み込み中…</p>}
      {rows && day == null && <p className="empty">この月の記録はありません</p>}
      {rows && day != null && (
        <section className="section" aria-labelledby="cal-day">
          <h2 className="section-title" id="cal-day">
            {fmtDay(new Date(year, mon, day).toISOString(), now)}
            {items.length > 0 && `・${items.length}杯`}
          </h2>
          {items.length > 0 ? (
            <ul className="drink-list">
              {items.map((d) => (
                <DrinkRow key={d.id} d={d} />
              ))}
            </ul>
          ) : (
            <p className="empty">この日の記録はありません</p>
          )}
        </section>
      )}
    </div>
  );
}
