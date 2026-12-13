import { nativeImage } from "electron";
import { encodePng } from "./png";
import {
  BADGE_SIZE,
  badgeLabel,
  badgePixels,
  micOverlayPixels,
} from "./pixels";

const badgeIconCache = new Map<string, Electron.NativeImage>();
let cachedMicOverlay: Electron.NativeImage | null = null;

/** Red badge with the unread count (1..99, then 99+). */
export function createBadgeIcon(count: number): Electron.NativeImage {
  const key = badgeLabel(count);
  const cached = badgeIconCache.get(key);
  if (cached) return cached;
  const img = nativeImage.createFromBuffer(
    encodePng(BADGE_SIZE, badgePixels(count)),
  );
  badgeIconCache.set(key, img);
  return img;
}

/** Green microphone overlay shown on the taskbar button while in a call. */
export function createMicOverlayIcon(): Electron.NativeImage {
  if (!cachedMicOverlay) {
    cachedMicOverlay = nativeImage.createFromBuffer(
      encodePng(16, micOverlayPixels()),
    );
  }
  return cachedMicOverlay;
}

export function prewarmBadgeCache(): void {
  for (let i = 1; i <= 9; i++) createBadgeIcon(i);
  createMicOverlayIcon();
}
