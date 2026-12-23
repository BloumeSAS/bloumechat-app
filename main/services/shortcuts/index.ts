import { uIOhook } from "uiohook-napi";
import type Store from "electron-store";
import { ipcMain, powerMonitor, type BrowserWindow } from "electron";
import type { AppSettings } from "../../types/settings";
import type {
  ShortcutAction,
  ShortcutBinding,
  ShortcutSettings,
} from "../../types/shortcuts";
import {
  ESCAPE,
  isBindableButton,
  isModifier,
  keyBinding,
  matchesCombo,
  mouseBinding,
  sanitizeBinding,
} from "./bindings";

const DEFAULTS: ShortcutSettings = {
  pushToTalk: false,
  pushToTalkKey: null,
  muteKey: null,
};
const CAPTURE_TIMEOUT_MS = 10_000;

/**
 * Push-to-talk and mute keys that also work while another window (a game) has the focus.
 * A system-wide hook is needed to know when a key is released; it only runs while a shortcut is set,
 * only compares with the chosen keys, and nothing else typed is read, kept or sent.
 */
export function registerShortcuts(
  getMainWindow: () => BrowserWindow | null,
  store: Store<AppSettings>,
) {
  let running = false;
  let talking = false;
  let muteHeld = false;
  let capture: ((binding: ShortcutBinding | null) => void) | null = null;

  const read = (): ShortcutSettings => ({
    ...DEFAULTS,
    ...store.get("shortcuts"),
  });
  const send = (action: ShortcutAction) =>
    getMainWindow()?.webContents.send("shortcut", { action });
  const setTalking = (value: boolean) => {
    if (talking === value) return;
    talking = value;
    send(value ? "ptt-down" : "ptt-up");
  };

  const refresh = () => {
    const s = read();
    const needed =
      !!capture || (s.pushToTalk && !!s.pushToTalkKey) || !!s.muteKey;
    if (needed === running) return;
    try {
      if (needed) uIOhook.start();
      else uIOhook.stop();
      running = needed;
    } catch (error) {
      console.error("[Shortcuts] Key hook failed:", error);
    }
  };

  const finishCapture = (binding: ShortcutBinding | null) => {
    const done = capture;
    capture = null;
    done?.(binding);
    refresh();
  };

  uIOhook.on("keydown", (event) => {
    if (capture) {
      // A modifier alone is only kept when released without another key (see keyup).
      if (event.keycode === ESCAPE) finishCapture(null);
      else if (!isModifier(event.keycode))
        finishCapture(keyBinding(event.keycode, event));
      return;
    }
    const s = read();
    if (
      s.pushToTalk &&
      s.pushToTalkKey?.device === "key" &&
      s.pushToTalkKey.code === event.keycode
    )
      setTalking(true);
    if (
      s.muteKey &&
      !muteHeld &&
      matchesCombo(s.muteKey, event.keycode, event)
    ) {
      muteHeld = true;
      send("toggle-mute");
    }
  });
  uIOhook.on("keyup", (event) => {
    if (capture) {
      if (isModifier(event.keycode))
        finishCapture(keyBinding(event.keycode, event));
      return;
    }
    const s = read();
    if (
      s.pushToTalkKey?.device === "key" &&
      s.pushToTalkKey.code === event.keycode
    )
      setTalking(false);
    if (s.muteKey?.device === "key" && s.muteKey.code === event.keycode)
      muteHeld = false;
  });
  uIOhook.on("mousedown", (event) => {
    const button = Number(event.button);
    if (!isBindableButton(button)) return;
    if (capture) return finishCapture(mouseBinding(button));
    const s = read();
    if (
      s.pushToTalk &&
      s.pushToTalkKey?.device === "mouse" &&
      s.pushToTalkKey.code === button
    )
      setTalking(true);
    if (s.muteKey?.device === "mouse" && s.muteKey.code === button)
      send("toggle-mute");
  });
  uIOhook.on("mouseup", (event) => {
    const s = read();
    if (
      s.pushToTalkKey?.device === "mouse" &&
      s.pushToTalkKey.code === Number(event.button)
    )
      setTalking(false);
  });

  // The key release never arrives once the session is locked: stop talking.
  powerMonitor.on("lock-screen", () => setTalking(false));

  ipcMain.handle("get-shortcuts", () => read());
  ipcMain.handle(
    "set-shortcuts",
    (_event, patch: Partial<ShortcutSettings>) => {
      const next = read();
      if (typeof patch?.pushToTalk === "boolean")
        next.pushToTalk = patch.pushToTalk;
      if (patch && "pushToTalkKey" in patch)
        next.pushToTalkKey = sanitizeBinding(patch.pushToTalkKey);
      if (patch && "muteKey" in patch)
        next.muteKey = sanitizeBinding(patch.muteKey);
      setTalking(false);
      store.set("shortcuts", next);
      refresh();
      return next;
    },
  );
  ipcMain.handle(
    "capture-shortcut",
    () =>
      new Promise<ShortcutBinding | null>((resolve) => {
        capture?.(null);
        capture = resolve;
        refresh();
        setTimeout(() => {
          if (capture === resolve) finishCapture(null);
        }, CAPTURE_TIMEOUT_MS);
      }),
  );

  refresh();
  return () => {
    if (running) uIOhook.stop();
  };
}
