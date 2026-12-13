// CSV import / export for users, courses and classes.
// Flow (like the data-import tools in school systems): upload -> match columns -> REVIEW -> import.
// Everything here is pure: the review plan is built first and nothing changes until the plan is applied.
import { hasRole, loginName, rolesOf, validateUser, type Role, type User } from "./auth-rules";
import { csvText, publishingError } from "./admin-tools";
import { fullYearTerms, yearStartFor } from "./terms";
import { fullAddress, householdTitle, membersOf, newHouseholdId, setMembers, validateHousehold, type Household } from "./households";
import type { CourseDef, Section } from "./school-store";

export type Kind = "users" | "courses" | "classes" | "households";
export type FieldDef = { key: string; label: string; aliases: string[]; note: string };
export type Mapping = (string | null)[];

const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const norm = (s: string) => s.trim().toLowerCase();

export const FIELDS: Record<Kind, FieldDef[]> = {
  users: [
    { key: "email", label: "Username (Email)", aliases: ["username", "email", "emailaddress", "login", "useremail", "usernameemail"], note: "Required. Matches existing accounts." },
    { key: "role", label: "Role", aliases: ["type", "usertype", "accounttype", "group"], note: "Student, Parent, Faculty or Administrator. Required for new users." },
    { key: "first", label: "First Name", aliases: ["first", "firstname", "givenname"], note: "Required for new users." },
    { key: "last", label: "Last Name", aliases: ["last", "lastname", "surname", "familyname"], note: "Required for new users." },
    { key: "middle", label: "Middle Name", aliases: ["middle", "middlename"], note: "" },
    { key: "preferred", label: "Preferred Name", aliases: ["preferred", "nickname", "preferredfirstname"], note: "" },
    { key: "prefix", label: "Prefix", aliases: ["prefix", "title", "salutation"], note: "Mr., Mrs., Dr. …" },
    { key: "suffix", label: "Suffix", aliases: ["suffix"], note: "" },
    { key: "grade", label: "Grade", aliases: ["grade", "gradelevel", "currentgrade"], note: "Students only (0–12)." },
    { key: "password", label: "Password", aliases: ["password", "pass", "temporarypassword"], note: "New users default to their username. Blank leaves it unchanged." },
    { key: "active", label: "Active", aliases: ["active", "status", "enabled"], note: "Yes / No." },
    { key: "phone", label: "Phone", aliases: ["phone", "phonenumber", "mobile", "cell"], note: "" },
    { key: "address", label: "Address", aliases: ["address", "street", "streetaddress", "address1"], note: "" },
    { key: "city", label: "City", aliases: ["city", "town"], note: "" },
    { key: "state", label: "State", aliases: ["state", "province"], note: "" },
    { key: "postal", label: "Postal Code", aliases: ["postal", "postalcode", "zip", "zipcode"], note: "" },
    { key: "jobTitle", label: "Job Title", aliases: ["jobtitle", "position", "role2", "staffposition", "occupation"], note: "Faculty and administrators only." },
    { key: "household", label: "Household", aliases: ["household", "householdname", "householdid", "family", "familyname"], note: "A household name or ID. Shares its address, phone and parents. Create households first." },
  ],
  courses: [
    { key: "id", label: "Course Number", aliases: ["coursenumber", "courseno", "coursecode", "courseid", "number", "id", "code"], note: "Required. Up to 20 letters, digits, hyphens or underscores." },
    { key: "name", label: "Course Name", aliases: ["coursename", "name", "title", "description1"], note: "Required for new courses." },
    { key: "type", label: "Type", aliases: ["type", "coursetype", "category"], note: "Academic, Arts or Advisory." },
    { key: "dept", label: "Department", aliases: ["department", "dept", "subject"], note: "" },
    { key: "credits", label: "Credits", aliases: ["credits", "credit", "creditvalue", "units"], note: "A number, 0 or more." },
    { key: "description", label: "Description", aliases: ["description", "coursedescription", "summary"], note: "" },
  ],
  households: [
    { key: "id", label: "Household ID", aliases: ["householdid", "id"], note: "Matches an existing household. Blank matches by name and address, or creates a new one." },
    { key: "name", label: "Household Name", aliases: ["householdname", "name", "family", "familyname", "household", "lastname"], note: "The family name; shown as “<name> Household”. Required for new households." },
    { key: "address", label: "Address 1", aliases: ["address", "address1", "street", "streetaddress"], note: "" },
    { key: "address2", label: "Address 2", aliases: ["address2", "apt", "unit"], note: "" },
    { key: "city", label: "City", aliases: ["city", "town"], note: "" },
    { key: "state", label: "State", aliases: ["state", "province"], note: "" },
    { key: "postal", label: "Postal Code", aliases: ["postal", "postalcode", "zip", "zipcode"], note: "" },
    { key: "phone", label: "Home Phone", aliases: ["homephone", "phone", "phonenumber"], note: "" },
    { key: "lat", label: "Latitude", aliases: ["latitude", "lat"], note: "Optional. Used for Nearby Student Households." },
    { key: "lng", label: "Longitude", aliases: ["longitude", "lng", "lon", "long"], note: "Optional. Give both latitude and longitude." },
    { key: "students", label: "Students", aliases: ["students", "children", "kids", "studentusernames"], note: "Student usernames, separated by ;  Replaces who is listed." },
    { key: "parents", label: "Parents", aliases: ["parents", "guardians", "parentusernames"], note: "Parent usernames, separated by ;  Replaces who is listed." },
  ],
  classes: [
    { key: "id", label: "Class ID", aliases: ["classid", "sectionid", "id", "classcode", "classnumber"], note: "Matches an existing class. Blank creates a new one." },
    { key: "courseNo", label: "Course Number", aliases: ["coursenumber", "courseno", "coursecode", "courseid", "course"], note: "Required for new classes. The course must already exist." },
    { key: "section", label: "Section", aliases: ["section", "sectionnumber", "sectionname", "sectionidentifier"], note: "" },
    { key: "name", label: "Class Name", aliases: ["classname", "name", "title", "coursename"], note: "Defaults to the course name." },
    { key: "terms", label: "Terms", aliases: ["terms", "term", "semester", "semesters"], note: "S1, S2 or both, e.g. S1; S2. Defaults to the full year." },
    { key: "faculty", label: "Faculty", aliases: ["faculty", "teacher", "teachers", "instructor", "instructors", "facultyusernames"], note: "Faculty usernames, separated by ;" },
    { key: "students", label: "Students", aliases: ["students", "enrollment", "roster", "studentusernames"], note: "Student usernames, separated by ;  Replaces the current enrollment." },
    { key: "block", label: "Block", aliases: ["block", "period", "schedule"], note: "" },
    { key: "room", label: "Room", aliases: ["room", "location", "roomnumber"], note: "" },
    { key: "time", label: "Time", aliases: ["time", "meetingtime", "times"], note: "" },
    { key: "published", label: "Published", aliases: ["published", "portal", "visible", "publishedtoportal"], note: "Yes / No. Needs faculty, a block and a room." },
  ],
};

