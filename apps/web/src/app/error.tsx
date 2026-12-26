"use client";
import { Problem } from "@shared/ui/primitives";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="wrap page">
      <h1>Unable to load this page</h1>
      <Problem text="Try again or return to the academy." retry={reset} />
    </section>
  );
}
