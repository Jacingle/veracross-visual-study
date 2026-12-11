import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route as SectionInfoRoute } from "@/routes/admin.section-info";
import { PortalStoreProvider } from "@/lib/portal-store";
import { SchoolStoreProvider } from "@/lib/school-store";
import { yearStartFor } from "@/lib/terms";

vi.setConfig({ testTimeout: 30000 });
const KEY = "cra-school-v2";
const Y = yearStartFor(new Date());
const sec = (id: string, courseNo: string, extra: object = {}) => ({ id, code: id, name: `Class ${id}`, section: id.split("-")[1], teacherId: "t1", teacherIds: ["t1"], block: "A", room: "A1", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo, terms: [`${Y}-S1`, `${Y}-S2`], published: true, studentIds: ["gone"], website: { sections: [] }, ...extra });
const person = (id: string, last: string, role: string, active = true) => ({ id: `u-${id}`, email: `${id}@x.org`, password: "pw1234", role, first: "Pat", last, personId: id, active });
const seed = () => ({
  sampleCleared: true, sessionId: "u-admin",
  users: [{ id: "u-admin", email: "administrator@ulls.org", password: "administrator@ulls.org", role: "admin", first: "School", last: "Administrator", personId: "", active: true }, person("t1", "Boulanger", "teacher"), person("t2", "Boyd", "teacher"), person("t3", "Hibbs", "teacher"), person("gone", "Gone", "student", false)],
  courses: [{ id: "E1", name: "Biology", type: "ACADEMIC", dept: "Science", credits: 1, description: "" }],
  sections: [sec("E1-1", "E1"), sec("E1-2", "E1", { teacherId: "", teacherIds: [], block: "", room: "" })],
  rooms: [{ id: "A1", name: "A1" }, { id: "B2", name: "B2" }],
});
const saved = () => (JSON.parse(localStorage.getItem(KEY) ?? "{}") as { sections: { id: string; teacherIds: string[]; room: string; block: string }[] }).sections;
function mount() {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Outlet /></PortalStoreProvider></SchoolStoreProvider> });
  const child = (SectionInfoRoute as unknown as { update: (o: never) => unknown }).update({ id: "/admin/section-info", path: "/admin/section-info", getParentRoute: () => root } as never);
  return render(<RouterProvider router={createRouter({ routeTree: root.addChildren([child as never]), history: createMemoryHistory({ initialEntries: ["/admin/section-info"] }) })} />);
}
beforeEach(() => { localStorage.clear(); localStorage.setItem(KEY, JSON.stringify(seed())); });
afterEach(cleanup);
const T = { timeout: 10000 };

describe("Set section info", () => {
  it("lists every class with course, code, identifier, teacher, room and block", async () => {
    mount();
    await screen.findByLabelText("Find in this list", {}, T);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[1]!).getAllByRole("cell")[0]!.textContent).toBe("Biology");
    expect(within(rows[0]!).getAllByRole("cell")[4]!.textContent).toContain("Boulanger, Pat");
  });
  it("saves a room change even though the class still has a student who has since been deactivated", async () => {
    mount();
    const room = await screen.findByLabelText("Room for E1-1", {}, T);
    fireEvent.change(room, { target: { value: "B2" } });
    await waitFor(() => expect(saved().find((c) => c.id === "E1-1")!.room).toBe("B2"), T);
    expect(await screen.findByLabelText("Saved", {}, T)).toBeTruthy();
  });
  it("picks a teacher by typing a few letters and pressing Enter", async () => {
    mount();
    await screen.findByLabelText("Find in this list", {}, T);
    fireEvent.click(within(screen.getAllByRole("row")[2]!).getByText("None"));
    const box = await screen.findByLabelText("Teacher");
    fireEvent.change(box, { target: { value: "bo" } });
    expect(await screen.findByText("Show matches (2)")).toBeTruthy();
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(saved().find((c) => c.id === "E1-2")!.teacherIds).toEqual(["t2"]), T);
  });
  it("finds classes with the search box", async () => {
    mount();
    const find = await screen.findByLabelText("Find in this list", {}, T);
    fireEvent.change(find, { target: { value: "hibbs" } });
    expect(await screen.findByText("No Results", {}, T)).toBeTruthy();
  });
});
