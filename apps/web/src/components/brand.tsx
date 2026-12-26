import Link from "next/link";

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg
      width="42"
      height="38"
      viewBox="0 0 42 38"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <path d="M1 36V2h9.8L11 29 1 36Z" fill="currentColor" />
      <path d="M41 1v34H31V8L41 1Z" fill="currentColor" />
      <path d="M1 2h10l30 33H31L1 2Z" fill="currentColor" />
      <path
        d="M1 2l10 11v6L1 2Zm40 33L31 24v-6l10 17Z"
        fill="#393578"
        opacity=".54"
      />
      <path d="m15 2 11.5 12.5V7.8L21 2Z" fill="currentColor" />
    </svg>
  );
}
export function Brand() {
  return (
    <Link href="/" aria-label="Nulvaryx home" className="brand">
      <Mark />
      NULVARYX
    </Link>
  );
}
