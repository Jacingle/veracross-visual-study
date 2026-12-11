import { createFileRoute } from "@tanstack/react-router";
import { Check, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AxiomShell } from "@/components/admin/AxiomShell";
import { AxEmpty, AxFooter, axTd, axTh } from "@/components/admin/AxiomDetail";
import { enrollmentPeople, validateClassRecord } from "@/lib/class-records";
import { pageHead } from "@/lib/head";
import { blockMeetings } from "@/lib/scheduling";
import { useRooms } from "@/lib/use-rooms";
import { useSchool, yearLabel, type Section } from "@/lib/school-store";
import { classStatus, schoolYears, yearStartFor } from "@/lib/terms";

export const Route = createFileRoute("/admin/section-info")({
  head: () => pageHead("Axiom · Set Section Info", "Set the teacher, room and block of many class sections from one list."),
  component: SectionInfo,
});

const cell = "h-[30px] w-full min-w-0 border border-transparent bg-transparent px-2 text-[15px] outline-none hover:border-vc-line focus:border-vc-link focus:bg-background";

type Person = { id: string; name: string };

/** Type a few letters, pick from the matches. Enter picks the highlighted one, Escape cancels, an empty box clears the teacher. */
function TeacherCell({ value, options, onPick }: { value: string; options: Person[]; onPick: (id: string) => void }) {
  const current = options.find((o) => o.id === value)?.name ?? "";
  const [editing, setEditing] = useState(false);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const needle = q.trim().toLowerCase();
  // Right after opening, the box holds the current name: show everyone. Once typing, show only the matches.
  const listAll = !needle || q.trim() === current;
  const pool = listAll ? options : options.filter((o) => o.name.toLowerCase().includes(needle));
  const rows = all ? pool : pool.slice(0, 5);
  useEffect(() => { if (editing) input.current?.select(); }, [editing]);
  const open = () => { setQ(current); setAll(false); setActive(0); setEditing(true); };
  const close = () => setEditing(false);
  const pick = (id: string) => { close(); if (id !== value) onPick(id); };
  if (!editing) return <button type="button" onClick={open} className={`${cell} truncate text-left`}>{current || <span className="text-vc-gray">None</span>}</button>;
  const mark = (name: string) => {
    const i = !listAll ? name.toLowerCase().indexOf(needle) : -1;
    return i < 0 ? name : <>{name.slice(0, i)}<mark className="bg-[#f0b34a] text-inherit">{name.slice(i, i + needle.length)}</mark>{name.slice(i + needle.length)}</>;
  };
  return (
    <div className="relative">
      <div className="flex items-center">
        <input ref={input} aria-label="Teacher" role="combobox" aria-expanded value={q} autoComplete="off" onChange={(e) => { setQ(e.target.value); setActive(0); setAll(false); }}
          onBlur={close}
          onKeyDown={(e) => {
            if (e.key === "Escape") { e.preventDefault(); close(); }
            else if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, rows.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
            else if (e.key === "Enter") { e.preventDefault(); if (!q.trim()) pick(""); else if (rows[active]) pick(rows[active]!.id); }
          }}
          className="h-[30px] min-w-0 flex-1 border border-vc-link bg-background px-2 text-[15px] shadow-[0_0_4px_rgba(0,140,220,0.5)] outline-none" />
        <button type="button" aria-label="Show all teachers" onMouseDown={(e) => { e.preventDefault(); setAll(true); setQ(""); input.current?.focus(); }} className="grid size-[30px] place-items-center text-vc-gray hover:text-foreground"><Search className="size-[18px]" /></button>
      </div>
      <div className="absolute left-0 right-0 top-[31px] z-20 border border-vc-line bg-background shadow-md" onMouseDown={(e) => e.preventDefault()}>
        <ul role="listbox" className={all ? "max-h-[260px] overflow-y-auto" : ""}>
          {rows.map((o, i) => <li key={o.id} role="option" aria-selected={i === active}><button type="button" onClick={() => pick(o.id)} onMouseEnter={() => setActive(i)} className={`block w-full px-3 py-2 text-left text-[15px] ${i === active ? "bg-[#ececec]" : ""}`}>{mark(o.name)}</button></li>)}
          {!rows.length && <li className="px-3 py-2 text-[14px] text-vc-gray">No matching teachers</li>}
        </ul>
        {!all && <button type="button" onClick={() => setAll(true)} className="block w-full border-t border-vc-line px-3 py-2 text-left text-[15px] text-vc-link-strong hover:underline">{listAll ? `Show all ${options.length}` : `Show matches (${pool.length})`}</button>}
      </div>
    </div>
  );
}

