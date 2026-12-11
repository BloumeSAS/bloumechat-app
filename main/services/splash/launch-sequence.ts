import type { UpdateState } from "../updater/types";
import type { SplashState } from "../../types/splash";

/** Never keep the user waiting longer than this for the update check itself. */
export const CHECK_TIMEOUT_MS = 8_000;
/** After asking to install, the process should quit; if it somehow did not, let the app start. */
export const INSTALL_FALLBACK_MS = 15_000;

export interface LaunchSequenceApi {
  /** Starts one update check (also triggers the download when an update exists). */
  check(): Promise<unknown>;
  /** Subscribes to updater state changes; returns the unsubscribe function. */
  onState(listener: (state: UpdateState) => void): () => void;
  /** Restarts into the downloaded update. */
  install(): void;
  /** Tells the splash window what to show. */
  setSplash(state: Partial<SplashState>): void;
  /** The user chose to open the app with the current version after a failed update. */
  waitForContinue(): Promise<void>;
}

/**
 * Update-at-launch flow: resolves when the app may open its main window. An available update is
 * downloaded under the splash and installed straight away (the app restarts, so this never resolves
 * in that case); "no update", an offline check or a timeout resolve at once; a failed download
 * shows the error state and waits for the user's choice.
 */
export function runLaunchSequence(api: LaunchSequenceApi): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    let checkTimer: ReturnType<typeof setTimeout> | null = null;
    let installTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (checkTimer) clearTimeout(checkTimer);
      if (installTimer) clearTimeout(installTimer);
      unsubscribe();
      resolve();
    };

    const unsubscribe = api.onState((state) => {
      if (settled) return;
      switch (state.status) {
        case "available":
        case "downloading":
          if (checkTimer) clearTimeout(checkTimer);
          checkTimer = null;
          api.setSplash({
            phase: "downloading",
            version: state.version,
            percent: state.percent ?? 0,
          });
          break;
        case "downloaded":
          api.setSplash({ phase: "installing", version: state.version });
          installTimer = setTimeout(finish, INSTALL_FALLBACK_MS);
          api.install();
          break;
        case "error":
          if (checkTimer) clearTimeout(checkTimer);
          checkTimer = null;
          if (state.version) {
            // An update exists but could not be downloaded/verified: let the user decide.
            api.setSplash({ phase: "error", version: state.version });
            void api.waitForContinue().then(finish);
          } else {
            finish(); // plain network error on the check: start normally
          }
          break;
        case "not-available":
        case "unsupported":
          finish();
          break;
        default:
          break;
      }
    });

    checkTimer = setTimeout(finish, CHECK_TIMEOUT_MS);
    api
      .check()
      .then((state) => {
        const s = state as UpdateState | undefined;
        if (s && (s.status === "not-available" || s.status === "unsupported"))
          finish();
      })
      .catch(() => finish());
  });
}
