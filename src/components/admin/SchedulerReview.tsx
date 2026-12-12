import { ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/admin/AxiomShell";
import { Button } from "@/components/ui/button";
import { capacityFor, coursesWithUnfulfilled, minCapacityFor, requestSummary, scenarioTermIds, scopeSections, studentGrid, type CourseRequest, type Scenario, type SchedSection } from "@/lib/auto-scheduler";
import { changeSection, enrollStudent, placementFor, withdrawStudent, type ReviewSection } from "@/lib/schedule-review";
import type { ReviewSettings } from "@/lib/schedule-review";
import type { SchedulingSet } from "@/lib/scheduling";
import { useSchool } from "@/lib/school-store";
import { termLabel } from "@/lib/terms";

type Person = { personId: string; first: string; last: string; preferred?: string | undefined };
const inp = "h-8 border border-vc-line bg-background px-2 text-[13px]";
const nameOf = (u: Person) => `${u.last}, ${u.preferred || u.first}`;
type Filter = "" | "all" | "some" | "none" | "notes";

/**
 * Review after Create Student Schedules (the Blackbaud "View results" page): how many students have every requirement in a
 * class, which courses still have unfulfilled requests, and each student's schedule, where the administrator can change it.
 * Fulfilled means the student is in a class of the course right now, so it follows every change made here.
 */
export function SchedulerReview({ sc, students, requests, courses, sets, settings }: { sc: Scenario; students: Person[]; requests: Record<string, CourseRequest[]>; courses: { id: string; name: string }[]; sets: SchedulingSet[]; settings: ReviewSettings | undefined }) {
  const { sections, update } = useSchool();
  const all = sections as unknown as SchedSection[];
  const termIds = scenarioTermIds(sc);
  const [pick, setPick] = useState("");
  const [filter, setFilter] = useState<Filter>("");
  const withRequests = useMemo(() => students.filter((u) => requests[u.personId]?.length), [students, requests]);
  const ids = withRequests.map((u) => u.personId);
  const unmet = sc.result?.unmet ?? [];
  const summary = useMemo(() => requestSummary({ studentIds: ids, requests, sections: all, termIds }), [ids.join(","), requests, all, termIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const gaps = useMemo(() => coursesWithUnfulfilled({ studentIds: ids, requests, sections: all, termIds, capacity: (no) => capacityFor(sc, no) }), [ids.join(","), requests, all, termIds.join(","), sc]); // eslint-disable-line react-hooks/exhaustive-deps
  const grids = useMemo(() => new Map(withRequests.map((u) => [u.personId, studentGrid({ scenario: sc, sections: all, sets, ...(settings ? { settings } : {}), studentId: u.personId, requests: requests[u.personId]!, unmet })])), [withRequests, requests, sc, all, sets, settings, unmet]);
  const scoped = scopeSections(all, sc, requests);
  const courseName = (no: string) => courses.find((c) => c.id === no)?.name ?? no;
  const openBlocks = [...grids.values()].reduce((n, g) => n + g.terms.reduce((m, t) => m + t.rows.filter((r) => r.kind === "open").length, 0), 0);
  const overloaded = [...grids.values()].filter((g) => g.messages.some((m) => m.startsWith("More requirements"))).length;
  const underMin = scoped.filter((c) => c.studentIds.length < minCapacityFor(sc, c.courseNo));
  const statusOf = (id: string): Filter => { const g = grids.get(id)!; const need = g.statuses.filter((x) => x.kind === "required"); return need.some((x) => x.status !== "fulfilled") ? "some" : "all"; };
  const list = withRequests.filter((u) => !filter || (filter === "notes" ? grids.get(u.personId)!.messages.length > 0 : statusOf(u.personId) === filter));
  const cur = list.find((u) => u.personId === pick) ?? list[0];
  const at = cur ? list.indexOf(cur) : -1;
  const step = (d: number) => { const n = list[at + d]; if (n) setPick(n.personId); };
  const tile = (k: string, v: string | number, bad = false) => <div key={k} className={`border p-2 ${bad ? "border-destructive" : "border-vc-line"}`}><div className="text-[11px] uppercase text-muted-foreground">{k}</div><div className="text-[18px] font-semibold">{v}</div></div>;

  return <div className="space-y-3">
    <Panel title={`Student Schedule Results${sc.result ? ` · last created ${new Date(sc.result.ranAt).toLocaleString()}` : ""}`}>
      {!sc.result && <p className="border-b border-vc-line bg-vc-bar px-3 py-2">No student schedules have been created for this year yet. Choose Create Student Schedules to put students in classes. The numbers below show who is in a class now.</p>}
      <div className="grid gap-2 p-3 sm:grid-cols-3 lg:grid-cols-5">
        {tile("Students with all requirements fulfilled", `${summary.allFulfilled} / ${summary.students}`)}
        {tile("Students with some unfulfilled", summary.someUnfulfilled, summary.someUnfulfilled > 0)}
        {tile("Students with no requests", summary.noRequests)}
        {tile("Requirements fulfilled", `${summary.requirementsFulfilled} / ${summary.requirements}`)}
        {tile("Requests fulfilled", `${summary.requestsFulfilled} / ${summary.requests}`)}
        {tile("Blocks with no class", openBlocks, openBlocks > 0)}
        {tile("Too many requirements", overloaded, overloaded > 0)}
        {tile("Classes under minimum size", underMin.length, underMin.length > 0)}
        {tile("Terms", termIds.map(termLabel).join(" + "))}
      </div>
      <p className="px-3 pb-3 text-muted-foreground">Fulfilled means the student is in a class of that course. Unfulfilled means not in a class yet. A student counts as fully scheduled when every requirement is fulfilled; requests and alternates do not change that.</p>
    </Panel>

    {gaps.length > 0 && <Panel title={`Courses with Unfulfilled Requests (${gaps.length})`}>
      <div className="overflow-x-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Course</th><th>Unfulfilled</th><th>Requested seats</th><th>Classes</th><th>Seats open</th></tr></thead><tbody>
        {gaps.map((g) => <tr key={g.courseNo} className="border-b border-vc-line"><td className="px-2 py-1.5">{g.courseNo}: {courseName(g.courseNo)}</td><td className="font-semibold text-destructive">{g.unfulfilled}</td><td>{g.requested}</td><td>{g.sections}</td><td>{g.seats}</td></tr>)}
      </tbody></table></div>
    </Panel>}

    <Panel title={`Classes (${scoped.length})`}>
      <div className="max-h-[260px] overflow-auto"><table className="w-full"><thead><tr className="border-b border-vc-line text-left text-[11px] uppercase text-muted-foreground"><th className="px-2 py-1.5">Class</th><th>Semesters</th><th>Block</th><th>Students</th></tr></thead><tbody>
        {scoped.map((c) => { const set = sets.find((x) => x.id === c.scheduleSetId); const min = minCapacityFor(sc, c.courseNo); const n = c.studentIds.length; return <tr key={c.id} className="border-b border-vc-line"><td className="px-2 py-1.5">{c.code || c.id}: {c.name}</td><td>{c.terms.filter((t) => termIds.includes(t)).map((t) => termLabel(t)).join(" + ")}</td><td>{set?.blocks.find((b) => b.id === c.scheduleBlockId)?.name ?? "—"}</td><td className={n < min ? "font-semibold text-destructive" : ""}>{n} / {capacityFor(sc, c.courseNo)}{n < min ? ` (minimum ${min})` : ""}</td></tr>; })}
      </tbody></table></div>
    </Panel>

    <Panel title="Student Schedules">
      <div className="flex flex-wrap items-center gap-3 border-b border-vc-line p-3">
        <label className="flex items-center gap-2">Show<select aria-label="Student filter" className={inp} value={filter} onChange={(e) => setFilter(e.target.value as Filter)}><option value="">All students with requests</option><option value="all">All requirements fulfilled</option><option value="some">Some unfulfilled</option><option value="notes">Students with notes</option></select></label>
        <select aria-label="Student" className={`${inp} w-60`} value={cur?.personId ?? ""} onChange={(e) => setPick(e.target.value)}>{list.map((u) => <option key={u.personId} value={u.personId}>{nameOf(u)}{grids.get(u.personId)!.messages.length ? " ⚠" : ""}</option>)}</select>
        <Button size="icon" variant="outline" className="size-8" aria-label="Previous student" disabled={at <= 0} onClick={() => step(-1)}><ChevronLeft className="size-4" /></Button>
        <span className="min-w-[70px] text-center text-muted-foreground">{at >= 0 ? `${at + 1} of ${list.length}` : `– of ${list.length}`}</span>
        <Button size="icon" variant="outline" className="size-8" aria-label="Next student" disabled={at < 0 || at >= list.length - 1} onClick={() => step(1)}><ChevronRight className="size-4" /></Button>
      </div>
      {cur ? <StudentSchedule key={cur.personId} sc={sc} student={cur} grid={grids.get(cur.personId)!} courseName={courseName} sets={sets} update={update} sections={sections as unknown as (ReviewSection & SchedSection)[]} requests={requests[cur.personId] ?? []} /> : <p className="py-8 text-center text-muted-foreground">No students to review.</p>}
    </Panel>
  </div>;
}

type Update = ReturnType<typeof useSchool>["update"];

/** One student: every block of every term with the class in it, and controls to change a section, drop a class or add one. */
function StudentSchedule({ sc, student, grid, courseName, sets, update, sections, requests }: { sc: Scenario; student: Person; grid: ReturnType<typeof studentGrid>; courseName: (no: string) => string; sets: SchedulingSet[]; update: Update; sections: (ReviewSection & SchedSection)[]; requests: CourseRequest[] }) {
  const id = student.personId;
  const mine = sections.filter((c) => c.studentIds.includes(id));
  const asked = new Set(requests.map((r) => r.courseNo));
  const sec = (sid?: string) => sections.find((c) => c.id === sid);
  const blockName = (c: SchedSection) => sets.find((x) => x.id === c.scheduleSetId)?.blocks.find((b) => b.id === c.scheduleBlockId)?.name ?? "no block";
  const label = (c: SchedSection, conflicts: number) => `${c.code} · ${blockName(c)} · ${c.studentIds.length}/${capacityFor(sc, c.courseNo)}${c.studentIds.length >= capacityFor(sc, c.courseNo) ? " full" : ""}${conflicts ? " · conflict" : ""}`;
  const write = (fn: (all: typeof sections) => typeof sections, done: string) => { update((s) => ({ ...s, sections: fn(s.sections as unknown as typeof sections) as unknown as typeof s.sections })); toast.success(done); };
  const move = (from: string, toId: string) => {
    const to = sec(toId); if (!to) return;
    const fit = placementFor({ candidate: to, mine, sets, replacing: from });
    if (fit.conflicts.length && !window.confirm(`${fit.conflicts.join(" ")} Change anyway?`)) return;
    write((all) => changeSection(all, id, from, toId), `Changed to ${to.code}`);
  };
  const add = (toId: string) => {
    const to = sec(toId); if (!to) return;
    const fit = placementFor({ candidate: to, mine, sets });
    if (fit.conflicts.length && !window.confirm(`${fit.conflicts.join(" ")} Add anyway?`)) return;
    write((all) => enrollStudent(all, toId, id), `${to.name} added`);
  };
  const drop = (c: SchedSection) => { if (window.confirm(`Drop ${c.name} (${c.code}) for ${nameOf(student)}? This removes it from all of its terms.`)) write((all) => withdrawStudent(all, c.id, id), `${c.name} dropped`); };

  return <div className="space-y-3 p-3">
    <div className="font-semibold">{nameOf(student)}</div>
    {grid.messages.length > 0 ? <ul className="space-y-1">{grid.messages.map((m, i) => <li key={i} className="flex items-start gap-2 bg-vc-danger-soft px-2 py-1"><TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />{m}</li>)}</ul> : <p className="text-vc-success">Every block has a class and every requirement is in a class.</p>}
    <div>
      <div className="mb-1 font-semibold">Course requests</div>
      <ul className="flex flex-wrap gap-1.5">{grid.statuses.map((x) => <li key={x.courseNo} className={`border px-2 py-0.5 ${x.status === "fulfilled" ? "border-vc-success text-vc-success" : x.status === "unfulfilled" ? "border-destructive text-destructive" : "border-vc-line text-muted-foreground"}`}>{x.courseNo}: {courseName(x.courseNo)} · {x.kind === "required" ? "requirement" : x.kind === "request" ? "request" : "alternate"} · <b>{x.status === "fulfilled" ? `in ${sec(x.sectionId)?.code ?? "class"}` : x.status === "unfulfilled" ? "not in a class" : "not needed"}</b></li>)}</ul>
    </div>
    <div className="grid gap-3 md:grid-cols-2">{grid.terms.map((t) => <table key={t.termId} className="w-full self-start border border-vc-line"><thead><tr className="bg-vc-bar text-left"><th className="px-2 py-1.5">{termLabel(t.termId)}</th><th>Class</th><th /></tr></thead><tbody>
      {t.rows.map((row) => {
        const c = sec(row.sectionId);
        const others = c ? sections.filter((x) => x.courseNo === c.courseNo && x.id !== c.id && x.terms.some((tt) => c.terms.includes(tt))) : [];
        const fits = !c ? sections.filter((x) => x.scheduleSetId === t.setId && x.scheduleBlockId === row.blockId && x.terms.includes(t.termId) && !mine.some((m) => m.courseNo === x.courseNo)).sort((a, b) => Number(asked.has(b.courseNo)) - Number(asked.has(a.courseNo)) || a.name.localeCompare(b.name)) : [];
        return <tr key={row.blockId} className={`border-t border-vc-line align-top ${row.kind === "open" ? "bg-vc-danger-soft" : row.kind === "free" ? "bg-vc-panel text-muted-foreground" : ""}`}>
          <td className="px-2 py-1.5">{row.blockName}</td>
          <td className="py-1.5">{c ? <>{c.name} <span className="text-muted-foreground">{c.code}</span></> : row.kind === "free" ? "Free Period" : <b className="text-destructive">Nothing scheduled</b>}</td>
          <td className="py-1 pr-2 text-right">
            {c && <span className="flex flex-wrap justify-end gap-1">
              {others.length > 0 && <select aria-label={`Change section of ${c.name}`} className={`${inp} w-36`} value="" onChange={(e) => e.target.value && move(c.id, e.target.value)}><option value="">Change section…</option>{others.map((o) => <option key={o.id} value={o.id}>{label(o, placementFor({ candidate: o, mine, sets, replacing: c.id }).conflicts.length)}</option>)}</select>}
              <Button size="sm" variant="outline" onClick={() => drop(c)}>Drop</Button>
            </span>}
            {!c && fits.length > 0 && <select aria-label={`Add a class to ${row.blockName} in ${termLabel(t.termId)}`} className={`${inp} w-44`} value="" onChange={(e) => e.target.value && add(e.target.value)}><option value="">Add a class…</option>{fits.map((o) => <option key={o.id} value={o.id}>{asked.has(o.courseNo) ? "★ " : ""}{o.name} · {label(o, placementFor({ candidate: o, mine, sets }).conflicts.length)}</option>)}</select>}
          </td>
        </tr>;
      })}
      {t.loose.map((lid) => <tr key={lid} className="border-t border-vc-line"><td className="px-2 py-1.5 text-muted-foreground">No block</td><td>{sec(lid)?.name}</td><td className="pr-2 text-right"><Button size="sm" variant="outline" onClick={() => { const c = sec(lid); if (c) drop(c); }}>Drop</Button></td></tr>)}
      {!t.rows.length && <tr><td colSpan={3} className="px-2 py-3 text-muted-foreground">No scheduling set covers this term.</td></tr>}
    </tbody></table>)}</div>
    <p className="text-[12px] text-muted-foreground">★ marks a course the student asked for. Changes save right away and update fulfilled and unfulfilled requests.</p>
  </div>;
}
