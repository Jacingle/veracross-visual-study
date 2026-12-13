import { hasRole, type User } from './auth-rules';
import type { Section } from './school-store';
import { termById } from './terms';

/** Select school person records directly, without relying on directory render order. */
export function enrollmentPeople(users: User[], role: 'teacher' | 'student') {
  return users.filter((u) => u.active && hasRole(u, role) && u.personId)
    .filter((u, i, all) => all.findIndex((x) => x.personId === u.personId) === i)
    .sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));
}

export function validateClassRecord(c: Pick<Section, 'name' | 'section' | 'terms' | 'teacherIds' | 'studentIds'> & { startDate?: string | undefined; endDate?: string | undefined; aideIds?: string[] | undefined; published?: boolean | undefined }, users: User[], before?: { teacherIds?: string[] | undefined; aideIds?: string[] | undefined; studentIds?: string[] | undefined }): string | null {
  if (!c.name.trim() || !c.section.trim()) return 'Class name and section identifier are required.';
  if (!c.terms.length || c.terms.some((id) => !termById(id)) || new Set(c.terms.map((id) => id.split('-')[0])).size !== 1) return 'Choose terms within one school year.';
  if (c.startDate && c.endDate && c.endDate < c.startDate) return 'The end date must be on or after the start date.';
  const teachers = new Set(enrollmentPeople(users, 'teacher').map((u) => u.personId));
  const students = new Set(enrollmentPeople(users, 'student').map((u) => u.personId));
  // Only people being added now have to be active records. Someone already on the class who was since deactivated or removed
  // must not stop every other change to the class (name, room, block, teacher...) from being saved.
  const added = (ids: string[], was?: string[]) => ids.filter((id) => !(was ?? []).includes(id));
  if (c.teacherIds.length > 1) return "A class has one teacher. Add anyone else as a teacher's aide.";
  if (added(c.teacherIds, before?.teacherIds).some((id) => !teachers.has(id))) return 'Assign at least one active faculty record.';
  if (c.published && !c.teacherIds.length) return 'Assign at least one active faculty record.';
  const aides = c.aideIds ?? [];
  if (added(aides, before?.aideIds).some((id) => !teachers.has(id))) return "A teacher's aide must be an active faculty record.";
  if (aides.some((id) => c.teacherIds.includes(id))) return "The teacher can't also be an aide.";
  if (added(c.studentIds, before?.studentIds).some((id) => !students.has(id))) return 'Enrollment must contain active student records.';
  return null;
}
