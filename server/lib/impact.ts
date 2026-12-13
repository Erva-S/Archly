export { impactFor } from "./analyze.js";

/** Cheap heuristic used only for a risk hint, never for the graph itself. */
export function isEntryPointHint(path: string): boolean {
  return /(^|\/)(main|index|app|server|manage)\.(ts|tsx|js|jsx|py|go|rb)$/.test(path);
}
