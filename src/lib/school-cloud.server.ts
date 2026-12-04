// Server-only: the one Cloud school record, signed portal sessions and role-scoped saves.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { findLogin, loginBlocked, userExists, type User } from "./auth-rules";
import { SEED_USERS } from "./sis-data";
import { allowedChange, applyChanges, mergeLocal, scopeSchool, type Actor, type Change } from "./cloud-rules";
import { keepPasswords } from "./cloud-sync";
import type { State } from "./school-store";

const enc = new TextEncoder();
const TTL = 1000 * 60 * 60 * 24 * 14;
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function key() {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Cloud is not configured.");
  return crypto.subtle.importKey("raw", enc.encode(`school-session:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}
async function sign(body: string) { return b64(await crypto.subtle.sign("HMAC", await key(), enc.encode(body))); }
export async function makeToken(userId: string) { const body = b64(enc.encode(JSON.stringify({ u: userId, e: Date.now() + TTL }))); return `${body}.${await sign(body)}`; }
async function readToken(token: string): Promise<string | null> {
  const [body, sig] = token.split(".");
  if (!body || !sig || (await sign(body)) !== sig) return null;
  try { const v = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/"))) as { u: string; e: number }; return v.e > Date.now() ? v.u : null; } catch { return null; }
}

type Row = { state: State; revision: number };
export async function loadRow(): Promise<Row> {
  const { data, error } = await supabaseAdmin.from("school_records").select("payload, revision").eq("id", "school").maybeSingle();
  if (error) throw new Error("School records could not be loaded.");
  if (!data) { await supabaseAdmin.from("school_records").insert({ id: "school" }); return loadRow(); }
  const p = (data.payload ?? {}) as Partial<State>;
  return { revision: data.revision, state: { ...emptyState(), ...p, users: p.users?.length ? p.users : SEED_USERS.map((u) => ({ ...u })) } as State };
}
function emptyState(): Partial<State> {
  return { users: [], custom: [], scores: {}, aStatus: {}, pub: {}, attendance: {}, attNotes: {}, attDone: [], comments: {}, termGrades: {}, submissions: {}, weights: {}, sent: [], purchases: [], courseFlags: {}, courses: [], sections: [], photos: {}, fullPhotos: {}, schedulingSets: [] };
}
async function writeRow(revision: number, state: State) {
  const { sessionId: _s, impersonatorId: _i, ...payload } = state;
  const { data, error } = await supabaseAdmin.from("school_records").update({ payload: payload as never, revision: revision + 1 }).eq("id", "school").eq("revision", revision).select("revision");
  if (error) throw new Error("Changes could not be saved.");
  return data?.length ? revision + 1 : null;
}
function actorFor(state: State, userId: string | null): Actor & { user: User } {
  const user = state.users.find((u) => u.id === userId);
  if (!user || !user.active || user.loginDisabled) throw new Error("Please sign in again.");
  return { user, userId: user.id, schoolUserId: user.id, personId: user.personId, role: user.role };
}
const view = (row: Row, actor: Actor) => ({ revision: row.revision, state: scopeSchool(row.state, actor), userId: actor.schoolUserId });

export async function signIn(username: string, password: string) {
  const row = await loadRow();
  const u = findLogin(row.state.users, username, password);
  if (!u) return { token: null, exists: userExists(row.state.users, username), blocked: loginBlocked(row.state.users, username) };
  return { token: await makeToken(u.id), exists: true, blocked: false };
}
export async function load(token: string) { const row = await loadRow(); return view(row, actorFor(row.state, await readToken(token))); }
export async function publicSettings() {
  const { state } = await loadRow();
  return { login: state.settings?.login ?? null, school: state.school ?? null };
}
export async function save(token: string, changes: Change[]) {
  const uid = await readToken(token);
  let last: unknown = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 80 * attempt + Math.random() * 120));
    try {
      const row = await loadRow();
      const actor = actorFor(row.state, uid);
      const scrubbed = scopeSchool(row.state, { ...actor, role: "admin" });
      const ok = changes.filter((c) => allowedChange(scrubbed, actor, c));
      const next = keepPasswords(row.state.users, applyChanges(scrubbed, ok, actor));
      const rev = await writeRow(row.revision, next);
      if (rev !== null) return { ...view({ state: next, revision: rev }, actor), rejected: changes.length - ok.length };
    } catch (e) {
      // Quick successive saves can hit a momentary database error; retry those. A real sign-in problem is not retried.
      if (e instanceof Error && /sign in again/i.test(e.message)) throw e;
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error("Too many people are saving at once. Please try again.");
}
export async function importLocal(token: string, local: Partial<State>) {
  const uid = await readToken(token);
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await loadRow();
    const actor = actorFor(row.state, uid);
    if (actor.role !== "admin") throw new Error("Only an administrator can import records.");
    const next = mergeLocal(row.state, local);
    const rev = await writeRow(row.revision, next);
    if (rev !== null) return view({ state: next, revision: rev }, actor);
  }
  throw new Error("Import could not finish. Please try again.");
}
