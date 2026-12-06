import { createMemoryHistory, createRootRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Route as AssignmentsRoute } from "@/routes/assignments";
import { Route as MessagesRoute } from "@/routes/messages";
import { PortalFrameHost } from "@/components/portal/PortalShell";
import { PortalStoreProvider } from "@/lib/portal-store";
import { isNow } from "@/lib/scheduling";
import { SchoolStoreProvider } from "@/lib/school-store";
import { yearStartFor } from "@/lib/terms";

const Y = String(yearStartFor(new Date()));
const person = (id: string, first: string, last: string, role: "student" | "teacher") => ({ id: `u-${id}`, email: `${first}.${last}@x.org`.toLowerCase(), password: "pw1234", role, first, last, personId: id, active: true, grade: 9 });
const when = (daysAgo: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - daysAgo); return d.toISOString(); };
const msg = (id: string, from: string, fromId: string, subject: string, daysAgo: number) => ({ id, from, fromId, list: "Group Distribution List", subject, body: "Hi", date: when(daysAgo), audience: "students" });
const base = {
  sampleCleared: true, sessionId: "u-s-ann",
  users: [{ id: "u-admin", email: "administrator@ulls.org", password: "x", role: "admin", first: "School", last: "Administrator", personId: "", active: true }, person("s-ann", "Ann", "Abbott", "student"), person("t1", "Brad", "Homuth", "teacher")],
  courses: [{ id: "ENG", name: "English 9", type: "ACADEMIC", dept: "", credits: 1, description: "" }],
  sections: [{ id: "ENG-1", code: "ENG-1", name: "English 9", section: "1", teacherId: "t1", block: "A", room: "R1", letter: "", pct: 0, type: "ACADEMIC", days: [], time: "", courseNo: "ENG", teacherIds: ["t1"], terms: [`${Y}-S1`, `${Y}-S2`], published: true, studentIds: ["s-ann"], website: { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] } }],
  sent: [msg("m1", "Brad Homuth", "t1", "Newsletter", 0), msg("m2", "University Liggett School", "", "Family newsletter", 1), msg("m3", "Brad Homuth", "t1", "The week ahead", 3), msg("m4", "Brad Homuth", "t1", "Cup updates", 14)],
};
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

function mount(route: unknown, path: string, url: string) {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><PortalFrameHost><Outlet /></PortalFrameHost></PortalStoreProvider></SchoolStoreProvider> });
  const child = (route as { update: (o: never) => unknown }).update({ id: path, path, getParentRoute: () => root } as never);
  const router = createRouter({ routeTree: root.addChildren([child as never]), history: createMemoryHistory({ initialEntries: [url] }) });
  return render(<RouterProvider router={router} />);
}
beforeEach(() => localStorage.setItem("cra-school-v2", JSON.stringify(base)));
afterEach(() => { cleanup(); localStorage.clear(); });

describe("Messages", () => {
  it("groups messages as Today, Yesterday, Last week, Over a week ago", async () => {
    mount(MessagesRoute, "/messages", "/messages");
    await screen.findByText("Newsletter");
    const heads = ["Today", "Yesterday", "Last week", "Over a week ago"].map((t) => screen.getByText(t));
    heads.slice(1).forEach((h, i) => expect(heads[i]!.compareDocumentPosition(h) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.queryByText("Over a month ago")).toBeNull();
  });
  it("lists people on the People tab, not the school itself", async () => {
    mount(MessagesRoute, "/messages", "/messages?view=people");
    await screen.findByText("Messages - People");
    expect(screen.getAllByText("Brad Homuth").length).toBeGreaterThan(0);
    expect(screen.queryByText("University Liggett School")).toBeNull();
  });
});

describe("Message categories", () => {
  it("files teacher mail under Group Distribution List and school mail under School News & Announcements", async () => {
    mount(MessagesRoute, "/messages", "/messages?view=categories");
    await screen.findByText("Messages - Categories");
    expect(screen.getByText("General")).toBeTruthy();
    expect(screen.getByText("Group Distribution List")).toBeTruthy();
    expect(screen.getByText("School News & Announcements")).toBeTruthy();
    expect(screen.getByText("School Announcements")).toBeTruthy();
  });
});

describe("Assignments", () => {
  it("opens the week grid on yesterday, not on the first column", async () => {
    const view = mount(AssignmentsRoute, "/assignments", "/assignments");
    await screen.findByText("Today");
    await waitFor(() => expect((view.container.querySelector(".overflow-x-auto") as HTMLElement).scrollLeft).toBeGreaterThan(0));
  });
});

describe("Daily Schedule NOW marker", () => {
  const day = new Date(2026, 11, 2);
  const at = (h: number, m: number) => new Date(2026, 11, 2, h, m);
  it("is on only while the class is happening, today", () => {
    expect(isNow(day, "10:35", "11:30", at(11, 0))).toBe(true);
    expect(isNow(day, "10:35", "11:30", at(10, 34))).toBe(false);
    expect(isNow(day, "10:35", "11:30", at(11, 30))).toBe(false);
    expect(isNow(day, "14:45", "", at(15, 30))).toBe(true);
    expect(isNow(day, "14:45", "", at(15, 50))).toBe(false);
    expect(isNow(new Date(2026, 11, 3), "10:35", "11:30", at(11, 0))).toBe(false);
    expect(isNow(day, "", "", at(11, 0))).toBe(false);
  });
});
