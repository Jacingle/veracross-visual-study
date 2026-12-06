/** What the student's Recent Updates show, and the daily attendance behind them. */
import { format } from "date-fns";

export type DayRow = { classId: string; status: string };
/** Each of the student's classes that took attendance on this day, with the status recorded (Present unless a teacher said otherwise). */
export function dayAttendance(classIds: string[], attDone: string[], attendance: Record<string, string>, sid: string, day: string) {
  const rows: DayRow[] = classIds.filter((id) => attDone.includes(`${id}|${day}`)).map((id) => ({ classId: id, status: attendance[`${id}|${day}|${sid}`] ?? "Present" }));
  const allAbsent = rows.length > 0 && rows.every((r) => r.status.startsWith("Absent"));
  return { rows, perfect: rows.every((r) => r.status === "Present"), overall: allAbsent ? "Absent" : "Present" };
}

/** Days (newest first) on which any of the student's classes took attendance, up to and including today. */
export function attendanceDays(classIds: string[], attDone: string[], upTo: Date): string[] {
  const last = format(upTo, "yyyy-MM-dd");
  const days = new Set<string>();
  for (const k of attDone) { const [id, d] = k.split("|"); if (id && d && classIds.includes(id) && d <= last) days.add(d); }
  return [...days].sort().reverse();
}
