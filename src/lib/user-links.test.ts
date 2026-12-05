import { describe, expect, it } from "vitest";
import type { State } from "./school-store";
import { removeUser, unlinkUser, userLinks } from "./user-links";

const sec = (id: string, over: Record<string, unknown> = {}) => ({ id, code: id, name: `Class ${id}`, teacherId: "t1", teacherIds: ["t1"], aideIds: ["a1"], studentIds: ["s1", "s2"], regs: { s1: { late: true }, s2: {} }, ...over });
const user = (id: string, personId: string, role = "student", over: Record<string, unknown> = {}) => ({ id, personId, role, email: `${id}@x.org`, first: id, last: "L", password: "pw1234", active: true, ...over });
const state = (over: Record<string, unknown> = {}) => ({
  users: [user("u-admin", "", "admin"), user("u-admin2", "", "admin"), user("u-s1", "s1"), user("u-s3", "s3"), user("u-t1", "t1", "teacher"), user("u-a1", "a1", "teacher")],
  sections: [sec("C1"), sec("C2", { teacherIds: ["t9"], teacherId: "t9", aideIds: [], studentIds: ["s2"] })], sessionId: "u-admin", impersonatorId: null,
  photos: { s3: "p", s1: "q" }, fullPhotos: { s3: "P" }, scores: { "A1|s3": 5, "A1|s1": 7 }, pub: {}, aStatus: { "A1|s3": "Complete" }, attendance: { "C1|2026-09-01|s3": "P" }, attNotes: {}, comments: { "d|A1|s3": "Received", "A1|s1": "x" }, termGrades: { "C1|S1|s3": "A" }, submissions: { "A1|s3": ["f"] }, ...over,
}) as unknown as State;

describe("who is linked to classes", () => {
  it("lists every way a person is in a class", () => {
    expect(userLinks(state().sections, "t1").map((l) => [l.code, l.as])).toEqual([["C1", "Teacher"]]);
    expect(userLinks(state().sections, "a1").map((l) => l.as)).toEqual(["Teacher's aide"]);
    expect(userLinks(state().sections, "s2").map((l) => l.code)).toEqual(["C1", "C2"]);
    expect(userLinks(state().sections, "s3")).toEqual([]);
    expect(userLinks(state().sections, "")).toEqual([]);
  });
  it("takes a person out of their classes (teacher, aide, student, registration) and nothing else", () => {
    const out = unlinkUser(state().sections as never as ReturnType<typeof sec>[], "t1");
    expect(out[0]).toMatchObject({ teacherIds: [], teacherId: "" });
    expect(out[1]).toBe(state().sections[1] && out[1]);
    const gone = unlinkUser(state().sections as never as ReturnType<typeof sec>[], "s1");
    expect(gone[0]!.studentIds).toEqual(["s2"]);
    expect(gone[0]!.regs).toEqual({ s2: {} });
    expect(userLinks(unlinkUser(state().sections as never as ReturnType<typeof sec>[], "s2"), "s2")).toEqual([]);
  });
});

describe("deleting a person", () => {
  it("won't delete someone who is still in a class, and says which classes", () => {
    const r = removeUser(state(), "u-s1");
    expect(r.ok).toBe(false);
    if (!r.ok) { expect(r.reason).toMatch(/still in classes/); expect(r.links?.map((l) => l.code)).toEqual(["C1"]); }
  });
  it("deletes a person who is in no class, along with their photo and records", () => {
    const r = removeUser(state(), "u-s3");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.users.map((u) => u.id)).not.toContain("u-s3");
    expect(r.state.photos).toEqual({ s1: "q" });
    expect(r.state.fullPhotos).toEqual({});
    expect(r.state.scores).toEqual({ "A1|s1": 7 });
    expect(Object.keys(r.state.attendance)).toEqual([]);
    expect(r.state.comments).toEqual({ "A1|s1": "x" });
    expect(r.state.termGrades).toEqual({});
    expect(r.state.submissions).toEqual({});
    expect(r.state.users).toHaveLength(5);
  });
  it("can delete once they have been removed from their classes", () => {
    const s = state(); s.sections = unlinkUser(s.sections as never as ReturnType<typeof sec>[], "s1") as never;
    expect(removeUser(s, "u-s1").ok).toBe(true);
  });
  it("protects the signed-in account, the account being impersonated from, and the last administrator", () => {
    expect(removeUser(state(), "u-admin")).toMatchObject({ ok: false, reason: expect.stringMatching(/signed in/) });
    expect(removeUser(state({ impersonatorId: "u-admin2", sessionId: "u-t1" }), "u-admin2")).toMatchObject({ ok: false });
    const solo = state({ users: [user("u-admin", "", "admin"), user("u-x", "x")], sessionId: "u-x" });
    expect(removeUser(solo, "u-admin")).toMatchObject({ ok: false, reason: expect.stringMatching(/administrator/) });
    expect(removeUser(state(), "nobody")).toMatchObject({ ok: false });
  });
});
