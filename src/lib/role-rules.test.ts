import { describe, expect, it } from "vitest";
import { allowedChange, scopeSchool, type Actor, type Change } from "./cloud-rules";
import { canImpersonate, hasRole, portalsFor, rolesOf, validateUser, type Role, type User } from "./auth-rules";
import type { State } from "./school-store";

const person = (over: Partial<User>): User => ({ id: "u1", email: "a@b.org", password: "pw1234", role: "student", first: "A", last: "B", personId: "p1", active: true, ...over });

describe("an account can hold more than one portal", () => {
  const facultyParent = person({ role: "teacher", roles: ["teacher", "parent"] });

  it("counts every portal the account holds", () => {
    expect(rolesOf(facultyParent)).toEqual(["teacher", "parent"]);
    expect(hasRole(facultyParent, "parent")).toBe(true);
    expect(hasRole(facultyParent, "teacher")).toBe(true);
    expect(hasRole(facultyParent, "admin")).toBe(false);
    expect(hasRole(null, "teacher")).toBe(false);
  });

  it("never lists a portal twice and keeps the default one first", () => {
    expect(rolesOf(person({ role: "teacher", roles: ["parent", "teacher"] }))).toEqual(["teacher", "parent"]);
    expect(rolesOf(person({}))).toEqual(["student"]);
  });

  it("offers the held portals in the switcher, and every one to an administrator", () => {
    expect(portalsFor(facultyParent)).toEqual(["teacher", "parent"]);
    expect(portalsFor(person({ role: "admin" }))).toEqual<Role[]>(["admin", "teacher", "student", "parent"]);
    expect(portalsFor(null)).toEqual([]);
  });

  it("needs at least one portal", () => {
    expect(validateUser([], { ...facultyParent, role: "" as Role, roles: [] }, "u1")).toBe("Pick at least one portal role.");
    expect(validateUser([], { ...facultyParent, roles: ["parent"] }, "u1")).toBeNull();
  });
});

describe("opening another portal", () => {
  const admin = person({ id: "u-ad", role: "admin", personId: "p-ad" });
  const facultyAdmin = person({ id: "u-fa", role: "teacher", roles: ["teacher", "admin"], personId: "p-fa" });
  const child = person({ id: "u-k", role: "student", personId: "p-k", parents: ["p-par"] });
  const parent = person({ id: "u-par", role: "parent", roles: ["parent", "teacher"], personId: "p-par" });
  const stranger = person({ id: "u-o", role: "student", personId: "p-o" });

  it("lets an administrator open any portal but never another administrator's", () => {
    expect(canImpersonate(admin, child)).toBe(true);
    expect(canImpersonate(admin, facultyAdmin)).toBe(false);
    expect(canImpersonate(facultyAdmin, child)).toBe(true);
    expect(canImpersonate(person({ role: "teacher" }), admin)).toBe(false);
  });

  it("lets a parent open only their own child's student portal", () => {
    expect(canImpersonate(parent, child)).toBe(true);
    expect(canImpersonate(parent, stranger)).toBe(false);
    expect(canImpersonate(parent, admin)).toBe(false);
  });
});

describe("a portal role cannot be granted from the browser", () => {
  const base = { sections: [], custom: [], courses: [], photos: {}, fullPhotos: {}, attDone: [], sent: [], purchases: [], workspaces: [],
    scores: {}, pub: {}, aStatus: {}, attendance: {}, attNotes: {}, comments: {}, termGrades: {}, submissions: {}, weights: {}, courseFlags: {} } as unknown as State;
  const state = { ...base, users: [person({ id: "u-t", role: "teacher", personId: "p-t" })] } as unknown as State;
  const actor = (role: Role): Actor => ({ userId: "u-t", schoolUserId: "u-t", personId: "p-t", role });
  const grantSelf: Change = { field: "users", key: "u-t", kind: "list", before: null, after: { id: "u-t", role: "teacher", roles: ["teacher", "admin"] } };

  it("refuses a teacher, student or parent editing anyone's account", () => {
    expect(allowedChange(state, actor("teacher"), grantSelf)).toBe(false);
    expect(allowedChange(state, actor("student"), grantSelf)).toBe(false);
    expect(allowedChange(state, actor("parent"), grantSelf)).toBe(false);
  });

  it("lets an administrator change accounts", () => {
    expect(allowedChange(state, actor("admin"), grantSelf)).toBe(true);
  });

  it("keeps every portal a person holds in the copy their own portal sees", () => {
    const full = { ...state, users: [person({ id: "u-t", role: "teacher", roles: ["teacher", "parent"], personId: "p-t" })] } as unknown as State;
    const seen = scopeSchool(full, actor("teacher")).users.find((u) => u.id === "u-t");
    expect(rolesOf(seen ?? person({}))).toEqual(["teacher", "parent"]);
  });
});
