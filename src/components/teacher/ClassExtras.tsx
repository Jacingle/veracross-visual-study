import { Link } from "@tanstack/react-router";
import { addDays, addMonths, format, getDay, getDaysInMonth, isSameDay, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { useState } from "react";
import { LessonPlanEditor } from "@/components/teacher/LessonPlanEditor";
import { blankPlan, plansOn, type LessonPlan } from "@/lib/lesson-plans";
import { clockMinutes, fmtClock, meetingsOn } from "@/lib/scheduling";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { scoreOf } from "@/lib/gradebook";
import { isoDay, useSchool, type Section } from "@/lib/school-store";
import { classCode, teacherFull, today, type Assignment, type Student } from "@/lib/sis-data";
import { termLabel } from "@/lib/terms";

const h = "px-6 pb-3 pt-5 text-[20px] font-medium";

/** Past-due assignments that still have ungraded students. */
export function ClassNotifications({ c, list, roster }: { c: Section; list: Assignment[]; roster: Student[] }) {
  const { scores } = useSchool();
  const items = list.filter((a) => a.due < today()).map((a) => ({ a, missing: roster.filter((s) => scoreOf(scores, a, s.id) === undefined).length })).filter((x) => x.missing > 0).reverse().slice(0, 12);
  return (
    <div><h2 className={h}>Notifications</h2>
      <div className="px-6 pb-6">{items.length ? items.map(({ a, missing }) => (
        <Link key={a.id} to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "assignments", aid: a.id, sub: "students" }} className="mb-2 flex items-center justify-between rounded-[6px] bg-[#f4f4f4] px-4 py-3 text-[14px] hover:bg-vc-select">
          <span><b className="font-semibold">{a.title}</b> <span className="text-vc-gray">was due {format(a.due, "MMM d")}</span></span><span className="text-destructive">{missing} ungraded</span></Link>))
        : <p className="py-10 text-center text-[14px] text-muted-foreground">You're all caught up. There are no ungraded past-due assignments.</p>}</div></div>
  );
}

