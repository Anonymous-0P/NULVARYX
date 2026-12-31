import { useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button, Problem } from "@shared/ui/primitives";
import { api, errorText, type Summary } from "@/lib/api";
import { formatDay, maxDay, minDay } from "./calendar";

export type Edit =
  | { mode: "add"; lesson: Summary }
  | { mode: "move" | "remove"; lesson: Summary; day: string };

export function PlanEditor({
  edit,
  choices,
  initialDay,
  onClose,
  onSave,
}: {
  edit: Edit;
  choices: Summary[];
  initialDay: string;
  onClose: () => void;
  onSave: (day: string, message: string) => Promise<void>;
}) {
  const [lesson, setLesson] = useState(edit.lesson);
  const [day, setDay] = useState(edit.mode === "add" ? initialDay : edit.day);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const remove = edit.mode === "remove";
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await api(
        "study-plan/" + encodeURIComponent(lesson.id),
        remove ? "DELETE" : "PUT",
        remove ? {} : { day },
      );
      await onSave(
        day,
        remove
          ? lesson.title + " removed from your plan."
          : lesson.title +
              " scheduled for " +
              formatDay(day, { dateStyle: "long" }) +
              ".",
      );
    } catch (e) {
      setError(errorText(e));
      setPending(false);
    }
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal plan-editor stack">
          <Dialog.Title>
            {remove
              ? "Remove from plan?"
              : edit.mode === "add"
                ? "Schedule a lesson"
                : "Reschedule lesson"}
          </Dialog.Title>
          <Dialog.Description>
            {remove
              ? "Your learning progress and notes will stay saved."
              : "Choose a target date. Passing the knowledge check marks the lesson complete."}
          </Dialog.Description>
          <Dialog.Close className="close" aria-label="Close" disabled={pending}>
            <X size={18} />
          </Dialog.Close>
          <form className="stack" onSubmit={submit}>
            {edit.mode === "add" ? (
              <label className="field">
                Lesson
                <select
                  value={lesson.id}
                  disabled={pending}
                  onChange={(e) =>
                    setLesson(
                      choices.find((l) => l.id === e.target.value) ?? lesson,
                    )
                  }
                >
                  {choices.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <strong>{lesson.title}</strong>
            )}
            {!remove && (
              <>
                <label className="field">
                  Target date
                  <input
                    type="date"
                    min={minDay}
                    max={maxDay}
                    required
                    disabled={pending}
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </label>
                <p className="fine">
                  Estimated study time · {lesson.minutes} min
                </p>
              </>
            )}
            {error && <Problem text={error} />}
            <div className="actions">
              <Button
                type="submit"
                variant={remove ? "danger" : "primary"}
                disabled={pending}
              >
                {pending ? "Saving…" : remove ? "Remove lesson" : "Save date"}
              </Button>
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={pending}>
                  Cancel
                </Button>
              </Dialog.Close>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
