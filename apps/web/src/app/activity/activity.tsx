"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarRange,
  Check,
  Circle,
  CircleCheck,
  Flag,
  Layers3,
  LockKeyhole,
  Sparkles,
  Star,
  Sun,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { Protected } from "@/components/auth";
import { Loading, Problem } from "@shared/ui/primitives";
import { errorText, type Person } from "@/lib/api";
import { ActivityCalendar } from "./calendar";
import { useActivity, type Mission, type Badge } from "./summary";

const badgeIcons: Record<string, LucideIcon> = {
  "first-pass": BookOpenCheck,
  "three-lessons": Layers3,
  "first-star": Star,
  "five-stars": Sparkles,
  "first-flag": Flag,
  "five-flags": Trophy,
};

function Goals({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: LucideIcon;
  items: Mission[];
}) {
  return (
    <section>
      <h2 className="row">
        <Icon aria-hidden="true" size={20} />
        {title}
      </h2>
      <ul>
        {items.map((item) => {
          const complete = item.current >= item.target;
          return (
            <li key={item.id}>
              {complete ? (
                <CircleCheck className="success" size={19} aria-hidden="true" />
              ) : (
                <Circle size={19} aria-hidden="true" />
              )}
              <span>{item.title}</span>
              <span className={complete ? "success" : "fine"}>
                {complete ? "Done" : item.current + "/" + item.target}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Badges({ items }: { items: Badge[] }) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === "#badges") {
      section.current?.focus({ preventScroll: true });
      section.current?.scrollIntoView({ block: "start" });
    }
  }, []);
  const earned = items.filter((b) => b.earned_at);
  const latest = [...earned].sort(
    (a, b) => Date.parse(b.earned_at!) - Date.parse(a.earned_at!),
  )[0];
  return (
    <section
      className="activity-badges"
      id="badges"
      ref={section}
      tabIndex={-1}
      aria-labelledby="badges-title"
    >
      <div className="split">
        <h2 id="badges-title">Achievement badges</h2>
        <span className="fine">
          {earned.length} of {items.length} earned
        </span>
      </div>
      <p>
        {latest
          ? "Latest badge · " + latest.title
          : "Complete a check, collect a star or capture a flag to earn your first badge."}
      </p>
      <ul>
        {items.map((item) => {
          const Icon = badgeIcons[item.id] ?? Trophy;
          return (
            <li key={item.id} data-earned={!!item.earned_at}>
              <div className="activity-medal">
                <Icon aria-hidden="true" size={26} strokeWidth={1.6} />
              </div>
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                {item.earned_at ? (
                  <span className="row success">
                    <Check aria-hidden="true" size={16} />
                    Earned{" "}
                    <time dateTime={item.earned_at}>
                      {new Date(item.earned_at).toLocaleDateString("en-US", {
                        timeZone: "UTC",
                        dateStyle: "medium",
                      })}
                    </time>
                  </span>
                ) : (
                  <span className="row fine">
                    <LockKeyhole size={14} aria-hidden="true" />
                    Locked · {item.current} of {item.target}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="fine">
        Each lesson, star and flag counts once. Badges recognize learning
        milestones and carry no additional XP or professional certification.
      </p>
    </section>
  );
}

function Overview({ user }: { user: Person }) {
  const { data, error, refetch } = useActivity(user);
  if (error)
    return (
      <div className="wrap page">
        <Problem text={errorText(error)} retry={() => refetch()} />
      </div>
    );
  if (!data) return <Loading label="Loading your activity…" />;
  return (
    <div className="wrap page activity-page">
      <div className="activity-heading">
        <div>
          <h1>Activity &amp; achievements</h1>
          <p>Track your practice across all learning paths.</p>
        </div>
        <div className="activity-level">
          <div className="split">
            <strong>Level {data.level}</strong>
            <span>{data.xp} XP</span>
          </div>
          <progress
            max={data.next_level_xp ?? data.xp}
            value={data.xp}
            aria-label="Total XP toward next level"
          />
          <p className="fine">
            {data.next_level_xp
              ? data.next_level_xp -
                data.xp +
                " XP to level " +
                (data.level + 1)
              : "Highest level reached"}{" "}
            · 100 XP per new lesson passed
          </p>
        </div>
      </div>
      <div className="activity-columns">
        <ActivityCalendar key={data.today} days={data.days} />
        <div className="activity-goals">
          <Goals title="Daily missions" icon={Sun} items={data.daily} />
          <Goals
            title="Weekly challenges"
            icon={CalendarRange}
            items={data.weekly}
          />
          <p className="fine">
            Repeat checks count toward missions and challenges. A day with a
            check, a new game star or a new lab flag counts as practice.
          </p>
          <p className="fine">
            Missions reset at midnight UTC. Challenges reset on Mondays.
          </p>
          <div className="actions">
            <Link className="text-link" href="/academy">
              Find a lesson <ArrowRight size={15} />
            </Link>
            <Link className="text-link" href="/labs">
              Open Labs <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>
      <Badges items={data.badges} />
    </div>
  );
}

export function Activity() {
  return (
    <Protected>{(user) => <Overview key={user.id} user={user} />}</Protected>
  );
}