export const KIND_LABEL: Record<Kind, string> = { users: "Users", courses: "Courses", classes: "Classes", households: "Households" };

// ---------- CSV ----------
/** Parse CSV text (quotes, escaped quotes, CRLF, BOM). Comma, semicolon or tab separated files all work. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^\ufeff/, "");
  const first = s.split(/\r?\n/, 1)[0] ?? "";
  const count = (d: string) => first.split(d).length - 1;
  const delim = [",", ";", "\t"].reduce((best, d) => (count(d) > count(best) ? d : best), ",");
  const rows: string[][] = [];
  let row: string[] = []; let cell = ""; let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (quoted) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; rows.push(row); row = []; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  // Exports protect formulas with a leading apostrophe; take it back off.
  return rows.map((r) => r.map((c) => c.replace(/^'(?=[=+@-])/, ""))).filter((r) => r.some((c) => c.trim() !== ""));
}

/** Guess which field each CSV column holds from its header. A field is used by one column only. */
export function autoMap(kind: Kind, headers: string[]): Mapping {
  const used = new Set<string>();
  return headers.map((h) => {
    const key = n(h);
    const hit = FIELDS[kind].find((f) => !used.has(f.key) && (n(f.label) === key || f.aliases.includes(key)));
    if (hit) used.add(hit.key);
    return hit?.key ?? null;
  });
}

/** What still needs a column before the file can be reviewed. */
export function mappingProblem(kind: Kind, mapping: Mapping): string | null {
  const has = (k: string) => mapping.includes(k);
  if (kind === "users" && !has("email")) return "Match a column to Username (Email). It is how existing people are found.";
  if (kind === "courses" && !has("id")) return "Match a column to Course Number. It is how existing courses are found.";
  if (kind === "households" && !has("id") && !has("name")) return "Match a column to Household Name (or Household ID). It is how existing households are found.";
  if (kind === "classes" && !has("id") && !(has("courseNo") && has("section"))) return "Match a column to Class ID, or to both Course Number and Section.";
  return null;
}

