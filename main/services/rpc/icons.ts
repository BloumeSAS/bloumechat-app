import { app, nativeImage, type NativeImage } from "electron";
import { extractProgramIcon } from "./identify/win32-icon";

/** Sharp on every screen, and light: about 10 KB. Smaller sizes are for logos full of details. */
const SIZES = [96, 64, 48];
const MAX_LENGTH = 40_000;

const isPicture = (file: string) => /\.(png|jpe?g)$/i.test(file);

async function readLogo(file: string): Promise<NativeImage | null> {
  if (isPicture(file)) return nativeImage.createFromPath(file);
  if (process.platform === "win32") {
    try {
      const icon = extractProgramIcon(file);
      // Without a logo, Windows would give the same blank window for every program.
      if (icon !== "old") return icon;
    } catch (error) {
      console.warn("[RPC] Reading a program logo failed:", error);
    }
  }
  return app.getFileIcon(file, { size: "large" });
}

async function toDataUrl(file: string): Promise<string | undefined> {
  try {
    const logo = await readLogo(file);
    if (!logo || logo.isEmpty()) return undefined;
    const { width, height } = logo.getSize();
    for (const size of SIZES) {
      const fitted =
        Math.max(width, height) <= size
          ? logo
          : logo.resize({
              ...(width >= height ? { width: size } : { height: size }),
              quality: "best",
            });
      const url = fitted.toDataURL();
      if (url.length <= MAX_LENGTH) return url;
    }
  } catch {
    // No logo: the site shows its own icon for the kind of activity.
  }
  return undefined;
}

const CACHE_LIMIT = 64;
const cache = new Map<string, Promise<string | undefined>>();

function readCached(file: string): Promise<string | undefined> {
  const known = cache.get(file);
  if (known) return known;
  const icon = toDataUrl(file);
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(file, icon);
  return icon;
}

/** First logo found among `files`, as a small PNG. Cached: the same app comes back on every window switch. */
export async function getIconDataUrl(
  files: string[],
): Promise<string | undefined> {
  for (const file of files) {
    const icon = await readCached(file);
    if (icon) return icon;
  }
  return undefined;
}
