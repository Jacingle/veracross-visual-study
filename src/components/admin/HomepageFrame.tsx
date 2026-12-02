import { PageLoading } from "@/components/common/PageLoading";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AddHoverMenu } from "@/components/admin/AdminTools";
import { WorkspaceTile } from "@/components/admin/WorkspaceTile";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { homepageDest, homepagesByGroup, type Homepage } from "@/lib/admin-homepages";
import { useWorkspaces } from "@/lib/use-workspaces";
import { childrenOf, sharedId } from "@/lib/workspaces";

/** The picture behind a homepage's title: a soft sunset sky. */
const SKY = "radial-gradient(ellipse 38% 90% at 18% 118%, rgba(255,214,172,.9), transparent 70%), radial-gradient(ellipse 30% 80% at 72% 112%, rgba(238,166,150,.75), transparent 70%), radial-gradient(ellipse 45% 70% at 48% 20%, rgba(255,255,255,.4), transparent 70%), linear-gradient(180deg,#6d9bcd 0%,#a6c2dd 58%,#dcc6ba 100%)";

/** A homepage the way Axiom shows it: sky banner with the page's name, the Homepage / Shared Workspace tabs with Add and Related Pages on the right, then the page. */
export function HomepageFrame({ page, children }: { page: Homepage; children: ReactNode }) {
  const [tab, setTab] = useState<"home" | "shared">("home");
  const tabCls = (on: boolean) => `h-full border-r border-[#e6e6e6] px-6 text-[18px] ${on ? "font-bold text-[#222]" : "text-[#333] hover:bg-[#f7f7f7]"}`;
  return (
    <>
      <div aria-label={`${page.title} banner`} className="h-[66px] overflow-hidden px-[22px]" style={{ background: SKY }}>
        <h1 className="pt-[3px] text-[46px] font-light leading-[60px] tracking-tight text-white/95">{page.title}</h1>
      </div>
      <div className="flex h-[48px] items-center justify-between border-b border-[#e3e3e3] bg-white text-[17px]">
        <div role="tablist" aria-label="Homepage views" className="flex h-full">
          <button role="tab" type="button" aria-selected={tab === "home"} onClick={() => setTab("home")} className={tabCls(tab === "home")}>Homepage</button>
          <button role="tab" type="button" aria-selected={tab === "shared"} onClick={() => setTab("shared")} className={tabCls(tab === "shared")}>Shared Workspace</button>
        </div>
        <div className="flex items-center gap-7 pr-5">
          <AddHoverMenu plain />
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" className="flex items-center gap-1 text-[17px] text-[#6b6b6b] outline-none hover:text-[#333]">Related Pages<ChevronDown className="size-4 fill-current" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[240px] rounded-none">
              {homepagesByGroup().map((g) => <div key={g.group}><DropdownMenuLabel className="text-[11px] uppercase text-muted-foreground">{g.group}</DropdownMenuLabel>{g.pages.filter((h) => h.id !== page.id).map((h) => <DropdownMenuItem key={h.id} asChild><Link {...homepageDest(h)}>{h.title}</Link></DropdownMenuItem>)}</div>)}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="relative bg-[#ececec]"><PageLoading />{tab === "home" ? children : <SharedWorkspace page={page} />}</div>
    </>
  );
}

/** The homepage's shared workspace: the sub-workspaces and the saved bookmarks and reports everyone on the team sees. */
function SharedWorkspace({ page }: { page: Homepage }) {
  const ws = useWorkspaces();
  const root = ws.all.find((w) => w.id === sharedId(page.id));
  const subs = root ? childrenOf(ws.all, root.id) : [];
  return (
    <section aria-label="Shared Workspace" className="min-h-[420px] p-[18px]">
      <div className="grid gap-[14px] sm:grid-cols-2 lg:grid-cols-4">
        {subs.map((w) => <WorkspaceTile key={w.id} head={`${w.items.length} ${w.items.length === 1 ? "Item" : "Items"}`} href="/admin/workspaces">{w.name}</WorkspaceTile>)}
        {root?.items.map((i) => <WorkspaceTile key={i.id} head={i.kind === "report" ? "Report" : "Bookmark"} href={i.path}>{i.title}</WorkspaceTile>)}
      </div>
      {!subs.length && !root?.items.length && <p className="text-[16px] text-[#8a8a8a]">Nothing is shared here yet. Use the + button on any screen to save it to this workspace.</p>}
    </section>
  );
}
