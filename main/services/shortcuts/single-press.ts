import type {
  ShortcutAction,
  ShortcutBinding,
  ShortcutSettings,
} from "../../types/shortcuts";
import { matchesCombo } from "./bindings";

/** Keys that do one thing when pressed. */
const SINGLE_PRESS = [
  { field: "muteKey", action: "toggle-mute" },
  { field: "clipKey", action: "save-clip" },
] as const satisfies readonly {
  field: keyof ShortcutSettings;
  action: ShortcutAction;
}[];

type Modifiers = Parameters<typeof matchesCombo>[2];

/** A key held down repeats itself: its action is only sent once, until it is released. */
export function createSinglePress(send: (action: ShortcutAction) => void) {
  const held = new Set<ShortcutAction>();
  const each = (
    settings: ShortcutSettings,
    device: ShortcutBinding["device"],
    run: (binding: ShortcutBinding, action: ShortcutAction) => void,
  ) => {
    for (const { field, action } of SINGLE_PRESS) {
      const binding = settings[field];
      if (binding?.device === device) run(binding, action);
    }
  };
  return {
    isSet: (settings: ShortcutSettings) =>
      SINGLE_PRESS.some(({ field }) => !!settings[field]),
    keyDown: (settings: ShortcutSettings, code: number, event: Modifiers) =>
      each(settings, "key", (binding, action) => {
        if (held.has(action) || !matchesCombo(binding, code, event)) return;
        held.add(action);
        send(action);
      }),
    keyUp: (settings: ShortcutSettings, code: number) =>
      each(settings, "key", (binding, action) => {
        if (binding.code === code) held.delete(action);
      }),
    mouseDown: (settings: ShortcutSettings, button: number) =>
      each(settings, "mouse", (binding, action) => {
        if (binding.code === button) send(action);
      }),
  };
}
