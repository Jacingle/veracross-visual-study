import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { AppLink } from "@/components/common/AppLink";
import { BookOpen, ChevronDown, ClipboardList, FileText, History, LayoutGrid, Plus, Rocket, Search, Settings, Star, User } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActionsMenu } from "@/components/admin/AdminTools";
import { OrganizeMenu } from "@/components/admin/OrganizeMenu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { homepagesByGroup, SYSTEM_HOME, type Homepage } from "@/lib/admin-homepages";
import { useAdminWorkspace } from "@/lib/admin-workspace";
import { historyLabel, hitTag, isHomepagePath, searchAxiom, shortcutFor, timeAgo, type Dest, type NavHit, type Tag } from "@/lib/axiom-nav";
import { useRecordWindow } from "@/lib/record-window";
import { useSchool } from "@/lib/school-store";
import { SCHOOL } from "@/lib/sis-data";
import { useWorkspaces } from "@/lib/use-workspaces";
import { favoritesOf } from "@/lib/workspaces";

export type Crumb = { label: string; to?: "/admin/courses" | "/admin/classes" | "/admin/users" | "/admin/settings" };
type PanelId = "rocket" | "favorites" | "history";

/** Space the icons take on each side of the search field; the panels line up with the field. */
const LEFT = 104;
const RIGHT = 158;
const TAG_COLOR: Record<Tag, string> = { HOMEPAGE: "text-[#e08a3c]", RECORD: "text-[#4579b0]", QUERY: "text-[#4579b0]", RESULTS: "text-[#4f9a6b]", WORKSPACE: "text-[#c79a2b]", REPORT: "text-[#4f9a6b]", PAGE: "text-[#7b8794]" };
const HIT_ICON = { Homepage: LayoutGrid, Find: Search, Add: Plus, Report: FileText, Configuration: Settings, Person: User, Class: ClipboardList, Course: BookOpen };

/** A dark label under an icon while it is hovered or focused ("Launchpad", "History", "Workspaces"). */
function Tip({ label, children }: { label: string; children: ReactNode }) {
  return <span className="group/tip relative inline-grid">{children}<span role="tooltip" className="pointer-events-none invisible absolute left-1/2 top-full z-50 mt-1 -translate-x-1/2 whitespace-nowrap rounded-[3px] bg-[#3b3b3b] px-3 py-1.5 text-[14px] text-white shadow group-hover/tip:visible group-focus-within/tip:visible">{label}</span></span>;
}

