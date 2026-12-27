"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CircleCheck,
  Clock3,
  Flag,
  Square,
  SquareTerminal,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import {
  api,
  errorText,
  useMe,
  useData,
  type Progress,
  type LabMachine as Machine,
} from "@/lib/api";
import { MachineConsole } from "./machine-console";
import { LabCatalog } from "./lab-catalog";

type Run = { id: string; machine: string; expires_at: string };
export type MachineStatus = {
  enabled: boolean;
  minutes: number;
  server_time: string;
  active: Run | null;
  labs: Progress["labs"];
  solves: Progress["machine_solves"];
};
type Grade = { objective: number | null; newly_solved: boolean };

function Brief({
  machine,
  solved,
  id,
  refresh,
  flag,
  setFlag,
  review,
}: {
  machine: Machine;
  solved: number[];
  id: string;
  refresh: () => void;
  review: boolean;
  flag: string;
  setFlag: (value: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const cache = useQueryClient();
  const complete = solved.length === machine.objectives.length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending || !flag.trim()) return;
    setPending(true);
    setError("");
    setFeedback("");
    try {
      const result = await api<Grade>("machines/" + id + "/flags", "POST", {
        flag: flag.trim(),
      });
      void cache.invalidateQueries({ queryKey: ["progress"] });
      if (result.objective === null) {
        setError(
          "That flag doesn’t match. Check the clue and copy the full value, including braces.",
        );
      } else {
        const label = machine.objectives[result.objective - 1][0];
        setFeedback(
          label + (result.newly_solved ? " accepted." : " already captured."),
        );
        setFlag("");
        refresh();
      }
    } catch (e) {
      setError(errorText(e));
      refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="lab-brief panel">
      <div className="split">
        <h2>Find the flags</h2>
        <span className="mono">
          {solved.length} / {machine.objectives.length}
        </span>
      </div>
      <p>{machine.brief}</p>
      <ol>
        {machine.objectives.map(([name, hint], index) => {
          const done = solved.includes(index + 1);
          return (
            <li key={name}>
              <div className="row">
                {done ? (
                  <CircleCheck size={17} className="success" />
                ) : (
                  <Flag size={16} />
                )}
                <strong>{name}</strong>
                {done && <span className="success">Captured</span>}
              </div>
              {(!done || review) && (
                <details>
                  <summary>Show hint</summary>
                  <p>{hint}</p>
                </details>
              )}
            </li>
          );
        })}
      </ol>
      {complete && (
        <p role="status" className="notice">
          <Check size={18} /> Machine complete. All {machine.objectives.length}{" "}
          flags saved.
        </p>
      )}
      {(!complete || review) && (
        <form onSubmit={submit}>
          <label className="field">
            Flag
            <input
              id="lab-flag"
              placeholder="NX{…}"
              value={flag}
              onChange={(e) => setFlag(e.target.value)}
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="none"
              required
            />
          </label>
          <p className="fine">
            Select a flag in the terminal or paste it here.
          </p>
          <Button type="submit" disabled={pending || !flag.trim()}>
            <Flag size={15} /> {pending ? "Checking…" : "Submit flag"}
          </Button>
          {error && <Problem text={error} />}
          {feedback && (
            <p role="status" className="success">
              {feedback}
            </p>
          )}
        </form>
      )}
    </section>
  );
}

function Session({
  run,
  machine,
  state,
  checkedAt,
  refresh,
  stop,
  pending,
}: {
  run: Run;
  machine: Machine;
  state: MachineStatus;
  checkedAt: number;
  refresh: () => void;
  stop: () => void;
  pending: boolean;
}) {
  const deadline =
    checkedAt + Date.parse(run.expires_at) - Date.parse(state.server_time);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const [time, setTime] = useState(() => Date.now());
  const [flag, setFlag] = useState("");
  const seconds = Math.max(0, Math.ceil((deadline - time) / 1000));
  useEffect(() => {
    if (!seconds) {
      refresh();
      return;
    }
    const tick = window.setTimeout(() => setTime(Date.now()), 1000);
    return () => window.clearTimeout(tick);
  }, [seconds, refresh]);
  const solved = state.solves
    .filter((s) => s.machine === run.machine)
    .map((s) => s.objective);
  const [review] = useState(solved.length === machine.objectives.length);
  function selectFlag(value: string) {
    setFlag(value);
    document.getElementById("lab-flag")?.focus();
  }
  return (
    <>
      <div className="session-header split">
        <div>
          <div className="eyebrow">
            <SquareTerminal size={16} /> Labs / {machine.topic}
          </div>
          <h1>{machine.name}</h1>
        </div>
        {seconds > 0 && (
          <div className="row">
            <span
              className="row lab-timer"
              role="timer"
              aria-label="Time remaining"
            >
              <Clock3 size={16} />
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </span>
            <Button variant="secondary" onClick={stop} disabled={pending}>
              <Square size={14} /> Stop machine
            </Button>
          </div>
        )}
      </div>
      {seconds > 0 ? (
        <>
          <div className="lab-workspace">
            <MachineConsole
              id={run.id}
              selectFlag={
                review || solved.length < machine.objectives.length
                  ? selectFlag
                  : undefined
              }
            />
            <Brief
              machine={machine}
              solved={solved}
              id={run.id}
              refresh={refresh}
              review={review}
              flag={flag}
              setFlag={setFlag}
            />
          </div>
          <p className="fine lab-boundary">
            Commands stay in this tab. Reloading resets the filesystem. Stopping
            ends the session and invalidates its flags. Captured flags stay on
            your account.
          </p>
        </>
      ) : (
        <p role="status">Time is up. Your captured flags are saved.</p>
      )}
    </>
  );
}

export function Machines() {
  const me = useMe();
  const cache = useQueryClient();
  const catalog = useData<Machine[]>("machines/catalog");
  const { data, dataUpdatedAt, error, refetch } = useQuery({
    queryKey: ["machines", me.data?.id],
    queryFn: () => api<MachineStatus>("machines"),
    enabled: !!me.data,
    refetchInterval: (q) => (q.state.data?.active ? 15000 : false),
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const run = data?.active;
  const active = catalog.data?.find((item) => item.id === run?.machine);

  async function change(machine?: Machine, accepted = false) {
    setPending(true);
    setProblem("");
    try {
      if (machine) {
        await api("machines/start", "POST", {
          machine: machine.id,
          accept_policy: accepted,
        });
        void cache.invalidateQueries({ queryKey: ["progress"] });
      } else if (run) {
        await api("machines/" + run.id, "DELETE");
      }
      window.scrollTo(0, 0);
    } catch (e) {
      setProblem(errorText(e));
    } finally {
      await refetch();
      setPending(false);
    }
  }
  if (data && run && active && !error && !me.error)
    return (
      <>
        <Session
          key={run.id}
          run={run}
          machine={active}
          state={data}
          checkedAt={dataUpdatedAt}
          refresh={refetch}
          stop={() => change()}
          pending={pending}
        />
        {problem && <Problem text={problem} />}
      </>
    );

  const failure = me.error ?? catalog.error ?? error;
  if (failure || !catalog.data || me.isPending || (me.data && !data))
    return (
      <div className="stack">
        <h1>Linux machines</h1>
        {failure ? (
          <Problem
            text={errorText(failure)}
            retry={() => {
              if (me.error) void me.refetch();
              if (catalog.error) void catalog.refetch();
              if (error) void refetch();
            }}
          />
        ) : (
          <Loading label="Loading the lab catalog..." />
        )}
      </div>
    );
  return (
    <LabCatalog
      key={me.data?.id ?? "guest"}
      items={catalog.data}
      state={data}
      pending={pending}
      error={problem}
      start={change}
    />
  );
}
