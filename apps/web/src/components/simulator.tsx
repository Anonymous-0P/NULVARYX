"use client";
import { useState, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Monitor,
  Server,
  RotateCcw,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  ArrowRight,
  ArrowLeft,
  Check,
  Info,
} from "lucide-react";
import { Button } from "@shared/ui/primitives";
import { handshake, type Endpoint } from "@shared/visualization-engine/tcp";

export function Simulator({
  initial = 0,
  parameters,
  onStep,
}: {
  initial?: number;
  parameters?: { client: number; server: number } | null;
  onStep?: (n: number, values: { client: number; server: number }) => void;
}) {
  const [step, setStep] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [client, setClient] = useState(parameters?.client ?? 100);
  const [server, setServer] = useState(parameters?.server ?? 300);
  const [tune, setTune] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [full, setFull] = useState(false);
  const [inspect, setInspect] = useState<Endpoint | "Packet">("Packet");
  const [prediction, setPrediction] = useState("");
  const area = useRef<HTMLDivElement>(null);
  const save = useRef(onStep);
  const system = useReducedMotion();
  const simple = reduced || system;
  const frames = handshake(client, server);
  const current = frames[step];
  const reverse = current.source === "Server";
  const next = step === 3 ? 1 : step + 1;
  useEffect(() => {
    save.current = onStep;
  }, [onStep]);
  useEffect(() => {
    if (!playing) return;
    const tick = setTimeout(
      () => {
        const index = Math.min(step + 1, 3);
        setStep(index);
        save.current?.(index, { client, server });
        setInspect("Packet");
        if (index === 3) setPlaying(false);
      },
      (step === 0 ? 900 : 3250) / speed,
    );
    return () => clearTimeout(tick);
  }, [step, speed, playing, client, server]);
  useEffect(() => {
    function change() {
      setFull(document.fullscreenElement === area.current);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") setFull(false);
    }
    document.addEventListener("fullscreenchange", change);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      document.removeEventListener("keydown", key);
    };
  }, []);
  function go(n: number, values = { client, server }) {
    setPlaying(false);
    setStep(n);
    setInspect("Packet");
    save.current?.(n, values);
  }
  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (full) {
      setFull(false);
      return;
    }
    try {
      await area.current!.requestFullscreen();
    } catch {
      setFull(true);
    }
  }
  function endpoint(name: Endpoint) {
    const left = name === "Client";
    return (
      <button
        className="endpoint"
        aria-pressed={inspect === name}
        onClick={() => setInspect(name)}
      >
        <span>{left ? <Monitor /> : <Server />}</span>
        <strong>{name}</strong>
        <small>{left ? current.clientState : current.serverState}</small>
      </button>
    );
  }
  return (
    <div
      ref={area}
      className={"simulator panel" + (full ? " expanded" : "")}
      role="region"
      aria-label="Interactive TCP model"
    >
      <div className="sim-inner">
        <div className="sim-head split">
          <span className="mono">
            <span className="signal-dot" /> Educational model
          </span>
          <div className="row">
            <Button
              variant="ghost"
              size="icon"
              aria-expanded={tune}
              onClick={() => setTune(!tune)}
              aria-label="Adjust parameters"
              title="Adjust parameters"
            >
              <SlidersHorizontal />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={fullscreen}
              aria-label={full ? "Exit fullscreen" : "Fullscreen"}
            >
              {full ? <Minimize2 /> : <Maximize2 />}
            </Button>
          </div>
        </div>
        {tune && (
          <div className="parameters">
            <label className="field">
              Client start
              <select
                value={client}
                onChange={(e) => {
                  setClient(Number(e.target.value));
                  go(0, { client: Number(e.target.value), server });
                  setPrediction("");
                }}
              >
                {[100, 400, 700].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Server start
              <select
                value={server}
                onChange={(e) => {
                  setServer(Number(e.target.value));
                  go(0, { client, server: Number(e.target.value) });
                  setPrediction("");
                }}
              >
                {[300, 900, 1200].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="check-line">
              <input
                type="checkbox"
                checked={!!simple}
                disabled={!!system}
                onChange={() => setReduced(!reduced)}
              />
              Reduce motion
            </label>
          </div>
        )}
        <div className="stage">
          {endpoint("Client")}
          <div className="packet-track">
            <div className="route-line">
              {step > 0 && (
                <motion.i
                  key={step}
                  transition={{
                    duration: simple ? 0 : 1.1 / speed,
                    ease: "easeInOut",
                  }}
                  initial={{ left: reverse ? "100%" : "0%" }}
                  animate={{ left: reverse ? "0%" : "100%" }}
                />
              )}
            </div>
            <button
              className="packet"
              onClick={() => setInspect("Packet")}
              aria-label={
                (step ? current.flag : "Waiting") + " · Inspect segment"
              }
            >
              {step > 0 && reverse && <ArrowLeft size={14} />}
              {step ? current.flag : "Waiting"}
              {step > 0 && !reverse && <ArrowRight size={14} />}
            </button>
            <div className="packet-data">
              {step ? (
                <>
                  SEQ {current.seq}
                  {current.ack !== null && <span>ACK {current.ack}</span>}
                </>
              ) : (
                "No traffic"
              )}
            </div>
          </div>
          {endpoint("Server")}
        </div>
        <div className="sim-body">
          <div className="step-tabs" aria-label="Jump to a segment">
            {frames.map((f, i) => (
              <button key={i} onClick={() => go(i)} aria-pressed={i === step}>
                <span>0{i}</span>
                {i === 0 ? "Start" : f.flag}
              </button>
            ))}
          </div>
          <div className="frame-copy" aria-live="polite">
            <h3>{current.title}</h3>
            <p>{current.description}</p>
          </div>
          {inspect === "Packet" ? (
            <div className="inspection">
              <span>SEGMENT</span>
              {step ? (
                <span>
                  {current.source} → {current.target} · SEQ {current.seq} · ACK{" "}
                  {current.ack ?? "—"}
                </span>
              ) : (
                <span>Select a device or start playback</span>
              )}
            </div>
          ) : (
            <div className="inspection">
              <span>{inspect.toUpperCase()}</span>
              <span>
                Port {inspect === "Client" ? 49152 : 443} · Start{" "}
                {inspect === "Client" ? client : server} ·{" "}
                {inspect === "Client"
                  ? current.clientState
                  : current.serverState}
              </span>
            </div>
          )}
          <input
            type="range"
            className="timeline"
            min={0}
            max={3}
            step={1}
            aria-label="Handshake timeline"
            value={step}
            onChange={(e) => go(Number(e.target.value))}
          />
          <div className="split playback">
            <div className="row">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Restart"
                title="Restart"
                onClick={() => go(0)}
              >
                <RotateCcw />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Previous step"
                onClick={() => go(step - 1)}
                disabled={step === 0}
              >
                <ChevronLeft />
              </Button>
              <Button
                size="icon"
                aria-label={playing ? "Pause" : "Play"}
                onClick={() => {
                  if (step === 3) go(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? (
                  <Pause fill="currentColor" />
                ) : (
                  <Play fill="currentColor" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Next step"
                onClick={() => go(next)}
                disabled={step === 3}
              >
                <ChevronRight />
              </Button>
            </div>
            <div className="row">
              <span className="mono">{step} / 3</span>
              <select
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              >
                {[0.5, 1, 1.5, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <details className="prediction">
          <summary>Predict the server’s acknowledgment</summary>
          <p>
            If the client starts at {client}, which ACK should the server send
            back?
          </p>
          <div className="row">
            {[client, server + 1, client + 1].map((n) => (
              <button
                key={n}
                aria-pressed={prediction === String(n)}
                onClick={() => setPrediction(String(n))}
              >
                {n}
              </button>
            ))}
          </div>
          {prediction && (
            <p role="status" className="row">
              {Number(prediction) === client + 1 ? (
                <>
                  <Check size={16} />
                  Correct. The SYN took one position.
                </>
              ) : (
                <>
                  <Info size={16} />
                  Count the client’s SYN as one position. Try again.
                </>
              )}
            </p>
          )}
        </details>
      </div>
    </div>
  );
}
