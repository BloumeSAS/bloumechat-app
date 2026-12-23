import { UiohookKey } from "uiohook-napi";
import type { ShortcutBinding } from "../../types/shortcuts";

interface Modifiers {
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

const NAMES = new Map<number, string>(
  Object.entries(UiohookKey).map(([name, code]) => [code as number, name]),
);

const MODIFIER_CODES = new Set<number>([
  UiohookKey.Ctrl,
  UiohookKey.CtrlRight,
  UiohookKey.Alt,
  UiohookKey.AltRight,
  UiohookKey.Shift,
  UiohookKey.ShiftRight,
  UiohookKey.Meta,
  UiohookKey.MetaRight,
]);

export const ESCAPE: number = UiohookKey.Escape;
export const isModifier = (code: number) => MODIFIER_CODES.has(code);
/** Left and right clicks are never bindable: the computer would be unusable for talking. */
export const isBindableButton = (button: number) => button >= 3 && button <= 8;

export function keyBinding(code: number, event: Modifiers): ShortcutBinding {
  const mods = isModifier(code)
    ? {}
    : { ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey };
  const label = [
    mods.ctrl && "Ctrl",
    mods.alt && "Alt",
    mods.shift && "Shift",
    NAMES.get(code) ?? `#${code}`,
  ]
    .filter(Boolean)
    .join(" + ");
  return { device: "key", code, label, ...mods };
}

export const mouseBinding = (button: number): ShortcutBinding => ({
  device: "mouse",
  code: button,
  label: `Mouse ${button}`,
});

/** Exact modifiers, so "Ctrl + M" does not fire on "Ctrl + Shift + M". */
export const matchesCombo = (
  binding: ShortcutBinding,
  code: number,
  event: Modifiers,
) =>
  binding.device === "key" &&
  binding.code === code &&
  (isModifier(code) ||
    (!!binding.ctrl === event.ctrlKey &&
      !!binding.alt === event.altKey &&
      !!binding.shift === event.shiftKey));

/** Keeps only well-formed bindings coming from the renderer. */
export function sanitizeBinding(value: unknown): ShortcutBinding | null {
  const b = value as Partial<ShortcutBinding> | null;
  if (
    !b ||
    (b.device !== "key" && b.device !== "mouse") ||
    !Number.isInteger(b.code) ||
    typeof b.label !== "string"
  )
    return null;
  return {
    device: b.device,
    code: b.code as number,
    label: b.label.slice(0, 60),
    ctrl: !!b.ctrl,
    alt: !!b.alt,
    shift: !!b.shift,
  };
}
