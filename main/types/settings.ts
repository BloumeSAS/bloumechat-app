import type { ShortcutSettings } from "./shortcuts";

export interface AppSettings {
  /** Push-to-talk and mute keys: they depend on this computer's keyboard, so they stay on it. */
  shortcuts?: ShortcutSettings;
  autoLaunch: boolean;
  zoomLevel: number;
  wasMaximized: boolean;
  trayNoticeShown: boolean;
  minimizeToTray: boolean;
  /** Paid plan of the signed-in account, synced from the webapp (premium mascot on the icon). */
  accountPremium?: boolean;
  rpcEnabled: boolean;
  rpcShowUsing: boolean;
  rpcShowBrowsing: boolean;
  rpcShowListening: boolean;
  rpcShowPlaying: boolean;
  /** Case-insensitive keywords (app/site names) that suppress a matching activity entirely. */
  rpcEnabledCategories: string[];
  /** Last language synced from the webapp (account preference if logged in, else its
   * own browser-detected default). Cached here so main-process UI (tray, jump list,
   * native dialogs) and secondary windows (screen picker, updater) can resolve the
   * right language before the iframe has even loaded, without re-detecting from the OS. */
  accountLanguage: string | null;
  /** Hosts the user chose to "open and always trust" from the external-link dialog. */
  trustedLinkHosts?: string[];
}
