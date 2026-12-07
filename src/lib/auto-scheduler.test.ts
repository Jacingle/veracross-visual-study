import { describe, expect, it } from "vitest";
import { applyResult, requestsFromClasses, runScheduler, type Scenario, type SchedSection } from "./auto-scheduler";
import type { SchedulingSet } from "./scheduling";

const set: SchedulingSet = { id: "set", name: "Main", terms: ["2026-S1"], blocks: ["A", "B", "C"].map((n) => ({ id: n, name: `${n} Block`, days: [], start: "", end: "" })), weekdays: [1], meetings: [] };
const sec = (id: string, courseNo: string, teacher: string, extra: Partial<SchedSection> = {}): SchedSection => ({ id, code: id, name: courseNo, courseNo, terms: ["2026-S1"], teacherIds: [teacher], room: "", studentIds: [], ...extra });
const base: Scenario = { id: "s", name: "Test", yearId: "2026", termId: "2026-S1", method: "balanced", maxSize: 2, placeClasses: true, keepEnrolled: false };

describe("auto scheduler", () => {
  it("places classes without clashing a teacher and balances sizes", () => {
    const sections = [sec("m-1", "M", "t1"), sec("m-2", "M", "t1"), sec("e-1", "E", "t2")];
    const students = ["a", "b", "c", "d"];
    const requests = Object.fromEntries(students.map((s) => [s, [{ courseNo: "M" }, { courseNo: "E" }]]));
    const r = runScheduler({ scenario: { ...base, maxSize: 4 }, sections, set, studentIds: students, requests });
    expect(r.blocks["m-1"]!.blockId).not.toBe(r.blocks["m-2"]!.blockId);
    expect(r.rosters["m-1"]!.length).toBe(2);
    expect(r.rosters["m-2"]!.length).toBe(2);
    expect(r.stats.unmet).toBe(0);
  });
  it("never double-books a student and reports full classes", () => {
    const sections = [sec("m-1", "M", "t1"), sec("e-1", "E", "t2")];
    const requests = { a: [{ courseNo: "M" }, { courseNo: "E" }], b: [{ courseNo: "M" }], c: [{ courseNo: "M" }] };
    const r = runScheduler({ scenario: base, sections, set, studentIds: ["a", "b", "c"], requests });
    expect(r.stats.unmet).toBe(1);
    expect(r.unmet[0]!.reason).toMatch(/full/);
    const blocks = ["m-1", "e-1"].filter((id) => r.rosters[id]!.includes("a")).map((id) => r.blocks[id]!.blockId);
    expect(new Set(blocks).size).toBe(blocks.length);
  });
  it("uses an alternate when the request cannot be met", () => {
    const sections = [sec("m-1", "M", "t1", { scheduleLocked: true, scheduleSetId: "set", scheduleBlockId: "A", studentIds: ["x", "y"] }), sec("h-1", "H", "t2")];
    const r = runScheduler({ scenario: base, sections, set, studentIds: ["a"], requests: { a: [{ courseNo: "M" }, { courseNo: "H", alt: true }] } });
    expect(r.stats.viaAlternate).toBe(1);
    expect(r.rosters["h-1"]).toEqual(["a"]);
  });
  it("honors allowed blocks and teacher availability", () => {
    const sections = [sec("m-1", "M", "t1")];
    const r = runScheduler({ scenario: { ...base, constraints: { courseBlocks: { M: ["A", "B"] }, teacherBlocked: { t1: ["A"] } } }, sections, set, studentIds: [], requests: { a: [{ courseNo: "M" }] } });
    expect(r.blocks["m-1"]!.blockId).toBe("B");
  });
  it("applies a result without touching locked classes and builds requests from classes", () => {
    const sections = [sec("m-1", "M", "t1", { studentIds: ["a"] }), sec("m-2", "M", "t1", { scheduleLocked: true, studentIds: ["z"] })];
    expect(requestsFromClasses(sections, "2026-S1", ["a", "q"])).toEqual({ a: [{ courseNo: "M" }] });
    const r = runScheduler({ scenario: base, sections, set, studentIds: ["a"], requests: { a: [{ courseNo: "M" }] } });
    const out = applyResult(sections, r);
    expect(out[1]).toBe(sections[1]);
    expect(out[0]!.scheduleBlockId).toBeTruthy();
  });
});
