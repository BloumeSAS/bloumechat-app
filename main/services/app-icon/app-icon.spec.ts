import { drawCorner, drawDot, hslTripletToRgb } from "./pixels";

describe("themed icon drawing", () => {
  it("reads the webapp colour triplet", () => {
    expect(hslTripletToRgb("0 100% 50%")).toEqual([255, 0, 0]);
    expect(hslTripletToRgb("240 100% 50%")).toEqual([0, 0, 255]);
    expect(hslTripletToRgb("red")).toBeNull();
    expect(hslTripletToRgb(undefined)).toBeNull();
  });

  it("draws the dot in BGRA without touching the source", () => {
    const base = Buffer.alloc(16 * 16 * 4);
    const out = drawDot(base, 16, 8, 8, 7, [255, 0, 0]);
    const centre = (8 * 16 + 8) * 4;
    expect(Array.from(out.subarray(centre, centre + 4))).toEqual([
      0, 0, 255, 255,
    ]);
    expect(out[3]).toBe(0);
    expect(base[centre + 3]).toBe(0);
  });

  it("pastes the mascot in the bottom-right corner", () => {
    const top = Buffer.alloc(2 * 2 * 4, 255);
    const out = drawCorner(Buffer.alloc(4 * 4 * 4), 4, top, 2);
    expect(out[3]).toBe(0);
    expect(out[(3 * 4 + 3) * 4 + 3]).toBe(255);
  });
});
