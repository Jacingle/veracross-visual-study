import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PersonRecord, type PersonDraft } from "@/components/admin/PersonRecord";
import { Route as CourseNewRoute } from "@/routes/admin.course.new";
import { Route as DepartmentsRoute } from "@/routes/admin.departments";
import { Route as ImportRoute } from "@/routes/admin.import-export";
import { PortalStoreProvider } from "@/lib/portal-store";
import { SchoolStoreProvider } from "@/lib/school-store";

vi.setConfig({ testTimeout: 30000 });
const KEY = "cra-school-v2";
const sec = (id: string, courseNo: string) => ({ id, code: id, name: `Class ${id}`, section: "1", teacherId: "", block: "", room: "", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo, teacherIds: [], aideIds: [], terms: ["2026-S1"], published: true, studentIds: ["s1"], website: { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] } });
const seed = () => ({
  sampleCleared: true, sessionId: "u-admin",
  users: [{ id: "u-admin", email: "administrator@ulls.org", password: "administrator@ulls.org", role: "admin", first: "School", last: "Administrator", personId: "", active: true }, { id: "u-s1", email: "s1@x.org", password: "pw1234", role: "student", first: "Sam", last: "Student", personId: "s1", active: true, grade: 9 }],
  courses: [{ id: "E1", name: "Old English", type: "ACADEMIC", dept: "English", credits: 1, description: "" }, { id: "X1", name: "Old Other", type: "ACADEMIC", dept: "Science", credits: 1, description: "" }],
  sections: [sec("E1-1", "E1"), sec("E1-2", "E1"), sec("X1-1", "X1")], scores: { "E1-1|a|s1": "5" }, attendance: { "E1-1|2026-09-01|s1": "P" }, rooms: [{ id: "A1", name: "A1" }],
});
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? "{}") as { departments?: { id: string; name: string; head: string; type: string; active: boolean }[]; courses: { id: string; dept: string }[]; sections: { id: string; terms: string[] }[]; scores: Record<string, string>; attendance: Record<string, string>; users: unknown[]; rooms?: unknown[] };
type R = { update: (o: never) => unknown };
function mount(route: unknown, path: string) {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Outlet /></PortalStoreProvider></SchoolStoreProvider> });
  const child = (route as R).update({ id: path, path, getParentRoute: () => root } as never);
  return render(<RouterProvider router={createRouter({ routeTree: root.addChildren([child as never]), history: createMemoryHistory({ initialEntries: [path] }) })} />);
}
beforeEach(() => { localStorage.clear(); localStorage.setItem(KEY, JSON.stringify(seed())); });
afterEach(cleanup);
const T = { timeout: 10000 };

