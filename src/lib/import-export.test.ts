import { describe, expect, it } from "vitest";
import type { User } from "./auth-rules";
import { applyClasses, applyCourses, applyUsers, autoMap, classesRows, mappingProblem, parseCsv, parseTerms, planClasses, planCourses, planUsers, usersRows } from "./import-export";
import type { CourseDef, Section } from "./school-store";

const admin: User = { id: "u-a", email: "boss@x.org", password: "secret", role: "admin", first: "Bo", last: "Ss", personId: "p-a", active: true };
const teacher: User = { id: "u-t", email: "ms.t@x.org", password: "pw12", role: "teacher", first: "Tee", last: "Cher", personId: "p-t", active: true };
const kid: User = { id: "u-k", email: "kid@x.org", password: "kid1", role: "student", first: "Kid", last: "One", personId: "p-k", active: true, grade: 9 };
const ids = () => { let i = 0; return () => `n${++i}`; };
const course: CourseDef = { id: "MATH1", name: "Algebra", type: "ACADEMIC", dept: "", credits: 1, description: "" };

describe("csv parsing", () => {
  it("handles quotes, commas, CRLF, BOM and blank lines", () => {
    expect(parseCsv('\ufeffName,Note\r\n"Doe, Jan","said ""hi"""\r\n\r\nB,c')).toEqual([["Name", "Note"], ["Doe, Jan", 'said "hi"'], ["B", "c"]]);
  });
  it("reads semicolon files and removes the formula guard from exports", () => {
    expect(parseCsv("a;b\n'=1;2")).toEqual([["a", "b"], ["=1", "2"]]);
  });
  it("matches headers to fields once each", () => {
    expect(autoMap("users", ["E-mail", "First Name", "Surname", "Notes", "Email"])).toEqual(["email", "first", "last", null, null]);
    expect(mappingProblem("users", [null])).toMatch(/Username/);
    expect(mappingProblem("classes", ["courseNo", "section"])).toBeNull();
  });
});

