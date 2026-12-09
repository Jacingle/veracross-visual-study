import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Check, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { BrowseIcon, LibraryIcon, MigrateIcon } from "@/components/portal/LibraryIcons";
import { PortalShell } from "@/components/portal/PortalShell";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pageHead } from "@/lib/head";
import { migrateClass } from "@/lib/lesson-plans";
import { isoDay, useMySections, useSchool } from "@/lib/school-store";
import { classCode, courseTitle } from "@/lib/sis-data";

const TABS = [
  { id: "library", label: "Library", icon: LibraryIcon, size: "size-[20px]" },
  { id: "browse", label: "Browse", icon: BrowseIcon, size: "size-[20px]" },
  { id: "setup", label: "Setup Classes>", icon: MigrateIcon, size: "" },
] as const;

export const Route = createFileRoute("/teacher/library")({
  validateSearch: z.object({ tab: z.enum(["library", "browse", "setup"]).optional() }),
  head: () => pageHead("Library", "Your assignments, lesson plans and pages, and the class migrator."),
  component: Library,
});

function Library() {
  const tab = Route.useSearch().tab ?? "library";
  return (
    <PortalShell portal="teacher" area="teacher">
      <div className="flex h-[70px] items-stretch border-b border-[#e3e3e3] bg-[#f5f5f5]">
        <h1 className="flex-1 self-center px-[21px] text-[24px] font-light leading-8 text-foreground">Library</h1>
        {TABS.map(({ id, label, icon: Icon }) => (
          <Link key={id} to="/teacher/library" search={{ tab: id }} aria-current={tab === id ? "page" : undefined}
            className={`flex w-[134px] flex-col items-center justify-center gap-[6px] border-l border-[#e6e6e6] text-[12.5px] leading-4 ${tab === id ? "-mb-px bg-background text-[#4a9df0]" : "text-[#8a8a8a] hover:text-[#555]"}`}>
            <Icon className={id === "setup" ? "" : "text-current"} />{label}
          </Link>
        ))}
      </div>
      {tab === "setup" ? <Migrator /> : <Items browse={tab === "browse"} />}
    </PortalShell>
  );
}

/** What a teacher has made: assignments and lesson plans. Browse looks across all of their classes with filters. */
function Items({ browse }: { browse: boolean }) {
  const { custom, lessonPlans } = useSchool();
  const mine = useMySections();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [cls, setCls] = useState("all");
  const rows = useMemo(() => {
    const ids = new Set(mine.map((c) => c.id));
    const all = [
      ...custom.filter((a) => ids.has(a.courseId)).map((a) => ({ id: a.id, type: "Assignment", title: a.title, courseId: a.courseId, date: a.due })),
      ...(lessonPlans ?? []).filter((p) => ids.has(p.courseId)).map((p) => ({ id: p.id, type: "Lesson Plan", title: p.title || "(no title)", courseId: p.courseId, date: p.date })),
    ];
    return all.filter((r) => (kind === "all" || r.type === kind) && (cls === "all" || r.courseId === cls) && r.title.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.date.localeCompare(a.date));
  }, [custom, lessonPlans, mine, q, kind, cls]);
  const sel = "h-8 border border-[#ddd] bg-background px-2 text-[13px]";
  return (
    <div className="px-[22px] pb-12 pt-[20px]">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input aria-label="Search the library" value={q} onChange={(e) => setQ(e.target.value)} placeholder={browse ? "Search all of my classes" : "Search my library"} className={`${sel} w-[260px]`} />
        {browse && <>
          <select aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value)} className={sel}><option value="all">All types</option><option>Assignment</option><option>Lesson Plan</option></select>
          <select aria-label="Class" value={cls} onChange={(e) => setCls(e.target.value)} className={sel}><option value="all">All classes</option>{mine.map((c) => <option key={c.id} value={c.id}>{classCode(c.id)}: {courseTitle(c)}</option>)}</select>
        </>}
      </div>
      <table className="w-full border-collapse text-[14px]">
        <thead><tr className="border-b border-dotted border-[#bbb] text-left text-[15px] font-bold"><th className="px-3 py-2">Title</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Class</th><th className="px-3 py-2 text-right">Date</th></tr></thead>
        <tbody>{rows.map((r, i) => {
          const c = mine.find((x) => x.id === r.courseId);
          return <tr key={r.id} className={i % 2 ? "bg-[#f0f0f0]" : ""}><td className="px-3 py-3">{r.title}</td><td className="px-3 py-3">{r.type}</td><td className="px-3 py-3">{c ? `${classCode(c.id)}: ${courseTitle(c)}` : r.courseId}</td><td className="px-3 py-3 text-right">{format(parseISO(r.date), "MMM dd, yyyy")}</td></tr>;
        })}</tbody>
      </table>
      {!rows.length && <p className="py-16 text-center text-[22px] font-light text-[#aaa]">No results</p>}
    </div>
  );
}