function SectionInfo() {
  const { sections, courses, users, schedulingSets, update } = useSchool();
  const { rooms } = useRooms();
  const teachers = useMemo<Person[]>(() => enrollmentPeople(users, "teacher").map((u) => ({ id: u.personId, name: `${u.last}, ${u.preferred || u.first}` })), [users]);
  const nameOf = (id: string) => { const u = users.find((x) => x.personId === id); return u ? `${u.last}, ${u.preferred || u.first}` : ""; };
  const [showFilter, setShowFilter] = useState(false);
  const [q, setQ] = useState("");
  const [year, setYear] = useState(String(yearStartFor(new Date())));
  const [term, setTerm] = useState("all");
  const [status, setStatus] = useState("all");
  const [setPick, setSetPick] = useState("");
  const [saved, setSaved] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const years = useMemo(() => [...new Set([...schoolYears().map((y) => y.id), ...sections.map((c) => c.terms[0]?.split("-")[0] ?? "")].filter(Boolean))].sort(), [sections]);
  // Blocks come from one scheduling set: the one chosen in the filter, or the one covering the school year being shown.
  const defaultSet = useMemo(() => (schedulingSets.find((x) => year !== "all" && x.terms.some((t) => t.startsWith(`${year}-`))) ?? schedulingSets[0])?.id ?? "", [schedulingSets, year]);
  const blockSet = schedulingSets.find((x) => x.id === (setPick || defaultSet));
  const courseName = (c: Section) => courses.find((x) => x.id === c.courseNo)?.name ?? c.name;
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return sections
      .filter((c) => (year === "all" || c.terms[0]?.split("-")[0] === year) && (term === "all" || (term === "FY" ? c.terms.length === 2 : c.terms.length === 1 && c.terms[0]!.endsWith(term))) && (status === "all" || classStatus(c.terms) === status))
      .filter((c) => !n || `${courseName(c)} ${c.id} ${c.courseNo} ${c.section} ${nameOf(c.teacherIds[0] ?? "")} ${c.room} ${c.block}`.toLowerCase().includes(n))
      .sort((a, b) => courseName(a).localeCompare(courseName(b)) || a.courseNo.localeCompare(b.courseNo, "en", { numeric: true }) || a.section.localeCompare(b.section, "en", { numeric: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sections, courses, users, q, year, term, status]);

  /** One edit = one class. It is merged into the newest copy of the class, so it never overwrites someone else's change. */
  const apply = (c: Section, field: string, patch: Partial<Section>) => {
    const next = { ...c, ...patch };
    const error = validateClassRecord(next, users, c);
    if (error) { toast.error(error); return false; }
    if (next.published && ((patch.room !== undefined && !next.room && c.room) || (patch.block !== undefined && !next.block && c.block))) { toast.error("Set a block and room before publishing."); return false; }
    update((s) => ({ ...s, sections: s.sections.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }));
    setSaved(`${c.id}:${field}`); clearTimeout(timer.current); timer.current = setTimeout(() => setSaved(""), 1600);
    return true;
  };
  const setBlock = (c: Section, value: string) => {
    const set = blockSet;
    if (!set) { apply(c, "block", { block: value.trim() }); return; }
    const b = set.blocks.find((x) => x.id === value);
    if (!b) { apply(c, "block", { scheduleSetId: undefined, scheduleBlockId: undefined, block: "" }); return; }
    const ms = set.meetings ? blockMeetings(set, b.id) : [];
    apply(c, "block", { scheduleSetId: set.id, scheduleBlockId: b.id, block: b.name, days: set.meetings ? [...new Set(ms.map((m) => m.day))] : b.days, time: ms[0] ? `${ms[0].start}–${ms[0].end}` : `${b.start}–${b.end}` });
  };
  const setCode = (c: Section, v: string) => {
    const code = v.trim();
    if (code === c.courseNo) return;
    const course = courses.find((x) => x.id === code);
    if (!course) { toast.error(`There is no course with the code ${code || "(blank)"}.`); return; }
    if (sections.some((x) => x.id !== c.id && x.courseNo === code && x.section === c.section && x.terms[0]?.split("-")[0] === c.terms[0]?.split("-")[0])) { toast.error(`Course ${code} already has a class with identifier ${c.section} that year.`); return; }
    apply(c, "code", { courseNo: code, name: course.name });
  };
  const setSection = (c: Section, v: string) => {
    const section = v.trim();
    if (section === c.section) return;
    if (sections.some((x) => x.id !== c.id && x.courseNo === c.courseNo && x.section === section && x.terms[0]?.split("-")[0] === c.terms[0]?.split("-")[0])) { toast.error(`Course ${c.courseNo} already has a class with identifier ${section} that year.`); return; }
    apply(c, "section", { section });
  };
  const blockNames = useMemo(() => [...new Set(sections.map((c) => c.block).filter(Boolean))].sort(), [sections]);
  const Saved = ({ k }: { k: string }) => (saved === k ? <Check aria-label="Saved" className="ml-1 size-4 shrink-0 text-vc-success" /> : null);
  const filtered = year !== String(yearStartFor(new Date())) || term !== "all" || status !== "all";
  return (
    <AxiomShell title="Set Section Info" crumbs={[{ label: "Scheduling Sets" }]}>
      <div className="border border-vc-line bg-background">
        <div className="flex flex-wrap items-center gap-3 border-b border-vc-line px-3 py-2">
          <button type="button" onClick={() => setShowFilter((v) => !v)} aria-expanded={showFilter} className={`flex h-9 items-center gap-2 border px-4 text-[15px] text-[#2f8f5b] ${filtered ? "border-[#2f8f5b] bg-[#eef8f2]" : "border-[#2f8f5b]"}`}><SlidersHorizontal className="size-4" />Filter</button>
          <div className="relative w-[320px] max-w-full"><input aria-label="Find in this list" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find in this list" className="h-9 w-full border border-vc-line bg-background pl-3 pr-9 text-[15px] italic outline-none focus:border-vc-link" /><Search className="pointer-events-none absolute right-2.5 top-2 size-[18px]" /></div>
        </div>
        {showFilter && <div className="flex flex-wrap items-end gap-4 border-b border-vc-line bg-vc-panel px-3 py-2 text-[14px]">
          <label className="grid gap-1">School year<select aria-label="School year" value={year} onChange={(e) => setYear(e.target.value)} className="h-8 border border-vc-line bg-background px-2"><option value="all">All years</option>{years.map((y) => <option key={y} value={y}>{yearLabel(y)}</option>)}</select></label>
          <label className="grid gap-1">Terms<select aria-label="Terms" value={term} onChange={(e) => setTerm(e.target.value)} className="h-8 border border-vc-line bg-background px-2"><option value="all">All terms</option><option value="FY">Full year</option><option value="S1">Semester 1</option><option value="S2">Semester 2</option></select></label>
          <label className="grid gap-1">Status<select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 border border-vc-line bg-background px-2"><option value="all">Any status</option><option value="current">Current</option><option value="future">Future</option><option value="past">Past</option></select></label>
          <label className="grid gap-1">Scheduling set<select aria-label="Scheduling set" value={blockSet?.id ?? ""} onChange={(e) => setSetPick(e.target.value)} className="h-8 border border-vc-line bg-background px-2">{!schedulingSets.length && <option value="">None made yet</option>}{schedulingSets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <button type="button" onClick={() => { setYear(String(yearStartFor(new Date()))); setTerm("all"); setStatus("all"); setSetPick(""); }} className="pb-1.5 text-vc-link-strong hover:underline">Reset</button>
        </div>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] table-fixed border-collapse">
            <thead><tr><th className={`${axTh} w-[10%]`}>Course code</th><th className={`${axTh} w-[22%]`}>Course name</th><th className={`${axTh} w-[10%]`}>Identifier</th><th className={`${axTh} w-[21%]`}>Teacher</th><th className={`${axTh} w-[16%]`}>Building/Room</th><th className={`${axTh} w-[14%]`}>Block</th></tr></thead>
            <tbody>{rows.map((c) => {
              const known = rooms.some((r) => r.name === c.room);
              return (
                <tr key={c.id} className="bg-[#fafafa] hover:bg-vc-panel">
                  <td className={`${axTd} !p-0.5`}><div className="flex items-center"><input aria-label={`Course code for ${c.id}`} defaultValue={c.courseNo} key={`${c.id}:${c.courseNo}`} onBlur={(e) => { setCode(c, e.target.value); e.target.value = c.courseNo; }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cell} /><Saved k={`${c.id}:code`} /></div></td>
                  <td className={`${axTd} truncate bg-[#ececec]`}>{courseName(c)}</td>
                  <td className={`${axTd} !p-0.5`}><div className="flex items-center"><input aria-label={`Identifier for ${c.id}`} defaultValue={c.section} key={`${c.id}:${c.section}`} onBlur={(e) => { setSection(c, e.target.value); e.target.value = c.section; }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cell} /><Saved k={`${c.id}:section`} /></div></td>
                  <td className={`${axTd} !p-0.5`}><div className="flex items-center"><div className="min-w-0 flex-1"><TeacherCell value={c.teacherIds[0] ?? ""} options={teachers} onPick={(id) => apply(c, "teacher", { teacherIds: id ? [id] : [], teacherId: id })} /></div><Saved k={`${c.id}:teacher`} /></div></td>
                  <td className={`${axTd} !p-0.5`}><div className="flex items-center"><select aria-label={`Room for ${c.code}`} value={c.room} onChange={(e) => apply(c, "room", { room: e.target.value })} className={`${cell} appearance-none truncate`}><option value="">{"<None Specified>"}</option>{c.room && !known && <option value={c.room}>{c.room} (not in the room list)</option>}{rooms.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}</select><Saved k={`${c.id}:room`} /></div></td>
                  <td className={`${axTd} !p-0.5`}><div className="flex items-center">{blockSet
                    ? <select aria-label={`Block for ${c.code}`} value={c.scheduleSetId === blockSet.id ? c.scheduleBlockId ?? "" : ""} onChange={(e) => setBlock(c, e.target.value)} className={`${cell} appearance-none`}><option value="">{c.scheduleSetId === blockSet.id ? "—" : c.block || "—"}</option>{blockSet.blocks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
                    : <input aria-label={`Block for ${c.code}`} list="section-info-blocks" defaultValue={c.block} key={`${c.id}:${c.block}`} onBlur={(e) => { if (e.target.value.trim() !== c.block) setBlock(c, e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cell} />}<Saved k={`${c.id}:block`} /></div></td>
                </tr>);
            })}</tbody>
          </table>
          <datalist id="section-info-blocks">{blockNames.map((b) => <option key={b} value={b} />)}</datalist>
          {!rows.length && <AxEmpty />}
        </div>
        <AxFooter count={rows.length} />
      </div>
    </AxiomShell>
  );
}
