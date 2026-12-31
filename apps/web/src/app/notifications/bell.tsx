"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@shared/ui/primitives";
import type { Person } from "@/lib/api";
import { useNotifications } from "./feed";
import "./bell.css";

export function NotificationBell({ user }: { user: Person }) {
  const feed = useNotifications(user);
  const unread = !feed.error && feed.data?.unread;
  const label = unread ? `Notifications, ${unread} unread` : "Notifications";
  return (
    <Button asChild variant="ghost" size="icon" className="notification-bell">
      <Link href="/notifications" aria-label={label} title={label}>
        <Bell />
        {!!unread && (
          <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
        )}
      </Link>
    </Button>
  );
}
