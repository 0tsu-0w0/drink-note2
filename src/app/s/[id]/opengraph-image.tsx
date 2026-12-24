import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { GENRES, kindLabel } from "@/lib/domain";
import { loadShared } from "@/lib/shared";

export const alt = "銘柄名と★";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* 名前を分けないと片方しか使われず、足りない文字を外部へ取りに行ってしまう。
   銘柄名を外部のフォント配信に送らずに済むよう、同梱したものを使う */
const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));
const fonts = Promise.all([font("noto-sans-jp-latin-700-normal.woff"), font("noto-sans-jp-japanese-700-normal.woff")]);

const COLORS = { cafe: "#8a5a35", alcohol: "#9b2f50" };
const STAR = "M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.8l-6.1 3.3 1.2-6.9-5-4.8 6.9-.9z";

/** SNS に貼ったときの画像。公開が終わったリンクでは中身を出さない */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const [d, [latin, japanese]] = await Promise.all([params.then((p) => loadShared(p.id)), fonts]);
  const name = d ? (d.name.length > 40 ? `${d.name.slice(0, 39)}…` : d.name) : "Mug & Glass";
  const sub = d ? [kindLabel(d.genre, d.kind), d.maker].filter(Boolean).join("・") : "コーヒーとお酒の記録";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: "72px 80px", background: "#faf8f5", color: "#1f1b18", fontFamily: "NotoLatin, NotoJP",
          borderLeft: `28px solid ${d ? COLORS[d.genre] : "#4f4741"}`,
        }}
      >
        <div style={{ display: "flex", fontSize: 34, color: d ? COLORS[d.genre] : "#6f665f" }}>{d ? GENRES[d.genre].label : ""}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: name.length > 22 ? 64 : name.length > 12 ? 80 : 104, lineHeight: 1.25, wordBreak: "break-word" }}>{name}</div>
          {d?.rating ? (
            <div style={{ display: "flex", gap: 10 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <svg key={n} width={76} height={76} viewBox="0 0 24 24">
                  <path d={STAR} fill={n <= d.rating! ? "#c98a1a" : "#e4ded6"} />
                </svg>
              ))}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32, color: "#6f665f" }}>
          <div style={{ display: "flex", maxWidth: 760 }}>{sub.length > 24 ? `${sub.slice(0, 23)}…` : sub}</div>
          <div style={{ display: "flex" }}>{d ? "Mug & Glass" : ""}</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "NotoLatin", data: latin, weight: 700, style: "normal" },
        { name: "NotoJP", data: japanese, weight: 700, style: "normal" },
      ],
      /* 既定では1年間ためられる。取り消しがすぐ効くようにする */
      headers: { "Cache-Control": "no-store" },
    },
  );
}
