import { createFileRoute } from "@tanstack/react-router";
import { addDays, format, isSameDay, parseISO, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, ListTree, Pencil, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { LessonPlanEditor } from "@/components/teacher/LessonPlanEditor";
import { PortalShell } from "@/components/portal/PortalShell";
import { pageHead } from "@/lib/head";
import { blankPlan, plansOn, type LessonPlan } from "@/lib/lesson-plans";
import { clockMinutes, fmtClock, meetingsOn } from "@/lib/scheduling";
import { isoDay, toAssignment, useMySections, useSchool, type Section } from "@/lib/school-store";
import { classCode, courseTitle } from "@/lib/sis-data";

export const Route = createFileRoute("/teacher/planner")({
  head: () => pageHead("Planner", "Your classes, lesson plans and what is due, by day."),
  component: Planner,
});

type View = "timeline" | "today" | "week";
const TABS: { id: View; label: string; icon: typeof Clock }[] = [{ id: "timeline", label: "Timeline", icon: ListTree }, { id: "today", label: "Today", icon: Clock }, { id: "week", label: "This Week", icon: CalendarDays }];
const BAR: Record<string, string> = { HW: "#e0a030", QZ: "#d9534f", Test: "#d9534f", CL: "#2f72d6" };
const barOf = (short: string) => BAR[short] ?? "#2f72d6";

function Planner() {
  const { custom, schedulingSets, lessonPlans, user } = useSchool();
  const mine = useMySections();
  const [view, setView] = useState<View>("today");
  const [day, setDay] = useState(() => new Date());
  const [focus, setFocus] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ plan: LessonPlan; existing: boolean } | null>(null);
  const today = new Date();
  const by = user?.personId ?? "";

  const dueOn = (courseId: string, d: Date) => custom.filter((a) => a.courseId === courseId && isSameDay(parseISO(a.due), d)).map((a) => toAssignment(a));
  const rows = (d: Date) => mine.flatMap((c) => meetingsOn(c, schedulingSets, d).map((m) => ({ c, m }))).sort((a, b) => (clockMinutes(a.m.start) ?? 0) - (clockMinutes(b.m.start) ?? 0));
  const openPlan = (c: Section, d: Date) => { const iso = isoDay(d); const ex = plansOn(lessonPlans, c.id, iso)[0]; setEdit({ plan: ex ?? blankPlan(c.id, iso, by), existing: !!ex }); };

  const shown = useMemo(() => rows(day).filter((r) => !focus || r.c.id === focus), [day, focus, mine, schedulingSets]); // eslint-disable-line react-hooks/exhaustive-deps
  const monday = startOfWeek(day, { weekStartsOn: 1 });

  const Block = ({ c, m, d }: { c: Section; m: { start: string; end: string; name: string }; d: Date }) => {
    const plan = plansOn(lessonPlans, c.id, isoDay(d))[0];
    const due = dueOn(c.id, d);
    const s = clockMinutes(m.start), e = clockMinutes(m.end);
    return (
      <section className="px-[21px] pt-[24px]">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-[34px] font-bold leading-[40px] text-[#41578c]">{classCode(c.id)}</h2>
          <span className="text-[22px] font-light text-[#777]">{courseTitle(c)}</span>
        </div>
        <div className="mt-[6px] flex flex-wrap items-center gap-2 text-[13px] text-[#555]">
          <Clock className="size-3.5 text-[#888]" />
          {(m.name || c.block) && <span className="rounded-sm bg-[#e8eefb] px-1.5 py-px text-[11px] font-semibold uppercase text-[#41578c]">{m.name || c.block}</span>}
          <span className="uppercase">{s != null ? fmtClock(s) : m.start}{e != null && ` - ${fmtClock(e).replace(/^0/, "0")}`} · Room {c.room}</span>
          <span className="ml-3 flex gap-1.5">
            <button type="button" onClick={() => openPlan(c, d)} className="flex h-[26px] items-center gap-1 border border-[#ccc] bg-[#f6f6f6] px-2.5 text-[12px] font-semibold shadow-sm hover:bg-white">{plan ? <><Pencil className="size-3" />Edit Lesson Plan</> : <>Write Lesson Plan</>}</button>
            <button type="button" onClick={() => setFocus(focus === c.id ? null : c.id)} className="flex h-[26px] items-center gap-1 border border-[#ccc] bg-[#f6f6f6] px-2.5 text-[12px] font-semibold shadow-sm hover:bg-white"><Plus className="size-3" />Show</button>
          </span>
        </div>
        <div className="mt-[14px] border-t-2 border-[#b9c3d6]" />
        <div className="flex gap-[18px] py-[16px]">
          {plan && <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold">{plan.title || `${format(d, "EEEE")}'s Lesson Plan`}:</div>
            <div className="mt-1 text-[14px] leading-6 [&_a]:text-vc-link [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: plan.body }} />
            {plan.status === "Not Displayed" && <div className="mt-2 text-[11px] uppercase text-[#999]">Not displayed to students</div>}
          </div>}
          <div className={`bg-[#f0f0f0] p-[10px] ${plan ? "w-[300px] shrink-0" : "w-full"}`}>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#777]">Assignments</div>
            <div className="mt-1 text-[11px] font-semibold uppercase text-[#999]">Due</div>
            {due.length === 0 && <div className="mt-2 text-[13px] text-[#999]">Nothing due.</div>}
            <ul className="mt-2 space-y-[6px]">{due.map((a) => (
              <li key={a.id} className="flex items-center gap-2 border border-[#ddd] bg-background py-[7px] pr-2 text-[13px]" style={{ borderLeft: `4px solid ${barOf(a.short)}` }}>
                <span className="ml-2 rounded-sm px-1 text-[10px] font-bold uppercase text-white" style={{ background: barOf(a.short) }}>{a.short}</span>{a.title}
              </li>))}</ul>
          </div>
        </div>
      </section>
    );
  };

  return (
    <PortalShell portal="teacher" area="teacher">
      <div className="flex h-[70px] items-stretch border-b border-[#e3e3e3] bg-[#f5f5f5]">
        <h1 className="flex-1 self-center px-[21px] text-[24px] font-light leading-8">Planner</h1>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => { setView(id); if (id === "today") setDay(new Date()); }} aria-current={view === id ? "page" : undefined}
            className={`flex w-[136px] flex-col items-center justify-center gap-[6px] border-l border-[#e6e6e6] text-[12.5px] ${view === id ? "-mb-px bg-background text-[#4a9df0]" : "text-[#8a8a8a] hover:text-[#555]"}`}><Icon className="size-[22px]" />{label}</button>
        ))}
      </div>

      {view === "today" && <>
        <div className="flex flex-wrap items-center gap-3 border-b border-[#eee] px-[21px] py-[10px]">
          <button type="button" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))} className="text-[#41578c]"><ChevronLeft className="size-5" /></button>
          <CalendarDays className="size-[26px] text-[#4a9df0]" />
          <span className="text-[34px] font-light leading-none">{format(day, "MMM d")}</span>
          <span className="text-[12px] text-[#777]">{isSameDay(day, today) ? `Today ${format(day, "yyyy")}` : format(day, "EEEE yyyy")}</span>
          <button type="button" aria-label="Next day" onClick={() => setDay(addDays(day, 1))} className="text-[#41578c]"><ChevronRight className="size-5" /></button>
          <div className="ml-auto flex flex-wrap gap-1.5">{mine.map((c) => (
            <button key={c.id} type="button" onClick={() => setFocus(focus === c.id ? null : c.id)} className={`h-[26px] px-2.5 text-[12px] font-semibold ${focus === c.id ? "bg-[#41578c] text-white" : "bg-[#e8eefb] text-[#41578c]"}`}>{classCode(c.id)}</button>))}</div>
        </div>
        {shown.length === 0 ? <p className="px-[21px] py-10 text-[15px] text-[#777]">No classes meet on {format(day, "EEEE, MMMM d")}.</p> : shown.map((r) => <Block key={`${r.c.id}-${r.m.start}`} c={r.c} m={r.m} d={day} />)}
      </>}

      {view === "week" && (
        <div className="grid grid-cols-5 divide-x divide-[#eee]">
          {Array.from({ length: 5 }, (_, i) => addDays(monday, i)).map((d) => (
            <div key={d.toISOString()} className={`min-h-[320px] px-2 pb-4 ${isSameDay(d, today) ? "bg-[#fffbe3]" : ""}`}>
              <div className="py-2 text-[13px] font-semibold uppercase text-[#41578c]">{format(d, "EEE MMM d")}</div>
              {rows(d).map(({ c, m }) => { const plan = plansOn(lessonPlans, c.id, isoDay(d))[0]; return (
                <div key={`${c.id}-${m.start}`} className="mb-2 border border-[#ddd] bg-background p-2 text-[12px]">
                  <div className="font-bold text-[#41578c]">{classCode(c.id)}</div>
                  <div className="text-[#777]">{m.name || c.block} · {c.room}</div>
                  {plan && <div className="mt-1 truncate font-semibold">{plan.title || "Lesson plan"}</div>}
                  <div className="mt-1 text-[#777]">{dueOn(c.id, d).length} due</div>
                  <button type="button" onClick={() => openPlan(c, d)} className="mt-1 text-vc-link hover:underline">{plan ? "Edit Lesson Plan" : "Write Lesson Plan"}</button>
                </div>); })}
            </div>))}
        </div>
      )}

      {view === "timeline" && (
        <div className="px-[21px] py-4">
          {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d) => {
            const items = mine.flatMap((c) => [...plansOn(lessonPlans, c.id, isoDay(d)).map((p) => ({ k: `p${p.id}`, c, text: p.title || "Lesson plan", tag: "LP" })), ...dueOn(c.id, d).map((a) => ({ k: a.id, c, text: a.title, tag: a.short }))]);
            if (!items.length) return null;
            return (
              <div key={d.toISOString()} className="mb-5">
                <div className="border-b-2 border-[#b9c3d6] pb-1 text-[18px] font-light text-[#41578c]">{format(d, "EEEE, MMMM d")}</div>
                <ul className="mt-2 space-y-1.5">{items.map((it) => (
                  <li key={it.k} className="flex items-center gap-2 text-[14px]"><span className="rounded-sm px-1 text-[10px] font-bold uppercase text-white" style={{ background: it.tag === "LP" ? "#41578c" : barOf(it.tag) }}>{it.tag}</span><b className="text-[#41578c]">{classCode(it.c.id)}</b>{it.text}</li>))}</ul>
              </div>);
          })}
          <p className="text-[13px] text-[#999]">Showing the next two weeks.</p>
        </div>
      )}
      <LessonPlanEditor plan={edit?.plan ?? null} existing={!!edit?.existing} onClose={() => setEdit(null)} />
    </PortalShell>
  );
}
