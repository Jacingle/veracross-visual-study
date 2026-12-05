// Deleting a person: someone who is in a class can't be deleted until they are taken out of it, and deleting cleans up everything of theirs.
import type { State } from "./school-store";

export type UserLink = { sectionId: string; code: string; name: string; as: "Teacher" | "Teacher's aide" | "Student" };
type Linkable = { id: string; code: string; name: string; teacherIds: string[]; aideIds?: string[] | undefined; studentIds: string[] };

/** Every class this person teaches, assists or is enrolled in. */
export function userLinks(sections: Linkable[], personId: string): UserLink[] {
  if (!personId) return [];
  return sections.flatMap((c) => [
    ...(c.teacherIds.includes(personId) ? [{ sectionId: c.id, code: c.code, name: c.name, as: "Teacher" as const }] : []),
    ...((c.aideIds ?? []).includes(personId) ? [{ sectionId: c.id, code: c.code, name: c.name, as: "Teacher's aide" as const }] : []),
    ...(c.studentIds.includes(personId) ? [{ sectionId: c.id, code: c.code, name: c.name, as: "Student" as const }] : []),
  ]);
}

/** Take a person out of every class: as teacher, aide or student (their registration details go too). */
export function unlinkUser<T extends Linkable & { teacherId: string; regs?: Record<string, unknown> | undefined }>(sections: T[], personId: string): T[] {
  if (!personId) return sections;
  return sections.map((c) => {
    if (!userLinks([c], personId).length) return c;
    const teacherIds = c.teacherIds.filter((x) => x !== personId);
    const { [personId]: _gone, ...regs } = c.regs ?? {};
    return { ...c, teacherIds, teacherId: teacherIds[0] ?? "", aideIds: (c.aideIds ?? []).filter((x) => x !== personId), studentIds: c.studentIds.filter((x) => x !== personId), ...(c.regs ? { regs } : {}) };
  });
}

const KEYED = ["scores", "pub", "aStatus", "attendance", "attNotes", "comments", "termGrades", "submissions"] as const;
/** The result of trying to delete a person. */
export type RemoveResult = { ok: true; state: State } | { ok: false; reason: string; links?: UserLink[] };

/** Delete an account along with their photo and the grades, attendance and submissions recorded for them. Refuses when they are still in a class. */
export function removeUser(s: State, userId: string): RemoveResult {
  const u = s.users.find((x) => x.id === userId);
  if (!u) return { ok: false, reason: "That account no longer exists." };
  if (userId === s.sessionId || userId === s.impersonatorId) return { ok: false, reason: "You can't delete the account you are signed in with." };
  if (u.role === "admin" && !s.users.some((x) => x.id !== userId && x.role === "admin" && x.active)) return { ok: false, reason: "At least one active administrator account must remain." };
  const links = userLinks(s.sections, u.personId);
  if (links.length) return { ok: false, reason: "This person is still in classes.", links };
  const out: State = { ...s, users: s.users.filter((x) => x.id !== userId) };
  const pid = u.personId;
  if (pid) {
    const { [pid]: _p, ...photos } = s.photos; const { [pid]: _f, ...fullPhotos } = s.fullPhotos;
    out.photos = photos; out.fullPhotos = fullPhotos;
    for (const f of KEYED) (out as Record<string, unknown>)[f] = Object.fromEntries(Object.entries(s[f] as Record<string, unknown>).filter(([k]) => !k.split("|").includes(pid)));
  }
  return { ok: true, state: out };
}
