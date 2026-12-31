"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronRight,
  GitFork,
  List,
  Search,
  Star,
  Waypoints,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import { Protected } from "@/components/auth";
import { api, errorText } from "@/lib/api";
import { SkillMap, StateLabel, status, type Skill } from "./map";

type Tree = { items: Skill[]; recommended_id: string | null };

function Details({
  skills,
  current,
  show,
  onReturn,
}: {
  skills: Skill[];
  current: Skill;
  show: (skill: Skill) => void;
  onReturn: () => void;
}) {
  const previous = skills.find((s) => s.id === current.previous_id);
  const next = skills.filter((s) => s.previous_id === current.id);
  const course = skills.filter((s) => s.course_id === current.course_id);
  const passed = course.filter((s) => s.completed_at).length;
  const href = "/learn/" + current.id;
  return (
    <>
      <span className="fine">
        {current.course} · Level {current.level}
      </span>
      <h2 id="skill-heading">{current.name}</h2>
      <p>{current.objective}</p>
      <div className="skill-lesson">
        <strong>{current.title}</strong>
        <p className="fine">
          {current.minutes} min · {current.prerequisite}
        </p>
        <Button asChild>
          <Link href={href}>
            {current.completed_at
              ? "Review lesson"
              : current.started
                ? "Resume lesson"
                : "Start lesson"}{" "}
            <ArrowRight size={15} />
          </Link>
        </Button>
      </div>
      <dl className="skill-facts">
        <div className="split">
          <dt>Knowledge check</dt>
          <dd>
            {current.completed_at ? (
              <time className="success" dateTime={current.completed_at}>
                Passed{" "}
                {new Date(current.completed_at).toISOString().slice(0, 10)} UTC
              </time>
            ) : (
              "Not yet passed"
            )}
          </dd>
        </div>
        {current.games > 0 && (
          <div className="split">
            <dt>
              <Link className="text-link" href={href + "#games"}>
                Practice games <ArrowRight size={14} />
              </Link>
            </dt>
            <dd className="row">
              <Star size={14} />
              {current.stars} / {current.games} stars
            </dd>
          </div>
        )}
        <div className="split">
          <dt>Course progress</dt>
          <dd>
            {passed} / {course.length} ·{" "}
            {Math.round((passed * 100) / course.length)}%
          </dd>
        </div>
      </dl>
      {[
        { title: "Background", nodes: previous ? [previous] : [] },
        { title: "Builds on this", nodes: next },
      ].map(
        ({ title, nodes }) =>
          nodes.length > 0 && (
            <div key={title} className="skill-connections">
              <h3>{title}</h3>
              {nodes.map((s) => (
                <button key={s.id} className="split" onClick={() => show(s)}>
                  {s.name}
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          ),
      )}
      <button className="text-link skill-return" onClick={onReturn}>
        Back to skills
      </button>
    </>
  );
}

function Explorer({ data }: { data: Tree }) {
  const { items, recommended_id } = data;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [progress, setProgress] = useState("");
  const [selected, setSelected] = useState(recommended_id);
  const [map, setMap] = useState(
    () => !window.matchMedia("(max-width: 760px)").matches,
  );
  const [revision, setRevision] = useState(0);
  const details = useRef<HTMLElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const needle = search.trim().toLowerCase();
  const filtered = items.filter(
    (s) =>
      (!category || s.course_id === category) &&
      (!progress || status(s) === progress) &&
      [s.title, s.name, s.objective, s.course].some((text) =>
        text.toLowerCase().includes(needle),
      ),
  );
  const current = filtered.find((s) => s.id === selected) ?? filtered[0];
  const suggested = items.find((s) => s.id === recommended_id);
  const courses = new Map(items.map((s) => [s.course_id, s.course]));
  const passed = items.filter((s) => s.completed_at).length;
  function clear() {
    setSearch("");
    setCategory("");
    setProgress("");
  }
  function select(skill: Skill) {
    setSelected(skill.id);
    if (window.matchMedia("(max-width: 1020px)").matches)
      details.current?.focus();
  }
  function reveal(skill: Skill) {
    if (!filtered.includes(skill)) clear();
    setRevision((v) => v + 1);
    select(skill);
    requestAnimationFrame(() => details.current?.focus());
  }
  if (!items.length)
    return (
      <p className="empty">Skills will appear when lessons are published.</p>
    );
  return (
    <>
      <div className="split skill-intro">
        <p>
          Follow the connections in any order. Pass a lesson’s knowledge check
          to complete its skill.
        </p>
        <div>
          <div className="split fine">
            {passed} of {items.length} skills complete{" "}
            <strong>{Math.round((passed * 100) / items.length)}%</strong>
          </div>
          <progress
            max={items.length}
            value={passed}
            aria-label="Completed skills"
          />
        </div>
      </div>
      <div className="skill-filters">
        <label className="search-field">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search skills"
            placeholder="Search skills"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          <select
            aria-label="Course"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All courses</option>
            {Array.from(courses, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <select
            aria-label="Progress"
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
          >
            <option value="">All progress</option>
            {["Ready", "In progress", "Completed"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <div className="skill-switch" role="group" aria-label="Skill view">
          <Button
            size="small"
            variant="ghost"
            aria-pressed={map}
            onClick={() => setMap(true)}
          >
            <GitFork size={16} />
            Map
          </Button>
          <Button
            size="small"
            variant="ghost"
            aria-pressed={!map}
            onClick={() => setMap(false)}
          >
            <List size={16} />
            List
          </Button>
        </div>
      </div>
      <div className="split skill-caption">
        <div className="row">
          <span role="status" className="fine">
            {filtered.length} {filtered.length === 1 ? "match" : "matches"}
          </span>
          {(category || progress || search) && (
            <button className="text-link" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
        {suggested && (
          <button className="text-link" onClick={() => reveal(suggested)}>
            <Waypoints size={16} />
            Suggested next · {suggested.name}
            <ArrowRight size={14} />
          </button>
        )}
      </div>
      {current ? (
        <div className="skill-layout">
          <div ref={results}>
            {map ? (
              <SkillMap
                key={JSON.stringify([category, progress, needle, revision])}
                skills={filtered}
                current={current}
                select={select}
              />
            ) : (
              <ul className="skill-list panel" aria-label="Skill list">
                {filtered.map((skill) => (
                  <li key={skill.id}>
                    <button
                      className="split"
                      aria-pressed={current.id === skill.id}
                      onClick={() => select(skill)}
                    >
                      <span>
                        <strong>{skill.name}</strong>
                        <span className="fine">
                          {skill.course} · {skill.minutes} min
                        </span>
                      </span>
                      <StateLabel skill={skill} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <section
            aria-labelledby="skill-heading"
            ref={details}
            tabIndex={-1}
            className="skill-details"
          >
            <Details
              skills={items}
              current={current}
              show={reveal}
              onReturn={() =>
                results.current
                  ?.querySelector<HTMLButtonElement>(
                    'button[aria-pressed="true"]',
                  )
                  ?.focus()
              }
            />
          </section>
        </div>
      ) : (
        <p className="empty">
          No matching skills. Try another course or clear the filters.
        </p>
      )}
    </>
  );
}

function Skills({ id }: { id: string }) {
  const tree = useQuery({
    queryKey: ["progress", id, "skills"],
    queryFn: () => api<Tree>("progress/skills"),
    staleTime: 0,
  });
  return (
    <div className="wrap page skill-tree">
      <h1>Skill tree</h1>
      {tree.error ? (
        <Problem text={errorText(tree.error)} retry={() => tree.refetch()} />
      ) : tree.data ? (
        <Explorer data={tree.data} />
      ) : (
        <Loading label="Loading skills…" />
      )}
    </div>
  );
}
export function SkillTree() {
  return (
    <Protected>{(user) => <Skills id={user.id} key={user.id} />}</Protected>
  );
}
