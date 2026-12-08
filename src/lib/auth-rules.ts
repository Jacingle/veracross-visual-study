// Pure sign-in and access rules for the demo accounts (no storage, no React) so they can be tested.
export type Role = "admin" | "teacher" | "student" | "parent";
export type Area = "admin" | "teacher" | "student" | "parent" | "shared";
export type User = { id: string; /** Faculty and staff only, e.g. "Math Teacher". */ jobTitle?: string; /** Contact email address. */ email: string; /** Sign-in name, separate from the email. Older accounts without one sign in with their email. */ username?: string; password: string; /** The portal this account opens by default. */ role: Role; /** Every portal this account may open (an account can be faculty and a parent, faculty and an administrator, ...). */ roles?: Role[]; first: string; last: string; personId: string; active: boolean; prefix?: string; suffix?: string; middle?: string; preferred?: string; loginDisabled?: boolean; welcomeSent?: boolean; address?: string; city?: string; state?: string; postal?: string; phone?: string; grade?: number; mobile?: string; address2?: string; gender?: string; pronouns?: string; birthday?: string; household?: string; email1?: string; parents?: string[] };

/** A student record lists its parents by person id (up to three). */
export const isChildOf = (child: Pick<User, "parents">, parent: Pick<User, "personId">) => !!parent.personId && (child.parents ?? []).includes(parent.personId);

/** Every portal this account may open, primary role first, never a duplicate and never an empty one. */
export const rolesOf = (u: Pick<User, "role" | "roles">): Role[] => [...new Set([u.role, ...(u.roles ?? [])].filter(Boolean))];

/** True when this account holds the given portal role (one of possibly several). */
export const hasRole = (u: Pick<User, "role" | "roles"> | null | undefined, role: Role): boolean => !!u && rolesOf(u).includes(role);

/** Portals offered in the portal switcher, in the order they are shown. An administrator can open every portal. */
export const PORTAL_ORDER: Role[] = ["admin", "teacher", "student", "parent"];
/** True for a name that is one of the four portals (used when reading a value the browser kept). */
export const isRoleName = (s: string | null | undefined): s is Role => !!s && (PORTAL_ORDER as string[]).includes(s);
export const portalsFor = (u: Pick<User, "role" | "roles"> | null | undefined): Role[] =>
  !u ? [] : hasRole(u, "admin") ? PORTAL_ORDER : PORTAL_ORDER.filter((r) => hasRole(u, r));

/** Admins can sign in as anyone but another administrator; a parent can open their own children's portals. */
export const canImpersonate = (actor: User | null, target: User) =>
  (!!actor && actor.active && hasRole(actor, "admin") && !hasRole(target, "admin") && target.active) ||
  (!!actor && hasRole(actor, "parent") && hasRole(target, "student") && target.active && isChildOf(target, actor));

/** The parent, when the signed-in account is one of their children being looked at by them (not an administrator impersonating someone). */
export const parentViewing = (users: User[], sessionId: string | null | undefined, impersonatorId: string | null | undefined): User | null => {
  if (!sessionId || !impersonatorId || sessionId === impersonatorId) return null;
  const child = users.find((u) => u.id === sessionId), parent = users.find((u) => u.id === impersonatorId);
  return child && parent && hasRole(parent, "parent") && hasRole(child, "student") && isChildOf(child, parent) ? parent : null;
};

export const ROLE_LABEL: Record<Role, string> = { admin: "Administrator", teacher: "Faculty", student: "Student", parent: "Parent" };

const norm = (s: string) => s.trim().toLowerCase();

/** What a person types to sign in: their username, or (for older accounts that never had one) their email. */
export const loginName = (u: Pick<User, "email" | "username">) => u.username?.trim() || u.email;

/** Username is matched case-insensitively; password must match exactly; inactive accounts can't sign in. */
export function findLogin(users: User[], username: string, password: string): User | null {
  const u = users.find((x) => norm(loginName(x)) === norm(username));
  if (!u || !u.active || u.loginDisabled || u.password !== password) return null;
  return u;
}

/** True when the account exists but portal logins were switched off by an administrator. */
export const loginBlocked = (users: User[], username: string) => users.some((x) => norm(loginName(x)) === norm(username) && x.active && !!x.loginDisabled);
export const userExists = (users: User[], username: string) => users.some((x) => norm(loginName(x)) === norm(username));

export function homeFor(role: Role): "/admin" | "/teacher" | "/student" | "/parent" {
  return role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : role === "parent" ? "/parent" : "/student";
}

/** Admins can open every portal; faculty, students and parents only their own plus shared pages. */
export function canEnter(role: Role, area: Area): boolean {
  if (role === "admin" || area === "shared") return true;
  return role === area;
}

export function validateUser(users: User[], draft: Omit<User, "id">, editingId?: string): string | null {
  const email = norm(draft.email);
  const typed = draft.username?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  if (typed && !/^\S{3,60}$/.test(typed)) return "A username needs 3 to 60 characters and no spaces.";
  const login = norm(typed || draft.email);
  if (users.some((u) => u.id !== editingId && norm(loginName(u)) === login)) return "Another account already uses that username.";
  if (!draft.first.trim() || !draft.last.trim()) return "First and last name are required.";
  if (draft.password.length < 4) return "Password must be at least 4 characters.";
  if (!rolesOf(draft).length) return "Pick at least one portal role.";
  return null;
}

/** Initials for labels like "JI.101-1.CwHw": first, middle and last name. */
export const initialsOf = (u: Pick<User, "first" | "middle" | "last">) => [u.first, u.middle, u.last].map((s) => (s ?? "").trim()[0] ?? "").join("").toUpperCase();

/** A parent's children, oldest first (birthday; students without one follow by grade level, highest first). */
export function childrenOf(users: User[], parent: Pick<User, "personId">): User[] {
  const born = (u: User) => (u.birthday ? Date.parse(u.birthday) : Number.NaN);
  return users
    .filter((u) => hasRole(u, "student") && u.active && isChildOf(u, parent))
    .sort((a, b) => {
      const x = born(a), y = born(b);
      if (!Number.isNaN(x) && !Number.isNaN(y) && x !== y) return x - y;
      return (b.grade ?? 0) - (a.grade ?? 0) || a.first.localeCompare(b.first);
    });
}

const edits = (a: string, b: string) => {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
};
const nameParts = (s: string) => s.toLowerCase().split(/[\s-]+/).filter(Boolean);
/** Last names that look alike: the same, one part shared in a hyphenated name, one a start of the other, or a typo apart. */
export function similarLast(a: string, b: string): boolean {
  return nameParts(a).some((p) => nameParts(b).some((q) => p === q || (Math.min(p.length, q.length) >= 3 && (p.startsWith(q) || q.startsWith(p))) || (Math.max(p.length, q.length) >= 5 && edits(p, q) <= 1)));
}

/** Parent accounts to pick from for a student: similar last names first (suggested), then everyone else A to Z. */
export function parentChoices(users: User[], studentLast: string, taken: string[] = []) {
  const all = users
    .filter((u) => hasRole(u, "parent") && u.active && u.personId && !taken.includes(u.personId))
    .sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));
  const suggested = studentLast.trim() ? all.filter((u) => similarLast(u.last, studentLast)) : [];
  return { suggested, others: all.filter((u) => !suggested.includes(u)) };
}
