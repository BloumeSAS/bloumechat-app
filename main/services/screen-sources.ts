import { desktopCapturer } from "electron";

/** What the screen-picker UI needs to draw one tile. */
export interface PickerSource {
  id: string;
  name: string;
  /** `data:image/jpeg;base64,…` — empty string when the capture produced no thumbnail. */
  thumbnail: string;
}

/**
 * Capturing every window thumbnail is the slow part of starting a screen share (hundreds of ms to
 * several seconds with many windows). Two things made it feel much slower than it had to be:
 *  - the capture only started AFTER the picker window had loaded and asked for it, and was
 *    repeated in full after the user clicked "share" just to find the chosen source again;
 *  - thumbnails were PNG-encoded and every window icon was fetched although the UI never shows them.
 * So: start capturing the moment the share is requested (in parallel with the picker window
 * loading), encode as JPEG, skip icons, and keep the captured sources to resolve the choice.
 */
let cache = new Map<string, Electron.DesktopCapturerSource>();
let inflight: Promise<PickerSource[]> | null = null;

async function captureAll(): Promise<PickerSource[]> {
  try {
    const sources = await desktopCapturer.getSources({
      types: ["window", "screen"],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: false,
    });
    cache = new Map(sources.map((s) => [s.id, s]));
    console.log(`[ScreenShare] Captured ${sources.length} sources.`);
    return sources.map((s) => ({
      id: s.id,
      name: s.name,
      thumbnail: s.thumbnail.isEmpty()
        ? ""
        : `data:image/jpeg;base64,${s.thumbnail.toJPEG(70).toString("base64")}`,
    }));
  } catch (err) {
    console.error("[ScreenShare] Failed to get sources:", err);
    return [];
  }
}

/** Starts capturing in the background; the picker's request then awaits this same promise. */
export function prefetchScreenSources(): void {
  if (!inflight) inflight = captureAll();
}

/** Sources for the picker UI — reuses the prefetch when there is one. */
export async function getScreenSourcesForPicker(): Promise<PickerSource[]> {
  const pending = inflight ?? captureAll();
  inflight = null;
  return pending;
}

/** The source the user picked: from the captured list when possible, else a cheap (no thumbnail) lookup. */
export async function resolveScreenSource(
  sourceId: string,
): Promise<Electron.DesktopCapturerSource | undefined> {
  const cached = cache.get(sourceId);
  if (cached) return cached;
  const sources = await desktopCapturer
    .getSources({
      types: ["screen", "window"],
      thumbnailSize: { width: 0, height: 0 },
      fetchWindowIcons: false,
    })
    .catch(() =>
      desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 0, height: 0 },
      }),
    );
  return sources.find((s) => s.id === sourceId);
}
