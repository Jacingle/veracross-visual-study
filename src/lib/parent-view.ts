import { toAssignment, type CustomAssignment, type Section } from "./school-store";
import type { User } from "./auth-rules";
import { meetingsOn, type SchedulingSet } from "./scheduling";
import { ALL_ASSIGNMENTS, courseTitle, type Assignment } from "./sis-data";

/** A child's assignments in their published classes: what the student's own home page lists (without scores). */
export function childAssignments(personId: string, ctx: { sections: Section[]; custom: CustomAssignment[] }): Assignment[] {
  const ids = new Set(ctx.sections.filter((c) => c.published && c.studentIds.includes(personId)).map((c) => c.id));
  const byId = new Map(ctx.custom.map((c) => [c.id, c]));
  const base = ALL_ASSIGNMENTS.filter((a) => ids.has(a.courseId) && !byId.has(a.id));
  const own = ctx.custom.filter((c) => c.published && ids.has(c.courseId)).map((c) => toAssignment(c, ALL_ASSIGNMENTS.find((a) => a.id === c.id)));
  return [...base, ...own];
}

const mins = (t: string) => { const [h = "0", m = "0"] = t.split(":"); return Number(h) * 60 + Number(m); };
const wait = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ""}` : `${n} min`);

/** Where a child is right now, in the words Veracross uses: the class they are in, or "FREE, next is: ..." between classes. */
export function currentLocation(personId: string, ctx: { sections: Section[]; sets: SchedulingSet[]; users: User[]; now: Date }): string {
  const { sections, sets, users, now } = ctx;
  const at = now.getHours() * 60 + now.getMinutes();
  const today = sections
    .filter((c) => c.published && c.studentIds.includes(personId))
    .flatMap((c) => meetingsOn(c, sets, now).map((m) => ({ c, start: m.start, end: m.end })))
    .filter((m) => m.start)
    .sort((a, b) => a.start.localeCompare(b.start));
  if (!today.length) return "N/A";
  const label = ({ c }: { c: Section }) => {
    const names = c.teacherIds.map((id) => users.find((u) => u.personId === id)?.last).filter(Boolean).join(", ");
    return `${courseTitle(c)}${names ? ` ${names}` : ""}${c.room ? `; ${c.room}` : ""}`;
  };
  const inClass = today.find((m) => at >= mins(m.start) && at < (m.end ? mins(m.end) : mins(m.start) + 60));
  if (inClass) return `${label(inClass)} ends in ${wait((inClass.end ? mins(inClass.end) : mins(inClass.start) + 60) - at)}`;
  const next = today.find((m) => mins(m.start) > at);
  return next ? `FREE, next is: ${label(next)} starts in ${wait(mins(next.start) - at)}` : "FREE, no more classes today";
}
