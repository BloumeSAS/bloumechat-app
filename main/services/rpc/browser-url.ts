import { execFile } from "child_process";
import { BROWSER_URL_CMD } from "./scripts";

const BROWSERS = new Set([
  "chrome",
  "firefox",
  "msedge",
  "opera",
  "brave",
  "vivaldi",
]);
const MIN_GAP_MS = 5_000;

const CACHE_LIMIT = 50;
// Page already read: going back to a tab starts no process.
const cache = new Map<string, string>();
let lastRunAt = 0;

export function isBrowser(processName: string): boolean {
  return BROWSERS.has(processName.toLowerCase());
}

/**
 * The URL shown by a browser window, or null when it cannot be read yet (the previous lookup is
 * too recent): the caller then waits for its next reading.
 */
export function getBrowserUrl(
  handle: string,
  title: string,
): Promise<string | null> {
  const key = `${handle}|${title}`;
  const known = cache.get(key);
  if (known !== undefined) return Promise.resolve(known);
  if (!/^\d+$/.test(handle) || Date.now() - lastRunAt < MIN_GAP_MS) {
    return Promise.resolve(null);
  }
  lastRunAt = Date.now();
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-WindowStyle",
        "Hidden",
        "-Command",
        BROWSER_URL_CMD.replace("__HWND__", handle),
      ],
      { timeout: 5_000, windowsHide: true },
      (err, stdout) => {
        const url = err ? "" : stdout.trim();
        if (cache.size >= CACHE_LIMIT) {
          const oldest = cache.keys().next().value;
          if (oldest !== undefined) cache.delete(oldest);
        }
        cache.set(key, url);
        resolve(url);
      },
    );
  });
}
