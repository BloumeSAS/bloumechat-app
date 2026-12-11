/** What the launch splash window shows. "starting" covers the silent update check too. */
export type SplashPhase = "starting" | "downloading" | "installing" | "error";

export interface SplashState {
  phase: SplashPhase;
  /** Version being installed (downloading / installing / error). */
  version?: string;
  /** Version currently running. */
  currentVersion: string;
  /** 0-100 while downloading. */
  percent?: number;
}

/** What the user can answer when an update failed. */
export type SplashAction = "continue" | "retry";
