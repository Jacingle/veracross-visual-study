import { createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoleGate } from "@/components/auth/RoleGate";
import { AppLink } from "@/components/common/AppLink";
import { PortalStoreProvider } from "@/lib/portal-store";
import { SchoolStoreProvider, useSchool } from "@/lib/school-store";

const KEY = "cra-school-v2";
const g = globalThis as { __cloudLoad?: { fail: number; message: string } };
function Page() {
  const { update, user } = useSchool();
  return (
    <RoleGate area="shared">
      <p>Signed in as {user?.first}</p>
      <button onClick={() => update((s) => ({ ...s, courses: [...s.courses, { id: "NEW", name: "New Course", type: "ACADEMIC", dept: "", credits: 1, description: "" } as never] }))}>Add course</button>
      <AppLink href="/other?x=1">Go other</AppLink>
      <AppLink href="/other" target="_blank">Other tab</AppLink>
    </RoleGate>
  );
}
function mount() {
  const root = createRootRoute({ component: () => <SchoolStoreProvider><PortalStoreProvider><Outlet /></PortalStoreProvider></SchoolStoreProvider> });
  const home = createRoute({ getParentRoute: () => root as never, path: "/", component: Page });
  const other = createRoute({ getParentRoute: () => root as never, path: "/other", component: () => <p>Other page</p> });
  const router = createRouter({ routeTree: root.addChildren([home as never, other as never]), history: createMemoryHistory({ initialEntries: ["/"] }) });
  return { router, ...render(<RouterProvider router={router} />) };
}
beforeEach(() => { localStorage.clear(); localStorage.setItem(KEY, JSON.stringify({ sampleCleared: true, sessionId: "u-sam", users: [{ id: "u-sam", email: "sam@x.org", password: "pw1234", role: "student", first: "Sam", last: "Student", personId: "p-sam", active: true, grade: 9 }], courses: [], sections: [] })); delete g.__cloudLoad; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); delete g.__cloudLoad; });

describe("in-app links never reload the page", () => {
  it("moves to the other screen inside the app, keeping the address and search", async () => {
    const { router } = mount();
    fireEvent.click(await screen.findByRole("link", { name: "Go other" }));
    expect(await screen.findByText("Other page")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/other");
    expect(router.state.location.search).toEqual({ x: 1 });
  });
  it("leaves modified clicks and new-tab links to the browser", async () => {
    const { router } = mount();
    const a = await screen.findByRole("link", { name: "Go other" });
    expect(fireEvent.click(a, { ctrlKey: true })).toBe(true); // not cancelled: the browser opens a new tab
    expect(fireEvent.click(screen.getByRole("link", { name: "Other tab" }))).toBe(true);
    expect(router.state.location.pathname).toBe("/");
  });
});

describe("a slow or lost connection does not sign anyone out", () => {
  it("shows a loading screen, then the page, once the records load", async () => {
    g.__cloudLoad = { fail: 5, message: "School records could not be loaded." };
    const remove = vi.spyOn(Storage.prototype, "removeItem");
    mount();
    expect(await screen.findByRole("status", { name: "Reconnecting" }, { timeout: 12000 })).toBeInTheDocument();
    expect(screen.getByText(/still signed in/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Signed in as Sam")).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalledWith("cra-cloud-session");
  }, 20000);
  it("only a refused session signs you out", async () => {
    g.__cloudLoad = { fail: 1, message: "Please sign in again." };
    const remove = vi.spyOn(Storage.prototype, "removeItem");
    mount();
    await waitFor(() => expect(remove).toHaveBeenCalledWith("cra-cloud-session"));
  });
});

describe("changes are not lost by leaving", () => {
  it("asks before reloading or closing while a change is unsaved, then stops asking once it is saved", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Add course" }));
    const early = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(early);
    expect(early.defaultPrevented).toBe(true);
    await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY) ?? "{}").courses?.some((c: { id: string }) => c.id === "NEW")).toBe(true));
    await waitFor(() => { const late = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(late); expect(late.defaultPrevented).toBe(false); });
  });
});
