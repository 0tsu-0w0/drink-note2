"use client";

import { useSearchParams } from "next/navigation";

/**
 * 履歴の表示条件を URL に書く。サーバーへの問い合わせを挟まないので、押した瞬間に切り替わる。
 * （Next.js は replaceState を useSearchParams に反映する）
 */
export function replaceParams(params: URLSearchParams, patch: Record<string, string | null>) {
  const next = new URLSearchParams(params.toString());
  for (const [k, v] of Object.entries(patch)) {
    if (v == null) next.delete(k);
    else next.set(k, v);
  }
  window.history.replaceState(null, "", `/history${next.size ? `?${next}` : ""}`);
}

export function HistorySwitch() {
  const params = useSearchParams();
  const calendar = params.get("view") === "calendar";
  const set = (on: boolean) =>
    replaceParams(new URLSearchParams(params), on ? { view: "calendar" } : { view: null, month: null, day: null });

  return (
    <div className="seg" role="group" aria-label="履歴の見せ方">
      <button type="button" aria-pressed={!calendar} onClick={() => set(false)}>
        リスト
      </button>
      <button type="button" aria-pressed={calendar} onClick={() => set(true)}>
        カレンダー
      </button>
    </div>
  );
}
