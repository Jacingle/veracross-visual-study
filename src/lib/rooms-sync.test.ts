import { describe, expect, it } from "vitest";
import { allowedChange, applyChanges, changesBetween, type Actor } from "./cloud-rules";
import { defaultRooms, removeRoom } from "./rooms";
import type { State } from "./school-store";

const admin: Actor = { userId: "a", schoolUserId: "u-admin", personId: "", role: "admin" };
const teacher: Actor = { userId: "t", schoolUserId: "u-t", personId: "t1", role: "teacher" };
const base = { users: [], sections: [], courses: [] } as unknown as State;

describe("rooms are saved with the school's records", () => {
  it("saves each room as its own record, so two people editing rooms don't overwrite each other", () => {
    const before = { ...base, rooms: defaultRooms() } as State;
    const after = { ...base, rooms: removeRoom(defaultRooms(), "M101") } as State;
    const changes = changesBetween(before, after);
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ field: "rooms", key: "M101", kind: "list", after: null });
    const saved = applyChanges(before, changes, admin);
    expect(saved.rooms?.some((r) => r.id === "M101")).toBe(false);
    expect(saved.rooms).toHaveLength(119);
  });
  it("saves the first change to the default list", () => {
    const changes = changesBetween(base, { ...base, rooms: [...defaultRooms(), { id: "Gym", name: "Gym" }] } as State);
    expect(changes.length).toBe(121);
    expect(applyChanges(base, changes, admin).rooms).toHaveLength(121);
  });
  it("lets administrators change rooms, and nobody else", () => {
    const c = { field: "rooms", key: "Gym", kind: "list" as const, before: null, after: { id: "Gym", name: "Gym" } };
    expect(allowedChange(base, admin, c)).toBe(true);
    expect(allowedChange(base, teacher, c)).toBe(false);
  });
});
