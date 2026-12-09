import { PageLoading } from "@/components/common/PageLoading";
import { Link, useNavigate } from "@tanstack/react-router";
import { AlignLeft, CalendarDays, ChevronDown } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { ImageCropper } from "@/components/common/ImageCropper";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RoleGate } from "@/components/auth/RoleGate";
import { VcLogo } from "@/components/portal/VcLogo";
import { HomeSolid, MegaphoneSparks, OverviewClipboard, Stopwatch, BookRibbon, BriefcaseSolid, BuildingSolid, ClockSolid, DeskPhone, ListSquares, ReceiptSolid, SharpEnvelope, ResourcesIcon } from "@/components/portal/icons";
import { parentViewing, ROLE_LABEL, type Area } from "@/lib/auth-rules";
import { SCHOOL } from "@/lib/sis-data";
import { bgSrc, useSchool } from "@/lib/school-store";
import { NavAssignments, NavCalendar, NavClasses, NavClock, NavDirectory, NavResources, TabLines, TabMegaphone, TabOverview, TabStopwatch, TopHome, TopMail } from "@/components/portal/StudentIcons";
import { LibraryIcon } from "@/components/portal/LibraryIcons";
import { ChildrenNav } from "@/components/parent/ChildMenu";
import { PortalChooser } from './PortalChooser';
import { Button } from '@/components/ui/button';

export type Portal = "student" | "teacher" | "parent";

type NavIcon = ComponentType<{ className?: string }>;
/** kind: "custom" icons paint themselves, "solid" lucide icons are filled, "line" icons stay outlined. */
type NavItem = { to: string; label: string; icon: NavIcon; kind: "custom" | "solid" | "line" };
const NAV: Record<Portal, NavItem[]> = {
  student: [
    { to: "/classes", label: "Classes & Reports", icon: NavClasses, kind: "custom" },
    { to: "/schedule", label: "Daily Schedule", icon: NavClock, kind: "custom" },
    { to: "/assignments", label: "Assignments", icon: NavAssignments, kind: "custom" },
    { to: "/calendar", label: "My Calendar", icon: NavCalendar, kind: "custom" },
    { to: "/resources", label: "Resources", icon: NavResources, kind: "custom" },
    { to: "/directories", label: "Directories", icon: NavDirectory, kind: "custom" },
  ],
  teacher: [
    { to: "/teacher/library", label: "Library", icon: LibraryIcon, kind: "custom" },
    { to: "/teacher/planner", label: "Planner", icon: NavAssignments, kind: "custom" },
    { to: "/calendar", label: "My Calendar", icon: NavCalendar, kind: "custom" },
    { to: "/resources", label: "Resources", icon: NavResources, kind: "custom" },
    { to: "/directories", label: "Directories", icon: NavDirectory, kind: "custom" },
  ],
  // "My Children" comes first and is a menu, so it is added in the nav bar itself (see ChildrenNav).
  parent: [
    { to: "/calendar", label: "My Calendar", icon: NavCalendar, kind: "custom" },
    { to: "/resources", label: "Resources", icon: NavResources, kind: "custom" },
    { to: "/directories", label: "Directories", icon: NavDirectory, kind: "custom" },
  ],
};

/** Top-bar links: the hover block fills the bar height with a 20% white wash. */
const TOP_LINK = "flex h-full items-center gap-2 px-2.5 [--cut:var(--vc-topbar)] hover:bg-primary-foreground/20 hover:[--cut:color-mix(in_oklab,var(--vc-topbar)_80%,white)]";

type ShellCfg = { portal: Portal | undefined; wide: boolean; bare: boolean; maxWidth: number | undefined; fullWidth: boolean };
type ShellCtl = { host: HTMLElement | null; claim: (cfg: ShellCfg) => void; release: () => void };
const ShellContext = createContext<ShellCtl | null>(null);
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Mounted once at the root. The top bar, background and white content box live here and never remount, so going to
 * another page only swaps what is inside the box. Each page's <PortalShell> sends its content into the box.
 */
