import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 30000 });
import { RoomSelect } from "@/components/admin/RoomSelect";
import { Route as RoomsRoute } from "@/routes/admin.rooms";
import { Route as UsersRoute } from "@/routes/admin.users";
import { PortalStoreProvider } from "@/lib/portal-store";
import { SchoolStoreProvider } from "@/lib/school-store";

const KEY = "cra-school-v2";
const person = (id: string, first: string, last: string, role: string) => ({ id: `u-${id}`, email: `${first}.${last}@x.org`.toLowerCase(), password: "pw1234", role, first, last, personId: id, active: true, grade: 9 });
const sec = (id: string, over: Record<string, unknown> = {}) => ({ id, code: id, name: `Class ${id}`, section: "1", teacherId: "t1", block: "", room: "", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo: "ENG", teacherIds: ["t1"], aideIds: [], terms: ["2026-S1"], published: true, studentIds: ["s1"], website: { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] }, ...over });
const seed = (over: Record<string, unknown> = {}) => ({
  sampleCleared: true, sessionId: "u-admin",
  users: [{ id: "u-admin", email: "administrator@ulls.org", password: "administrator@ulls.org", role: "admin", first: "School", last: "Administrator", personId: "", active: true }, person("t1", "Tess", "Teacher", "teacher"), person("s1", "Sam", "Student", "student"), person("s9", "Nina", "Nobody", "student")],
  courses: [{ id: "ENG", name: "English 9", type: "ACADEMIC", dept: "", credits: 1, description: "" }],
  sections: [sec("ENG-1", { room: "M101" }), sec("ENG-2", { room: "U200", teacherIds: ["t1"], studentIds: [] })],
  photos: { t1: "photo-t1", s9: "photo-s9" }, ...over,
});
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? "{}") as { rooms?: { id: string; name: string }[]; users: { id: string }[]; sections: { id: string; room: string; teacherIds: string[]; studentIds: string[] }[]; photos: Record<string, string> };
type R = { update: (o: never) => unknown };
function mount(route: unknown, path: string, at = path) {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Outlet /></PortalStoreProvider></SchoolStoreProvider> });
  const child = (route as R).update({ id: path, path, getParentRoute: () => root } as never);
  return render(<RouterProvider router={createRouter({ routeTree: root.addChildren([child as never]), history: createMemoryHistory({ initialEntries: [at] }) })} />);
}
beforeEach(() => { localStorage.clear(); localStorage.setItem(KEY, JSON.stringify(seed())); });
afterEach(cleanup);

