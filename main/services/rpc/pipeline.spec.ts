import type { BrowserWindow } from "electron";
import { getIconDataUrl } from "./icons";
import { identifyProgram } from "./identify";
import { handleReading, resetPipeline, type Reading } from "./pipeline";

jest.mock("./icons", () => ({ getIconDataUrl: jest.fn() }));
jest.mock("./identify", () => ({ identifyProgram: jest.fn() }));

const send = jest.fn();
const getWindow = () =>
  ({
    isDestroyed: () => false,
    webContents: { send },
  }) as unknown as BrowserWindow;

const reading = (
  processName: string,
  title = "",
  pid = process.pid,
): Reading => ({
  processName,
  title,
  exePath: "",
  url: "",
  pid,
});
const sent = () => send.mock.calls.map(([, activity]) => activity);

beforeEach(() => {
  jest.useFakeTimers();
  send.mockReset();
  resetPipeline();
  jest.mocked(getIconDataUrl).mockReset().mockResolvedValue("logo");
  jest
    .mocked(identifyProgram)
    .mockImplementation(async (name) => ({ name, kind: "app", logos: [] }));
});
afterEach(() => jest.useRealTimers());

it("sends an activity once, with its logo", async () => {
  expect(await handleReading(reading("Paint"), getWindow)).toBe("changed");
  expect(await handleReading(reading("Paint"), getWindow)).toBe("unchanged");
  expect(sent()).toEqual([
    { type: "using", name: "Paint", details: undefined, icon: "logo" },
  ]);
});

it("follows the file that is open, without flooding", async () => {
  await handleReading(reading("Paint", "a.png"), getWindow);
  await handleReading(reading("Paint", "b.png"), getWindow);
  expect(sent()).toHaveLength(1);
  jest.advanceTimersByTime(5_000);
  await handleReading(reading("Paint", "b.png"), getWindow);
  expect(sent().map(({ details }) => details)).toEqual(["a.png", "b.png"]);
});

it("a slow logo never overwrites the next activity", async () => {
  let ready: (icon: string) => void = () => {};
  jest
    .mocked(getIconDataUrl)
    .mockReturnValueOnce(new Promise((resolve) => (ready = resolve)));
  const slow = handleReading(reading("Old"), getWindow);
  await Promise.resolve();
  await handleReading(reading("New"), getWindow);
  ready("late");
  await slow;
  expect(sent().map(({ name }) => name)).toEqual(["New"]);
});

it("keeps the activity while the person chats, until its program is closed", async () => {
  await handleReading(reading("Paint"), getWindow);
  expect(await handleReading(reading("bloumechat"), getWindow)).toBe("blocked");
  expect(sent()).toHaveLength(1);

  const kill = jest.spyOn(process, "kill").mockImplementation(() => {
    throw Object.assign(new Error(), { code: "ESRCH" });
  });
  await handleReading(reading("bloumechat"), getWindow);
  await handleReading(reading("bloumechat"), getWindow);
  kill.mockRestore();
  expect(sent().slice(1)).toEqual([{ type: "none", name: "" }]);
});
