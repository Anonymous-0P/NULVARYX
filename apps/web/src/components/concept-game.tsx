"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Check,
  CopyCheck,
  Gauge,
  GitFork,
  Layers,
  Lightbulb,
  ListOrdered,
  Minus,
  Plus,
  RotateCcw,
  Star,
  Undo2,
} from "lucide-react";
import { Button, Problem } from "@shared/ui/primitives";
import { api, errorText, type GameBoard } from "@/lib/api";

const types = {
  match: { Icon: GitFork, name: "Match" },
  order: { Icon: ListOrdered, name: "Sequence" },
  sort: { Icon: Layers, name: "Sort" },
  collect: { Icon: CopyCheck, name: "Select" },
  dial: { Icon: Gauge, name: "Dial" },
};

function jump(index: number) {
  const heading = document.getElementById("concept-" + index);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: "start" });
}

export function GameTrail({
  lessonId,
  games,
  stars,
  guest,
}: {
  lessonId: string;
  games: GameBoard[];
  stars: Set<string>;
  guest: boolean;
}) {
  const next = games.findIndex((g) => !stars.has(g.id));
  const destination = next === -1 ? games.length : next;
  const firstOpen = useRef(destination);
  useEffect(() => {
    if (location.hash === "#games") jump(firstOpen.current);
  }, []);
  if (!games.length) return null;
  return (
    <div className="game-trail">
      <div className="game-tally" role="status">
        <span className="star-track">
          {games.map((game) => (
            <Star
              key={game.id}
              size={17}
              className={stars.has(game.id) ? "lit" : ""}
            />
          ))}
        </span>
        <strong>
          {stars.size} of {games.length} stars
        </strong>
        <span>
          {guest ? (
            <Link href={"/login?lesson=" + lessonId}>
              Sign in to save stars
            </Link>
          ) : next === -1 ? (
            "All games solved"
          ) : (
            "One per concept"
          )}
        </span>
      </div>
      <button className="text-link" onClick={() => jump(destination)}>
        {next === -1
          ? "Guided exercise"
          : stars.size
            ? "Continue games"
            : "Play along"}
        <ArrowDown size={14} />
      </button>
    </div>
  );
}

type Feedback = { solved: boolean; awarded: boolean; feedback: string };
type BoardProps = {
  game: GameBoard;
  moves: number[];
  order: number[];
  change: (moves: number[]) => void;
};

function Dial({ game, moves, change }: BoardProps) {
  const dial = game.dial!;
  const current = moves[0] ?? dial.min;
  return (
    <div className="game-dial">
      <div>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Decrease by one"
          disabled={current === dial.min}
          onClick={() => change([current - 1])}
        >
          <Minus size={17} />
        </Button>
        <span className="game-gauge">
          <svg viewBox="0 0 140 86" aria-hidden="true">
            {Array.from({ length: 31 }, (_, i) => (
              <line
                key={i}
                transform={"rotate(" + (i * 6 - 90) + " 70 72)"}
                x1={70}
                x2={70}
                y1={6}
                y2={i % 5 === 0 ? 19 : 13}
                strokeWidth={3}
                strokeLinecap="round"
                stroke={
                  i / 30 <= (current - dial.min) / (dial.max - dial.min)
                    ? "var(--brand)"
                    : "var(--strong)"
                }
              />
            ))}
          </svg>
          <b>{current}</b> {dial.unit}
        </span>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Increase by one"
          disabled={current === dial.max}
          onClick={() => change([current + 1])}
        >
          <Plus size={17} />
        </Button>
      </div>
      <input
        aria-label={game.title}
        aria-valuetext={current + " " + dial.unit}
        type="range"
        min={dial.min}
        max={dial.max}
        value={current}
        onChange={(e) => change([e.currentTarget.valueAsNumber])}
      />
      <div>
        <span>{dial.min}</span>
        <span>{dial.max}</span>
      </div>
    </div>
  );
}

function Collect({ game, moves, change, order }: BoardProps) {
  return (
    <div className="game-grid">
      {order.map((i) => {
        const active = moves.includes(i);
        return (
          <button
            key={i}
            className="game-tile"
            aria-pressed={active}
            onClick={() =>
              change(active ? moves.filter((m) => m !== i) : [...moves, i])
            }
          >
            <span className="game-box">{active && <Check size={14} />}</span>
            {game.items[i]}
          </button>
        );
      })}
    </div>
  );
}

