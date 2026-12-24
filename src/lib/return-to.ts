/**
 * 詳細を開いた元の画面（絞り込みとスクロール位置を含む）を覚えておき、戻るときに使う。
 * タブを閉じるまでの間だけ sessionStorage に置く。
 */
type From = { url: string; y: number };

const FROM = "mg_from";
const SCROLL = "mg_return";
const detailUrl = (id: string) => `/d/${id}`;

function readAll(): Record<string, From> {
  try {
    return JSON.parse(sessionStorage.getItem(FROM) ?? "{}") as Record<string, From>;
  } catch {
    return {};
  }
}

/** 詳細へのリンクを押したときに呼ぶ */
export function rememberFrom(id: string) {
  const all = readAll();
  /* 詳細から詳細へ移るとき、行き先が今の画面の「戻り先」に含まれるなら変えない（戻るが堂々めぐりになる） */
  let url = window.location.pathname;
  for (let i = 0; i < 50 && url.startsWith("/d/"); i++) {
    if (url === detailUrl(id)) return;
    url = all[url.slice(3)]?.url ?? "/history";
  }
  all[id] = { url: window.location.pathname + window.location.search, y: window.scrollY };
  try {
    sessionStorage.setItem(FROM, JSON.stringify(all));
  } catch {}
}

export function readFrom(id: string): From | null {
  const f = readAll()[id];
  return f && /^\/(cafe|alcohol|history|d\/)/.test(f.url) ? f : null;
}

/** 詳細をたどってきた場合も、いちばん元の一覧を返す（削除したあとの行き先） */
export function listFrom(id: string): string {
  let from = readFrom(id);
  for (let i = 0; i < 50 && from?.url.startsWith("/d/"); i++) from = readFrom(from.url.slice(3));
  return from && !from.url.startsWith("/d/") ? from.url : "/history";
}

/** 戻るリンクを押したときに、戻り先で使うスクロール位置を渡す */
export function handOverScroll(from: From) {
  try {
    sessionStorage.setItem(SCROLL, JSON.stringify(from));
  } catch {}
}

/** 戻り先の画面が表示されたときに1度だけ使う */
export function applyReturnScroll(pathname: string) {
  try {
    const raw = sessionStorage.getItem(SCROLL);
    if (!raw) return;
    sessionStorage.removeItem(SCROLL);
    const { url, y } = JSON.parse(raw) as From;
    if (url.split("?")[0] === pathname) window.scrollTo(0, y);
  } catch {}
}
