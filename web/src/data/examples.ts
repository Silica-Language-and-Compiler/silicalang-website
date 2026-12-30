/**
 * The playground's example programs. Each one is a real file in src/examples/, so it can be run
 * with `silica run`; scripts/ci.sh does that for all of them.
 */
const files = import.meta.glob<string>("../examples/*.silica", {
  query: "?raw",
  import: "default",
  eager: true,
});

export interface Example {
  id: string;
  title: string;
  hint: string;
  source: string;
}

const example = (id: string, title: string, hint: string): Example => ({
  id,
  title,
  hint,
  source: files[`../examples/${id}.silica`],
});

/**
 * Actors and supervisors come first, because that is how a Silica program is designed. The
 * playground opens with the first example.
 */
export const EXAMPLE_GROUPS: { label: string; items: Example[] }[] = [
  {
    label: "Actors and supervisors",
    items: [
      example("counter", "An actor with call", "Stateful, replies"),
      example("room", "An actor with cast", "Stateful, no reply"),
      example("messages", "Two actors", "Stateless, sending by cast"),
      example("restart", "A supervisor", "Restarts a stateful worker"),
      example("countdown", "Countdown", "Stateful, driven by timers"),
    ],
  },
  {
    label: "Basics",
    items: [
      example("hello", "Hello, world", "The device_io effect"),
      example("arithmetic", "Arithmetic", "Integers and precedence"),
      example("functions", "Functions", "Typed parameters and results"),
      example("booleans", "Booleans", "Comparisons"),
      example("strings", "Strings", "Joining with concat"),
    ],
  },
  {
    label: "Map, filter, reduce",
    items: [
      example("map", "Map", "Change every element"),
      example("filter", "Filter", "Keep some elements"),
      example("reduce", "Reduce", "Fold a list into one value"),
      example("pipeline", "List pipeline", "All three together"),
    ],
  },
  {
    label: "Control flow",
    items: [
      example("case", "Case and guards", "Patterns with conditions"),
      example("recursion", "Recursion", "Factorial"),
    ],
  },
  {
    label: "Data",
    items: [
      example("records", "Records", "Named fields"),
      example("tuples", "Tuples", "Tagged results"),
      example("lists", "Lists", "Head and tail patterns"),
      example("shapes", "Sum types", "Matching tagged tuples"),
    ],
  },
  {
    label: "Vector instructions",
    items: [example("sand", "Falling sand", "16 cells at a time, SSE2")],
  },
];

export const EXAMPLES = EXAMPLE_GROUPS.flatMap((group) => group.items);
export const DEFAULT_EXAMPLE = EXAMPLES[0];
export const exampleById = (id: string) => EXAMPLES.find((item) => item.id === id);