type Rec = { line: number; v: Record<string, string> };
function records(table: string[][], mapping: Mapping): Rec[] {
  return table.slice(1).map((cells, i) => {
    const v: Record<string, string> = {};
    mapping.forEach((key, c) => { if (key) v[key] = (cells[c] ?? "").trim(); });
    return { line: i + 2, v };
  });
}
const given = (v: Record<string, string>, k: string) => (v[k] ?? "") !== "";
const bool = (s: string): boolean | undefined => (/^(y|yes|true|1|active|enabled|published|x)$/i.test(s.trim()) ? true : /^(n|no|false|0|inactive|disabled|unpublished)$/i.test(s.trim()) ? false : undefined);
const list = (s: string) => s.split(/[;|,\n]+/).map((x) => x.trim()).filter(Boolean);
const yn = (b: boolean | undefined, fallback = true) => ((b ?? fallback) ? "Yes" : "No");
const show = (x: unknown) => (x === undefined || x === "" ? "—" : String(x));

// ---------- plans ----------
export type PlanRow<P> = { line: number; label: string; action: "add" | "update" | "unchanged" | "error"; changes: string[]; warnings: string[]; errors: string[]; payload?: P };
export type Plan<P> = { rows: PlanRow<P>[]; counts: { add: number; update: number; unchanged: number; error: number; warnings: number } };
function finish<P>(rows: PlanRow<P>[]): Plan<P> {
  return { rows, counts: { add: rows.filter((r) => r.action === "add").length, update: rows.filter((r) => r.action === "update").length, unchanged: rows.filter((r) => r.action === "unchanged").length, error: rows.filter((r) => r.action === "error").length, warnings: rows.filter((r) => r.warnings.length > 0).length } };
}
const bad = <P,>(line: number, label: string, errors: string[], warnings: string[] = []): PlanRow<P> => ({ line, label, action: "error", changes: [], warnings, errors });

const ROLE: Record<string, Role> = { student: "student", students: "student", faculty: "teacher", teacher: "teacher", teachers: "teacher", admin: "admin", administrator: "admin", administrators: "admin", parent: "parent", parents: "parent", guardian: "parent", guardians: "parent" };
const ROLE_LABEL: Record<Role, string> = { student: "Student", teacher: "Faculty", admin: "Administrator", parent: "Parent" };
/** The Role column can name several portals at once, as "Faculty, Parent". */
function rolesIn(text: string): Role[] | null {
  const out = text.split(/[,/;]+/).map((s) => ROLE[n(s)]).filter((r): r is Role => !!r);
  return out.length && text.split(/[,/;]+/).filter((s) => n(s)).length === out.length ? [...new Set(out)] : null;
}

// Users ---------------------------------------------------------------------
export type UserPayload = { user: User };
const USER_TEXT = ["first", "last", "middle", "preferred", "prefix", "suffix", "phone", "address", "city", "state", "postal", "jobTitle"] as const;

/** Find a household from what a CSV cell says: its ID, or its name ("Abbott" or "Abbott Household") when only one has that name. */
export function findHousehold(households: Household[], text: string): Household | string {
  const t = text.trim(); const byId = households.find((h) => h.id === t);
  if (byId) return byId;
  const name = norm(t.replace(/\s+household$/i, ""));
  const hits = households.filter((h) => norm(h.name) === name);
  return hits.length === 1 ? hits[0]! : hits.length ? `More than one ${householdTitle({ name: t.replace(/\s+household$/i, "") })}. Use the Household ID.` : `There is no household "${t}". Create it first.`;
}

