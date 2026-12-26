"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, RotateCcw, Terminal } from "lucide-react";
import { Button, Loading, Problem } from "@shared/ui/primitives";
import hashes from "@/lib/machine-assets.json";
import { errorText } from "@/lib/api";

async function loadPart(name: keyof typeof hashes, signal: AbortSignal) {
  const response = await fetch("/machine-runtime/" + name, {
    signal,
    credentials: "omit",
  });
  if (!response.ok)
    throw new Error("Machine files are unavailable on this installation.");
  const buffer = await response.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const hash = Array.from(new Uint8Array(digest), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== hashes[name])
    throw new Error("Machine file verification failed.");
  return buffer;
}

async function mediaFor(id: string, signal: AbortSignal) {
  const response = await fetch("/api/v1/machines/" + id + "/boot", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Nulvaryx": "1" },
    body: "{}",
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail ?? "Unable to load the exercise.");
  }
  return response.arrayBuffer();
}

export function MachineConsole({
  id,
  selectFlag,
}: {
  id: string;
  selectFlag?: (value: string) => void;
}) {
  const worker = useRef<Worker | null>(null);
  const screen = useRef<HTMLPreElement>(null);
  const command = useRef<HTMLInputElement>(null);
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = window.setTimeout(
      () => fail("Linux took too long to start. Reboot to try again."),
      60000,
    );
    function dispose() {
      window.clearTimeout(timeout);
      controller.abort();
      worker.current?.terminate();
      worker.current = null;
    }
    function fail(message: string) {
      if (signal.aborted) return;
      dispose();
      setError(message);
      setRunning(false);
    }
    async function boot() {
      const [bios, kernel, wasm, initrd] = await Promise.all([
        loadPart("seabios.bin", signal),
        loadPart("buildroot.bin", signal),
        loadPart("v86.wasm", signal),
        mediaFor(id, signal),
      ]);
      if (signal.aborted) return;
      const vm = new Worker("/machine-runtime/worker.js?use-scheduling-api");
      worker.current = vm;
      vm.onerror = () => fail("The virtual machine stopped unexpectedly.");
      let buffer = "";
      let ready = false;
      vm.onmessage = ({ data }: MessageEvent<string>) => {
        if (signal.aborted || typeof data !== "string") return;
        // Only inert text from the guest serial port reaches the document.
        buffer = (buffer + data)
          .slice(-32768)
          .replace(/\u001b\[[0-9;?]*[a-zA-Z]/g, "")
          .replace(/[^\t\n -~]/g, "");
        if (
          /^NX_CONSOLE_ENDED$/m.test(buffer) ||
          buffer.includes("Kernel panic - not syncing")
        ) {
          fail("The guest has shut down. Reboot to reopen the console.");
          return;
        }
        if (!ready && buffer.includes("guest$ ")) {
          ready = true;
          window.clearTimeout(timeout);
          setRunning(true);
        }
        setOutput(buffer);
      };
      vm.postMessage({ bios, kernel, wasm, initrd }, [
        bios,
        kernel,
        wasm,
        initrd,
      ]);
    }
    boot().catch((e) => fail(errorText(e)));
    return dispose;
  }, [cycle, id]);

  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight;
  }, [output]);

  function run(e: FormEvent) {
    e.preventDefault();
    const input = command.current;
    if (!input || !worker.current || !running) return;
    worker.current.postMessage(input.value + "\n");
    if (input.value)
      history.current = [...history.current.slice(-29), input.value];
    cursor.current = history.current.length;
    input.value = "";
    input.focus();
  }

  function reboot() {
    setRunning(false);
    setOutput("");
    setError("");
    history.current = [];
    cursor.current = 0;
    if (command.current) command.current.value = "";
    setCycle((n) => n + 1);
  }

  return (
    <section className="console-panel panel" aria-label="Linux console">
      <div className="console-title split">
        <h2 className="row">
          <Terminal size={18} /> Linux console
        </h2>
        <span className={running ? "success" : "fine"} role="status">
          {running ? "Running" : error ? "Offline" : "Starting"}
        </span>
      </div>
      <div className="console-surface">
        {!running && !error && <Loading label="Booting Linux in this tab…" />}
        {error && <Problem text={error} />}
        <pre
          ref={screen}
          tabIndex={0}
          role="log"
          aria-label="Terminal output"
          aria-live="off"
        >
          {selectFlag
            ? output.split(/(NX\{[a-f0-9]{20}\})/g).map((text, i) =>
                i % 2 ? (
                  <button
                    className="terminal-flag"
                    key={i}
                    type="button"
                    title="Fill in this flag"
                    onClick={() => selectFlag(text)}
                  >
                    {text}
                  </button>
                ) : (
                  text
                ),
              )
            : output}
        </pre>
        <form onSubmit={run}>
          <span aria-hidden="true">$</span>
          <input
            ref={command}
            aria-label="Linux command"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={512}
            disabled={!running}
            placeholder={running ? "Try cat README" : "Waiting for the guest…"}
            onKeyDown={(e) => {
              if (
                e.ctrlKey &&
                e.key === "c" &&
                !window.getSelection()?.toString()
              ) {
                e.preventDefault();
                worker.current?.postMessage("\u0003");
                e.currentTarget.value = "";
              }
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              cursor.current = Math.max(
                0,
                Math.min(
                  history.current.length,
                  cursor.current + (e.key === "ArrowUp" ? -1 : 1),
                ),
              );
              e.currentTarget.value = history.current[cursor.current] ?? "";
            }}
          />
          <Button type="submit" disabled={!running} size="small">
            Run <ArrowUp size={15} />
          </Button>
        </form>
      </div>
      <div className="console-foot split">
        <span className="fine">
          Reboot restores the files. Your timer and flags stay the same.
        </span>
        <Button variant="secondary" size="small" onClick={reboot}>
          <RotateCcw size={14} /> Reboot
        </Button>
      </div>
    </section>
  );
}
