import { describe, expect, it } from "vitest";
import { advanceBase } from "./cloud-base";
import { changesBetween } from "./cloud-rules";
import type { State } from "./school-store";

const make = (extra: Record<string, unknown> = {}) => ({ users: [{ id: "u1", first: "Ada" }], photos: { a: "photo-a" }, fullPhotos: {}, attDone: ["k1"], settings: { theme: 1 }, ...extra }) as unknown as State;

describe("the saved copy after a save", () => {
  it("equals what was sent, so nothing is left to save", () => {
    const base = make();
    const mine = make({ users: [{ id: "u1", first: "Ada" }, { id: "u2", first: "Sam" }], photos: { a: "photo-a", b: "photo-b" }, fullPhotos: { b: "full-b" }, attDone: ["k1", "k2"] });
    const sent = changesBetween(base, mine);
    expect(sent.length).toBeGreaterThan(0);
    expect(changesBetween(advanceBase(base, sent), mine)).toEqual([]);
  });
  it("handles several photos added back to back", () => {
    const base = make();
    const first = make({ photos: { a: "photo-a", b: "photo-b" } });
    const second = make({ photos: { a: "photo-a", b: "photo-b", c: "photo-c" } });
    const afterFirst = advanceBase(base, changesBetween(base, first));
    // The second photo is still waiting to be saved, and only it.
    expect(changesBetween(afterFirst, second).map((c) => c.key)).toEqual(["c"]);
    expect(changesBetween(advanceBase(afterFirst, changesBetween(afterFirst, second)), second)).toEqual([]);
  });
  it("applies removals and edits", () => {
    const base = make({ photos: { a: "photo-a", b: "photo-b" } });
    const mine = make({ users: [{ id: "u1", first: "Adaline" }], photos: { b: "photo-b2" } });
    expect(changesBetween(advanceBase(base, changesBetween(base, mine)), mine)).toEqual([]);
  });
  it("leaves other people's edits out, so they are not sent back as changes", () => {
    const base = make();
    const mine = make({ photos: { a: "photo-a", b: "photo-b" } });
    const next = advanceBase(base, changesBetween(base, mine)) as unknown as { photos: Record<string, string> };
    expect(Object.keys(next.photos).sort()).toEqual(["a", "b"]);
  });
});
