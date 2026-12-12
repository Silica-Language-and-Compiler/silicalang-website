/** What `POST /api/run` answers. `output` is the silica CLI's and the program's text together. */
export interface RunResponse {
  ok: boolean;
  status: number;
  output: string;
  timed_out: boolean;
  error: string;
}

export interface Diagnostic {
  /** "TypeError", "ParseError", "EffectError"... */
  kind: string;
  code: string;
  line: number;
  column: number;
  message: string;
  /** A specification section such as "3.6.3", or "" when the compiler names none. */
  section: string;
}

export interface RunReport {
  /**
   * finished: the program ran to its end. timed-out: the time limit stopped it.
   * rejected: the compiler reported errors. build-failed: it stopped for another reason.
   */
  outcome: "finished" | "timed-out" | "rejected" | "build-failed";
  /** What the program printed. */
  output: string;
  /** What the silica CLI and the compiler printed. */
  log: string;
  diagnostics: Diagnostic[];
  status: number;
}

// The CLI prints this line last, just before it starts the program.
const RUNNING = /^ +Running \S+$/;

//   TypeError error at
//   main.silica
//    line: 2
//    column: 5
//   E2008
//
//   case over int64 has no catch-all arm; ...
//   See specification: spec:sect3.6.3
const DIAGNOSTIC =
  /^(\w+) error at *\n[^\n]*\n *line: (\d+)\n *column: (\d+)\n([A-Z]\d+)\n+([\s\S]*?)(?:\nSee specification: spec:(?:sect)?([\w.-]+)|\n\n|$(?![\s\S]))/gm;

export function parseDiagnostics(log: string): Diagnostic[] {
  return [...log.matchAll(DIAGNOSTIC)].map(([, kind, line, column, code, message, section = ""]) => ({
    kind,
    code,
    line: Number(line),
    column: Number(column),
    message: message.trim(),
    section,
  }));
}

export function readRun(response: RunResponse): RunReport {
  const lines = response.output.replaceAll("\r\n", "\n").split("\n");
  const started = lines.findIndex((line) => RUNNING.test(line));
  const log = (started < 0 ? lines : lines.slice(0, started + 1)).join("\n").trimEnd();
  const output = started < 0 ? "" : lines.slice(started + 1).join("\n").replace(/\n$/, "");
  const diagnostics = started < 0 ? parseDiagnostics(log) : [];

  let outcome: RunReport["outcome"];
  if (response.timed_out) outcome = "timed-out";
  else if (started >= 0) outcome = "finished";
  else outcome = diagnostics.length > 0 ? "rejected" : "build-failed";

  return { outcome, output, log, diagnostics, status: response.status };
}

/** The exit statuses Silica gives to the atoms a `main() -> atom` usually returns. */
export function describeStatus(status: number): string {
  if (status === 2) return "Exit 2 (:ok)";
  if (status === 23) return "Exit 23 (:error)";
  return `Exit ${status}`;
}

export const isSuccess = (status: number) => status === 0 || status === 2;
