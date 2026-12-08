import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";
import { ConnectingScreen } from "@/components/auth/ConnectingScreen";
import { canEnter, homeFor, type Area } from "@/lib/auth-rules";
import { useSchool } from "@/lib/school-store";

/** Client-side demo gate: signed-out visitors go to the login page, wrong roles go to their own portal. */
export function RoleGate({ area, children }: { area: Area; children: ReactNode }) {
  const { ready, user, users, impersonatorId, stopImpersonating, connecting } = useSchool();
  const nav = useNavigate();
  const ok = !!user && canEnter(user.role, area);
  // A parent who was looking at a child's pages and comes back to the Parent Portal (menu, Back button) is a parent again.
  // This only counts when the page is opened that way: opening a child's page from the Parent Portal changes the user while this page is still showing.
  const backToParent = area === "parent" && !!user && user.role !== "parent" && users.find((u) => u.id === impersonatorId)?.role === "parent";
  const arrivedAsChild = useRef<boolean | null>(null);
  if (arrivedAsChild.current === null && ready && !connecting) arrivedAsChild.current = backToParent;
  useEffect(() => {
    if (!ready || connecting) return;
    if (backToParent) { if (arrivedAsChild.current) stopImpersonating(); return; } // otherwise a child's page is opening: wait for it instead of redirecting
    if (!user) nav({ to: "/", replace: true });
    else if (!canEnter(user.role, area)) nav({ to: homeFor(user.role), replace: true });
  }, [ready, connecting, user, area, nav, backToParent, stopImpersonating]);
  if (!ready || connecting) return <ConnectingScreen />;
  if (!ok) return <div className="min-h-screen bg-vc-panel" />;
  return <>{children}</>;
}