function Sequence({ game, moves, order, change }: BoardProps) {
  const { items, slots, kind } = game;
  const complete = moves.length === items.length;
  const sorting = kind === "sort";
  const choices = sorting ? slots : items;
  const step = moves.length;
  return (
    <>
      <ol className={"game-lanes " + (kind === "order" ? "game-timeline" : "")}>
        {items.map((_, i) => {
          const label =
            kind === "match"
              ? slots[i]
              : sorting
                ? items[i]
                : "Step " + (i + 1);
          const value = choices[moves[i]];
          return (
            <li
              key={i}
              aria-current={step === i ? "step" : undefined}
              className={value ? "placed" : undefined}
            >
              <span className="game-marker" aria-hidden="true">
                {i + 1}
              </span>
              {kind !== "order" && (
                <>
                  <span>{label}</span>
                  <ArrowRight size={14} />
                </>
              )}
              <strong>{value ?? (step === i ? "Choose below" : "—")}</strong>
            </li>
          );
        })}
      </ol>
      <div className="sr-only" role="status">
        {complete
          ? "Board filled. Check your work."
          : "Choose for " +
            (sorting ? items[step] : (slots[step] ?? "step " + (step + 1)))}
      </div>
      <div className="game-bank">
        {order.map((i) => {
          const used = !sorting && moves.includes(i);
          return (
            <button
              key={i}
              className="game-tile"
              aria-disabled={used || complete}
              onClick={() => {
                if (!used && !complete) change([...moves, i]);
              }}
            >
              {used && <Check size={14} />}
              {choices[i]}
            </button>
          );
        })}
      </div>
    </>
  );
}

function initialOrder(game: GameBoard) {
  return (game.kind === "sort" ? game.slots : game.items).map((_, i) => i);
}

function shuffle(values: number[]) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ConceptGame({
  lessonId,
  game,
  index,
  count,
  guest,
  earned,
  onSolve,
}: {
  lessonId: string;
  game: GameBoard;
  index: number;
  count: number;
  guest: boolean;
  earned: boolean;
  onSolve: () => void;
}) {
  const [moves, setMoves] = useState<number[]>([]);
  const [order, setOrder] = useState(() => initialOrder(game));
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(!earned);
  const title = useRef<HTMLHeadingElement>(null);
  const { Icon, name } = types[game.kind];
  const { kind } = game;
  const Board =
    kind === "dial" ? Dial : kind === "collect" ? Collect : Sequence;
  const complete =
    kind === "dial" ||
    (kind === "collect"
      ? moves.length > 0 && moves.length < game.items.length
      : moves.length === game.items.length);

  function change(next: number[]) {
    setFeedback(undefined);
    setError("");
    setMoves(next);
  }
  function replay() {
    change([]);
    setOrder(shuffle(order));
    setPlaying(true);
    title.current?.focus();
  }
  async function check() {
    if (pending || !complete) return;
    setPending(true);
    setError("");
    try {
      const result = await api<Feedback>(
        "lessons/" + lessonId + "/games/" + game.id,
        "POST",
        {
          moves: game.dial ? [moves[0] ?? game.dial.min] : moves,
          save: !guest,
        },
      );
      setFeedback(result);
      if (result.solved) {
        setPlaying(false);
        onSolve();
        title.current?.focus();
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="concept-game" aria-labelledby={"game-" + game.id}>
      <header>
        <span className="game-symbol">
          <Icon size={19} />
        </span>
        <div>
          <div className="game-meta">
            Game {index + 1} / {count} · {name} · Educational model
          </div>
          <h3 id={"game-" + game.id} ref={title} tabIndex={-1}>
            {game.title}
          </h3>
        </div>
        <Star
          size={21}
          aria-label={earned ? "Star earned" : "Star available"}
          className={earned ? "lit" : ""}
        />
      </header>
      {playing && (
        <>
          <p>{game.instruction}</p>
          <fieldset disabled={pending} aria-label={name + " board"}>
            <Board game={game} order={order} moves={moves} change={change} />
          </fieldset>
        </>
      )}
      <div role="status" aria-live="polite">
        {feedback && (
          <div className={"game-feedback" + (feedback.solved ? " won" : "")}>
            {feedback.solved ? (
              <Star size={18} className="lit" />
            ) : (
              <Lightbulb size={18} />
            )}
            <p>
              <strong>
                {feedback.solved
                  ? guest
                    ? "Practice star earned."
                    : feedback.awarded
                      ? "Star earned!"
                      : "Solved again."
                  : "Try again."}
              </strong>{" "}
              {feedback.feedback}
            </p>
          </div>
        )}
      </div>
      {error && <Problem text={error} />}
      <footer>
        {playing ? (
          <>
            {kind === "collect" || kind === "dial" ? (
              <Button
                size="small"
                variant="ghost"
                disabled={!moves.length || pending}
                onClick={() => change([])}
              >
                <RotateCcw size={15} />
                Reset
              </Button>
            ) : (
              <Button
                size="small"
                variant="ghost"
                disabled={!moves.length || pending}
                onClick={() => change(moves.slice(0, -1))}
              >
                <Undo2 size={15} />
                Undo
              </Button>
            )}
            <Button
              size="small"
              disabled={pending || !complete}
              onClick={check}
            >
              {pending ? "Checking…" : "Check game"}
              <ArrowRight size={14} />
            </Button>
          </>
        ) : (
          <>
            <Button size="small" variant="ghost" onClick={replay}>
              <RotateCcw size={14} />
              Play again
            </Button>
            <Button
              size="small"
              variant="secondary"
              onClick={() => jump(index + 1)}
            >
              {index + 1 === count ? "Guided exercise" : "Next concept"}
              <ArrowDown size={14} />
            </Button>
          </>
        )}
      </footer>
    </section>
  );
}
