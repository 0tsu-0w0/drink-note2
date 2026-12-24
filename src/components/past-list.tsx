"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fmtDay, stars } from "@/lib/stats";
import { rememberFrom } from "@/lib/return-to";
import type { Drink } from "@/lib/types";

export type PastDrink = Pick<Drink, "id" | "drank_at" | "rating" | "memo" | "place">;

/** 同じ銘柄のほかの記録。前の★とひとことを見比べる */
export function PastList({ items }: { items: PastDrink[] }) {
  /* 日付は端末のタイムゾーンで出す */
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);

  return (
    <ul className="past-list">
      {items.map((d) => (
        <li key={d.id}>
          <Link href={`/d/${d.id}`} transitionTypes={["nav-forward"]} onClick={() => rememberFrom(d.id)}>
            <span className="head">
              <span className="num">{now ? fmtDay(d.drank_at, now) : "\u00a0"}</span>
              {d.rating ? (
                <span className="stars-text" role="img" aria-label={`${d.rating}つ星`}>
                  {stars(d.rating)}
                </span>
              ) : (
                <span className="muted">★なし</span>
              )}
            </span>
            {d.memo && <span className="memo">{d.memo}</span>}
            {d.place && <span className="muted">{d.place}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
