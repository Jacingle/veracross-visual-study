import { createFileRoute, Link } from "@tanstack/react-router";
import { format, isSameDay } from "date-fns";
import { useMemo, useState } from "react";
import { AssignmentDialog } from "@/components/portal/AssignmentDialog";
import { PortalShell, StudentTabs } from "@/components/portal/PortalShell";
import { categoryColor } from "@/lib/category-colors";
import { attendanceDays, dayAttendance } from "@/lib/daily-updates";
import { pageHead } from "@/lib/head";
import { useMySections, useSchool, useStudentAssignments } from "@/lib/school-store";
import { classCode, courseTitle, today, type Assignment } from "@/lib/sis-data";
import { teacherNames } from "@/lib/student-presentation";

export const Route = createFileRoute("/updates")({
  head: () => pageHead("Recent Updates", "New and due assignments and daily attendance for your classes."),
  component: Updates,
});

const DAYS = 10;
type Kind = "due" | "new";
type Item = { key: string; day: string; kind: Kind; a: Assignment } | { key: string; day: string; kind: "att" };
const KIND = {
  due: { label: "ASSIGNMENT DUE", chip: "bg-[#d3e5f7] text-[#3d77b3]", bar: "#7fb6e8" },
  new: { label: "NEW ASSIGNMENT", chip: "bg-[#d6ecd2] text-[#3f8a35]", bar: "#7cc476" },
  att: { label: "DAILY ATTENDANCE", chip: "bg-[#dbd8f6] text-[#4a3fa6]", bar: "#3f3bb5" },
} as const;
const iso = (d: Date) => format(d, "yyyy-MM-dd");

function Updates() {
  const assignments = useStudentAssignments();
  const sections = useMySections();
  const { attendance, attDone, user, users, weights } = useSchool();
  const sid = user?.personId ?? "";
  const [open, setOpen] = useState<Assignment | null>(null);
  const [days, setDays] = useState(DAYS);
  const now = today();
  const byDay = useMemo(() => {
    const last = iso(now);
    const items: Item[] = [];
    for (const a of assignments) {
      if (iso(a.due) <= last) items.push({ key: `d${a.id}`, day: iso(a.due), kind: "due", a });
      if (iso(a.assigned) <= last && !isSameDay(a.assigned, a.due)) items.push({ key: `n${a.id}`, day: iso(a.assigned), kind: "new", a });
    }
    for (const day of attendanceDays(sections.map((c) => c.id), attDone, now)) items.push({ key: `a${day}`, day, kind: "att" });
    const m = new Map<string, Item[]>();
    for (const it of items) m.set(it.day, [...(m.get(it.day) ?? []), it]);
    // Attendance closes each day, after its assignments.
    return [...m.entries()].sort((x, y) => y[0].localeCompare(x[0])).map(([day, list]) => [day, [...list.filter((i) => i.kind !== "att"), ...list.filter((i) => i.kind === "att")]] as const);
  }, [assignments, sections, attDone, now]);
  const shown = byDay.slice(0, days);
  const Chip = ({ kind }: { kind: keyof typeof KIND }) => <span className={`inline-block h-[18px] rounded-[2px] px-[3px] text-[11px] font-normal uppercase leading-[18px] ${KIND[kind].chip}`}>{KIND[kind].label}</span>;
  const box = "inline-block h-[19px] border px-[5px] text-[11px] uppercase leading-[17px]";
  return (
    <PortalShell portal="student" maxWidth={1000}>
      <StudentTabs />
      <div className="px-[5%] pb-10 pt-[34px]">
        {shown.map(([day, list]) => (
          <section key={day} className="mb-[14px]">
            <h2 className="mb-[14px] text-center text-[20px] font-semibold leading-7 text-[#444]">{format(new Date(`${day}T12:00:00`), "EEEE, MMM d")}</h2>
            <div className="border-t border-[#ddd]">
              {list.map((it) => {
                const k = KIND[it.kind];
                const body = (() => {
                  if (it.kind === "att") {
                    const d = dayAttendance(sections.map((c) => c.id), attDone, attendance, sid, day);
                    return <>
                      <div className="pl-[17px]"><Chip kind="att" /></div>
                      <div><span className={`${box} border-black text-black`}>{d.overall}</span><div className="mt-[7px] text-[15px] font-semibold leading-[20px] text-black group-hover:underline">{d.perfect ? "Perfect" : "Imperfect"} Class Attendance</div></div>
                      <div />
                    </>;
                  }
                  const a = it.a; const c = sections.find((s) => s.id === a.courseId); const col = categoryColor(weights[a.courseId], a.category);
                  return <>
                    <div className="pl-[17px]"><Chip kind={it.kind} /><div className="mt-[7px] text-[15px] leading-[22px] text-black">{c ? `${classCode(c.id)}: ${courseTitle(c)}` : ""} <span className="text-[12.5px] text-[#999]">{c ? teacherNames(c.teacherIds, users.map((u) => ({ ...u, id: u.personId }))) : ""}</span></div></div>
                    <div><span className={box} style={{ borderColor: col, color: col }}>{a.category}</span><div className="mt-[7px] text-[15px] font-semibold leading-[20px] text-black group-hover:underline">{a.title}</div></div>
                    <div className="flex items-start gap-[6px] text-[#999]">
                      <svg aria-hidden width="18" height="18" viewBox="0 0 18 18" className="mt-[2px] shrink-0 fill-none stroke-current" strokeWidth="1"><rect x="1.5" y="3" width="15" height="13" rx="1" /><path d="M5 1.5v3M9 1.5v3M13 1.5v3M1.5 6h15M4 9h10M4 11.5h10M4 14h6" /></svg>
                      <div><div className="text-[12px] uppercase leading-[16px]">Due date</div><div className="text-[13.5px] font-semibold leading-[19px] text-[#555]">{format(a.due, "EEE, MMM d")}</div></div>
                    </div>
                  </>;
                })();
                const cls = "group grid min-h-[67px] w-full grid-cols-[27%_48%_1fr] items-start border-b border-[#ddd] py-[14px] text-left hover:bg-[#fafafa]";
                const edge = { boxShadow: `inset 2px 0 0 ${k.bar}` };
                return it.kind === "att"
                  ? <Link key={it.key} to="/daily-attendance" search={{ date: day }} className={cls} style={edge}>{body}</Link>
                  : <button key={it.key} type="button" onClick={() => setOpen(it.a)} className={cls} style={edge}>{body}</button>;
              })}
            </div>
          </section>
        ))}
        {byDay.length > shown.length && <div className="pt-4 text-center"><button type="button" onClick={() => setDays(days + DAYS)} className="h-[35px] w-[200px] rounded-[3px] border border-[#ccc] bg-gradient-to-b from-white to-[#ebebeb] text-[15px] font-semibold text-[#333] shadow-sm hover:to-[#e2e2e2]">Load More</button></div>}
        {!byDay.length && <p className="py-12 text-center text-[14px] text-[#888]">No recent updates.</p>}
      </div>
      <AssignmentDialog assignment={open} onClose={() => setOpen(null)} />
    </PortalShell>
  );
}
