import { useQuery } from "@tanstack/react-query";
import { api, type Person } from "@/lib/api";

export type NotificationItem = {
  id: string;
  lesson_id: string | null;
  badge_id: string | null;
  title: string;
  kind: "upcoming" | "today" | "overdue" | "completed" | "badge";
  day: string;
  state: "unread" | "read" | "archived";
};
type NotificationFeed = {
  preferences: { reminders: boolean; completions: boolean; badges: boolean };
  items: NotificationItem[];
  unread: number;
};

export function useNotifications(user: Person) {
  return useQuery({
    queryKey: ["progress", user.id, "notifications"],
    queryFn: () => api<NotificationFeed>("notifications"),
    staleTime: 0,
    refetchInterval: 60_000,
  });
}
