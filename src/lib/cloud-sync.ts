// Client-safe helpers shared by the Cloud save path.
import type { User } from "./auth-rules";

/** Passwords never leave the server; a blank password in a saved user keeps the stored one, a typed one replaces it. */
export function keepPasswords<T extends { users: User[] }>(stored: User[], next: T): T {
  const old = new Map(stored.map((u) => [u.id, u.password]));
  return { ...next, users: next.users.map((u) => (u.password ? u : { ...u, password: old.get(u.id) ?? "" })) };
}
