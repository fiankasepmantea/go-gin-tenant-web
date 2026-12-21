import { describe, expect, it } from "vitest";
import { fitWithin, initials } from "./image";

describe("fitWithin", () => {
  it.each([
    [4000, 3000, 512, { width: 512, height: 384 }],
    [3000, 4000, 512, { width: 384, height: 512 }],
    [300, 200, 512, { width: 300, height: 200 }], // never enlarged
    [512, 512, 512, { width: 512, height: 512 }],
    [10000, 1, 512, { width: 512, height: 1 }], // never below one pixel
    [0, 100, 512, { width: 0, height: 0 }],
  ])("%ix%i within %i", (w, h, max, want) => {
    expect(fitWithin(w, h, max)).toEqual(want);
  });
});

describe("initials", () => {
  it.each([
    ["Budi Santoso", "BS"],
    ["  dedi  ", "D"],
    ["Ani Budi Citra", "AC"],
    ["", "?"],
    ["   ", "?"],
  ])("%j", (name, want) => {
    expect(initials(name)).toBe(want);
  });
});
