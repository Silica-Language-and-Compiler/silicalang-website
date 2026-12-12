import { useCallback, useEffect, useRef, useState } from "react";
import {
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  LinkIcon,
  PlayIcon,
  RotateCcwIcon,
  SquareIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { DEFAULT_EXAMPLE, EXAMPLE_GROUPS, exampleById } from "@/data/examples";
import { decodeProgram, encodeProgram } from "@/lib/share";
import { useModKey } from "../site/use-mod-key";
import { Editor, type Cursor, type EditorHandle } from "./editor";
import { OutputPanel } from "./output-panel";
import { useMediaQuery } from "./use-media-query";
import { useRun } from "./use-run";

/** The server answers 413 to more than this: max_source() in server/dangerous_website.silica. */
const MAX_BYTES = 32768;
const DRAFT_KEY = "silica-playground";

/** What the editor holds. `exampleId` is null for a program opened from a shared link. */
interface Program {
  source: string;
  exampleId: string | null;
}

const DEFAULT_PROGRAM: Program = { source: DEFAULT_EXAMPLE.source, exampleId: DEFAULT_EXAMPLE.id };

function loadDraft(): Program {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "");
    if (typeof draft.source === "string") {
      return { source: draft.source, exampleId: exampleById(draft.exampleId) ? draft.exampleId : null };
    }
  } catch {
    // No draft, or storage is blocked.
  }
  return DEFAULT_PROGRAM;
}

function saveDraft(program: Program) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(program));
  } catch {
    // Storage is blocked or full: the draft lasts as long as the tab.
  }
}

/** The program the address bar asks for, if it asks for one. */
async function readLink(): Promise<Program | "damaged" | null> {
  const params = new URLSearchParams(location.hash.slice(1));
  const example = exampleById(params.get("example") ?? "");
  if (example) return { source: example.source, exampleId: example.id };
  const code = params.get("code");
  if (!code) return null;
  const source = await decodeProgram(code);
  return source === null ? "damaged" : { source, exampleId: null };
}

export function Playground() {
  const editor = useRef<EditorHandle>(null);
  const [initial] = useState(loadDraft);
  const [program, setProgram] = useState<Program>(initial);
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const { state, run, stop, clear } = useRun();
  const wide = useMediaQuery("(min-width: 768px)");
  const mod = useModKey();

  const example = program.exampleId ? exampleById(program.exampleId) : undefined;
  const edited = program.source !== example?.source;
  const bytes = new TextEncoder().encode(program.source).length;
  const tooLarge = bytes > MAX_BYTES;
  const running = state.phase === "running";

  const programRef = useRef(program);
  useEffect(() => {
    programRef.current = program;
    saveDraft(program);
  }, [program]);

  /** Puts another program in the editor, with a way back when that replaces someone's work. */
  const open = useCallback(
    (next: Program, message: string) => {
      const previous = programRef.current;
      const original = previous.exampleId ? exampleById(previous.exampleId)?.source : undefined;
      const replacesWork = previous.source !== original && previous.source !== next.source;

      stop();
      clear();
      editor.current!.setSource(next.source);
      setProgram(next);
      if (replacesWork) {
        toast(message, {
          duration: 10000,
          action: {
            label: "Undo",
            onClick: () => {
              editor.current!.setSource(previous.source);
              setProgram(previous);
            },
          },
        });
      }
    },
    [clear, stop],
  );

  useEffect(() => {
    const followLink = async () => {
      const linked = await readLink();
      if (!linked) return;
      // Drop the fragment, so a reload brings back the edits and not the link's program again.
      history.replaceState(null, "", location.pathname);
      if (linked === "damaged") toast.error("This link is damaged, so its program could not be opened.");
      else open(linked, linked.exampleId ? "Opened the example." : "Opened the shared program.");
    };
    void followLink();
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, [open]);

  const execute = async () => {
    if (running || tooLarge) return;
    editor.current!.showDiagnostics([]);
    const result = await run(programRef.current.source);
    if (result.phase === "done") editor.current?.showDiagnostics(result.report.diagnostics);
  };

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error("The browser did not allow copying.");
    }
  };

  const share = async () => {
    const link = `${location.origin}${location.pathname}#${
      edited ? `code=${await encodeProgram(program.source)}` : `example=${program.exampleId}`
    }`;
    await copy(link, "Link copied. It holds the whole program.");
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([program.source], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${program.exampleId ?? "main"}.silica`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b px-2 sm:px-3">
        <h1 className="sr-only">Playground</h1>
        <Select
          value={program.exampleId}
          onValueChange={(id) => {
            const next = exampleById(id ?? "");
            if (next) open({ source: next.source, exampleId: next.id }, `Opened “${next.title}”.`);
          }}
        >
          <SelectTrigger aria-label="Example program" className="w-40 sm:w-52">
            <SelectValue>{example?.title ?? "Shared program"}</SelectValue>
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false} className="w-80">
            {EXAMPLE_GROUPS.map((group) => (
              <SelectGroup key={group.label}>
                <SelectLabel>{group.label}</SelectLabel>
                {group.items.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    <span>{item.title}</span>
                    <span className="ml-auto self-center text-xs text-muted-foreground">{item.hint}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        {example && edited && (
          <span className="hidden text-xs text-muted-foreground sm:inline">Edited</span>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <Button variant="ghost" onClick={share} aria-label="Copy a link to this program">
            <LinkIcon />
            <span className="hidden sm:inline">Share</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="icon" aria-label="More actions" />}
            >
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => copy(program.source, "Program copied.")}>
                <CopyIcon />
                Copy program
              </DropdownMenuItem>
              <DropdownMenuItem onClick={download}>
                <DownloadIcon />
                Download .silica
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={!example || !edited}
                onClick={() =>
                  open({ source: example!.source, exampleId: example!.id }, "Went back to the original example.")
                }
              >
                <RotateCcwIcon />
                Reset example
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {running ? (
            <Button variant="outline" onClick={stop} className="min-w-20">
              <SquareIcon />
              Stop
            </Button>
          ) : (
            <Button onClick={execute} disabled={tooLarge} className="min-w-20">
              <PlayIcon />
              Run
              <Kbd className="hidden bg-primary-foreground/15 text-primary-foreground md:inline-flex">
                {mod}↵
              </Kbd>
            </Button>
          )}
        </div>
      </div>

      <ResizablePanelGroup
        key={wide ? "wide" : "narrow"}
        orientation={wide ? "horizontal" : "vertical"}
        className="min-h-0 flex-1"
      >
        <ResizablePanel defaultSize="58" minSize="25" className="bg-code">
          <Editor
            ref={editor}
            initialSource={program.source}
            onChange={(source) => setProgram((now) => ({ ...now, source }))}
            onCursor={setCursor}
            onRun={execute}
          />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="42" minSize="20">
          <OutputPanel
            state={state}
            mod={mod}
            onGoTo={(line, column) => editor.current!.goTo(line, column)}
          />
        </ResizablePanel>
      </ResizablePanelGroup>

      <footer className="flex h-8 shrink-0 items-center gap-4 border-t px-4 text-xs text-muted-foreground">
        <span className="tabular-nums">Line {cursor.line}, column {cursor.column}</span>
        <span className={tooLarge ? "text-destructive" : "hidden tabular-nums sm:inline"}>
          {(bytes / 1024).toFixed(1)} of 32 KiB{tooLarge && ": too large to run"}
        </span>
        <span className="ml-auto truncate">
          Runs on this server<span className="hidden sm:inline"> with silica run, for up to 60 seconds</span>
        </span>
      </footer>
      <Toaster position="bottom-center" />
    </div>
  );
}
