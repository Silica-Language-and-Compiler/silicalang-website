/** The official extensions, in menu order. `repo` is also the sibling checkout folder's name. */
export const EXTENSIONS = [
  { name: "fs", repo: "extension-fs", summary: "Make, copy, rename, link and remove files and folders" },
  { name: "io", repo: "extension-io", summary: "Read, write and copy streams a chunk at a time" },
  { name: "process", repo: "extension-process", summary: "Environment, ids, current folder, and starting programs" },
  { name: "path", repo: "extension-path", summary: "Path strings, directory listings and file metadata" },
  { name: "math", repo: "extension-math", summary: "Integer helpers, rounding and float functions" },
  { name: "gpu", repo: "extension-gpu", summary: "GPU compute on a Mac through Metal: kernels, buffers and ready-made operations" },
  { name: "gui", repo: "extension-gui", summary: "Native Mac windows and widgets through AppKit: menus, dialogs, a canvas, mouse, keys and timers" },
  { name: "test", repo: "extension-test", summary: "Typed checks and reports for silica test" },
  { name: "example", repo: "extension-example", summary: "The template for writing your own extension" },
] as const;

export type ExtensionName = (typeof EXTENSIONS)[number]["name"];
