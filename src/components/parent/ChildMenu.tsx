import { useNavigate } from "@tanstack/react-router";
import { AlignLeft, UserRound } from "lucide-react";
import { useCallback, type ComponentType } from "react";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ListSquares, MegaphoneSparks, Stopwatch } from "@/components/portal/icons";
import { childrenOf, type User } from "@/lib/auth-rules";
import { useSchool } from "@/lib/school-store";

export type ChildPath = "/classes" | "/schedule" | "/updates" | "/assignments";
/** The four pages a parent can open for a child. They are the student's own pages, shown exactly as the student sees them. */
export const CHILD_LINKS: { to: ChildPath; label: string; menu: string; icon: ComponentType<{ className?: string }> }[] = [
  { to: "/classes", label: "Classes & Reports", menu: "Classes & Reports", icon: ListSquares },
  { to: "/schedule", label: "Daily Schedule", menu: "Daily Schedule", icon: Stopwatch },
  { to: "/updates", label: "Recent Updates", menu: "Recent Updates", icon: MegaphoneSparks },
  { to: "/assignments", label: "Assignments", menu: "Upcoming Assignments", icon: AlignLeft },
];

/** Opens a child's page as that child sees it. The page keeps a bar with "Return to Parent Portal". */
export function useViewChild() {
  const { impersonate } = useSchool();
  const nav = useNavigate();
  return useCallback((kid: User, to: ChildPath) => { if (impersonate(kid.id)) nav({ to }); }, [impersonate, nav]);
}

/** "My Children" in the parent portal's navigation bar: each child with their four links. */
export function ChildrenNav() {
  const { user, users } = useSchool();
  const go = useViewChild();
  const kids = user ? childrenOf(users, user) : [];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex items-center gap-2 px-[15px] py-2 text-[13px] outline-none [--cut:var(--vc-navbar)] hover:bg-primary-foreground hover:text-vc-navbar hover:[--cut:var(--primary-foreground)] data-[state=open]:bg-primary-foreground data-[state=open]:text-vc-navbar">
          <UserRound className="size-[17px] fill-current" />My Children
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={0} className="w-[min(860px,96vw)] rounded-none border-0 bg-background p-6 text-foreground shadow-lg">
        {kids.length === 0 && <p className="px-2 py-3 text-[14px] text-muted-foreground">No children are linked to your account yet.</p>}
        <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {kids.map((k) => (
            <div key={k.id} className="flex gap-4">
              <PersonPhoto personId={k.personId} className="h-[52px] w-[52px] shrink-0 object-cover" fit={{ w: 52, h: 52 }} alt="" />
              <div className="min-w-0">
                <div className="text-[22px] leading-[28px]">{k.preferred || k.first}</div>
                <div className="grid grid-cols-2 gap-x-6">
                  {CHILD_LINKS.map(({ to, menu, icon: Icon }) => (
                    <DropdownMenuItem key={to} onSelect={() => go(k, to)} className="cursor-pointer gap-2 px-0 py-1.5 text-[14px] text-vc-gray-dark focus:bg-transparent focus:text-vc-link-strong">
                      <Icon className="size-[15px]" />{menu}
                    </DropdownMenuItem>))}
                </div>
              </div>
            </div>))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
