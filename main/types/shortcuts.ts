/** A keyboard key, or a mouse button (middle and side buttons), with the modifiers held with it. */
export interface ShortcutBinding {
  device: "key" | "mouse";
  code: number;
  label: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
}

export interface ShortcutSettings {
  pushToTalk: boolean;
  pushToTalkKey: ShortcutBinding | null;
  muteKey: ShortcutBinding | null;
  /** Keeps the last 30 seconds of the call. */
  clipKey: ShortcutBinding | null;
}

export type ShortcutAction =
  "ptt-down" | "ptt-up" | "toggle-mute" | "save-clip";
