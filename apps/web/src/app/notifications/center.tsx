"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Award,
  Bell,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  CircleCheck,
  ClockAlert,
  Inbox,
  Mail,
  MailOpen,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import { Protected } from "@/components/auth";
import { api, errorText, type Person } from "@/lib/api";
import { useNotifications, type NotificationItem } from "./feed";

const kinds = {
  today: { text: "Due today", icon: CalendarClock, category: "reminders" },
  overdue: { text: "Overdue", icon: ClockAlert, category: "reminders" },
  upcoming: { text: "Coming up", icon: CalendarDays, category: "reminders" },
  completed: {
    text: "Lesson completed",
    icon: CircleCheck,
    category: "completions",
  },
  badge: { text: "Badge earned", icon: Award, category: "badges" },
};

const options = [
  [
    "reminders",
    "Study reminders",
    "Unfinished lessons due within seven days or already overdue.",
  ],
  [
    "completions",
    "Lesson completions",
    "Your first passing check for each lesson.",
  ],
  ["badges", "Achievements", "The badges you earn in Activity."],
] as const;

const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function Notice({
  item,
  busy,
  change,
  remove,
}: {
  item: NotificationItem;
  busy: boolean;
  change: (state: NotificationItem["state"]) => void;
  remove: () => void;
}) {
  const { text, icon: Icon } = kinds[item.kind];
  const unread = item.state === "unread";
  const archived = item.state === "archived";
  const readAction = unread ? "Mark as read" : "Mark as unread";
  const archiveAction = archived ? "Move to inbox" : "Archive";
  const href = item.lesson_id
    ? "/learn/" + encodeURIComponent(item.lesson_id)
    : "/activity#badges";
  return (
    <li
      className="notification-item"
      data-kind={item.kind}
      data-state={item.state}
    >
      <div className="notification-icon">
        <Icon size={20} />
      </div>
      <div>
        <div className="notification-meta">
          <strong>{text}</strong>
          <time dateTime={item.day}>{date.format(new Date(item.day))}</time>
          {unread && <span>Unread</span>}
        </div>
        <Link className="text-link" href={href}>
          {item.title} <ArrowRight size={15} />
        </Link>
      </div>
      <div className="notification-tools">
        {!archived && (
          <Button
            size="icon"
            variant="ghost"
            disabled={busy}
            aria-label={readAction + " · " + item.title}
            title={readAction}
            onClick={() => change(unread ? "read" : "unread")}
          >
            {unread ? <MailOpen /> : <Mail />}
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          disabled={busy}
          aria-label={archiveAction + " · " + item.title}
          title={archiveAction}
          onClick={() => change(archived ? "read" : "archived")}
        >
          {archived ? <ArchiveRestore /> : <Archive />}
        </Button>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <Button
              size="icon"
              variant="ghost"
              disabled={busy}
              aria-label={"Delete · " + item.title}
              title="Delete notification"
            >
              <Trash2 />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content className="modal stack">
              <Dialog.Title>Delete notification?</Dialog.Title>
              <Dialog.Description>
                This permanently hides the current update for “{item.title}”.
                Your schedule and learning records will stay intact.
              </Dialog.Description>
              <div className="actions">
                <Dialog.Close asChild>
                  <Button variant="secondary">Cancel</Button>
                </Dialog.Close>
                <Dialog.Close asChild>
                  <Button variant="danger" disabled={busy} onClick={remove}>
                    Delete notification
                  </Button>
                </Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </li>
  );
}

function Center({ user }: { user: Person }) {
  const feed = useNotifications(user);
  const [folder, setFolder] = useState("Inbox");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingPreferences, setPendingPreferences] = useState<Record<
    (typeof options)[number][0],
    boolean
  > | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  if (feed.error)
    return (
      <div className="page wrap">
        <Problem text={errorText(feed.error)} retry={() => feed.refetch()} />
      </div>
    );
  if (!feed.data) return <Loading label="Loading notifications…" />;
  const { items, preferences, unread } = feed.data;
  const filtered = items.filter((item) => {
    if (category && kinds[item.kind].category !== category) return false;
    if (folder === "Archive") return item.state === "archived";
    if (folder === "Unread") return item.state === "unread";
    return item.state !== "archived";
  });
  async function save(
    url: string,
    method: string,
    body?: unknown,
    moveFocus = false,
  ) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api("notifications/" + url, method, body);
      await feed.refetch();
      setNotice(result.message);
      if (moveFocus) heading.current?.focus({ preventScroll: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function clearStatus() {
    setNotice("");
    setError("");
  }
  const enabled = Object.values(preferences).some(Boolean);
  return (
    <div className="wrap page notification-center">
      <div className="split notification-header">
        <div>
          <h1>Notifications</h1>
          <p>
            {unread
              ? `${unread} unread in your inbox`
              : "You’re all caught up."}
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={busy || !unread}
          onClick={() => save("read-all", "POST", {}, true)}
        >
          <CheckCheck size={17} />
          Mark all as read
        </Button>
      </div>
      <div className="notification-layout">
        <section aria-labelledby="notifications-heading">
          <h2
            className="sr-only"
            tabIndex={-1}
            ref={heading}
            id="notifications-heading"
          >
            Notification list
          </h2>
          <div className="split notification-toolbar">
            <div
              className="notification-views"
              role="group"
              aria-label="Notification folder"
            >
              {["Inbox", "Unread", "Archive"].map((name) => (
                <button
                  key={name}
                  aria-pressed={folder === name}
                  onClick={() => {
                    clearStatus();
                    setFolder(name);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <label className="field">
              <span className="sr-only">Category</span>
              <select
                value={category}
                onChange={(e) => {
                  clearStatus();
                  setCategory(e.target.value);
                }}
              >
                <option value="">All categories</option>
                {options.map(([key, title]) => (
                  <option key={key} value={key}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="sr-only" role="status">
            {busy ? "Saving changes…" : notice}
          </div>
          {error && (
            <Problem
              text={error}
              retry={() => {
                clearStatus();
                void feed.refetch();
              }}
            />
          )}
          {filtered.length ? (
            <ul aria-busy={busy}>
              {filtered.map((item) => (
                <Notice
                  key={item.id}
                  item={item}
                  busy={busy}
                  change={(state) =>
                    save(
                      item.id,
                      "PATCH",
                      { state },
                      state === "archived" || folder !== "Inbox",
                    )
                  }
                  remove={() => save(item.id, "DELETE", {}, true)}
                />
              ))}
            </ul>
          ) : (
            <div className="notification-empty">
              {folder === "Archive" ? (
                <Archive size={26} />
              ) : (
                <Inbox size={26} />
              )}
              <h3>
                {!enabled
                  ? "All categories are off"
                  : category
                    ? "No matching notifications"
                    : folder === "Archive"
                      ? "Your archive is empty"
                      : folder === "Unread"
                        ? "No unread notifications"
                        : "Your inbox is empty"}
              </h3>
              <p>
                {!enabled
                  ? "Turn on a category in your preferences to see updates."
                  : category
                    ? "Choose another category or clear the filter."
                    : folder === "Archive"
                      ? "Items you archive will appear here."
                      : folder === "Unread"
                        ? "New updates will appear here."
                        : "Plan a lesson or earn a badge to get started."}
              </p>
              {category ? (
                <button className="text-link" onClick={() => setCategory("")}>
                  Clear filter
                </button>
              ) : (
                enabled &&
                folder === "Inbox" && (
                  <Link className="text-link" href="/planner">
                    Open study planner <ArrowRight size={15} />
                  </Link>
                )
              )}
            </div>
          )}
        </section>
        <aside className="notification-settings">
          <h2 className="row">
            <SlidersHorizontal size={18} />
            Preferences
          </h2>
          <p className="fine">
            Choose which in-app updates to show. Changes save automatically.
          </p>
          {options.map(([key, title, description]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={(pendingPreferences ?? preferences)[key]}
                disabled={busy}
                aria-label={title}
                onChange={(event) => {
                  const next = {
                    ...preferences,
                    [key]: event.target.checked,
                  };
                  setPendingPreferences(next);
                  void save("preferences", "PUT", next).finally(() =>
                    setPendingPreferences(null),
                  );
                }}
              />
              <span>
                {title}
                <small className="fine">{description}</small>
              </span>
            </label>
          ))}
          <p className="fine notification-hint">
            <Bell size={15} />
            Dates use UTC. Moving a target or reaching a new due stage creates a
            fresh reminder.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function NotificationCenter() {
  return (
    <Protected>{(user) => <Center key={user.id} user={user} />}</Protected>
  );
}