export function planUsers(table: string[][], mapping: Mapping, existing: User[], newId: () => string, households: Household[] = []): Plan<UserPayload> {
  let working = [...existing];
  const seen = new Map<string, number>();
  const rows = records(table, mapping).map(({ line, v }): PlanRow<UserPayload> => {
    const email = norm(v["email"] ?? "");
    if (!email) return bad(line, "(no username)", ["Username (email) is required."]);
    if (seen.has(email)) return bad(line, email, [`Same username as line ${seen.get(email)}.`]);
    seen.set(email, line);
    const old = working.find((u) => norm(u.email) === email || norm(loginName(u)) === email);
    const errors: string[] = []; const warnings: string[] = []; const changes: string[] = [];
    const next: User = old ? { ...old } : { id: `u-${newId()}`, email, password: email, role: "student", first: "", last: "", personId: `p-${newId()}`, active: true };
    if (given(v, "role")) {
      const roles = rolesIn(v["role"]!);
      if (!roles) errors.push(`Role "${v["role"]}" isn't Student, Faculty, Administrator or Parent.`);
      else if (old && (rolesOf(old).join(",") !== roles.join(","))) errors.push("Role can't be changed by import. Edit the person in Users & Security.");
      else { next.role = roles[0]!; next.roles = roles; }
    } else if (!old) errors.push("Role is required for new users.");
    for (const k of USER_TEXT) if (given(v, k) && !(k === "jobTitle" && !hasRole(next, "teacher") && !hasRole(next, "admin"))) next[k] = v[k]!;
    if (given(v, "jobTitle") && !hasRole(next, "teacher") && !hasRole(next, "admin")) warnings.push("Job Title is only used for faculty and administrators; ignored.");
    if (given(v, "household")) { const h = findHousehold(households, v["household"]!); if (typeof h === "string") errors.push(h); else next.household = h.id; }
    if (given(v, "password")) next.password = v["password"]!;
    if (given(v, "active")) { const b = bool(v["active"]!); if (b === undefined) errors.push(`Active "${v["active"]}" should be Yes or No.`); else next.active = b; }
    if (given(v, "grade")) {
      const g = /^k$/i.test(v["grade"]!) ? 0 : Number(v["grade"]);
      if (!Number.isInteger(g) || g < 0 || g > 12) errors.push(`Grade "${v["grade"]}" should be a whole number from 0 to 12.`);
      else if (!hasRole(next, "student")) warnings.push("Grade is only used for students; ignored.");
      else next.grade = g;
    }
    if (!errors.length) {
      const err = validateUser(working, { ...next }, old?.id);
      if (err) errors.push(err);
      const others = working.filter((u) => u.id !== old?.id);
      if (old && hasRole(old, "admin") && old.active && !others.some((u) => hasRole(u, "admin") && u.active) && !next.active) errors.push("That would leave no active administrator.");
    }
    if (errors.length) return bad(line, email, errors, warnings);
    if (old) {
      const fmt = (k: keyof User, x: unknown) => (k === "active" ? yn(x as boolean) : k === "household" ? show(households.find((h) => h.id === x)?.name ? householdTitle(households.find((h) => h.id === x)!) : x) : show(x));
      const label = (k: keyof User, name: string) => { if (String(old[k] ?? "") !== String(next[k] ?? "")) changes.push(k === "password" ? "Password changed" : `${name}: ${fmt(k, old[k])} → ${fmt(k, next[k])}`); };
      for (const f of FIELDS.users) if (f.key !== "email" && f.key !== "role") label(f.key as keyof User, f.label);
      if (!changes.length) return { line, label: email, action: "unchanged", changes, warnings, errors };
    } else changes.push(`${rolesOf(next).map((r) => ROLE_LABEL[r]).join(", ")}: ${next.first} ${next.last}`);
    working = old ? working.map((u) => (u.id === old.id ? next : u)) : [...working, next];
    return { line, label: email, action: old ? "update" : "add", changes, warnings, errors, payload: { user: next } };
  });
  return finish(rows);
}
export function applyUsers(users: User[], plan: Plan<UserPayload>): User[] {
  let out = [...users];
  for (const r of plan.rows) {
    if (!r.payload || (r.action !== "add" && r.action !== "update")) continue;
    const u = r.payload.user;
    out = r.action === "add" ? [...out, u] : out.map((x) => (x.id === u.id ? u : x));
  }
  return out;
}

// Courses -------------------------------------------------------------------
export type CoursePayload = { course: CourseDef };
const COURSE_TYPE: Record<string, CourseDef["type"]> = { academic: "ACADEMIC", arts: "ACADEMIC", art: "ACADEMIC", advisory: "ADVISORY" };

