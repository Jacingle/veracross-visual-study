import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { CalendarDays, UserRound } from "lucide-react";
import { z } from "zod";
import { PortalShell } from "@/components/portal/PortalShell";
import { pageHead } from "@/lib/head";
import { useMySections, useSchool } from "@/lib/school-store";
import { teacherFullNames } from "@/lib/student-presentation";
import { dayAttendance } from "@/lib/daily-updates";
import { classCode, courseTitle } from "@/lib/sis-data";

export const Route = createFileRoute("/daily-attendance")({
  validateSearch: z.object({ date: z.string().optional() }),
  head: () => pageHead("Daily Attendance", "One day's attendance in each of your classes."),
  component: DailyAttendance,
});

/** One day's attendance: the overall status, then each class with what the teacher recorded. */
function DailyAttendance() {
  const { date = "" } = Route.useSearch();
  const { attendance, attDone, user, users } = useSchool();
  const classes = useMySections();
  const sid = user?.personId ?? "";
  const day = dayAttendance(classes.map((c) => c.id), attDone, attendance, sid, date);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);
  return (
    <PortalShell maxWidth={561}>
      <div className="flex h-[33px] items-center justify-end bg-[#f5f5f5] px-[17px] text-[12px] font-semibold uppercase text-[#555]">Daily Attendance</div>
      <div className="px-[17px] pb-8 pt-[30px]">
        <div className="text-[12px] font-semibold uppercase leading-4 text-[#5daef8]">{day.overall}</div>
        <h1 className="mt-[1px] text-[25px] font-semibold leading-[34px] text-[#444]">{day.perfect ? "Perfect" : "Imperfect"} Class Attendance</h1>
        <div className="mt-[40px] grid grid-cols-2 gap-6">
          <div className="flex items-center gap-[10px]"><UserRound className="size-[22px] shrink-0 text-black" strokeWidth={1.3} /><div className="border-l border-[#ccc] pl-[10px]"><div className="text-[12.5px] font-light leading-4 text-[#777]">Student</div><div className="text-[16.5px] font-semibold leading-[22px] text-black">{user?.first} {user?.last}</div></div></div>
          <div className="flex items-center gap-[10px]"><CalendarDays className="size-[22px] shrink-0 text-black" strokeWidth={1.3} /><div className="border-l border-[#ccc] pl-[10px]"><div className="text-[12.5px] font-light leading-4 text-[#777]">Date</div><div className="text-[16.5px] font-semibold leading-[22px] text-black">{valid ? format(parseISO(date), "EEEE, MMM dd") : ""}</div></div></div>
        </div>
        <div className="mt-[34px]">
          {day.rows.map((r) => { const c = classes.find((x) => x.id === r.classId); if (!c) return null; const status = r.status.split(" - ")[0] ?? r.status; return (
            <div key={r.classId} className="grid grid-cols-[1fr_190px] border-b border-[#d9d9d9] py-[14px] pl-[17px] first:pt-[16px]" style={{ borderLeft: "0" }}>
              <div className="relative">
                <span aria-hidden className="absolute -left-[17px] bottom-0 top-0 w-[2px] bg-[#5daef8]" />
                <div className="text-[16.5px] leading-[22px] text-black"><b className="font-semibold">{classCode(c.id)}:</b> <span className="font-light">{courseTitle(c)}</span></div>
                <div className="text-[14px] font-light leading-[20px] text-[#777]">{teacherFullNames(c.teacherIds.slice(0, 1), users.map((u) => ({ ...u, id: u.personId })))}</div>
              </div>
              <div><div className="text-[13px] font-semibold uppercase leading-[18px] text-[#5daef8]">{status}</div><div className="text-[14.5px] leading-[19px] text-black">{status}</div></div>
            </div>); })}
          {!day.rows.length && <p className="py-8 text-center text-[14px] text-[#777]">No attendance was recorded for this day.</p>}
        </div>
      </div>
    </PortalShell>
  );
}
