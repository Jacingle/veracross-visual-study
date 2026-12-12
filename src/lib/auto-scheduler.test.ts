import { describe, expect, it } from "vitest";
import { applyResult, coursesWithUnfulfilled, requestStatuses, requestSummary, requestsFromClasses, requestKind, runScheduler, scenarioTermIds, studentGrid, tookBefore, type CourseRequest, type Scenario, type SchedSection } from "./auto-scheduler";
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

  it("treats a course as a requirement unless it is marked as a request or an alternate", () => {
    expect(requestKind({ courseNo: "M" })).toBe("required");
    expect(requestKind({ courseNo: "M", optional: true })).toBe("request");
    expect(requestKind({ courseNo: "M", alt: true })).toBe("alternate");
  });
  it("gives every requirement a seat before any request, and uses requests to fill the open blocks", () => {
    const sections = [sec("m-1", "M", "t1"), sec("e-1", "E", "t2"), sec("h-1", "H", "t3")];
    const requests: Record<string, CourseRequest[]> = { a: [{ courseNo: "M" }, { courseNo: "E" }, { courseNo: "H", optional: true }], b: [{ courseNo: "H" }] };
    const r = runScheduler({ scenario: { ...base, maxSize: 5, capacity: { H: 1 } }, sections, sets, studentIds: ["a", "b"], requests });
    expect(r.rosters["h-1"]).toEqual(["b"]);
    expect(r.unmet.map((u) => [u.studentId, u.courseNo, u.optional])).toEqual([["a", "H", true]]);
    expect(r.stats.unmet).toBe(0); // only requirements count as unmet
    const roomy = runScheduler({ scenario: { ...base, maxSize: 5 }, sections, sets, studentIds: ["a"], requests: { a: requests["a"]! } });
    expect(roomy.stats.optionalMet).toBe(1);
    expect(roomy.open.length).toBe(0); // all three blocks filled in both semesters
  });
  it("says when a student has more requirements than blocks", () => {
    const sections = ["M", "E", "H", "X"].map((c, i) => sec(`${c}-1`, c, `t${i}`));
    const requests = { a: ["M", "E", "H", "X"].map((courseNo) => ({ courseNo })) };
    const sc = { ...base, maxSize: 5 };
    const r = runScheduler({ scenario: sc, sections, sets, studentIds: ["a"], requests });
    expect(r.overloaded).toEqual([{ studentId: "a", termId: T1, required: 4, blocks: 3 }, { studentId: "a", termId: T2, required: 4, blocks: 3 }]);
    expect(r.stats.unmet).toBe(1); // the fourth course has no block left in either semester
    const g = studentGrid({ scenario: sc, sections: applyResult(sections, r), sets, studentId: "a", requests: requests.a });
    expect(g.messages.some((m) => /More requirements than blocks/.test(m))).toBe(true);
  });
  it("only schedules the terms that were chosen", () => {
    const sections = [sec("m-1", "M", "t1", { terms: [T1] }), sec("e-1", "E", "t2", { terms: [T2] })];
    const sc = { ...base, termIds: [T2] };
    expect(scenarioTermIds(sc)).toEqual([T2]);
    const r = runScheduler({ scenario: sc, sections, sets, studentIds: ["a"], requests: { a: [{ courseNo: "E" }] } });
    expect(r.rosters["e-1"]).toEqual(["a"]);
    expect(r.open.every((o) => o.termId === T2)).toBe(true);
    expect(r.blocks["m-1"]).toBeUndefined(); // a class outside the chosen terms is left alone
  });
  it("evens out class sizes and reports classes under the minimum", () => {
    const sections = [sec("m-1", "M", "t1"), sec("m-2", "M", "t1"), sec("m-3", "M", "t1")];
    const students = ["a", "b", "c", "d", "e", "f", "g"];
    const requests = Object.fromEntries(students.map((s) => [s, [{ courseNo: "M" }]]));
    const r = runScheduler({ scenario: { ...base, maxSize: 7, minSize: 3 }, sections, sets, studentIds: students, requests });
    expect(Object.values(r.rosters).map((x) => x.length).sort()).toEqual([2, 2, 3]);
    expect(r.underMin.map((u) => u.size)).toEqual([2, 2]);
    expect(runScheduler({ scenario: { ...base, maxSize: 7, minSize: 2, minCapacity: { M: 3 } }, sections, sets, studentIds: students, requests }).stats.underMin).toBe(2);
  });
  it("never puts students into a class marked keep this schedule", () => {
    const sections = [sec("m-1", "M", "t1", { scheduleLocked: true, scheduleSetId: "set", scheduleBlockId: "A", studentIds: [] }), sec("m-2", "M", "t1")];
    const r = runScheduler({ scenario: { ...base, maxSize: 5 }, sections, sets, studentIds: ["a"], requests: { a: [{ courseNo: "M" }] } });
    expect(r.rosters["m-1"]).toEqual([]);
    expect(r.rosters["m-2"]).toEqual(["a"]);
  });
  it("shows each block of a student: class, free period or open block", () => {
    const lunchSet: SchedulingSet = { ...sets[0]!, blocks: [...sets[0]!.blocks, { id: "L", name: "Lunch", days: [], start: "", end: "" }] };
    const sections = [sec("m-1", "M", "t1"), sec("e-1", "E", "t2")];
    const sc = { ...base, maxSize: 5 };
    const requests = [{ courseNo: "M" }, { courseNo: "E" }];
    const r = runScheduler({ scenario: sc, sections, sets: [lunchSet], studentIds: ["a"], requests: { a: requests } });
    const g = studentGrid({ scenario: sc, sections: applyResult(sections, r), sets: [lunchSet], studentId: "a", requests });
    const kinds = g.terms[0]!.rows.map((x) => x.kind).sort();
    expect(kinds).toEqual(["class", "class", "free", "open"]);
    expect(g.messages[0]).toMatch(/Not enough course requests/);
  });
  it("tells fulfilled requests (in a class) from unfulfilled ones (not in a class yet)", () => {
    const sections = [sec("m-1", "M", "t1", { studentIds: ["a"] }), sec("e-1", "E", "t2", { studentIds: [] }), sec("h-1", "H", "t3", { terms: [T2], studentIds: ["a"] })];
    const reqs: Record<string, CourseRequest[]> = { a: [{ courseNo: "M" }, { courseNo: "E" }, { courseNo: "H", optional: true }, { courseNo: "X", alt: true }], b: [{ courseNo: "E" }], c: [] };
    expect(requestStatuses({ requests: reqs["a"]!, sections, studentId: "a", termIds: [T1] }).map((s) => s.status)).toEqual(["fulfilled", "unfulfilled", "unfulfilled", "unused"]);
    expect(requestStatuses({ requests: reqs["a"]!, sections, studentId: "a", termIds: [T1, T2] })[2]!.status).toBe("fulfilled");
    const sum = requestSummary({ studentIds: ["a", "b", "c"], requests: reqs, sections, termIds: [T1, T2] });
    expect(sum).toMatchObject({ allFulfilled: 0, someUnfulfilled: 2, noRequests: 1, requirements: 3, requirementsFulfilled: 1, requests: 1, requestsFulfilled: 1 });
    expect(coursesWithUnfulfilled({ studentIds: ["a", "b"], requests: reqs, sections, termIds: [T1, T2], capacity: () => 5 })).toEqual([{ courseNo: "E", unfulfilled: 2, requested: 2, sections: 1, seats: 5 }]);
  });
});
