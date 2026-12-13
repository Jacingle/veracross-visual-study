import { describe, expect, it } from "vitest";
import { classStatus, fullYearTerms, gradingPeriods, makeYear, schoolYears, setSchoolYears, termModes, termOn } from "./terms";

describe("school years and terms", () => {
  it("lists every school year from 2023-24 through next year", () => {
    expect(schoolYears(new Date(2026, 10, 15)).map((y) => y.label)).toEqual(["2023-24", "2024-25", "2025-26", "2026-27", "2027-28"]);
  });
  it("2023-24 to 2025-26 are trimester years; later years are semesters", () => {
    expect(fullYearTerms("2024")).toEqual(["2024-T1", "2024-T2", "2024-T3"]);
    expect(fullYearTerms("2026")).toEqual(["2026-S1", "2026-S2"]);
    expect(termModes("2025").map((m) => m.value)).toEqual(["FY", "T1", "T2", "T3"]);
  });
  it("uses the dates an administrator saved", () => {
    setSchoolYears([{ id: "2026", structure: "semesters", terms: [{ id: "2026-S1", label: "Semester 1", short: "S1", start: "2026-09-08", mid: "2026-10-30", end: "2027-01-22" }, { id: "2026-S2", label: "Semester 2", short: "S2", start: "2027-01-25", mid: "2027-03-26", end: "2027-06-10" }] }]);
    expect(makeYear(2026).terms[0]!.start).toEqual(new Date(2026, 8, 8));
    setSchoolYears(undefined);
    expect(makeYear(2026).terms[0]!.start).toEqual(new Date(2026, 7, 25));
  });
  it("a trimester class is current inside its trimester", () => {
    expect(classStatus(["2025-T2"], new Date(2025, 11, 15))).toBe("current");
    expect(classStatus(["2025-T3"], new Date(2025, 11, 15))).toBe("future");
  });
  it("a Semester 2 class is future during Semester 1", () => {
    expect(classStatus(["2026-S2"], new Date(2026, 10, 15))).toBe("future");
  });
  it("a Semester 1 class is past once Semester 2 starts", () => {
    expect(classStatus(["2026-S1"], new Date(2027, 1, 2))).toBe("past");
  });
  it("a full-year class is current in Semester 1", () => {
    expect(classStatus(["2026-S1", "2026-S2"], new Date(2026, 10, 15))).toBe("current");
  });
  it("attendance date outside the class's terms has no term", () => {
    expect(termOn(["2026-S2"], new Date(2026, 10, 15))).toBeUndefined();
    expect(termOn(["2026-S1"], new Date(2026, 10, 15))?.id).toBe("2026-S1");
  });
  it("grading periods only come from the class's own terms", () => {
    expect(gradingPeriods(["2026-S2"]).map((p) => p.label)).toEqual(["Mid-Semester 2", "Semester 2"]);
  });
});
