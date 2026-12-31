"use client";
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ChevronRight,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  ExternalLink,
  Focus,
  Lightbulb,
  NotebookPen,
  PanelLeft,
  Search,
  Trophy,
  X,
} from "lucide-react";
import { Simulator } from "./simulator";
import { DNSModel } from "./dns-model";
import { ConceptGame, GameTrail } from "./concept-game";
import {
  useMe,
  usePaths,
  useProgress,
  useData,
  api,
  errorText,
  type Lesson,
  type Path,
  type Progress,
  type Person,
} from "@/lib/api";
import { Button, Problem, Loading } from "@shared/ui/primitives";

type Grade = {
  total: number;
  score: number;
  hints: Record<string, string>;
  awarded: number;
};
function Checkpoint({
  lesson,
  user,
  complete,
  next,
  onComplete,
}: {
  lesson: Lesson;
  user?: Person | null;
  complete: boolean;
  next?: string;
  onComplete: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [grade, setGrade] = useState<Grade>();
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await api<Grade>(
        "quizzes/" + lesson.id + "/attempts",
        "POST",
        { answers },
      );
      setGrade(result);
      onComplete();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="checkpoint">
      <div className="split">
        <h2>Knowledge check</h2>
        {complete && (
          <span className="passed">
            <CheckCircle2 size={16} />
            Passed
          </span>
        )}
      </div>
      <p>
        Answer all {lesson.questions.length} questions correctly to complete the
        lesson. You can try again.
      </p>
      {user ? (
        <form className="stack" onSubmit={submit}>
          {lesson.questions.map((q, i) => (
            <fieldset key={q.id} disabled={pending}>
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              {q.options.map((o) => (
                <label
                  key={o.id}
                  className={
                    "choice " + (answers[q.id] === o.id ? "selected" : "")
                  }
                >
                  <input
                    type="radio"
                    name={q.id}
                    value={o.id}
                    checked={answers[q.id] === o.id}
                    required
                    onChange={() => {
                      setGrade(undefined);
                      setAnswers({ ...answers, [q.id]: o.id });
                    }}
                  />
                  {o.label}
                </label>
              ))}
              {grade?.hints[q.id] && (
                <div className="hint">
                  <Lightbulb size={16} /> {grade.hints[q.id]}
                </div>
              )}
            </fieldset>
          ))}
          {error && <Problem text={error} />}
          {grade && (
            <div role="status" className="notice">
              {grade.score === grade.total ? (
                <>
                  <Trophy size={18} />
                  Lesson complete · {grade.score}/{grade.total}
                  {grade.awarded > 0 ? " · +100 XP" : ""}
                </>
              ) : (
                <>
                  {grade.score}/{grade.total} correct. Review the hints and try
                  again.
                </>
              )}
            </div>
          )}
          <div className="actions">
            <Button disabled={pending} type="submit">
              {pending ? "Checking…" : grade ? "Check again" : "Check answers"}
            </Button>
            {complete && (
              <Button variant="secondary" asChild>
                <Link href={next ? "/learn/" + next : "/dashboard"}>
                  {next ? "Next lesson" : "View dashboard"}
                  <ArrowRight size={16} />
                </Link>
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="stack">
          <p>Sign in to take the check and save your result.</p>
          <div className="actions">
            <Button asChild>
              <Link href="/register">
                Create free account <ArrowRight size={16} />
              </Link>
            </Button>
            <Link href="/login" className="text-link">
              Log in
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}

type Changes = {
  note?: string;
  bookmark?: boolean;
  step?: number;
  simulation?: NonNullable<Progress["records"][number]["simulation"]>;
};
function Reader({
  lesson,
  user,
  path,
  data,
}: {
  lesson: Lesson;
  user: Person | null;
  path: Path;
  data?: Progress;
}) {
  const { id, content } = lesson;
  const [earned, setEarned] = useState<string[]>([]);
  const stars = new Set([
    ...(data?.stars.filter((s) => s.lesson_id === id).map((s) => s.game) ?? []),
    ...earned,
  ]);
  const query = useQueryClient();
  const [focus, setFocus] = useState(false);
  const [panel, setPanel] = useState<"course" | "tools" | null>(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState(user ? "Notes" : "Glossary");
  const [note, setNote] = useState(data?.notes[id] ?? "");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [marked, setMarked] = useState(data?.bookmarks.includes(id) ?? false);
  const queue = useRef(Promise.resolve());
  const dirtyNote = useRef<string | null>(null);
  const failed = useRef<Changes>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(false);
  const record = data?.records.find((r) => r.lesson_id === id);
  const done = new Set(
    data?.records.filter((r) => r.completed_at).map((r) => r.lesson_id),
  );
  const point = path.lessons.findIndex((l) => l.id === id);
  const next = path.lessons[point + 1];
  const previous = path.lessons[point - 1];
  const total = path.lessons.filter((l) => done.has(l.id)).length;
  const refresh = useCallback(
    () => query.invalidateQueries({ queryKey: ["progress"] }),
    [query],
  );
  const save = useCallback(
    (patch: Changes) => {
      if (!user) return;
      if (mounted.current) setSaved("Saving…");
      const work = queue.current.then(async () => {
        try {
          await api("lessons/" + id + "/state", "PUT", patch);
          if (patch.note !== undefined && patch.note === dirtyNote.current)
            dirtyNote.current = null;
          if (mounted.current && patch.bookmark !== undefined)
            setMarked(patch.bookmark);
          for (const key of Object.keys(patch) as (keyof Changes)[])
            delete failed.current[key];
          if (mounted.current && !Object.keys(failed.current).length)
            setError("");
        } catch (e) {
          failed.current = { ...failed.current, ...patch };
          if (mounted.current) {
            setError(errorText(e));
            setSaved("Unsaved");
          }
          return;
        }
        await refresh();
        if (mounted.current && work === queue.current)
          setSaved(
            Object.keys(failed.current).length
              ? "Unsaved"
              : dirtyNote.current === null
                ? "Saved"
                : "Editing…",
          );
      });
      queue.current = work;
    },
    [id, refresh, user],
  );
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (dirtyNote.current !== null) save({ note: dirtyNote.current });
  }, [save]);
  useEffect(() => {
    mounted.current = true;
    const open = setTimeout(() => save({}), 100);
    function leave() {
      flush();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPanel(null);
        setFocus(false);
      }
    }
    window.addEventListener("pagehide", leave);
    window.addEventListener("keydown", escape);
    return () => {
      mounted.current = false;
      clearTimeout(open);
      flush();
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("keydown", escape);
    };
  }, [save, flush]);
  const filtered = path.lessons.filter((l) =>
    l.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <div className={"reader " + (focus ? "focus-mode" : "")}>
      <div className="reader-bar">
        <div className="row">
          <Link
            href={user ? "/dashboard" : "/paths/" + path.id}
            className="row"
          >
            <ArrowLeft size={16} />
            {user ? "Dashboard" : "Path"}
          </Link>
          <ChevronRight className="crumb" size={14} />
          <span className="crumb">{path.title}</span>
        </div>
        <div className="row">
          {user && (
            <>
              <span className="sync-status">{saved}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={marked ? "Remove bookmark" : "Bookmark lesson"}
                aria-pressed={marked}
                onClick={() => save({ bookmark: !marked })}
              >
                {marked ? <BookmarkCheck /> : <Bookmark />}
              </Button>
            </>
          )}
          <Button
            className="panel-toggle"
            variant="ghost"
            size="icon"
            aria-label="Lesson tools"
            onClick={() => setPanel("tools")}
          >
            <NotebookPen />
          </Button>
          <Button
            className="course-toggle"
            variant="ghost"
            size="icon"
            aria-label="Curriculum"
            onClick={() => setPanel("course")}
          >
            <PanelLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={focus ? "Exit focus mode" : "Focus mode"}
            title="Focus mode"
            onClick={() => setFocus(!focus)}
          >
            {focus ? <X /> : <Focus />}
          </Button>
        </div>
      </div>
      {error && (
        <Problem
          text={"Could not save. " + error}
          retry={() => {
            setError("");
            save({
              ...failed.current,
              ...(dirtyNote.current !== null
                ? { note: dirtyNote.current }
                : {}),
            });
          }}
        />
      )}
      <div className="reader-columns">
        {panel && (
          <button
            className="overlay panel-bg"
            onClick={() => setPanel(null)}
            aria-label="Close panel"
          />
        )}
        <aside
          className={"outline-panel " + (panel === "course" ? "drawer" : "")}
        >
          <div className="split">
            <div className="eyebrow">Curriculum</div>
            <button
              className="drawer-close"
              aria-label="Close curriculum"
              onClick={() => setPanel(null)}
            >
              <X />
            </button>
          </div>
          <h3>{path.title}</h3>
          <p className="fine">
            {total} of {path.lessons.length} lessons completed
          </p>
          <progress
            value={total}
            max={path.lessons.length}
            aria-label="Path completion"
          />
          <label className="search-field">
            <Search size={16} />
            <input
              value={search}
              placeholder="Search lessons"
              aria-label="Search lessons"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <nav aria-label="Lesson list">
            {filtered.map((l) => (
              <Link
                href={"/learn/" + l.id}
                key={l.id}
                aria-current={l.id === id ? "page" : undefined}
                onClick={() => setPanel(null)}
              >
                {done.has(l.id) ? (
                  <CheckCircle2 size={16} className="success" />
                ) : l.id === id ? (
                  <BookOpen size={16} />
                ) : (
                  <Circle size={16} />
                )}
                <span>
                  {l.title}
                  <small>
                    {l.minutes} min
                    {data && data.game_counts[l.id] > 0 && (
                      <>
                        {" "}
                        ·{" "}
                        {l.id === id
                          ? stars.size
                          : data.stars.filter((s) => s.lesson_id === l.id)
                              .length}
                        /{data.game_counts[l.id]} stars
                      </>
                    )}
                  </small>
                </span>
              </Link>
            ))}
            {filtered.length === 0 && <p>No lessons found.</p>}
          </nav>
          <Link className="text-link" href="/academy">
            Browse all courses <ArrowRight size={14} />
          </Link>
        </aside>
        <article className="lesson">
          <div className="lesson-tags">
            <span className="eyebrow">
              Lesson {String(point + 1).padStart(2, "0")}
            </span>
            <Clock3 size={15} />
            {lesson.minutes} min
          </div>
          <h1>{lesson.title}</h1>
          <p className="lead">{content.objective}</p>
          <p className="fine">{content.prerequisite}</p>
          <GameTrail
            lessonId={id}
            games={lesson.games}
            stars={stars}
            guest={!user}
          />
          {content.visual === "dns" && (
            <DNSModel
              initial={
                record?.simulation && "model" in record.simulation
                  ? record.simulation
                  : undefined
              }
              onChange={(simulation) => save({ simulation })}
            />
          )}
          {content.visual === "tcp" && (
            <Simulator
              initial={record?.step ?? 0}
              parameters={
                record?.simulation && "client" in record.simulation
                  ? record.simulation
                  : undefined
              }
              onStep={(step, simulation) => save({ step, simulation })}
            />
          )}
          {content.sections.map((s, i) => (
            <section className="reading-section" key={s.heading}>
              <h2 id={"concept-" + i} tabIndex={-1}>
                {s.heading}
              </h2>
              <p>{s.text}</p>
              {lesson.games[i]?.section === s.heading && (
                <ConceptGame
                  lessonId={id}
                  game={lesson.games[i]}
                  index={i}
                  count={lesson.games.length}
                  guest={!user}
                  earned={stars.has(lesson.games[i].id)}
                  onSolve={() => {
                    setEarned((previous) =>
                      previous.includes(lesson.games[i].id)
                        ? previous
                        : [...previous, lesson.games[i].id],
                    );
                    if (user) void refresh();
                  }}
                />
              )}
            </section>
          ))}
          <div
            className="practice"
            id={"concept-" + content.sections.length}
            tabIndex={-1}
          >
            <strong className="row">
              <Check size={16} />
              Guided exercise
            </strong>
            <p>{content.practice}</p>
            <details>
              <summary>Show hint</summary>
              <p>{content.hint}</p>
            </details>
          </div>
          <Checkpoint
            lesson={lesson}
            user={user}
            next={next?.id}
            complete={done.has(id)}
            onComplete={refresh}
          />
          <a
            className="text-link reference"
            target="_blank"
            rel="noreferrer"
            href={content.reference.url}
          >
            {content.reference.name}
            <ExternalLink size={14} />
          </a>
          <div className="split paging">
            {previous ? (
              <Link className="text-link" href={"/learn/" + previous.id}>
                <ArrowLeft size={15} />
                Previous lesson
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link className="text-link" href={"/learn/" + next.id}>
                Next lesson
                <ArrowRight size={15} />
              </Link>
            ) : (
              <Link className="text-link" href="/paths">
                All paths <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </article>
        <aside className={"tools-panel " + (panel === "tools" ? "drawer" : "")}>
          <div className="split">
            <div className="eyebrow">Lesson tools</div>
            <button
              className="drawer-close"
              aria-label="Close tools"
              onClick={() => setPanel(null)}
            >
              <X />
            </button>
          </div>
          <div className="tab-list">
            {["Notes", "Glossary", "Hint"].map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "Notes" ? (
            user ? (
              <div className="notes">
                <textarea
                  aria-label="Personal notes"
                  value={note}
                  maxLength={5000}
                  placeholder="Write a private note…"
                  onBlur={flush}
                  onChange={(e) => {
                    const text = e.target.value;
                    setNote(text);
                    setSaved("Editing…");
                    dirtyNote.current = text;
                    clearTimeout(timer.current);
                    timer.current = setTimeout(flush, 520);
                  }}
                />
                <div className="split fine">
                  <span aria-live="polite">{saved || "Private notes"}</span>
                  <span>{note.length} / 5000</span>
                </div>
              </div>
            ) : (
              <Link className="text-link" href="/login">
                Sign in to take notes <ArrowRight size={15} />
              </Link>
            )
          ) : tab === "Hint" ? (
            <p>{content.hint}</p>
          ) : (
            <dl>
              {Object.entries(content.terms).map(([term, meaning]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="disabled-feature">
            <strong>NULVARYX Mentor</strong>
            <p>
              Offline. A local model and an approved course index are required.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function Workspace({ id }: { id: string }) {
  const me = useMe();
  const state = useProgress(me.data);
  const paths = usePaths();
  const lesson = useData<Lesson>("lessons/" + encodeURIComponent(id));
  const error = me.error || state.error || paths.error || lesson.error;
  if (error)
    return (
      <div className="wrap page">
        <Problem
          text={errorText(error)}
          retry={() => {
            paths.refetch();
            lesson.refetch();
            me.refetch();
            if (me.data) state.refetch();
          }}
        />
        <Link href="/academy" className="text-link mt-4">
          Back to Academy
        </Link>
      </div>
    );
  if (!paths.data || !lesson.data || me.isPending || (me.data && !state.data))
    return <Loading label="Preparing lesson…" />;
  const choices = paths.data.filter((p) => p.lessons.some((l) => l.id === id));
  const path = choices.find((p) => p.id === me.data?.path_id) ?? choices[0];
  if (!path) return <Problem text="This lesson is unavailable." />;
  return (
    <Reader
      key={id + ":" + (me.data?.id ?? "guest")}
      user={me.data ?? null}
      path={path}
      lesson={lesson.data}
      data={state.data}
    />
  );
}
