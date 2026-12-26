import { app } from "electron";

/**
 * Command-line switches that open the app to another program: remote control of the page,
 * loading of extensions, disabled web protections. They are how an "add-on" gets its code into
 * the app without touching its files (the files themselves are covered by the Electron fuses,
 * see electron-builder.yml).
 */
const FORBIDDEN_SWITCHES = [
  "remote-debugging-port",
  "remote-debugging-pipe",
  "remote-debugging-address",
  "remote-allow-origins",
  "inspect",
  "inspect-brk",
  "inspect-port",
  "inspect-publish-uid",
  "js-flags",
  "load-extension",
  "disable-extensions-except",
  "disable-web-security",
  "disable-site-isolation-trials",
  "allow-running-insecure-content",
  "ignore-certificate-errors",
  "ignore-certificate-errors-spki-list",
  "host-rules",
  "host-resolver-rules",
  "renderer-cmd-prefix",
  "utility-cmd-prefix",
  "gpu-launcher",
];

/** Name of the forbidden switch an argument carries (`--name`, `--name=value`, `/name`), or null. */
export function forbiddenSwitch(arg: string): string | null {
  const name = /^(?:--?|\/)([a-z][a-z-]*)(?:=|$)/i.exec(arg)?.[1].toLowerCase();
  return name && FORBIDDEN_SWITCHES.includes(name) ? name : null;
}

/** The arguments without the forbidden switches nor the values given as separate words. */
export function cleanArgs(args: string[]): string[] {
  return args.filter((arg, index) => {
    if (forbiddenSwitch(arg)) return false;
    const previous = index > 0 ? args[index - 1] : "";
    const isLooseValue =
      forbiddenSwitch(previous) !== null &&
      !previous.includes("=") &&
      !/^(?:-|\/|bloumechat:)/i.test(arg);
    return !isLooseValue;
  });
}

/**
 * Restarts the packaged app without the forbidden switches when it was started with some.
 * Returns true when this process is ending. Must run before anything else in the main process.
 */
export function refuseInjectionSwitches(): boolean {
  if (!app.isPackaged) return false;
  const args = process.argv.slice(1);
  const found = args
    .map(forbiddenSwitch)
    .filter((name): name is string => name !== null);
  if (found.length === 0) return false;
  console.warn(`[LaunchGuard] Refused: ${found.join(", ")}`);
  for (const name of found) app.commandLine.removeSwitch(name);
  app.relaunch({ args: cleanArgs(args) });
  app.exit(0);
  return true;
}
