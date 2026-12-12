import { useEffect, useState } from "react";

/** "⌘" on Apple devices and "Ctrl " elsewhere. Renders "⌘" on the server, then corrects itself. */
export function useModKey(): string {
  const [mod, setMod] = useState("⌘");
  useEffect(() => {
    if (!/Mac|iPhone|iPad/.test(navigator.platform)) setMod("Ctrl ");
  }, []);
  return mod;
}