function Migrator() {
  const { migrations, update, user, sections } = useSchool();
  const mine = useMySections();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const name = (id: string) => { const c = sections.find((x) => x.id === id); return c ? `${classCode(c.id)}: ${courseTitle(c)}` : id; };
  const list = (migrations ?? []).filter((m) => mine.some((c) => c.id === m.from || c.id === m.to)).slice().reverse();
  const go = () => {
    if (!from || !to || from === to) { toast.error("Choose two different classes"); return; }
    let counts = { assignments: 0, lessonPlans: 0, pages: 0 };
    update((s) => { const r = migrateClass(s, from, to, user?.personId ?? "", isoDay(new Date())); counts = r.counts; return r.next; });
    toast.success(`Copied ${counts.assignments} assignment${counts.assignments === 1 ? "" : "s"}, ${counts.lessonPlans} lesson plan${counts.lessonPlans === 1 ? "" : "s"} and the pages to ${name(to)}`);
    setOpen(false); setFrom(""); setTo("");
  };
  return (
    <div className="pb-16">
      <div className="grid grid-cols-[minmax(0,1fr)_463px] gap-[19px] px-[11px] pt-[15px]">
        <div>
          <h2 className="flex items-center gap-2 text-[28px] font-light leading-[34px] text-[#333]"><MigrateIcon size={28} className="text-black" />Class Migrator</h2>
          <div className="mt-[56px] text-center">
            <button type="button" onClick={() => setOpen(true)} className="h-[42px] w-[269px] rounded-[3px] border-b-[3px] border-b-[#1e56b0] bg-[#2f72d6] text-[16px] text-white hover:brightness-110">Start a New Migration <span className="text-[11px]">▶</span></button>
          </div>
        </div>
        <div className="rounded-[4px] border border-[#ddd] px-[11px] py-[10px] text-[13px] leading-[22px] text-black">
          <p>Class Migrations allow copying all class content from one class to another. The content that is copied includes:</p>
          <ul className="my-[9px] ml-[22px] space-y-0">{["Assignments", "Lesson Plans", "Pages"].map((x) => <li key={x} className="flex items-center gap-1.5"><Check className="size-[13px]" strokeWidth={4} />{x}</li>)}</ul>
          <p className="flex gap-1.5"><TriangleAlert className="mt-[3px] size-[15px] shrink-0 fill-[#f5b82e] stroke-white" /><span>For Pages, please note that any embedded photo galleries will be removed since photo galleries are <b>NOT</b> copied with the rest of the content.</span></p>
        </div>
      </div>
      <h3 className="mt-[44px] px-[22px] text-[22px] font-bold leading-8">Previous Migrations</h3>
      <div className="mt-[18px] max-w-[800px] px-[22px]">
        <table className="w-full border-collapse text-[14px] leading-5">
          <thead><tr className="border-b border-dotted border-[#bbb] text-left text-[15px] font-bold"><th className="px-[11px] py-[10px]">Source Class</th><th className="px-[11px] py-[10px]">Destination Class</th><th className="px-[11px] py-[10px] text-right">Migration Date</th></tr></thead>
          <tbody>{list.map((m, i) => <tr key={m.id} className={i % 2 ? "bg-[#f0f0f0]" : ""}><td className="px-[11px] py-[11.5px]">{name(m.from)}</td><td className="px-[11px] py-[11.5px]">{name(m.to)}</td><td className="px-[11px] py-[11.5px] text-right">{format(parseISO(m.at), "MMM dd, yyyy")}</td></tr>)}</tbody>
        </table>
        {!list.length && <p className="py-6 text-center text-[14px] text-[#999]">No migrations yet.</p>}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[460px]">
          <DialogHeader><DialogTitle>Start a New Migration</DialogTitle><DialogDescription>Copies all assignments, lesson plans and pages from one of your classes into another. Assignments come across unpublished.</DialogDescription></DialogHeader>
          <label className="block text-[13px]">Source class<select aria-label="Source class" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-9 w-full border border-[#ccc] bg-background px-2"><option value="">Choose a class</option>{mine.map((c) => <option key={c.id} value={c.id}>{name(c.id)}</option>)}</select></label>
          <label className="block text-[13px]">Destination class<select aria-label="Destination class" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 h-9 w-full border border-[#ccc] bg-background px-2"><option value="">Choose a class</option>{mine.filter((c) => c.id !== from).map((c) => <option key={c.id} value={c.id}>{name(c.id)}</option>)}</select></label>
          <p className="text-[12px] text-[#777]">Photo galleries embedded in pages are not copied.</p>
          <DialogFooter><button type="button" onClick={() => setOpen(false)} className="h-9 border border-[#ccc] px-4 text-[13px]">Cancel</button><button type="button" onClick={go} className="h-9 bg-[#2f72d6] px-4 text-[13px] text-white">Migrate</button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
