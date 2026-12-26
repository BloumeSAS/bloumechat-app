import {
  GAME_LAUNCHER_PROCS,
  GAME_MAP,
  GAME_PATH_MARKERS,
  MUSIC_PLAYERS,
  NAME_MAP,
} from "../data";
import { isBrowser } from "./browsers";
import { epicGame, isWindowsGame, steamGame } from "./game-library";
import { cleanName, isHost, ownName, prettifyName } from "./names";
import { readStoreApp, type StoreApp } from "./store-app";
import { readVersionNames } from "./win32-version";

export type ProgramKind = "game" | "browser" | "music" | "app";

export interface Program {
  name: string;
  kind: ProgramKind;
  /** Files that may hold the logo, best first: the program itself, then the picture of a Store app. */
  logos: string[];
}

/** A game is often recognised by Windows only once it has started. */
const RETRY_MS = 2 * 60_000;
const LIMIT = 200;
const cache = new Map<string, { at: number; program: Promise<Program> }>();

const readNames = (exePath: string) => {
  try {
    return ownName(readVersionNames(exePath));
  } catch {
    return "";
  }
};

async function gameName(
  exePath: string,
  process: string,
  store: StoreApp | null,
): Promise<string | null> {
  if (GAME_LAUNCHER_PROCS.has(process)) return null;
  if (GAME_MAP[process]) return GAME_MAP[process];
  // Steam and Windows also take some tools for games: a known one keeps its category.
  if (NAME_MAP[process]) return null;
  const installed = (await steamGame(exePath)) ?? (await epicGame(exePath));
  if (installed) return cleanName(installed) || installed;
  const lower = exePath.toLowerCase();
  const isGame =
    store?.isGame ||
    GAME_PATH_MARKERS.some((marker) => lower.includes(marker)) ||
    (!store && (await isWindowsGame(exePath)));
  return isGame
    ? store?.name || readNames(exePath) || prettifyName(process)
    : null;
}

async function identify(
  processName: string,
  exePath: string,
): Promise<Program> {
  const process = processName.toLowerCase();
  if (isHost(process)) {
    return { name: prettifyName(processName), kind: "app", logos: [] };
  }
  const onWindows = /^[a-z]:\\/i.test(exePath);
  const store = onWindows ? await readStoreApp(exePath) : null;
  const logos = [exePath, store?.logo ?? ""].filter(Boolean);
  if (await isBrowser(process)) {
    const name =
      NAME_MAP[process] ||
      (onWindows && readNames(exePath)) ||
      prettifyName(processName);
    return { name, kind: "browser", logos };
  }
  const kind = MUSIC_PLAYERS.has(process) ? "music" : "app";
  if (kind === "app") {
    const game = onWindows
      ? await gameName(exePath, process, store)
      : (GAME_MAP[process] ?? null);
    if (game) return { name: game, kind: "game", logos };
  }
  const name =
    NAME_MAP[process] ||
    store?.name ||
    (onWindows && readNames(exePath)) ||
    prettifyName(processName);
  return { name, kind, logos };
}

/** Name, category and logo of any program, found by itself: nothing to add to a list for a new one. */
export function identifyProgram(
  processName: string,
  exePath: string,
): Promise<Program> {
  const key = exePath || processName;
  const known = cache.get(key);
  if (known && Date.now() - known.at < RETRY_MS) return known.program;
  const program = identify(processName, exePath).catch(() => ({
    name: NAME_MAP[processName.toLowerCase()] || prettifyName(processName),
    kind: "app" as const,
    logos: exePath ? [exePath] : [],
  }));
  if (cache.size >= LIMIT) cache.clear();
  cache.set(key, { at: Date.now(), program });
  return program;
}
