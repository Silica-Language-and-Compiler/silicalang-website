import { useCallback, useRef, useState } from "react";
import { readRun, type RunReport, type RunResponse } from "@/lib/run-output";

export type RunState =
  | { phase: "idle" }
  | { phase: "running"; startedAt: number }
  | { phase: "done"; report: RunReport; milliseconds: number }
  | { phase: "failed"; title: string; detail: string }
  | { phase: "stopped" };

async function post(source: string, signal: AbortSignal): Promise<RunState> {
  const startedAt = performance.now();
  let text: string;
  let status: number;
  try {
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: source,
      signal,
    });
    status = response.status;
    text = await response.text();
  } catch {
    if (signal.aborted) return { phase: "stopped" };
    return {
      phase: "failed",
      title: "The server could not be reached",
      detail: "Check your connection, then run the program again.",
    };
  }

  let answer: RunResponse;
  try {
    answer = JSON.parse(text);
  } catch {
    return {
      phase: "failed",
      title: "The server sent an answer this page cannot read",
      detail: `HTTP ${status}`,
    };
  }
  if (!answer.ok) {
    return {
      phase: "failed",
      title: status === 429 ? "The playground is busy" : "The program was not run",
      detail: answer.error,
    };
  }
  return { phase: "done", report: readRun(answer), milliseconds: performance.now() - startedAt };
}

export function useRun() {
  const [state, setState] = useState<RunState>({ phase: "idle" });
  const current = useRef<AbortController>(null);

  const run = useCallback(async (source: string): Promise<RunState> => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setState({ phase: "running", startedAt: performance.now() });
    const next = await post(source, controller.signal);
    if (current.current === controller) setState(next);
    return next;
  }, []);

  const stop = useCallback(() => current.current?.abort(), []);
  const clear = useCallback(() => setState({ phase: "idle" }), []);

  return { state, run, stop, clear };
}
