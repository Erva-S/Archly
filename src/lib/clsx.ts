/** Tiny class-name joiner so components stay readable without a dependency. */
export function clsx(
  ...parts: Array<string | false | null | undefined>
): string {
  return parts.filter(Boolean).join(" ");
}
