import { useNavigate } from "@tanstack/react-router";
import { AlignLeft, UserRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { ListSquares, MegaphoneSparks, Stopwatch } from "@/components/portal/icons";
import { childrenOf, type User } from "@/lib/auth-rules";
import { useSchool } from "@/lib/school-store";

export type ChildPath = "/classes" | "/schedule" | "/updates" | "/assignments" | "/report-card";
/** The four pages a parent can open for a child. They are the student's own pages, shown exactly as the student sees them. */
export const CHILD_LINKS: { to: ChildPath; label: string; menu: string; icon: ComponentType<{ className?: string }> }[] = [
  { to: "/classes", label: "Classes & Reports", menu: "Classes & Reports", icon: ListSquares },
  { to: "/schedule", label: "Daily Schedule", menu: "Daily Schedule", icon: Stopwatch },
  { to: "/updates", label: "Recent Updates", menu: "Recent Updates", icon: MegaphoneSparks },
  { to: "/assignments", label: "Assignments", menu: "Upcoming Assignments", icon: AlignLeft },
];

/** Opens a child's page with that child's information. The parent keeps their own header, menu and background; choosing My Children or the title goes back. */
export function useViewChild() {
  const { impersonate } = useSchool();
  const nav = useNavigate();
  return useCallback((kid: User, to: ChildPath) => { if (impersonate(kid.id)) nav({ to }); }, [impersonate, nav]);
}

/**
 * "My Children" in the parent portal's navigation bar. Hovering it (or clicking it) opens a white panel across the whole width
 * with each child, their photo and their four links, two children to a row.
 */
export function ChildrenNav() {
  const { user, users } = useSchool();
  const go = useViewChild();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const kids = user ? childrenOf(users, user) : [];
  const show = () => { window.clearTimeout(timer.current); setOpen(true); };
  const hide = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 140); };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("keydown", esc); window.clearTimeout(timer.current); };
  }, []);
  return (
    <div onMouseEnter={show} onMouseLeave={hide} className="flex items-stretch">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} onFocus={show}
        className={`flex items-center gap-2 px-[15px] py-2 text-[13px] outline-none [--cut:var(--vc-navbar)] hover:bg-primary-foreground hover:text-vc-navbar hover:[--cut:var(--primary-foreground)] ${open ? "bg-primary-foreground text-vc-navbar" : ""}`}>
        <UserRound className="size-[17px] fill-current" />My Children
      </button>
      {open && (
        <div role="menu" aria-label="My Children" className="absolute inset-x-0 top-full z-40 bg-background text-foreground shadow-[0_10px_20px_rgba(0,0,0,.22)]">
          {kids.length === 0 && <p className="px-4 py-6 text-center text-[14px] text-muted-foreground">No children are linked to your account yet.</p>}
          <div className="mx-auto grid max-w-[834px] grid-cols-2 gap-x-6 px-4 pb-[18px] pt-[22px]">
            {kids.map((k) => (
              <div key={k.id} className="flex gap-[11px] pb-[6px]">
                <PersonPhoto personId={k.personId} className="size-[51px] border border-[#d6d6d6]" fit={{ w: 51, h: 51 }} alt="" />
                <div className="min-w-0">
                  <div className="text-[17px] leading-[26px] text-[#222]">{k.preferred || k.first}</div>
                  <div className="grid grid-cols-[158px_minmax(0,1fr)]">
                    {CHILD_LINKS.map(({ to, menu, icon: Icon }) => (
                      <button key={to} type="button" role="menuitem" onClick={() => { setOpen(false); go(k, to); }} className="flex items-center gap-2 py-[4px] text-left text-[12px] leading-[19px] text-[#444] outline-none hover:text-vc-link-strong focus-visible:text-vc-link-strong">
                        <Icon className="size-[15px] shrink-0 text-[#555]" />{menu}
                      </button>))}
                  </div>
                </div>
              </div>))}
          </div>
        </div>)}
    </div>
  );
}