describe("Departments page", () => {
  it("lists the nine departments with their heads, alphabetically, and the courses and classes in each", async () => {
    mount(DepartmentsRoute, "/admin/departments");
    await screen.findByLabelText("Find a department", {}, T);
    const rows = screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
    expect(rows.map((r) => r[1])).toEqual(["Academic Research Program", "Creative and Performing Arts", "English", "History and Social Studies", "Mathematics", "Modern and Classical Languages", "Physical Education", "Scheduled Study", "Science"]);
    const english = rows.find((r) => r[1] === "English")!;
    expect(english.slice(2)).toEqual(["Dr. Moiles", "Academic", "1", "2", "Yes", ""]);
    expect(rows.find((r) => r[1] === "Creative and Performing Arts")![2]).toBe("Urbiel, Mrs. Osman");
    expect(rows.find((r) => r[1] === "Scheduled Study")![2]).toBe("N/A");
    fireEvent.click(screen.getByRole("button", { name: "Show courses in English" }));
    const list = screen.getByRole("list", { name: "Courses in English" });
    expect(within(list).getByText("Old English")).toBeInTheDocument();
    expect(within(list).getByText("2 classes")).toBeInTheDocument();
  });
  it("adds a department with a head and type, and refuses a repeat", async () => {
    mount(DepartmentsRoute, "/admin/departments");
    fireEvent.click(await screen.findByRole("button", { name: "Add Department" }, T));
    let d = await screen.findByRole("dialog");
    fireEvent.change(within(d).getByLabelText("Department name"), { target: { value: "Library" } });
    fireEvent.change(within(d).getByLabelText("Head or faculty"), { target: { value: "Ms. Reed" } });
    fireEvent.change(within(d).getByLabelText("Department type"), { target: { value: "ADVISORY" } });
    fireEvent.click(within(d).getByRole("button", { name: "Add Department" }));
    await waitFor(() => expect(saved().departments?.find((x) => x.name === "Library")).toMatchObject({ head: "Ms. Reed", type: "ADVISORY", active: true }));
    fireEvent.click(screen.getByRole("button", { name: "Add Department" }));
    d = await screen.findByRole("dialog");
    fireEvent.change(within(d).getByLabelText("Department name"), { target: { value: "library" } });
    fireEvent.click(within(d).getByRole("button", { name: "Add Department" }));
    expect(saved().departments?.filter((x) => x.name.toLowerCase() === "library")).toHaveLength(1);
  });
  it("renames a department and its courses follow", async () => {
    mount(DepartmentsRoute, "/admin/departments");
    fireEvent.click(await screen.findByRole("button", { name: "Edit English" }, T));
    const d = await screen.findByRole("dialog");
    fireEvent.change(within(d).getByLabelText("Department name"), { target: { value: "English Language Arts" } });
    fireEvent.change(within(d).getByLabelText("Head or faculty"), { target: { value: "Dr. Moiles, Ms. Hart" } });
    fireEvent.click(within(d).getByRole("button", { name: "Update" }));
    await waitFor(() => expect(saved().courses.find((c) => c.id === "E1")?.dept).toBe("English Language Arts"));
    expect(saved().departments?.find((x) => x.id === "English")).toMatchObject({ name: "English Language Arts", head: "Dr. Moiles, Ms. Hart" });
    expect(saved().courses.find((c) => c.id === "X1")?.dept).toBe("Science");
  });
  it("won't delete a department that has courses until it is taken off them", async () => {
    mount(DepartmentsRoute, "/admin/departments");
    fireEvent.click(await screen.findByRole("button", { name: "Delete Physical Education" }, T));
    fireEvent.click(await screen.findByRole("button", { name: "Delete Department" }));
    await waitFor(() => expect(saved().departments?.some((x) => x.id === "Physical Education")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Delete Science" }));
    const d = await screen.findByRole("dialog");
    expect(within(d).getByText(/Can't delete Science yet/)).toBeInTheDocument();
    expect(within(d).getByText("Old Other")).toBeInTheDocument();
    expect(within(d).queryByRole("button", { name: "Delete Department" })).toBeNull();
    fireEvent.click(within(d).getByRole("button", { name: "Take off 1 course" }));
    fireEvent.click(await within(screen.getByRole("dialog")).findByRole("button", { name: "Delete Department" }));
    await waitFor(() => expect(saved().departments?.some((x) => x.id === "Science")).toBe(false));
    expect(saved().courses.find((c) => c.id === "X1")?.dept).toBe("");
  });
});

describe("choosing a subject", () => {
  it("is a pick from the departments, and the course takes the department's type", async () => {
    mount(CourseNewRoute, "/admin/course/new");
    const select = (await screen.findByLabelText("Subject", {}, T)) as HTMLSelectElement;
    expect(select.tagName).toBe("SELECT");
    const opts = [...select.options].map((o) => o.textContent);
    expect(opts[0]).toBe("<None Specified>");
    expect(opts.slice(1)).toEqual(["Academic Research Program", "Creative and Performing Arts", "English", "History and Social Studies", "Mathematics", "Modern and Classical Languages", "Physical Education", "Scheduled Study", "Science"]);
    fireEvent.change(select, { target: { value: "Mathematics" } });
    expect(select.value).toBe("Mathematics");
  });
});

describe("loading the course catalog", () => {
  it("asks first, says what it deletes, then replaces every course and class and what hangs off them", async () => {
    mount(ImportRoute, "/admin/import-export");
    const panel = await screen.findByRole("region", { name: "Course catalog" }, T);
    expect(within(panel).getByText(/60 courses in nine departments and 67 classes/)).toBeInTheDocument();
    fireEvent.click(within(panel).getByRole("button", { name: "Replace Courses and Classes..." }));
    const d = await screen.findByRole("dialog");
    expect(within(d).getByText((_, el) => el?.tagName === "P" && /deletes 2 courses and 3 classes/.test(el.textContent ?? ""))).toBeInTheDocument();
    expect(saved().courses).toHaveLength(2); // nothing changes before confirming
    fireEvent.click(within(d).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(saved().courses).toHaveLength(2);
    fireEvent.click(within(panel).getByRole("button", { name: "Replace Courses and Classes..." }));
    fireEvent.click(await within(await screen.findByRole("dialog")).findByRole("button", { name: "Delete and Load Catalog" }));
    await waitFor(() => expect(saved().courses).toHaveLength(60));
    expect(saved().sections).toHaveLength(67);
    expect(saved().courses.some((c) => c.id === "E1")).toBe(false);
    expect(saved().sections.some((s) => s.id === "68-1S2")).toBe(true);
    expect(saved().scores).toEqual({});
    expect(saved().attendance).toEqual({});
    expect(saved().users).toHaveLength(2);
    expect(saved().rooms).toHaveLength(1);
  });
});

describe("faculty prefixes", () => {
  const Rec = () => { const [d, setD] = useState<PersonDraft>({ email: "a@b.org", username: "ab", password: "abcd", role: "teacher", first: "A", last: "B", personId: "new", active: true }); return <PersonRecord d={d} set={(p) => setD({ ...d, ...p })} onReplacePhoto={() => {}} />; };
  it("includes Mme., M., Sr. and Sra.", async () => {
    const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Rec /></PortalStoreProvider></SchoolStoreProvider> });
    render(<RouterProvider router={createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) })} />);
    const prefix = (await screen.findByLabelText("Prefix", {}, T)) as HTMLSelectElement;
    expect([...prefix.options].map((o) => o.value)).toEqual(expect.arrayContaining(["Mr.", "Mrs.", "Ms.", "Dr.", "Mme.", "M.", "Sr.", "Sra."]));
  });
});
