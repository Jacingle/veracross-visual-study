// Clears every course and class (and the records that hang off them) so a fresh set can be imported.
import type { State } from "./school-store";

const KEYED = ["scores", "pub", "aStatus", "attendance", "attNotes", "comments", "termGrades", "submissions", "weights", "courseFlags"] as const;

/** Counts of what clearing would remove, for the confirmation text. */
export const catalogCounts = (s: Pick<State, "courses" | "sections">) => ({ courses: s.courses.length, classes: s.sections.length });

/** Remove the given courses and classes, plus their custom assignments, grades, attendance, submissions and weights. A course's own classes go with it. */
export function removeFromCatalog(s: State, courseIds: string[], sectionIds: string[] = []): State {
  const courses = new Set(courseIds);
  const sections = new Set([...sectionIds, ...s.sections.filter((c) => courses.has(c.courseNo)).map((c) => c.id)]);
  const gone = new Set<string>([...sections, ...courseIds.map((id) => `course:${id}`)]);
  for (const a of s.custom ?? []) if (gone.has(a.courseId)) gone.add(a.id);
  const out = { ...s, courses: s.courses.filter((c) => !courses.has(c.id)), sections: s.sections.filter((c) => !sections.has(c.id)), custom: (s.custom ?? []).filter((a) => !gone.has(a.courseId)) } as State & Record<string, unknown>;
  for (const f of KEYED) (out as Record<string, unknown>)[f] = Object.fromEntries(Object.entries((s as unknown as Record<string, Record<string, unknown>>)[f] ?? {}).filter(([k]) => !k.split("|").some((p) => gone.has(p))));
  return out;
}

/** Remove all courses and classes. People and rooms stay. */
export const clearCatalog = (s: State): State => removeFromCatalog(s, s.courses.map((c) => c.id), s.sections.map((c) => c.id));
