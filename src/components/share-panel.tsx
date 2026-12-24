"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";

type Share = { share_id: string | null; hide_place: boolean };

/** 1件の共有。リンクを知っている人だけが見られる形で公開し、いつでもやめられる（F-70〜F-73） */
export function SharePanel({ id, name, hasPlace, initial }: { id: string; name: string; hasPlace: boolean; initial: Share }) {
  const toast = useToast();
  const [share, setShare] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function update(patch: { visibility?: "private" | "unlisted"; hide_place?: boolean }) {
    setBusy(true);
    const { data, error } = await createClient().from("drinks").update(patch).eq("id", id).select("share_id,hide_place").maybeSingle();
    setBusy(false);
    if (error || !data) {
      toast.show({ title: "変更できませんでした", sub: "通信状態を確認してください" });
      return false;
    }
    setShare(data as Share);
    return true;
  }

  async function send() {
    const url = `${window.location.origin}/s/${share.share_id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url });
        return;
      } catch (e) {
        /* 自分で閉じただけなら何もしない */
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.show({ title: "リンクをコピーしました" });
    } catch {
      toast.show({ title: "コピーできませんでした", sub: "「見え方を確認」で開いて、URLをコピーしてください" });
    }
  }

  if (!share.share_id) {
    return (
      <section className="section" aria-labelledby="h-share">
        <h2 className="section-title" id="h-share">
          共有
        </h2>
        <p className="muted" style={{ margin: "0 0 12px" }}>
          リンクを知っている人だけが見られます。ひとことも見えます。あなたの名前は出ません。
        </p>
        {/* 場所は、本人が見せると決めるまで隠しておく */}
        <button type="button" className="btn" disabled={busy} onClick={() => void update({ visibility: "unlisted", hide_place: true })}>
          共有リンクを作る
        </button>
      </section>
    );
  }

  return (
    <section className="section card" aria-labelledby="h-share">
      <h2 className="section-title" id="h-share">
        リンクで公開中
      </h2>
      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={() => void send()}>
          リンクを送る
        </button>
        <a className="btn" href={`/s/${share.share_id}`} target="_blank" rel="noreferrer">
          見え方を確認
        </a>
      </div>
      {hasPlace && (
        <label className="check">
          <input type="checkbox" checked={share.hide_place} disabled={busy} onChange={(e) => void update({ hide_place: e.target.checked })} />
          飲んだ場所を隠す
        </label>
      )}
      <button
        type="button"
        className="linkbtn danger"
        disabled={busy}
        onClick={async () => {
          if (await update({ visibility: "private" })) toast.show({ title: "公開をやめました", sub: "送ったリンクは開けなくなりました" });
        }}
      >
        公開をやめる
      </button>
    </section>
  );
}
