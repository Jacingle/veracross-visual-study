import { describe, expect, it } from "vitest";
import { clearCatalog } from "./clear-catalog";
import type { State } from "./school-store";

describe("clearing courses and classes", () => {
  const s = { users: [{ id: "u1" }], photos: { p1: "x" }, courses: [{ id: "ENG" }], sections: [{ id: "ENG-1" }],
    custom: [{ id: "A1", courseId: "ENG-1" }, { id: "A2", courseId: "OTHER" }],
    scores: { "A1|p1": 5, "A2|p1": 7 }, attendance: { "ENG-1|2026-09-01|p1": "P" }, weights: { "ENG-1": [] }, courseFlags: { "course:ENG": { a: true }, "ENG-1": {}, "KEEP": {} },
    comments: {}, termGrades: {}, submissions: {}, aStatus: {}, pub: {}, attNotes: {} } as unknown as State;
  it("removes courses, classes and what hangs off them, and keeps people and photos", () => {
    const o = clearCatalog(s) as unknown as Record<string, Record<string, unknown> | unknown[]>;
    expect(o["courses"]).toEqual([]); expect(o["sections"]).toEqual([]);
    expect((o["custom"] as { id: string }[]).map((a) => a.id)).toEqual(["A2"]);
    expect(o["scores"]).toEqual({ "A2|p1": 7 }); expect(o["attendance"]).toEqual({}); expect(o["weights"]).toEqual({});
    expect(Object.keys(o["courseFlags"] as object)).toEqual(["KEEP"]);
    expect(o["users"]).toHaveLength(1); expect(o["photos"]).toEqual({ p1: "x" });
  });
});
