import { createFileRoute, Link } from "@tanstack/react-router";
import { addDays, format, isSameDay, isWeekend, parseISO, startOfWeek } from "date-fns";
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
  const [weeks, setWeeks] = useState(0);
  const [details, setDetails] = useState(true);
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
                <span className="ml-2 text-[11px] font-bold uppercase" style={{ color: barOf(a.short) }}>{a.short}</span>{a.title}
              </li>))}</ul>
          </div>
        </div>
      </section>
    );
  };

  /** Every class down the left, a column for each school day, and what is due in each cell. */
  const timeline = () => {
    const first = (() => { let d = addDays(today, -1 + weeks * 7); while (isWeekend(d)) d = addDays(d, -1); return d; })();
    const days: Date[] = []; for (let d = first; days.length < 10; d = addDays(d, 1)) if (!isWeekend(d)) days.push(d);
    const cols = `grid-cols-[183px_repeat(${days.length},164px)]`;
    const head = "text-[11px] italic uppercase text-[#444]";
    const total = (d: Date) => mine.reduce((n, c) => n + dueOn(c.id, d).length, 0);
    const chip = (a: { id: string; title: string; short: string }, c: Section) => {
      const filled = a.short === "HW";
      return (
        <Link key={a.id} to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "assignments", aid: a.id }} className={`mb-[6px] flex h-[22px] items-center text-[11px] uppercase ${filled ? "bg-[#41578c] px-[7px] font-semibold text-white" : "border border-[#e2e2e2] bg-background shadow-[0_1px_1px_rgba(0,0,0,.05)]"}`} style={filled ? undefined : { borderLeft: `4px solid ${barOf(a.short)}` }}>
          <span className={`min-w-0 flex-1 truncate ${filled ? "" : "px-[6px] text-[#555]"}`}>{a.title}</span>
          {!filled && <span className="flex h-full items-center bg-[#eef0f6] px-[8px] font-bold text-[#41578c]">DUE</span>}
        </Link>);
    };
    return (
      <div>
        <div className="flex items-center justify-end gap-[8px] px-[21px] pb-[22px] pt-[14px] text-[11.5px] uppercase text-[#2f72d6]">
          <button type="button" onClick={() => setWeeks(0)} className="hover:underline">Today</button><span className="text-[#aaa]">&bull;</span>
          <button type="button" onClick={() => setWeeks(weeks - 1)} className="flex items-center gap-[2px] text-[#8aa8d8] hover:underline"><ChevronLeft className="size-[13px]" strokeWidth={3} />Previous</button><span className="text-[#aaa]">&bull;</span>
          <button type="button" onClick={() => setWeeks(weeks + 1)} className="flex items-center gap-[2px] hover:underline">Next<ChevronRight className="size-[13px]" strokeWidth={3} /></button>
        </div>
        <div className="overflow-x-auto">
          <div className={`grid min-w-max ${cols}`}>
            <div className="border-r-2 border-[#555]" />
            {days.map((d) => <div key={d.toISOString()} className="px-[8px] pb-[6px] pt-[16px] text-[14px] lowercase leading-5 text-[#3a85c8]">{format(d, "EEEE, MMM d")}</div>)}
            <div className="flex items-center justify-between border-b-2 border-r-2 border-[#555] px-[5px] pb-[6px] pt-[6px] text-[10px] uppercase text-[#333]"><span>Class Details:</span><button type="button" onClick={() => setDetails(!details)} className="hover:underline">+ Show - Hide</button></div>
            {days.map((d) => <div key={`n${d.toISOString()}`} className="flex items-center gap-[6px] border-b-2 border-[#555] px-[8px] pb-[6px] pt-[6px]"><span className="grid h-[16px] min-w-[16px] place-items-center border border-[#ddd] bg-background px-[3px] text-[10px] font-bold">{total(d)}</span><span className={head}>Assignments due</span></div>)}
            {mine.map((c) => (<>
              <div key={`c${c.id}`} className="border-b border-r-2 border-b-[#e6e6e6] border-r-[#555] px-[5px] py-[8px]">
                <Link to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "overview" }} className="block truncate text-[17px] leading-6 text-[#2f72d6] hover:underline">{courseTitle(c)}</Link>
                {details && <div className="mt-[6px] space-y-[4px] pl-[7px] text-[12.5px] text-[#555]">
                  <Link to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "calendar" }} className="block hover:underline">View Class Calendar</Link>
                  <button type="button" onClick={() => { setDay(first); setView("week"); }} className="block hover:underline">Plan Week</button>
                  <Link to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "gradebook" }} className="block hover:underline">View Gradebook</Link></div>}
              </div>
              {days.map((d) => <div key={`${c.id}${d.toISOString()}`} className={`min-h-[96px] border-b border-[#e6e6e6] px-[6px] pt-[8px] ${isSameDay(d, today) ? "bg-[#fefde6]" : ""}`}>{dueOn(c.id, d).map((a) => chip(a, c))}</div>)}
            </>))}
          </div>
        </div>
        {!mine.length && <p className="px-[21px] py-10 text-[15px] text-[#777]">You don&rsquo;t teach any classes yet.</p>}
      </div>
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

      {view === "timeline" && timeline()}
      <LessonPlanEditor plan={edit?.plan ?? null} existing={!!edit?.existing} onClose={() => setEdit(null)} />
    </PortalShell>
  );
}
