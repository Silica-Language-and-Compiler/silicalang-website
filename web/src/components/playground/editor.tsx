import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, indentOnInput, indentUnit } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { EditorState, Prec, type Text } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import type { Diagnostic } from "@/lib/run-output";
import { silica } from "./silica-language";

export interface EditorHandle {
  setSource: (source: string) => void;
  showDiagnostics: (diagnostics: Diagnostic[]) => void;
  goTo: (line: number, column: number) => void;
  focus: () => void;
}

export interface Cursor {
  line: number;
  column: number;
}

interface Props {
  ref: Ref<EditorHandle>;
  initialSource: string;
  onChange: (source: string) => void;
  onCursor: (cursor: Cursor) => void;
  onRun: () => void;
}

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "0.84rem", backgroundColor: "transparent", color: "var(--foreground)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.7" },
  ".cm-content": { padding: "0.75rem 0 3rem", caretColor: "var(--primary)" },
  ".cm-cursor": { borderLeftColor: "var(--primary)", borderLeftWidth: "2px" },
  ".cm-gutters": { backgroundColor: "transparent", color: "var(--muted-foreground)", border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { opacity: "0.65", paddingRight: "0.75rem" },
  ".cm-gutter-lint": { width: "1.1rem" },
  ".cm-activeLine": { backgroundColor: "color-mix(in oklab, var(--primary) 6%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--foreground)", opacity: "1" },
  ".cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
    backgroundColor: "color-mix(in oklab, var(--primary) 24%, transparent)",
  },
  ".cm-selectionMatch": { backgroundColor: "color-mix(in oklab, var(--primary) 14%, transparent)" },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "color-mix(in oklab, var(--primary) 20%, transparent)",
    color: "inherit",
  },
  ".cm-tooltip": {
    backgroundColor: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    overflow: "hidden",
    boxShadow: "0 8px 24px rgb(0 0 0 / 0.14)",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "var(--font-mono)" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "0.2rem 0.6rem" },
  ".cm-tooltip-autocomplete ul li[aria-selected]": {
    backgroundColor: "var(--accent)",
    color: "var(--accent-foreground)",
  },
  ".cm-diagnostic": { padding: "0.5rem 0.75rem", fontFamily: "var(--font-sans)", fontSize: "0.8rem" },
  ".cm-diagnostic-error": { borderLeftColor: "var(--destructive)" },
  ".cm-panels": { backgroundColor: "var(--card)", color: "var(--foreground)" },
  ".cm-panels.cm-panels-bottom": { borderTop: "1px solid var(--border)" },
  ".cm-textfield, .cm-button": {
    backgroundColor: "var(--background)",
    backgroundImage: "none",
    border: "1px solid var(--input)",
    borderRadius: "var(--radius-sm)",
  },
});

/** The document position of a 1-based line and column, kept inside the document. */
function positionOf(doc: Text, line: number, column: number): number {
  const target = doc.line(Math.min(Math.max(line, 1), doc.lines));
  return Math.min(target.from + Math.max(column - 1, 0), target.to);
}

export function Editor({ ref, initialSource, onChange, onCursor, onRun }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  // The editor is built once; it reaches the current callbacks through this.
  const handlers = useRef({ onChange, onCursor, onRun });
  useEffect(() => {
    handlers.current = { onChange, onCursor, onRun };
  });

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initialSource,
        extensions: [
          // Ahead of the default keymap, which binds Mod-Enter to "insert a blank line".
          Prec.highest(
            keymap.of([{ key: "Mod-Enter", run: () => (handlers.current.onRun(), true) }]),
          ),
          lintGutter(),
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          highlightSelectionMatches(),
          drawSelection(),
          history(),
          indentOnInput(),
          indentUnit.of("    "),
          EditorState.tabSize.of(4),
          bracketMatching(),
          closeBrackets(),
          autocompletion(),
          silica,
          theme,
          keymap.of([
            ...closeBracketsKeymap,
            ...completionKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...defaultKeymap,
            indentWithTab,
          ]),
          EditorView.contentAttributes.of({
            "aria-label": "Silica source. Press Escape, then Tab, to leave the editor.",
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) handlers.current.onChange(update.state.doc.toString());
            if (update.docChanged || update.selectionSet) {
              const head = update.state.selection.main.head;
              const line = update.state.doc.lineAt(head);
              handlers.current.onCursor({ line: line.number, column: head - line.from + 1 });
            }
          }),
        ],
      }),
    });
    view.current = editor;
    return () => editor.destroy();
    // initialSource is only the first document; later ones arrive through setSource.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    setSource(source) {
      const editor = view.current!;
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: source },
        selection: { anchor: 0 },
        scrollIntoView: true,
      });
      editor.dispatch(setDiagnostics(editor.state, []));
    },
    showDiagnostics(diagnostics) {
      const { state } = view.current!;
      view.current!.dispatch(
        setDiagnostics(
          state,
          diagnostics.map((d) => {
            const from = positionOf(state.doc, d.line, d.column);
            const line = state.doc.lineAt(from);
            const word = state.wordAt(from);
            const to = word && word.to > from ? word.to : Math.min(from + 1, line.to);
            return { from, to, severity: "error" as const, message: `${d.code}: ${d.message}` };
          }),
        ),
      );
    },
    goTo(line, column) {
      const editor = view.current!;
      const anchor = positionOf(editor.state.doc, line, column);
      editor.dispatch({
        selection: { anchor },
        effects: EditorView.scrollIntoView(anchor, { y: "center" }),
      });
      editor.focus();
    },
    focus: () => view.current!.focus(),
  }), []);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
