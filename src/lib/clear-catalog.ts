// Clears every course and class (and the records that hang off them) so a fresh set can be imported.
import type { State } from "./school-store";

const KEYED = ["scores", "pub", "aStatus", "attendance", "attNotes", "comments", "termGrades", "submissions", "weights", "courseFlags"] as const;

/** Counts of what clearing would remove, for the confirmation text. */
export const catalogCounts = (s: Pick<State, "courses" | "sections">) => ({ courses: s.courses.length, classes: s.sections.length });

/** Remove all courses and classes, plus their custom assignments, enrollments, grades, attendance, submissions and weights. People and rooms stay. */
export function clearCatalog(s: State): State {
  const gone = new Set<string>(s.sections.map((c) => c.id));
  for (const c of s.courses) gone.add(`course:${c.id}`);
  const assignments = (s.custom ?? []).filter((a) => gone.has(a.courseId));
  for (const a of assignments) gone.add(a.id);
  const out = { ...s, courses: [], sections: [], custom: (s.custom ?? []).filter((a) => !gone.has(a.courseId)) } as State & Record<string, unknown>;
  for (const f of KEYED) out[f] = Object.fromEntries(Object.entries((s as unknown as Record<string, Record<string, unknown>>)[f] ?? {}).filter(([k]) => !k.split("|").some((p) => gone.has(p))));
  return out;
}
