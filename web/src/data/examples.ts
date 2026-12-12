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

export const EXAMPLE_GROUPS: { label: string; items: Example[] }[] = [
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
      example("pipeline", "List pipeline", "map, filter and fold"),
    ],
  },
  {
    label: "Concurrency",
    items: [example("countdown", "Countdown", "An actor driven by timers")],
  },
];

export const EXAMPLES = EXAMPLE_GROUPS.flatMap((group) => group.items);
export const DEFAULT_EXAMPLE = EXAMPLES[0];
export const exampleById = (id: string) => EXAMPLES.find((item) => item.id === id);
