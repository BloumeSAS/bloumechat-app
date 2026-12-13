/** Pure drawing for the themed icons, on BGRA bitmaps (Electron's toBitmap format). */

export type Rgb = [number, number, number];

/** "H S% L%" (the webapp's CSS triplet) → RGB, or null when it is not one. */
export function hslTripletToRgb(triplet: unknown): Rgb | null {
  if (typeof triplet !== "string") return null;
  const m = /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/.exec(
    triplet.trim(),
  );
  if (!m) return null;
  const h = Number(m[1]) % 360;
  const s = Math.min(100, Number(m[2])) / 100;
  const l = Math.min(100, Number(m[3])) / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}

/** Opaque disc with a white ring, centred on (cx, cy). Returns a new buffer. */
export function drawDot(
  bgra: Buffer,
  size: number,
  cx: number,
  cy: number,
  radius: number,
  [r, g, b]: Rgb,
): Buffer {
  const out = Buffer.from(bgra);
  const ring = Math.max(1, radius * 0.22);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > radius) continue;
      const i = (y * size + x) * 4;
      const white = d > radius - ring;
      out[i] = white ? 255 : b;
      out[i + 1] = white ? 255 : g;
      out[i + 2] = white ? 255 : r;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Alpha-blends a smaller bitmap onto the bottom-right corner (both premultiplied). */
export function drawCorner(
  base: Buffer,
  size: number,
  top: Buffer,
  topSize: number,
): Buffer {
  const out = Buffer.from(base);
  const offset = size - topSize;
  for (let y = 0; y < topSize; y++) {
    for (let x = 0; x < topSize; x++) {
      const from = (y * topSize + x) * 4;
      const to = ((y + offset) * size + x + offset) * 4;
      const keep = 1 - top[from + 3] / 255;
      for (let c = 0; c < 4; c++) {
        out[to + c] = Math.min(
          255,
          Math.round(top[from + c] + out[to + c] * keep),
        );
      }
    }
  }
  return out;
}
