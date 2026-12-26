import { nativeImage, type NativeImage } from "electron";

const SIZE = 256;
const BITMAPINFOHEADER_BYTES = 40;

type Extractor = (file: string) => Buffer | null;
let extractor: Extractor | null = null;

function createExtractor(): Extractor {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const koffi = require("koffi") as typeof import("koffi");
  const user32 = koffi.load("user32.dll");
  const gdi32 = koffi.load("gdi32.dll");
  const extract = user32.func(
    "uint32_t __stdcall PrivateExtractIconsW(str16 file, int index, int width, int height, _Out_ uintptr_t *icons, _Out_ uint32_t *ids, uint32_t count, uint32_t flags)",
  );
  const destroyIcon = user32.func("int __stdcall DestroyIcon(uintptr_t icon)");
  const iconInfo = koffi.struct("ICONINFO", {
    fIcon: "int32_t",
    xHotspot: "uint32_t",
    yHotspot: "uint32_t",
    hbmMask: "uintptr_t",
    hbmColor: "uintptr_t",
  });
  const getIconInfo = user32.func(
    "int __stdcall GetIconInfo(uintptr_t icon, _Out_ ICONINFO *info)",
  );
  const getDc = user32.func("uintptr_t __stdcall GetDC(uintptr_t window)");
  const releaseDc = user32.func(
    "int __stdcall ReleaseDC(uintptr_t window, uintptr_t dc)",
  );
  const getBits = gdi32.func(
    "int __stdcall GetDIBits(uintptr_t dc, uintptr_t bitmap, uint32_t start, uint32_t lines, void *bits, void *info, uint32_t usage)",
  );
  const deleteObject = gdi32.func(
    "int __stdcall DeleteObject(uintptr_t object)",
  );
  void iconInfo;

  return (file) => {
    const icons = [0];
    const count = extract(file, 0, SIZE, SIZE, icons, [0], 1, 0) as number;
    if (!icons[0] || count === 0 || count === 0xffffffff) return null;
    const info = {} as { hbmMask: number; hbmColor: number };
    let pixels: Buffer | null = null;
    if (getIconInfo(icons[0], info)) {
      if (info.hbmColor) {
        const header = Buffer.alloc(BITMAPINFOHEADER_BYTES + 4 * 4);
        header.writeUInt32LE(BITMAPINFOHEADER_BYTES, 0);
        header.writeInt32LE(SIZE, 4);
        header.writeInt32LE(-SIZE, 8); // first line on top
        header.writeUInt16LE(1, 12);
        header.writeUInt16LE(32, 14);
        const bits = Buffer.alloc(SIZE * SIZE * 4);
        const dc = getDc(0) as number;
        if (getBits(dc, info.hbmColor, 0, SIZE, bits, header, 0) === SIZE) {
          pixels = bits;
        }
        releaseDc(0, dc);
        deleteObject(info.hbmColor);
      }
      if (info.hbmMask) deleteObject(info.hbmMask);
    }
    destroyIcon(icons[0]);
    return pixels;
  };
}

/** Electron wants colours already multiplied by their opacity. */
export function premultiply(pixels: Buffer): boolean {
  let visible = false;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3];
    if (alpha) visible = true;
    if (alpha === 255) continue;
    pixels[i] = Math.round((pixels[i] * alpha) / 255);
    pixels[i + 1] = Math.round((pixels[i + 1] * alpha) / 255);
    pixels[i + 2] = Math.round((pixels[i + 2] * alpha) / 255);
  }
  return visible;
}

/**
 * The logo of a program in its best quality. null: it has none.
 * "old": it has one from before transparency, which Windows knows how to draw.
 */
export function extractProgramIcon(file: string): NativeImage | "old" | null {
  extractor ??= createExtractor();
  const pixels = extractor(file);
  if (!pixels) return null;
  if (!premultiply(pixels)) return "old";
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE });
}