export function planCourses(table: string[][], mapping: Mapping, existing: CourseDef[]): Plan<CoursePayload> {
  const seen = new Map<string, number>();
  const rows = records(table, mapping).map(({ line, v }): PlanRow<CoursePayload> => {
    const id = (v["id"] ?? "").trim();
    if (!id) return bad(line, "(no number)", ["Course number is required."]);
    if (!/^[A-Za-z0-9_-]{1,20}$/.test(id)) return bad(line, id, ["Course number: up to 20 letters, digits, hyphens or underscores."]);
    if (seen.has(id)) return bad(line, id, [`Same course number as line ${seen.get(id)}.`]);
    seen.set(id, line);
    const old = existing.find((c) => c.id === id);
    const errors: string[] = []; const changes: string[] = [];
    const next: CourseDef = old ? { ...old } : { id, name: "", type: "ACADEMIC", dept: "", credits: 1, description: "" };
    if (given(v, "name")) next.name = v["name"]!;
    if (given(v, "type")) { const t = COURSE_TYPE[n(v["type"]!)]; if (!t) errors.push(`Type "${v["type"]}" isn't Academic, Arts or Advisory.`); else next.type = t; }
    if (given(v, "dept")) next.dept = v["dept"]!;
    if (given(v, "description")) next.description = v["description"]!;
    if (given(v, "credits")) { const c = Number(v["credits"]); if (!Number.isFinite(c) || c < 0) errors.push(`Credits "${v["credits"]}" should be a number, 0 or more.`); else next.credits = c; }
    if (!next.name.trim()) errors.push("Course name is required for new courses.");
    if (errors.length) return bad(line, id, errors);
    if (old) {
      for (const f of FIELDS.courses) if (f.key !== "id" && String(old[f.key as keyof CourseDef]) !== String(next[f.key as keyof CourseDef])) changes.push(`${f.label}: ${show(old[f.key as keyof CourseDef])} → ${show(next[f.key as keyof CourseDef])}`);
      if (!changes.length) return { line, label: id, action: "unchanged", changes, warnings: [], errors };
    } else changes.push(`${next.name} · ${next.type.toLowerCase()} · ${next.credits} credit${next.credits === 1 ? "" : "s"}`);
    return { line, label: id, action: old ? "update" : "add", changes, warnings: [], errors, payload: { course: next } };
  });
  return finish(rows);
}
export function applyCourses(courses: CourseDef[], plan: Plan<CoursePayload>): CourseDef[] {
  let out = [...courses];
  for (const r of plan.rows) {
    if (!r.payload || (r.action !== "add" && r.action !== "update")) continue;
    const c = r.payload.course;
    out = r.action === "add" ? [...out, c] : out.map((x) => (x.id === c.id ? c : x));
  }
  return out;
}

// Classes -------------------------------------------------------------------
export type ClassPayload = { section: Section; isNew: boolean };
const termId = (year: number, t: string) => `${year}-${t.length === 1 ? `S${t}` : t}`;

export function parseTerms(text: string, year: number): { terms: string[] } | { error: string } {
  const out: string[] = [];
  const all = fullYearTerms(String(year));
  for (const raw of text.split(/[;|,/\s]+/).filter(Boolean)) {
    const full = /^(full|year|fy|both|all)$/i.test(raw);
    const m = /^(\d{4})-?([ST][1-3])$/i.exec(raw) ?? /^([ST]?)([1-3])$/i.exec(raw);
    if (full) out.push(...all);
    else if (m && /^\d{4}$/.test(m[1]!)) out.push(`${m[1]}-${m[2]!.toUpperCase()}`);
    else if (m) out.push(`${year}-${(m[1] || (all[0]?.includes("-T") ? "T" : "S")).toUpperCase()}${m[2]}`);
    else return { error: `Term "${raw}" should be S1, S2, T1, T2, T3, or like ${year}-S1.` };
  }
  return { terms: [...new Set(out)].sort() };
}

