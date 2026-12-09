import { addDays, endOfWeek, isWithinInterval, startOfDay, startOfWeek, subDays } from "date-fns";
import { useMemo, useState } from "react";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { StudentProfileDialog, type ProfileTab } from "@/components/teacher/StudentProfileDialog";
import { classAttendance } from "@/lib/attendance";
import { scoreOf } from "@/lib/gradebook";
import { isoDay, useSchool, type Section } from "@/lib/school-store";
import { today, type Assignment, type Student } from "@/lib/sis-data";

const PX = 7;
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
  const tone = (v: string) => v.startsWith("Absent") ? "text-[#d9534f]" : v.startsWith("Tardy") || v === "Dismissed" ? "text-[#2f72d6]" : "text-[#4aa24a]";
  const Num = ({ n }: { n: number }) => <span className="text-[26px] font-light leading-none text-[#555]">{n}</span>;
  const Bar = ({ n, left }: { n: number; left?: boolean }) => <span className={`inline-block h-[10px] bg-[#4a9df0] ${left ? "" : ""}`} style={{ width: n * PX }} />;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#eee] px-5 py-3 text-[13px]">
        <label className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-[#888]">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-7 border border-[#ccc] bg-background px-2 text-[13px] normal-case text-[#222]"><option value="this">This Week</option><option value="today">Today</option><option value="name">Name</option></select></label>
        {KINDS.map((k) => { const on = kinds.includes(k.id); return (
          <label key={k.id} className="flex cursor-pointer items-center gap-1.5"><input type="checkbox" checked={on} onChange={() => setKinds(on ? kinds.filter((x) => x !== k.id) : [...kinds, k.id])} style={{ accentColor: k.on }} />{k.label}</label>); })}
      </div>
      {rows.map(({ s, y, d, l, w }) => { const v = st(s.id); return (
        <div key={s.id} className="flex items-center gap-4 border-b border-[#e6e6e6] px-5 py-3">
          <PersonPhoto personId={s.id} className="size-[44px] shrink-0 rounded-sm" />
          <div className="min-w-0 flex-1">
            <button type="button" onClick={() => setOpen({ s, tab: "profile" })} className="text-left text-[22px] font-light leading-7 text-[#4a9df0] hover:underline">{s.last}, {s.first} (Grade {s.grade})</button>
            <div className={`text-[13px] ${tone(v)}`}>{v === "Present" ? "Present or Imperfect Class Attendance" : v}</div>
            <div className="text-[12px] text-[#999]">
              <button type="button" onClick={() => setOpen({ s, tab: "profile" })} className="hover:underline">Profile</button> · <button type="button" onClick={() => setOpen({ s, tab: "classes" })} className="hover:underline">Classes</button> · <button type="button" onClick={() => setOpen({ s, tab: "notifications" })} className="hover:underline">All Notifications</button>
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-[repeat(4,92px)] gap-x-2 text-center">
            {(["Yesterday", "Today", "Last Week", "This Week"] as const).map((h) => <div key={h} className="text-[10px] uppercase tracking-wide text-[#aaa]">{h}</div>)}
            {[y, d, l, w].map((n, i) => <Num key={i} n={n} />)}
            <div className="col-span-2 flex items-center justify-center"><span className="flex w-[84px] justify-end"><Bar n={y} left /></span><span className="w-px self-stretch bg-[#ccc]" /><span className="flex w-[84px]"><Bar n={d} /></span></div>
            <div className="col-span-2 flex items-center justify-center"><span className="flex w-[84px] justify-end"><Bar n={l} left /></span><span className="w-px self-stretch bg-[#ccc]" /><span className="flex w-[84px]"><Bar n={w} /></span></div>
          </div>
        </div>); })}
      {!roster.length && <p className="px-5 py-10 text-[14px] text-[#888]">No students are enrolled yet.</p>}
      <StudentProfileDialog student={open?.s ?? null} tab={open?.tab ?? "profile"} onTab={(tab) => setOpen((o) => o && { ...o, tab })} onClose={() => setOpen(null)} />
    </div>
  );
}
