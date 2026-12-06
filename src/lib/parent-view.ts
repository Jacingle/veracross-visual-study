import { toAssignment, type CustomAssignment, type Section } from "./school-store";
import { ALL_ASSIGNMENTS, type Assignment } from "./sis-data";

/** A child's assignments in their published classes: what the student's own home page lists (without scores). */
export function childAssignments(personId: string, ctx: { sections: Section[]; custom: CustomAssignment[] }): Assignment[] {
  const ids = new Set(ctx.sections.filter((c) => c.published && c.studentIds.includes(personId)).map((c) => c.id));
  const byId = new Map(ctx.custom.map((c) => [c.id, c]));
  const base = ALL_ASSIGNMENTS.filter((a) => ids.has(a.courseId) && !byId.has(a.id));
  const own = ctx.custom.filter((c) => c.published && ids.has(c.courseId)).map((c) => toAssignment(c, ALL_ASSIGNMENTS.find((a) => a.id === c.id)));
  return [...base, ...own];
}
