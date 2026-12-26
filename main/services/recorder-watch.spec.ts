jest.mock("electron", () => ({ ipcMain: { handle: jest.fn() } }));
import { hasRecorder } from "./recorder-watch";

describe("hasRecorder", () => {
  it("knows recording programs, whatever the case", () => {
    expect(hasRecorder(["explorer.exe", "OBS64.exe"])).toBe(true);
    expect(hasRecorder(["Streamlabs Desktop.exe"])).toBe(true);
  });

  it("ignores everything else", () => {
    expect(hasRecorder([])).toBe(false);
    expect(hasRecorder(["obsidian.exe", "chrome.exe"])).toBe(false);
  });
});
