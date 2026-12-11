import { desktopCapturer } from "electron";

/** What the screen-picker UI needs to draw one tile. */
export interface PickerSource {
  id: string;
  name: string;
  /** `data:image/jpeg;base64,…` — empty string when the capture produced no thumbnail. */
  thumbnail: string;
}

/**
 * Capturing window thumbnails is the slow part of starting a screen share (up to ~10 s with many
 * windows) — it must never block the picker. So it is split in two:
 *  1. the LIST (ids + names, no thumbnails) is near-instant and is what the picker waits for;
 *  2. thumbnails are captured in the background — screens first (fast), windows after — and pushed to
 *     the picker as they become ready (`screen-thumbnails` event), tile by tile filling in.
 * Everything starts the moment the share is requested, in parallel with the picker window loading,
 * and the captured sources are kept to resolve the user's choice.
 */
export interface PickerThumbnail {
  id: string;
  thumbnail: string;
}

let cache = new Map<string, Electron.DesktopCapturerSource>();
let listInflight: Promise<PickerSource[]> | null = null;
let thumbInflight: Promise<PickerThumbnail[]>[] | null = null;

async function captureList(): Promise<PickerSource[]> {
  try {
    const sources = await desktopCapturer.getSources({
      types: ["window", "screen"],
      thumbnailSize: { width: 0, height: 0 },
      fetchWindowIcons: false,
    });
    cache = new Map(sources.map((s) => [s.id, s]));
    console.log(`[ScreenShare] Listed ${sources.length} sources.`);
    return sources.map((s) => ({ id: s.id, name: s.name, thumbnail: "" }));
  } catch (err) {
    console.error("[ScreenShare] Failed to list sources:", err);
    return [];
  }
}

async function captureThumbnails(
  type: "screen" | "window",
  size: { width: number; height: number },
): Promise<PickerThumbnail[]> {
  try {
    const sources = await desktopCapturer.getSources({
      types: [type],
      thumbnailSize: size,
      fetchWindowIcons: false,
    });
    return sources.map((s) => ({
      id: s.id,
      thumbnail: s.thumbnail.isEmpty()
        ? ""
        : `data:image/jpeg;base64,${s.thumbnail.toJPEG(70).toString("base64")}`,
    }));
  } catch (err) {
    console.error(`[ScreenShare] Failed to capture ${type} thumbnails:`, err);
    return [];
  }
}

/** Starts the list and the thumbnails in the background; the picker's request then reuses them. */
export function prefetchScreenSources(): void {
  if (!listInflight) listInflight = captureList();
  if (!thumbInflight) {
    thumbInflight = [
      captureThumbnails("screen", { width: 320, height: 180 }),
      captureThumbnails("window", { width: 256, height: 144 }),
    ];
  }
}

/**
 * Sources for the picker UI: resolves with the instant list, then calls `onThumbnails` for each batch
 * of thumbnails (screens, then windows) as soon as it is captured.
 */
export async function getScreenSourcesForPicker(
  onThumbnails: (batch: PickerThumbnail[]) => void,
): Promise<PickerSource[]> {
  prefetchScreenSources();
  const list = await (listInflight as Promise<PickerSource[]>);
  const jobs = thumbInflight ?? [];
  listInflight = null;
  thumbInflight = null;
  for (const job of jobs) {
    void job.then((batch) => {
      if (batch.length > 0) onThumbnails(batch);
    });
  }
  return list;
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
