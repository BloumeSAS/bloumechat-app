import { classifyActivity, withoutSuffix } from "./classify";
import type { Program, ProgramKind } from "./identify";
import { parseMacReading } from "./polling";

const program = (name: string, kind: ProgramKind): Program => ({
  name,
  kind,
  logos: [],
});

describe("classifyActivity", () => {
  it("a game shows its name only", () => {
    expect(
      classifyActivity(program("Mordhau", "game"), "mordhau", "FPS 60", ""),
    ).toEqual({ type: "playing", name: "Mordhau" });
  });

  it("a page shows its title, the browser and its address", () => {
    expect(
      classifyActivity(
        program("Google Chrome", "browser"),
        "chrome",
        "Cats - YouTube - Google Chrome",
        "https://youtube.com/x",
      ),
    ).toEqual({
      type: "browsing",
      name: "Cats - YouTube",
      details: "Google Chrome",
      url: "https://youtube.com/x",
    });
  });

  it("music shows the song, but never the name of a file of the computer", () => {
    const spotify = program("Spotify", "music");
    expect(classifyActivity(spotify, "spotify", "Artist - Song", "").name).toBe(
      "Artist — Song",
    );
    expect(classifyActivity(spotify, "spotify", "Spotify", "")).toEqual({
      type: "listening",
      name: "Spotify",
    });
    expect(
      classifyActivity(
        program("VLC", "music"),
        "vlc",
        "holidays 2026.mp4 - VLC media player",
        "",
      ),
    ).toEqual({ type: "listening", name: "VLC" });
  });

  it("Minecraft is recognised behind Java", () => {
    expect(
      classifyActivity(program("Javaw", "app"), "javaw", "Minecraft 1.22", ""),
    ).toEqual({ type: "playing", name: "Minecraft" });
  });

  it("an app shows what is open in it", () => {
    const app = program("Notepad", "app");
    expect(classifyActivity(app, "notepad", "todo.txt - Notepad", "")).toEqual({
      type: "using",
      name: "Notepad",
      details: "todo.txt",
    });
    expect(
      classifyActivity(app, "notepad", "Notepad", "").details,
    ).toBeUndefined();
  });
});

it("only the name of the program is cut from a title", () => {
  expect(withoutSuffix("A - B", "Paint")).toBe("A - B");
  expect(withoutSuffix("A - Paint", "Paint")).toBe("A");
  expect(withoutSuffix("Paint", "Paint")).toBe("Paint");
});

it("a title of macOS may contain any sign", () => {
  const separator = "\u001f";
  expect(
    parseMacReading(
      ["Safari", "a | b", "https://x.com", "/Applications/Safari.app/"].join(
        separator,
      ) + "\n",
    ),
  ).toEqual({
    processName: "Safari",
    title: "a | b",
    url: "https://x.com",
    exePath: "/Applications/Safari.app",
    pid: 0,
  });
  expect(parseMacReading("\n")).toBeNull();
});
