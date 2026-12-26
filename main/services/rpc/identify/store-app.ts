import fs from "fs";
import path from "path";

/** An app of the Microsoft Store, described by the manifest of its package. */
export interface StoreApp {
  name: string;
  logo: string | null;
  isGame: boolean;
}

const PACKAGE = /^(.*\\(?:WindowsApps|SystemApps|XboxGames)\\[^\\]+)(?:\\|$)/i;

export function packageFolder(exePath: string): string | null {
  return exePath.match(PACKAGE)?.[1] ?? null;
}

const attribute = (xml: string, name: string) =>
  xml.match(new RegExp(`\\s${name}="([^"]*)"`, "i"))?.[1] ?? "";

const decode = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Best file for a declared logo: "Logo.png" exists as "Logo.scale-200.png", "Logo.targetsize-256.png"… */
export function pickLogo(declared: string, files: string[]): string | null {
  const { name, ext } = path.win32.parse(declared);
  const start = `${name.toLowerCase()}.`;
  const score = (file: string) => {
    const lower = file.toLowerCase();
    if (/contrast-|_altform-lightunplated/.test(lower)) return 0;
    const size = Number(lower.match(/targetsize-(\d+)/)?.[1] ?? 0);
    const scale = Number(lower.match(/scale-(\d+)/)?.[1] ?? 0);
    return Math.max(size, scale * 0.44, 44);
  };
  return (
    files
      .filter(
        (file) =>
          file.toLowerCase().startsWith(start) &&
          file.toLowerCase().endsWith(ext.toLowerCase()),
      )
      .map((file) => ({ file, points: score(file) }))
      .filter(({ points }) => points > 0)
      .sort((a, b) => b.points - a.points)[0]?.file ?? null
  );
}

/** Reads the application that `exeName` belongs to. A name left as "ms-resource:…" is translated by `translate`. */
export function parseManifest(
  xml: string,
  exeName: string,
): { name: string; logo: string; packageName: string } {
  const apps = xml.match(/<Application[\s>][\s\S]*?<\/Application>/g) ?? [];
  const wanted = exeName.toLowerCase();
  const app =
    apps.find(
      (block) =>
        path.win32.basename(attribute(block, "Executable")).toLowerCase() ===
        wanted,
    ) ??
    apps[0] ??
    "";
  return {
    name: decode(
      attribute(app, "DisplayName") ||
        (xml.match(/<DisplayName>([^<]*)</)?.[1] ?? ""),
    ),
    logo: decode(
      attribute(app, "Square44x44Logo") || attribute(app, "Square150x150Logo"),
    ),
    packageName: xml.match(/<Identity[^>]*\sName="([^"]*)"/)?.[1] ?? "",
  };
}

type Translate = (
  folderName: string,
  packageName: string,
  key: string,
) => string;
let translate: Translate | null = null;

function createTranslate(): Translate {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require("koffi") as typeof import("koffi");
  const load = koffi
    .load("shlwapi.dll")
    .func(
      "int32_t __stdcall SHLoadIndirectString(str16 source, void *text, uint32_t max, void *ignored)",
    );
  const text = Buffer.alloc(512);
  return (folderName, packageName, key) => {
    const resource = key.replace(/^ms-resource:/i, "");
    const uris = resource.startsWith("//")
      ? [`ms-resource:${resource}`]
      : [
          `ms-resource://${packageName}/Resources/${resource}`,
          `ms-resource://${packageName}/${resource}`,
        ];
    for (const uri of uris) {
      text.fill(0);
      if (load(`@{${folderName}?${uri}}`, text, 256, null) === 0) {
        return text.toString("utf16le").split("\0")[0].trim();
      }
    }
    return "";
  };
}

export async function readStoreApp(exePath: string): Promise<StoreApp | null> {
  const folder = packageFolder(exePath);
  if (!folder) return null;
  const read = (file: string) =>
    fs.promises.readFile(path.join(folder, file), "utf8").catch(() => null);
  // Only games made for Xbox and Game Pass carry this file.
  const [xml, content, game] = await Promise.all([
    read("AppxManifest.xml"),
    read("Content\\AppxManifest.xml"),
    Promise.all([
      read("MicrosoftGame.config"),
      read("Content\\MicrosoftGame.config"),
    ]),
  ]);
  const manifest = xml ?? content;
  if (!manifest) return null;
  const root = xml ? folder : path.join(folder, "Content");
  const app = parseManifest(manifest, path.win32.basename(exePath));
  let name = app.name;
  if (/^ms-resource:/i.test(name)) {
    translate ??= createTranslate();
    name = translate(path.basename(folder), app.packageName, name);
  }
  let logo: string | null = null;
  if (app.logo) {
    const directory = path.join(root, path.win32.dirname(app.logo));
    const files = await fs.promises.readdir(directory).catch(() => []);
    const file = pickLogo(app.logo, files);
    if (file) logo = path.join(directory, file);
  }
  return { name, logo, isGame: game.some(Boolean) };
}
