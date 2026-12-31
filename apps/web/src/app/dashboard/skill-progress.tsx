import Link from "next/link";
import { ArrowRight, Network } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Loading, Problem } from "@shared/ui/primitives";
import { api, errorText, type Person } from "@/lib/api";

interface Skill {
  course_id: string;
  course: string;
  completed_at: string | null;
}

export function SkillProgress({ user }: { user: Person }) {
  const skills = useQuery({
    queryKey: ["progress", user.id, "skills"],
    queryFn: () => api<{ items: Skill[] }>("progress/skills"),
  });
  const groups = new Map<
    string,
    { course: string; count: number; passed: number }
  >();
  for (const skill of skills.data?.items ?? []) {
    const group = groups.get(skill.course_id) ?? {
      course: skill.course,
      count: 0,
      passed: 0,
    };
    group.count++;
    if (skill.completed_at) group.passed++;
    groups.set(skill.course_id, group);
  }
  return (
    <section className="unit panel skill-progress">
      <h2 className="row">
        <Network />
        Skill progress
      </h2>
      {skills.error ? (
        <Problem
          text={errorText(skills.error)}
          retry={() => skills.refetch()}
        />
      ) : !skills.data ? (
        <Loading />
      ) : (
        <>
          <p className="fine">Lessons passed by course</p>
          {[...groups].map(([id, { course, count, passed }]) => (
            <div key={id}>
              <div className="split">
                <span>{course}</span>
                <span>
                  {passed}/{count}
                </span>
              </div>
              <progress
                aria-label={course + " lessons passed"}
                max={count}
                value={passed}
              />
            </div>
          ))}
        </>
      )}
      <Link className="text-link" href="/skills">
        Explore skills <ArrowRight size={15} />
      </Link>
    </section>
  );
}
