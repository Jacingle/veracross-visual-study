import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { Check, FileText, Link2, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { BrowseIcon, LibraryIcon, MigrateIcon } from "@/components/portal/LibraryIcons";
import { PortalShell } from "@/components/portal/PortalShell";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pageHead } from "@/lib/head";
import { migrateClass } from "@/lib/lesson-plans";
import { cleanUrl, collectionsOf, itemsIn, MAX_FILE_BYTES, newLibraryId, removeCollection, sizeText, validateName, type LibraryRecord } from "@/lib/library";
import { isoDay, useMySections, useSchool } from "@/lib/school-store";
import { classCode, courseTitle } from "@/lib/sis-data";

const TABS = [
  { id: "library", label: "Library", icon: LibraryIcon, size: "size-[20px]" },
  { id: "browse", label: "Browse", icon: BrowseIcon, size: "size-[20px]" },
  { id: "setup", label: "Setup Classes>", icon: MigrateIcon, size: "" },
] as const;

export const Route = createFileRoute("/teacher/library")({
  validateSearch: z.object({ tab: z.enum(["library", "browse", "setup"]).optional(), collection: z.string().optional() }),
  head: () => pageHead("Library", "Your assignments, lesson plans and pages, and the class migrator."),
  component: Library,
});

function Library() {
  const tab = Route.useSearch().tab ?? "library";
  return (
    <PortalShell portal="teacher" area="teacher" maxWidth={930}>
      <div className="flex h-[66px] items-stretch border-b border-[#e3e3e3] bg-[#f6f6f6]">
        <h1 className="flex-1 self-center px-[21px] text-[22px] font-light leading-8 text-[#434443]">Library</h1>
        {TABS.map(({ id, label, icon: Icon }) => (
          <Link key={id} to="/teacher/library" search={{ tab: id }} aria-current={tab === id ? "page" : undefined}
            className={`flex w-[124px] flex-col items-center justify-center gap-[6px] border-l border-[#e6e6e6] text-[12px] leading-4 ${tab === id ? "-mb-px bg-background text-[#4a9df0]" : "text-[#8a8a8a] hover:text-[#555]"}`}>
            <Icon className={id === "setup" ? "" : "text-current"} />{label}
          </Link>
        ))}
      </div>
      {tab === "setup" ? <Migrator /> : tab === "browse" ? <Items browse /> : <MyLibrary />}
    </PortalShell>
  );
}

const green = "inline-flex h-[23px] items-center gap-[5px] rounded-[2px] bg-[#429a4b] px-[8px] text-[12px] font-semibold text-white hover:brightness-110";
const iconBtn = "grid size-[22px] place-items-center text-[#b7b7b7] hover:text-[#666]";

