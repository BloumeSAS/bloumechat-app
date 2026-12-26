import type { BrowserWindow } from "electron";
import type { RpcActivity } from "../../types/ipc";
import { classifyActivity, activityKey, sanitizeText } from "./classify";
import { getIconDataUrl } from "./icons";
import { identifyProgram } from "./identify";
import { BLOCKLIST } from "./data";

export type ReadingResult = "changed" | "blocked" | "unchanged";

/** What is in front of the screen. */
export interface Reading {
  processName: string;
  title: string;
  exePath: string;
  url: string;
  /** 0 when the system does not tell it. */
  pid: number;
}

type GetWindow = () => BrowserWindow | null;

/** The rest of a title (a page number, a counter…) may change all the time. */
const DETAILS_GAP_MS = 5_000;

let lastActivityKey = "";
let lastDetails: string | undefined;
let lastSentAt = 0;
/** Program of the activity on show, to notice when it is closed. 0 when nothing is. */
let shownPid = 0;
// Each reading gets a number; a slower earlier one (reading a logo is async) must never
// overwrite the activity of a later one.
let latestReading = 0;

function send(getWindow: GetWindow, activity: RpcActivity): void {
  const win = getWindow();
  if (!win || win.isDestroyed() || !win.webContents) return;
  win.webContents.send("rpc:activity", activity);
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** The person is on the desktop or in BloumeChat: the last activity stays, unless its program is closed. */
function whileAway(getWindow: GetWindow): ReadingResult {
  // Forget the last key while parked on a blocklisted app (incl. BloumeChat itself): if the user
  // tabs back to the SAME app they were in before, it must be re-broadcast.
  lastActivityKey = "";
  if (shownPid && !isRunning(shownPid)) {
    shownPid = 0;
    send(getWindow, { type: "none", name: "" });
  }
  return "blocked";
}

/**
 * Returns 'changed' when a new activity was broadcast, 'blocked' when the
 * foreground app is on the blocklist (own app, shell, etc.),
 * or 'unchanged' when the same known activity persists.
 */
export async function handleReading(
  front: Reading,
  getWindow: GetWindow,
): Promise<ReadingResult> {
  const reading = ++latestReading;
  const processName = sanitizeText(front.processName);
  if (!processName || BLOCKLIST.has(processName.toLowerCase())) {
    return whileAway(getWindow);
  }

  const program = await identifyProgram(processName, front.exePath);
  if (reading !== latestReading) return "unchanged";
  const activity = classifyActivity(
    program,
    processName,
    sanitizeText(front.title),
    front.url.trim(),
  );
  const key = activityKey(activity);
  if (key === lastActivityKey) {
    const waiting = Date.now() - lastSentAt < DETAILS_GAP_MS;
    if (activity.details === lastDetails || waiting) return "unchanged";
  }

  activity.icon = await getIconDataUrl(program.logos);
  if (reading !== latestReading) return "unchanged";
  lastActivityKey = key;
  lastDetails = activity.details;
  lastSentAt = Date.now();
  shownPid = front.pid;
  send(getWindow, activity);
  return "changed";
}

/** Forgets the last broadcast activity so the next reading is always sent. */
export function resetPipeline(): void {
  lastActivityKey = "";
  shownPid = 0;
  latestReading++;
}
