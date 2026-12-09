import { addDays, endOfWeek, isWithinInterval, startOfDay, startOfWeek, subDays } from "date-fns";
import { useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { StudentProfileDialog, type ProfileTab } from "@/components/teacher/StudentProfileDialog";
import { classAttendance } from "@/lib/attendance";
import { scoreOf } from "@/lib/gradebook";
import { isoDay, useSchool, type Section } from "@/lib/school-store";
import { today, type Assignment, type Student } from "@/lib/sis-data";

const PX = 5.8;
type Kind = "attendance" | "assignments" | "comments" | "behavior";
const KINDS: { id: Kind; label: string; on: string }[] = [
  { id: "attendance", label: "Attendance", on: "#d9534f" }, { id: "assignments", label: "Assignments", on: "#2f72d6" },
  { id: "comments", label: "Comments", on: "#5cb85c" }, { id: "behavior", label: "Behavior", on: "#999" },
];

/** The class Students tab: each student with their status today and counts for yesterday, today, last week and this week. */
export function StudentsTab({ c, roster, list }: { c: Section; roster: Student[]; list: Assignment[] }) {
  const { scores, attendance, attDone } = useSchool();
  const [sort, setSort] = useState<"this" | "today" | "name">("this");
  const [kinds, setKinds] = useState<Kind[]>(["assignments", "comments"]);
  const [open, setOpen] = useState<{ s: Student; tab: ProfileTab } | null>(null);
  const t = startOfDay(today());
  const ranges = useMemo(() => ({
    yesterday: { start: subDays(t, 1), end: subDays(t, 1) }, today: { start: t, end: t },
    last: { start: subDays(startOfWeek(t), 7), end: subDays(endOfWeek(t), 7) }, this: { start: startOfWeek(t), end: endOfWeek(t) },
  }), [t.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = (sid: string, r: { start: Date; end: Date }) => {
    let n = 0;
    if (kinds.includes("attendance")) n += classAttendance(attendance, attDone, c.id, sid, r).records.filter((x) => x.status !== "Present").length;
    if (kinds.includes("assignments")) n += list.filter((a) => isWithinInterval(a.due, { start: startOfDay(r.start), end: addDays(startOfDay(r.end), 1) }) && scoreOf(scores, a, sid) === undefined && a.due < t).length;
    return n;
  };
  const rows = roster.map((s) => ({ s, y: count(s.id, ranges.yesterday), d: count(s.id, ranges.today), l: count(s.id, ranges.last), w: count(s.id, ranges.this) }))
    .sort((a, b) => sort === "name" ? a.s.last.localeCompare(b.s.last) : sort === "today" ? b.d - a.d : b.w - a.w);
  const st = (sid: string) => attendance[`${c.id}|${isoDay(t)}|${sid}`] ?? "Present";
  const view = (v: string): [string, string] => v.startsWith("Absent") ? [v, "#c9514c"] : v.startsWith("Tardy") ? ["Imperfect Class Attendance", "#5cb85c"] : v === "Dismissed" ? ["Early Dismissal", "#3d3dd6"] : v === "Present" ? ["Present", "#5cb85c"] : [v, "#5cb85c"];
  const at = (x: number) => ({ left: x, transform: "translateX(-50%)" }) as const;
  const Num = ({ n, x }: { n: number; x: number }) => <span className={`absolute top-[48px] text-[28px] font-light leading-[34px] ${n ? "text-[#333]" : "text-[#cfcfcf]"}`} style={at(x)}>{n}</span>;
  const Lab = ({ t: l, x }: { t: string; x: number }) => <span className="absolute top-[28px] text-[8.5px] leading-3 text-[#b4b4b4]" style={at(x)}>{l}</span>;
  const Gauge = ({ x, l, r }: { x: number; l: number; r: number }) => (
    <span className="absolute top-[53px] h-[31px] w-[1.5px] bg-[#444]" style={{ left: x }}>
      <span className="absolute right-[1.5px] top-[13px] h-[3px] bg-[#2f8fe5]" style={{ width: l * PX }} />
      <span className="absolute left-[1.5px] top-[13px] h-[3px] bg-[#2f8fe5]" style={{ width: r * PX }} />
    </span>);
  return (
    <div className="pb-4">
      <div className="flex items-center gap-x-[22px] px-[23px] pb-[6px] pt-[12px]">
        <span className="text-[12px] uppercase tracking-wide text-[#8a8a8a]">Sort</span>
        <span className="relative -ml-[10px]"><select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-[29px] w-[105px] appearance-none rounded-[3px] border border-[#ccc] bg-background pl-[9px] pr-6 text-[13.5px] text-[#333] shadow-sm outline-none"><option value="this">This Week</option><option value="today">Today</option><option value="name">Name</option></select><ChevronsUpDown className="pointer-events-none absolute right-[7px] top-[8px] size-[13px] text-[#444]" /></span>
        <span className="ml-auto flex items-center gap-x-[34px] pr-[16px]">
          {KINDS.map((k) => { const on = kinds.includes(k.id); return (
            <label key={k.id} className="flex cursor-pointer items-center gap-[7px] text-[12.5px] text-[#444]">
              <input type="checkbox" checked={on} onChange={() => setKinds(on ? kinds.filter((x) => x !== k.id) : [...kinds, k.id])} className="peer sr-only" />
              <span className="grid size-[17px] place-items-center rounded-[2px] border-[1.5px] bg-background text-white peer-focus-visible:ring-2" style={{ borderColor: on ? k.on : k.id === "attendance" ? "#e0605a" : "#333", background: on ? k.on : undefined }}>{on && <Check className="size-[13px]" strokeWidth={3.5} />}</span>{k.label}</label>); })}
        </span>
      </div>
      <div className="mx-[23px]">
        {rows.map(({ s, y, d, l, w }) => { const [txt, col] = view(st(s.id)); return (
          <div key={s.id} className="relative h-[102px] border-b border-[#e3e3e3]">
            <div className="absolute left-0 top-[18px]">
              <button type="button" onClick={() => setOpen({ s, tab: "profile" })} className="block text-left text-[19px] leading-[26px] text-[#4aa3e8] hover:underline">{s.last}, {s.first} <span className="ml-[3px] text-[11px] text-[#333]">(Grade {s.grade})</span></button>
              <div className="mt-[2px] text-[13.5px] leading-[18px]" style={{ color: col }}>{txt}</div>
              <div className="mt-[3px] text-[14px] leading-[19px] text-[#b0b0b0]">
                <button type="button" onClick={() => setOpen({ s, tab: "profile" })} className="hover:underline">Profile</button><span className="mx-[7px]">·</span><button type="button" onClick={() => setOpen({ s, tab: "classes" })} className="hover:underline">Classes</button><span className="mx-[7px]">·</span><button type="button" onClick={() => setOpen({ s, tab: "notifications" })} className="hover:underline">All Notifications</button>
              </div>
            </div>
            <div className="absolute right-0 top-0 h-full w-[511px]">
              <Lab t="Yesterday" x={42} /><Num n={y} x={42} /><Gauge x={128} l={y} r={d} /><Lab t="Today" x={215} /><Num n={d} x={215} />
              <span className="absolute top-[44px] h-[44px] w-px bg-[#eee]" style={{ left: 256 }} />
              <Lab t="Last Week" x={297} /><Num n={l} x={297} /><Gauge x={382} l={l} r={w} /><Lab t="This Week" x={470} /><Num n={w} x={470} />
            </div>
          </div>); })}
      </div>
      {!roster.length && <p className="px-5 py-10 text-[14px] text-[#888]">No students are enrolled yet.</p>}
      <StudentProfileDialog student={open?.s ?? null} tab={open?.tab ?? "profile"} onTab={(tab) => setOpen((o) => o && { ...o, tab })} onClose={() => setOpen(null)} />
    </div>
  );
}
