import { describe, expect, it } from "vitest";
import type { User } from "./auth-rules";
import { applyClasses, applyCourses, applyHouseholds, applyUsers, autoMap, classesRows, findHousehold, householdsRows, planHouseholds, mappingProblem, parseCsv, parseTerms, planClasses, planCourses, planUsers, usersRows } from "./import-export";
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

describe("households import", () => {
  const kid2: User = { ...kid, id: "u-k2", email: "kid2@x.org", personId: "p-k2", first: "Kay", last: "Two" };
  const mom: User = { id: "u-m", email: "mom@x.org", username: "mom.a", password: "pw12", role: "parent", first: "Mo", last: "Abbott", personId: "p-m", active: true };
  const dad: User = { ...mom, id: "u-d", email: "dad@x.org", username: "dad.a", first: "Da", personId: "p-d" };
  const people = [admin, teacher, kid, kid2, mom, dad];
  const map = (t: string[][]) => autoMap("households", t[0]!);
  const ids = () => { let i = 0; return () => `n${++i}`; };

  it("creates a household and links its students and parents by username", () => {
    const t = [["Household Name", "Address 1", "City", "State", "Postal Code", "Home Phone", "Students", "Parents"], ["Abbott Household", "880 Crescent Lane", "Grosse Pointe Woods", "MI", "48236-2702", "313-970-6325", "kid@x.org", "mom.a; dad.a"]];
    const plan = planHouseholds(t, map(t), { households: [], users: people, newId: ids() });
    expect(plan.rows[0]).toMatchObject({ action: "add", label: "Abbott Household" });
    const out = applyHouseholds({ households: [], users: people }, plan);
    expect(out.households[0]).toMatchObject({ id: "n1", name: "Abbott", phone: "313-970-6325" });
    const by = (id: string) => out.users.find((u) => u.personId === id)!;
    expect([by("p-k").household, by("p-m").household, by("p-d").household]).toEqual(["n1", "n1", "n1"]);
    expect(by("p-k").parents).toEqual(["p-m", "p-d"]);
  });
  it("only the columns given change an existing household; members are replaced only when listed", () => {
    const home = { id: "h1", name: "Abbott", address: "1 Main", city: "X", state: "MI", postal: "1", phone: "111" };
    const users = people.map((u) => (["p-k", "p-m"].includes(u.personId) ? { ...u, household: "h1" } : u));
    const t = [["Household Name", "Home Phone"], ["Abbott", "222"]];
    const plan = planHouseholds(t, map(t), { households: [home], users, newId: ids() });
    expect(plan.rows[0]).toMatchObject({ action: "update", changes: ["Home Phone: 111 → 222"] });
    const out = applyHouseholds({ households: [home], users }, plan);
    expect(out.households[0]!.phone).toBe("222");
    expect(out.users.filter((u) => u.household === "h1").map((u) => u.personId).sort()).toEqual(["p-k", "p-m"]);
    const t2 = [["Household ID", "Students"], ["h1", "kid2@x.org"]];
    const out2 = applyHouseholds({ households: [home], users }, planHouseholds(t2, map(t2), { households: [home], users }));
    expect(out2.users.filter((u) => u.household === "h1" && u.role === "student").map((u) => u.personId)).toEqual(["p-k2"]);
    expect(out2.users.find((u) => u.personId === "p-m")!.household).toBe("h1");
  });
  it("explains what is wrong and warns when someone moves", () => {
    const other = { id: "h9", name: "Other", address: "", city: "", state: "", postal: "", phone: "" };
    const users = people.map((u) => (u.personId === "p-k" ? { ...u, household: "h9" } : u));
    const t = [["Household Name", "Students", "Parents"], ["New", "kid@x.org", "ghost"], ["Bad", "mom.a", ""], ["", "", ""]];
    const plan = planHouseholds(t, map(t), { households: [other], users, newId: ids() });
    expect(plan.rows[0]!.errors[0]).toMatch(/No active account "ghost"/);
    expect(plan.rows[1]!.errors[0]).toMatch(/parent, not a student/);
    expect(plan.rows[2]!.errors[0]).toMatch(/name is required/);
    const ok = planHouseholds([t[0]!, ["New", "kid@x.org", "mom.a"]], map(t), { households: [other], users, newId: ids() });
    expect(ok.rows[0]!.warnings).toEqual(["Moves Kid One from Other Household."]);
  });
  it("round-trips through export, and users can name a household", () => {
    const home = { id: "h1", name: "Abbott", address: "1 Main", city: "X", state: "MI", postal: "1", phone: "111" };
    const users = people.map((u) => (u.personId === "p-k" ? { ...u, household: "h1" } : u));
    const rows = householdsRows([home], users);
    expect(planHouseholds(rows, map(rows), { households: [home], users }).rows[0]!.action).toBe("unchanged");
    const t = [["Username", "Household"], ["kid2@x.org", "Abbott Household"], ["mom.a", "Nope"]];
    const plan = planUsers(t, autoMap("users", t[0]!), users, ids(), [home]);
    expect(plan.rows[0]).toMatchObject({ action: "update", changes: ["Household: — → Abbott Household"] });
    expect(plan.rows[1]!.errors[0]).toMatch(/no household "Nope"/);
    expect(findHousehold([home], "abbott")).toMatchObject({ id: "h1" });
  });
});
