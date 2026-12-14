/**
 * The application icon follows the account: the premium mascot for subscribers, a green dot
 * during a call. No theme colour mark.
 */
import { BrowserWindow, Tray, nativeImage } from "electron";
import { Rgb, drawCorner, drawDot } from "./pixels";

const SIZE = 64;
const CALL_GREEN: Rgb = [34, 197, 94];

let basePath = "";
let mascotPath = "";
let premium = false;

export function initAppIcon(iconPath: string, premiumMascotPath: string) {
  basePath = iconPath;
  mascotPath = premiumMascotPath;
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
    const mascotSize = 46; // most of the lower-right of the icon, so it stays readable small
    const mascot = bitmap(mascotPath, mascotSize);
    if (mascot) pixels = drawCorner(pixels, SIZE, mascot, mascotSize);
  }
  if (inCall) pixels = drawDot(pixels, SIZE, 16, SIZE - 16, 15, CALL_GREEN);
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE });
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