export function planClasses(table: string[][], mapping: Mapping, ctx: { sections: Section[]; courses: CourseDef[]; users: User[]; today?: Date }): Plan<ClassPayload> {
  const year = yearStartFor(ctx.today ?? new Date());
  let working = [...ctx.sections];
  const byEmail = (role: Role) => new Map(ctx.users.filter((u) => hasRole(u, role) && u.active).map((u) => [norm(u.email), u]));
  const faculty = byEmail("teacher"); const students = byEmail("student");
  const emailOf = (personId: string, role: Role) => ctx.users.find((u) => hasRole(u, role) && u.personId === personId)?.email ?? personId;
  const seen = new Map<string, number>();
  const rows = records(table, mapping).map(({ line, v }): PlanRow<ClassPayload> => {
    const idIn = (v["id"] ?? "").trim(); const noIn = (v["courseNo"] ?? "").trim(); const secIn = (v["section"] ?? "").trim();
    const old = idIn ? working.find((s) => s.id === idIn) : noIn && secIn ? working.find((s) => s.courseNo === noIn && s.section === secIn) : undefined;
    const errors: string[] = []; const warnings: string[] = []; const changes: string[] = [];
    let next: Section;
    if (old) next = { ...old };
    else {
      const courseNo = noIn || (idIn.includes("-") ? idIn.slice(0, idIn.lastIndexOf("-")) : "");
      const course = ctx.courses.find((c) => c.id === courseNo);
      if (!courseNo) return bad(line, idIn || "(new class)", ["Course number is required for new classes."]);
      if (!course) return bad(line, idIn || courseNo, [`Course "${courseNo}" doesn't exist. Import courses first.`]);
      if (idIn && !/^[A-Za-z0-9_.-]{1,30}$/.test(idIn)) return bad(line, idIn, ["Class ID: up to 30 letters, digits, dots, hyphens or underscores."]);
      let k = working.filter((s) => s.courseNo === courseNo).length + 1;
      let id = idIn || `${courseNo}-${k}`;
      while (!idIn && working.some((s) => s.id === id)) id = `${courseNo}-${++k}`;
      next = { id, code: id, name: course.name, section: secIn || String(k), teacherId: "", block: "", room: "", letter: "", pct: 0, type: course.type, days: [], time: "", courseNo, teacherIds: [], terms: [termId(year, "1"), termId(year, "2")], published: false, studentIds: [], website: undefined as unknown as Section["website"] };
    }
    const key = next.id;
    if (seen.has(key)) return bad(line, key, [`Same class as line ${seen.get(key)}.`]);
    seen.set(key, line);
    if (given(v, "name")) next.name = v["name"]!;
    if (given(v, "section")) next.section = v["section"]!;
    for (const k of ["block", "room", "time"] as const) if (given(v, k)) next[k] = v[k]!;
    if (given(v, "terms")) { const t = parseTerms(v["terms"]!, year); if ("error" in t) errors.push(t.error); else next.terms = t.terms; }
    if (next.terms.length && new Set(next.terms.map((t) => t.split("-")[0])).size > 1) errors.push("Terms must all be in one school year.");
    if (given(v, "faculty")) {
      const ids: string[] = [];
      for (const e of list(v["faculty"]!)) { const u = faculty.get(norm(e)); if (u) ids.push(u.personId); else errors.push(`No active faculty account "${e}".`); }
      next.teacherIds = [...new Set(ids)]; next.teacherId = next.teacherIds[0] ?? "";
    }
    if (given(v, "students")) {
      const ids: string[] = [];
      for (const e of list(v["students"]!)) { const u = students.get(norm(e)); if (u) ids.push(u.personId); else errors.push(`No active student account "${e}".`); }
      next.studentIds = [...new Set(ids)];
    }
    if (given(v, "published")) { const b = bool(v["published"]!); if (b === undefined) errors.push(`Published "${v["published"]}" should be Yes or No.`); else next.published = b; }
    if (!next.name.trim()) errors.push("Class name is required.");
    if (errors.length) return bad(line, key, errors, warnings);
    if (next.published) { const err = publishingError(next, ctx.users); if (err) { warnings.push(`Saved unpublished: ${err}`); next.published = false; } }
    if (old) {
      const diff = (name: string, a: unknown, b: unknown) => { if (String(a) !== String(b)) changes.push(`${name}: ${show(a)} → ${show(b)}`); };
      diff("Class Name", old.name, next.name); diff("Section", old.section, next.section); diff("Terms", old.terms.join("; "), next.terms.join("; "));
      diff("Faculty", old.teacherIds.map((p) => emailOf(p, "teacher")).join("; "), next.teacherIds.map((p) => emailOf(p, "teacher")).join("; "));
      diff("Students", `${old.studentIds.length}`, `${next.studentIds.length}`); diff("Block", old.block, next.block); diff("Room", old.room, next.room); diff("Time", old.time, next.time);
      diff("Published", yn(old.published), yn(next.published));
      if (!changes.length) return { line, label: key, action: "unchanged", changes, warnings, errors };
    } else changes.push(`${next.name} · section ${next.section} · ${next.terms.map((t) => t.split("-")[1]).join("+")} · ${next.teacherIds.length} faculty · ${next.studentIds.length} students`);
    working = old ? working.map((s) => (s.id === old.id ? next : s)) : [...working, next];
    return { line, label: key, action: old ? "update" : "add", changes, warnings, errors, payload: { section: next, isNew: !old } };
  });
  return finish(rows);
}
export function applyClasses(sections: Section[], courseFlags: Record<string, Record<string, boolean>>, plan: Plan<ClassPayload>, blankSite: Section["website"]): { sections: Section[]; courseFlags: Record<string, Record<string, boolean>> } {
  let out = [...sections]; const flags = { ...courseFlags };
  for (const r of plan.rows) {
    if (!r.payload || (r.action !== "add" && r.action !== "update")) continue;
    const s = r.payload.section;
    if (r.payload.isNew) { out = [...out, { ...s, website: { ...blankSite } }]; flags[s.id] = { ...flags[`course:${s.courseNo}`] }; }
    else out = out.map((x) => (x.id === s.id ? s : x));
  }
  return { sections: out, courseFlags: flags };
}

// Households ----------------------------------------------------------------
export type HouseholdPayload = { household: Household; students: string[]; parents: string[]; isNew: boolean };
const HOUSEHOLD_TEXT = ["address", "address2", "city", "state", "postal", "phone"] as const;

