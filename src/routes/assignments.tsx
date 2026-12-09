import { createFileRoute, Link } from "@tanstack/react-router";
import { addDays, format, isSameDay, isWeekend, startOfDay } from "date-fns";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { PortalShell, StudentTabs } from "@/components/portal/PortalShell";
import { AssignmentMini } from "@/components/portal/AssignmentDialog";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { categoryColor } from "@/lib/category-colors";
import { courseTitle, today, type Assignment } from "@/lib/sis-data";
import { usePortal } from "@/lib/portal-store";
import { plansOn, shownText } from "@/lib/lesson-plans";
import { isoDay, useMySections, useSchool, useStudentAssignments } from "@/lib/school-store";
import { teacherFullNames } from "@/lib/student-presentation";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/assignments")({
  head: () => pageHead("Assignments", "Assignment center: every class's work by day, scrolling back and forward in time."),
  component: Planner,
});

const COL = 185;   // one weekday column
const LEFT = 209;  // the class column

function Planner() {
  const mine = useMySections();
  const classes = useMemo(() => mine.filter((c) => c.status === "current").sort((a, b) => courseTitle(a).localeCompare(courseTitle(b), undefined, { numeric: true })), [mine]);
  const all = useStudentAssignments();
  const { weights, users, lessonPlans } = useSchool();
  const { done } = usePortal();
  const [details, setDetails] = useState(false);
  const scroller = useRef<HTMLDivElement | null>(null);

  // Weekdays only, from three weeks back to ten weeks ahead; the scroller starts at yesterday.
  const days = useMemo(() => {
    const out: Date[] = [];
    for (let i = -21; i <= 70; i++) { const d = addDays(startOfDay(today()), i); if (!isWeekend(d)) out.push(d); }
    return out;
  }, []);
  const anchor = Math.max(0, days.findIndex((d) => +d >= +addDays(startOfDay(today()), -1)));
  const toAnchor = (smooth: boolean) => scroller.current?.scrollTo({ left: anchor * COL, behavior: smooth ? "smooth" : "auto" });
  // The grid may mount after sign-in finishes, so it is positioned when the element appears, not when this page first renders.
  const setScroller = useCallback((el: HTMLDivElement | null) => { scroller.current = el; if (el) el.scrollLeft = anchor * COL; }, [anchor]);
  const by = (n: number) => scroller.current?.scrollBy({ left: n * COL, behavior: "smooth" });

  const linkBtn = "flex items-center gap-1.5 text-[14.5px] uppercase text-vc-site-blue hover:underline";
  return (
    <PortalShell portal="student" fullWidth>
      <StudentTabs compact />
      <div className="flex items-center justify-end gap-3 pl-6 pr-7 pb-[22px] pt-[7px]">
        <button onClick={() => toAnchor(true)} className={linkBtn}>Today</button><span className="text-vc-gray">·</span>
        <button onClick={() => by(-5)} className={linkBtn}><ArrowLeft className="size-4" strokeWidth={3} />Previous</button><span className="text-vc-gray">·</span>
        <button onClick={() => by(5)} className={linkBtn}>Next<ArrowRight className="size-4" strokeWidth={3} /></button>
      </div>
      <div ref={setScroller} className="overflow-x-auto pb-1">
        <div className="grid" style={{ gridTemplateColumns: `${LEFT}px repeat(${days.length}, ${COL}px)`, width: LEFT + days.length * COL }}>
          {/* date headings */}
          <div className="sticky left-0 z-10 border-r-2 border-foreground bg-background" />
          {days.map((d) => <div key={+d} className={`whitespace-nowrap px-2.5 pb-[3px] pt-[3px] text-[15px] leading-[17px] text-foreground/85 ${d.getDay() === 5 ? "border-r border-vc-line" : ""}`}>{format(d, "EEEE, MMM dd")}</div>)}
          {/* counts */}
          <div className="sticky left-0 z-10 flex items-center justify-between border-b-2 border-r-2 border-t border-foreground border-t-vc-line bg-background px-[5px] py-[2px] text-[12px] uppercase text-foreground/85"><span>Class details:</span><button type="button" onClick={() => setDetails((v) => !v)} className="font-semibold uppercase hover:underline">+ Show - Hide</button></div>
          {days.map((d) => {
            const n = all.filter((a) => isSameDay(a.due, d)).length;
            return <div key={+d} className={`flex items-center gap-2 whitespace-nowrap border-b-2 border-t border-foreground border-t-vc-line px-2.5 py-[2px] text-[12px] uppercase text-foreground/85 ${d.getDay() === 5 ? "border-r border-r-vc-line" : ""}`}><span className="grid h-[17px] min-w-[17px] place-items-center rounded-[2px] border border-vc-gray-light bg-background px-1 text-[11px] leading-none font-semibold">{n}</span>Assignments due</div>;
          })}
          {/* one row per class */}
          {classes.map((c) => (
            <ClassCells key={c.id}>
              <div className="sticky left-0 z-10 min-h-[92px] overflow-hidden border-b border-r-2 border-b-vc-line border-r-foreground bg-background pl-[5px] pr-[5px] py-0">
                <div className="flex items-start gap-2">
                  <span className="mt-[7px] size-2.5 shrink-0 border border-vc-line bg-vc-panel" />
                  <div className="min-w-0">
                    <Link to="/grades/$classId" params={{ classId: c.id }} className="block max-w-[165px] overflow-hidden whitespace-nowrap text-[16px] font-normal leading-6 text-vc-site-blue hover:underline">{courseTitle(c)}</Link>
                    <div className="text-[12.5px] leading-[18px]">
                      <div className="italic text-vc-gray">{teacherFullNames(c.teacherIds.slice(0, 1), users.map((u) => ({ ...u, id: u.personId, first: u.preferred || u.first })))}</div>
                      <Link to="/class/$classId" params={{ classId: c.id }} target="_blank" rel="noopener noreferrer" className="block text-vc-gray-dark hover:underline">view website</Link>
                      <Link to="/grades/$classId" params={{ classId: c.id }} className="block text-vc-gray-dark hover:underline">view all assignments</Link>
                    </div>
                  </div>
                </div>
              </div>
              {days.map((d) => (
                <div key={+d} className={`min-h-[92px] space-y-[8px] border-b border-vc-line pb-2 pl-2.5 pr-1.5 pt-2 ${isSameDay(d, today()) ? "bg-vc-now" : ""} ${d.getDay() === 5 ? "border-r" : ""}`}>
                  {plansOn(lessonPlans, c.id, isoDay(d)).filter((p) => p.status === "Displayed").map((p) => (
                    <Popover key={p.id}>
                      <PopoverTrigger className="block w-full truncate bg-[#4a7ec8] px-1.5 py-[2px] text-left text-[12px] font-bold uppercase leading-[18px] text-white shadow-[0_1px_2px_rgba(0,0,0,.2)]">{p.title || "Lesson plan"}</PopoverTrigger>
                      <PopoverContent side="right" align="start" className="w-[445px] max-w-[calc(100vw-2rem)] rounded-none border-2 border-foreground bg-background p-3 shadow-[0_2px_10px_rgba(0,0,0,.35)]">
                        <div className="text-[16px] font-semibold">{p.title || "Lesson plan"}</div>
                        <div className="mt-2 text-[14px] leading-6 [&_a]:text-vc-link [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: shownText(p) }} />
                      </PopoverContent>
                    </Popover>
                  ))}
                  {all.filter((a) => a.courseId === c.id && isSameDay(a.due, d)).map((a) => (
                    <Popover key={a.id}>
                      {details ? (
                        <PopoverTrigger className="block w-full border border-vc-gray-light/70 bg-background text-left shadow-[0_1px_2px_rgba(0,0,0,.15)]">
                          <span className="flex h-[22px] items-stretch text-[10.5px] uppercase"><span className="w-[4px] shrink-0" style={{ background: categoryColor(weights[a.courseId], a.category) }} /><span className="min-w-0 flex-1 truncate px-1.5 leading-[21px]">{a.category}</span><span className="min-w-[34px] bg-vc-sky px-1.5 text-center text-[10.5px] font-bold leading-[21px] text-vc-site-blue">{done.includes(a.id) ? "Done" : "Due"}</span></span>
                          <span className="flex items-stretch"><span className="w-[4px] shrink-0 bg-foreground" /><span className="min-w-0 flex-1 px-1.5 py-[3px] text-[13px] leading-[17px]">{a.title}</span></span>
                        </PopoverTrigger>
                      ) : (
                        <PopoverTrigger className="flex h-[22px] w-full items-stretch border border-[#aaa] bg-background text-left text-[12px] uppercase shadow-[0_1px_2px_rgba(0,0,0,.2)]">
                          <span className="w-[4px] shrink-0" style={{ background: categoryColor(weights[a.courseId], a.category) }} />
                          <span className="min-w-0 flex-1 truncate px-1.5 leading-[20px]">{a.category}</span>
                          <span className="min-w-[38px] bg-[#e6eefb] px-1.5 text-center text-[12px] font-bold leading-[20px] text-[#2a5d9f]">{done.includes(a.id) ? "Done" : "Due"}</span>
                        </PopoverTrigger>
                      )}
                      <PopoverContent side="right" align="start" sideOffset={-148} alignOffset={4} className="w-[445px] max-w-[calc(100vw-2rem)] rounded-none border-2 border-foreground bg-background p-0 shadow-[0_2px_10px_rgba(0,0,0,.35)]">
                        <AssignmentMini assignment={a} close={<PopoverClose aria-label="Close" className="grid size-5 place-items-center outline-none"><X className="size-4" strokeWidth={4} /></PopoverClose>} />
                      </PopoverContent>
                    </Popover>
                  ))}
                  {details && <Upcoming items={all.filter((x) => x.courseId === c.id && +startOfDay(x.due) > +d).sort((x, y) => +x.due - +y.due).slice(0, 2)} />}
                </div>
              ))}
            </ClassCells>
          ))}
        </div>
      </div>
    </PortalShell>
  );
}

const ClassCells = ({ children }: { children: React.ReactNode }) => <>{children}</>;

function Upcoming({ items }: { items: Assignment[] }) {
  if (!items.length) return null;
  return (
    <div className="pt-1 text-[12.5px] leading-[17px] text-vc-gray">
      <div className="mb-1 italic">Upcoming</div>
      {items.map((a) => (
        <div key={a.id} className="mb-1.5 flex gap-2"><span className="mt-[2px] grid h-[17px] w-[17px] shrink-0 place-items-center border border-vc-gray-light/70 text-[10px] leading-none text-foreground/80">{a.category[0]}</span><span>{format(a.due, "MMM d")} - {a.title}</span></div>
      ))}
    </div>
  );
}
