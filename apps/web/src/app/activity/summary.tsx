"use client";

import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Loading, Problem } from "@shared/ui/primitives";
import { api, errorText, type Person } from "@/lib/api";

export type Mission = {
  id: string;
  title: string;
  current: number;
  target: number;
};

export type Badge = Mission & {
  description: string;
  earned_at: string | null;
};

export type ActivityDay = {
  day: string;
  attempts: number;
  passes: number;
  stars: number;
  flags: number;
};

type ActivityOverview = {
  today: string;
  days: ActivityDay[];
  daily: Mission[];
  weekly: Mission[];
  badges: Badge[];
  xp: number;
  level: number;
  next_level_xp: number | null;
};

export function useActivity(user: Person) {
  return useQuery({
    queryKey: ["progress", user.id, "activity"],
    queryFn: () => api<ActivityOverview>("progress/activity"),
    staleTime: 0,
    // The API determines the day. Recheck after midnight if the page stays open.
    refetchInterval: ({ state }) => {
      if (!state.data) return false;
      const next = Date.parse(state.data.today) + 86400000;
      return Math.max(next - Date.now() + 1000, 60000);
    },
  });
}

export function ActivitySummary({ user }: { user: Person }) {
  const { data, error, refetch } = useActivity(user);
  return (
    <section className="unit panel">
      <h2 className="row">
        <Trophy />
        Missions &amp; badges
      </h2>
      {error ? (
        <Problem text={errorText(error)} retry={() => refetch()} />
      ) : !data ? (
        <Loading label="Loading missions…" />
      ) : (
        <>
          <p>
            Level {data.level} · {data.badges.filter((b) => b.earned_at).length}{" "}
            of {data.badges.length} badges earned
          </p>
          <progress
            aria-label="Daily missions complete"
            value={data.daily.filter((m) => m.current >= m.target).length}
            max={data.daily.length}
          />
          <p className="fine">
            {data.daily.find((m) => m.current < m.target)?.title ??
              "Daily missions complete"}
          </p>
          <Link className="text-link" href="/activity">
            View achievements <ArrowRight size={15} />
          </Link>
        </>
      )}
    </section>
  );
}
