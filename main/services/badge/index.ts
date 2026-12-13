import { BrowserWindow, Tray, app } from "electron";
import {
  createBadgeIcon,
  createMicOverlayIcon,
  prewarmBadgeCache,
} from "./icons";
import { applyAppIcon, createThemeOverlay } from "../app-icon";

export { createBadgeIcon, createMicOverlayIcon, prewarmBadgeCache };

let currentBadgeCount = 0;
let isVoiceActive = false;

export function getCurrentBadgeCount() {
  return currentBadgeCount;
}

/** True while a voice call is running (the renderer reports it through IPC). */
export function isVoiceCallActive() {
  return isVoiceActive;
}

/**
 * Windows shows ONE overlay icon on the taskbar button: the green microphone while in a
 * call, otherwise the red unread count, otherwise the theme's colour dot.
 */
function applyTaskbarOverlay(mainWindow: BrowserWindow) {
  if (process.platform !== "win32") return;
  try {
    if (isVoiceActive) {
      mainWindow.setOverlayIcon(createMicOverlayIcon(), "");
    } else if (currentBadgeCount > 0) {
      mainWindow.setOverlayIcon(
        createBadgeIcon(currentBadgeCount),
        String(currentBadgeCount),
      );
    } else {
      mainWindow.setOverlayIcon(createThemeOverlay(), "");
    }
  } catch (e) {
    console.warn("[Badge] setOverlayIcon failed:", e);
  }
}

function applyTrayIcon(tray: Tray | null) {
  if (!tray) return;
  try {
    tray.setToolTip(isVoiceActive ? "BloumeChat — 🎙" : "BloumeChat");
  } catch (e) {
    console.warn("[Badge] applyTrayIcon failed:", e);
  }
}

let trayRef: Tray | null = null;

/** Re-draws every icon: after a theme or plan change, and when the window comes back. */
export function refreshIcons(
  mainWindow: BrowserWindow | null,
  tray: Tray | null = trayRef,
) {
  trayRef = tray;
  applyAppIcon(mainWindow, tray, isVoiceActive);
  if (mainWindow) applyTaskbarOverlay(mainWindow);
}

export function handleSetBadgeCount(
  count: unknown,
  mainWindow: BrowserWindow | null,
) {
  if (typeof count !== "number" || !Number.isFinite(count)) return;
  currentBadgeCount = Math.max(0, Math.min(9999, Math.floor(count)));
  if (mainWindow) applyTaskbarOverlay(mainWindow);
  app.setBadgeCount(currentBadgeCount);
}

export function handleSetVoiceActive(
  active: unknown,
  mainWindow: BrowserWindow | null,
  tray: Tray | null,
) {
  if (typeof active !== "boolean") return;
  if (!mainWindow) return;
  isVoiceActive = active;
  refreshIcons(mainWindow, tray);
  applyTrayIcon(tray);
}
