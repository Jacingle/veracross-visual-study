import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Play, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AxiomShell, Panel } from "@/components/admin/AxiomShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { applyResult, capacityFor, KIND_LABEL, METHOD_LABEL, minCapacityFor, requestKind, requestsFromClasses, runScheduler, scenarioTermIds, scopeSections, studentGrid, tookBefore, validateScenario, withKind, type CourseRequest, type Method, type RequestKind, type Scenario, type SchedSection, type ScenarioResult } from "@/lib/auto-scheduler";
import { enrollmentPeople } from "@/lib/class-records";
import { blockRequired, setForTerm } from "@/lib/schedule-review";
import { pageHead } from "@/lib/head";
import { useSchool } from "@/lib/school-store";
import { schoolYears, termLabel } from "@/lib/terms";

export const Route = createFileRoute("/admin/auto-scheduler")({
  head: () => pageHead("Axiom · Auto Scheduler", "Collect course requests, build a scenario with constraints, run the scheduler, review the results and apply them."),
  component: AutoScheduler,
});

const inp = "h-8 border border-vc-line bg-background px-2 text-[13px]";
const chip = (on: boolean) => `h-6 rounded-[3px] border px-2 text-[12px] ${on ? "border-foreground bg-foreground text-background" : "border-vc-line bg-background"}`;
const EMPTY = { requests: {} as Record<string, CourseRequest[]>, scenarios: [] as Scenario[] };

