import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PortalFrameHost } from "@/components/portal/PortalShell";
import { PortalStoreProvider } from "@/lib/portal-store";
import { SchoolStoreProvider } from "@/lib/school-store";
import { yearStartFor } from "@/lib/terms";
import { Route as ClassesRoute } from "@/routes/classes";
import { Route as MessagesRoute } from "@/routes/messages";
import { Route as ParentRoute } from "@/routes/parent";

const Y = String(yearStartFor(new Date()));
const u = (id: string, first: string, last: string, role: string, extra: object = {}) => ({ id: `u-${id}`, email: `${first}.${last}@x.org`.toLowerCase(), password: "pw1234", role, first, last, personId: id, active: true, ...extra });
const sec = (id: string, name: string, t: string, kids: string[]) => ({ id, code: id, name, section: "1", teacherId: t, block: "", room: "", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo: id.split("-")[0], teacherIds: [t], terms: [`${Y}-S1`, `${Y}-S2`], published: true, studentIds: kids, website: { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] } });
const msg = (id: string, from: string, fromId: string, off: number) => ({ id, from, fromId, list: "Group Distribution List", subject: "Hello", body: "Hi", date: new Date(Date.now() - off * 86400000).toISOString(), audience: "students" });
const base = {
  sampleCleared: true, sessionId: "u-par1",
  users: [
    { id: "u-admin", email: "administrator@ulls.org", password: "x", role: "admin", first: "School", last: "Administrator", personId: "", active: true },
    u("par1", "Jean", "Ingle", "parent"),
    u("s-jack", "Jack", "Ingle", "student", { grade: 9, parents: ["par1"], birthday: "2010-03-04" }),
    u("s-clara", "Clara", "Ingle", "student", { grade: 3, parents: ["par1"], birthday: "2017-09-21" }),
    u("t-moiles", "Sean", "Moiles", "teacher", { prefix: "Dr." }), u("t-lee", "Jae", "Lee", "teacher", { prefix: "Mr." }), u("t-hibbs", "Kirsten", "Hibbs", "teacher"),
  ],
  courses: [{ id: "ENG", name: "Honors English: Core 1", type: "ACADEMIC", dept: "", credits: 1, description: "" }, { id: "ART", name: "Art 3", type: "ACADEMIC", dept: "", credits: 1, description: "" }],
  sections: [sec("ENG-1", "Honors English: Core 1", "t-moiles", ["s-jack"]), sec("ART-1", "Art 3", "t-lee", ["s-clara"])],
  sent: [msg("m1", "Jae Lee", "t-lee", 5), msg("m2", "Kirsten Hibbs", "t-hibbs", 8), msg("m3", "Sean Moiles", "t-moiles", 9)],
};
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

function mount(url: string) {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><PortalFrameHost><Outlet /></PortalFrameHost></PortalStoreProvider></SchoolStoreProvider> });
  const kids = ([[ParentRoute, "/parent"], [ClassesRoute, "/classes"], [MessagesRoute, "/messages"]] as const).map(([r, path]) => (r as unknown as { update: (o: never) => unknown }).update({ id: path, path, getParentRoute: () => root } as never));
  return render(<RouterProvider router={createRouter({ routeTree: root.addChildren(kids as never) as never, history: createMemoryHistory({ initialEntries: [url] }) })} />);
}
beforeEach(() => localStorage.setItem("cra-school-v2", JSON.stringify(base)));
afterEach(() => { cleanup(); localStorage.clear(); });

describe("Parent Portal home", () => {
  it("shows each child with Info and Reports tabs, the four pages, and the reports the child has", async () => {
    mount("/parent");
    const jack = (await screen.findByRole("heading", { name: "Jack" })).closest("div.flex.gap-\\[11px\\]") as HTMLElement;
    for (const l of ["Classes & Reports", "Daily Schedule", "Recent Updates", "Assignments"]) expect(within(jack).getByRole("button", { name: l })).toBeInTheDocument();
    expect(within(jack).getByText("Current Location")).toBeInTheDocument();
    fireEvent.click(within(jack).getByRole("tab", { name: "Reports" }));
    expect(within(jack).getByText("Progress Report")).toBeInTheDocument();
    expect(within(jack).getByRole("button", { name: "Mid-Semester 1" })).toBeInTheDocument();
    expect(within(jack).getByRole("button", { name: "NWEA MAP Growth Fall 2026" })).toBeInTheDocument();
    expect(within(jack).queryByRole("button", { name: "Daily Schedule" })).toBeNull();
  });
  it("uses the same blue icons on the household and school link tiles", async () => {
    mount("/parent");
    await screen.findByRole("heading", { name: "Jack" });
    for (const l of ["My Messages", "Student Attendance", "Update Family Profile", "Email Preferences", "School Calendar", "Athletic Calendar", "Student Directory", "Faculty/Staff Directory"]) expect(screen.getByText(l).parentElement!.querySelector("img")).not.toBeNull();
  });
});

describe("My Children menu", () => {
  it("opens when hovered, across the whole width, with every child and their four links", async () => {
    mount("/parent");
    const btn = await screen.findByRole("button", { name: /My Children/ });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.mouseEnter(btn.parentElement!);
    const menu = await screen.findByRole("menu", { name: "My Children" });
    expect(menu.className).toContain("inset-x-0");
    for (const kid of ["Jack", "Clara"]) expect(within(menu).getByText(kid)).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem", { name: "Upcoming Assignments" })).toHaveLength(2);
    fireEvent.mouseLeave(btn.parentElement!);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });
});

describe("Looking at a child's pages", () => {
  it("keeps the Parent Portal header and menu, with the viewing bar still shown, and the child's classes in the box", async () => {
    mount("/parent");
    const jack = (await screen.findByRole("heading", { name: "Jack" })).closest("div.flex.gap-\\[11px\\]") as HTMLElement;
    fireEvent.click(within(jack).getByRole("button", { name: "Classes & Reports" }));
    expect(await screen.findByText(/Honors English: Core 1/)).toBeInTheDocument();
    expect(screen.getByText("Parent Portal")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /My Children/ })).toBeInTheDocument();
    expect(screen.queryByText(/Student Portal/)).toBeNull();
    expect(screen.getByText(/Viewing your child/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Return to Parent Portal" })).toBeInTheDocument();
    expect(screen.queryByText(/Art 3/)).toBeNull();
  });
});

describe("Messages - People for a parent", () => {
  it("lists each child's teachers who have written, above General", async () => {
    mount("/messages?view=people");
    await screen.findByText("Messages - People");
    const titles = ["Jack's Teachers", "Clara's Teachers", "General"].map((t) => screen.getByText(t));
    titles.slice(1).forEach((t, i) => expect(titles[i]!.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.getAllByText("Jae Lee")).toHaveLength(2);
    expect(screen.getAllByText("Kirsten Hibbs")).toHaveLength(1);
  });
});
