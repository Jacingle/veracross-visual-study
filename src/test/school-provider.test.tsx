import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SchoolStoreProvider, useSchool as useStoreSchool } from "@/lib/school-store";
import { useSchool } from "@/lib/school-context";
import { PortalTitle } from "@/components/common/PortalTitle";

afterEach(() => { cleanup(); localStorage.clear(); });

it("shares the provider with the standalone context consumer and portal title", async () => {
  localStorage.clear();
  function Consumer() {
    const school = useSchool();
    const storeSchool = useStoreSchool();
    expect(school).toBe(storeSchool);
    return <div>{school.ready ? "School ready" : "Loading school"}</div>;
  }
  const root = createRootRoute({
    component: () => <SchoolStoreProvider><PortalTitle /><Consumer /></SchoolStoreProvider>,
  });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  render(<RouterProvider router={router} />);
  expect(await screen.findByText("School ready")).toBeInTheDocument();
});