function AutoScheduler() {
  const { users, sections, courses, schedulingSets, scheduleReview, scheduler, update } = useSchool();
  const data = scheduler ?? EMPTY;
  const years = schoolYears();
  const [year, setYear] = useState(years[1]?.id ?? years[0]?.id ?? "");
  const [tab, setTab] = useState<"requests" | "scenarios">("requests");
  const students = useMemo(() => enrollmentPeople(users, "student"), [users]);
  const save = (fn: (d: typeof EMPTY) => typeof EMPTY) => update((s) => ({ ...s, scheduler: fn(s.scheduler ?? EMPTY) }));
  const yearTerms = years.find((y) => y.id === year)?.terms ?? [];
  return (
    <AxiomShell title="Auto Scheduler">
      <div className="space-y-3 p-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">School year<select aria-label="School year" className={inp} value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></label>
          <div role="tablist" className="flex gap-1">{([["requests", "1. Course Requests"], ["scenarios", "2. Scenarios & Results"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`h-8 px-4 font-semibold ${tab === id ? "bg-foreground text-background" : "bg-vc-bar"}`}>{label}</button>)}</div>
        </div>
        {tab === "requests"
          ? <Requests students={students} courses={courses} sections={sections as SchedSection[]} requests={data.requests} terms={yearTerms} year={year} save={save} />
          : <Scenarios students={students} courses={courses} sections={sections as SchedSection[]} data={data} year={year} terms={yearTerms} users={users} sets={schedulingSets} settings={scheduleReview} save={save} apply={(next) => { update((s) => ({ ...s, sections: next(s.sections as SchedSection[]) as typeof s.sections })); }} />}
      </div>
    </AxiomShell>
  );
}

type Save = (fn: (d: typeof EMPTY) => typeof EMPTY) => void;
type Student = ReturnType<typeof enrollmentPeople>[number];
const nameOf = (u: Student) => `${u.last}, ${u.preferred || u.first}`;

function Requests({ students, courses, sections, requests, terms, year, save }: { students: Student[]; courses: { id: string; name: string; type: string }[]; sections: SchedSection[]; requests: Record<string, CourseRequest[]>; terms: { id: string; label: string }[]; year: string; save: Save }) {
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("");
  const [took, setTook] = useState("");
  const [only, setOnly] = useState<"" | "none" | "some">("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<string | null>(null);
  const [course, setCourse] = useState("");
  const [fromTerm, setFromTerm] = useState(terms[0]?.id ?? "");
  const [kind, setKind] = useState<RequestKind>("required");
  const grades = [...new Set(students.map((u) => u.grade).filter((g): g is number => g !== undefined))].sort((a, b) => a - b);
  const shown = students.filter((u) => `${u.first} ${u.last} ${u.preferred ?? ""}`.toLowerCase().includes(q.toLowerCase())
    && (!grade || String(u.grade ?? "") === grade)
    && (!took || tookBefore(sections, u.personId, took, year))
    && (!only || (only === "none" ? !requests[u.personId]?.length : !!requests[u.personId]?.length)));
  const courseName = (no: string) => courses.find((c) => c.id === no)?.name ?? no;
  const list = edit ? requests[edit] ?? [] : [];
  const apply = (ids: string[], fn: (cur: CourseRequest[]) => CourseRequest[]) => save((d) => {
    const next = { ...d.requests };
    for (const id of ids) { const r = fn(next[id] ?? []); if (r.length) next[id] = r; else delete next[id]; }
    return { ...d, requests: next };
  });
  const set = (next: CourseRequest[]) => edit && apply([edit], () => next);
  const move = (i: number, by: number) => { const n = [...list]; const j = i + by; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; set(n); };
  const person = students.find((u) => u.personId === edit);
  const ids = [...sel];
  const allShown = shown.length > 0 && shown.every((u) => sel.has(u.personId));
  const toggleAll = () => setSel((cur) => { const n = new Set(cur); if (allShown) shown.forEach((u) => n.delete(u.personId)); else shown.forEach((u) => n.add(u.personId)); return n; });
  const need = () => { if (!ids.length) { toast.error("Select students first."); return false; } return true; };
  const add = () => {
    if (!need()) return; if (!course) { toast.error("Choose a course."); return; }
    apply(ids, (cur) => cur.some((r) => r.courseNo === course) ? cur.map((r) => r.courseNo === course ? withKind(r, kind) : r) : [...cur, withKind({ courseNo: course }, kind)]);
    toast.success(`${course} added as a ${KIND_LABEL[kind].toLowerCase()} for ${ids.length} students`);
  };
  const remove = () => { if (!need()) return; if (!course) { toast.error("Choose a course."); return; } apply(ids, (cur) => cur.filter((r) => r.courseNo !== course)); toast.success(`${course} removed from ${ids.length} students' requests`); };
  const clear = () => { if (!need()) return; if (window.confirm(`Remove all course requests for ${ids.length} students?`)) apply(ids, () => []); };
  const copy = () => { if (!need()) return; const built = requestsFromClasses(sections, fromTerm, ids); const fresh = Object.entries(built).filter(([k]) => !requests[k]?.length); save((d) => ({ ...d, requests: { ...d.requests, ...Object.fromEntries(fresh.filter(([k]) => !d.requests[k]?.length)) } })); toast.success(`Requests copied from ${termLabel(fromTerm)} classes for ${fresh.length} students who had none`); };
  return <>
    <Panel title={`Course Requests (${Object.keys(requests).length} of ${students.length} students have requests)`}>
      <div className="flex flex-wrap items-end gap-3 border-b border-vc-line p-3">
        <label>Find<input aria-label="Filter students" placeholder="Name" className={`${inp} block w-44`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label>Grade<select aria-label="Grade" className={`${inp} block`} value={grade} onChange={(e) => setGrade(e.target.value)}><option value="">All grades</option>{grades.map((g) => <option key={g} value={String(g)}>Grade {g}</option>)}</select></label>
        <label>Took course earlier<select aria-label="Took course earlier" className={`${inp} block w-56`} value={took} onChange={(e) => setTook(e.target.value)}><option value="">Any</option>{courses.slice().sort((a, b) => a.id.localeCompare(b.id)).map((c) => <option key={c.id} value={c.id}>{c.id}: {c.name}</option>)}</select></label>
        <label>Requests<select aria-label="Requests filter" className={`${inp} block`} value={only} onChange={(e) => setOnly(e.target.value as typeof only)}><option value="">All</option><option value="none">None yet</option><option value="some">Has requests</option></select></label>
        <span className="text-muted-foreground">{shown.length} shown</span>
      </div>
      <div className="flex flex-wrap items-end gap-2 border-b border-vc-line bg-vc-bar p-3">
        <b className="mr-1 self-center">{sel.size} selected</b>
        <label>Course<select aria-label="Bulk course" className={`${inp} block w-60`} value={course} onChange={(e) => setCourse(e.target.value)}><option value="">Choose a course…</option>{courses.slice().sort((a, b) => a.id.localeCompare(b.id)).map((c) => <option key={c.id} value={c.id}>{c.id}: {c.name}</option>)}</select></label>
        <label>Add as<select aria-label="Request type" className={`${inp} block`} value={kind} onChange={(e) => setKind(e.target.value as RequestKind)}>{(Object.keys(KIND_LABEL) as RequestKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}{k === "required" ? " (must have)" : ""}</option>)}</select></label>
        <Button size="sm" onClick={add}>Add course</Button>
        <Button size="sm" variant="outline" onClick={remove}>Remove request</Button>
        <Button size="sm" variant="outline" onClick={clear}>Clear all requests</Button>
        <span className="ml-auto flex items-end gap-2"><select aria-label="Term to copy from" className={inp} value={fromTerm} onChange={(e) => setFromTerm(e.target.value)}>{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select><Button size="sm" variant="outline" onClick={copy}>Copy from current classes</Button></span>
      </div>
      <div className="max-h-[520px] overflow-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="w-8 px-2"><input type="checkbox" aria-label="Select all shown" checked={allShown} onChange={toggleAll} /></th><th className="py-1.5">Student</th><th>Grade</th><th>Requests</th><th /></tr></thead><tbody>
        {shown.map((u) => { const r = requests[u.personId] ?? []; return <tr key={u.personId} className="border-b border-vc-line">
          <td className="px-2"><input type="checkbox" aria-label={`Select ${nameOf(u)}`} checked={sel.has(u.personId)} onChange={(e) => setSel((cur) => { const n = new Set(cur); if (e.target.checked) n.add(u.personId); else n.delete(u.personId); return n; })} /></td>
          <td className="py-1.5">{nameOf(u)}</td><td>{u.grade ?? ""}</td>
          <td className="max-w-[420px] truncate">{r.map((x) => `${x.courseNo}${requestKind(x) === "alternate" ? " (alt)" : requestKind(x) === "request" ? " (request)" : ""}`).join(", ") || <span className="text-muted-foreground">None</span>}</td>
          <td className="pr-2 text-right"><Button size="sm" variant="outline" onClick={() => setEdit(u.personId)}>Edit</Button></td></tr>; })}
        {!shown.length && <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No students match.</td></tr>}
      </tbody></table></div>
    </Panel>
    <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)}><DialogContent className="max-w-[560px] text-[13px]"><DialogHeader><DialogTitle>Course requests{person ? `: ${nameOf(person)}` : ""}</DialogTitle></DialogHeader>
      <p className="text-muted-foreground">A requirement (the default) must be scheduled. A request fills a block only if the requirements leave one open. An alternate is used only when a requirement cannot be scheduled. Courses are in priority order.</p>
      <ol className="space-y-1">{list.map((r, i) => <li key={`${r.courseNo}-${i}`} className="flex items-center gap-2 border border-vc-line px-2 py-1">
        <span className="w-5 text-muted-foreground">{i + 1}</span><span className="min-w-0 flex-1 truncate">{r.courseNo}: {courseName(r.courseNo)}</span>
        <select aria-label={`Type of ${r.courseNo}`} className={`${inp} w-32`} value={requestKind(r)} onChange={(e) => set(list.map((x, j) => j === i ? withKind(x, e.target.value as RequestKind) : x))}>{(Object.keys(KIND_LABEL) as RequestKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
        <Button size="icon" variant="ghost" className="size-7" aria-label="Move up" onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
        <Button size="icon" variant="ghost" className="size-7" aria-label="Move down" onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
        <Button size="icon" variant="ghost" className="size-7" aria-label="Remove request" onClick={() => set(list.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
      </li>)}{!list.length && <li className="py-3 text-center text-muted-foreground">No requests yet.</li>}</ol>
      <select aria-label="Add a course" className={`${inp} w-full`} value="" onChange={(e) => e.target.value && set([...list, { courseNo: e.target.value }])}>
        <option value="">Add a course…</option>{courses.filter((c) => !list.some((r) => r.courseNo === c.id)).sort((a, b) => a.id.localeCompare(b.id)).map((c) => <option key={c.id} value={c.id}>{c.id}: {c.name}</option>)}
      </select>
    </DialogContent></Dialog>
  </>;
}

function Scenarios({ students, courses, sections, data, year, terms, users, sets, settings, save, apply }: { students: Student[]; courses: { id: string; name: string }[]; sections: SchedSection[]; data: typeof EMPTY; year: string; terms: { id: string; label: string }[]; users: { personId: string; first: string; last: string }[]; sets: import("@/lib/scheduling").SchedulingSet[]; settings: import("@/lib/schedule-review").ReviewSettings | undefined; save: Save; apply: (fn: (s: SchedSection[]) => SchedSection[]) => void }) {
  const mine = data.scenarios.filter((s) => s.yearId === year);
  const [id, setId] = useState<string>("");
  const sc = mine.find((s) => s.id === id) ?? mine[0];
  const add = () => { const n: Scenario = { id: crypto.randomUUID(), name: `Scenario ${mine.length + 1}`, yearId: year, method: "balanced", maxSize: 18, placeClasses: true, keepEnrolled: false }; save((d) => ({ ...d, scenarios: [...d.scenarios, n] })); setId(n.id); };
  const change = (patch: Partial<Scenario>) => sc && save((d) => ({ ...d, scenarios: d.scenarios.map((x) => x.id === sc.id ? { ...x, ...patch } : x) }));
    const scoped = sc ? scopeSections(sections, sc, data.requests) : [];
  const blocks = [...new Map(terms.flatMap((t) => setForTerm(sets, t.id)?.blocks ?? []).map((b) => [b.id, b])).values()].filter((b) => blockRequired(b, settings));
  const setOfSection = (c: SchedSection) => sets.find((x) => x.id === c.scheduleSetId) ?? sets.find((x) => c.terms.some((t) => x.terms.includes(t)));
  const courseNos = [...new Set(Object.values(data.requests).flatMap((r) => r.map((x) => x.courseNo)))].sort();
  const demand = (no: string, k: RequestKind) => Object.values(data.requests).filter((r) => r.some((x) => x.courseNo === no && requestKind(x) === k)).length;
  const teachers = [...new Set(scoped.flatMap((c) => c.teacherIds))];
  const [tch, setTch] = useState("");
  const person = (pid: string) => { const u = users.find((x) => x.personId === pid); return u ? `${u.last}, ${u.first}` : pid; };
  const run = () => {
    if (!sc) return;
    const err = validateScenario(sc); if (err) { toast.error(err); return; }
    if (!Object.keys(data.requests).length) { toast.error("Add course requests first."); return; }
    const result = runScheduler({ scenario: sc, sections, sets, studentIds: students.map((u) => u.personId).filter((p) => data.requests[p]?.length), requests: data.requests, ...(settings ? { settings } : {}) });
    change({ result }); toast.success(`Student schedules created: ${result.stats.met} of ${result.stats.requests} requirements scheduled`);
  };
  const r = sc?.result;
  return <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
    <Panel title="Scenarios" right={<Button size="sm" onClick={add}><Plus className="size-4" />New</Button>}>
      <ul>{mine.map((s) => <li key={s.id}><button onClick={() => setId(s.id)} className={`block w-full border-b border-vc-line px-3 py-2 text-left ${s.id === sc?.id ? "bg-vc-bar font-semibold" : ""}`}>{s.name}<div className="text-[11px] font-normal text-muted-foreground">Whole year{s.result ? ` · ${Math.round(s.result.stats.met / Math.max(1, s.result.stats.requests) * 100)}% scheduled` : ""}</div></button></li>)}{!mine.length && <li className="p-4 text-center text-muted-foreground">No scenarios for this year.</li>}</ul>
    </Panel>
    {!sc ? <div className="py-16 text-center text-muted-foreground">Create a scenario to begin.</div> : <div className="min-w-0 space-y-3">
      <Panel title="Scenario" right={<span className="flex gap-2 font-normal"><Button size="sm" onClick={run}><Play className="size-4" />Create Student Schedules</Button><Button size="sm" variant="outline" onClick={() => { if (window.confirm(`Delete ${sc.name}?`)) { save((d) => ({ ...d, scenarios: d.scenarios.filter((x) => x.id !== sc.id) })); setId(""); } }}><Trash2 className="size-4" />Delete</Button></span>}>
        <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
          <label>Name<input aria-label="Scenario name" className={`${inp} w-full`} value={sc.name} onChange={(e) => change({ name: e.target.value })} /></label>
          <div>Terms to schedule<div className="flex h-8 items-center gap-3">{terms.map((t) => <label key={t.id} className="flex items-center gap-1"><input type="checkbox" aria-label={`Include ${t.label}`} checked={scenarioTermIds(sc).includes(t.id)} onChange={(e) => { const cur = scenarioTermIds(sc); const next = e.target.checked ? [...cur, t.id] : cur.filter((x) => x !== t.id); if (next.length) change({ termIds: terms.map((x) => x.id).filter((x) => next.includes(x)) }); }} />{t.label}</label>)}</div></div>
          <label>Scheduling method<select aria-label="Scheduling method" className={`${inp} w-full`} value={sc.method} onChange={(e) => change({ method: e.target.value as Method })}>{(Object.keys(METHOD_LABEL) as Method[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}</select></label>
          <label>Largest class<input aria-label="Class size limit" type="number" min={1} className={`${inp} w-full`} value={sc.maxSize} onChange={(e) => change({ maxSize: Number(e.target.value) })} /></label>
          <label>Smallest class<input aria-label="Minimum class size" type="number" min={0} className={`${inp} w-full`} value={sc.minSize ?? 0} onChange={(e) => change({ minSize: Math.max(0, Number(e.target.value)) })} /></label>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 px-3 pb-3">
          <label className="flex items-center gap-2"><input type="checkbox" checked={sc.placeClasses} onChange={(e) => change({ placeClasses: e.target.checked })} />Put classes without a block into a block</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={sc.keepEnrolled} onChange={(e) => change({ keepEnrolled: e.target.checked })} />Keep students already enrolled</label>
          <span className="text-muted-foreground">Classes marked “keep this schedule” are never changed.</span>
        </div>
        <p className="px-3 pb-3 text-muted-foreground">Requirements are scheduled first, then requests fill any open blocks, and class sizes are evened out. Each student gets one class per block each semester. Classes follow the same rules as Student Schedules: no repeated course, no teacher or room in two places, class size limits.</p>
        {terms.some((t) => !setForTerm(sets, t.id)) && <p className="flex items-center gap-2 px-3 pb-3 text-destructive"><TriangleAlert className="size-4" />A semester has no scheduling set yet. Add one under Scheduling Sets.</p>}
      </Panel>
      <Panel title="Constraints">
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Course</th><th>Requirements</th><th>Requests</th><th>Alt.</th><th>Classes</th><th>Smallest</th><th>Largest</th><th>Allowed blocks (none selected = any)</th></tr></thead><tbody>
          {courseNos.map((no) => { const allowed = sc.constraints?.courseBlocks?.[no] ?? []; return <tr key={no} className="border-b border-vc-line align-top">
            <td className="px-2 py-1.5">{no}: {courses.find((c) => c.id === no)?.name}</td><td>{demand(no, "required")}</td><td>{demand(no, "request")}</td><td>{demand(no, "alternate")}</td><td>{scoped.filter((c) => c.courseNo === no).length}</td>
            <td><input aria-label={`Minimum size for ${no}`} type="number" min={0} className={`${inp} w-16`} value={minCapacityFor(sc, no)} onChange={(e) => change({ minCapacity: { ...sc.minCapacity, [no]: Math.max(0, Number(e.target.value)) } })} /></td>
            <td><input aria-label={`Maximum size for ${no}`} type="number" min={1} className={`${inp} w-16`} value={capacityFor(sc, no)} onChange={(e) => change({ capacity: { ...sc.capacity, [no]: Number(e.target.value) } })} /></td>
            <td className="py-1"><div className="flex flex-wrap gap-1">{blocks.map((b) => <button key={b.id} type="button" className={chip(allowed.includes(b.id))} onClick={() => change({ constraints: { ...sc.constraints, courseBlocks: { ...sc.constraints?.courseBlocks, [no]: allowed.includes(b.id) ? allowed.filter((x) => x !== b.id) : [...allowed, b.id] } } })}>{b.name}</button>)}</div></td></tr>; })}
          {!courseNos.length && <tr><td colSpan={8} className="py-6 text-center text-muted-foreground">Course requests appear here once students have them.</td></tr>}
        </tbody></table></div>
        <div className="border-t border-vc-line p-3"><div className="mb-1 font-semibold">Teacher availability</div>
          <select aria-label="Teacher" className={inp} value={tch} onChange={(e) => setTch(e.target.value)}><option value="">Choose a teacher…</option>{teachers.map((t) => <option key={t} value={t}>{person(t)}</option>)}</select>
          {tch && <div className="mt-2 flex flex-wrap items-center gap-1"><span className="mr-2 text-muted-foreground">Not available in:</span>{blocks.map((b) => { const off = sc.constraints?.teacherBlocked?.[tch] ?? []; return <button key={b.id} type="button" className={chip(off.includes(b.id))} onClick={() => change({ constraints: { ...sc.constraints, teacherBlocked: { ...sc.constraints?.teacherBlocked, [tch]: off.includes(b.id) ? off.filter((x) => x !== b.id) : [...off, b.id] } } })}>{b.name}</button>; })}</div>}
          {Object.entries(sc.constraints?.teacherBlocked ?? {}).filter(([, v]) => v.length).map(([t, v]) => <div key={t} className="mt-1 text-muted-foreground">{person(t)}: not in {v.map((b) => blocks.find((x) => x.id === b)?.name ?? b).join(", ")}</div>)}
        </div>
      </Panel>
      {r && <Panel title={`Results · ${new Date(r.ranAt).toLocaleString()}`} right={<Button size="sm" onClick={() => { if (!window.confirm("Apply these results? Class blocks and rosters change for every class in this run (classes marked keep this schedule are skipped).")) return; apply((all) => applyResult(all, r)); toast.success("Schedule applied to classes"); }}>Apply to Schedule</Button>}>
        <div className="grid gap-2 p-3 sm:grid-cols-3 lg:grid-cols-5">{([["Requirements met", `${Math.round(r.stats.met / Math.max(1, r.stats.requests) * 100)}%`], ["Scheduled", `${r.stats.met} / ${r.stats.requests}`], ["Requests filled", `${r.stats.optionalMet} / ${r.stats.optionalRequests}`], ["Used alternates", r.stats.viaAlternate], ["Not scheduled", r.stats.unmet], ["Open blocks", r.stats.openSlots], ["Too many requirements", r.stats.overloaded], ["Under minimum size", r.stats.underMin], ["Fully scheduled students", `${r.stats.fullySatisfied} / ${r.stats.students}`], ["Class size", `${r.stats.sizeMin}–${r.stats.sizeMax} (avg ${r.stats.sizeAvg})`]] as const).map(([k, v]) => <div key={k} className="border border-vc-line p-2"><div className="text-[11px] uppercase text-muted-foreground">{k}</div><div className="text-[18px] font-semibold">{v}</div></div>)}</div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="border-y border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Class</th><th>Teacher</th><th>Semesters</th><th>Block</th><th>Students</th></tr></thead><tbody>
          {scoped.map((c) => { const b = r.blocks[c.id]?.blockId ?? c.scheduleBlockId; const un = r.unplaced.find((u) => u.sectionId === c.id); return <tr key={c.id} className="border-b border-vc-line"><td className="px-2 py-1.5">{c.code || c.id}: {c.name}</td><td>{c.teacherIds.map(person).join(", ")}</td><td>{c.terms.filter((t) => terms.some((x) => x.id === t)).map((t) => terms.find((x) => x.id === t)?.label).join(" + ")}</td><td>{un ? <span className="text-destructive">{un.reason}</span> : setOfSection(c)?.blocks.find((x) => x.id === b)?.name ?? "—"}</td><td>{r.rosters[c.id]?.length ?? 0} / {capacityFor(sc, c.courseNo)}</td></tr>; })}
        </tbody></table></div>
        {r.open.length > 0 && <div className="border-t border-vc-line p-3"><div className="mb-1 flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-destructive" />Blocks with no class ({r.open.length}) — students with requests who still need a class in these blocks</div>
          <ul className="max-h-[200px] space-y-0.5 overflow-auto">{r.open.slice(0, 300).map((o, i) => <li key={`${o.studentId}-${o.termId}-${o.blockName}-${i}`}><b>{person(o.studentId)}</b> · {terms.find((t) => t.id === o.termId)?.label} · {o.blockName}</li>)}</ul></div>}
        {r.unmet.length > 0 && <div className="border-t border-vc-line p-3"><div className="mb-1 flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-destructive" />Courses that could not be scheduled ({r.unmet.length})</div>
          <ul className="max-h-[260px] space-y-0.5 overflow-auto">{r.unmet.map((u, i) => <li key={`${u.studentId}-${u.courseNo}-${i}`}><b>{person(u.studentId)}</b> · {u.optional ? "Request" : "Requirement"} {u.courseNo}: {courses.find((c) => c.id === u.courseNo)?.name} — <span className="text-muted-foreground">{u.reason}</span></li>)}</ul></div>}
        {r.overloaded.length > 0 && <div className="border-t border-vc-line p-3"><div className="mb-1 flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-destructive" />More requirements than blocks ({r.overloaded.length})</div>
          <ul className="max-h-[200px] space-y-0.5 overflow-auto">{r.overloaded.map((o, i) => <li key={`${o.studentId}-${o.termId}-${i}`}><b>{person(o.studentId)}</b> · {terms.find((t) => t.id === o.termId)?.label} — {o.required} required courses, {o.blocks} blocks. Change one requirement to a request or an alternate.</li>)}</ul></div>}
        {r.underMin.length > 0 && <div className="border-t border-vc-line p-3"><div className="mb-1 flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-destructive" />Classes under the minimum size ({r.underMin.length})</div>
          <ul className="max-h-[200px] space-y-0.5 overflow-auto">{r.underMin.map((u) => { const c = scoped.find((x) => x.id === u.sectionId); return <li key={u.sectionId}>{c?.code || u.sectionId}: {c?.name} — {u.size} students, minimum {u.min}</li>; })}</ul></div>}
      </Panel>}
      {r && <StudentReview sc={sc} r={r} sections={sections} sets={sets} settings={settings} students={students} requests={data.requests} person={person} />}
    </div>}
  </div>;
}

/** Review each student's schedule as the run built it: every block, free periods, open blocks and why. */
function StudentReview({ sc, r, sections, sets, settings, students, requests, person }: { sc: Scenario; r: ScenarioResult; sections: SchedSection[]; sets: import("@/lib/scheduling").SchedulingSet[]; settings: import("@/lib/schedule-review").ReviewSettings | undefined; students: Student[]; requests: Record<string, CourseRequest[]>; person: (id: string) => string }) {
  const [pick, setPick] = useState("");
  const [onlyProblems, setOnlyProblems] = useState(false);
  const grids = useMemo(() => new Map(students.filter((u) => requests[u.personId]?.length).map((u) => [u.personId, studentGrid({ scenario: sc, result: r, sections, sets, ...(settings ? { settings } : {}), studentId: u.personId, requests: requests[u.personId]! })])), [students, requests, sc, r, sections, sets, settings]);
  const list = students.filter((u) => grids.has(u.personId) && (!onlyProblems || grids.get(u.personId)!.messages.length > 0));
  const cur = list.find((u) => u.personId === pick) ?? list[0];
  const at = cur ? list.indexOf(cur) : -1;
  const g = cur ? grids.get(cur.personId) : undefined;
  const step = (d: number) => { const n = list[at + d]; if (n) setPick(n.personId); };
  const flagged = [...grids.values()].filter((x) => x.messages.length).length;
  const sec = (id?: string) => sections.find((c) => c.id === id);
  return <Panel title={`Student Schedules (${flagged} of ${grids.size} students have notes)`}>
    <div className="flex flex-wrap items-center gap-3 border-b border-vc-line p-3">
      <select aria-label="Student" className={`${inp} w-60`} value={cur?.personId ?? ""} onChange={(e) => setPick(e.target.value)}>{list.map((u) => <option key={u.personId} value={u.personId}>{nameOf(u)}{grids.get(u.personId)!.messages.length ? " ⚠" : ""}</option>)}</select>
      <Button size="icon" variant="outline" className="size-8" aria-label="Previous student" disabled={at <= 0} onClick={() => step(-1)}><ChevronLeft className="size-4" /></Button>
      <span className="min-w-[70px] text-center text-muted-foreground">{at >= 0 ? `${at + 1} of ${list.length}` : `– of ${list.length}`}</span>
      <Button size="icon" variant="outline" className="size-8" aria-label="Next student" disabled={at < 0 || at >= list.length - 1} onClick={() => step(1)}><ChevronRight className="size-4" /></Button>
      <label className="flex items-center gap-2"><input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />Only students with notes</label>
    </div>
    {!cur || !g ? <p className="py-8 text-center text-muted-foreground">No students to review.</p> : <div className="space-y-3 p-3">
      <div className="font-semibold">{person(cur.personId)}</div>
      {g.messages.length > 0 ? <ul className="space-y-1">{g.messages.map((m, i) => <li key={i} className="flex items-start gap-2 bg-vc-danger-soft px-2 py-1"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />{m}</li>)}</ul> : <p className="text-vc-success">Every block has a class.</p>}
      <div className="grid gap-3 md:grid-cols-2">{g.terms.map((t) => <table key={t.termId} className="w-full border border-vc-line"><thead><tr className="bg-vc-bar text-left"><th className="px-2 py-1.5">{termLabel(t.termId)}</th><th>Class</th></tr></thead><tbody>
        {t.rows.map((row) => { const c = sec(row.sectionId); return <tr key={row.blockId} className={`border-t border-vc-line ${row.kind === "open" ? "bg-vc-danger-soft" : row.kind === "free" ? "bg-vc-panel text-muted-foreground" : ""}`}><td className="px-2 py-1.5">{row.blockName}</td><td>{c ? <>{c.name} <span className="text-muted-foreground">{c.code}</span></> : row.kind === "free" ? "Free Period" : <b className="text-destructive">Nothing scheduled</b>}</td></tr>; })}
        {t.loose.map((id) => <tr key={id} className="border-t border-vc-line"><td className="px-2 py-1.5 text-muted-foreground">No block</td><td>{sec(id)?.name}</td></tr>)}
        {!t.rows.length && <tr><td colSpan={2} className="px-2 py-3 text-muted-foreground">No scheduling set covers this term.</td></tr>}
      </tbody></table>)}</div>
    </div>}
  </Panel>;
}
