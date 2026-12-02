import { Link, useNavigate } from "@tanstack/react-router";
import { BookOpen, ChevronRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import { metrics, type HomeLink } from "@/lib/admin-homepages";
import { attention, DOCS, expanders, FIND_MAIN, FIND_MORE, TODAY_LINKS, type MainLink } from "@/lib/main-homepage";
import { useRecordWindow } from "@/lib/record-window";
import { useSchool } from "@/lib/school-store";

const card = "min-h-[470px] border border-[#dedede] border-t-[3px] border-t-[#5b7ea6] bg-white";
const cardHead = "flex h-[56px] items-center border-b border-[#e6e6e6] bg-[#f5f5f5] px-4 text-[22px] font-light text-[#555]";
const strong = "block text-[17px] font-semibold leading-[19px] text-[#587393] hover:underline";
const light = "block text-[17px] leading-[19px] text-[#8b8b8b] hover:underline";

/** The Main homepage: General (an expander for each area, then the Find links), Today (what needs attention) and Available Pages. */
export function MainHomepage() {
  const school = useSchool();
  const m = metrics(school);
  const nav = useNavigate();
  const openRecord = useRecordWindow();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const run = (a: "new-course" | "new-class" | "new-person") => { if (a === "new-course") openRecord("/admin/course/new"); else if (a === "new-class") openRecord("/admin/class/new"); else nav({ to: "/admin/users", search: { add: "user" } }); };
  const asLink = (l: MainLink, cls: string) => <Link key={`${l.to}${l.label}`} to={l.to} search={(l.search ?? {}) as never} className={`my-px ${cls}`}>{l.label}</Link>;
  const inner = (l: HomeLink) => "action" in l
    ? <button key={l.label} type="button" onClick={() => run(l.action)} className="block text-left text-[16px] leading-[22px] text-[#587393] hover:underline">{l.label}</button>
    : <Link key={`${l.to}${l.label}`} to={l.to} search={(l.search ?? {}) as never} className="block text-[16px] leading-[22px] text-[#587393] hover:underline">{l.label}</Link>;
  const expander = (title: string, body: React.ReactNode) => (
    <div key={title} className="mb-[3px]">
      <button type="button" aria-expanded={!!open[title]} onClick={() => setOpen((o) => ({ ...o, [title]: !o[title] }))} className="flex h-[38px] w-full items-center justify-between border-l-[5px] border-l-[#f3d27a] bg-[#fdf7de] px-3 text-left text-[19px] text-[#2f2f2f] hover:bg-[#fcf3d2]">{title}<ChevronRight className={`size-5 text-[#8d8d8d] transition-transform ${open[title] ? "rotate-90" : ""}`} strokeWidth={2.6} /></button>
      {open[title] && <div className="space-y-0.5 border-l-[5px] border-l-[#f3d27a]/50 bg-[#fffcf0] px-3 py-2">{body}</div>}
    </div>
  );
  const needs = attention(m);
  return (
    <div className="grid gap-[14px] p-[18px] md:grid-cols-3">
      <section aria-label="General" className={card}>
        <h2 className={cardHead}>General</h2>
        <div className="p-[7px]">
          <div className="mb-3">{expanders().map((e) => expander(e.title, e.links.map(inner)))}</div>
          <div className="space-y-px px-1">
            {FIND_MAIN.map((l) => asLink(l, strong))}
            <div className="h-1.5" />
            {FIND_MORE.map((l) => asLink(l, light))}
          </div>
        </div>
      </section>
      <section aria-label="Today" className={card}>
        <h2 className={cardHead}>Today</h2>
        <div className="p-[7px]">
          <div className="mb-4">{expander("Administrator", TODAY_LINKS.map((l) => <Link key={l.label} to={l.to} className="block text-[16px] leading-[22px] text-[#587393] hover:underline">{l.label}</Link>))}</div>
          <div className="px-1">
            <h3 className="mb-1 text-[19px] font-semibold leading-6 text-[#111]">Needs Attention</h3>
            {needs.map((c) => <Link key={c.label} to={c.to} search={(c.search ?? {}) as never} className="my-px block text-[17px] leading-[22px] text-[#8a52c4] hover:underline">{c.label} ({c.count})</Link>)}
            {!needs.length && <p className="text-[16px] text-[#9a9a9a]">Nothing needs attention right now.</p>}
          </div>
        </div>
      </section>
      <section aria-label="Available Pages" className={card}>
        <h2 className={cardHead}>Available Pages</h2>
        <div className="p-[14px]"><a href={DOCS.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[17px] text-[#587393] hover:underline"><BookOpen className="size-4 fill-[#587393]/20" />{DOCS.label}<ExternalLink className="size-3.5" /></a></div>
      </section>
    </div>
  );
}
