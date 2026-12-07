import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Play, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AxiomShell, Panel } from "@/components/admin/AxiomShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { applyResult, capacityFor, METHOD_LABEL, requestsFromClasses, runScheduler, scopeSections, validateScenario, type CourseRequest, type Method, type Scenario, type SchedSection } from "@/lib/auto-scheduler";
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
          ? <Requests students={students} courses={courses} sections={sections as SchedSection[]} requests={data.requests} terms={yearTerms} save={save} />
          : <Scenarios students={students} courses={courses} sections={sections as SchedSection[]} data={data} year={year} terms={yearTerms} users={users} sets={schedulingSets} settings={scheduleReview} save={save} apply={(next) => { update((s) => ({ ...s, sections: next(s.sections as SchedSection[]) as typeof s.sections })); }} />}
      </div>
    </AxiomShell>
  );
}

type Save = (fn: (d: typeof EMPTY) => typeof EMPTY) => void;
type Student = ReturnType<typeof enrollmentPeople>[number];
const nameOf = (u: Student) => `${u.last}, ${u.preferred || u.first}`;

function Requests({ students, courses, sections, requests, terms, save }: { students: Student[]; courses: { id: string; name: string; type: string }[]; sections: SchedSection[]; requests: Record<string, CourseRequest[]>; terms: { id: string; label: string }[]; save: Save }) {
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [fromTerm, setFromTerm] = useState(terms[0]?.id ?? "");
  const shown = students.filter((u) => `${u.first} ${u.last} ${u.preferred ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const courseName = (no: string) => courses.find((c) => c.id === no)?.name ?? no;
  const list = edit ? requests[edit] ?? [] : [];
  const set = (next: CourseRequest[]) => edit && save((d) => ({ ...d, requests: { ...d.requests, [edit]: next } }));
  const move = (i: number, by: number) => { const n = [...list]; const j = i + by; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; set(n); };
  const person = students.find((u) => u.personId === edit);
  return <>
    <Panel title={`Course Requests (${Object.keys(requests).length} of ${students.length} students)`} right={<span className="flex flex-wrap items-center gap-2 font-normal">
      <select aria-label="Term to copy from" className={inp} value={fromTerm} onChange={(e) => setFromTerm(e.target.value)}>{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
      <Button size="sm" variant="outline" onClick={() => { const built = requestsFromClasses(sections, fromTerm, students.map((u) => u.personId)); const n = Object.keys(built).filter((k) => !requests[k]?.length).length; save((d) => ({ ...d, requests: { ...built, ...d.requests } })); toast.success(`Requests built for ${n} students from ${termLabel(fromTerm)} classes`); }}>Build from current classes</Button>
      <Button size="sm" variant="outline" disabled={!Object.keys(requests).length} onClick={() => { if (window.confirm("Remove every student's course requests?")) save((d) => ({ ...d, requests: {} })); }}>Clear all</Button>
    </span>}>
      <div className="p-2"><input aria-label="Filter students" placeholder="Filter students" className={`${inp} w-64`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="max-h-[560px] overflow-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Student</th><th>Grade</th><th>Requests</th><th>Alternates</th><th /></tr></thead><tbody>
        {shown.map((u) => { const r = requests[u.personId] ?? []; return <tr key={u.personId} className="border-b border-vc-line"><td className="px-2 py-1.5">{nameOf(u)}</td><td>{u.grade ?? ""}</td><td>{r.filter((x) => !x.alt).length}</td><td>{r.filter((x) => x.alt).length}</td><td className="pr-2 text-right"><Button size="sm" variant="outline" onClick={() => setEdit(u.personId)}>Edit requests</Button></td></tr>; })}
        {!shown.length && <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">No students.</td></tr>}
      </tbody></table></div>
    </Panel>
    <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)}><DialogContent className="max-w-[560px] text-[13px]"><DialogHeader><DialogTitle>Course requests{person ? `: ${nameOf(person)}` : ""}</DialogTitle></DialogHeader>
      <p className="text-muted-foreground">Requests are in priority order. An alternate is used only when a request cannot be scheduled.</p>
      <ol className="space-y-1">{list.map((r, i) => <li key={`${r.courseNo}-${i}`} className="flex items-center gap-2 border border-vc-line px-2 py-1">
        <span className="w-5 text-muted-foreground">{i + 1}</span><span className="min-w-0 flex-1 truncate">{r.courseNo}: {courseName(r.courseNo)}</span>
        <label className="flex items-center gap-1"><input type="checkbox" checked={!!r.alt} onChange={(e) => set(list.map((x, j) => j === i ? { ...x, alt: e.target.checked } : x))} />Alternate</label>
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
  const add = () => { const n: Scenario = { id: crypto.randomUUID(), name: `Scenario ${mine.length + 1}`, yearId: year, termId: terms[0]?.id ?? "", method: "balanced", maxSize: 18, placeClasses: true, keepEnrolled: false }; save((d) => ({ ...d, scenarios: [...d.scenarios, n] })); setId(n.id); };
  const change = (patch: Partial<Scenario>) => sc && save((d) => ({ ...d, scenarios: d.scenarios.map((x) => x.id === sc.id ? { ...x, ...patch } : x) }));
  const set = sc ? setForTerm(sets, sc.termId) : undefined;
  const scoped = sc ? scopeSections(sections, sc, data.requests) : [];
  const blocks = (set?.blocks ?? []).filter((b) => blockRequired(b, settings));
  const courseNos = [...new Set(Object.values(data.requests).flatMap((r) => r.map((x) => x.courseNo)))].sort();
  const demand = (no: string, alt: boolean) => Object.values(data.requests).filter((r) => r.some((x) => x.courseNo === no && !!x.alt === alt)).length;
  const teachers = [...new Set(scoped.flatMap((c) => c.teacherIds))];
  const [tch, setTch] = useState("");
  const person = (pid: string) => { const u = users.find((x) => x.personId === pid); return u ? `${u.last}, ${u.first}` : pid; };
  const run = () => {
    if (!sc) return;
    const err = validateScenario(sc); if (err) { toast.error(err); return; }
    if (!Object.keys(data.requests).length) { toast.error("Add course requests first."); return; }
    const result = runScheduler({ scenario: sc, sections, set, studentIds: students.map((u) => u.personId).filter((p) => data.requests[p]?.length), requests: data.requests, settings });
    change({ result }); toast.success(`Scheduler finished: ${result.stats.met} of ${result.stats.requests} requests scheduled`);
  };
  const r = sc?.result;
  return <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
    <Panel title="Scenarios" right={<Button size="sm" onClick={add}><Plus className="size-4" />New</Button>}>
      <ul>{mine.map((s) => <li key={s.id}><button onClick={() => setId(s.id)} className={`block w-full border-b border-vc-line px-3 py-2 text-left ${s.id === sc?.id ? "bg-vc-bar font-semibold" : ""}`}>{s.name}<div className="text-[11px] font-normal text-muted-foreground">{termLabel(s.termId)}{s.result ? ` · ${Math.round(s.result.stats.met / Math.max(1, s.result.stats.requests) * 100)}% scheduled` : ""}</div></button></li>)}{!mine.length && <li className="p-4 text-center text-muted-foreground">No scenarios for this year.</li>}</ul>
    </Panel>
    {!sc ? <div className="py-16 text-center text-muted-foreground">Create a scenario to begin.</div> : <div className="min-w-0 space-y-3">
      <Panel title="Scenario" right={<span className="flex gap-2 font-normal"><Button size="sm" onClick={run}><Play className="size-4" />Run Scheduler</Button><Button size="sm" variant="outline" onClick={() => { if (window.confirm(`Delete ${sc.name}?`)) { save((d) => ({ ...d, scenarios: d.scenarios.filter((x) => x.id !== sc.id) })); setId(""); } }}><Trash2 className="size-4" />Delete</Button></span>}>
        <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label>Name<input aria-label="Scenario name" className={`${inp} w-full`} value={sc.name} onChange={(e) => change({ name: e.target.value })} /></label>
          <label>Term<select aria-label="Term" className={`${inp} w-full`} value={sc.termId} onChange={(e) => change({ termId: e.target.value, result: undefined })}>{terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
          <label>Scheduling method<select aria-label="Scheduling method" className={`${inp} w-full`} value={sc.method} onChange={(e) => change({ method: e.target.value as Method })}>{(Object.keys(METHOD_LABEL) as Method[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}</select></label>
          <label>Class size limit<input aria-label="Class size limit" type="number" min={1} className={`${inp} w-full`} value={sc.maxSize} onChange={(e) => change({ maxSize: Number(e.target.value) })} /></label>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 px-3 pb-3">
          <label className="flex items-center gap-2"><input type="checkbox" checked={sc.placeClasses} onChange={(e) => change({ placeClasses: e.target.checked })} />Put classes without a block into a block</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={sc.keepEnrolled} onChange={(e) => change({ keepEnrolled: e.target.checked })} />Keep students already enrolled</label>
          <span className="text-muted-foreground">Classes marked “keep this schedule” are never changed.</span>
        </div>
        {!set && <p className="flex items-center gap-2 px-3 pb-3 text-destructive"><TriangleAlert className="size-4" />No scheduling set covers {termLabel(sc.termId)}. Add one under Scheduling Sets.</p>}
      </Panel>
      <Panel title="Constraints">
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Course</th><th>Requests</th><th>Alt.</th><th>Classes</th><th>Size limit</th><th>Allowed blocks (none selected = any)</th></tr></thead><tbody>
          {courseNos.map((no) => { const allowed = sc.constraints?.courseBlocks?.[no] ?? []; return <tr key={no} className="border-b border-vc-line align-top">
            <td className="px-2 py-1.5">{no}: {courses.find((c) => c.id === no)?.name}</td><td>{demand(no, false)}</td><td>{demand(no, true)}</td><td>{scoped.filter((c) => c.courseNo === no).length}</td>
            <td><input aria-label={`Size limit for ${no}`} type="number" min={1} className={`${inp} w-16`} value={capacityFor(sc, no)} onChange={(e) => change({ capacity: { ...sc.capacity, [no]: Number(e.target.value) } })} /></td>
            <td className="py-1"><div className="flex flex-wrap gap-1">{blocks.map((b) => <button key={b.id} type="button" className={chip(allowed.includes(b.id))} onClick={() => change({ constraints: { ...sc.constraints, courseBlocks: { ...sc.constraints?.courseBlocks, [no]: allowed.includes(b.id) ? allowed.filter((x) => x !== b.id) : [...allowed, b.id] } } })}>{b.name}</button>)}</div></td></tr>; })}
          {!courseNos.length && <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Course requests appear here once students have them.</td></tr>}
        </tbody></table></div>
        <div className="border-t border-vc-line p-3"><div className="mb-1 font-semibold">Teacher availability</div>
          <select aria-label="Teacher" className={inp} value={tch} onChange={(e) => setTch(e.target.value)}><option value="">Choose a teacher…</option>{teachers.map((t) => <option key={t} value={t}>{person(t)}</option>)}</select>
          {tch && <div className="mt-2 flex flex-wrap items-center gap-1"><span className="mr-2 text-muted-foreground">Not available in:</span>{blocks.map((b) => { const off = sc.constraints?.teacherBlocked?.[tch] ?? []; return <button key={b.id} type="button" className={chip(off.includes(b.id))} onClick={() => change({ constraints: { ...sc.constraints, teacherBlocked: { ...sc.constraints?.teacherBlocked, [tch]: off.includes(b.id) ? off.filter((x) => x !== b.id) : [...off, b.id] } } })}>{b.name}</button>; })}</div>}
          {Object.entries(sc.constraints?.teacherBlocked ?? {}).filter(([, v]) => v.length).map(([t, v]) => <div key={t} className="mt-1 text-muted-foreground">{person(t)}: not in {v.map((b) => blocks.find((x) => x.id === b)?.name ?? b).join(", ")}</div>)}
        </div>
      </Panel>
      {r && <Panel title={`Results · ${new Date(r.ranAt).toLocaleString()}`} right={<Button size="sm" onClick={() => { if (!window.confirm("Apply these results? Class blocks and rosters change for every class in this run (classes marked keep this schedule are skipped).")) return; apply((all) => applyResult(all, r)); toast.success("Schedule applied to classes"); }}>Apply to Schedule</Button>}>
        <div className="grid gap-2 p-3 sm:grid-cols-3 lg:grid-cols-6">{([["Requests met", `${Math.round(r.stats.met / Math.max(1, r.stats.requests) * 100)}%`], ["Scheduled", `${r.stats.met} / ${r.stats.requests}`], ["Used alternates", r.stats.viaAlternate], ["Not scheduled", r.stats.unmet], ["Fully scheduled students", `${r.stats.fullySatisfied} / ${r.stats.students}`], ["Class size", `${r.stats.sizeMin}–${r.stats.sizeMax} (avg ${r.stats.sizeAvg})`]] as const).map(([k, v]) => <div key={k} className="border border-vc-line p-2"><div className="text-[11px] uppercase text-muted-foreground">{k}</div><div className="text-[18px] font-semibold">{v}</div></div>)}</div>
        <div className="overflow-x-auto"><table className="w-full"><thead><tr className="border-y border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Class</th><th>Teacher</th><th>Block</th><th>Students</th></tr></thead><tbody>
          {scoped.map((c) => { const b = r.blocks[c.id]?.blockId ?? c.scheduleBlockId; const un = r.unplaced.find((u) => u.sectionId === c.id); return <tr key={c.id} className="border-b border-vc-line"><td className="px-2 py-1.5">{c.code || c.id}: {c.name}</td><td>{c.teacherIds.map(person).join(", ")}</td><td>{un ? <span className="text-destructive">{un.reason}</span> : set?.blocks.find((x) => x.id === b)?.name ?? "—"}</td><td>{r.rosters[c.id]?.length ?? 0} / {capacityFor(sc, c.courseNo)}</td></tr>; })}
        </tbody></table></div>
        {r.unmet.length > 0 && <div className="border-t border-vc-line p-3"><div className="mb-1 flex items-center gap-2 font-semibold"><TriangleAlert className="size-4 text-destructive" />Requests that could not be scheduled ({r.unmet.length})</div>
          <ul className="max-h-[260px] space-y-0.5 overflow-auto">{r.unmet.map((u, i) => <li key={`${u.studentId}-${u.courseNo}-${i}`}><b>{person(u.studentId)}</b> · {u.courseNo}: {courses.find((c) => c.id === u.courseNo)?.name} — <span className="text-muted-foreground">{u.reason}</span></li>)}</ul></div>}
      </Panel>}
    </div>}
  </div>;
}
