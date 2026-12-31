import { useQuery } from "@tanstack/react-query";
import type { DNSSettings } from "@shared/visualization-engine/dns";

export interface Person {
  id: string;
  email: string;
  name: string;
  path_id: string | null;
  verified: boolean;
  firebase: boolean;
  admin: boolean;
}
export interface Summary {
  id: string;
  title: string;
  minutes: number;
  module_id: string;
}
export interface Path {
  id: string;
  title: string;
  description: string;
  role: string;
  lessons: Summary[];
}
export interface Course {
  id: string;
  title: string;
  level: number;
  lessons: Summary[];
}
export interface GameBoard {
  id: string;
  section: string;
  kind: "match" | "order" | "sort" | "collect" | "dial";
  title: string;
  instruction: string;
  items: string[];
  slots: string[];
  dial: { min: number; max: number; unit: string } | null;
}
export interface Lesson extends Summary {
  games: GameBoard[];
  content: {
    objective: string;
    prerequisite: string;
    sections: { heading: string; text: string }[];
    practice: string;
    hint: string;
    terms: Record<string, string>;
    reference: { name: string; url: string };
    visual: "tcp" | "dns" | null;
  };
  questions: {
    id: string;
    prompt: string;
    options: { id: string; label: string }[];
  }[];
}
export interface Profile {
  experience: string;
  networking: string;
  programming: string;
  linux: string;
  interest: string;
  job: string;
  goal: string;
  hours: number;
  placement: number | null;
  path_id: string;
}
export type LabMachine = {
  id: string;
  name: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  topic: string;
  brief: string;
  objectives: [string, string][];
};
export interface Progress {
  stars: { lesson_id: string; game: string; created_at: string }[];
  game_counts: Record<string, number>;
  profile: Profile | null;
  labs: {
    total_flags: number;
    total_machines: number;
    completed_machines: number;
    activity: {
      machine: string;
      starts: number;
      submissions: number;
      updated_at: string;
    }[];
  };
  machine_solves: { machine: string; objective: number; created_at: string }[];
  records: {
    lesson_id: string;
    completed_at: string | null;
    updated_at: string;
    step: number;
    simulation: { client: number; server: number } | DNSSettings | null;
  }[];
  notes: Record<string, string>;
  bookmarks: string[];
  week: { date: string; attempts: number; completions: number }[];
  xp: number;
  streak: number;
  attempts: number;
}
export type Message = { message: string };
export type StudyPlan = {
  items: {
    lesson_id: string;
    day: string;
    completed_at: string | null;
    updated_at: string;
  }[];
};
export function useStudyPlan(user: Person) {
  return useQuery({
    queryKey: ["progress", user.id, "study-plan"],
    queryFn: () => api<StudyPlan>("study-plan"),
    staleTime: 0,
  });
}
export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function api<T = Message>(
  url: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/v1/" + url, {
    method,
    keepalive: method === "PUT" && url.endsWith("/state"),
    credentials: "same-origin",
    cache: "no-store",
    ...(method !== "GET"
      ? {
          headers: { "Content-Type": "application/json", "X-Nulvaryx": "1" },
          body: JSON.stringify(body ?? {}),
        }
      : {}),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new RequestError(
      typeof data?.detail === "string"
        ? data.detail
        : "Service unavailable. Please try again.",
      response.status,
    );
  return data as T;
}

export function useData<T>(key: string, enabled = true, scope = "") {
  return useQuery<T>({
    queryKey: [key, scope],
    queryFn: () => api<T>(key),
    enabled,
  });
}
export const useMe = () => useData<Person | null>("users/me");
export const usePaths = () => useData<Path[]>("learning-paths");
export const useProgress = (user?: Person | null) =>
  useData<Progress>("progress", !!user, user?.id);
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong. Please try again.";
export const duration = (path: Pick<Path, "lessons">) =>
  path.lessons.reduce((total, l) => total + l.minutes, 0);
