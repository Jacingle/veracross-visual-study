import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { ConnectingScreen } from "@/components/auth/ConnectingScreen";
import { canEnter, homeFor, type Area } from "@/lib/auth-rules";
import { useSchool } from "@/lib/school-store";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Client-side demo gate: signed-out visitors go to the login page, wrong roles go to their own portal. */
export function RoleGate({ area, children }: { area: Area; children: ReactNode }) {
  const { ready, user, users, impersonatorId, stopImpersonating, connecting } = useSchool();
  const nav = useNavigate();
  // A parent looking at a child's pages who goes to a page of their own (the Parent Portal, Messages, My Calendar, Directories) is a parent again.
  // This only counts when the page is opened that way: opening a child's page from the Parent Portal changes the user while that page is still showing.
  const fromParent = !!user && user.role !== "parent" && users.find((u) => u.id === impersonatorId)?.role === "parent";
  const comingBack = fromParent && (area === "parent" || area === "shared");
  const arrived = useRef<boolean | null>(null);
  if (arrived.current === null && ready && !connecting) arrived.current = comingBack;
  const ok = !!user && (canEnter(user.role, area) || comingBack);
  // Layout effect: the switch back happens before the browser paints, so the child's information never shows on a parent page.
  useIsoLayoutEffect(() => {
    if (!ready || connecting) return;
    if (comingBack) {
      if (arrived.current) { arrived.current = false; stopImpersonating(); }
      return; // otherwise a child's page is opening: keep this page instead of redirecting
    }
    if (!user) nav({ to: "/", replace: true });
    else if (!canEnter(user.role, area)) nav({ to: homeFor(user.role), replace: true });
  }, [ready, connecting, user, area, nav, comingBack, stopImpersonating]);
  if (!ready || connecting) return <ConnectingScreen />;
  if (!ok) return <div className="min-h-screen bg-vc-panel" />;
  return <>{children}</>;
}
