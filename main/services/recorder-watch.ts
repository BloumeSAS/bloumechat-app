import { type BrowserWindow, ipcMain } from "electron";
import { listProcessNames } from "./win32-processes";

/** Recording and streaming programs. Names are only compared here: the list never leaves the computer. */
const RECORDERS = new Set([
  "obs64.exe",
  "obs32.exe",
  "streamlabs obs.exe",
  "streamlabs desktop.exe",
  "xsplit.core.exe",
  "twitchstudio.exe",
  "prismlivestudio.exe",
  "vmix64.exe",
]);
const CHECK_INTERVAL_MS = 15_000;

export const hasRecorder = (names: string[]) =>
  names.some((name) => RECORDERS.has(name.toLowerCase()));

/** Tells the site when a recorder opens or closes, for the automatic streamer mode. */
export function watchRecorders(getMainWindow: () => BrowserWindow | null) {
  let running = false;
  const check = () => {
    if (process.platform !== "win32") return;
    try {
      const now = hasRecorder(listProcessNames());
      if (now === running) return;
      running = now;
      getMainWindow()?.webContents.send("recorder-running", running);
    } catch (error) {
      console.warn("[Streamer] Reading the process list failed:", error);
    }
  };
  check();
  setInterval(check, CHECK_INTERVAL_MS).unref();
  ipcMain.handle("get-recorder-running", () => running);
}
