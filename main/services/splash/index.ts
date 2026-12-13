import path from "path";
import { app, BrowserWindow, ipcMain } from "electron";
import type { SplashAction, SplashState } from "../../types/splash";

export interface SplashDeps {
  /** Port of the local app server (packaged) or the dev server. */
  getPort: () => number;
  isPackaged: boolean;
  iconPath: string;
  /** Cached account theme brightness (undefined = no theme yet) — avoids a dark/light flash before the page paints. */
  isDark?: boolean;
}

let win: BrowserWindow | null = null;
let state: SplashState = {
  phase: "starting",
  currentVersion: app.getVersion(),
};
let pendingContinue: (() => void) | null = null;
let shownAt = 0;

/** Long enough to actually see the launch animation. */
const MIN_VISIBLE_MS = 2600;
const FADE_MS = 320;

/** How much longer the splash should stay before the main window replaces it. */
export function splashRemainingMs(): number {
  if (!win || win.isDestroyed()) return 0;
  return Math.max(0, shownAt + MIN_VISIBLE_MS - Date.now());
}
let ipcRegistered = false;

function fromSplash(
  event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent,
): boolean {
  return !!win && !win.isDestroyed() && event.sender === win.webContents;
}

function registerIpc(): void {
  if (ipcRegistered) return;
  ipcRegistered = true;
  ipcMain.handle("get-splash-state", (event) =>
    fromSplash(event) ? state : null,
  );
  ipcMain.on("splash-action", (event, action: unknown) => {
    if (!fromSplash(event)) return;
    const a = action as SplashAction;
    if (a === "continue") {
      pendingContinue?.();
      pendingContinue = null;
    } else if (a === "retry") {
      // The updater does not retry a version that failed within one run: a clean restart does.
      app.relaunch();
      app.exit(0);
    }
  });
}

/** Opens the small frameless launch window (logo + status). No-op if already open. */
export function showSplash(deps: SplashDeps): void {
  if (win && !win.isDestroyed()) return;
  registerIpc();
  win = new BrowserWindow({
    width: 360,
    height: 400,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    center: true,
    skipTaskbar: false,
    icon: deps.iconPath,
    // Transparent so the page can draw its own rounded card.
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      devTools: !deps.isPackaged,
    },
  });
  const splash = win;
  splash.once("ready-to-show", () => {
    if (splash.isDestroyed()) return;
    shownAt = Date.now();
    splash.show();
  });
  splash.on("closed", () => {
    if (win === splash) win = null;
    // Closed by the user (Alt+F4) while a failed update waits for an answer: just continue.
    pendingContinue?.();
    pendingContinue = null;
  });
  splash.webContents.on("will-navigate", (e) => e.preventDefault());
  splash.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const port = deps.getPort();
  const url = deps.isPackaged
    ? `http://127.0.0.1:${port}/splash/index.html`
    : `http://localhost:${port}/splash/`;
  splash.loadURL(url).catch((err) => {
    console.error("[Splash] Failed to load:", err);
    closeSplash();
  });
}

/** Merges a change into the splash state and pushes it to the window. */
export function setSplashState(next: Partial<SplashState>): void {
  state = { ...state, ...next };
  if (win && !win.isDestroyed()) win.webContents.send("splash-state", state);
}

/** Resolves when the user picks "Continue" on the error state (or closes the window). */
export function waitForSplashContinue(): Promise<void> {
  return new Promise<void>((resolve) => {
    pendingContinue = resolve;
  });
}

export function closeSplash(): void {
  const closing = win;
  win = null;
  if (!closing || closing.isDestroyed()) return;
  let step = 0;
  const steps = 16;
  const timer = setInterval(() => {
    step += 1;
    if (closing.isDestroyed()) return clearInterval(timer);
    closing.setOpacity(1 - step / steps);
    if (step >= steps) {
      clearInterval(timer);
      closing.close();
    }
  }, FADE_MS / steps);
}

export { runLaunchSequence } from "./launch-sequence";