describe("Rooms page", () => {
  it("starts with the default rooms in alphabetical order", async () => {
    mount(RoomsRoute, "/admin/rooms");
    await screen.findByLabelText("Find a room", {}, { timeout: 10000 });
    const rows = screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0]!.textContent);
    expect(rows.slice(0, 11)).toEqual(["M101", "M102", "M103", "M104", "M105", "M106", "M107", "M108", "M201", "M203", "MS Commons"]);
    expect(rows.slice(-3)).toEqual(["U217", "USLibrary", "USRefRoom"]);
    expect(rows).toHaveLength(120);
    expect(rows).toContain("U116");
    expect(rows).toContain("U105");
    expect(screen.getByText("Rooms (120)")).toBeInTheDocument();
  });
  it("finds, adds and renames rooms, and a rename follows the classes in that room", async () => {
    mount(RoomsRoute, "/admin/rooms");
    fireEvent.change(await screen.findByLabelText("Find a room"), { target: { value: "commons" } });
    expect(screen.getAllByRole("row")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("Find a room"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("New room name"), { target: { value: "Art Studio" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Room" }));
    await waitFor(() => expect(saved().rooms?.some((r) => r.name === "Art Studio")).toBe(true));
    expect(saved().rooms?.[0]?.name).toBe("Art Studio"); // alphabetical: A before M
    fireEvent.change(screen.getByLabelText("New room name"), { target: { value: "m101" } }); // already a room
    fireEvent.click(screen.getByRole("button", { name: "Add Room" }));
    expect(saved().rooms?.filter((r) => r.name.toLowerCase() === "m101")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Rename M101" }));
    fireEvent.change(screen.getByLabelText("Rename M101"), { target: { value: "M101A" } });
    fireEvent.click(screen.getByRole("button", { name: "Save M101" }));
    await waitFor(() => expect(saved().sections.find((c) => c.id === "ENG-1")?.room).toBe("M101A"));
    expect(saved().rooms?.find((r) => r.id === "M101")?.name).toBe("M101A");
  });
  it("deletes an unused room, but a room that classes use must be taken off them first", async () => {
    mount(RoomsRoute, "/admin/rooms");
    fireEvent.click(await screen.findByRole("button", { name: "Delete M102" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete Room" }));
    await waitFor(() => expect(saved().rooms?.some((r) => r.id === "M102")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Delete M101" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Can't delete M101 yet/)).toBeInTheDocument();
    expect(within(dialog).getByText("ENG-1")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Delete Room" })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Take off 1 class" }));
    fireEvent.click(await within(screen.getByRole("dialog")).findByRole("button", { name: "Delete Room" }));
    await waitFor(() => expect(saved().rooms?.some((r) => r.id === "M101")).toBe(false));
    expect(saved().sections.find((c) => c.id === "ENG-1")?.room).toBe("");
  });
});

describe("choosing a room for a class", () => {
  it("offers the rooms in order, and keeps a room that is not on the list", async () => {
    let chosen = "";
    const Probe = () => <RoomSelect value="Gym" onChange={(r) => { chosen = r; }} />;
    const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Probe /></PortalStoreProvider></SchoolStoreProvider> });
    render(<RouterProvider router={createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) })} />);
    const select = (await screen.findByLabelText("Room")) as HTMLSelectElement;
    const opts = [...select.options].map((o) => o.textContent);
    expect(opts[0]).toBe("<None Specified>");
    expect(opts[1]).toBe("Gym (not in the room list)");
    expect(opts.slice(2, 5)).toEqual(["M101", "M102", "M103"]);
    expect(opts).toContain("USRefRoom");
    fireEvent.change(select, { target: { value: "U116" } });
    expect(chosen).toBe("U116");
  });
});

describe("deleting a user", () => {
  const open = async (label: string) => { mount(UsersRoute, "/admin/users"); fireEvent.click(await screen.findByRole("button", { name: `Delete ${label}` })); return screen.findByRole("dialog"); };
  it("deletes someone who is in no class, with their photo", async () => {
    const dialog = await open("nina.nobody@x.org");
    expect(within(dialog).getByText(/isn't in any class/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete User" }));
    await waitFor(() => expect(saved().users.some((u) => u.id === "u-s9")).toBe(false));
    expect(saved().photos["s9"]).toBeUndefined();
    expect(saved().photos["t1"]).toBe("photo-t1");
  });
  it("won't delete someone in a class: it lists the classes and offers to remove them first", async () => {
    const dialog = await open("tess.teacher@x.org");
    expect(within(dialog).getByText(/Can't delete Tess Teacher yet/)).toBeInTheDocument();
    expect(within(dialog).getByText(/You can remove Tess Teacher from these classes first, and then delete/)).toBeInTheDocument();
    expect(within(dialog).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["ENG-1 Class ENG-1Teacher", "ENG-2 Class ENG-2Teacher"]);
    expect(within(dialog).queryByRole("button", { name: "Delete User" })).toBeNull();
    expect(saved().users.some((u) => u.id === "u-t1")).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove from 2 classes" }));
    await waitFor(() => expect(saved().sections.every((c) => !c.teacherIds.includes("t1"))).toBe(true));
    const next = await screen.findByRole("button", { name: "Delete User" });
    expect(saved().users.some((u) => u.id === "u-t1")).toBe(true); // removing from classes does not delete the account
    fireEvent.click(next);
    await waitFor(() => expect(saved().users.some((u) => u.id === "u-t1")).toBe(false));
    expect(saved().photos["t1"]).toBeUndefined();
  });
  it("lists a student's enrolment and removes only that student", async () => {
    const dialog = await open("sam.student@x.org");
    expect(within(dialog).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["ENG-1 Class ENG-1Student"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove from 1 class" }));
    await waitFor(() => expect(saved().sections.find((c) => c.id === "ENG-1")?.studentIds).toEqual([]));
    expect(saved().sections.find((c) => c.id === "ENG-1")?.teacherIds).toEqual(["t1"]);
  });
  it("can't delete the account you are signed in with", async () => {
    mount(UsersRoute, "/admin/users");
    expect(await screen.findByRole("button", { name: "Delete administrator@ulls.org" })).toBeDisabled();
  });
});
