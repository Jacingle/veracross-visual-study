// Households: one record per family home. It holds what the directory shows (name, address, home phone) and which
// students and parents live there. A person is in at most one household (User.household holds its id).
import { hasRole, type User } from "./auth-rules";

export type Household = {
  id: string;
  /** The family name; the directory shows "<name> Household". */
  name: string;
  address: string; address2?: string; city: string; state: string; postal: string;
  /** Home phone. */
  phone: string;
  /** Optional map position, used for "Nearby Student Households" and the miles-away line. */
  lat?: number; lng?: number;
};

export const HOUSEHOLD_NAME_MAX = 60;
const norm = (s: string) => s.trim().toLowerCase();
const without = (u: User): User => { const { household: _gone, ...rest } = u; return rest; };
export const newHouseholdId = () => `h-${crypto.randomUUID().slice(0, 8)}`;
export const householdTitle = (h: Pick<Household, "name">) => `${h.name} Household`;
/** "880 Crescent Lane, Grosse Pointe Woods, MI 48236-2702" */
export const fullAddress = (h: Pick<Household, "address" | "address2" | "city" | "state" | "postal">) =>
  [h.address, h.address2, h.city, [h.state, h.postal].filter(Boolean).join(" ")].map((x) => (x ?? "").trim()).filter(Boolean).join(", ");
export const sortHouseholds = (list: Household[]) => [...list].sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address));

/** Why this household can't be saved, or null. A family name can repeat, but not at the same address. */
export function validateHousehold(list: Household[], h: Household, editingId?: string): string | null {
  if (!h.name.trim()) return "Enter the household name (the family name).";
  if (h.name.length > HOUSEHOLD_NAME_MAX) return `The household name can be at most ${HOUSEHOLD_NAME_MAX} characters.`;
  if (h.address.length > 80 || (h.address2 ?? "").length > 80 || h.city.length > 60 || h.state.length > 20 || h.postal.length > 12 || h.phone.length > 30) return "One of the address or phone fields is too long.";
  if (h.lat !== undefined && !(h.lat >= -90 && h.lat <= 90)) return "Latitude should be between -90 and 90.";
  if (h.lng !== undefined && !(h.lng >= -180 && h.lng <= 180)) return "Longitude should be between -180 and 180.";
  if ((h.lat === undefined) !== (h.lng === undefined)) return "Give both a latitude and a longitude, or neither.";
  if (list.some((x) => x.id !== (editingId ?? h.id) && norm(x.name) === norm(h.name) && norm(fullAddress(x)) === norm(fullAddress(h)))) return `There is already a ${h.name} household at that address.`;
  return null;
}

export const householdOf = (households: Household[], u: Pick<User, "household">) => (u.household ? households.find((h) => h.id === u.household) : undefined);
export function membersOf(users: User[], householdId: string) {
  const inside = users.filter((u) => u.household === householdId && u.active);
  const byName = (a: User, b: User) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first);
  return { students: inside.filter((u) => hasRole(u, "student")).sort(byName), parents: inside.filter((u) => hasRole(u, "parent")).sort(byName) };
}

/** Parents of a household are the parents of every student in it. Household parents go first; a student keeps up to three. */
export function linkHouseholds(users: User[]): User[] {
  const parentsBy = new Map<string, string[]>();
  for (const u of users) if (hasRole(u, "parent") && u.household && u.active) parentsBy.set(u.household, [...(parentsBy.get(u.household) ?? []), u.personId]);
  return users.map((u) => {
    if (!hasRole(u, "student") || !u.household) return u;
    const fromHome = parentsBy.get(u.household) ?? [];
    if (!fromHome.length) return u;
    const next = [...new Set([...fromHome, ...(u.parents ?? []).filter(Boolean)])].slice(0, 3);
    return JSON.stringify(next) === JSON.stringify(u.parents ?? []) ? u : { ...u, parents: next };
  });
}

/** Put these people in a household (or take them out with undefined), then link parents and children. */
export function assignHousehold(users: User[], personIds: string[], householdId: string | undefined): User[] {
  const ids = new Set(personIds);
  return linkHouseholds(users.map((u): User => (ids.has(u.personId) ? (householdId ? { ...u, household: householdId } : without(u)) : u)));
}

/** Replace a household's members: exactly these students and parents are in it. */
export function setMembers(users: User[], householdId: string, studentIds: string[], parentIds: string[]): User[] {
  const want = new Set([...studentIds, ...parentIds]);
  const cleared = users.map((u): User => (u.household === householdId && !want.has(u.personId) ? without(u) : u));
  return assignHousehold(cleared, [...want], householdId);
}

/** Delete a household; its people stay, just unlinked from it. */
export function removeHousehold(households: Household[], users: User[], id: string) {
  return { households: households.filter((h) => h.id !== id), users: users.map((u): User => (u.household === id ? without(u) : u)) };
}

// ---- nearby ----
const rad = (d: number) => (d * Math.PI) / 180;
/** Straight-line miles between two map positions. */
export function distanceMiles(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
const pos = (h?: Household) => (h && h.lat !== undefined && h.lng !== undefined ? { lat: h.lat, lng: h.lng } : null);
/** Households within `miles` of `home`, nearest first. Without a map position for home, null (the caller shows everyone). */
export function nearbyHouseholds(households: Household[], home: Household | undefined, miles = 10): { household: Household; miles: number }[] | null {
  const here = pos(home);
  if (!here || !home) return null;
  return households.flatMap((h) => { const p = pos(h); return p && h.id !== home.id ? [{ household: h, miles: distanceMiles(here, p) }] : []; }).filter((x) => x.miles <= miles).sort((a, b) => a.miles - b.miles);
}
export const milesAway = (m: number) => `${m.toFixed(2)} miles away`;
