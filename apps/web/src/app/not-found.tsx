import Link from "next/link";
export default function Missing() {
  return (
    <section className="wrap page">
      <div className="eyebrow">404</div>
      <h1>Page not found</h1>
      <Link className="text-link" href="/">
        Return home
      </Link>
    </section>
  );
}