/** The Axiom Launchpad: Rocket Ship (homepages), Favorites, the blue search bar with Actions (lightning) and Organize (+), History, Workspaces and Help. */
export function Launchpad({ title, crumbs, actions, recordMenu }: { title: string; crumbs: Crumb[]; actions: ReactNode; recordMenu: ReactNode }) {
  const { user, logout, users, sections, courses } = useSchool();
  const nav = useNavigate();
  const openRecord = useRecordWindow();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const workspace = useAdminWorkspace(user?.id);
  const ws = useWorkspaces();
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [searching, setSearching] = useState(false);
  const searched = useRouterState({ select: (r) => r.location.pathname === "/admin/users" ? String((r.location.search as { q?: string }).q ?? "") : "" });
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [only, setOnly] = useState<Tag | "ALL">("ALL");
  const hits = useMemo(() => {
    const records = searchAxiom(q, { users, sections, courses }).map((h) => ({ tag: hitTag(h.kind), hit: h as NavHit | null, label: h.label, hint: h.hint, kind: h.kind as NavHit["kind"] | "Workspace", dest: h.dest as Dest | { path: string } }));
    const t = q.trim().toLowerCase();
    const spaces = t.length < 2 ? [] : ws.mine.filter((w) => w.name.toLowerCase().includes(t)).slice(0, 4).map((w) => ({ tag: "WORKSPACE" as Tag, hit: null, label: w.name, hint: w.scope === "shared" ? "Shared" : "Personal", kind: "Workspace" as const, dest: { path: "/admin/workspaces" } }));
    const saved = t.length < 2 ? [] : ws.mine.flatMap((w) => w.items.filter((i) => i.title.toLowerCase().includes(t)).map((i) => ({ tag: (i.kind === "report" ? "QUERY" : "PAGE") as Tag, hit: null, label: i.title, hint: w.name, kind: "Workspace" as const, dest: { path: i.path } }))).slice(0, 4);
    return [...records, ...spaces, ...saved];
  }, [q, users, sections, courses, ws.mine]);
  const tags = useMemo(() => [...new Set(hits.map((h) => h.tag))], [hits]);
  const shown = hits.filter((h) => only === "ALL" || h.tag === only);
  useEffect(() => { setAt(0); setOnly("ALL"); }, [q]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      const key = shortcutFor(e, typing);
      if (key === "save") { const b = document.querySelector<HTMLElement>("[data-ax-update]"); if (b) { e.preventDefault(); b.click(); } return; }
      if (e.key === "Escape") { setPanel(null); return; }
      if (!key || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      if (key === "search") { setPanel(null); setSearching(true); } else { setSearching(false); setPanel(key); }
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, []);
  const router = useRouter();
  const close = () => { setPanel(null); setSearching(false); setQ(""); };
  const go = (d: Dest | { path: string }) => {
    close();
    if ("path" in d) { router.history.push(d.path); return; }
    if ("action" in d) { if (d.action === "new-course") openRecord("/admin/course/new"); else if (d.action === "new-class") openRecord("/admin/class/new"); else nav({ to: "/admin/users", search: { add: "user" } }); return; }
    nav({ to: d.to, ...(d.params ? { params: d.params } : {}), ...(d.search ? { search: d.search } : {}) } as never);
  };
  // The bar's first segment is the homepage you came from; on a homepage or a top-level screen it is the screen's own name.
  const homeEntry = workspace.history.find((e) => isHomepagePath(e.path) && e.path.split("?")[0] !== pathname);
  const home = isHomepagePath(pathname) ? undefined : homeEntry ?? { title: crumbs[0]?.label ?? SYSTEM_HOME.title, path: crumbs[0]?.to ?? SYSTEM_HOME.to };
  const toggle = (p: PanelId) => { setSearching(false); setQ(""); setPanel((cur) => (cur === p ? null : p)); };
  const white = panel !== null || searching;
  const ico = (on: boolean) => `grid size-[44px] shrink-0 place-items-center ${white ? (on ? "text-[#222]" : "text-[#9a9a9a] hover:text-[#555]") : "text-white hover:bg-white/10"}`;
  return (
    <header className="sticky top-0 z-30" data-ax-header>
      {white && <div aria-hidden onClick={close} className="fixed inset-0 -z-10 bg-white/80 backdrop-blur-[3px]" />}
      <div className={white ? "bg-white shadow-[0_1px_0_#e4e4e4]" : "bg-gradient-to-b from-[#4672a3] to-[#6a92bd] shadow-[0_1px_3px_rgba(0,0,0,.3)]"}>
        <div className={`flex h-[34px] items-center justify-between px-[18px] text-[15px] uppercase tracking-wide ${white ? "text-[#9a9a9a]" : "text-white"}`}>
          <span className="flex min-w-0 items-center gap-2">{SCHOOL.logo && <img src={SCHOOL.logo} alt="" className="h-[22px] w-auto max-w-[90px] object-contain" />}<span className="truncate">{SCHOOL.name}</span></span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" aria-label="Account menu" className="flex items-center gap-1.5 text-[15px] normal-case tracking-normal outline-none hover:underline">{user?.email}<ChevronDown className="size-3.5 fill-current" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[200px] rounded-none text-[14px]">
              <DropdownMenuItem asChild><Link to="/teacher">Faculty and Staff Portal</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/student">Student Portal</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => { logout(); nav({ to: "/", replace: true }); }}>Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex h-[54px] items-center gap-1 px-[14px] pb-1.5">
          <Tip label="Launchpad"><button type="button" onClick={() => toggle("rocket")} aria-label="Homepages (Rocket Ship)" className={ico(panel === "rocket")}><Rocket className="size-[28px] fill-current" /></button></Tip>
          <button type="button" onClick={() => toggle("favorites")} aria-label="Favorites" title="Favorites" className={ico(panel === "favorites")}><Star className="size-[28px] fill-current" /></button>
          <div role="search" onClick={() => { setPanel(null); setSearching(true); }} className={`relative ml-1 flex h-[40px] min-w-0 flex-1 items-stretch rounded-[3px] border ${white ? "border-[#c9c9c9] bg-white text-[#222]" : "cursor-text border-white/40 bg-white/15 text-white"}`}>
            <button type="button" onClick={(e) => { e.stopPropagation(); if (searching) close(); else { setPanel(null); setSearching(true); } }} aria-label="Search Axiom" className={`grid w-[46px] shrink-0 place-items-center border-r ${white ? "border-[#d6d6d6]" : "border-white/40"}`}><Search className="size-[22px]" strokeWidth={2.6} /></button>
            {searching ? (
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} role="combobox" aria-expanded={shown.length > 0} aria-controls="axiom-suggestions" aria-label="Search homepages, workspaces, queries and people"
                onKeyDown={(e) => { if (e.key === "Escape") close(); else if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(i + 1, shown.length - 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); } else if (e.key === "Enter" && shown[at]) { e.preventDefault(); go(shown[at].dest); } }}
                className="min-w-0 flex-1 bg-transparent px-3 text-[20px] outline-none" />
            ) : panel ? <div className="flex-1" /> : (
              <div className="flex min-w-0 flex-1 items-center text-[18px] leading-none">
                {home && <AppLink href={home.path} title={`Back to ${home.title}`} className="relative z-[1] -mr-3 flex h-full shrink-0 items-center bg-white/25 pl-4 pr-7 font-semibold [clip-path:polygon(0_0,calc(100%-12px)_0,100%_50%,calc(100%-12px)_100%,0_100%)] hover:bg-white/35">{home.title}</AppLink>}
                {home ? <span className="truncate pl-5 font-light" aria-current="page">{title}</span> : <span aria-current="page" className="flex h-full items-center bg-white/25 pl-4 pr-7 font-semibold [clip-path:polygon(0_0,calc(100%-12px)_0,100%_50%,calc(100%-12px)_100%,0_100%)]">{title}</span>}
                {searched && <span className="truncate pl-4 font-semibold">{searched}</span>}
              </div>)}
            {!white && <><div onClick={(e) => e.stopPropagation()} className="flex shrink-0 items-center gap-2 px-2">{actions}</div><div onClick={(e) => e.stopPropagation()} className="flex shrink-0 items-stretch">{recordMenu ?? <ActionsMenu />}<OrganizeMenu title={title} /></div></>}
          </div>
          <Tip label="History"><button type="button" onClick={() => toggle("history")} aria-label="Recent history" className={ico(panel === "history")}><History className="size-[28px]" strokeWidth={2.4} /></button></Tip>
          <Tip label="Workspaces"><Link to="/admin/workspaces" aria-label="Workspaces" className={ico(false)}><LayoutGrid className="size-[28px] fill-current" /></Link></Tip>
          <a href="https://community.veracross.com" target="_blank" rel="noopener noreferrer" aria-label="Help" title="Help" className={ico(false)}><span className={`grid size-[27px] place-items-center rounded-full text-[19px] font-bold leading-none ${white ? "bg-[#9a9a9a] text-white" : "bg-white text-[#4f7aa8]"}`}>?</span></a>
        </div>
      </div>
      {white && (
        <div role="dialog" aria-label={searching ? "Search" : { rocket: "Launchpad", favorites: "Favorites", history: "History" }[panel ?? "rocket"]} className="absolute inset-x-0 top-full max-h-[calc(100vh-90px)] min-h-[200px] overflow-y-auto bg-white shadow-[0_10px_22px_rgba(0,0,0,.22)]">
          {panel === "rocket" && <RocketPanel close={close} />}
          {panel === "favorites" && <FavoritesPanel legacy={workspace.favorites} />}
          {panel === "history" && <HistoryPanel entries={workspace.history} />}
          {searching && (
            <div className={`relative pb-8 ${q.trim().length < 2 ? "min-h-[430px]" : "min-h-[200px]"}`} style={{ paddingLeft: LEFT + 10, paddingRight: RIGHT }}>
              {q.trim().length < 2 && <p className="mx-auto max-w-[760px] pt-[84px] text-center text-[44px] font-light leading-[1.2] text-[#cfcfcf]">search for homepages, workspaces, queries, and students/faculty/staff</p>}
              {q.trim().length >= 2 && (
                <>
                  <ul aria-label="Result types" className="absolute left-3 top-3 w-[110px] text-[13px] font-semibold uppercase tracking-wide text-[#9a9a9a]">
                    {(["ALL", ...tags] as const).map((t) => <li key={t}><button type="button" onClick={() => setOnly(t)} className={`block w-full px-2 py-2 text-left ${only === t ? "bg-[#f1f1f1] text-[#333]" : "hover:text-[#555]"}`}>{t}</button></li>)}
                  </ul>
                  <ul id="axiom-suggestions" role="listbox" className="pt-1">
                    {shown.map((h, i) => { const Icon = h.kind === "Workspace" ? LayoutGrid : HIT_ICON[h.kind]; return (
                      <li key={`${h.tag}${h.label}${i}`} role="option" aria-selected={i === at}>
                        <button type="button" onMouseEnter={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => go(h.dest)} className={`flex h-[40px] w-full items-center gap-4 px-3 text-left ${i === at ? "bg-[#4579b8] text-white" : "text-[#4c7bb2] hover:bg-[#f3f6fa]"}`}>
                          <span className={`flex w-[96px] shrink-0 items-center justify-center gap-1 rounded-[3px] px-2 py-1 text-[12px] font-bold uppercase tracking-wide ${i === at ? "bg-white/90 " : "bg-[#e8edf2] "}${i === at ? "text-[#4a6f9a]" : "text-[#5d7899]"}`}><Icon className="hidden size-3" />{h.tag}</span>
                          <span className="min-w-0 truncate text-[20px]">{h.label}</span>
                          <span className={`shrink-0 truncate text-[16px] italic ${i === at ? "text-white/80" : "text-[#a0a0a0]"}`}>{h.hint}</span>
                        </button>
                      </li>); })}
                    {!shown.length && <li className="px-3 py-3 text-[16px] text-[#999]">Nothing matches. Try a name, a homepage or a link.</li>}
                  </ul>
                </>)}
            </div>)}
        </div>)}
    </header>
  );
}

