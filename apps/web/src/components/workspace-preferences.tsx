"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Problem } from "@shared/ui/primitives";
import { api, errorText, RequestError, useData, type Person } from "@/lib/api";

const widgetNames = {
  study: "Study activity",
  games: "Concept games",
  labs: "Linux machines",
  record: "Learning record",
  activity: "Missions & badges",
  skills: "Skill progress",
};
export type Widget = keyof typeof widgetNames;
export const tabs = {
  path: "My path",
  bookmarks: "Bookmarks",
  recent: "Recent",
};
const all = Object.keys(widgetNames) as Widget[];
export type Preferences = {
  widgets: Widget[];
  start_tab: keyof typeof tabs;
  calendar_view: "week" | "month";
  revision: number;
};
const url = "users/me/workspace";
export function usePreferences(user: Person) {
  return useData<Preferences>(url, true, user.id);
}

function Editor({
  user,
  saved,
  close,
}: {
  user: Person;
  saved: Preferences;
  close: () => void;
}) {
  const cache = useQueryClient();
  const [layout, setLayout] = useState(saved);
  const [order, setOrder] = useState(() => [
    ...saved.widgets,
    ...all.filter((key) => !saved.widgets.includes(key)),
  ]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [drag, setDrag] = useState<Widget | null>(null);
  function move(key: Widget, index: number) {
    const next = order.filter((k) => k !== key);
    next.splice(index, 0, key);
    setOrder(next);
    setNotice(widgetNames[key] + " moved to position " + (index + 1) + ".");
  }
  async function save() {
    setError("");
    setBusy(true);
    try {
      const updated = await api<Preferences>(url, "PUT", {
        ...layout,
        widgets: order.filter((key) => layout.widgets.includes(key)),
      });
      cache.setQueryData([url, user.id], updated);
      close();
    } catch (err) {
      setConflict(err instanceof RequestError && err.status === 409);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  async function latest() {
    setBusy(true);
    try {
      const current = await api<Preferences>(url);
      cache.setQueryData([url, user.id], current);
      setLayout(current);
      setOrder([
        ...current.widgets,
        ...all.filter((key) => !current.widgets.includes(key)),
      ]);
      setConflict(false);
      setError("");
      setNotice("Latest layout loaded.");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="overlay" />
      <Dialog.Content
        className="modal preferences-editor"
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <Dialog.Title>Customize workspace</Dialog.Title>
        <Dialog.Description>
          Choose dashboard widgets. Drag or use the arrows to change their
          order.
        </Dialog.Description>
        <Dialog.Close className="close" aria-label="Close" disabled={busy}>
          <X size={18} />
        </Dialog.Close>
        <fieldset disabled={busy}>
          <legend className="sr-only">Dashboard widgets</legend>
          <ol>
            {order.map((key, index) => (
              <li
                key={key}
                data-dragging={drag === key}
                onDragOver={(e) => {
                  if (drag) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag) move(drag, index);
                  setDrag(null);
                }}
              >
                <span
                  className="widget-handle"
                  aria-hidden="true"
                  draggable={!busy}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", key);
                    setDrag(key);
                  }}
                  onDragEnd={() => setDrag(null)}
                >
                  <GripVertical size={17} />
                </span>
                <label>
                  <input
                    type="checkbox"
                    checked={layout.widgets.includes(key)}
                    onChange={(e) => {
                      const widgets = e.target.checked
                        ? [...layout.widgets, key]
                        : layout.widgets.filter((item) => item !== key);
                      setLayout({ ...layout, widgets });
                    }}
                  />
                  {widgetNames[key]}
                </label>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={"Move " + widgetNames[key] + " up"}
                  disabled={index === 0}
                  onClick={() => move(key, index - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={"Move " + widgetNames[key] + " down"}
                  disabled={index === order.length - 1}
                  onClick={() => move(key, index + 1)}
                >
                  <ArrowDown />
                </Button>
              </li>
            ))}
          </ol>
          {layout.widgets.length === 0 && (
            <p className="fine" role="alert">
              Select at least one widget.
            </p>
          )}
          <div className="pref-options">
            <label className="field">
              Dashboard opens on
              <select
                value={layout.start_tab}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    start_tab: e.target.value as Preferences["start_tab"],
                  })
                }
              >
                {Object.entries(tabs).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Planner opens on
              <select
                value={layout.calendar_view}
                onChange={(e) =>
                  setLayout({
                    ...layout,
                    calendar_view: e.target
                      .value as Preferences["calendar_view"],
                  })
                }
              >
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
          </div>
          <span role="status" className="sr-only">
            {notice}
          </span>
          {error && <Problem text={error} />}
          <div className="actions">
            <Button
              variant="ghost"
              size="small"
              onClick={() => {
                setLayout({
                  ...layout,
                  widgets: all,
                  start_tab: "path",
                  calendar_view: "week",
                });
                setOrder(all);
                setNotice("Default layout selected. Save to apply.");
              }}
            >
              <RotateCcw size={15} />
              Reset defaults
            </Button>
            {conflict ? (
              <Button onClick={latest}>Load latest layout</Button>
            ) : (
              <Button disabled={!layout.widgets.length} onClick={save}>
                {busy ? "Saving…" : "Save layout"}
              </Button>
            )}
          </div>
        </fieldset>
      </Dialog.Content>
    </Dialog.Portal>
  );
}

export function Customize({ user }: { user: Person }) {
  const prefs = usePreferences(user);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  if (prefs.error)
    return <Problem text="Layout unavailable." retry={() => prefs.refetch()} />;
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(show) => {
        setOpen(show);
        setSaved(false);
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          size="small"
          variant="secondary"
          aria-label="Customize workspace"
          disabled={!prefs.data}
        >
          <SlidersHorizontal size={15} />
          Customize
        </Button>
      </Dialog.Trigger>
      {open && prefs.data && (
        <Editor
          user={user}
          saved={prefs.data}
          close={() => {
            setOpen(false);
            setSaved(true);
          }}
        />
      )}
      <span className="sr-only" role="status">
        {saved ? "Workspace saved." : ""}
      </span>
    </Dialog.Root>
  );
}