export function planHouseholds(table: string[][], mapping: Mapping, ctx: { households: Household[]; users: User[]; newId?: () => string }): Plan<HouseholdPayload> {
  const newId = ctx.newId ?? newHouseholdId;
  let working = [...ctx.households];
  const people = new Map<string, User>();
  for (const u of ctx.users.filter((x) => x.active)) { people.set(norm(loginName(u)), u); if (!people.has(norm(u.email))) people.set(norm(u.email), u); }
  const nameOf = (id: string) => { const u = ctx.users.find((x) => x.personId === id); return u ? `${u.first} ${u.last}` : id; };
  const claimed = new Map<string, number>(); const seen = new Map<string, number>();
  const rows = records(table, mapping).map(({ line, v }): PlanRow<HouseholdPayload> => {
    const idIn = (v["id"] ?? "").trim(); const nameIn = (v["name"] ?? "").trim().replace(/\s+household$/i, ""); const addrIn = (v["address"] ?? "").trim();
    let old: Household | undefined;
    if (idIn) { old = working.find((h) => h.id === idIn); if (!old) return bad(line, idIn, [`There is no household with ID "${idIn}". Leave the ID blank to create a new one.`]); }
    else if (nameIn) {
      const hits = working.filter((h) => norm(h.name) === norm(nameIn) && (!addrIn || norm(h.address) === norm(addrIn)));
      if (hits.length > 1) return bad(line, nameIn, [`More than one ${nameIn} household. Add the Household ID or the address.`]);
      old = hits[0];
    } else return bad(line, "(no name)", ["Household name is required."]);
    const key = old?.id ?? `new:${norm(nameIn)}|${norm(addrIn)}`;
    if (seen.has(key)) return bad(line, nameIn || old?.name || "", [`Same household as line ${seen.get(key)}.`]);
    seen.set(key, line);
    const errors: string[] = []; const warnings: string[] = []; const changes: string[] = [];
    const next: Household = old ? { ...old } : { id: newId(), name: "", address: "", city: "", state: "", postal: "", phone: "" };
    if (nameIn) next.name = nameIn;
    for (const k of HOUSEHOLD_TEXT) if (given(v, k)) (next as Record<string, unknown>)[k] = v[k]!;
    for (const k of ["lat", "lng"] as const) if (given(v, k)) { const n = Number(v[k]); if (!Number.isFinite(n)) errors.push(`${k === "lat" ? "Latitude" : "Longitude"} "${v[k]}" should be a number.`); else next[k] = n; }
    const current = membersOf(ctx.users, next.id);
    const pick = (field: "students" | "parents", role: Role, label: string): string[] | undefined => {
      if (!given(v, field)) return undefined;
      const ids: string[] = [];
      for (const t of list(v[field]!)) {
        const u = people.get(norm(t));
        if (!u) errors.push(`No active account "${t}".`);
        else if (!hasRole(u, role)) errors.push(`"${t}" is a ${rolesOf(u).map((r) => ROLE_LABEL[r].toLowerCase()).join(" and ")}, not a ${label}.`);
        else if (claimed.has(u.personId) && claimed.get(u.personId) !== line) errors.push(`${u.first} ${u.last} is already listed in a household on line ${claimed.get(u.personId)}.`);
        else { ids.push(u.personId); claimed.set(u.personId, line); if (u.household && u.household !== next.id) { const from = ctx.households.find((h) => h.id === u.household); warnings.push(`Moves ${u.first} ${u.last}${from ? ` from ${householdTitle(from)}` : ""}.`); } }
      }
      return [...new Set(ids)];
    };
    const students = pick("students", "student", "student"); const parents = pick("parents", "parent", "parent");
    const err = errors.length ? null : validateHousehold(working, next, old?.id);
    if (err) errors.push(err);
    if (errors.length) return bad(line, nameIn || old?.name || key, errors, warnings);
    const nextStudents = students ?? current.students.map((u) => u.personId);
    const nextParents = parents ?? current.parents.map((u) => u.personId);
    if (old) {
      const diff = (name: string, a: string, b: string) => { if (a !== b) changes.push(`${name}: ${a || "—"} → ${b || "—"}`); };
      diff("Household Name", old.name, next.name); diff("Address", fullAddress(old), fullAddress(next)); diff("Home Phone", old.phone, next.phone);
      diff("Map position", old.lat === undefined ? "" : `${old.lat}, ${old.lng}`, next.lat === undefined ? "" : `${next.lat}, ${next.lng}`);
      const names = (ids: string[]) => ids.map(nameOf).sort().join(", ");
      diff("Students", names(current.students.map((u) => u.personId)), names(nextStudents)); diff("Parents", names(current.parents.map((u) => u.personId)), names(nextParents));
      if (!changes.length) return { line, label: householdTitle(next), action: "unchanged", changes, warnings, errors };
    } else changes.push(`${fullAddress(next) || "No address yet"} · ${nextStudents.length} student${nextStudents.length === 1 ? "" : "s"} · ${nextParents.length} parent${nextParents.length === 1 ? "" : "s"}`);
    working = old ? working.map((h) => (h.id === old.id ? next : h)) : [...working, next];
    return { line, label: householdTitle(next), action: old ? "update" : "add", changes, warnings, errors, payload: { household: next, students: nextStudents, parents: nextParents, isNew: !old } };
  });
  return finish(rows);
}
/** Add and update the households, then move the listed students and parents in and link parents to children. */
export function applyHouseholds(state: { households: Household[]; users: User[] }, plan: Plan<HouseholdPayload>): { households: Household[]; users: User[] } {
  let households = [...state.households]; let users = [...state.users];
  for (const r of plan.rows) {
    if (!r.payload || (r.action !== "add" && r.action !== "update")) continue;
    const { household: h, students, parents, isNew } = r.payload;
    households = isNew ? [...households, h] : households.map((x) => (x.id === h.id ? h : x));
    users = setMembers(users, h.id, students, parents);
  }
  return { households, users };
}

