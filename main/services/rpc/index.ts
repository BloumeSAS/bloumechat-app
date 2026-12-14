import type { BrowserWindow } from "electron";
import { startPolling, stopPolling } from "./polling";
import { resetPipeline } from "./pipeline";

export function startRpcPolling(
  getWindow: () => BrowserWindow | null,
  isEnabled: () => boolean,
): void {
  resetPipeline();
  startPolling(getWindow, isEnabled);
}

export function stopRpcPolling(): void {
  stopPolling();
  resetPipeline();
}
