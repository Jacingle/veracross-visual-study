import { describe, expect, it } from "vitest";
import { canImpersonate, childrenOf, initialsOf, parentChoices, similarLast, type User } from "./auth-rules";
import { allowedChange, scopeSchool, type Actor } from "./cloud-rules";
import type { State } from "./school-store";

const person = (o: Partial<User> & Pick<User, "id" | "role" | "first" | "last" | "personId">): User => ({ email: `${o.id}@example.org`, password: "x", active: true, ...o });
const parent = person({ id: "u-par", role: "parent", first: "Wei", last: "Ing", personId: "p-par" });
const jack = person({ id: "u-jack", role: "student", first: "Jack", last: "Ing", personId: "s-jack", birthday: "2010-03-01", grade: 9, parents: ["p-par"] });
const peter = person({ id: "u-peter", role: "student", first: "Peter", middle: "A", last: "Ing", personId: "s-peter", birthday: "2013-05-05", grade: 6, parents: ["p-par"] });
const clara = person({ id: "u-clara", role: "student", first: "Clara", last: "Ing", personId: "s-clara", grade: 3, parents: ["p-par"] });
const other = person({ id: "u-other", role: "student", first: "Omar", last: "Else", personId: "s-other", grade: 9 });
const users = [other, clara, peter, jack, parent, person({ id: "u-ingram", role: "parent", first: "Ann", last: "Ingram", personId: "p-ingram" }), person({ id: "u-zhao", role: "parent", first: "Li", last: "Zhao", personId: "p-zhao" })];

describe("parents and children", () => {
  it("lists children oldest to youngest", () => {
    expect(childrenOf(users, parent).map((k) => k.first)).toEqual(["Jack", "Peter", "Clara"]);
  });
  it("a student without a birthday follows by grade", () => {
    expect(childrenOf([clara, jack], parent).map((k) => k.first)).toEqual(["Jack", "Clara"]);
  });
  it("makes labels like PAI from the initials", () => {
    expect(initialsOf(jack)).toBe("JI");
    expect(initialsOf(peter)).toBe("PAI");
  });
  it("a parent can open only their own children's portals", () => {
    expect(canImpersonate(parent, jack)).toBe(true);
    expect(canImpersonate(parent, other)).toBe(false);
    expect(canImpersonate(parent, parent)).toBe(false);
  });
  it("suggests parents with a similar last name first", () => {
    expect(similarLast("Ing", "Ing")).toBe(true);
    expect(similarLast("Smith-Jones", "Jones")).toBe(true);
    expect(similarLast("Ingram", "Ing")).toBe(true);
    expect(similarLast("Zhao", "Ing")).toBe(false);
    const c = parentChoices(users, "Ing");
    expect(c.suggested.map((u) => u.last)).toEqual(["Ing", "Ingram"]);
    expect(c.others.map((u) => u.last)).toEqual(["Zhao"]);
    expect(parentChoices(users, "Ing", ["p-par"]).suggested.map((u) => u.last)).toEqual(["Ingram"]);
  });
});

const section = (id: string, studentIds: string[], published = true) => ({ id, courseNo: id.split("-")[0], teacherIds: [], studentIds, published, website: {} });
const state = {
  users, sessionId: null, custom: [], scores: {}, aStatus: {}, pub: {}, attendance: {}, attNotes: {}, attDone: [], comments: {}, termGrades: {}, submissions: {}, weights: {}, sent: [], purchases: [], courseFlags: {}, courses: [], photos: {}, fullPhotos: {}, workspaces: [],
  sections: [section("A-1", ["s-jack", "s-other"]), section("B-1", ["s-peter"]), section("C-1", ["s-clara"], false), section("D-1", ["s-other"])],
} as unknown as State;
const actor: Actor = { userId: "u-par", schoolUserId: "u-par", personId: "p-par", role: "parent" };

describe("what a parent can see and change", () => {
  const scoped = scopeSchool(state, actor);
  it("sees the published classes of their children and no one else's", () => {
    expect(scoped.sections.map((c) => c.id)).toEqual(["A-1", "B-1"]);
  });
  it("gets their children's birthdays and parent links, but not other students'", () => {
    const find = (id: string) => scoped.users.find((u) => u.id === id);
    expect(find("u-jack")?.birthday).toBe("2010-03-01");
    expect(find("u-jack")?.parents).toEqual(["p-par"]);
    expect(find("u-other")?.birthday).toBeUndefined();
    expect(find("u-other")?.parents).toBeUndefined();
  });
  it("never sees passwords", () => { expect(scoped.users.every((u) => u.password === "")).toBe(true); });
  it("can change only their own photo", () => {
    expect(allowedChange(state, actor, { field: "photos", key: "p-par", kind: "map", before: null, after: "x" })).toBe(true);
    expect(allowedChange(state, actor, { field: "photos", key: "s-jack", kind: "map", before: null, after: "x" })).toBe(false);
    expect(allowedChange(state, actor, { field: "scores", key: "A|s-jack", kind: "map", before: null, after: "9" })).toBe(false);
  });
});
