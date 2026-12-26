import { execFile } from "child_process";
import path from "path";
import { BROWSERS } from "../data";

export function parseBrowserCommands(output: string): string[] {
  return Array.from(output.matchAll(/REG_SZ\s+"?([^"\r\n]+?\.exe)/gi)).map(
    (match) => path.win32.basename(match[1], ".exe").toLowerCase(),
  );
}

let known: Promise<Set<string>> | null = null;

/** Every browser installed: Windows lists them for its "default apps" page. Read once. */
function installedBrowsers(): Promise<Set<string>> {
  known ??= Promise.all(
    ["HKLM", "HKCU"].map(
      (root) =>
        new Promise<string>((resolve) => {
          execFile(
            "reg.exe",
            [
              "query",
              `${root}\\Software\\Clients\\StartMenuInternet`,
              "/s",
              "/f",
              ".exe",
              "/d",
            ],
            { timeout: 5_000, windowsHide: true },
            (_error, stdout) => resolve(stdout || ""),
          );
        }),
    ),
  ).then(
    (outputs) =>
      new Set(
        Array.from(BROWSERS).concat(outputs.flatMap(parseBrowserCommands)),
      ),
  );
  return known;
}

export async function isBrowser(processName: string): Promise<boolean> {
  const name = processName.toLowerCase();
  if (BROWSERS.has(name)) return true;
  return process.platform === "win32" && (await installedBrowsers()).has(name);
}
