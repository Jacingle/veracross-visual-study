import { describe, expect, it } from "vitest";
import { allowedChange, applyChanges, changesBetween, type Actor } from "./cloud-rules";
import { defaultDepartments, removeDepartment } from "./departments";
import type { State } from "./school-store";

const admin: Actor = { userId: "a", schoolUserId: "u-admin", personId: "", role: "admin" };
const teacher: Actor = { userId: "t", schoolUserId: "u-t", personId: "t1", role: "teacher" };
const base = { users: [], sections: [], courses: [] } as unknown as State;

describe("departments are saved with the school's records", () => {
  it("saves each department as its own record", () => {
    const before = { ...base, departments: defaultDepartments() } as State;
    const after = { ...base, departments: removeDepartment(defaultDepartments(), "English") } as State;
    const changes = changesBetween(before, after);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ field: "departments", key: "English", kind: "list", after: null });
    expect(applyChanges(before, changes, admin).departments).toHaveLength(8);
  });
  it("lets administrators change departments, and nobody else", () => {
    const c = { field: "departments", key: "Library", kind: "list" as const, before: null, after: { id: "Library", name: "Library", head: "", type: "ACADEMIC", description: "", active: true } };
    expect(allowedChange(base, admin, c)).toBe(true);
    expect(allowedChange(base, teacher, c)).toBe(false);
  });
});
