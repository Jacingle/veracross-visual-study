import { addDays, endOfWeek, format, isSameDay, startOfWeek } from "date-fns";
import { ArrowDown, ArrowUp, Bell, BookOpen, Clock, ShieldAlert, User } from "lucide-react";
import { useState } from "react";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { isChildOf } from "@/lib/auth-rules";
import { scoreOf } from "@/lib/gradebook";
import { isoDay, useSchool, type CustomAssignment } from "@/lib/school-store";
import { classCode, courseTitle, today, type Student } from "@/lib/sis-data";

export type ProfileTab = "profile" | "emergency" | "today" | "classes" | "notifications";
const TABS: { id: ProfileTab; label: string; icon: typeof User }[] = [
  { id: "profile", label: "Profile", icon: User }, { id: "emergency", label: "Emergency", icon: ShieldAlert }, { id: "today", label: "Today", icon: Clock },
  { id: "classes", label: "Classes", icon: BookOpen }, { id: "notifications", label: "Notifications", icon: Bell },
];

/** The student window opened from a class's Students tab: profile, emergency contacts, today, classes and a week of notifications. */
export function StudentProfileDialog({ student, tab, onTab, onClose }: { student: Student | null; tab: ProfileTab; onTab: (t: ProfileTab) => void; onClose: () => void }) {
  const { sections, custom, scores, attendance, users } = useSchool();
  const [week, setWeek] = useState(() => startOfWeek(today(), { weekStartsOn: 0 }));
  const classes = student ? sections.filter((c) => c.studentIds.includes(student.id)) : [];
  const ids = new Set(classes.map((c) => c.id));
  const mine = student ? custom.filter((a) => ids.has(a.courseId) && a.published) : [];
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => d.getDay() !== 0 && d.getDay() !== 6);
  const su = student ? users.find((u) => u.personId === student.id) : undefined;
  const kin = su ? users.filter((u) => isChildOf(su, u)) : [];
  const status = (a: CustomAssignment, sid: string) => {
    const sc = scoreOf(scores, { id: a.id, courseId: a.courseId, points: a.points, due: new Date(a.due) } as never, sid);
    return sc === undefined ? (new Date(a.due) < today() ? "NOT TURNED IN" : "DUE") : "GRADED";
  };
  return (
    <Dialog open={!!student} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex h-[min(760px,94vh)] max-w-[640px] flex-col gap-0 overflow-hidden rounded-none border-0 p-0 [&>button]:text-white">
        {student && <>
          <div className="bg-[#41578c] px-4 pt-3 text-white">
            <div className="flex items-start justify-between">
              <div><DialogTitle className="text-[28px] font-light leading-9">{student.first} {student.last}</DialogTitle><DialogDescription className="text-[12px] text-white/80">Grade {student.grade}</DialogDescription></div>
              <PersonPhoto personId={student.id} className="mr-8 size-[64px] rounded-sm" />
            </div>
            <div className="mt-2 flex">{TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" onClick={() => onTab(id)} className={`flex h-[52px] w-[84px] flex-col items-center justify-center gap-1 text-[11px] ${tab === id ? "bg-background text-[#41578c]" : "text-white/85 hover:text-white"}`}><Icon className="size-[18px]" />{label}</button>))}</div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {tab === "profile" && <dl className="grid grid-cols-[130px_1fr] gap-y-2 p-5 text-[14px]"><dt className="text-[#888]">Name</dt><dd>{student.last}, {student.first}</dd><dt className="text-[#888]">Grade</dt><dd>{student.grade}</dd><dt className="text-[#888]">Address</dt><dd>{student.address || "—"}</dd><dt className="text-[#888]">Home phone</dt><dd>{student.homePhone || "—"}</dd></dl>}
            {tab === "emergency" && <div className="p-5 text-[14px]">{kin.length ? kin.map((k) => <div key={k.personId} className="mb-3"><div className="font-semibold">{k.first} {k.last}</div><div className="text-[#777]">{k.mobile || k.phone || k.email}</div></div>) : <p className="text-[#888]">No emergency contacts on file.</p>}{student.homePhone && <div className="mt-2 text-[#555]">Home: {student.homePhone}</div>}</div>}
            {tab === "today" && <div className="p-5 text-[14px]">{classes.map((c) => <div key={c.id} className="mb-3 border-b border-[#eee] pb-2"><b className="text-[#41578c]">{classCode(c.id)}</b> {courseTitle(c)}<div className="text-[12px] text-[#888]">{c.block} · Room {c.room} · {attendance[`${c.id}|${isoDay(today())}|${student.id}`] ?? "Present"}</div></div>)}</div>}
            {tab === "classes" && <ul className="p-5 text-[14px]">{classes.map((c) => <li key={c.id} className="border-b border-[#eee] py-2"><b className="text-[#41578c]">{classCode(c.id)}</b> {courseTitle(c)}</li>)}</ul>}
            {tab === "notifications" && <>
              <div className="flex items-center border-b border-[#ddd] bg-[#f0f0f0] px-3 py-1.5 text-[13px]">
                <button type="button" onClick={() => onTab("profile")} className="text-[#2f72d6]">‹ Back</button>
                <div className="flex-1 text-center font-bold text-[#41578c]">Week of {format(week, "MMM d")} - {format(endOfWeek(week, { weekStartsOn: 0 }), "MMM d")}</div>
                <button type="button" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><ArrowUp className="size-4 text-[#41578c]" /></button>
                <button type="button" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))} className="ml-2"><ArrowDown className="size-4 text-[#41578c]" /></button>
              </div>
              <div className="px-4 pb-6">{days.map((d) => { const due = mine.filter((a) => isSameDay(new Date(a.due), d)); return (
                <div key={+d}><div className="mt-4 text-[17px] italic text-[#41578c]">{format(d, "EEEE - MMMM d")}</div>
                  {due.map((a) => { const st = status(a, student.id); const c = classes.find((x) => x.id === a.courseId)!; return (
                    <div key={a.id} className="mt-2 border border-[#ddd] p-3 text-[13px]">
                      <span className="bg-[#41578c] px-1.5 py-px text-[11px] text-white">Assignment</span>
                      <div className="mt-1 font-semibold">{c.block}: {courseTitle(c)}</div>
                      <div className="mt-1 text-[11px] uppercase text-[#888]">{a.category} <span className="ml-2 normal-case text-[#222]">{a.title}</span></div>
                      <div className="mt-2 grid grid-cols-3 text-[11px] uppercase text-[#888]"><span>Completion status<b className={`block text-[13px] ${st === "NOT TURNED IN" ? "text-destructive" : "text-[#222]"}`}>{st}</b></span><span>Raw score<b className="block text-[13px] text-[#222]">{scoreOf(scores, { id: a.id, courseId: a.courseId, points: a.points, due: new Date(a.due) } as never, student.id) ?? "—"}</b></span><span>Max score<b className="block text-[13px] text-[#222]">{a.points}</b></span></div>
                    </div>); })}
                  {!due.length && <div className="mt-1 text-[12px] text-[#aaa]">Nothing due.</div>}
                </div>); })}</div></>}
          </div>
        </>}
      </DialogContent>
    </Dialog>
  );
}
