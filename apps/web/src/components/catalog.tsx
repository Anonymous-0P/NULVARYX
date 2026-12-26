"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import {
  api,
  usePaths,
  useData,
  useProgress,
  useMe,
  type Summary,
  type Course,
  type Person,
  errorText,
  duration,
} from "@/lib/api";
import { PathArt, PathList } from "./paths";

function Lessons({
  items,
  completed,
}: {
  items: Summary[];
  completed: Set<string>;
}) {
  return (
    <div className="lesson-list">
      {items.map((l, i) => (
        <Link key={l.id} href={"/learn/" + l.id}>
          <span className={"order " + (completed.has(l.id) ? "done" : "")}>
            {completed.has(l.id) ? (
              <Check size={17} />
            ) : (
              String(i + 1).padStart(2, "0")
            )}
          </span>
          <div>
            <strong>{l.title}</strong>
            <p>{l.minutes} min · Exercise and check</p>
          </div>
          <ChevronRight size={16} />
        </Link>
      ))}
    </div>
  );
}

export function Paths() {
  return (
    <div className="wrap page">
      <div className="intro">
        <div className="eyebrow">NULVARYX Academy</div>
        <h1>Learning paths</h1>
        <p>
          Choose a starting point. Explore lessons for free and keep your
          completed work when you change direction.
        </p>
      </div>
      <PathList />
      <section className="explore">
        <div className="explore-item">
          <ShieldCheck />
          <div>
            <h3>Get a recommendation</h3>
            <p>
              Tell us what you already know and try a short placement check.
            </p>
            <GetStarted />
          </div>
        </div>
        <div className="explore-item">
          <Search />
          <div>
            <h3>Looking for one topic?</h3>
            <p>Search all published lessons by subject or course title.</p>
            <Link className="text-link" href="/academy">
              Browse the Academy <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
export function GetStarted() {
  const { data: me } = useMe();
  return (
    <Link className="text-link" href={me ? "/onboarding" : "/register"}>
      Personalize my path <ArrowRight size={15} />
    </Link>
  );
}

export function Details({ id }: { id: string }) {
  const paths = usePaths();
  const { data: user } = useMe();
  const progress = useProgress(user);
  const cache = useQueryClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const completed = new Set(
    progress.data?.records
      .filter((r) => r.completed_at)
      .map((r) => r.lesson_id),
  );
  if (paths.error)
    return (
      <Problem text={errorText(paths.error)} retry={() => paths.refetch()} />
    );
  if (!paths.data) return <Loading />;
  const path = paths.data.find((p) => p.id === id);
  if (!path)
    return (
      <div className="wrap page">
        <h1>Path unavailable</h1>
        <Link className="text-link mt-4" href="/paths">
          Choose another path
        </Link>
      </div>
    );
  const active = user?.path_id === id;
  const next = path.lessons.find((l) => !completed.has(l.id));
  async function start() {
    if (!user) {
      router.push("/register?path=" + id);
      return;
    }
    if (!progress.data?.profile) {
      router.push("/onboarding?path=" + id);
      return;
    }
    if (active) {
      router.push("/dashboard");
      return;
    }
    setBusy(true);
    try {
      const me = await api<Person>("users/me/profile", "PUT", {
        ...progress.data.profile,
        path_id: id,
      });
      cache.setQueryData(["users/me", ""], me);
      await cache.invalidateQueries({ queryKey: ["progress"] });
      router.push("/dashboard");
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  return (
    <div className="wrap page">
      <Link href="/paths" className="text-link">
        <ArrowLeft size={15} />
        Learning paths
      </Link>
      <section className={"panel path-card path-lead " + id}>
        <PathArt id={id} />
        <div className="intro">
          <div className="eyebrow">
            Beginner · {path.lessons.length} modules · {duration(path)} min
          </div>
          <h1>{path.title}</h1>
          <p>{path.description}</p>
          <div className="actions">
            <Button
              onClick={start}
              disabled={busy || (!!user && progress.isPending)}
            >
              {active
                ? "View dashboard"
                : user?.path_id
                  ? "Switch to this path"
                  : "Start this path"}
              <ArrowRight size={16} />
            </Button>
            <Button variant="secondary" asChild>
              <Link href={"/learn/" + (next ?? path.lessons[0]).id}>
                {next ? "Open lesson" : "Review path"}
              </Link>
            </Button>
          </div>
          {error && <Problem text={error} />}
        </div>
      </section>
      <div className="catalog-block">
        <div>
          <h2>Curriculum</h2>
          <p>
            Read each lesson, try the exercise and pass its knowledge check.
          </p>
        </div>
        <Lessons items={path.lessons} completed={completed} />
      </div>
    </div>
  );
}
export function Academy() {
  const [filter, setFilter] = useState("");
  const courses = useData<Course[]>("courses");
  const { data: me } = useMe();
  const { data } = useProgress(me);
  const done = new Set(
    data?.records.filter((r) => r.completed_at).map((r) => r.lesson_id),
  );
  const matches = courses.data
    ?.map((c) => ({
      ...c,
      lessons: c.lessons.filter((l) =>
        (c.title + " " + l.title)
          .toLowerCase()
          .includes(filter.toLowerCase().trim()),
      ),
    }))
    .filter((c) => c.lessons.length);
  return (
    <div className="wrap page">
      <div className="intro">
        <div className="eyebrow">NULVARYX Academy</div>
        <h1>Course catalog</h1>
        <p>
          Explore published courses by topic or follow a guided{" "}
          <Link href="/paths" className="text-link">
            learning path <ArrowRight size={16} />
          </Link>
        </p>
      </div>
      <label className="search-field catalog-search">
        <Search size={17} />
        <input
          aria-label="Search courses and lessons"
          placeholder="Search courses and lessons…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {courses.error ? (
        <Problem
          text={errorText(courses.error)}
          retry={() => courses.refetch()}
        />
      ) : !matches ? (
        <Loading />
      ) : matches.length ? (
        matches.map((c) => (
          <section className="catalog-block" key={c.id}>
            <div>
              <span className="eyebrow">Level {c.level}</span>
              <h2>{c.title}</h2>
              <p>
                {duration(c)} min · {c.lessons.length} lesson
                {c.lessons.length === 1 ? "" : "s"}
              </p>
            </div>
            <Lessons items={c.lessons} completed={done} />
          </section>
        ))
      ) : (
        <p className="empty">No matching courses. Try “network” or “access”.</p>
      )}
    </div>
  );
}
const careers = [
  [
    "Security generalist",
    "Build a baseline across devices, networks and identity. A generalist reviews permissions, documents system behavior and helps colleagues resolve everyday security questions.",
    "Draw the path from a browser to a service. Explain the address lookup, connection and access decision in everyday language.",
    "Where does the decision to share a file belong?",
  ],
  [
    "SOC analyst",
    "Review alerts in a security operations center. Compare records across devices, assess potential impact and escalate incidents with clear evidence.",
    "Create a UTC timeline from the synthetic sign-in records. Hand off the facts, open questions and next owner.",
    "Which observation would change your confidence in a sign-in alert?",
  ],
  [
    "Security assessor",
    "Work within written authorization to review controls and communicate gaps. Compare a design to its requirements and propose verifiable fixes.",
    "Draw a trust boundary, document a permission mismatch and write acceptance checks for the corrected policy.",
    "How would you respond if a client asked you to go beyond the agreed scope?",
  ],
];
export function Careers() {
  const [index, setIndex] = useState(0);
  const paths = usePaths();
  if (paths.error)
    return (
      <Problem text={errorText(paths.error)} retry={() => paths.refetch()} />
    );
  const path = paths.data?.[index];
  const [title, body, work, question] = careers[index];
  return (
    <div className="wrap page">
      <div className="intro">
        <div className="eyebrow">NULVARYX Careers</div>
        <h1>Explore security roles</h1>
        <p>
          Try the kind of decisions each role makes. These short paths introduce
          a field and do not confer professional certification.
        </p>
      </div>
      <div className="career-layout">
        <div className="career-select">
          {careers.map(([name], i) => (
            <button
              key={name}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              {name}
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
        <section className="stack">
          <h2>{title}</h2>
          <p>{body}</p>
          <h3>Portfolio exercise</h3>
          <p>{work}</p>
          <h3>Interview practice</h3>
          <p>{question}</p>
          {path ? (
            <div className="panel unit">
              <div className="eyebrow">
                Suggested start · {duration(path)} min
              </div>
              <h3 className="mt-3">{path.title}</h3>
              <p>{path.lessons.map((l) => l.title).join(" → ")}</p>
              <Link className="text-link" href={"/paths/" + path.id}>
                Explore this path <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <Loading />
          )}
        </section>
      </div>
    </div>
  );
}
