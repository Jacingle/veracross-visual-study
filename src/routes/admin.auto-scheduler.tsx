import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Play, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AxiomShell, Panel } from "@/components/admin/AxiomShell";
import { SchedulerReview } from "@/components/admin/SchedulerReview";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { applyResult, capacityFor, KIND_LABEL, METHOD_LABEL, minCapacityFor, requestKind, requestStatuses, requestsFromClasses, requestSummary, runScheduler, scenarioTermIds, scopeSections, tookBefore, validateScenario, withKind, type CourseRequest, type Method, type RequestKind, type Scenario, type SchedSection } from "@/lib/auto-scheduler";
import { enrollmentPeople } from "@/lib/class-records";
import { blockRequired, setForTerm } from "@/lib/schedule-review";
import { pageHead } from "@/lib/head";
import { useSchool } from "@/lib/school-store";
import { currentYearId, schoolYears, termLabel } from "@/lib/terms";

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
  const [year, setYear] = useState(currentYearId(years));
  const [tab, setTab] = useState<"requests" | "scenarios" | "review">("requests");
  const [scenarioId, setScenarioId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleteFirst, setDeleteFirst] = useState(false);
  const students = useMemo(() => enrollmentPeople(users, "student"), [users]);
  const save = (fn: (d: typeof EMPTY) => typeof EMPTY) => update((s) => ({ ...s, scheduler: fn(s.scheduler ?? EMPTY) }));
  const yearTerms = years.find((y) => y.id === year)?.terms ?? [];
  const forYear = data.scenarios.filter((s) => s.yearId === year);
  const active = forYear.find((s) => s.id === scenarioId) ?? forYear[0];
  const fresh = (): Scenario => ({ id: crypto.randomUUID(), name: "Scenario 1", yearId: year, method: "balanced", maxSize: 18, placeClasses: true, keepEnrolled: false });
  const shown = active ?? fresh();
  const termIds = scenarioTermIds(shown);
  const withRequests = students.map((u) => u.personId).filter((p) => data.requests[p]?.length);
  const all = sections as unknown as SchedSection[];
  const summary = requestSummary({ studentIds: withRequests, requests: data.requests, sections: all, termIds });
  const classes = scopeSections(all, shown, data.requests).length;
  /** Create Student Schedules: put students in classes right away (like Blackbaud's Generate Student Schedule), then review. */
  const create = () => {
    if (!withRequests.length) { toast.error("Add course requests first."); setConfirming(false); return; }
    const base = { ...shown, keepEnrolled: !deleteFirst };
    const err = validateScenario(base); if (err) { toast.error(err); return; }
    const result = runScheduler({ scenario: base, sections: all, sets: schedulingSets, studentIds: withRequests, requests: data.requests, ...(scheduleReview ? { settings: scheduleReview } : {}) });
    update((s) => {
      const list = s.scheduler?.scenarios ?? [];
      const next = { ...base, result };
      return { ...s, sections: applyResult(s.sections as unknown as SchedSection[], result) as unknown as typeof s.sections, scheduler: { requests: s.scheduler?.requests ?? {}, scenarios: list.some((x) => x.id === base.id) ? list.map((x) => (x.id === base.id ? next : x)) : [...list, next] } };
    });
    setScenarioId(base.id); setConfirming(false); setTab("review");
    toast.success(`Student schedules created: ${result.stats.met} of ${result.stats.requests} requirements are in classes`);
  };
  return (
    <AxiomShell title="Auto Scheduler">
      <div className="space-y-3 p-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">School year<select aria-label="School year" className={inp} value={year} onChange={(e) => { setYear(e.target.value); setScenarioId(""); }}>{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></label>
          <div role="tablist" className="flex gap-1">{([["requests", "1. Course Requests"], ["scenarios", "2. Settings"], ["review", "3. Review Schedules"]] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`h-8 px-4 font-semibold ${tab === id ? "bg-foreground text-background" : "bg-vc-bar"}`}>{label}</button>)}</div>
          <span className="ml-auto flex items-center gap-3"><span className="text-muted-foreground">{summary.allFulfilled} of {summary.students} students have every requirement in a class</span><Button onClick={() => setConfirming(true)}><Play className="size-4" />Create Student Schedules</Button></span>
        </div>
        {tab === "requests"
          ? <Requests students={students} courses={courses} sections={all} requests={data.requests} terms={yearTerms} year={year} save={save} />
          : tab === "scenarios"
            ? <Scenarios students={students} courses={courses} sections={all} data={data} year={year} terms={yearTerms} users={users} sets={schedulingSets} settings={scheduleReview} save={save} id={active?.id ?? ""} setId={setScenarioId} />
            : active ? <SchedulerReview sc={active} students={students} requests={data.requests} courses={courses} sets={schedulingSets} settings={scheduleReview} /> : <p className="py-16 text-center text-muted-foreground">Choose Create Student Schedules to put students in classes, then review them here.</p>}
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}><DialogContent className="max-w-[520px] text-[13px]"><DialogHeader><DialogTitle>Create Student Schedules</DialogTitle></DialogHeader>
        <p>This puts students in classes for <b>{years.find((y) => y.id === year)?.label}</b> ({termIds.map(termLabel).join(" + ")}), using the {classes} classes that already exist for the courses students asked for.</p>
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{withRequests.length} of {students.length} students have course requests; the rest are skipped.</li>
          <li>Requirements are scheduled first, then requests fill open blocks, and class sizes are evened out.</li>
          <li>Classes marked “keep this schedule” are never changed.</li>
          <li>Terms, class sizes and rules are under 2. Settings.</li>
        </ul>
        <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={deleteFirst} onChange={(e) => setDeleteFirst(e.target.checked)} /><span>Delete current schedules first. Students already in these classes are removed unless the class is kept. Leave this off to keep everyone who is already in a class.</span></label>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button><Button onClick={create}>Create Student Schedules</Button></div>
      </DialogContent></Dialog>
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
  const [stat, setStat] = useState<"" | "all" | "some">("");
  const termIds = terms.map((t) => t.id);
  const statusesOf = (id: string) => requestStatuses({ requests: requests[id] ?? [], sections, studentId: id, termIds });
  const unfulfilled = (id: string) => statusesOf(id).some((x) => x.kind !== "alternate" && x.status === "unfulfilled");
  const grades = [...new Set(students.map((u) => u.grade).filter((g): g is number => g !== undefined))].sort((a, b) => a - b);
  const shown = students.filter((u) => `${u.first} ${u.last} ${u.preferred ?? ""}`.toLowerCase().includes(q.toLowerCase())
    && (!grade || String(u.grade ?? "") === grade)
    && (!took || tookBefore(sections, u.personId, took, year))
    && (!only || (only === "none" ? !requests[u.personId]?.length : !!requests[u.personId]?.length))
    && (!stat || (!!requests[u.personId]?.length && (stat === "some") === unfulfilled(u.personId))));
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
        <label>In classes<select aria-label="Fulfilled filter" className={`${inp} block`} value={stat} onChange={(e) => setStat(e.target.value as typeof stat)}><option value="">Any</option><option value="all">All fulfilled</option><option value="some">Some unfulfilled</option></select></label>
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
      <div className="max-h-[520px] overflow-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="w-8 px-2"><input type="checkbox" aria-label="Select all shown" checked={allShown} onChange={toggleAll} /></th><th className="py-1.5">Student</th><th>Grade</th><th>Requests (green = in a class, red = not in a class yet)</th><th>In classes</th><th /></tr></thead><tbody>
        {shown.map((u) => { const r = requests[u.personId] ?? []; return <tr key={u.personId} className="border-b border-vc-line">
          <td className="px-2"><input type="checkbox" aria-label={`Select ${nameOf(u)}`} checked={sel.has(u.personId)} onChange={(e) => setSel((cur) => { const n = new Set(cur); if (e.target.checked) n.add(u.personId); else n.delete(u.personId); return n; })} /></td>
          <td className="py-1.5">{nameOf(u)}</td><td>{u.grade ?? ""}</td>
          <td className="max-w-[420px] truncate">{r.length ? statusesOf(u.personId).map((x, i) => <span key={x.courseNo}>{i > 0 && ", "}<span className={x.status === "fulfilled" ? "text-vc-success" : x.status === "unfulfilled" ? "text-destructive" : "text-muted-foreground"}>{x.courseNo}{x.kind === "alternate" ? " (alt)" : x.kind === "request" ? " (request)" : ""}</span></span>) : <span className="text-muted-foreground">None</span>}</td>
          <td className="whitespace-nowrap">{r.length ? (() => { const st = statusesOf(u.personId).filter((x) => x.kind !== "alternate"); const f = st.filter((x) => x.status === "fulfilled").length; return <span className={f === st.length ? "text-vc-success" : "text-destructive"}>{f} of {st.length}</span>; })() : ""}</td>
          <td className="pr-2 text-right"><Button size="sm" variant="outline" onClick={() => setEdit(u.personId)}>Edit</Button></td></tr>; })}
        {!shown.length && <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No students match.</td></tr>}
      </tbody></table></div>
    </Panel>
    <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)}><DialogContent className="max-w-[560px] text-[13px]"><DialogHeader><DialogTitle>Course requests{person ? `: ${nameOf(person)}` : ""}</DialogTitle></DialogHeader>
      <p className="text-muted-foreground">A requirement (the default) must be scheduled. A request fills a block only if the requirements leave one open. An alternate is used only when a requirement cannot be scheduled. Courses are in priority order.</p>
      <ol className="space-y-1">{list.map((r, i) => <li key={`${r.courseNo}-${i}`} className="flex items-center gap-2 border border-vc-line px-2 py-1">
        <span className="w-5 text-muted-foreground">{i + 1}</span><span className="min-w-0 flex-1 truncate">{r.courseNo}: {courseName(r.courseNo)}<span className={`ml-2 text-[12px] ${statusesOf(edit ?? "")[i]?.status === "fulfilled" ? "text-vc-success" : statusesOf(edit ?? "")[i]?.status === "unfulfilled" ? "text-destructive" : "text-muted-foreground"}`}>{statusesOf(edit ?? "")[i]?.status === "fulfilled" ? "In a class" : statusesOf(edit ?? "")[i]?.status === "unfulfilled" ? "Not in a class" : "Not needed"}</span></span>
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

function Scenarios({ students, courses, sections, data, year, terms, users, sets, settings, save, id, setId }: { students: Student[]; courses: { id: string; name: string }[]; sections: SchedSection[]; data: typeof EMPTY; year: string; terms: { id: string; label: string }[]; users: { personId: string; first: string; last: string }[]; sets: import("@/lib/scheduling").SchedulingSet[]; settings: import("@/lib/schedule-review").ReviewSettings | undefined; save: Save; id: string; setId: (id: string) => void }) {
  const mine = data.scenarios.filter((s) => s.yearId === year);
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
  return <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
    <Panel title="Scenarios" right={<Button size="sm" onClick={add}><Plus className="size-4" />New</Button>}>
      <ul>{mine.map((s) => <li key={s.id}><button onClick={() => setId(s.id)} className={`block w-full border-b border-vc-line px-3 py-2 text-left ${s.id === sc?.id ? "bg-vc-bar font-semibold" : ""}`}>{s.name}<div className="text-[11px] font-normal text-muted-foreground">Whole year{s.result ? ` · ${Math.round(s.result.stats.met / Math.max(1, s.result.stats.requests) * 100)}% scheduled` : ""}</div></button></li>)}{!mine.length && <li className="p-4 text-center text-muted-foreground">No scenarios for this year.</li>}</ul>
    </Panel>
    {!sc ? <div className="py-16 text-center text-muted-foreground">Create a scenario to begin.</div> : <div className="min-w-0 space-y-3">
      <Panel title="Scenario" right={<span className="flex gap-2 font-normal"><Button size="sm" variant="outline" onClick={() => { if (window.confirm(`Delete ${sc.name}?`)) { save((d) => ({ ...d, scenarios: d.scenarios.filter((x) => x.id !== sc.id) })); setId(""); } }}><Trash2 className="size-4" />Delete</Button></span>}>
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
    </div>}
  </div>;
}
