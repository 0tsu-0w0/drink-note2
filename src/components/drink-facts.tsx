import { GENRES, kindLabel } from "@/lib/domain";
import type { Drink } from "@/lib/types";

type Facts = Pick<
  Drink,
  "genre" | "kind" | "sub_kind" | "name" | "rating" | "memo" | "flavors" | "origin" | "maker" | "place" | "abv"
>;

/** 1件の中身。自分の詳細画面と共有ページで同じものを使う */
export function DrinkFacts({ d, when }: { d: Facts; when: React.ReactNode }) {
  const rows: [string, React.ReactNode][] = [];
  if (d.sub_kind) rows.push(["細かい種類", d.sub_kind]);
  if (d.maker) rows.push(["作り手・お店", d.maker]);
  if (d.origin) rows.push(["産地", d.origin]);
  if (d.abv != null) rows.push(["度数", `${d.abv}%`]);
  if (d.place) rows.push(["飲んだ場所", d.place]);

  return (
    <>
      <p className="detail-meta">
        {GENRES[d.genre].label}・{kindLabel(d.genre, d.kind)}
      </p>
      <h1 className="detail-name">{d.name}</h1>
      <p className="detail-meta">{when}</p>
      {d.rating ? (
        <p className="stars-text" role="img" style={{ fontSize: 28, margin: "8px 0" }} aria-label={`${d.rating}つ星`}>
          {"★".repeat(d.rating)}
          <span style={{ color: "var(--line)" }}>{"★".repeat(5 - d.rating)}</span>
        </p>
      ) : null}
      {d.memo && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 17 }}>{d.memo}</p>}

      {d.flavors.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {d.flavors.map((f) => (
            <span className="tag" key={f}>
              {f}
            </span>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <dl className="dl card section">
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
