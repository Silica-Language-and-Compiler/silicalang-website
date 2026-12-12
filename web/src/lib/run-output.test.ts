import assert from "node:assert/strict";
import test from "node:test";
import { readRun, type RunResponse } from "./run-output.ts";

const response = (output: string, extra: Partial<RunResponse> = {}): RunResponse => ({
  ok: true,
  status: 2,
  output,
  timed_out: false,
  error: "",
  ...extra,
});

const built = `   Compiling 3 (1 module) with silica-999887-macos-applesilicon
  Assembling 3 (2 of 2 changed)
     Linking 3
    Finished /tmp/silica-www/.silica-build/3/3
     Running /tmp/silica-www/.silica-build/3/3
`;

const rejected = `   Compiling 3 (1 module) with silica-999887-macos-applesilicon
❌ Compilation error: 
TypeError error at 
3.silica
 line: 2
 column: 5
E2008

case over int64 has no catch-all arm; add \`_: int64 -> ...\` as the last arm
See specification: spec:sect3.6.3

error: compilation failed (exit 1); full log: /tmp/silica-www/.silica-build/3/compile.log
`;

test("separates the program's output from the build log", () => {
  const report = readRun(response(`${built}Hello, world!\n`));
  assert.equal(report.outcome, "finished");
  assert.equal(report.output, "Hello, world!");
  assert.match(report.log, /Running \S+$/);
});

test("keeps program output that looks like the build log", () => {
  const report = readRun(response(`${built}     Running /fake\n\n  indented\n`));
  assert.equal(report.output, "     Running /fake\n\n  indented");
});

test("reads a compiler error", () => {
  const report = readRun(response(rejected, { status: 1 }));
  assert.equal(report.outcome, "rejected");
  assert.deepEqual(report.diagnostics, [
    {
      kind: "TypeError",
      code: "E2008",
      line: 2,
      column: 5,
      message: "case over int64 has no catch-all arm; add `_: int64 -> ...` as the last arm",
      section: "3.6.3",
    },
  ]);
});

test("reads a compiler error that names no section", () => {
  const report = readRun(response(rejected.replace(/See spec.*\n/, ""), { status: 1 }));
  assert.equal(report.diagnostics.length, 1);
  assert.equal(report.diagnostics[0].section, "");
  assert.match(report.diagnostics[0].message, /as the last arm$/);
});

test("a build that stops without a compiler error is build-failed", () => {
  const report = readRun(response("     Linking 3\nld: symbol(s) not found\nerror: linking failed\n", { status: 1 }));
  assert.equal(report.outcome, "build-failed");
  assert.match(report.log, /linking failed/);
});

test("a timeout keeps what was printed", () => {
  const report = readRun(response(`${built}tick\n`, { timed_out: true, status: -1 }));
  assert.equal(report.outcome, "timed-out");
  assert.equal(report.output, "tick");
});
