"use client";

import { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Database,
  Globe,
  Laptop,
  Network,
  RotateCcw,
  Server,
} from "lucide-react";
import { Button } from "@shared/ui/primitives";
import {
  initialDNS,
  roles,
  traceDNS,
  type DNSSettings,
} from "@shared/visualization-engine/dns";

const icons = [Laptop, Database, Globe, Network, Server];
const lines = [
  [0, 17, 50, 46, 50],
  [2, 46, 50, 82, 17],
  [3, 46, 50, 82, 50],
  [4, 46, 50, 82, 83],
];

function Diagram({
  current,
}: {
  current: ReturnType<typeof traceDNS>["current"];
}) {
  return (
    <div className="dns-diagram" aria-hidden="true">
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {lines.map(([i, x1, y1, x2, y2]) => {
          const outgoing = current?.from === roles[i];
          const active = outgoing || current?.to === roles[i];
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              vectorEffect="non-scaling-stroke"
              strokeWidth={active ? 2 : 1.5}
              stroke={active ? "var(--brand)" : "var(--strong)"}
              strokeDasharray={active ? undefined : "4 4"}
            />
          );
        })}
      </svg>
      {roles.map((role, i) => {
        const Icon = icons[i];
        return (
          <span
            className="dns-role"
            data-active={current?.from === role || current?.to === role}
            key={role}
          >
            <Icon size={21} />
            {role}
          </span>
        );
      })}
    </div>
  );
}

export function DNSModel({
  initial = initialDNS,
  onChange,
}: {
  initial?: DNSSettings;
  onChange: (next: DNSSettings) => void;
}) {
  const [values, setValues] = useState(initial);
  const { position, ttl, elapsed } = values;
  const { current, clock, cache, total, second, hit } = traceDNS(values);
  function adjust(patch: Partial<DNSSettings>) {
    const next = { ...values, ...patch };
    if (patch.position === undefined && second) next.position = 9;
    setValues(next);
    onChange(next);
  }
  return (
    <section
      className="dns-model panel"
      id="dns-model"
      aria-labelledby="dns-heading"
    >
      <div className="dns-start">
        <h2 id="dns-heading">Trace a DNS lookup</h2>
        <p className="fine">Educational model · No network traffic</p>
      </div>
      <div className="dns-inputs">
        <label className="field">
          Record TTL
          <select
            value={ttl}
            onChange={(e) => adjust({ ttl: Number(e.target.value) })}
          >
            {[30, 60, 120].map((s) => (
              <option key={s} value={s}>
                {s} seconds
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Repeat after
          <select
            value={elapsed}
            onChange={(e) => adjust({ elapsed: Number(e.target.value) })}
          >
            {Array.from({ length: 13 }, (_, i) => i * 15).map((s) => (
              <option key={s} value={s}>
                {s} seconds
              </option>
            ))}
          </select>
        </label>
        <button
          className="text-link"
          onClick={() => adjust({ position: second ? 1 : 9 })}
        >
          {second ? "First lookup" : "Second lookup"} <ArrowRight size={15} />
        </button>
      </div>
      <Diagram current={current} />
      <div className="dns-description" aria-live="polite" aria-atomic="true">
        <div className="dns-state">
          <span>
            {clock} · {second ? "Second" : "First"} lookup
          </span>
          <span>Cache · {cache}</span>
        </div>
        <div className="dns-explain">
          <span className="fine">
            {current ? (
              <>
                {current.from} <span aria-hidden="true">→</span>
                <span className="sr-only">to</span> {current.to}
              </>
            ) : (
              "portal.example.org · A record"
            )}
          </span>
          <h3>{current?.title ?? "Where does the address come from?"}</h3>
          <p>
            {current?.detail ??
              "Step through a lookup with an empty cache. Predict what will change when the device asks again after " +
                elapsed +
                " seconds."}
          </p>
          {position === total && (
            <p className="dns-result">
              {hit
                ? "Cache hit · 2 messages instead of 8."
                : "Cache miss · 8 messages and a fresh TTL."}
            </p>
          )}
        </div>
      </div>
      <div className="dns-controls">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Restart DNS trace"
          disabled={!position}
          onClick={() => adjust({ position: 0 })}
        >
          <RotateCcw />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Previous DNS step"
          disabled={!position}
          onClick={() => adjust({ position: position - 1 })}
        >
          <ChevronLeft />
        </Button>
        <span className="mono">
          {position} / {total}
        </span>
        <Button
          disabled={position === total}
          onClick={() => adjust({ position: position + 1 })}
        >
          {position === 0 ? "Start trace" : "Next step"}
          <ChevronRight size={16} />
        </Button>
      </div>
      <details>
        <summary>What does this model simplify?</summary>
        <p>
          Only the recursive resolver keeps the A record. The device and the
          referral servers start each lookup without cached data. The resolver
          discards referrals. Messages take no model time. The example keeps the
          address fixed and omits retries and aliases.
        </p>
      </details>
    </section>
  );
}
