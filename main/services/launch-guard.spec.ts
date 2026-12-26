const app = {
  isPackaged: true,
  commandLine: { removeSwitch: jest.fn() },
  relaunch: jest.fn(),
  exit: jest.fn(),
};
jest.mock("electron", () => ({ app }));

import {
  cleanArgs,
  forbiddenSwitch,
  refuseInjectionSwitches,
} from "./launch-guard";

describe("launch guard", () => {
  const argv = process.argv;
  beforeEach(() => {
    jest.clearAllMocks();
    app.isPackaged = true;
  });
  afterEach(() => {
    process.argv = argv;
  });

  it.each([
    ["--remote-debugging-port=9222", "remote-debugging-port"],
    ["--REMOTE-debugging-port=9222", "remote-debugging-port"],
    ["--inspect", "inspect"],
    ["/load-extension=C:\\x", "load-extension"],
    ["--hidden", null],
    ["bloumechat://invite/inspect", null],
    ["--inspector-theme", null],
  ])("%s -> %s", (arg, expected) => {
    expect(forbiddenSwitch(arg)).toBe(expected);
  });

  it("keeps the normal arguments", () => {
    expect(
      cleanArgs([
        "--hidden",
        "--remote-debugging-port",
        "9222",
        "bloumechat://invite/abc",
      ]),
    ).toEqual(["--hidden", "bloumechat://invite/abc"]);
    expect(cleanArgs(["--inspect", "bloumechat://invite/abc"])).toEqual([
      "bloumechat://invite/abc",
    ]);
  });

  it("restarts a tampered launch without its switches", () => {
    process.argv = ["app.exe", "--remote-debugging-port=9222", "--hidden"];
    expect(refuseInjectionSwitches()).toBe(true);
    expect(app.relaunch).toHaveBeenCalledWith({ args: ["--hidden"] });
    expect(app.exit).toHaveBeenCalledWith(0);
  });

  it("leaves a normal launch and development alone", () => {
    process.argv = ["app.exe", "--hidden"];
    expect(refuseInjectionSwitches()).toBe(false);
    process.argv = ["electron", ".", "--inspect"];
    app.isPackaged = false;
    expect(refuseInjectionSwitches()).toBe(false);
    expect(app.relaunch).not.toHaveBeenCalled();
  });
});
