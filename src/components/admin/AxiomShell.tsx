import { useRouterState } from "@tanstack/react-router";
import { PageLoading } from "@/components/common/PageLoading";
import { useEffect, type ReactNode } from "react";
import { RoleGate } from "@/components/auth/RoleGate";
import { HomepageFrame } from "@/components/admin/HomepageFrame";
import { Launchpad, type Crumb } from "@/components/admin/Launchpad";
import { homepageById } from "@/lib/admin-homepages";
import { useAdminWorkspace } from "@/lib/admin-workspace";
import { useSchool } from "@/lib/school-store";

export { AXIOM_LINKS } from "@/components/admin/axiom-links";

/**
 * Axiom (admin) frame, as in Veracross: the Launchpad bar stays at the top of every screen and is the way around (Rocket Ship,
 * Favorites, search, History, Workspaces, Help); there is no side menu. Detail screens keep their own left section menu (`side`).
 */
export function AxiomShell({ title, crumbs = [], actions, side, onUpdate, recordMenu, children }: { title: string; crumbs?: Crumb[]; actions?: ReactNode; /** Replaces the lightning-bolt menu on a record screen (Save to Workspace, Copy Record, Delete). */ recordMenu?: ReactNode; /** Kept for older screens; the frame no longer has a side rail. */ compactRail?: boolean; /** Left section menu for detail screens. */ side?: ReactNode; /** Shows the green UPDATE button in the bar; Ctrl or Cmd + S does the same. */ onUpdate?: (() => void) | undefined; children: ReactNode }) {
  const bar = <>{actions}{onUpdate && <button type="button" data-ax-update onClick={onUpdate} className="h-[30px] rounded-[3px] bg-ax-save px-5 text-[13px] font-bold tracking-wide text-primary-foreground active:brightness-90">UPDATE</button>}</>;
  return <RoleGate area="admin"><Frame title={title} crumbs={crumbs} actions={bar} recordMenu={recordMenu}>{side ? <div className="flex bg-background">{side}<main className="relative min-w-0 flex-1"><PageLoading />{children}</main></div> : children}</Frame></RoleGate>;
}

function Frame({ title, crumbs, actions, recordMenu, children }: { title: string; crumbs: Crumb[]; actions: ReactNode; recordMenu: ReactNode; children: ReactNode }) {
  const { user } = useSchool();
  const workspace = useAdminWorkspace(user?.id);
  const path = useRouterState({ select: (r) => r.location.href });
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  useEffect(() => { if (workspace.ready && path) workspace.visit({ title, path }); }, [title, path, workspace.ready]);
  const here = pathname.startsWith("/admin/home/") ? homepageById(pathname.split("/")[3] ?? "") : pathname === "/admin" || pathname === "/admin/" ? homepageById("system") : undefined;
  return (
    <div className="min-h-screen bg-[#ececec] text-[13px]">
      <Launchpad title={title} crumbs={crumbs} actions={actions} recordMenu={recordMenu} />
      {here ? <HomepageFrame page={here}>{children}</HomepageFrame> : <main className="relative min-w-0 p-3 sm:p-4"><PageLoading />{children}</main>}
    </div>
  );
}

/** Axiom-style white panel with a grey header strip. */
export function Panel({ title, right, children, className = "" }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`border border-vc-line bg-background ${className}`}>
      <div className="flex items-center justify-between border-b border-vc-line bg-ax-head px-3 py-1.5 text-[13px] font-semibold">{title}{right}</div>
      <div className="p-3">{children}</div>
    </section>
  );
}
