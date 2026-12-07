import { hasRole, type User } from "./auth-rules";

/** Parent accounts that belong to these students: listed on the student's record, or living in the same household. */
export function linkedParents(users: User[], studentIds: string[]): string[] {
  const kids = users.filter((u) => studentIds.includes(u.personId));
  return [...new Set(users
    .filter((p) => p.active && p.personId && hasRole(p, "parent") && kids.some((k) => (k.parents ?? []).includes(p.personId) || (!!p.household && p.household === k.household)))
    .map((p) => p.personId))];
}