export function HomepageAnchor({ h, className, onClick, children }: { h: Homepage; className?: string; onClick?: () => void; children: ReactNode }) {
  return h.id === "system" ? <Link to="/admin" className={className} onClick={onClick}>{children}</Link> : <Link to="/admin/home/$pageId" params={{ pageId: h.id }} className={className} onClick={onClick}>{children}</Link>;
}

/** The Launchpad: every homepage, under its group heading, lined up with the search field. */
function RocketPanel({ close }: { close: () => void }) {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const groups = homepagesByGroup();
  return (
    <div className="overflow-hidden pb-6 pt-1" style={{ paddingLeft: LEFT + 10, paddingRight: RIGHT }}>
      <div className="grid gap-x-[10px]" style={{ gridTemplateColumns: `repeat(${Math.max(groups.length, 1)}, minmax(0, 1fr))` }}>
        {groups.map((g) => (
          <div key={g.group} className="min-w-0">
            <h3 className="border-t-[3px] border-t-[#7391b6] bg-[#f4f4f4] px-2.5 py-1.5 text-[16px] text-[#8a8a8a]">{g.group}</h3>
            <ul>{g.pages.map((h) => { const here = h.id === "system" ? pathname === "/admin" || pathname === "/admin/" : pathname === `/admin/home/${h.id}`; return <li key={h.id}><HomepageAnchor h={h} onClick={close} className={`block px-2.5 py-2 text-[16px] leading-[22px] ${here ? "bg-[#587fae] text-white" : "text-[#4f7fb5] hover:bg-[#f3f6fa]"}`}>{h.title}</HomepageAnchor></li>; })}</ul>
          </div>))}
      </div>
    </div>
  );
}

