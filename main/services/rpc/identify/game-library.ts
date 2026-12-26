import { execFile } from "child_process";
import fs from "fs";
import path from "path";

/** Name of a Steam game, as Steam writes it: the folder is often shortened ("Counter-Strike Global Offensive"). */
export async function steamGame(exePath: string): Promise<string | null> {
  const match = exePath.match(/^(.*\\steamapps)\\common\\([^\\]+)\\/i);
  if (!match) return null;
  const [, library, folder] = match;
  const files = await fs.promises.readdir(library).catch(() => []);
  for (const file of files) {
    if (!/^appmanifest_\d+\.acf$/i.test(file)) continue;
    const text = await fs.promises
      .readFile(path.win32.join(library, file), "utf8")
      .catch(() => "");
    const value = (key: string) =>
      text.match(new RegExp(`"${key}"\\s+"([^"]*)"`, "i"))?.[1] ?? "";
    if (value("installdir").toLowerCase() === folder.toLowerCase()) {
      return value("name") || folder;
    }
  }
  return folder;
}

/** Name of a game installed by the Epic Games launcher. */
export async function epicGame(
  exePath: string,
  manifests = "C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests",
): Promise<string | null> {
  const files = await fs.promises.readdir(manifests).catch(() => []);
  const wanted = exePath.toLowerCase();
  for (const file of files) {
    if (!file.endsWith(".item")) continue;
    try {
      const item = JSON.parse(
        await fs.promises.readFile(path.join(manifests, file), "utf8"),
      ) as { InstallLocation?: string; DisplayName?: string };
      const folder = item.InstallLocation?.replace(/\//g, "\\").toLowerCase();
      if (folder && wanted.startsWith(`${folder}\\`)) {
        return item.DisplayName ?? null;
      }
    } catch {
      // A manifest being written by the launcher: the next reading gets it.
    }
  }
  return null;
}

const REFRESH_MS = 2 * 60_000;
let known: { at: number; files: Promise<Set<string>> } | null = null;

export function parseGameStore(output: string): Set<string> {
  return new Set(
    Array.from(output.matchAll(/MatchedExeFullPath\s+REG_SZ\s+(.+)/g)).map(
      (match) => match[1].trim().toLowerCase(),
    ),
  );
}

/** Whether Windows itself (Game Mode) recognised this program as a game, wherever it is installed. */
export async function isWindowsGame(exePath: string): Promise<boolean> {
  if (!known || Date.now() - known.at > REFRESH_MS) {
    const files = new Promise<Set<string>>((resolve) => {
      execFile(
        "reg.exe",
        [
          "query",
          "HKCU\\System\\GameConfigStore\\Children",
          "/s",
          "/v",
          "MatchedExeFullPath",
        ],
        { timeout: 5_000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
        (_error, stdout) => resolve(parseGameStore(stdout || "")),
      );
    });
    known = { at: Date.now(), files };
  }
  return (await known.files).has(exePath.toLowerCase());
}
