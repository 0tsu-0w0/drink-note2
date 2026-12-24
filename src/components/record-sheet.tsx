"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { GENRES, kindOf, kindsOf, normalizeName, type Genre } from "@/lib/domain";
import { draftKey, readDraft, writeDraft, type Draft } from "@/lib/draft";
import { editPending, findPending, removePending, sendNew, type OutRow } from "@/lib/outbox";
import { candidates, fmtDate, groupByName, stars } from "@/lib/stats";
import type { Drink } from "@/lib/types";
import { useToast } from "@/components/toast";

type Props = {
  uid: string;
  genre: Genre;
  /** このジャンルの記録（新しい順）。候補と回数の計算に使う */
  drinks: Drink[];
  /** 自分で足したフレーバーの言葉 */
  words: string[];
  /** 編集する記録 */
  editing?: Drink | null;
  /** 「もう一度」の元になる記録 */
  template?: Drink | null;
  /** 新しく記録するときに選んでおく種類 */
  startKind?: string | null;
  onClose: () => void;
  /** editing がまだ送られていない記録のとき true */
  pending?: boolean;
  /** 保存した記録がまだ端末にしかないとき、「直す」で呼ぶ */
  onEditPending: (d: Drink) => void;
  /** 新規保存したとき（一覧で新しい行を目立たせるため） */
  onSaved?: (clientId: string) => void;
};

function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function emptyToNull(s: string): string | null {
  const t = s.trim();
  return t ? t : null;
}

/** 書きかけがないときの、フォームの最初の値 */
function initialValues(genre: Genre, drinks: Drink[], editing?: Drink | null, template?: Drink | null, startKind?: string | null): Draft {
  const src = editing ?? template;
  return {
    kind: src?.kind ?? startKind ?? drinks[0]?.kind ?? kindsOf(genre)[0].key,
    name: src?.name ?? "",
    rating: editing?.rating ?? 0,
    memo: editing?.memo ?? "",
    subKind: src?.sub_kind ?? null,
    /* 味・香りと場所は飲むたびに変わるので、「もう一度」では引き継がない */
    flavors: editing?.flavors ?? [],
    place: editing?.place ?? "",
    origin: src?.origin ?? "",
    maker: src?.maker ?? "",
    abv: src?.abv != null ? String(src.abv) : "",
    when: editing ? toLocalInput(new Date(editing.drank_at)) : null,
  };
}

