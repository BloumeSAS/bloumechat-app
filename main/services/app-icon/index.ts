/**
 * The application icon follows the account: a dot in the theme colour, the premium mascot for
 * subscribers, a green dot during a call. The same theme dot is the taskbar overlay when there is
 * nothing more urgent to show (Windows may keep the shortcut's own icon on the taskbar button,
 * the overlay is always displayed).
 */
import { BrowserWindow, Tray, nativeImage } from "electron";
import { Rgb, drawCorner, drawDot, hslTripletToRgb } from "./pixels";

const SIZE = 64;
const CALL_GREEN: Rgb = [34, 197, 94];

let basePath = "";
let mascotPath = "";
let themeColor: Rgb | null = null;
let premium = false;

export function initAppIcon(iconPath: string, premiumMascotPath: string) {
  basePath = iconPath;
  mascotPath = premiumMascotPath;
}

/** `theme` is what the webapp synced: { vars: { "--primary": "H S% L%" } }. */
export function setIconTheme(theme: unknown) {
  const vars = (theme as { vars?: Record<string, unknown> } | null)?.vars;
  themeColor = hslTripletToRgb(vars?.["--primary"]);
}

export function setIconPremium(value: boolean) {
  premium = value;
}

function bitmap(path: string, size: number): Buffer | null {
  const image = nativeImage.createFromPath(path);
  if (image.isEmpty()) return null;
  const resized = image.resize({ width: size, height: size, quality: "best" });
  return resized.toBitmap();
}

export function buildAppIcon(inCall: boolean): Electron.NativeImage | null {
  let pixels = basePath ? bitmap(basePath, SIZE) : null;
  if (!pixels) return null;
  if (premium) {
    const mascotSize = 36;
    const mascot = bitmap(mascotPath, mascotSize);
    if (mascot) pixels = drawCorner(pixels, SIZE, mascot, mascotSize);
  }
  if (themeColor) pixels = drawDot(pixels, SIZE, SIZE - 14, 14, 13, themeColor);
  if (inCall) pixels = drawDot(pixels, SIZE, 16, SIZE - 16, 15, CALL_GREEN);
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE });
}

/** Small theme dot for the taskbar overlay, or null before the theme is known. */
export function createThemeOverlay(): Electron.NativeImage | null {
  if (!themeColor) return null;
  const size = 16;
  const pixels = drawDot(
    Buffer.alloc(size * size * 4),
    size,
    8,
    8,
    7,
    themeColor,
  );
  return nativeImage.createFromBitmap(pixels, { width: size, height: size });
}

export function applyAppIcon(
  win: BrowserWindow | null,
  tray: Tray | null,
  inCall: boolean,
) {
  try {
    const icon = buildAppIcon(inCall);
    if (!icon || icon.isEmpty()) return;
    win?.setIcon(icon);
    tray?.setImage(icon.resize({ width: 32, height: 32, quality: "best" }));
  } catch (e) {
    console.warn("[AppIcon] Failed to apply:", e);
  }
}
