import { describe, expect, it } from "vitest";
import type { User } from "./auth-rules";
import { scopeSchool, type Actor } from "./cloud-rules";
import { linkedParents } from "./recipients";
import type { State } from "./school-store";

const person = (o: Partial<User> & Pick<User, "id" | "role" | "first" | "last" | "personId">): User => ({ email: `${o.id}@example.org`, password: "x", active: true, ...o });
const mom = person({ id: "u-mom", role: "parent", first: "Wei", last: "Ing", personId: "p-mom", mobile: "555-0100" });
const dad = person({ id: "u-dad", role: "parent", first: "Tom", last: "Ing", personId: "p-dad", household: "h1", mobile: "555-0101" });
const stranger = person({ id: "u-str", role: "parent", first: "Ann", last: "Else", personId: "p-str", mobile: "555-0199" });
const jack = person({ id: "u-jack", role: "student", first: "Jack", last: "Ing", personId: "s-jack", parents: ["p-mom"], household: "h1", address: "5 Elm St", phone: "555-0000" });
const omar = person({ id: "u-omar", role: "student", first: "Omar", last: "Else", personId: "s-omar", address: "9 Oak Ave" });
const teacher = person({ id: "u-t", role: "teacher", first: "Ada", last: "Teacher", personId: "p-t" });
const users = [mom, dad, stranger, jack, omar, teacher];

describe("who a message to parents reaches", () => {
  it("includes parents listed on the student's record and parents in the same household", () => {
    expect(linkedParents(users, ["s-jack"]).sort()).toEqual(["p-dad", "p-mom"]);
  });
  it("leaves out parents of students who are not in the class", () => {
    expect(linkedParents(users, ["s-omar"])).toEqual([]);
  });
  it("leaves out inactive parents and removes repeats", () => {
    expect(linkedParents([{ ...mom, active: false }, jack, { ...dad, parents: undefined }], ["s-jack"])).toEqual(["p-dad"]);
    expect(linkedParents(users, ["s-jack", "s-jack"]).length).toBe(2);
  });
});

const state = {
  users, sessionId: null, custom: [], scores: {}, aStatus: {}, pub: {}, attendance: {}, attNotes: {}, attDone: [], comments: {}, termGrades: {}, submissions: {}, weights: {}, sent: [], purchases: [], courseFlags: {}, courses: [], photos: {}, fullPhotos: {}, workspaces: [],
  households: [{ id: "h1", name: "Ing", address: "5 Elm St", phone: "555-0000" }, { id: "h2", name: "Else", address: "9 Oak Ave", phone: "" }],
  sections: [{ id: "A-1", courseNo: "A", teacherIds: ["p-t"], studentIds: ["s-jack"], published: true, website: {} }, { id: "B-1", courseNo: "B", teacherIds: ["p-x"], studentIds: ["s-omar"], published: true, website: {} }],
} as unknown as State;
const asTeacher: Actor = { userId: "u-t", schoolUserId: "u-t", personId: "p-t", role: "teacher" };
const asStudent: Actor = { userId: "u-jack", schoolUserId: "u-jack", personId: "s-jack", role: "student" };

describe("what the class directory can show", () => {
  const t = scopeSchool(state, asTeacher);
  const find = (s: State, id: string) => s.users.find((u) => u.id === id);
  it("a teacher gets the contact details and parents of students in their classes", () => {
    expect(find(t, "u-jack")?.address).toBe("5 Elm St");
    expect(find(t, "u-jack")?.parents).toEqual(["p-mom"]);
    expect(find(t, "u-mom")?.mobile).toBe("555-0100");
    expect(find(t, "u-dad")?.mobile).toBe("555-0101");
    expect(t.households.map((h) => h.id)).toEqual(["h1"]);
  });
  it("a teacher gets nothing about students or parents outside their classes", () => {
    expect(find(t, "u-omar")).toBeUndefined();
    expect(find(t, "u-str")).toBeUndefined();
  });
  it("a student sees no one's address, phone or parents", () => {
    const s = scopeSchool(state, asStudent);
    expect(find(s, "u-jack")?.address).toBeUndefined();
    expect(find(s, "u-mom")).toBeUndefined();
  });
});
