import { describe, expect, it } from "vitest";
import { addRoom, clearRoom, compareRooms, DEFAULT_ROOM_NAMES, defaultRooms, removeRoom, renameRoom, roomUsage, sortRooms, validateRoom } from "./rooms";

describe("default rooms", () => {
  const names = defaultRooms().map((r) => r.name);
  it("has every room asked for, once each", () => {
    expect(names).toHaveLength(new Set(DEFAULT_ROOM_NAMES).size);
    for (const n of ["U116", "U150", "U217", "M101", "M104", "M108", "M201", "M203", "MS Commons", "USLibrary", "USRefRoom", "U105", "U107", "U109"]) expect(names).toContain(n);
    for (const n of ["U110", "U115", "U218", "M109", "M202", "M200"]) expect(names).not.toContain(n);
    expect(names).toHaveLength(8 + 2 + 3 + 102 + 5);
  });
  it("is in alphabetical order, numbers in numeric order and numbers before letters", () => {
    expect(names.slice(0, 12)).toEqual(["M101", "M102", "M103", "M104", "M105", "M106", "M107", "M108", "M201", "M203", "MS Commons", "U105"]);
    expect(names.slice(-3)).toEqual(["U217", "USLibrary", "USRefRoom"]);
    expect(names.indexOf("U109")).toBe(names.indexOf("U105") + 4);
    expect(names.indexOf("U116")).toBe(names.indexOf("U109") + 1);
    expect([...names].sort(compareRooms)).toEqual(names);
    expect(sortRooms([{ id: "a", name: "R10" }, { id: "b", name: "R9" }]).map((r) => r.name)).toEqual(["R9", "R10"]);
  });
});

describe("managing rooms", () => {
  const list = sortRooms([{ id: "U116", name: "U116" }, { id: "MS Commons", name: "MS Commons" }]);
  it("validates names: required, short, and not already a room (any case)", () => {
    expect(validateRoom(list, "  ")).toMatch(/Enter/);
    expect(validateRoom(list, "x".repeat(21))).toMatch(/at most 20/);
    expect(validateRoom(list, "u116")).toMatch(/already a room/);
    expect(validateRoom(list, "Gym")).toBeNull();
    expect(validateRoom(list, "u116", "U116")).toBeNull();
  });
  it("adds a room tidily and keeps the list sorted", () => {
    const next = addRoom(list, "  art   studio ");
    expect(next.map((r) => r.name)).toEqual(["art studio", "MS Commons", "U116"]);
    expect(addRoom(next, "ART STUDIO")).toBe(next);
  });
  it("renames a room on every class that meets there, keeping its id", () => {
    const sections = [{ id: "a", room: "U116" }, { id: "b", room: "MS Commons" }];
    const r = renameRoom(list, sections, "U116", "U116A")!;
    expect(r.rooms.find((x) => x.id === "U116")?.name).toBe("U116A");
    expect(r.sections.map((c) => c.room)).toEqual(["U116A", "MS Commons"]);
    expect(renameRoom(list, sections, "U116", "MS Commons")).toBeNull();
  });
  it("counts classes in a room, clears it, and removes it", () => {
    const sections = [{ id: "a", room: "U116" }, { id: "b", room: "U116" }, { id: "c", room: "" }];
    expect(roomUsage(sections, "U116").map((c) => c.id)).toEqual(["a", "b"]);
    expect(clearRoom(sections, "U116").map((c) => c.room)).toEqual(["", "", ""]);
    expect(removeRoom(list, "U116").map((r) => r.id)).toEqual(["MS Commons"]);
  });
});
