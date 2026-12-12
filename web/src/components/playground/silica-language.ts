import { completeAnyWord, completeFromList } from "@codemirror/autocomplete";
import { HighlightStyle, LanguageSupport, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";

const words = (text: string) => text.trim().split(/\s+/);

const TYPES = words(`
  actor_ref atom boolean char dangerous_actor_ref device_actor_ref float16 float32 float64 int8
  int16 int32 int64 List string supervisor_ref timer_ref uint8 uint16 uint32 uint64 unit
`);

const KEYWORDS = words(`
  actor and atomic band bnot bor buf bxor call_supervisor case cast concurrency con_time_fn core_id
  device_io device_window effect efficiency_cores else end enum export false fn for from hot_swap if
  impl import inline_fn lifetime mailbox mem module network_io normal not of or performance_cores
  proc produces provided pub pure recv ref region register_rwr required return rotl rotr sar
  sequence shl shr spawn spawn_dangerous spawn_device spawn_device_registered spawn_registered
  spawn_registered_supervisor struct trait true type underscore use where
`);

const isType = new Set(TYPES);
const isKeyword = new Set(KEYWORDS);

const language = StreamLanguage.define<{ comment: number }>({
  name: "silica",
  // Block comments {- -} nest, so the state is how deep the reader is.
  startState: () => ({ comment: 0 }),
  token(stream, state) {
    if (state.comment > 0) {
      if (stream.match("{-")) state.comment += 1;
      else if (stream.match("-}")) state.comment -= 1;
      else stream.next();
      return "comment";
    }
    if (stream.eatSpace()) return null;
    if (stream.match("{-")) {
      state.comment = 1;
      return "comment";
    }
    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }
    if (stream.match(/^"(?:\\.|[^"\\])*"?/)) return "string";
    if (stream.match(/^:[A-Za-z_]\w*/)) return "atom";
    if (stream.match(/^0[xX][0-9A-Fa-f]+/) || stream.match(/^\d+(?:\.\d+)?/)) return "number";
    if (stream.match(/^(?:<-|->|==|!=|<=|>=|[+\-*/%=<>|&!@])/)) return "operator";
    if (stream.match(/^[A-Za-z_]\w*/)) {
      const word = stream.current();
      if (isType.has(word)) return "typeName";
      if (isKeyword.has(word)) return "keyword";
      return stream.match(/^\s*[([]/, false) ? "variableName.function" : "variableName";
    }
    stream.next();
    return null;
  },
  languageData: {
    commentTokens: { line: "//", block: { open: "{-", close: "-}" } },
    closeBrackets: { brackets: ["(", "[", "{", '"'] },
    indentOnInput: /^\s*(?:produces|end|\})$/,
  },
});

const highlight = HighlightStyle.define([
  { tag: tags.keyword, color: "var(--syntax-keyword)" },
  { tag: tags.typeName, color: "var(--syntax-type)" },
  { tag: tags.function(tags.variableName), color: "var(--syntax-function)" },
  { tag: tags.atom, color: "var(--syntax-atom)" },
  { tag: tags.number, color: "var(--syntax-number)" },
  { tag: tags.string, color: "var(--syntax-string)" },
  { tag: tags.comment, color: "var(--syntax-comment)" },
  { tag: tags.operator, color: "var(--syntax-punctuation)" },
]);

export const silica = new LanguageSupport(language, [
  syntaxHighlighting(highlight),
  language.data.of({
    autocomplete: completeFromList([
      ...TYPES.map((label) => ({ label, type: "type" })),
      ...KEYWORDS.map((label) => ({ label, type: "keyword" })),
    ]),
  }),
  language.data.of({ autocomplete: completeAnyWord }),
]);