// ---------- export ----------
/** The household column in a users export: its name when that name is unique, otherwise its ID. */
const householdCell = (households: Household[], u: User) => { const h = households.find((x) => x.id === u.household); return !h ? "" : households.filter((x) => norm(x.name) === norm(h.name)).length === 1 ? h.name : h.id; };
const head = (kind: Kind, skip: string[] = []) => FIELDS[kind].filter((f) => !skip.includes(f.key)).map((f) => f.label);
export function usersRows(users: User[], households: Household[] = []): string[][] {
  return [head("users", ["password"]), ...users.map((u) => [u.email, rolesOf(u).map((r) => ROLE_LABEL[r]).join(", "), u.first, u.last, u.middle ?? "", u.preferred ?? "", u.prefix ?? "", u.suffix ?? "", u.grade === undefined ? "" : String(u.grade), yn(u.active), u.phone ?? "", u.address ?? "", u.city ?? "", u.state ?? "", u.postal ?? "", u.jobTitle ?? "", householdCell(households, u)])];
}
export function householdsRows(households: Household[], users: User[]): string[][] {
  const logins = (ids: User[]) => ids.map((u) => loginName(u)).join("; ");
  return [head("households"), ...households.map((h) => { const m = membersOf(users, h.id); return [h.id, h.name, h.address, h.address2 ?? "", h.city, h.state, h.postal, h.phone, h.lat === undefined ? "" : String(h.lat), h.lng === undefined ? "" : String(h.lng), logins(m.students), logins(m.parents)]; })];
}
export function coursesRows(courses: CourseDef[]): string[][] {
  return [head("courses"), ...courses.map((c) => [c.id, c.name, c.type.charAt(0) + c.type.slice(1).toLowerCase(), c.dept, String(c.credits), c.description])];
}
export function classesRows(sections: Section[], users: User[]): string[][] {
  const email = (p: string, role: Role) => users.find((u) => hasRole(u, role) && u.personId === p)?.email ?? "";
  return [head("classes"), ...sections.map((s) => [s.id, s.courseNo, s.section, s.name, s.terms.join("; "), s.teacherIds.map((p) => email(p, "teacher")).filter(Boolean).join("; "), s.studentIds.map((p) => email(p, "student")).filter(Boolean).join("; "), s.block, s.room, s.time, yn(s.published)])];
}
const SAMPLE: Record<Kind, string[]> = {
  households: ["", "Abbott", "880 Crescent Lane", "", "Grosse Pointe Woods", "MI", "48236-2702", "313-970-6325", "", "", "devon.abbott", "amanda.sanders; ross.sanders"],
  users: ["ada.lovelace@school.org", "Student", "Ada", "Lovelace", "", "", "", "", "9", "", "Yes", "", "", "", "", "", "", ""],
  courses: ["MATH101", "Algebra I", "Academic", "Math", "1", "Introduction to algebra"],
  classes: ["", "MATH101", "1", "Algebra I", "S1; S2", "teacher@school.org", "ada.lovelace@school.org", "A", "101", "", "No"],
};
export const templateRows = (kind: Kind): string[][] => [head(kind), SAMPLE[kind]];
export const toCsv = (rows: string[][]) => csvText(rows);
