"use client";
import Link from "next/link";
import {
  ArrowRight,
  Layers3,
  Clock3,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";
import { usePaths, errorText, duration, type Path } from "@/lib/api";
import { Problem, Loading } from "@shared/ui/primitives";

export function PathArt({ id }: { id: string }) {
  const block = "M15 54 92 12 169 54 92 96Z";
  const shield = "M86 24 136 20V77Q136 115 86 152Q36 139 36 98V40Z";
  const frame =
    "M30 52Q30 45 37 42L134 13Q144 10 144 19V105Q144 113 137 116L40 145Q30 148 30 138Z";
  return (
    <svg className="path-art" viewBox="0 0 184 180" aria-hidden="true">
      <defs>
        <linearGradient id={id + "-fill"} x1="0" y1="0" x2="1" y2=".8">
          <stop stopColor="currentColor" stopOpacity=".56" />
          <stop offset=".53" stopColor="currentColor" stopOpacity=".14" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".38" />
        </linearGradient>
        <linearGradient id={id + "-line"} x1=".3" y1="0" x2=".65" y2="1">
          <stop stopColor="currentColor" />
          <stop offset=".5" stopColor="white" />
          <stop offset="1" stopColor="currentColor" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="currentColor" opacity=".39" strokeWidth=".65">
        {Array.from({ length: 11 }, (_, i) => (
          <g key={i}>
            <path d={"M-80 " + (i * 24 - 120) + "l300 162"} />
            <path d={"M-60 " + (i * 24 + 22) + "l310 -168"} />
          </g>
        ))}
      </g>
      <g
        stroke="currentColor"
        strokeLinejoin="round"
        fill={"url(#" + id + "-fill)"}
      >
        {id === "foundations" ? (
          [62, 34, 6].map((y, index) => (
            <g key={y} transform={"translate(0 " + y + ")"}>
              {Array.from({ length: 5 }, (_, i) => (
                <path
                  key={i}
                  d={block}
                  transform={"translate(0 " + (8 - i * 2) + ")"}
                  opacity=".55"
                  strokeWidth=".6"
                  fill="none"
                />
              ))}
              <path
                d={block}
                stroke={"url(#" + id + "-line)"}
                strokeWidth="1.3"
              />
              <path
                d={block}
                transform="translate(9.2 5.4) scale(.9)"
                opacity=".66"
                strokeWidth=".8"
              />
              {index === 2 && (
                <g
                  transform="translate(92,54) scale(1 .55) rotate(45)"
                  fill="none"
                >
                  {[19, 24, 29, 34, 39].map((n) => (
                    <rect
                      key={n}
                      x={-n}
                      y={-n}
                      width={n * 2}
                      height={n * 2}
                      opacity=".65"
                      strokeWidth=".7"
                    />
                  ))}
                </g>
              )}
              <path
                d="M15 54v8l77 42V96ZM92 96l77 -42v8l-77 42Z"
                opacity=".72"
              />
            </g>
          ))
        ) : id === "defense" ? (
          <g transform="translate(3 9) skewY(-6)">
            {Array.from({ length: 8 }, (_, i) => (
              <path
                d={shield}
                key={i}
                transform={
                  "translate(" + (18 - i * 2.5) + " " + (9 - i * 1.25) + ")"
                }
                strokeWidth="1"
                fill="none"
                opacity=".6"
              />
            ))}
            <path
              d={shield}
              stroke={"url(#" + id + "-line)"}
              strokeWidth="1.6"
            />
            {[0.92, 0.86, 0.8].map((n) => (
              <path
                key={n}
                d={shield}
                transform={
                  "translate(" +
                  86 * (1 - n) +
                  " " +
                  84 * (1 - n) +
                  ") scale(" +
                  n +
                  ")"
                }
                fill="none"
                opacity=".8"
              />
            ))}
            <path
              d="M86 32v106Q48 124 48 96V47Z"
              fillOpacity=".6"
              opacity=".55"
            />
            <path
              d="M65 84 80 97 110 56"
              stroke={"url(#" + id + "-line)"}
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ) : (
          <g transform="translate(1 4)">
            {Array.from({ length: 8 }, (_, i) => (
              <path
                key={i}
                d={frame}
                transform={
                  "translate(" + (22 - i * 3) + " " + (13 - i * 1.8) + ")"
                }
                strokeWidth="1"
                fill="none"
                opacity=".63"
              />
            ))}
            <path
              d={frame}
              stroke={"url(#" + id + "-line)"}
              strokeWidth="1.5"
            />
            <path
              d={frame}
              transform="translate(7 7) scale(.92)"
              opacity=".72"
              strokeWidth=".85"
            />
            <path d="M36 64 139 33" strokeWidth="1.6" />
            {[45, 54, 63].map((x, i) => (
              <circle
                key={x}
                cx={x}
                cy={53 - i * 2.8}
                r="1.8"
                fill="currentColor"
              />
            ))}
            <path
              d="M56 82 73 91 56 111M83 104 110 96"
              strokeWidth="5"
              fill="none"
              strokeLinecap="round"
              stroke={"url(#" + id + "-line)"}
            />
          </g>
        )}
      </g>
    </svg>
  );
}

export function PathCard({ path }: { path: Path }) {
  return (
    <Link href={"/paths/" + path.id} className={"path-card " + path.id}>
      <PathArt id={path.id} />
      <div className="path-content">
        <span className="level">
          <ChartNoAxesColumnIncreasing size={15} strokeWidth={2.6} /> Beginner
        </span>
        <h3>{path.title}</h3>
        <div className="path-meta">
          <span>
            <Layers3 />
            {path.lessons.length} modules
          </span>
          <i />
          <span>
            <Clock3 /> {duration(path)} min
          </span>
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
