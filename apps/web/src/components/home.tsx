"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Play,
  Pause,
  ArrowUpRight,
  X,
  SquareTerminal,
  Waypoints,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@shared/ui/primitives";
import { useMe } from "@/lib/api";
import { NetworkArt } from "./network-art";
import { Featured } from "./paths";

const nodes = [
  {
    title: "Learn",
    x: 248,
    y: 182,
    labelX: 110,
    labelY: 118,
    body: "See how a browser and server establish a TCP connection.",
    action: "Open lesson",
    url: "/learn/tcp-handshake",
  },
  {
    title: "Practice",
    x: 450,
    y: 174,
    labelX: 589,
    labelY: 109,
    body: "Predict the next packet, then change the sequence numbers to test your idea.",
    action: "Try the model",
    url: "/demo",
  },
  {
    title: "Defend",
    x: 447,
    y: 325,
    labelX: 596,
    labelY: 389,
    body: "Put sign-in events in order and distinguish evidence from a guess.",
    action: "Read an event log",
    url: "/learn/log-review",
  },
  {
    title: "Master",
    x: 266,
    y: 335,
    labelX: 105,
    labelY: 384,
    body: "Turn an investigation into a handoff another analyst can act on.",
    action: "Write a handoff",
    url: "/learn/handoff",
  },
];

function Network() {
  const [active, setActive] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  function close() {
    setActive(null);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <div
      className={"network" + (paused ? " paused" : "")}
      role="group"
      aria-label="Interactive learning network"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setActive(null);
      }}
      onKeyDown={(e) => {
        if (active !== null && e.key === "Escape") close();
      }}
    >
      <NetworkArt />
      {nodes.map((n, i) => (
        <button
          key={n.title}
          className={n.x < 350 ? "node west" : "node east"}
          style={{ left: n.x / 7 + "%", top: n.y / 5.3 + "%" }}
          aria-label={n.title}
          aria-expanded={active === i}
          onClick={(event) => {
            trigger.current = event.currentTarget;
            setActive(active === i ? null : i);
          }}
        >
          <span
            style={{
              left: "calc(50% + " + (n.labelX - n.x) / 7 + "cqw)",
              top: "calc(50% + " + (n.labelY - n.y) / 7 + "cqw)",
            }}
          >
            {n.title}
          </span>
        </button>
      ))}
      <AnimatePresence>
        {active !== null && (
          <motion.div
            key={active}
            className="node-detail"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <button
              aria-label="Close details"
              onClick={close}
              className="close"
            >
              <X size={16} />
            </button>
            <strong>{nodes[active].title}</strong>
            <p>{nodes[active].body}</p>
            <Link
              className="text-link"
              href={nodes[active].url}
              ref={(link) => {
                if (link && trigger.current?.matches(":focus-visible"))
                  link.focus({ preventScroll: true });
              }}
            >
              {nodes[active].action} <ArrowUpRight size={15} />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        className="pause-map"
        onClick={() => setPaused(!paused)}
        aria-label={
          paused ? "Play network animation" : "Pause network animation"
        }
      >
        {paused ? <Play size={13} /> : <Pause size={13} />}
      </button>
    </div>
  );
}
export function Home() {
  const { data: user } = useMe();
  return (
    <>
      <div className="wrap hero">
        <section className="hero-copy">
          <h1>
            Cybersecurity,
            <br />
            <em>
              in practice<span>.</span>
            </em>
          </h1>
          <p>
            Learn how networks work, investigate incidents, and find flags in
            Linux machines that run in your browser.
          </p>
          <div className="actions">
            <Button asChild size="large">
              <Link
                href={
                  user
                    ? user.path_id
                      ? "/dashboard"
                      : "/onboarding"
                    : "/register"
                }
              >
                {user ? "Continue learning" : "Start learning"}{" "}
                <ArrowRight size={19} />
              </Link>
            </Button>
            <Button asChild variant="secondary" size="large">
              <Link href="/demo">
                <Play size={15} />
                Try the demo
              </Link>
            </Button>
          </div>
        </section>
        <Network />
      </div>
      <Featured />
      <section className="wrap explore">
        <div className="explore-item">
          <SquareTerminal />
          <div>
            <h3>Work in a Linux terminal</h3>
            <p>
              Try Atlas first. Find the hidden handoff and follow it to your
              first flag.
            </p>
            <Link className="text-link" href="/labs">
              Browse Labs <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="explore-item">
          <Waypoints />
          <div>
            <h3>Explore security careers</h3>
            <p>
              Compare what security professionals do and try an exercise from
              each path.
            </p>
            <Link className="text-link" href="/careers">
              Explore careers <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