/** The Library tab: personal collections of files and links. */
function MyLibrary() {
  const { library = [], update, user } = useSchool();
  const owner = user?.personId ?? "";
  const nav = Route.useNavigate();
  const openId = Route.useSearch().collection;
  const cols = collectionsOf(library, owner);
  const open = cols.find((c) => c.id === openId);
  const here = itemsIn(library, owner, open?.id);
  const [dlg, setDlg] = useState<"collection" | "link" | "rename" | "delete" | null>(null);
  const [name, setName] = useState(""); const [url, setUrl] = useState("");
  const [target, setTarget] = useState<string | undefined>();
  const at = () => isoDay(new Date());
  const add = (r: LibraryRecord) => update((s) => ({ ...s, library: [...(s.library ?? []), r] }));
  const close = () => { setDlg(null); setName(""); setUrl(""); setTarget(undefined); };
  const saveCollection = () => {
    const err = validateName(library, "collection", name, owner, dlg === "rename" ? target : undefined);
    if (err) { toast.error(err); return; }
    if (dlg === "rename") update((s) => ({ ...s, library: (s.library ?? []).map((r) => (r.id === target && r.kind === "collection" ? { ...r, name: name.trim() } : r)) }));
    else add({ id: newLibraryId(), ownerId: owner, kind: "collection", name: name.trim(), at: at() });
    close();
  };
  const saveLink = () => {
    const err = validateName(library, "link", name, owner); const u = cleanUrl(url);
    if (err) { toast.error(err); return; }
    if ("error" in u) { toast.error(u.error); return; }
    add({ id: newLibraryId(), ownerId: owner, kind: "link", name: name.trim(), url: u.url, ...(open ? { collectionId: open.id } : {}), at: at() });
    close();
  };
  const upload = async (files: FileList | null) => {
    for (const f of Array.from(files ?? [])) {
      if (f.size > MAX_FILE_BYTES) { toast.error(`${f.name} is over ${sizeText(MAX_FILE_BYTES)}. Add large files as a link instead.`); continue; }
      const data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error("read")); r.readAsDataURL(f); }).catch(() => "");
      if (!data) { toast.error(`${f.name} could not be read.`); continue; }
      add({ id: newLibraryId(), ownerId: owner, kind: "file", name: f.name.slice(0, 80), mime: f.type || "application/octet-stream", size: f.size, data, ...(open ? { collectionId: open.id } : {}), at: at() });
    }
    toast.success("Added to your library");
  };
  const buttons = (
    <div className="mt-[8px] flex gap-[4px]">
      <button type="button" onClick={() => setDlg("collection")} className={green}><Plus className="size-[12px]" strokeWidth={3} />Add Collection</button>
      <label className={`${green} cursor-pointer`}><FileText className="size-[12px]" fill="currentColor" />Upload Files<input type="file" multiple className="sr-only" aria-label="Upload files" onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} /></label>
      <button type="button" onClick={() => setDlg("link")} className={green}><Link2 className="size-[12px]" strokeWidth={3} />Add Links</button>
    </div>
  );
  const row = (key: string, body: React.ReactNode, actions: React.ReactNode) => (
    <div key={key} className="flex h-[34px] items-center border-l-[3px] border-l-[#d1d1d1] bg-[#f6f6f6] pl-[13px] pr-[12px]"><div className="min-w-0 flex-1 truncate text-[17px] text-[#3a85d0]">{body}</div><div className="flex gap-[6px]">{actions}</div></div>
  );
  return (
    <div className="min-h-[560px] px-[16px] pb-12 pt-[16px]">
      {open && <button type="button" onClick={() => nav({ search: { tab: "library" } })} className="mb-1 text-[13px] text-[#3a85d0] hover:underline">‹ My Library</button>}
      <h2 className="text-[20px] font-bold leading-[26px] text-black">{open ? open.name : "My Library"}</h2>
      {buttons}
      {!open && <>
        <h3 className="mt-[17px] text-[14.5px] leading-5 text-[#393938]">Personal Collections</h3>
        <div className="mt-[10px] grid grid-cols-2 gap-x-[22px] gap-y-[10.5px]">
          {cols.map((c) => row(c.id, <button type="button" onClick={() => nav({ search: { tab: "library", collection: c.id } })} className="hover:underline">{c.name}</button>,
            <><button type="button" aria-label={`Rename ${c.name}`} onClick={() => { setTarget(c.id); setName(c.name); setDlg("rename"); }} className={iconBtn}><Pencil className="size-[13px]" fill="currentColor" /></button>
              <button type="button" aria-label={`Delete ${c.name}`} onClick={() => { setTarget(c.id); setDlg("delete"); }} className={iconBtn}><Trash2 className="size-[13px]" fill="currentColor" /></button></>))}
        </div>
        {!cols.length && <p className="mt-3 text-[13px] text-[#999]">No collections yet. Choose Add Collection to make one.</p>}
      </>}
      {(open || here.length > 0) && <>
        {!open && <h3 className="mt-[22px] text-[14.5px] leading-5 text-[#393938]">Files and Links</h3>}
        <div className={`${open ? "mt-[18px]" : "mt-[10px]"} grid gap-y-[10.5px]`}>
          {here.map((r) => row(r.id, r.kind === "link" ? <a href={r.url} target="_blank" rel="noreferrer noopener" className="hover:underline">{r.name}</a> : <a href={r.data} download={r.name} className="hover:underline">{r.name} <span className="text-[12px] text-[#999]">{sizeText(r.size)}</span></a>,
            <button type="button" aria-label={`Delete ${r.name}`} onClick={() => update((s) => ({ ...s, library: (s.library ?? []).filter((x) => x.id !== r.id) }))} className={iconBtn}><Trash2 className="size-[13px]" fill="currentColor" /></button>))}
        </div>
        {open && !here.length && <p className="mt-3 text-[13px] text-[#999]">Nothing in this collection yet.</p>}
      </>}
      <Dialog open={dlg === "collection" || dlg === "rename"} onOpenChange={(v) => !v && close()}>
        <DialogContent className="max-w-[400px]"><DialogHeader><DialogTitle>{dlg === "rename" ? "Rename Collection" : "Add Collection"}</DialogTitle><DialogDescription>Collections keep related files and links together.</DialogDescription></DialogHeader>
          <input aria-label="Collection name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveCollection()} className="h-9 w-full border border-[#ccc] px-2 text-[14px]" />
          <DialogFooter><button type="button" onClick={close} className="h-9 border border-[#ccc] px-4 text-[13px]">Cancel</button><button type="button" onClick={saveCollection} className="h-9 bg-[#429a4b] px-4 text-[13px] text-white">Save</button></DialogFooter></DialogContent>
      </Dialog>
      <Dialog open={dlg === "link"} onOpenChange={(v) => !v && close()}>
        <DialogContent className="max-w-[420px]"><DialogHeader><DialogTitle>Add Link</DialogTitle><DialogDescription>{open ? `Added to ${open.name}.` : "Added to your library."}</DialogDescription></DialogHeader>
          <input aria-label="Link title" placeholder="Title" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-9 w-full border border-[#ccc] px-2 text-[14px]" />
          <input aria-label="Web address" placeholder="Web address" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveLink()} className="h-9 w-full border border-[#ccc] px-2 text-[14px]" />
          <DialogFooter><button type="button" onClick={close} className="h-9 border border-[#ccc] px-4 text-[13px]">Cancel</button><button type="button" onClick={saveLink} className="h-9 bg-[#429a4b] px-4 text-[13px] text-white">Add Link</button></DialogFooter></DialogContent>
      </Dialog>
      <Dialog open={dlg === "delete"} onOpenChange={(v) => !v && close()}>
        <DialogContent className="max-w-[400px]"><DialogHeader><DialogTitle>Delete this collection?</DialogTitle><DialogDescription>Its files and links are deleted with it.</DialogDescription></DialogHeader>
          <DialogFooter><button type="button" onClick={close} className="h-9 border border-[#ccc] px-4 text-[13px]">Cancel</button><button type="button" onClick={() => { update((s) => ({ ...s, library: removeCollection(s.library ?? [], target ?? "") })); close(); }} className="h-9 bg-destructive px-4 text-[13px] text-white">Delete</button></DialogFooter></DialogContent>
      </Dialog>
    </div>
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
