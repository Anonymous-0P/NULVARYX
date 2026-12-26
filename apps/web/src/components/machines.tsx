"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CircleCheck,
  Clock3,
  Flag,
  FolderSearch,
  ListFilter,
  Play,
  ShieldCheck,
  Square,
  SquareTerminal,
  WifiOff,
} from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import { api, errorText, useMe, type Progress } from "@/lib/api";
import { MachineConsole } from "./machine-console";

const catalog = [
  {
    id: "atlas",
    name: "Atlas",
    icon: FolderSearch,
    topic: "File discovery",
    brief:
      "Find a hidden shift handoff and follow its directions to the approved survey report.",
    objectives: [
      [
        "Shift receipt",
        "Run ls -a in /case to include hidden names. Use cat followed by a filename to read it.",
      ],
      [
        "Survey receipt",
        "Use ls surveys to list the folders. Read the report in the folder named by the handoff.",
      ],
    ],
  },
  {
    id: "relay",
    name: "Relay",
    icon: ListFilter,
    topic: "Log correlation",
    brief:
      "Trace a successful delivery across two logs. Match the job ID to find its audit proof.",
    objectives: [
      [
        "Delivery receipt",
        "Use grep delivered dispatch.log to filter for the successful job.",
      ],
      [
        "Audit proof",
        "Search audit.log for the same job ID with grep. Check the number on the matching line.",
      ],
    ],
  },
];

type Machine = (typeof catalog)[number];
type Run = { id: string; machine: string; expires_at: string };
type Status = {
  enabled: boolean;
  minutes: number;
  server_time: string;
  active: Run | null;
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
}: {
  machine: Machine;
  solved: number[];
  id: string;
  refresh: () => void;
  flag: string;
  setFlag: (value: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const cache = useQueryClient();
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
        if (result.newly_solved)
          void cache.invalidateQueries({ queryKey: ["progress"] });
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
        <span className="mono">{solved.length} / 2</span>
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
              {!done && (
                <details>
                  <summary>Show hint</summary>
                  <p>{hint}</p>
                </details>
              )}
            </li>
          );
        })}
      </ol>
      {solved.length === 2 ? (
        <p role="status" className="notice">
          <Check size={18} /> Machine complete. Both flags saved.
        </p>
      ) : (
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
  state: Status;
  checkedAt: number;
  refresh: () => void;
  stop: () => void;
  pending: boolean;
}) {
  const deadline =
    checkedAt + Date.parse(run.expires_at) - Date.parse(state.server_time);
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
              selectFlag={solved.length < 2 ? selectFlag : undefined}
            />
            <Brief
              machine={machine}
              solved={solved}
              id={run.id}
              refresh={refresh}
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
  const { data, dataUpdatedAt, error, refetch } = useQuery({
    queryKey: ["machines", me.data?.id],
    queryFn: () => api<Status>("machines"),
    enabled: !!me.data,
    refetchInterval: (q) => (q.state.data?.active ? 15000 : false),
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const run = data?.active;
  const active = catalog.find((item) => item.id === run?.machine);

  async function change(machine?: Machine) {
    setPending(true);
    setProblem("");
    try {
      if (machine) {
        await api("machines/start", "POST", {
          machine: machine.id,
          accept_policy: accepted,
        });
      } else if (run) {
        await api("machines/" + run.id, "DELETE");
      }
      setAccepted(false);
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

  return (
    <>
      <div className="lab-heading">
        <div className="eyebrow">
          <SquareTerminal size={17} /> NULVARYX Labs
        </div>
        <h1>Linux machines</h1>
        <p>
          Boot a Linux VM in this tab. Follow the clues in its terminal and
          submit the flags you find.
        </p>
        <div className="lab-specs">
          <span>
            <Clock3 size={15} /> {data?.minutes ?? 20} minutes per session
          </span>
          <span>
            <WifiOff size={15} /> No guest network
          </span>
          <span>
            <Flag size={15} />{" "}
            {data
              ? data.solves.length + " of 4 flags captured"
              : "2 flags per machine"}
          </span>
        </div>
      </div>
      {error || me.error ? (
        <Problem
          text={errorText(error ?? me.error)}
          retry={() => (me.error ? me.refetch() : refetch())}
        />
      ) : me.isPending || (me.data && !data) ? (
        <Loading label="Checking machine access…" />
      ) : (
        <>
          {!me.data ? (
            <div className="lab-access split">
              <span>Sign in to start a machine and save your flags.</span>
              <Button asChild>
                <Link href="/login?next=labs">
                  Log in to Labs <ArrowRight size={15} />
                </Link>
              </Button>
            </div>
          ) : !data?.enabled ? (
            <p role="status">
              Machines are disabled on this installation. Guided practice is
              available below.
            </p>
          ) : (
            <label className="lab-access check-line">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              <span>
                I’ll work only inside my assigned VM and follow the{" "}
                <Link href="/acceptable-use" target="_blank">
                  acceptable use policy
                </Link>
                .
              </span>
            </label>
          )}
          {problem && <Problem text={problem} />}
          <div className="lab-catalog">
            {catalog.map((item) => {
              const count =
                data?.solves.filter((s) => s.machine === item.id).length ?? 0;
              return (
                <article
                  key={item.id}
                  className={"machine-card panel " + item.id}
                >
                  <div className="machine-icon">
                    <item.icon size={33} strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="mono">{item.topic}</div>
                    <h2>{item.name}</h2>
                    <p>{item.brief}</p>
                  </div>
                  {data?.enabled && !error && (
                    <div className="machine-launch">
                      <span className={count === 2 ? "passed" : "mono"}>
                        {count === 2 ? (
                          <>
                            <CircleCheck size={15} /> Complete
                          </>
                        ) : (
                          count + " / 2 flags"
                        )}
                      </span>
                      <Button
                        disabled={pending || !accepted}
                        onClick={() => change(item)}
                      >
                        <Play size={14} /> Start {item.name}
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <p className="fine row lab-boundary">
            <ShieldCheck size={17} />
            Each machine uses 128 MB of guest memory and a temporary filesystem.
            Only submitted flags go to the grader.
          </p>
        </>
      )}
    </>
  );
}
