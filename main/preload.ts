import { contextBridge, ipcRenderer, IpcRendererEvent } from "electron";

const handler = {
  send(channel: string, value: unknown) {
    ipcRenderer.send(channel, value);
  },
  on(channel: string, callback: (...args: unknown[]) => void) {
    const subscription = (_event: IpcRendererEvent, ...args: unknown[]) =>
      callback(...args);
    ipcRenderer.on(channel, subscription);

    return () => {
      ipcRenderer.removeListener(channel, subscription);
    };
  },
  getEnv: (key: string) => ipcRenderer.invoke("get-env", key),
  getPlatform: () => ipcRenderer.invoke("get-platform"),
  getAppVersion: (): Promise<string> => ipcRenderer.invoke("get-app-version"),
  minimize: () => ipcRenderer.send("window-minimize"),
  maximize: () => ipcRenderer.send("window-maximize"),
  close: () => ipcRenderer.send("window-close"),
  showNotification: (data: any) => ipcRenderer.send("show-notification", data),
  onNotificationClick: (callback: any) => {
    const listener = (event: any, data: any) => callback(data);
    ipcRenderer.on("notification-click", listener);
    return () => ipcRenderer.removeListener("notification-click", listener);
  },
  /** Text typed in a Windows notification. */
  onNotificationReply: (
    callback: (data: { channelPublicId: string; content: string }) => void,
  ) => {
    const listener = (
      _event: unknown,
      data: { channelPublicId: string; content: string },
    ) => callback(data);
    ipcRenderer.on("notification-reply", listener);
    return () => ipcRenderer.removeListener("notification-reply", listener);
  },
  /** Whether OBS, Streamlabs… is open (automatic streamer mode). */
  getRecorderRunning: (): Promise<boolean> =>
    ipcRenderer.invoke("get-recorder-running"),
  onRecorderRunning: (callback: (running: boolean) => void) => {
    const listener = (_event: unknown, running: boolean) => callback(running);
    ipcRenderer.on("recorder-running", listener);
    return () => ipcRenderer.removeListener("recorder-running", listener);
  },
  onUpdateStatus: (callback: (data: any) => void) => {
    const listener = (event: any, data: any) => callback(data);
    ipcRenderer.on("update-status", listener);
    return () => ipcRenderer.removeListener("update-status", listener);
  },
  getUpdateState: (): Promise<{
    status: string;
    version?: string;
    percent?: number;
    message?: string;
    reason?: string;
  }> => ipcRenderer.invoke("get-update-state"),
  quitAndInstall: () => ipcRenderer.send("quit-and-install"),
  startDownload: () => ipcRenderer.send("start-download"),
  checkForUpdates: () => ipcRenderer.send("check-for-updates"),
  ignoreUpdate: () => ipcRenderer.send("ignore-update"),
  simulateUpdate: () => ipcRenderer.send("simulate-update"),

  // --- Site load status (the remote site inside the shell) ---
  onSiteStatus: (cb: (status: { ok: boolean; code?: number }) => void) => {
    const listener = (
      _event: IpcRendererEvent,
      status: { ok: boolean; code?: number },
    ) => cb(status);
    ipcRenderer.on("site-status", listener);
    return () => ipcRenderer.removeListener("site-status", listener);
  },
  // The shell finished loading: lets the main process hand over a launch deep link.
  notifyAppReady: () => ipcRenderer.send("app-ready"),

  // --- New features ---
  setBadgeCount: (count: number) => ipcRenderer.send("set-badge-count", count),
  getAutoLaunch: () => ipcRenderer.invoke("get-auto-launch"),
  setAutoLaunch: (enable: boolean) =>
    ipcRenderer.send("set-auto-launch", enable),
  getZoomLevel: () => ipcRenderer.invoke("get-zoom-level"),
  setZoomLevel: (level: number) => ipcRenderer.send("set-zoom-level", level),
  getMinimizeToTray: () => ipcRenderer.invoke("get-minimize-to-tray"),
  setMinimizeToTray: (enable: boolean) =>
    ipcRenderer.send("set-minimize-to-tray", enable),
  onDeepLink: (
    callback: (data: {
      action: string;
      id: string;
      queryParams?: Record<string, string>;
    }) => void,
  ) => {
    const listener = (event: any, data: any) => callback(data);
    ipcRenderer.on("deep-link", listener);
    return () => ipcRenderer.removeListener("deep-link", listener);
  },
  writeToClipboard: (text: string) => ipcRenderer.send("write-clipboard", text),
  readFromClipboard: (): Promise<string> =>
    ipcRenderer.invoke("read-clipboard"),
  copySelection: (text: string) => ipcRenderer.send("copy-selection", text),
  pasteText: (text?: string) => ipcRenderer.send("paste-text", text || ""),

  // --- Screen Share Picker ---
  getScreenSources: (): Promise<
    { id: string; name: string; thumbnail: string }[]
  > => ipcRenderer.invoke("get-screen-sources"),
  /** Thumbnails arrive progressively after the instant source list; returns an unsubscribe function. */
  onScreenThumbnails: (
    cb: (batch: { id: string; thumbnail: string }[]) => void,
  ) => {
    const handler = (_e: unknown, batch: { id: string; thumbnail: string }[]) =>
      cb(batch);
    ipcRenderer.on("screen-thumbnails", handler);
    return () => ipcRenderer.removeListener("screen-thumbnails", handler);
  },
  // --- Launch splash ---
  getSplashState: (): Promise<unknown> =>
    ipcRenderer.invoke("get-splash-state"),
  onSplashState: (cb: (state: unknown) => void) => {
    const handler = (_e: unknown, s: unknown) => cb(s);
    ipcRenderer.on("splash-state", handler);
    return () => ipcRenderer.removeListener("splash-state", handler);
  },
  splashAction: (action: "continue" | "retry") =>
    ipcRenderer.send("splash-action", action),
  selectScreenSource: (sourceId: string) =>
    ipcRenderer.send("select-screen-source", sourceId),
  cancelScreenSource: () => ipcRenderer.send("cancel-screen-source"),
  setVoiceActive: (active: boolean) =>
    ipcRenderer.send("set-voice-active", active),

  // --- Taskbar thumbnail toolbar (mute/deafen) ---
  setMuteState: (isMuted: boolean, isDeafened: boolean) =>
    ipcRenderer.send("set-mute-state", { isMuted, isDeafened }),
  onThumbarToggleMute: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on("thumbar:toggle-mute", listener);
    return () => ipcRenderer.removeListener("thumbar:toggle-mute", listener);
  },
  onThumbarToggleDeafen: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on("thumbar:toggle-deafen", listener);
    return () => ipcRenderer.removeListener("thumbar:toggle-deafen", listener);
  },

  // --- Push-to-talk and mute keys ---
  getShortcuts: (): Promise<import("./types/shortcuts").ShortcutSettings> =>
    ipcRenderer.invoke("get-shortcuts"),
  setShortcuts: (
    patch: Partial<import("./types/shortcuts").ShortcutSettings>,
  ) => ipcRenderer.invoke("set-shortcuts", patch),
  captureShortcut: (): Promise<
    import("./types/shortcuts").ShortcutBinding | null
  > => ipcRenderer.invoke("capture-shortcut"),
  onShortcut: (
    cb: (event: { action: import("./types/shortcuts").ShortcutAction }) => void,
  ) => {
    const listener = (
      _e: unknown,
      data: { action: import("./types/shortcuts").ShortcutAction },
    ) => cb(data);
    ipcRenderer.on("shortcut", listener);
    return () => ipcRenderer.removeListener("shortcut", listener);
  },

  // --- Rich Presence (RPC) ---
  onRpcActivity: (
    cb: (activity: import("./types/ipc").RpcActivity) => void,
  ) => {
    const listener = (
      _event: IpcRendererEvent,
      activity: import("./types/ipc").RpcActivity,
    ) => cb(activity);
    ipcRenderer.on("rpc:activity", listener);
    return () => ipcRenderer.removeListener("rpc:activity", listener);
  },
  getRpcEnabled: (): Promise<boolean> => ipcRenderer.invoke("get-rpc-enabled"),
  setRpcEnabled: (enable: boolean) =>
    ipcRenderer.send("set-rpc-enabled", enable),

  // Per-type show flags
  getRpcShowUsing: (): Promise<boolean> =>
    ipcRenderer.invoke("get-rpc-show-using"),
  setRpcShowUsing: (v: boolean) => ipcRenderer.send("set-rpc-show-using", v),
  getRpcShowBrowsing: (): Promise<boolean> =>
    ipcRenderer.invoke("get-rpc-show-browsing"),
  setRpcShowBrowsing: (v: boolean) =>
    ipcRenderer.send("set-rpc-show-browsing", v),
  getRpcShowListening: (): Promise<boolean> =>
    ipcRenderer.invoke("get-rpc-show-listening"),
  setRpcShowListening: (v: boolean) =>
    ipcRenderer.send("set-rpc-show-listening", v),
  getRpcShowPlaying: (): Promise<boolean> =>
    ipcRenderer.invoke("get-rpc-show-playing"),
  setRpcShowPlaying: (v: boolean) =>
    ipcRenderer.send("set-rpc-show-playing", v),

  // Per-app/site excluded keywords
  getRpcEnabledCategories: (): Promise<string[]> =>
    ipcRenderer.invoke("get-rpc-enabled-categories"),
  setRpcEnabledCategories: (v: string[]) =>
    ipcRenderer.send("set-rpc-enabled-categories", v),

  // --- External URL (opens in system browser, not Electron window) ---
  openExternal: (url: string) => ipcRenderer.send("open-external", url),

  // --- External link confirm window (renderer/pages/external-link-confirm.tsx) ---
  confirmExternalLink: (trust?: boolean) =>
    ipcRenderer.send("confirm-external-link", { trust: trust === true }),
  scanExternalLink: (url: string) =>
    ipcRenderer.invoke("scan-external-link", url),
  cancelExternalLink: () => ipcRenderer.send("cancel-external-link"),

  // --- Account language sync (webapp -> desktop shell) ---
  getAccountLanguage: (): Promise<string | null> =>
    ipcRenderer.invoke("get-account-language"),
  setAccountLanguage: (lang: string) =>
    ipcRenderer.send("set-account-language", lang),

  // --- Account accent color sync (webapp -> desktop shell) ---
  // Mirrors the account language pattern: lets secondary windows (screen
  // picker, updater, external-link dialog) apply the account's accent color
  // to the native title bar even before the webapp iframe has loaded.
  getAccountAccentColor: (): Promise<string | null> =>
    ipcRenderer.invoke("get-account-accent-color"),
  setAccountAccentColor: (color: string) =>
    ipcRenderer.send("set-account-accent-color", color),

  // --- Account theme sync (webapp -> desktop shell), incl. custom theme presets ---
  getAccountTheme: (): Promise<unknown> =>
    ipcRenderer.invoke("get-account-theme"),
  setAccountTheme: (theme: unknown) =>
    ipcRenderer.send("set-account-theme", theme),
  setAccountPremium: (premium: boolean) =>
    ipcRenderer.send("set-account-premium", premium),
};

contextBridge.exposeInMainWorld("ipc", handler);

export type IpcHandler = typeof handler;
