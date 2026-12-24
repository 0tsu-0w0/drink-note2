"use client";

import { kindLabel } from "@/lib/domain";
import { fmtTime, stars } from "@/lib/stats";
import type { Drink } from "@/lib/types";
import { KindIcon } from "@/components/kind-icon";

/**
 * 端末にある記録の1行。詳細の画面は通信が要るので開かない。
 * 送信待ちの記録（onEdit あり）は、押すと直せる。
 */
export function LocalRow({ d, showDay, fresh, waiting, onEdit }: { d: Drink; showDay?: string; fresh?: boolean; waiting?: boolean; onEdit?: () => void }) {
  const meta = [kindLabel(d.genre, d.kind), d.sub_kind, d.maker, d.place].filter(Boolean).join("・");
  const body = (
    <>
      <KindIcon genre={d.genre} kind={d.kind} />
      <span className="body">
        <span className="name" style={{ display: "block" }}>
          {d.name}
        </span>
        <span className="meta" style={{ display: "block" }}>
          {meta}
          {d.memo ? `　${d.memo}` : ""}
        </span>
      </span>
      <span className="right">
        {d.rating ? (
          <span className="stars-text" role="img" aria-label={`${d.rating}つ星`} style={{ display: "block" }}>
            {stars(d.rating)}
          </span>
        ) : null}
        {waiting ? <span className="waiting">送信待ち</span> : <span className="num">{showDay ?? fmtTime(d.drank_at)}</span>}
      </span>
    </>
  );
  const cls = `drink-row g-${d.genre}${fresh ? " fresh" : ""}`;
  return (
    <li>
      {onEdit ? (
        <button type="button" className={cls} onClick={onEdit}>
          {body}
        </button>
      ) : (
        <div className={`${cls} still`}>{body}</div>
      )}
    </li>
  );
}
