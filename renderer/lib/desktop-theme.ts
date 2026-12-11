/**
 * Mirrors the webapp's active theme (including custom theme presets) onto the desktop shell: the
 * custom title bar and every native dialog (screen picker, external-link confirmation, updater)
 * read the same CSS variables, so they no longer fall back to the light palette when the user runs a
 * custom theme.
 */

/** CSS variables the shell understands — HSL triplets ("228 59% 17%"). */
export const THEME_VAR_KEYS = [
  "--background",
  "--foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--primary",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--muted",
  "--muted-foreground",
  "--accent",
  "--accent-foreground",
  "--destructive",
  "--border",
  "--input",
  "--ring",
] as const;

export interface DesktopTheme {
  isDark: boolean;
  vars: Record<string, string>;
}

/** An HSL triplet only — anything else is dropped so a message can never inject CSS. */
const TRIPLET_RE = /^\d{1,3}(\.\d+)?\s+\d{1,3}(\.\d+)?%\s+\d{1,3}(\.\d+)?%$/;

/** Validates an untrusted payload (postMessage / stored value) into a safe theme, or null. */
export function sanitizeDesktopTheme(input: unknown): DesktopTheme | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as { isDark?: unknown; vars?: unknown };
  if (
    typeof raw.isDark !== "boolean" ||
    !raw.vars ||
    typeof raw.vars !== "object"
  )
    return null;
  const vars: Record<string, string> = {};
  for (const key of THEME_VAR_KEYS) {
    const value = (raw.vars as Record<string, unknown>)[key];
    if (typeof value === "string" && TRIPLET_RE.test(value.trim()))
      vars[key] = value.trim();
  }
  return Object.keys(vars).length > 0 ? { isDark: raw.isDark, vars } : null;
}

export function applyDesktopTheme(theme: DesktopTheme | null): void {
  if (typeof document === "undefined" || !theme) return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme.isDark);
  for (const [key, value] of Object.entries(theme.vars))
    root.style.setProperty(key, value);
}
