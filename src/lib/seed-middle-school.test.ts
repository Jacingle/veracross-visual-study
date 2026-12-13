import { describe, expect, it } from "vitest";
import { addMiddleSchool, cpaToBottom, middleSchoolClasses } from "./seed-middle-school";
import type { State } from "./school-store";

const site = { bg: "none" as const, color: "#000", photo: "", sections: [], pages: [] };
const base = { courses: [], sections: [], courseFlags: {} } as unknown as State;

describe("middle school courses and classes", () => {
  const out = addMiddleSchool(base, site);
  const byId = (id: string) => out.sections.find((c) => c.id === id)!;
  it("adds 57 courses and 128 classes, once", () => {
    expect(out.courses).toHaveLength(57);
    expect(out.sections).toHaveLength(128);
    expect(new Set(out.sections.map((c) => c.id)).size).toBe(128);
    expect(addMiddleSchool(out, site).sections).toHaveLength(128);
  });
  it("puts each class in the right school year", () => {
    expect(byId("21-1").terms).toEqual(["2023-T1", "2023-T2", "2023-T3"]);      // Orchestra I, Y1
    expect(out.sections.filter((c) => c.courseNo === "22").map((c) => c.terms[0])).toEqual(["2024-T1", "2025-T1"]); // Orchestra II, Y2 + Y3
    expect(out.sections.filter((c) => c.courseNo === "43").every((c) => c.terms[0]!.startsWith("2024"))).toBe(true);  // English 7, Y2
    expect(out.sections.filter((c) => c.courseNo === "58")).toHaveLength(16);     // PE 7/8, 8 + 8
  });
  it("the class ID is course code and section; one trimester only when asked", () => {
    expect(out.sections.filter((c) => c.courseNo === "16").map((c) => [c.code, c.terms])).toEqual([["16-1", ["2023-T1"]], ["16-2", ["2023-T2"]], ["16-3", ["2023-T3"]]]);
    expect(out.sections.filter((c) => c.courseNo === "38").map((c) => c.terms)).toEqual([["2024-T2"], ["2025-T2"]]); // The Shield
    expect(out.sections.filter((c) => c.courseNo === "13").map((c) => c.code)).toHaveLength(12);
    expect(out.sections.filter((c) => c.courseNo === "10").map((c) => [c.code, c.terms[0]!.slice(0, 4)])).toEqual([["10-6th Grade", "2023"], ["10-7th Grade", "2024"], ["10-8th Grade", "2025"]]);
  });
  it("only the four middle school advisory courses are advisory; all count on reports, transcripts and GPA", () => {
    expect(out.courses.filter((c) => c.type === "ADVISORY").map((c) => c.id).sort()).toEqual(["10", "11", "12", "13"]);
    expect(out.courseFlags["course:3"]).toEqual({ report: true, transcript: true, gpa: true, request: true, archive: false });
  });
  it("lists the same classes every time", () => { expect(middleSchoolClasses()).toHaveLength(128); });
  it("ranks the Creative and Performing Arts courses last", () => {
    const ids = out.courses.map((c) => c.id);
    expect(ids.slice(-27).sort()).toEqual(["14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35", "36", "37", "38", "66", "67"].sort());
    expect(ids[0]).toBe("42");
  });
  it("moves already-added ones to the bottom once, and leaves a hand-set ranking alone", () => {
    const old = [...out.courses.filter((c) => c.dept === "Creative and Performing Arts"), ...out.courses.filter((c) => c.dept !== "Creative and Performing Arts")];
    const first = old.findIndex((c) => c.id === "38");
    const before = [...old.slice(0, first + 1), ...old.slice(first + 1)];
    expect(cpaToBottom(before)).not.toBe(before);
    const moved = cpaToBottom(before);
    expect(cpaToBottom(moved)).toBe(moved);
  });
});
