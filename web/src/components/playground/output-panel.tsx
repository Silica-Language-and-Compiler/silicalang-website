import { useEffect, useState } from "react";
import { ArrowUpRightIcon, TerminalIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SPEC } from "@/data/site";
import { describeStatus, isSuccess, type Diagnostic, type RunReport } from "@/lib/run-output";
import { cn } from "@/lib/utils";
import { CopyButton } from "../site/copy-button";
import type { RunState } from "./use-run";

interface Props {
  state: RunState;
  mod: string;
  onGoTo: (line: number, column: number) => void;
}

const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} s`;

function useElapsed(startedAt: number | null): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const tick = () => setElapsed(performance.now() - startedAt);
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [startedAt]);
  return elapsed;
}

function ResultBadge({ report }: { report: RunReport }) {
  const tone = {
    good: "bg-success/10 text-success",
    warn: "bg-warning/10 text-warning",
    bad: "bg-destructive/10 text-destructive",
  };
  if (report.outcome === "timed-out") return <Badge className={tone.warn}>Timed out</Badge>;
  if (report.outcome === "rejected") return <Badge className={tone.bad}>Did not compile</Badge>;
  if (report.outcome === "build-failed") return <Badge className={tone.bad}>Build failed</Badge>;
  return (
    <Badge className={isSuccess(report.status) ? tone.good : tone.warn}>
      {describeStatus(report.status)}
    </Badge>
  );
}

function DiagnosticCard({ diagnostic: d, onGoTo }: { diagnostic: Diagnostic; onGoTo: Props["onGoTo"] }) {
  return (
    <li className="rounded-xl border border-destructive/25 bg-destructive/5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium text-destructive">{d.code}</span>
        <span className="text-sm text-muted-foreground">{d.kind}</span>
        <Button variant="outline" size="xs" className="ml-auto" onClick={() => onGoTo(d.line, d.column)}>
          Go to line {d.line}, column {d.column}
        </Button>
      </div>
      <p className="mt-2 font-mono text-[0.84rem] leading-6 whitespace-pre-wrap">{d.message}</p>
      {d.section && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          The rule is in section {d.section} of the{" "}
          <a
            href={SPEC}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-4 hover:underline"
          >
            specification
            <ArrowUpRightIcon className="size-3" />
          </a>
          , or run <code className="font-mono">silica spec --section {d.section}</code>
        </p>
      )}
    </li>
  );
}

function Pre({ children, className }: { children: string; className?: string }) {
  return (
    <pre className={cn("p-4 font-mono text-[0.84rem] leading-6 break-words whitespace-pre-wrap", className)}>
      {children}
    </pre>
  );
}

function Report({ report, onGoTo }: { report: RunReport; onGoTo: Props["onGoTo"] }) {
  switch (report.outcome) {
    case "rejected":
      return (
        <ul className="space-y-3 p-4">
          {report.diagnostics.map((d, i) => (
            <DiagnosticCard key={i} diagnostic={d} onGoTo={onGoTo} />
          ))}
        </ul>
      );
    case "build-failed":
      return (
        <div className="p-4">
          <Alert variant="destructive">
            <TriangleAlertIcon />
            <AlertTitle>The build stopped without a compiler error</AlertTitle>
            <AlertDescription>
              The build log has the details. A program also needs a <code>main</code> function.
            </AlertDescription>
          </Alert>
        </div>
      );
    case "timed-out":
      return (
        <>
          <div className="p-4 pb-0">
            <Alert>
              <TriangleAlertIcon />
              <AlertTitle>Stopped at the 60 second limit</AlertTitle>
              <AlertDescription>
                Compiling and running share the limit. Anything printed before then is below.
              </AlertDescription>
            </Alert>
          </div>
          {report.output && <Pre>{report.output}</Pre>}
        </>
      );
    case "finished":
      return report.output ? (
        <Pre>{report.output}</Pre>
      ) : (
        <p className="p-4 text-sm text-muted-foreground">The program ran and printed nothing.</p>
      );
  }
}

export function OutputPanel({ state, mod, onGoTo }: Props) {
  const [tab, setTab] = useState("output");
  const elapsed = useElapsed(state.phase === "running" ? state.startedAt : null);
  const report = state.phase === "done" ? state.report : null;

  useEffect(() => {
    if (state.phase === "running") setTab("output");
  }, [state.phase]);

  const copyText = report && (tab === "log" ? report.log : report.output);

  return (
    <Tabs value={tab} onValueChange={setTab} className="h-full min-h-0 gap-0 bg-card">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-2">
        <TabsList variant="line">
          <TabsTrigger value="output" className="px-2.5">Output</TabsTrigger>
          <TabsTrigger value="log" className="px-2.5" disabled={!report}>Build log</TabsTrigger>
        </TabsList>
        <div role="status" className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          {state.phase === "running" && (
            <>
              <Spinner className="size-3.5" />
              <span>Running</span>
            </>
          )}
          {state.phase === "done" && (
            <>
              <span className="tabular-nums">{seconds(state.milliseconds)}</span>
              <ResultBadge report={state.report} />
            </>
          )}
        </div>
        {copyText && <CopyButton text={copyText} label="Copy this text" />}
      </div>

      <TabsContent value="output" className="min-h-0 overflow-auto">
        {state.phase === "idle" && (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon"><TerminalIcon /></EmptyMedia>
              <EmptyTitle>Run the program to see what it prints</EmptyTitle>
              <EmptyDescription>
                Press the Run button
                <span className="hidden md:inline">, or <Kbd>{mod}Enter</Kbd> in the editor</span>.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {state.phase === "running" && (
          <div className="p-4 text-sm text-muted-foreground">
            <p className="tabular-nums">Compiling and running… {seconds(elapsed)}</p>
            {elapsed > 5000 && (
              <p className="mt-2 max-w-sm leading-relaxed">
                Programs run one at a time, so this one may be waiting for another to finish.
              </p>
            )}
          </div>
        )}
        {state.phase === "stopped" && (
          <p className="max-w-sm p-4 text-sm leading-relaxed text-muted-foreground">
            You stopped waiting for this run. The server may still be finishing it, so the next run can
            start a little later.
          </p>
        )}
        {state.phase === "failed" && (
          <div className="p-4">
            <Alert variant="destructive">
              <TriangleAlertIcon />
              <AlertTitle>{state.title}</AlertTitle>
              <AlertDescription>{state.detail}</AlertDescription>
            </Alert>
          </div>
        )}
        {report && <Report report={report} onGoTo={onGoTo} />}
      </TabsContent>
      <TabsContent value="log" className="min-h-0 overflow-auto">
        {report && <Pre className="text-xs text-muted-foreground">{report.log}</Pre>}
      </TabsContent>
    </Tabs>
  );
}