describe("users import", () => {
  const map = (h: string[]) => autoMap("users", h);
  it("adds new users with only the columns given and defaults the password to the username", () => {
    const t = [["Email", "Role", "First", "Last", "Grade"], ["New.Kid@x.org", "Student", "New", "Kid", "7"]];
    const plan = planUsers(t, map(t[0]!), [admin], ids());
    expect(plan.counts).toMatchObject({ add: 1, error: 0 });
    const out = applyUsers([admin], plan);
    expect(out[1]).toMatchObject({ email: "new.kid@x.org", password: "new.kid@x.org", role: "student", grade: 7, active: true });
  });
  it("updates only what is filled in and leaves empty cells alone", () => {
    const t = [["Username", "Phone", "City"], ["KID@x.org", "555-1", ""]];
    const plan = planUsers(t, map(t[0]!), [admin, kid], ids());
    expect(plan.rows[0]).toMatchObject({ action: "update", changes: ["Phone: — → 555-1"] });
    expect(applyUsers([admin, kid], plan)[1]).toMatchObject({ phone: "555-1", grade: 9, password: "kid1" });
  });
  it("reports unchanged rows, bad values, duplicates and role changes", () => {
    const t = [["Email", "Role", "First", "Last", "Active"], ["kid@x.org", "Student", "Kid", "One", ""], ["bad", "Student", "A", "B", ""], ["kid@x.org", "Student", "K", "O", ""], ["ms.t@x.org", "Student", "", "", ""], ["z@x.org", "Wizard", "Z", "Z", "maybe"]];
    const plan = planUsers(t, map(t[0]!), [admin, teacher, kid], ids());
    expect(plan.rows.map((r) => r.action)).toEqual(["unchanged", "error", "error", "error", "error"]);
    expect(plan.rows[2]!.errors[0]).toMatch(/line 2/);
    expect(plan.rows[3]!.errors[0]).toMatch(/Role can't be changed/);
  });
  it("never leaves the school without an active administrator", () => {
    const t = [["Email", "Active"], ["boss@x.org", "No"]];
    expect(planUsers(t, map(t[0]!), [admin, kid], ids()).rows[0]!.errors[0]).toMatch(/no active administrator/);
  });
  it("requires a role for new users", () => {
    const t = [["Email", "First", "Last"], ["a@x.org", "A", "B"]];
    expect(planUsers(t, map(t[0]!), [admin], ids()).rows[0]!.errors).toContain("Role is required for new users.");
  });
  it("exports without passwords", () => {
    expect(usersRows([kid])[0]).not.toContain("Password");
    expect(usersRows([kid])[1]![0]).toBe("kid@x.org");
  });
});

describe("courses import", () => {
  it("adds, updates and validates", () => {
    const t = [["Course Number", "Course Name", "Type", "Credits"], ["ART1", "Drawing", "arts", "0.5"], ["MATH1", "", "", "2"], ["bad id!", "X", "", ""], ["ART2", "", "", ""], ["ART3", "Z", "Weird", ""]];
    const plan = planCourses(t, autoMap("courses", t[0]!), [course]);
    expect(plan.rows.map((r) => r.action)).toEqual(["add", "update", "error", "error", "error"]);
    const out = applyCourses([course], plan);
    expect(out.map((c) => [c.id, c.type, c.credits])).toEqual([["MATH1", "ACADEMIC", 2], ["ART1", "ACADEMIC", 0.5]]);
  });
});

describe("classes import", () => {
  const sec = (over: Partial<Section> = {}): Section => ({ id: "MATH1-1", code: "MATH1-1", name: "Algebra", section: "1", teacherId: "", block: "", room: "", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo: "MATH1", teacherIds: [], terms: ["2026-S1", "2026-S2"], published: false, studentIds: [], website: { bg: "none", color: "", photo: "", sections: [], pages: [] }, ...over });
  const ctx = (sections: Section[] = []) => ({ sections, courses: [course], users: [admin, teacher, kid], today: new Date(2026, 9, 1) });
  it("understands term words", () => {
    expect(parseTerms("S1; S2", 2026)).toEqual({ terms: ["2026-S1", "2026-S2"] });
    expect(parseTerms("Full Year", 2026)).toEqual({ terms: ["2026-S1", "2026-S2"] });
    expect(parseTerms("2026-S2", 2026)).toEqual({ terms: ["2026-S2"] });
    expect(parseTerms("Fall", 2026)).toMatchObject({ error: expect.any(String) });
  });
  it("creates classes from usernames and publishes only when complete", () => {
    const t = [["Course Number", "Section", "Faculty", "Students", "Block", "Room", "Published"], ["MATH1", "2", "ms.t@x.org", "kid@x.org", "A", "101", "Yes"], ["MATH1", "3", "ms.t@x.org", "", "", "", "Yes"]];
    const plan = planClasses(t, autoMap("classes", t[0]!), ctx());
    expect(plan.rows.map((r) => r.action)).toEqual(["add", "add"]);
    expect(plan.rows[1]!.warnings[0]).toMatch(/Saved unpublished/);
    const out = applyClasses([], { "course:MATH1": { cls_ap: true } }, plan, { bg: "none", color: "", photo: "", sections: [], pages: [] });
    expect(out.sections[0]).toMatchObject({ id: "MATH1-1", section: "2", teacherIds: ["p-t"], studentIds: ["p-k"], published: true, name: "Algebra" });
    expect(out.sections[1]).toMatchObject({ id: "MATH1-2", published: false });
    expect(out.courseFlags["MATH1-1"]).toEqual({ cls_ap: true });
  });
  it("updates by class id, and rejects unknown courses and people", () => {
    const t = [["Class ID", "Room", "Faculty"], ["MATH1-1", "204", ""], ["MATH1-9", "1", "ghost@x.org"], ["NOPE-1", "2", ""]];
    const plan = planClasses(t, autoMap("classes", t[0]!), ctx([sec()]));
    expect(plan.rows[0]).toMatchObject({ action: "update", changes: ["Room: — → 204"] });
    expect(plan.rows[1]!.errors[0]).toMatch(/ghost@x.org/);
    expect(plan.rows[2]!.errors[0]).toMatch(/doesn't exist/);
  });
  it("round trips through export", () => {
    const rows = classesRows([sec({ teacherIds: ["p-t"], studentIds: ["p-k"], block: "A", room: "1" })], [admin, teacher, kid]);
    const plan = planClasses(rows, autoMap("classes", rows[0]!), ctx([sec({ teacherIds: ["p-t"], studentIds: ["p-k"], block: "A", room: "1" })]));
    expect(plan.rows[0]!.action).toBe("unchanged");
  });
});