const rowCls = "flex min-h-[42px] items-center gap-4 border-b border-[#ececec] px-3 text-[20px] text-[#4c7bb2] hover:bg-[#f3f6fa]";
/** A ring that fills a little: empty for homepages, orange for records, blue for query results. */
function Ring({ tag }: { tag: Tag }) {
  const color = tag === "RECORD" ? "#ec9b4a" : tag === "RESULTS" ? "#4a82c4" : "";
  return <span aria-hidden className="size-[17px] shrink-0 rounded-full border border-[#b5b5b5]" style={color ? { background: `conic-gradient(${color} 0 72%, transparent 0)`, borderColor: color } : undefined} />;
}
function HistoryPanel({ entries }: { entries: { title: string; path: string; at?: number }[] }) {
  const now = Date.now();
  return (
    <div className="pb-5 pt-1" style={{ paddingLeft: LEFT + 10, paddingRight: RIGHT }}>
      {entries.map((e) => { const tag = historyLabel(e.path); return (
        <AppLink key={e.path} href={e.path} className={rowCls}>
          <span className={`w-[96px] shrink-0 rounded-[3px] bg-[#f0f0f0] px-2 py-1 text-center text-[12px] font-bold uppercase tracking-wide ${TAG_COLOR[tag]}`}>{tag}</span>
          <span className="min-w-0 flex-1 truncate">{e.title}</span>
          <span className="shrink-0 text-[16px] italic text-[#a3a3a3]">{timeAgo(e.at, now)}</span><Ring tag={tag} />
        </AppLink>); })}
      {!entries.length && <p className="px-3 py-8 text-[16px] text-[#999]">No recent screens.</p>}
    </div>
  );
}
function FavoritesPanel({ legacy }: { legacy: { title: string; path: string }[] }) {
  const ws = useWorkspaces();
  const fav = favoritesOf(ws.all, ws.uid);
  const rows = [
    ...legacy.map((e) => ({ id: e.path, title: e.title, path: e.path, where: "Starred Pages" })),
    ...fav.personal.flatMap((g) => g.items.map((i) => ({ id: i.id, title: i.title, path: i.path, where: g.workspace.name }))),
    ...fav.shared.flatMap((g) => g.items.map((i) => ({ id: i.id, title: i.title, path: i.path, where: g.workspace.name }))),
  ];
  return (
    <div className="pb-5 pt-1" style={{ paddingLeft: LEFT + 10, paddingRight: RIGHT }}>
      {rows.map((r) => <AppLink key={r.id} href={r.path} className={rowCls}><Star className="size-4 shrink-0 fill-[#e9b949] text-[#e9b949]" /><span className="min-w-0 flex-1 truncate">{r.title}</span><span className="shrink-0 text-[16px] italic text-[#a3a3a3]">{r.where}</span></AppLink>)}
      {!rows.length && <p className="px-3 py-8 text-[16px] text-[#999]">No favorites yet. Use the + button on any screen and turn on Favorite.</p>}
    </div>
  );
}
