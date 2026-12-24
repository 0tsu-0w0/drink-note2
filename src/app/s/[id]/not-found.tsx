import Link from "next/link";

export default function NotFound() {
  return (
    <main className="welcome">
      <div>
        <h1 className="page-title">この記録は見られません</h1>
        <p>公開が終わったか、リンクが間違っています。</p>
      </div>
      <Link className="btn btn-block" href="/">
        トップへ
      </Link>
    </main>
  );
}
