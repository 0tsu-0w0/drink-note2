"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { GENRES, isGenre, type Genre } from "@/lib/domain";
import { flush, useDrinksWithPending } from "@/lib/outbox";
import { lastGenre, readSnapshot, type Snapshot } from "@/lib/snapshot";
import { fmtDay } from "@/lib/stats";
import type { Drink } from "@/lib/types";
import { GlassIcon, MugIcon, PlusIcon } from "@/components/icons";
import { LocalRow } from "@/components/pending-row";
import { RecordSheet } from "@/components/record-sheet";
import { useToast } from "@/components/toast";

const CHECK_MS = 15_000;

export function OfflineView() {
  const { show } = useToast();
  /* 端末の中身は描画後にしか読めない */
  const [state, setState] = useState<{ genre: Genre; snap: Snapshot | null } | null>(null);
  const [back, setBack] = useState(false);

  const pick = useCallback((genre: Genre) => {
    const other = readSnapshot(genre === "cafe" ? "alcohol" : "cafe");
    /* 片方のタブしか開いたことがなくても、もう片方に記録できるようにする */
    setState({ genre, snap: readSnapshot(genre) ?? (other ? { uid: other.uid, drinks: [], words: [] } : null) });
  }, []);

  useLayoutEffect(() => {
    const g = new URLSearchParams(window.location.search).get("g");
    pick(isGenre(g) ? g : lastGenre());
  }, [pick]);

  /* つながったら知らせて、待っている記録を送る。書いている途中かもしれないので、画面は勝手に移さない */
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        await fetch("/icon.svg", { method: "HEAD", cache: "no-store" });
        setBack(true);
        const { added } = await flush();
        if (added) show({ title: `送信待ちの記録を保存しました（${added}件）` });
      } catch {
        setBack(false);
      } finally {
        busy = false;
      }
    };
    void check();
    const timer = setInterval(check, CHECK_MS);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [show]);

  if (!state) return null;
  const { genre, snap } = state;
  /* 画面ごと読み直して、ふつうの画面に戻る */
  const reopen = () => window.location.assign(snap ? GENRES[genre].path : "/");

  if (!snap) {
    return (
      <div className="page">
        <h1 className="page-title">通信できません</h1>
        <p>電波のよいところで、もう一度開いてください。</p>
        <button type="button" className="btn btn-primary" onClick={reopen}>
          もう一度開く
        </button>
      </div>
    );
  }

  return (
    <>
      <LocalHome key={genre} genre={genre} snap={snap} back={back} reopen={reopen} />
      <nav className="tabbar" aria-label="メイン">
        <ul>
          {(["cafe", "alcohol"] as const).map((g) => (
            <li key={g}>
              <button type="button" className={`t-${g}`} aria-current={g === genre ? "page" : undefined} onClick={() => pick(g)}>
                {g === "cafe" ? <MugIcon /> : <GlassIcon />}
                {GENRES[g].label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function LocalHome({ genre, snap, back, reopen }: { genre: Genre; snap: Snapshot; back: boolean; reopen: () => void }) {
  const { drinks, pending } = useDrinksWithPending(snap.uid, genre, snap.drinks);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Drink | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const now = new Date();
  const edit = (d: Drink) => {
    setEditing(d);
    setOpen(true);
  };
  const close = useCallback(() => {
    setOpen(false);
    setEditing(null);
  }, []);

  return (
    <div className={`page g-${genre}`}>
      <div className="page-head">
        <h1 className="page-title">{GENRES[genre].label}</h1>
      </div>
      <div className="offline-note" role="status">
        <span>{back ? "通信が戻りました" : "オフライン・つながったら送ります"}</span>
        {back && (
          <button type="button" className="linkbtn" onClick={reopen}>
            開き直す
          </button>
        )}
      </div>

      <section className="section" aria-labelledby="h-recent">
        <h2 className="section-title" id="h-recent">
          最近の記録
        </h2>
        {drinks.length ? (
          <ul className="drink-list">
            {drinks.slice(0, 30).map((d) => {
              const p = pending.get(d.client_id);
              return (
                <LocalRow
                  key={d.id}
                  d={d}
                  showDay={fmtDay(d.drank_at, now)}
                  fresh={d.client_id === freshId}
                  waiting={p?.waiting}
                  onEdit={p ? () => edit(d) : undefined}
                />
              );
            })}
          </ul>
        ) : (
          <p className="empty">まだ記録がありません</p>
        )}
      </section>

      <button type="button" className="fab" onClick={() => setOpen(true)}>
        <PlusIcon />
        記録する
      </button>
      {open && (
        <RecordSheet
          key={editing?.id ?? "new"}
          uid={snap.uid}
          genre={genre}
          drinks={drinks}
          words={snap.words}
          editing={editing}
          pending={!!editing}
          onClose={close}
          onSaved={setFreshId}
          onEditPending={edit}
        />
      )}
    </div>
  );
}
