"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { usePaths, errorText, duration, type Path } from "@/lib/api";
import { Problem, Loading } from "@shared/ui/primitives";

export function PathArt({ id }: { id: string }) {
  return (
    <svg
      className="path-art"
      viewBox="0 0 140 140"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {id === "foundations" ? (
        [86, 65, 44].map((y, i) => (
          <g key={y} transform={"translate(70 " + y + ")"}>
            <path d="M-53 0v7L0 37l53-30V0" fill="var(--surface)" />
            <path d="M0 30v7" />
            <path
              d="M-53 0 0-30 53 0 0 30Z"
              fill={i === 1 ? "var(--accent)" : "var(--surface)"}
            />
            {i === 2 &&
              Array.from({ length: 9 }, (_, j) => (
                <path
                  key={j}
                  d="M0 0l53 30"
                  transform={
                    "translate(" +
                    -5.3 * (j + 1) +
                    " " +
                    (-30 + 3 * (j + 1)) +
                    ")"
                  }
                  strokeWidth="1"
                />
              ))}
          </g>
        ))
      ) : id === "defense" ? (
        <g transform="translate(70 70) rotate(-34)">
          {Array.from({ length: 17 }, (_, i) => (
            <ellipse
              key={i}
              rx="23"
              ry="47"
              transform={
                "translate(" + (i * 4 - 32) + " 0) rotate(" + (i * 3 - 24) + ")"
              }
              stroke={i === 15 ? "var(--accent)" : undefined}
              strokeWidth={i === 15 ? 3 : 1.25}
            />
          ))}
        </g>
      ) : (
        <g>
          <path d="M70 13 119 41v57l-49 28-49-28V41zM21 41l49 28 49-28M70 69v57" />
          <path d="M21 98l49-28 49 28M70 13v57" strokeDasharray="3 4" />
          <path
            d="M70 44 92 57V82L70 95 48 82V57Z"
            fill="var(--accent)"
            stroke="var(--accent)"
          />
          <path d="M48 57 70 70 92 57M70 70V95" stroke="var(--surface)" />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d="M21 41 70 69 119 41"
              transform={"translate(0 " + (i + 1) * 7 + ")"}
              strokeWidth=".95"
            />
          ))}
        </g>
      )}
    </svg>
  );
}

export function PathCard({ path }: { path: Path }) {
  return (
    <Link href={"/paths/" + path.id} className={"path-card " + path.id}>
      <div className="path-content">
        <div className="path-top">
          <PathArt id={path.id} />
          <ArrowUpRight size={20} strokeWidth={1.6} />
        </div>
        <h3>{path.title}</h3>
        <div className="path-meta">
          <span>Beginner</span>
          <i />
          <span>{path.lessons.length} modules</span>
          <i />
          <span>{duration(path)} min</span>
        </div>
      </div>
    </Link>
  );
}

export function PathList() {
  const paths = usePaths();
  return paths.isError ? (
    <Problem text={errorText(paths.error)} retry={() => paths.refetch()} />
  ) : !paths.data ? (
    <Loading label="Loading paths…" />
  ) : (
    <div className="path-list">
      {paths.data.map((p) => (
        <PathCard key={p.id} path={p} />
      ))}
    </div>
  );
}
export function Featured() {
  return (
    <section className="featured wrap" id="paths">
      <div className="section-title">
        <h2>Learning paths</h2>
        <Link className="text-link" href="/paths">
          View all paths <ArrowRight size={16} />
        </Link>
      </div>
      <PathList />
    </section>
  );
}