export function RecordSheet({ uid, genre, drinks, words: initialWords, editing, template, startKind, onClose: close, onSaved, pending, onEditPending }: Props) {
  const router = useRouter();
  const toast = useToast();
  const openedAt = useRef(Date.now());
  const src = editing ?? template ?? null;

  /* 開いたときの値。保存後に一覧が更新されても変えない */
  const [base] = useState(() => initialValues(genre, drinks, editing, template, startKind));
  const [kind, setKind] = useState(base.kind);
  const [name, setName] = useState(base.name);
  const [rating, setRating] = useState(base.rating);
  const [memo, setMemo] = useState(base.memo);
  const [subKind, setSubKind] = useState(base.subKind);
  const [flavors, setFlavors] = useState(base.flavors);
  const [origin, setOrigin] = useState(base.origin);
  const [maker, setMaker] = useState(base.maker);
  const [place, setPlace] = useState(base.place);
  const [abv, setAbv] = useState(base.abv);
  const [when, setWhen] = useState(() => base.when ?? toLocalInput(new Date()));
  const [showWhen, setShowWhen] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [words, setWords] = useState(initialWords);
  const [wordDraft, setWordDraft] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [restored, setRestored] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const starsRef = useRef<HTMLDivElement>(null);
  const kindsRef = useRef<HTMLDivElement>(null);

  const storeKey = draftKey(genre, editing?.id, template?.id);
  const current: Draft = {
    kind, name, rating, memo, subKind, flavors, place, origin, maker, abv,
    when: showWhen || editing ? when : null,
  };
  const currentJson = JSON.stringify(current);
  /* 新規で種類を選び直しただけなら、書きかけとは数えない */
  const dirty = editing
    ? currentJson !== JSON.stringify(base)
    : JSON.stringify({ ...current, kind: base.kind }) !== JSON.stringify(base);

  const fill = useCallback((v: Draft) => {
    setKind(v.kind);
    setName(v.name);
    setRating(v.rating);
    setMemo(v.memo);
    setSubKind(v.subKind);
    setFlavors(v.flavors);
    setOrigin(v.origin);
    setMaker(v.maker);
    setPlace(v.place);
    setAbv(v.abv);
    setWhen(v.when ?? toLocalInput(new Date()));
    setShowWhen(v.when != null);
  }, []);

  /* 描画前に書きかけを戻す。サーバー側では読めないので初期値にはできない */
  useLayoutEffect(() => {
    const d = readDraft(storeKey);
    if (d) {
      fill(d);
      setRestored(true);
    }
    setDraftReady(true);
  }, [storeKey, fill]);

  /* 変更のたびに残す。アプリごと閉じられても消えないようにする */
  useEffect(() => {
    if (draftReady) writeDraft(storeKey, dirty ? (JSON.parse(currentJson) as Draft) : null);
  }, [draftReady, storeKey, dirty, currentJson]);

  /* 横に並んだ種類のうち、選んでいるものを見える位置に出す */
  useEffect(() => {
    const row = kindsRef.current;
    const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, [kind]);

  /* 下がる動きを見せてから閉じる。動きを減らす設定なら即座に閉じる */
  const onClose = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      close();
      return;
    }
    setClosing(true);
    setTimeout(close, 200);
  }, [close]);

  const def = kindOf(genre, kind);
  const groups = useMemo(() => groupByName(drinks), [drinks]);
  const quick = useMemo(() => (src ? [] : candidates(drinks)), [drinks, src]);

  const nameKey = normalizeName(name);
  const suggestions = useMemo(() => {
    if (!nameKey || !nameFocused) return [];
    return [...groups.values()]
      .filter((g) => g.latest.name_key.includes(nameKey) && g.latest.name_key !== nameKey)
      .slice(0, 5);
  }, [groups, nameKey, nameFocused]);

  /* 閉じている間も、何が入っているか分かるように中身を並べる */
  const detailText = [subKind, maker, origin, abv.trim() && `${abv.trim()}%`, place, ...flavors]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join("・");

  /* 閉じても入力は残る。残したことだけ伝える */
  const dismiss = useCallback(() => {
    if (closing) return;
    if (dirty) toast.show({ title: "書きかけを残しました", sub: "次に開くと続きから書けます", ms: 2500 });
    onClose();
  }, [closing, dirty, onClose, toast]);

  /* 背景のスクロールを止め、Esc で閉じる */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
      if (e.key !== "Tab" || !sheetRef.current) return;
      /* キーボード操作が後ろの画面へ抜けないよう、シートの中で回す */
      const items = sheetRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input, textarea");
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === sheetRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [dismiss]);

  /* 読み上げやキーボードの位置をシートに移し、閉じたら元の場所に戻す */
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    sheetRef.current?.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
  }, []);

  /* 銘柄に固有のものだけ引き継ぐ。味・香りと場所、すでに書いた★とメモには触らない */
  function applyFrom(d: Drink) {
    setKind(d.kind);
    setName(d.name);
    setSubKind(d.sub_kind);
    if (d.kind !== kind) keepUsableFlavors(d.kind);
    setOrigin(d.origin ?? "");
    setMaker(d.maker ?? "");
    setAbv(d.abv != null ? String(d.abv) : "");
    setNameFocused(false);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    starsRef.current?.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
  }

  function keepUsableFlavors(nextKind: string) {
    const nextDef = kindOf(genre, nextKind);
    setFlavors((prev) => prev.filter((f) => nextDef.flavors.includes(f) || words.includes(f)));
  }

  function changeKind(next: string) {
    if (next === kind) return;
    setKind(next);
    /* 名前・★・メモは残す。種類に紐づく細かい種類とフレーバーだけ外す（F-12） */
    setSubKind(null);
    keepUsableFlavors(next);
  }

  function toggleFlavor(f: string) {
    setFlavors((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  }

  async function addWord() {
    const w = wordDraft.trim().slice(0, 30);
    if (!w) return;
    setWordDraft("");
    if (!flavors.includes(w)) setFlavors((prev) => [...prev, w]);
    if (def.flavors.includes(w) || words.includes(w)) return;
    setWords((prev) => [...prev, w]);
    await rememberWord(w);
  }

  async function rememberWord(w: string) {
    await createClient().from("flavor_words").upsert({ genre, word: w }, { onConflict: "user_id,genre,word" });
  }

  async function save() {
    setError(null);
    if (!name.trim()) {
      setError("名前を入れてください");
      return;
    }
    const abvNum = abv.trim() ? Number(abv) : null;
    if (abvNum != null && (!Number.isFinite(abvNum) || abvNum < 0 || abvNum > 99)) {
      setError("度数は0〜99の数字で入れてください");
      return;
    }
    const drankAt = showWhen || editing ? new Date(when) : new Date();
    if (Number.isNaN(drankAt.getTime())) {
      setError("日時を確認してください");
      return;
    }

    /* 「追加」を押し忘れた言葉も一緒に残す */
    const word = wordDraft.trim().slice(0, 30);
    const allFlavors = word && !flavors.includes(word) ? [...flavors, word] : flavors;
    if (word && !def.flavors.includes(word) && !words.includes(word)) void rememberWord(word);

    const row = {
      genre,
      kind,
      sub_kind: subKind,
      name: name.trim(),
      rating: rating || null,
      memo: emptyToNull(memo),
      flavors: allFlavors,
      origin: emptyToNull(origin),
      maker: emptyToNull(maker),
      place: emptyToNull(place),
      abv: genre === "alcohol" ? abvNum : null,
      drank_at: drankAt.toISOString(),
    };
    const supabase = createClient();

    /* まだ送っていない記録は、端末の控えを直す */
    if (editing && editPending(editing.client_id, row)) {
      writeDraft(storeKey, null);
      toast.show({ title: "保存しました" });
      onClose();
      return;
    }

    if (editing) {
      setSaving(true);
      const { error } = await supabase.from("drinks").update(row).eq("id", editing.id);
      setSaving(false);
      if (error) {
        setError("保存できませんでした。通信状態を確認してください。");
        return;
      }
      writeDraft(storeKey, null);
      toast.show({ title: "保存しました" });
      onClose();
      router.refresh();
      return;
    }

    /* 新規: 通信を待たずに閉じて結果を見せる（F-26） */
    const past = groups.get(normalizeName(row.name));
    const nth = (past?.count ?? 0) + 1;
    const sub =
      past && past.latest.rating
        ? `前回は${stars(past.latest.rating)}（${fmtDate(past.latest.drank_at)}）`
        : past
          ? `前回は${fmtDate(past.latest.drank_at)}`
          : "はじめての記録です";
    /* 保存を待たずに「直す」を出せるよう、id もこちらで決める */
    const id = crypto.randomUUID();
    const clientId = crypto.randomUUID();
    const entrySeconds = Math.round((Date.now() - openedAt.current) / 1000);
    writeDraft(storeKey, null);
    onSaved?.(clientId);
    onClose();

    const sent: OutRow = { ...row, id, client_id: clientId, entry_seconds: entrySeconds };
    const offline = !navigator.onLine;
    const saved = sendNew(uid, sent);
    const show = (waiting: boolean) =>
      toast.show({
        title: `${row.name}　${nth}回目`,
        sub: waiting ? "端末に保存しました（送信待ち）" : sub,
        ms: 6000,
        action: {
          label: "直す",
          run: async () => {
            /* まだ端末にしかなければ、そのまま直せる */
            const d = findPending(clientId);
            if (d) onEditPending(d);
            else if ((await saved) === "sent") router.push(`${GENRES[genre].path}?edit=${id}`, { scroll: false });
          },
        },
      });
    show(offline);

    const result = await saved;
    if (result === "sent") router.refresh();
    else if (result === "waiting") {
      if (!offline) show(true);
    } else {
      /* 内容が原因で断られた。入力を失わないよう書きかけに戻す。先に別の書きかけがあれば上書きしない */
      const newKey = draftKey(genre);
      const kept = !readDraft(newKey);
      if (kept) writeDraft(newKey, { ...current, flavors: allFlavors, when: toLocalInput(drankAt) });
      toast.show({
        title: "保存できませんでした",
        sub: kept ? "内容は書きかけに残っています" : "もう一度記録してください",
        ms: 10000,
      });
    }
  }

  /* まだ送っていない記録を消す。通信が要らないので、その場で消して「元に戻す」を出す */
  function remove() {
    if (!editing) return;
    const undo = removePending(editing.client_id);
    writeDraft(storeKey, null);
    toast.show({ title: `「${editing.name}」を削除しました`, ms: 6000, action: { label: "元に戻す", run: undo } });
    onClose();
  }

  const title = editing ? "記録を直す" : `${GENRES[genre].label}を記録`;

  return (
    <div className={`sheet-backdrop g-${genre}${closing ? " closing" : ""}`} onClick={dismiss}>
      <div
        className="sheet"
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2 id="sheet-title">{title}</h2>
          <button type="button" className="linkbtn" onClick={dismiss}>
            閉じる
          </button>
        </div>

        <div className="sheet-body">
          {error && <p className="errbox" role="alert">{error}</p>}

          {restored && (
            <div className="draft-note" role="status">
              <span>書きかけの続きです</span>
              <button
                type="button"
                className="linkbtn"
                onClick={() => {
                  fill(base);
                  setShowWhen(false);
                  setRestored(false);
                }}
              >
                {editing ? "元に戻す" : "消して新しく"}
              </button>
            </div>
          )}

          {quick.length > 0 && (
            <div className="field">
              <span className="label">よく飲むもの・最近のもの</span>
              <div className="quick">
                {quick.map((c) => (
                  <button
                    key={c.latest.id}
                    type="button"
                    aria-pressed={nameKey === c.latest.name_key}
                    onClick={() => applyFrom(c.latest)}
                  >
                    <span className="qn">{c.latest.name}</span>
                    <span className="qm">
                      {kindOf(genre, c.latest.kind).label}・{c.count}回
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="field">
            <span className="label" id="lbl-kind">
              種類
            </span>
            <div className="scroll-chips" role="group" aria-labelledby="lbl-kind" ref={kindsRef}>
              {kindsOf(genre).map((k) => (
                <button
                  key={k.key}
                  type="button"
                  className="chip"
                  aria-pressed={kind === k.key}
                  onClick={() => changeKind(k.key)}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="rs-name">
              名前<span className="req">必須</span>
            </label>
            <input
              id="rs-name"
              className="input"
              type="text"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={100}
              value={name}
              placeholder={def.namePh}
              onChange={(e) => setName(e.target.value)}
              onFocus={() => setNameFocused(true)}
              onBlur={() => setTimeout(() => setNameFocused(false), 150)}
            />
            {suggestions.length > 0 && (
              <ul className="suggest" aria-label="過去の記録から">
                {suggestions.map((g) => (
                  <li key={g.latest.id}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => applyFrom(g.latest)}>
                      {g.latest.name} <span className="muted">・{g.count}回</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="field">
            <span className="label" id="lbl-rating">
              好み
            </span>
            <div className="stars" ref={starsRef} role="radiogroup" aria-labelledby="lbl-rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n}つ星`}
                  className={n <= rating ? "on" : ""}
                  onClick={() => setRating(rating === n ? 0 : n)}
                >
                  ★
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="rs-memo">
              ひとこと
            </label>
            <textarea
              id="rs-memo"
              className="textarea"
              maxLength={500}
              value={memo}
              placeholder="酸味がちょうどいい"
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>

          <div className="field">
            {showWhen || editing ? (
              <>
                <label className="label" htmlFor="rs-when">
                  飲んだ日時
                </label>
                <input
                  id="rs-when"
                  className="input"
                  type="datetime-local"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                />
              </>
            ) : (
              <div>
                <span className="muted">日時：いま</span>
                <button type="button" className="linkbtn" onClick={() => setShowWhen(true)}>
                  日時を変える
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="more-toggle"
            aria-expanded={showMore}
            aria-controls="rs-details"
            onClick={() => setShowMore((v) => !v)}
          >
            <span>
              詳しく書く
              {detailText && !showMore && <span className="filled">{detailText}</span>}
            </span>
            <span aria-hidden="true">{showMore ? "−" : "＋"}</span>
          </button>

          {showMore && (
            <div className="details" id="rs-details">
              {def.subs.length > 0 && (
                <div className="field">
                  <span className="label" id="lbl-sub">
                    細かい種類
                  </span>
                  <div className="chips" role="group" aria-labelledby="lbl-sub">
                    {def.subs.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="chip sm"
                        aria-pressed={subKind === s}
                        onClick={() => setSubKind(subKind === s ? null : s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="field">
                <span className="label" id="lbl-flavor">
                  味・香り
                </span>
                <div className="chips" role="group" aria-labelledby="lbl-flavor">
                  {[...def.flavors, ...words.filter((w) => !def.flavors.includes(w))].map((f) => (
                    <button
                      key={f}
                      type="button"
                      className="chip sm"
                      aria-pressed={flavors.includes(f)}
                      onClick={() => toggleFlavor(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="addword">
                  <input
                    className="input"
                    type="text"
                    maxLength={30}
                    value={wordDraft}
                    placeholder="言葉を追加"
                    aria-label="味・香りの言葉を追加"
                    onChange={(e) => setWordDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        void addWord();
                      }
                    }}
                  />
                  <button type="button" className="btn" onClick={() => void addWord()}>
                    追加
                  </button>
                </div>
              </div>

              <div className="field">
                <label className="label" htmlFor="rs-maker">
                  {def.makerLabel}
                </label>
                <input id="rs-maker" className="input" type="text" maxLength={100} value={maker} onChange={(e) => setMaker(e.target.value)} />
              </div>

              <div className={genre === "alcohol" ? "row2" : ""}>
                <div className="field">
                  <label className="label" htmlFor="rs-origin">
                    産地
                  </label>
                  <input
                    id="rs-origin"
                    className="input"
                    type="text"
                    maxLength={100}
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                  />
                </div>
                {genre === "alcohol" && (
                  <div className="field">
                    <label className="label" htmlFor="rs-abv">
                      度数（%）
                    </label>
                    <input
                      id="rs-abv"
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={abv}
                      onChange={(e) => setAbv(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="field">
                <label className="label" htmlFor="rs-place">
                  飲んだ場所
                </label>
                <input
                  id="rs-place"
                  className="input"
                  type="text"
                  maxLength={100}
                  value={place}
                  placeholder="自宅、店名"
                  onChange={(e) => setPlace(e.target.value)}
                />
              </div>
            </div>
          )}

          {pending && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              この記録を削除
            </button>
          )}
        </div>

        <div className="sheet-foot">
          <button type="button" className="btn btn-primary btn-block" disabled={saving} onClick={() => void save()}>
            {saving ? "保存中…" : "保存"}
          </button>
        </div>
      </div>
    </div>
  );
}
