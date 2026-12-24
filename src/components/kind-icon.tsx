import type { Genre } from "@/lib/domain";

/* 種類ごとの線画（24×24・currentColor）。小さくても形で見分けられるよう、器の輪郭を変える */
const PATHS: Record<Genre, Record<string, React.ReactNode>> = {
  cafe: {
    /* マグと湯気 */
    coffee: (
      <>
        <path d="M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
        <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c0 1.2 1 1.2 1 2.5M12 3.5c0 1.2 1 1.2 1 2.5" />
      </>
    ),
    /* 浅いカップ、受け皿、ティーバッグの札 */
    tea: (
      <>
        <path d="M3.5 7h14c0 5.5-2.5 9-7 9s-7-3.5-7-9z" />
        <path d="M17.3 8.500H19a2 2 0 0 1 0 4h-2.500M4 20h13M9.5 7v3.5" />
        <path d="M8 10.500h3v2.500H8z" />
      </>
    ),
    /* ふたとストローのカップ */
    other: (
      <>
        <path d="M5 8.500h14M6.5 8.5 8 21h8l1.5-12.5" />
        <path d="M12 8.5 13.5 3H16M7.2 13.500h9.6" />
      </>
    ),
  },
  alcohol: {
    /* 泡の立ったジョッキ */
    beer: (
      <>
        <path d="M5 10v9a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-9" />
        <path d="M5 10a2.5 2.5 0 0 1 .5-5 3 3 0 0 1 5-1 3 3 0 0 1 4.5 1.500A2.3 2.3 0 0 1 16 10z" />
        <path d="M16 12h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M8.8 13.500v4M12.2 13.500v4" />
      </>
    ),
    /* 徳利とおちょこ */
    sake: (
      <>
        <path d="M6 3h5M7 3v4.500C5 9.5 3.5 11.5 3.5 14.500V18a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3v-3.500c0-3-1.5-5-3.5-7V3" />
        <path d="M16 15.500h5.500l-.8 5.500h-3.900z" />
      </>
    ),
    /* 丸いボウルと長い脚 */
    wine: (
      <>
        <path d="M8 3h8c1 4 1.5 10-4 10S7 7 8 3z" />
        <path d="M12 13v8M8.5 21h7M7.5 8h9" />
      </>
    ),
    /* ロックグラスと氷 */
    whisky: (
      <>
        <path d="M4 6h16l-1.3 12a2 2 0 0 1-2 1.800H7.300a2 2 0 0 1-2-1.800z" />
        <path d="m8 11.5 4-1 1 4-4 1zM13.5 13l3 .8-.8 3-2.9-.8" />
      </>
    ),
    /* 一升瓶 */
    shochu: (
      <>
        <path d="M10 3h4M10.5 3v5c0 1.5-3 2.5-3 5.500V19a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-5.500c0-3-3-4-3-5.500V3" />
        <path d="M7.5 13.500h9M7.5 17.500h9" />
      </>
    ),
    /* 背の高いグラスとレモン */
    sour: (
      <>
        <path d="M5 8h10l-1 13H6z" />
        <path d="M13.2 8a4 4 0 1 1 1.5 3.300M17 8l2.5-2.500M17 8h3.800M17 8V4.200M5.5 13h9" />
      </>
    ),
    /* 三角のグラス */
    cocktail: (
      <>
        <path d="M3.5 5h17L12 13.500z" />
        <path d="M12 13.500V21M8 21h8M6.5 8h11" />
      </>
    ),
    /* 小さな脚付きグラス */
    other: (
      <>
        <path d="M7 4h10l-1 6.500a4 4 0 0 1-8 0z" />
        <path d="M12 14.500V20M8.5 20h7" />
      </>
    ),
  },
};

/** 種類を示すアイコン。言葉のラベルと並べて使うので、読み上げはしない */
export function KindIcon({ genre, kind }: { genre: Genre; kind: string }) {
  return (
    <span className="kind-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        {PATHS[genre]?.[kind] ?? PATHS[genre]?.other}
      </svg>
    </span>
  );
}
