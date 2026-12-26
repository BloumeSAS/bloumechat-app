import type { RpcActivity } from "../../types/ipc";
import type { Program } from "./identify";
import { isHost } from "./identify/names";

const MAX_TEXT = 64;

/**
 * Strip mojibake / garbage from window titles and process names.
 * The U+FFFD replacement char appears when a non-ASCII title byte is mis-decoded; control and
 * zero-width chars can sneak in from odd app titles ("Microsoft\u200b Edge").
 */
export function sanitizeText(s: string): string {
  return (
    (s || "")
      .replace(/[\uFFFD\u200B-\u200F\u2060\uFEFF]/g, "")
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

const cut = (text: string) => text.substring(0, MAX_TEXT).trim();

/** "Page - Google Chrome" → "Page". */
export function withoutSuffix(title: string, name: string): string {
  const separator = Math.max(
    ...[" - ", " — ", " – "].map((sign) => title.lastIndexOf(sign)),
  );
  if (separator <= 0) return title;
  const last = title.substring(separator + 3).toLowerCase();
  const wanted = name.toLowerCase();
  return last.includes(wanted) || (last.length > 3 && wanted.includes(last))
    ? title.substring(0, separator).trim()
    : title;
}

export function classifyActivity(
  program: Program,
  processName: string,
  windowTitle: string,
  browserUrl: string,
): RpcActivity {
  const { name, kind } = program;
  if (kind === "game") return { type: "playing", name };

  // Java, Python…: what runs is only told by the title.
  if (isHost(processName)) {
    if (/^minecraft\b/i.test(windowTitle)) {
      return { type: "playing", name: "Minecraft" };
    }
    return { type: "using", name: cut(windowTitle) || name };
  }

  if (kind === "music") {
    const dash = windowTitle.indexOf(" - ");
    const artist = windowTitle.substring(0, dash).trim();
    const song = windowTitle.substring(dash + 3).trim();
    if (name === "Spotify" && dash > 0 && artist && song) {
      return { type: "listening", name: `${artist} — ${song}`, details: name };
    }
    // VLC shows the name of a file of the computer: it stays private.
    const playing = name === "VLC" ? "" : cut(withoutSuffix(windowTitle, name));
    return playing && playing.toLowerCase() !== name.toLowerCase()
      ? { type: "listening", name: playing, details: name }
      : { type: "listening", name };
  }

  if (kind === "browser") {
    return {
      type: "browsing",
      name: cut(withoutSuffix(windowTitle, name)) || name,
      details: name,
      url: browserUrl || undefined,
    };
  }

  const details = cut(withoutSuffix(windowTitle, name));
  return {
    type: "using",
    name,
    details:
      details && details.toLowerCase() !== name.toLowerCase()
        ? details
        : undefined,
  };
}

/** What makes two readings the same activity; `details` alone may change more often. */
export function activityKey(a: RpcActivity): string {
  return `${a.type}:${a.name}`;
}
