"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Play,
  Pause,
  ArrowUpRight,
  X,
  ScanLine,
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
    x: 151,
    y: 157,
    body: "See how a browser and server establish a TCP connection.",
    action: "Open lesson",
    url: "/learn/tcp-handshake",
  },
  {
    title: "Practice",
    x: 554,
    y: 150,
    body: "Predict the next packet, then change the sequence numbers to test your idea.",
    action: "Try the model",
    url: "/demo",
  },
  {
    title: "Defend",
    x: 565,
    y: 388,
    body: "Put sign-in events in order and distinguish evidence from a guess.",
    action: "Read an event log",
    url: "/learn/log-review",
  },
  {
    title: "Master",
    x: 142,
    y: 386,
    body: "Turn an investigation into a handoff another analyst can act on.",
    action: "Write a handoff",
    url: "/learn/handoff",
  },
];

function Network() {
  const [active, setActive] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  return (
    <div
      className={"network" + (paused ? " paused" : "")}
      role="group"
      aria-label="Interactive learning network"
      onKeyDown={(e) => {
        if (e.key === "Escape") setActive(null);
      }}
    >
      <NetworkArt />
      {nodes.map((n, i) => (
        <button
          key={n.title}
          className="node"
          style={{ left: n.x / 7 + "%", top: n.y / 5.3 + "%" }}
          aria-label={n.title}
          aria-expanded={active === i}
          onClick={() => setActive(active === i ? null : i)}
        >
          <span>
            <i />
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
              onClick={() => setActive(null)}
              className="close"
            >
              <X size={16} />
            </button>
            <strong>{nodes[active].title}</strong>
            <p>{nodes[active].body}</p>
            <Link className="text-link" href={nodes[active].url}>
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
      <div className="hero-bg">
        <div className="wrap hero">
          <section className="hero-copy">
            <div className="eyebrow">
              <span className="slashes">
                <i />
                <i />
                <i />
              </span>
              Cybersecurity training
            </div>
            <h1>
              From Zero.
              <br />
              <span>Beyond Limits.</span>
            </h1>
            <p>
              Build real cybersecurity skills through interactive lessons,
              hands-on exercises, and guided career paths.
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
                  <Play size={16} fill="currentColor" />
                  Try interactive demo
                </Link>
              </Button>
            </div>
          </section>
          <Network />
        </div>
      </div>
      <Featured />
      <section className="wrap explore">
        <div className="explore-item">
          <ScanLine />
          <div>
            <h3>Watch a connection form</h3>
            <p>
              Step inside a TCP handshake and inspect each packet as it moves.
            </p>
            <Link className="text-link" href="/demo">
              Open NULVARYX Visual <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="explore-item">
          <Waypoints />
          <div>
            <h3>Find your direction</h3>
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
