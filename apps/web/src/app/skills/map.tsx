import { useRef, useState, type PointerEvent } from "react";
import {
  CheckCircle2,
  Circle,
  CircleDot,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Button } from "@shared/ui/primitives";
import type { Summary } from "@/lib/api";

export type Skill = Summary & {
  name: string;
  course_id: string;
  course: string;
  level: number;
  objective: string;
  prerequisite: string;
  previous_id: string | null;
  started: boolean;
  completed_at: string | null;
  stars: number;
  games: number;
};

export function status(skill: Skill) {
  return skill.completed_at
    ? "Completed"
    : skill.started
      ? "In progress"
      : "Ready";
}

export function StateLabel({ skill }: { skill: Skill }) {
  const Icon = skill.completed_at
    ? CheckCircle2
    : skill.started
      ? CircleDot
      : Circle;
  return (
    <span className={"skill-state " + (skill.completed_at ? "success" : "")}>
      <Icon size={14} />
      {status(skill)}
    </span>
  );
}

const width = 154,
  height = 76,
  gapX = 16,
  gapY = 46,
  margin = 18;
type Point = { skill: Skill; x: number; y: number; expandable: boolean };

// Give every visible leaf one column. A branch sits above its outermost children.
function layout(skills: Skill[], folded: Set<string>) {
  const children = new Map<string | null, Skill[]>();
  const ids = new Set(skills.map((s) => s.id));
  for (const skill of skills) {
    const key =
      skill.previous_id && ids.has(skill.previous_id)
        ? skill.previous_id
        : null;
    const group = children.get(key) ?? [];
    group.push(skill);
    children.set(key, group);
  }
  const points: Point[] = [];
  const lines: { from: Point; to: Point }[] = [];
  let column = 0;
  function place(skill: Skill, level: number): Point {
    const next = children.get(skill.id) ?? [];
    const point = {
      skill,
      x: 0,
      y: margin + level * (height + gapY),
      expandable: !!next.length,
    };
    points.push(point);
    if (next.length && !folded.has(skill.id)) {
      const targets = next.map((child) => place(child, level + 1));
      point.x = (targets[0].x + targets[targets.length - 1].x) / 2;
      for (const to of targets) lines.push({ from: point, to });
    } else {
      point.x = margin + column++ * (width + gapX);
    }
    return point;
  }
  for (const root of children.get(null) ?? []) place(root, 0);
  return {
    points,
    lines,
    w: 2 * margin + column * (width + gapX) - gapX,
    h: Math.max(0, ...points.map((p) => p.y)) + height + margin + 12,
  };
}

export function SkillMap({
  skills,
  current,
  select,
}: {
  skills: Skill[];
  current: Skill;
  select: (skill: Skill) => void;
}) {
  const [zoom, setZoom] = useState(100);
  const [folded, setFolded] = useState(new Set<string>());
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const { points, lines, w, h } = layout(skills, folded);
  function begin(e: PointerEvent<HTMLDivElement>) {
    // Touch and trackpad panning use native scroll, even when initiated on a node.
    if (
      e.pointerType !== "mouse" ||
      e.button !== 0 ||
      (e.target as Element).closest("button")
    )
      return;
    drag.current = {
      x: e.clientX + e.currentTarget.scrollLeft,
      y: e.clientY + e.currentTarget.scrollTop,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function toggle(skill: Skill) {
    const next = new Set(folded);
    if (!next.delete(skill.id)) next.add(skill.id);
    if (!layout(skills, next).points.some((p) => p.skill.id === current.id))
      select(skill);
    setFolded(next);
  }
  function reset() {
    setZoom(100);
    setFolded(new Set());
    viewport.current?.scrollTo(0, 0);
  }
  return (
    <section className="panel skill-map" aria-label="Skill map">
      <div className="split skill-map-tools">
        <p className="fine">
          Drag or scroll to move. Select a skill for details.
        </p>
        <div className="row">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Zoom out"
            disabled={zoom === 80}
            onClick={() => setZoom(zoom - 20)}
          >
            <Minus />
          </Button>
          <output className="mono" aria-label="Map zoom">
            {zoom}%
          </output>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Zoom in"
            disabled={zoom === 160}
            onClick={() => setZoom(zoom + 20)}
          >
            <Plus />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Reset map and expand all branches"
            title="Reset map and expand all branches"
            onClick={reset}
          >
            <RotateCcw />
          </Button>
        </div>
      </div>
      <div
        className="skill-viewport"
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label="Skill connections. Use arrow keys to scroll."
        onPointerDown={begin}
        onPointerMove={(e) => {
          if (drag.current)
            e.currentTarget.scrollTo(
              drag.current.x - e.clientX,
              drag.current.y - e.clientY,
            );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div
          className="skill-board"
          style={{ width: w, height: h, zoom: zoom / 100 }}
        >
          <svg width={w} height={h} aria-hidden="true">
            {lines.map(({ from, to }) => {
              const x = from.x + width / 2,
                y = from.y + height,
                end = to.x + width / 2,
                mid = (y + to.y) / 2;
              return (
                <path
                  key={to.skill.id}
                  d={`M${x} ${y} C${x} ${mid + 10} ${end} ${mid - 10} ${end} ${to.y}`}
                  stroke={
                    to.skill.id === current.id
                      ? "var(--brand)"
                      : "var(--strong)"
                  }
                  strokeWidth="2"
                  fill="none"
                />
              );
            })}
          </svg>
          {points.map(({ skill, x, y, expandable }) => (
            <div
              key={skill.id}
              className="skill-node"
              style={{ width, height, left: x, top: y }}
            >
              <button
                className="skill-choice"
                title={skill.name}
                aria-pressed={current.id === skill.id}
                onClick={() => select(skill)}
              >
                <strong>{skill.name}</strong>
                <StateLabel skill={skill} />
              </button>
              {expandable && (
                <button
                  className="skill-fold"
                  aria-label={
                    (folded.has(skill.id) ? "Expand " : "Collapse ") +
                    skill.name
                  }
                  aria-expanded={!folded.has(skill.id)}
                  onClick={() => toggle(skill)}
                >
                  {folded.has(skill.id) ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronUp size={16} />
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
