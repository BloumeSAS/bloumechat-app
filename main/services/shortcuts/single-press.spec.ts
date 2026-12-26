import type { ShortcutBinding, ShortcutSettings } from "../../types/shortcuts";

jest.mock("uiohook-napi", () => ({ UiohookKey: { Escape: 1, Ctrl: 29 } }));
import { createSinglePress } from "./single-press";

const none = { ctrlKey: false, altKey: false, shiftKey: false };
const key = (code: number, more = {}): ShortcutBinding => ({
  device: "key",
  code,
  label: "",
  ...more,
});
const settings = (more: Partial<ShortcutSettings>): ShortcutSettings => ({
  pushToTalk: false,
  pushToTalkKey: null,
  muteKey: null,
  clipKey: null,
  ...more,
});

describe("single press shortcuts", () => {
  const send = jest.fn();
  beforeEach(() => send.mockClear());

  it("sends the clip once while its key is held", () => {
    const keys = createSinglePress(send);
    const s = settings({ clipKey: key(46, { alt: true }) });
    keys.keyDown(s, 46, none);
    expect(send).not.toHaveBeenCalled();
    keys.keyDown(s, 46, { ...none, altKey: true });
    keys.keyDown(s, 46, { ...none, altKey: true });
    expect(send.mock.calls).toEqual([["save-clip"]]);
    keys.keyUp(s, 46);
    keys.keyDown(s, 46, { ...none, altKey: true });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("keeps mute and clip apart, mouse buttons included", () => {
    const keys = createSinglePress(send);
    const s = settings({
      muteKey: key(50),
      clipKey: { device: "mouse", code: 4, label: "" },
    });
    keys.keyDown(s, 50, none);
    keys.mouseDown(s, 4);
    keys.mouseDown(s, 5);
    expect(send.mock.calls).toEqual([["toggle-mute"], ["save-clip"]]);
  });

  it("needs the key hook only when a key is chosen", () => {
    const keys = createSinglePress(send);
    expect(keys.isSet(settings({}))).toBe(false);
    expect(keys.isSet(settings({ clipKey: key(46) }))).toBe(true);
  });
});
