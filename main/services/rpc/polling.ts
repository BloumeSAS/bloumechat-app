import { execFile } from "child_process";
import type { BrowserWindow } from "electron";
import { MACOS_CMD } from "./scripts";
import { readForegroundWindow } from "./win32-window";
import { getBrowserUrl } from "./browser-url";
import { isBrowser } from "./identify/browsers";
import { handleReading, type Reading, type ReadingResult } from "./pipeline";

let pollTimer: ReturnType<typeof setTimeout> | null = null;
// Bumped by stopPolling: a reading still running then must neither publish nor schedule again.
let generation = 0;

// Windows is asked directly (well under a millisecond): once a second costs nothing.
const WINDOWS_INTERVAL_MS = 1_000;
// macOS starts a process at each reading, so an activity that stays the same is read less and less often.
const MAC_INTERVAL_MS = 1_500;
const MAC_MAX_INTERVAL_MS = 6_000;

async function readWindows(): Promise<Reading | null> {
  const front = readForegroundWindow();
  if (!front) return null;
  const url = (await isBrowser(front.processName))
    ? await getBrowserUrl(front.handle, front.title)
    : "";
  return url === null ? null : { ...front, url };
}

export function parseMacReading(output: string): Reading | null {
  const [processName = "", title = "", url = "", appPath = ""] = output
    .trim()
    .split("\u001f")
    .map((part) => part.trim());
  return processName
    ? { processName, title, url, exePath: appPath.replace(/\/$/, ""), pid: 0 }
    : null;
}

const readMac = () =>
  new Promise<Reading | null>((resolve) => {
    execFile(
      "osascript",
      ["-e", MACOS_CMD],
      { timeout: 3000 },
      (error, stdout) => resolve(error ? null : parseMacReading(stdout)),
    );
  });

export function startPolling(
  getWindow: () => BrowserWindow | null,
  isEnabled: () => boolean,
): void {
  if (pollTimer !== null) return;
  const isWindows = process.platform === "win32";
  // No reliable way to know the window in front on Linux.
  if (!isWindows && process.platform !== "darwin") return;
  const run = generation;
  const read = isWindows ? readWindows : readMac;
  let stable = 0;

  const nextDelay = (result: ReadingResult) => {
    if (isWindows) return WINDOWS_INTERVAL_MS;
    stable = result === "unchanged" ? stable + 1 : 0;
    return Math.min(MAC_MAX_INTERVAL_MS, MAC_INTERVAL_MS * (1 + stable));
  };

  const poll = async () => {
    let result: ReadingResult = "unchanged";
    if (isEnabled()) {
      try {
        const reading = await read();
        if (run !== generation) return;
        if (reading) result = await handleReading(reading, getWindow);
      } catch (error) {
        console.warn("[RPC] Reading the window in front failed:", error);
      }
    }
    if (run !== generation) return;
    pollTimer = setTimeout(() => void poll(), nextDelay(result));
  };

  pollTimer = setTimeout(() => void poll(), 0);
}

export function stopPolling(): void {
  generation++;
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}