export function PortalFrameHost({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<ShellCfg | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const claims = useRef(0);
  const claim = useCallback((next: ShellCfg) => {
    claims.current++;
    setCfg((p) => (p && p.portal === next.portal && p.wide === next.wide && p.bare === next.bare && p.maxWidth === next.maxWidth && p.fullWidth === next.fullWidth ? p : next));
  }, []);
  // The old page lets go and the next page claims in the same commit; only clear when nobody claimed.
  const release = useCallback(() => {
    const seen = claims.current;
    queueMicrotask(() => { if (claims.current === seen) setCfg(null); });
  }, []);
  const ctl = useMemo(() => ({ host, claim, release }), [host, claim, release]);
  return (
    <ShellContext.Provider value={ctl}>
      {children}
      {cfg && <Frame {...cfg} contentRef={setHost} />}
    </ShellContext.Provider>
  );
}

/** Portal page: checks access, then shows its content in the persistent frame (top bar, background, content box). */
export function PortalShell({ children, portal, area, wide = false, bare = false, maxWidth, fullWidth = false }: { children: ReactNode; portal?: Portal; area?: Area; wide?: boolean; bare?: boolean; maxWidth?: number; fullWidth?: boolean }) {
  return (
    <RoleGate area={area ?? portal ?? "shared"}>
      <Slot portal={portal} wide={wide} bare={bare} maxWidth={maxWidth} fullWidth={fullWidth}>{children}</Slot>
    </RoleGate>
  );
}

function Slot({ children, portal, wide, bare, maxWidth, fullWidth }: ShellCfg & { children: ReactNode }) {
  const ctl = useContext(ShellContext);
  const claim = ctl?.claim, release = ctl?.release;
  useIsoLayoutEffect(() => { claim?.({ portal, wide, bare, maxWidth, fullWidth }); }, [claim, portal, wide, bare, maxWidth, fullWidth]);
  useIsoLayoutEffect(() => () => release?.(), [release]);
  return ctl?.host ? createPortal(children, ctl.host) : null;
}

function Frame({ contentRef, portal, wide, bare, maxWidth, fullWidth }: ShellCfg & { contentRef: (el: HTMLElement | null) => void }) {
  const { user, users, settings, logout, photos, update, sections, impersonatorId, adminId, stopImpersonating } = useSchool();
  const [chooser, setChooser] = useState(false);
  const [crop, setCrop] = useState(false);
  const firstClass = sections.find((c) => c.published && (c.teacherIds.includes(user?.personId ?? "") || c.studentIds.includes(user?.personId ?? "")));
  const nav = useNavigate();
  const actor = parentViewing(users, user?.id, impersonatorId);
  // A parent looking at a child's pages stays in the Parent Portal: their own header, menu and background, with the child's information in the box.
  const viewingChild = !!actor;
  const me = actor ?? user;
  // The bar is for an administrator signed in as someone else. It stays the whole way (even on a child's pages, when the administrator is the parent); a parent on their own has no bar.
  const showBar = viewingChild ? !!adminId : !!impersonatorId;
  const p: Portal = viewingChild ? "parent" : portal ?? (user?.role === "student" ? "student" : user?.role === "parent" ? "parent" : "teacher");
  const theme = settings[p];
  const style = { ...(theme.topbar ? { "--vc-topbar": theme.topbar } : {}), ...(theme.navbar ? { "--vc-navbar": theme.navbar } : {}) } as CSSProperties;
  const src = bgSrc(theme.bg);
  const initials = me ? `${me.first[0] ?? ""}${me.last[0] ?? ""}` : "";
  const signOut = () => { logout(); nav({ to: "/", replace: true }); };
  return (
    <div className={`min-h-screen bg-vc-panel ${p === "teacher" ? "portal-faculty" : ""}`} style={style}>
      <header className="sticky top-0 z-30">
        <div className="relative flex h-[34px] items-center bg-vc-topbar px-3 text-[14px] text-primary-foreground">
          <span className="hidden min-w-0 items-center gap-2 lg:flex">{SCHOOL.logo && <img src={SCHOOL.logo} alt="" className="h-[24px] w-auto max-w-[90px] object-contain" />}<span className="truncate">{SCHOOL.name}</span></span>
          <div className="flex h-[34px] min-w-0 items-stretch sm:absolute sm:left-1/2 sm:top-0 sm:-translate-x-1/2">
            <Link to={p === "student" ? "/student" : p === "parent" ? "/parent" : "/teacher"} className="portal-title flex items-center gap-2 whitespace-nowrap bg-vc-navbar px-7 [--cut:var(--vc-navbar)] text-[16px] font-semibold">
              <TopHome /> {p === "student" ? "Student Portal" : p === "parent" ? "Parent Portal" : "Faculty and Staff Portal"}
            </Link>
            <Button variant="ghost" aria-label="Switch portal" onClick={() => setChooser(true)} className="mb-[4px] ml-[5px] mt-[4px] h-[26px] w-[54px] shrink-0 skew-x-[16.4deg] rounded-none border border-primary-foreground/30 bg-vc-navbar p-0 text-primary-foreground hover:bg-vc-navbar hover:text-primary-foreground">
                <span className="flex -skew-x-[16.4deg] items-center justify-center gap-[7px]"><VcLogo className="h-[18px] w-5" /><ChevronDown className="size-[13px]" /></span>
              </Button>
          </div>
          <div className="ml-auto flex h-full items-center">
            <Link to="/messages" className={TOP_LINK}>
              <TopMail /><span className="hidden lg:inline">Messages</span>
            </Link>
            <Link to="/calendar" className={TOP_LINK}><NavCalendar /><span className="hidden lg:inline">My Calendar</span></Link>
            <DropdownMenu>
              <Button variant="ghost" onClick={() => setChooser(true)} aria-label="Account menu" className="ml-2.5 grid size-[27px] overflow-hidden place-items-center rounded-full bg-primary-foreground/25 p-0 text-[12.5px] font-normal text-primary-foreground outline-none hover:bg-primary-foreground/25 hover:text-primary-foreground">{me?.personId && photos[me.personId] ? <PersonPhoto personId={me.personId} fit={{ w: 27, h: 27 }} className="size-[27px] rounded-full" /> : initials}</Button>
              <DropdownMenuContent align="end" className="text-[13px]">
                <DropdownMenuLabel>{me?.first} {me?.last}<div className="text-xs font-normal text-muted-foreground">{me?.email} · {me ? ROLE_LABEL[me.role] : ""}</div></DropdownMenuLabel>
                <DropdownMenuSeparator />
                {user?.personId && !viewingChild && <DropdownMenuItem onClick={() => setCrop(true)}>Upload Profile Photo</DropdownMenuItem>}
                {p === "student" && <DropdownMenuItem asChild><Link to="/classes">My Profile & Reports</Link></DropdownMenuItem>}
                <DropdownMenuItem onClick={signOut}>Log Out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <nav className="relative flex min-h-[45px] flex-wrap items-stretch justify-center bg-vc-navbar text-[14px] text-primary-foreground shadow-md">
          {p === "parent" && <ChildrenNav />}
          {NAV[p].map(({ to, label, icon: Icon, kind }) => (
            <Link key={to} to={to} className="flex items-center gap-2 px-[15px] py-2 text-[13px] [--cut:var(--vc-navbar)] hover:bg-primary-foreground hover:text-vc-navbar hover:[--cut:var(--primary-foreground)]">
              <Icon className={kind === "solid" ? "size-[17px] fill-current stroke-(--cut)" : "size-[17px]"} />{label}
            </Link>
          ))}
        </nav>
      </header>
      {showBar && <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-vc-line bg-vc-note px-4 py-1 text-[12px]"><span>Impersonating: <strong>{me?.first} {me?.last}</strong> · {me ? ROLE_LABEL[me.role] : ""}</span><Button variant="ghost" size="sm" className="h-6 text-vc-link-strong" onClick={() => { stopImpersonating(true); nav({ to: '/admin/users' }); }}>Return to Administration</Button></div>}
      <main className="relative min-h-[calc(100vh-79px)] pb-12 pt-[30px]">
        {src && theme.fullscreen !== false && <img src={src} alt="" width={1920} height={1088} className={`pointer-events-none fixed inset-0 h-full w-full object-cover ${theme.blur ? "blur-[3px]" : ""}`} />}
        {bare ? <div ref={contentRef} style={maxWidth ? { maxWidth } : undefined} className="relative mx-auto w-[calc(100%-2rem)] max-w-[1400px]"><PageLoading /></div>
          : <div ref={contentRef} style={maxWidth ? { maxWidth } : undefined} className={`relative mx-auto overflow-hidden bg-background shadow-xl ${fullWidth ? "w-full" : wide ? "mx-4" : "w-[calc(100%-2rem)] max-w-[1000px]"}`}><PageLoading /></div>}
      </main>
      <ImageCropper open={crop} onClose={() => setCrop(false)} aspect={1} outWidth={300} title="Profile Photo" onSave={(photo, fullPhoto) => { if (!user?.personId) return; update((s) => ({ ...s, photos: { ...s.photos, [user.personId]: photo }, fullPhotos: { ...s.fullPhotos, [user.personId]: fullPhoto } })); }} />
      <PortalChooser open={chooser} onClose={() => setChooser(false)} />
    </div>
  );
}

const TABS = [
  { to: "/classes", label: "Student Overview", icon: TabOverview, solid: false },
  { to: "/schedule", label: "Daily Schedule", icon: TabStopwatch, solid: false },
  { to: "/updates", label: "Recent Updates", icon: TabMegaphone, solid: false },
  { to: "/assignments", label: "Assignments", icon: TabLines, solid: false },
] as const;

export function StudentTabs({ compact = false }: { compact?: boolean }) {
  return (
    <div className="grid grid-cols-4 border-b border-vc-line bg-vc-panel sm:flex sm:justify-end">
      {TABS.map(({ to, label, icon: Icon, solid }) => (
        <Link key={to} to={to} className={`flex min-w-0 flex-col items-center border-l border-vc-line text-foreground/75 ${compact ? "gap-[5px] px-[15px] pb-px pt-[17px] text-[13px] leading-[18px]" : "gap-1 px-2 pb-[11px] pt-[19px] sm:min-w-[125px] sm:px-5 text-[12.5px] leading-[18.75px]"} [--cut:var(--vc-panel)] hover:bg-background hover:[--cut:var(--background)]`}
          activeProps={{ className: "!bg-background !text-vc-link -mb-px [--cut:var(--background)]" }}>
          <Icon />{label}
        </Link>
      ))}
    </div>
  );
}

/** Page title bar used across portal pages. */
export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <div className="flex items-center justify-between border-b border-vc-line px-4 py-3.5 text-[18px]"><span>{children}</span>{right}</div>;
}
