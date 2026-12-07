import { describe, expect, it } from "vitest";
import { applyResult, requestsFromClasses, runScheduler, tookBefore, type Scenario, type SchedSection } from "./auto-scheduler";
import type { SchedulingSet } from "./scheduling";

const T1 = "2026-S1", T2 = "2026-S2";
const mkSet = (id: string, terms: string[]): SchedulingSet => ({ id, name: id, terms, blocks: ["A", "B", "C"].map((n) => ({ id: n, name: `${n} Block`, days: [], start: "", end: "" })), weekdays: [1], meetings: [] });
const sets = [mkSet("set", [T1, T2])];
const sec = (id: string, courseNo: string, teacher: string, extra: Partial<SchedSection> = {}): SchedSection => ({ id, code: id, name: courseNo, courseNo, terms: [T1, T2], teacherIds: [teacher], room: "", studentIds: [], ...extra });
const base: Scenario = { id: "s", name: "Test", yearId: "2026", method: "balanced", maxSize: 2, placeClasses: true, keepEnrolled: false };

describe("auto scheduler", () => {
  it("places classes without clashing a teacher and balances sizes", () => {
    const sections = [sec("m-1", "M", "t1"), sec("m-2", "M", "t1"), sec("e-1", "E", "t2")];
    const students = ["a", "b", "c", "d"];
    const requests = Object.fromEntries(students.map((s) => [s, [{ courseNo: "M" }, { courseNo: "E" }]]));
    const r = runScheduler({ scenario: { ...base, maxSize: 4 }, sections, sets, studentIds: students, requests });
    expect(r.blocks["m-1"]!.blockId).not.toBe(r.blocks["m-2"]!.blockId);
    expect(r.rosters["m-1"]!.length).toBe(2);
    expect(r.rosters["m-2"]!.length).toBe(2);
    expect(r.stats.unmet).toBe(0);
  });
  it("gives a student one class per block per semester and lists blocks left open", () => {
    const sections = [sec("m-1", "M", "t1"), sec("e-1", "E", "t2"), sec("h-1", "H", "t3")];
    const r = runScheduler({ scenario: { ...base, maxSize: 5 }, sections, sets, studentIds: ["a"], requests: { a: [{ courseNo: "M" }, { courseNo: "E" }, { courseNo: "H" }] } });
    const blocks = ["m-1", "e-1", "h-1"].map((id) => r.blocks[id]!.blockId);
    expect(new Set(blocks).size).toBe(3);
    expect(r.open.length).toBe(0);
    const two = runScheduler({ scenario: base, sections: sections.slice(0, 2), sets, studentIds: ["a"], requests: { a: [{ courseNo: "M" }, { courseNo: "E" }] } });
    expect(two.stats.openSlots).toBe(2); // one open block in each of two semesters
  });
  it("lets two semester courses share a block when they run in different semesters", () => {
    const sections = [sec("m-1", "M", "t1", { terms: [T1], scheduleSetId: "set", scheduleBlockId: "A" }), sec("e-1", "E", "t2", { terms: [T2], scheduleSetId: "set", scheduleBlockId: "A" })];
    const r = runScheduler({ scenario: base, sections, sets, studentIds: ["a"], requests: { a: [{ courseNo: "M" }, { courseNo: "E" }] } });
    expect(r.stats.unmet).toBe(0);
  });
  it("never double-books a student and reports full classes", () => {
    const sections = [sec("m-1", "M", "t1"), sec("e-1", "E", "t2")];
    const requests = { a: [{ courseNo: "M" }, { courseNo: "E" }], b: [{ courseNo: "M" }], c: [{ courseNo: "M" }] };
    const r = runScheduler({ scenario: base, sections, sets, studentIds: ["a", "b", "c"], requests });
    expect(r.stats.unmet).toBe(1);
    expect(r.unmet[0]!.reason).toMatch(/full/);
    const blocks = ["m-1", "e-1"].filter((id) => r.rosters[id]!.includes("a")).map((id) => r.blocks[id]!.blockId);
    expect(new Set(blocks).size).toBe(blocks.length);
  });
  it("uses an alternate when the request cannot be met", () => {
    const sections = [sec("m-1", "M", "t1", { scheduleLocked: true, scheduleSetId: "set", scheduleBlockId: "A", studentIds: ["x", "y"] }), sec("h-1", "H", "t2")];
    const r = runScheduler({ scenario: base, sections, sets, studentIds: ["a"], requests: { a: [{ courseNo: "M" }, { courseNo: "H", alt: true }] } });
    expect(r.stats.viaAlternate).toBe(1);
    expect(r.rosters["h-1"]).toEqual(["a"]);
  });
  it("honors allowed blocks and teacher availability", () => {
    const r = runScheduler({ scenario: { ...base, constraints: { courseBlocks: { M: ["A", "B"] }, teacherBlocked: { t1: ["A"] } } }, sections: [sec("m-1", "M", "t1")], sets, studentIds: [], requests: { a: [{ courseNo: "M" }] } });
    expect(r.blocks["m-1"]!.blockId).toBe("B");
  });
  it("applies a result without touching locked classes, builds requests and finds earlier courses", () => {
    const sections = [sec("m-1", "M", "t1", { studentIds: ["a"] }), sec("m-2", "M", "t1", { scheduleLocked: true, studentIds: ["z"] }), sec("o-1", "O", "t1", { terms: ["2024-S1", "2024-S2"], studentIds: ["a"] })];
    expect(requestsFromClasses(sections, T1, ["a", "q"])).toEqual({ a: [{ courseNo: "M" }] });
    expect(tookBefore(sections, "a", "O", "2026")).toBe(true);
    expect(tookBefore(sections, "a", "M", "2026")).toBe(false);
    const r = runScheduler({ scenario: base, sections, sets, studentIds: ["a"], requests: { a: [{ courseNo: "M" }] } });
    const out = applyResult(sections, r);
    expect(out[1]).toBe(sections[1]);
    expect(out[0]!.scheduleBlockId).toBeTruthy();
  });
});