/** The class calendar: a month of due dates and lesson plans, with a calendar | lesson plans toggle. */
export function ClassCalendar({ c, list }: { c: Section; list: Assignment[] }) {
  const { lessonPlans, schedulingSets, user } = useSchool();
  const [view, setView] = useState<"calendar" | "plans">("calendar");
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [edit, setEdit] = useState<{ plan: LessonPlan; existing: boolean } | null>(null);
  const start = startOfWeek(month, { weekStartsOn: 0 });
  const weeks = Math.ceil((getDay(month) + getDaysInMonth(month)) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  const open = (d: Date) => { const iso = isoDay(d); const ex = plansOn(lessonPlans, c.id, iso)[0]; setEdit({ plan: ex ?? blankPlan(c.id, iso, user?.personId ?? ""), existing: !!ex }); };
  const plans = (lessonPlans ?? []).filter((p) => p.courseId === c.id).sort((a, b) => a.date.localeCompare(b.date));
  const btn = "h-[30px] border border-[#ccc] bg-[#f6f6f6] px-3 text-[13px] hover:bg-white";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 px-6 pb-3 pt-4">
        <button type="button" onClick={() => open(new Date())} className="h-[32px] bg-[#5cb85c] px-4 text-[13px] font-semibold text-white shadow-sm hover:bg-[#4cae4c]">Write Lesson Plan</button>
        <div className="flex">{(["calendar", "plans"] as const).map((v) => <button key={v} type="button" onClick={() => setView(v)} className={`h-[30px] border border-[#ccc] px-3 text-[13px] ${view === v ? "bg-[#e8eefb] font-semibold text-[#41578c]" : "bg-[#f6f6f6]"}`}>{v === "plans" ? "lesson plans" : "calendar"}</button>)}</div>
        {view === "calendar" && <>
          <h2 className="ml-3 text-[24px] font-light">{format(month, "MMMM yyyy")}</h2>
          <div className="ml-auto flex gap-1"><button type="button" className={btn} onClick={() => setMonth(addMonths(month, -1))}>Previous</button><button type="button" className={btn} onClick={() => setMonth(startOfMonth(new Date()))}>Today</button><button type="button" className={btn} onClick={() => setMonth(addMonths(month, 1))}>Next</button></div>
        </>}
      </div>
      {view === "calendar" ? (
        <div className="px-6 pb-6">
          <div className="grid grid-cols-7 border-l border-t border-[#ddd] text-[12px]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((n) => <div key={n} className="border-b border-r border-[#ddd] bg-[#f5f5f5] px-1.5 py-1 text-right font-semibold text-vc-gray">{n}</div>)}
            {days.map((d) => {
              const due = list.filter((a) => isSameDay(a.due, d));
              const ps = plansOn(lessonPlans, c.id, isoDay(d));
              const meets = meetingsOn(c, schedulingSets, d);
              return (
                <div key={+d} onDoubleClick={() => open(d)} className={`min-h-[96px] border-b border-r border-[#ddd] p-1 ${isSameDay(d, new Date()) ? "bg-[#fffbe3]" : d.getMonth() !== month.getMonth() ? "bg-[#fafafa] text-[#aaa]" : ""}`}>
                  <div className="text-right text-vc-gray">{format(d, "d")}</div>
                  {meets.map((m, i) => <div key={i} className="mb-0.5 truncate rounded-sm bg-[#e8eefb] px-1 text-[11px] text-[#41578c]">{[m.start && fmtClock(clockMinutes(m.start) ?? 0).replace(/^0/, "").replace(":00", "").replace(" AM", "a").replace(" PM", "p"), m.name || c.block].filter(Boolean).join(" ")}</div>)}
                  {ps.map((p) => <button key={p.id} type="button" onClick={() => setEdit({ plan: p, existing: true })} className="mb-0.5 block w-full truncate rounded-sm bg-[#41578c] px-1 text-left text-[11px] font-semibold uppercase text-white">{p.title || "Lesson plan"}</button>)}
                  {due.map((a) => <Link key={a.id} to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "assignments", aid: a.id }} className="block truncate text-[12px] font-semibold text-[#2f72d6] hover:underline">{a.title}</Link>)}
                </div>);
            })}
          </div>
          <p className="mt-2 text-[12px] text-vc-gray">Double-click a day to write a lesson plan for it.</p>
        </div>
      ) : (
        <ul className="px-6 pb-6">{plans.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-b border-[#eee] py-2 text-[14px]">
            <span className="w-[110px] text-vc-gray">{format(parseISO(p.date), "EEE, MMM d")}</span>
            <button type="button" onClick={() => setEdit({ plan: p, existing: true })} className="font-semibold text-vc-link-strong hover:underline">{p.title || "(no title)"}</button>
            <span className="ml-auto text-[12px] text-vc-gray">{p.status}</span>
          </li>))}
          {!plans.length && <li className="py-8 text-[14px] text-vc-gray">No lesson plans yet for this class.</li>}</ul>
      )}
      <LessonPlanEditor plan={edit?.plan ?? null} existing={!!edit?.existing} onClose={() => setEdit(null)} />
    </div>
  );
}

export function ClassPhotos({ roster }: { roster: Student[] }) {
  return (
    <div><h2 className={h}>Photos</h2>
      <div className="grid grid-cols-2 gap-4 px-6 pb-6 sm:grid-cols-4 lg:grid-cols-6">{roster.map((s) => (
        <div key={s.id} className="text-center"><PersonPhoto personId={s.id} className="mx-auto aspect-square w-full max-w-[120px] rounded-[8px]" /><div className="mt-1.5 text-[14px] font-semibold leading-tight">{s.first}</div><div className="text-[14px] text-vc-gray">{s.last}</div></div>))}
        {!roster.length && <p className="col-span-full py-10 text-center text-[14px] text-muted-foreground">No students are enrolled yet.</p>}</div></div>
  );
}

export function ClassSettings({ c, count }: { c: Section; count: number }) {
  const rows: [string, string][] = [["Class", `${classCode(c.id)}: ${c.name}`], ["Teacher", c.teacherIds.map(teacherFull).join(", ") || "—"], ["Block", c.block || "—"], ["Room", c.room || "—"], ["Terms", c.terms.map(termLabel).join(", ")], ["Students", String(count)], ["Published to portals", c.published ? "Yes" : "No"]];
  return (
    <div><h2 className={h}>Settings</h2>
      <dl className="grid max-w-[640px] grid-cols-[170px_minmax(0,1fr)] gap-y-2 px-6 pb-4 text-[14px]">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-vc-gray">{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="px-6 pb-6 text-[13px] text-vc-gray">Class details are managed by an administrator. Class website options are under <Link to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "website" }} className="text-vc-link-strong hover:underline">Website</Link>.</p></div>
  );
}
