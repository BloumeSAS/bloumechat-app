import type { VersionNames } from "./win32-version";

/** Programs that run other programs: their own name and logo say nothing of what is on screen. */
const HOSTS = new Set([
  "java",
  "javaw",
  "python",
  "pythonw",
  "electron",
  "node",
  "wscript",
]);

export const isHost = (processName: string) =>
  HOSTS.has(processName.toLowerCase());

/** Names left by the tool that built the program instead of the name of the program. */
const MEANINGLESS =
  /^(bootstrappackagedgame|unreal ?engine|ue[45]game|unity( playback engine)?|electron|setup|launcher|game|application|app|client|.*operating system.*|système d.exploitation.*|todo:.*|.*\.dll)$/i;

export function cleanName(name: string): string {
  const text = name
    .replace(/[®™©]|\((?:tm|r|c)\)/gi, "")
    .replace(/\.exe$/i, "")
    .replace(/ (game client|gui launcher)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return !text || text.length > 60 || MEANINGLESS.test(text) ? "" : text;
}

/** The name a program gives itself, or "" when it gives none that means something. */
export function ownName(names: VersionNames): string {
  const description = cleanName(names.description);
  const product = cleanName(names.product);
  // "SSH, Telnet and Rlogin client" is a sentence: the product ("PuTTY suite") is the name.
  const isSentence = description.split(" ").length > 4;
  return (isSentence && product) || description || product;
}

/** "valorant-win64-shipping" → "Valorant". */
export function prettifyName(raw: string): string {
  const cleaned = raw
    .replace(/[-_]?win(32|64)[-_]?shipping/i, "")
    .replace(/[-_]?shipping/i, "")
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? cleaned.replace(/\b\w/g, (c) => c.toUpperCase()) : raw;
}
