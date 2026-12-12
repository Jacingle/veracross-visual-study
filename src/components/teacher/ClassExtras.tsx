import { Link } from "@tanstack/react-router";
import { addDays, addMonths, format, getDay, getDaysInMonth, isSameDay, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { LessonPlanEditor } from "@/components/teacher/LessonPlanEditor";
import { blankPlan, plansOn, type LessonPlan } from "@/lib/lesson-plans";
import { clockMinutes, fmtClock, meetingsOn } from "@/lib/scheduling";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { scoreOf } from "@/lib/gradebook";
import { isoDay, useSchool, type ClassPrefs, type Section } from "@/lib/school-store";
import { today, type Assignment, type Student } from "@/lib/sis-data";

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

/** A Veracross-style switch: 41 x 21, white thumb, teal when on, red when off. A locked one is set by the school and can't be changed. */
function Switch({ on, locked, label, onChange }: { on: boolean; locked?: boolean; label: string; onChange?: (v: boolean) => void }) {
  const bg = locked ? "bg-[#a6ebd9]" : on ? "bg-[#3aa595]" : "bg-[#e5473f]";
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={locked} onClick={() => onChange?.(!on)} className={`relative h-[21px] w-[41px] shrink-0 rounded-full ${bg} ${locked ? "cursor-default" : "cursor-pointer"}`}>
      <span className={`absolute top-[2px] size-[17px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,.3)] ${on ? "left-[22px]" : "left-[2px]"}`} />
    </button>
  );
}
/** One settings row, centred in a slot of the given height: label on the left, control right-aligned 74px from the card's edge. */
function SettingRow({ label, height, dim, lock, children }: { label: string; height: number; dim?: boolean; lock?: boolean; children: ReactNode }) {
  return (
    <div style={{ height }} className="relative flex items-center pl-[42.5px] pr-[74px]">
      <span className={`text-[13.2px] leading-[18px] ${dim ? "text-[#7f8892]" : "text-[#262626]"}`}>{label}</span>
      <div className="ml-auto flex items-center">{children}</div>
      {lock && <Lock aria-label="Set by your school" className="absolute right-[57px] size-[11px] text-[#4a4a4a]" strokeWidth={2.6} />}
    </div>
  );
}
function SettingCard({ title, last, children }: { title: string; last?: boolean; children: ReactNode }) {
  return (
    <section className={`rounded-[12px] border border-[#e6e6e6] bg-white pb-[15px] ${last ? "" : "mb-[17px]"}`}>
      <h3 className="h-[39px] pl-[23.5px] pt-[18.5px] text-[16.7px] font-medium leading-[20px] text-[#2a2a2a]">{title}</h3>
      {children}
    </section>
  );
}
function LabelInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <SettingRow label={label} height={57}>
      <input aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute right-[74px] top-[11.5px] h-[33.5px] rounded-[6px] border border-[#dcdcdc] bg-white pl-[11.5px] pr-2 text-[13.2px] text-[#2a2a2a] shadow-[0_1px_2px_rgba(0,0,0,.06)] outline-none focus:border-[#9ec9e8]" style={{ left: "calc(50% - 25px)" }} />
    </SettingRow>
  );
}
/** Teacher Settings tab. Drawn in the screenshot's own pixels (the class page scales it), in a column that starts 16.5px right of the sidebar. */
export function ClassSettings({ c }: { c: Section }) {
  const { update } = useSchool();
  const p = c.classPrefs ?? {};
  const set = (patch: ClassPrefs) => update((s) => ({ ...s, sections: s.sections.map((x) => (x.id === c.id ? { ...x, classPrefs: { ...x.classPrefs, ...patch } } : x)) }));
  return (
    <div className="pb-[16px] pl-[16.5px] pr-[16px] pt-[16px]">
      <SettingCard title="Students">
        <SettingRow label="Display Students Page?" height={46} dim lock><Switch on locked label="Display Students Page?" /></SettingRow>
        <LabelInput label="Students Page Label" value={p.studentsLabel ?? "Students"} onChange={(v) => set({ studentsLabel: v })} />
      </SettingCard>
      <SettingCard title="Attendance">
        <SettingRow label="Display Attendance Page?" height={46} dim lock><Switch on locked label="Display Attendance Page?" /></SettingRow>
        <LabelInput label="Attendance Page Label" value={p.attendanceLabel ?? "Attendance"} onChange={(v) => set({ attendanceLabel: v })} />
        <SettingRow label="Treat Class Notes as Sensitive Data?" height={46}><Switch on={p.notesSensitive ?? true} label="Treat Class Notes as Sensitive Data?" onChange={(v) => set({ notesSensitive: v })} /></SettingRow>
        <SettingRow label="Hide Sensitive Data by Default?" height={46}><Switch on={p.hideSensitive ?? false} label="Hide Sensitive Data by Default?" onChange={(v) => set({ hideSensitive: v })} /></SettingRow>
        <SettingRow label="Hide Student Photos by Default?" height={45.5}><Switch on={p.hidePhotos ?? false} label="Hide Student Photos by Default?" onChange={(v) => set({ hidePhotos: v })} /></SettingRow>
        <SettingRow label="Group Students by Cohort Status by Default?" height={46}><Switch on={p.groupByCohort ?? false} label="Group Students by Cohort Status by Default?" onChange={(v) => set({ groupByCohort: v })} /></SettingRow>
      </SettingCard>
      <SettingCard title="Gradebook" last>
        <SettingRow label="Display Gradebook Page?" height={46} dim lock><Switch on locked label="Display Gradebook Page?" /></SettingRow>
      </SettingCard>
    </div>
  );
}
