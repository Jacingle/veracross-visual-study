import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route as PageRoute } from "@/routes/admin.auto-scheduler";
import { SchoolStoreProvider } from "@/lib/school-store";
import { PortalStoreProvider } from "@/lib/portal-store";
import { yearStartFor } from "@/lib/terms";

const Y = String(yearStartFor(new Date()));
const person = (id: string, first: string, last: string) => ({ id: `u-${id}`, email: `${first}.${last}@x.org`.toLowerCase(), password: "pw1234", role: "student", first, last, personId: id, active: true, grade: 9 });
const sec = (id: string, courseNo: string, name: string, teacher: string) => ({
  id, code: id, name, section: "1", teacherId: teacher, block: "", room: "", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo, teacherIds: [teacher], terms: [`${Y}-S1`, `${Y}-S2`], published: false, studentIds: [] as string[],
  website: { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] },
});
const req = (...nos: string[]) => nos.map((courseNo) => ({ courseNo }));
const seed = {
  sampleCleared: true, sessionId: "u-admin",
  users: [{ id: "u-admin", email: "administrator@ulls.org", password: "administrator@ulls.org", role: "admin", first: "School", last: "Administrator", personId: "", active: true }, person("s-ann", "Ann", "Abbott"), person("s-bob", "Bob", "Bishop")],
  courses: [["ENG", "English 9"], ["MATH", "Algebra"], ["SCI", "Biology"]].map(([id, name]) => ({ id, name, type: "ACADEMIC", dept: "", credits: 1, description: "" })),
  schedulingSets: [{ id: "ss", name: "Weekly", terms: [`${Y}-S1`, `${Y}-S2`], weekdays: [1, 2, 3, 4, 5], blocks: [["a", "A Block"], ["b", "B Block"], ["c", "C Block"], ["l", "Lunch"]].map(([id, name]) => ({ id, name, days: [], start: "", end: "" })), meetings: [] }],
  sections: [sec("ENG-1", "ENG", "English 9", "t1"), sec("MATH-1", "MATH", "Algebra", "t2"), sec("SCI-1", "SCI", "Biology", "t3"), sec("SCI-2", "SCI", "Biology", "t3")],
  scheduler: { requests: { "s-ann": req("ENG", "MATH", "SCI"), "s-bob": req("ENG", "MATH", "SCI") }, scenarios: [] },
};

function mount() {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Outlet /></PortalStoreProvider></SchoolStoreProvider> });
  const page = PageRoute.update({ id: "/admin/auto-scheduler", path: "/admin/auto-scheduler", getParentRoute: () => root } as never);
  const router = createRouter({ routeTree: root.addChildren([page as never]), history: createMemoryHistory({ initialEntries: ["/admin/auto-scheduler"] }) });
  return render(<RouterProvider router={router} />);
}

beforeEach(() => { localStorage.clear(); localStorage.setItem("cra-school-v2", JSON.stringify(seed)); });
afterEach(cleanup);

describe("Auto Scheduler: create, review and change", () => {
  it("shows requests as unfulfilled until Create Student Schedules puts students in classes", async () => {
    mount();
    expect((await screen.findAllByText("0 of 3")).length).toBe(2); // nobody is in a class yet
    fireEvent.click(screen.getByRole("button", { name: "Create Student Schedules" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create Student Schedules" }));
    expect(await screen.findByText(/Student Schedule Results/)).toBeInTheDocument();
    expect(screen.getByText("Students with all requirements fulfilled").nextSibling).toHaveTextContent("2 / 2");
    fireEvent.click(screen.getByRole("tab", { name: "1. Course Requests" }));
    expect((await screen.findAllByText("3 of 3")).length).toBe(2);
  });

  it("lets the administrator drop a class and see the request become unfulfilled, then change a section", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Create Student Schedules" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Create Student Schedules" }));
    await screen.findByText(/Student Schedule Results/);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getAllByRole("button", { name: "Drop" })[0]!);
    await waitFor(() => expect(screen.getByText("Students with some unfulfilled").nextSibling).toHaveTextContent("1"));
    expect((await screen.findAllByText(/is not in a class/)).length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText(/Add a class to/).length).toBeGreaterThan(0);
    const change = screen.getAllByLabelText(/Change section of Biology/)[0]!;
    const other = within(change).getAllByRole("option").find((o) => o.getAttribute("value"));
    expect(other).toBeTruthy();
  });
});
