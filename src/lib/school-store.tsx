// Demo app state shared by every portal (accounts, session, portal settings, teacher edits).
// Saved in Lovable Cloud through role-checked server functions; this browser only keeps the sign-in.
import type { CourseRequest, Scenario } from "./auto-scheduler";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SchoolContext, useSchool } from "./school-context";
export { useSchool } from "./school-context";
import { format, parseISO } from "date-fns";
import { canImpersonate, findLogin, hasRole, isRoleName, loginBlocked, parentViewing, portalsFor, rolesOf, userExists, type Role, type User } from "./auth-rules";
import { ALL_ASSIGNMENTS, ALL_SECTIONS, applySchool, EXTRA, MESSAGES, SEED_USERS, studentById, teacherRoster, today, type Assignment, type Category, type Course, type SchoolInfo, type Student } from "./sis-data";
import { classStatus, makeYear, setSchoolYears, yearStartFor, type ClassStatus, type YearDef } from "./terms";
import { scoreOf } from "./gradebook";
import { defaultWeights, weightedAverage } from "./grading";
import campus from "@/assets/campus-bg.jpg";
import blossoms from "@/assets/faculty-bg.jpg";
import graduation from "@/assets/portal-bg.jpg";
import lobby from "@/assets/school-lobby.jpg";
import sign from "@/assets/school-sign.jpg";
import painting from "@/assets/class-bg.jpg";
import { setTypeColors } from "./type-colors";
import { isOtherClass, normalizeCourseType } from "./course-types";
import { readCloudCache, readPhotoCache, readSchool, writeCloudCache, writePhotoCache } from "./browser-save";
import { advanceBase } from "./cloud-base";
import { changesBetween, type Change } from "./cloud-rules";
import { cloudImport, cloudLoad, cloudPhotos, cloudPublic, cloudSave, cloudSignIn } from "./school-cloud.functions";
import { useServerFn } from "@tanstack/react-start";
import type { Submission } from "./dropbox";
import { toast } from "sonner";
import type { Discussion, PageBlock, ResourceTopic, SitePost } from "./class-site";
import type { SchedulingSet } from './scheduling';
import type { ReviewSettings } from './schedule-review';
import type { Workspace } from './workspaces';
import type { Room } from './rooms';
import type { Department } from './departments';
import type { LibraryRecord } from "./library";
import { fullAddress, householdOf, type Household } from './households';
import { add2728 } from './seed-2728';
import { addMiddleSchool, cpaToBottom, middleSchoolClasses } from './seed-middle-school';
import type { LessonPlan, Migration } from './lesson-plans';
import { DEFAULT_DOC_LAYOUT, defaultPortals, type DocLayout, type PortalRec } from './axiom';

export const BACKGROUNDS: { key: string; label: string; src: string }[] = [
  { key: "graduation", label: "Graduation", src: graduation },
  { key: "campus", label: "Clock Tower", src: campus },
  { key: "blossoms", label: "Spring Campus", src: blossoms },
  { key: "painting", label: "Painting", src: painting },
  { key: "school", label: "School Lobby", src: lobby },
  { key: "sign", label: "University Lion School", src: sign },
];
/** Resolve a background setting: preset key, custom https URL, or "none". */
export const bgSrc = (v: string) => (v === "none" ? null : BACKGROUNDS.find((b) => b.key === v)?.src ?? (/^(https?:\/\/|data:image\/)/.test(v) ? v : null));

/** Class website look, set by the class's teacher: blank, a solid color, or an uploaded (cropped) photo. */
export type Website = { bg: "none" | "color" | "photo"; color: string; photo: string; sections: { title: string; body: string }[]; pages: string[]; pageContent?: Record<string, { body: string; published: boolean; date?: string | undefined; button?: { label: string; url: string }; blocks?: PageBlock[] }>; homepage?: string | undefined; discussions?: Discussion[]; barColor?: string; linkColor?: string; posts?: SitePost[]; resources?: ResourceTopic[] };
export const BLANK_SITE: Website = { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] };
/** A course is the catalog entry; a section (class) is one scheduled offering of it in specific terms. */
export type CourseDef = { id: string; name: string; type: Course["type"]; dept: string; credits: number; description: string };
/** Per-class page options from the Settings tab. Page labels rename the sidebar entries; the rest are display defaults. */
export type ClassPrefs = { studentsLabel?: string | undefined; attendanceLabel?: string | undefined; notesSensitive?: boolean | undefined; hideSensitive?: boolean | undefined; hidePhotos?: boolean | undefined; groupByCohort?: boolean | undefined };
export type Section = Course & { courseNo: string; teacherIds: string[]; /** Teacher's aides: any number, in addition to the one teacher. */ aideIds?: string[] | undefined; terms: string[]; published: boolean; studentIds: string[]; website: Website; scheduleSetId?: string | undefined; scheduleBlockId?: string | undefined; /** Manual timetable only: the first and last day (yyyy-MM-dd) the class meets. Empty means the whole term. */ startDate?: string | undefined; endDate?: string | undefined; /** Per-student registration details shown on the class record. */ regs?: Record<string, { late?: string; notes?: string }>; /** Keep this schedule for future scheduler results. */ scheduleLocked?: boolean; /** Settings-tab options for the teacher class page. */ classPrefs?: ClassPrefs | undefined };

const Y = String(yearStartFor(new Date()));
const FY = [`${Y}-S1`, `${Y}-S2`];
const SEED_COURSES: CourseDef[] = [...new Map(ALL_SECTIONS.map((c) => [c.id.split("-")[0]!, { id: c.id.split("-")[0]!, name: c.name, type: c.type, dept: "", credits: isOtherClass(c.type) ? 0 : 1, description: "" }])).values()];
const SEED_SECTIONS: Section[] = ALL_SECTIONS.map((c) => ({
  ...c, courseNo: c.id.split("-")[0]!, teacherIds: [c.teacherId], published: true,
  terms: c.id === "210-1" ? [`${Y}-S2`] : FY, // Honors Biology starts next semester (shows under Future)
  studentIds: teacherRoster(c.id).map((s) => s.id),
  website: c.id === "122-1" ? { ...BLANK_SITE, bg: "photo", photo: painting, sections: [{ title: "Course Description", body: "This course studies the global processes and interactions that have shaped our world, using primary and secondary sources." }], pages: ["Reading Resources"] } : { ...BLANK_SITE },
}));
export const yearLabel = (id: string) => makeYear(Number(id)).label;

export type PortalTheme = { bg: string; topbar: string; navbar: string; blur: boolean; fullscreen?: boolean };
/** Bump when DEFAULT_SETTINGS change: browsers that still hold the old untouched defaults pick up the new ones once. */
const THEME_V = 2;
export type Settings = { student: PortalTheme; teacher: PortalTheme; parent: PortalTheme; login: { bg: string; message: string } };
export const DEFAULT_SETTINGS: Settings = {
  student: { bg: "graduation", topbar: "", navbar: "", blur: false },
  teacher: { bg: "school", topbar: "", navbar: "", blur: false },
  parent: { bg: "sign", topbar: "", navbar: "", blur: false },
  login: { bg: "none", message: "Please log in using your Cedar Ridge username and password." },
};

export type CustomAssignment = {
  id: string; courseId: string; title: string; category: Category; assigned: string; due: string; points: number;
  details: string; notes: string; published: boolean; inCalc: boolean; extraCredit: boolean; allSections: boolean; method: string;
  /** Relative weight inside its category, and the original assignment this copy was made from ("Applies to All Sections"). */
  weight?: number; linkId?: string;
};
export type SentMessage = { id: string; from: string; list: string; subject: string; body: string; date: string; audience: "students" | "faculty" | "everyone" | "direct"; /** Direct (internal) mail: people who receive it in their portal inbox. */ to?: string[]; /** Students whose parents/guardians were addressed (shown to the sender; there are no parent logins). */ parentsOf?: string[]; fromId?: string; html?: boolean };
export type Purchase = { id: string; item: string; vendor: string; amount: number; reason: string; status: "Pending" | "Approved" | "Denied"; date: string; by: string };
export type { Weight } from "./grading";
/** An assignment type, set up once by the administrator; its color is used for that type everywhere in the app. */
export type AssignmentType = { id: string; description: string; abbreviation: string; color: string; system: boolean; obsolete: boolean; sortKey: number };
export const SEED_TYPES: AssignmentType[] = [
  { id: "1", description: "HOMEWORK", abbreviation: "HW", color: "#3f991e", system: true, obsolete: false, sortKey: 1 },
  { id: "2", description: "QUIZ", abbreviation: "QZ", color: "#ff9900", system: false, obsolete: false, sortKey: 2 },
  { id: "3", description: "TEST", abbreviation: "TST", color: "#b02b02", system: false, obsolete: false, sortKey: 3 },
  { id: "4", description: "COLLABORATION", abbreviation: "COL", color: "#e4f23c", system: false, obsolete: false, sortKey: 4 },
  { id: "5", description: "CLASSWORK/HOMEWORK", abbreviation: "CW/HW", color: "#000000", system: false, obsolete: false, sortKey: 5 },
  { id: "6", description: "VOCABULARY", abbreviation: "VOC", color: "#09b3a7", system: false, obsolete: false, sortKey: 6 },
  { id: "7", description: "WRITING", abbreviation: "WR", color: "#7a5ea8", system: false, obsolete: false, sortKey: 7 },
  { id: "8", description: "READING", abbreviation: "RD", color: "#ee6363", system: false, obsolete: false, sortKey: 8 },
];
import type { Weight } from "./grading";

export type State = {
  users: User[]; sessionId: string | null; settings: Settings; themeV?: number;
  custom: CustomAssignment[];
  scores: Record<string, string>; aStatus: Record<string, string>; pub: Record<string, boolean>;
  attendance: Record<string, string>; attNotes: Record<string, string>; attDone: string[];
  comments: Record<string, string>; termGrades: Record<string, string>;
  /** Work students hand in to the assignment dropbox, keyed like scores (assignment|student), oldest first. */
  submissions: Record<string, Submission[]>;
  weights: Record<string, Weight[]>; sent: SentMessage[]; purchases: Purchase[];
  courseFlags: Record<string, Record<string, boolean>>;
  courses: CourseDef[]; sections: Section[]; photos: Record<string, string>; fullPhotos: Record<string, string>;
  sampleCleared?: boolean;
  impersonatorId?: string | null;
  /** The administrator behind a parent who is looking at a child's pages (administrator -> parent -> child). */
  adminId?: string | null;
  /** The portal the signed-in person is using right now, when their account holds more than one role. */
  activeRole?: Role | null;
  schedulingSets: SchedulingSet[];
  portals: PortalRec[]; docLayout: DocLayout;
  assignmentTypes: AssignmentType[];
  /** Student Schedules review: blocks that need a class and the minimum classes per term. */
  scheduleReview?: ReviewSettings;
  /** Auto Scheduler: students' course requests and the scenarios an administrator has set up and run. */
  scheduler?: { requests: Record<string, CourseRequest[]>; scenarios: Scenario[] };
  /** School Information saved by an administrator (name, logo, address ...). */
  school?: Partial<SchoolInfo>;
  /** Rooms classes can meet in. Until an administrator changes them, the default list (see rooms.ts) applies. */
  rooms?: Room[];
  /** Departments (subjects) courses belong to. Until an administrator changes them, the default list (see departments.ts) applies. */
  departments?: Department[];
  /** School years an administrator has set up or changed (structure and term dates). Years not listed use the standard calendar. */
  schoolYears?: YearDef[];
  /** Family homes: address, home phone and which students and parents live there (see households.ts). */
  households?: Household[];
  /** Axiom workspaces: personal and shared folders of bookmarks and reports. */
  workspaces?: Workspace[];
  /** Teachers' lesson plans, one per class day. */
  lessonPlans?: LessonPlan[];
  /** A teacher's personal library: collections, files and links (see library.ts). */
  library?: LibraryRecord[];
  /** Class migrations (all content of one class copied to another), newest last. */
  migrations?: Migration[];
};
const INITIAL: State = {
  users: SEED_USERS.map((u) => ({ ...u })), sessionId: null, activeRole: null, settings: DEFAULT_SETTINGS, custom: [],
  scores: {}, aStatus: {}, pub: {}, attendance: {}, attNotes: {}, attDone: [], comments: {}, termGrades: {}, submissions: {},
  weights: {}, sent: [], purchases: [], courseFlags: {}, courses: SEED_COURSES, sections: SEED_SECTIONS, photos: {}, fullPhotos: {}, schedulingSets: [], portals: defaultPortals(), docLayout: DEFAULT_DOC_LAYOUT, assignmentTypes: SEED_TYPES,
};
const TOKEN = "cra-cloud-session";
/** The portal a multi-role account is using, kept with the sign-in so a reload opens the same one. */
const ROLE_KEY = "cra-cloud-role";
const stripSession = (x: State) => { const { sessionId: _a, impersonatorId: _b, activeRole: _c, adminId: _d, ...rest } = x; return rest; };
/** Fill in defaults and upgrade records saved by older versions. */
function normalize(v: Partial<State>): State {
  if (v.courses) v.courses = v.courses.map((c) => ({ ...c, type: normalizeCourseType(c.type) }));
  // A class has one teacher; extra teachers saved by older versions become teacher's aides.
  if (v.sections) v.sections = v.sections.map((c) => ({ ...c, type: normalizeCourseType(c.type), ...(c.teacherIds.length > 1 ? { teacherIds: c.teacherIds.slice(0, 1), aideIds: [...new Set([...(c.aideIds ?? []), ...c.teacherIds.slice(1)])] } : {}) }));
  if (v.themeV !== THEME_V) {
    // Saved settings beat the defaults, so a changed default never showed: an untouched "none" is the old default.
    if (v.settings) v.settings = { ...v.settings, student: v.settings.student?.bg === "none" ? { ...v.settings.student, bg: DEFAULT_SETTINGS.student.bg } : v.settings.student, teacher: v.settings.teacher?.bg === "none" ? { ...v.settings.teacher, bg: DEFAULT_SETTINGS.teacher.bg } : v.settings.teacher };
    v.themeV = THEME_V;
  }
  const st = { ...DEFAULT_SETTINGS, ...v.settings };
  const { sessionId: _a, impersonatorId: _b, activeRole: _c, adminId: _d, ...rest } = v;
  return { ...INITIAL, ...rest, sessionId: null, activeRole: null, users: v.users ?? [], settings: { student: { ...DEFAULT_SETTINGS.student, ...st.student }, teacher: { ...DEFAULT_SETTINGS.teacher, ...st.teacher }, parent: { ...DEFAULT_SETTINGS.parent, ...st.parent }, login: { ...DEFAULT_SETTINGS.login, ...st.login } } } as State;
}

export type SchoolContextValue = State & {
  /** True when signed in but the school records could not be loaded (slow or lost connection). The person stays signed in. */
  connecting: boolean;
  /** Try loading the school records again now. */
  retryConnection: () => void;
  ready: boolean; user: User | null;
  update: (fn: (s: State) => State) => void;
  /** Checks the newest saved accounts (not just this tab's copy), so a just-created account can sign in. */
  login: (username: string, password: string) => Promise<{ user: User | null; exists: boolean; blocked: boolean }>;
  logout: () => void;
  impersonate: (id: string) => boolean;
  stopImpersonating: (all?: boolean) => void;
  /** Every portal this account can open. An account may hold several roles (faculty and parent, ...). */
  roles: Role[];
  /** The portal being used right now. */
  activeRole: Role | null;
  /** Switch to another portal this account holds. False when the account does not hold it. */
  setActiveRole: (r: Role) => boolean;
};

export function SchoolStoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(INITIAL);
  const [ready, setReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const lastRaw = useRef("");
  const readyRef = useRef(false);
  const tokenRef = useRef<string | null>(null);
  const baseRef = useRef<State | null>(null);
  // The portal in use, also kept in a ref so every load, save and photo fetch asks for the same one.
  const roleRef = useRef<Role | null>(null);
  const withRole = useCallback((r: string | null | undefined) => {
    roleRef.current = isRoleName(r) ? r : null;
    if (roleRef.current) localStorage.setItem(ROLE_KEY, roleRef.current);
    else localStorage.removeItem(ROLE_KEY);
  }, []);
  const busy = useRef(false);
  const saveSeq = useRef(0);
  const cloudLoadFn = useServerFn(cloudLoad), cloudSaveFn = useServerFn(cloudSave), signInFn = useServerFn(cloudSignIn), publicFn = useServerFn(cloudPublic), importFn = useServerFn(cloudImport);
  const freshRef = useRef(false);
  const photosFn = useServerFn(cloudPhotos);
  // Photos load separately from the rest of the records (they are large), so the records never wait on them.
  const photosRef = useRef<{ photos: Record<string, string>; fullPhotos: Record<string, string> }>({ photos: {}, fullPhotos: {} });
  const setPhotos = useCallback((p: { photos: Record<string, string>; fullPhotos: Record<string, string> }) => {
    const oldBase = baseRef.current;
    photosRef.current = p;
    if (oldBase) baseRef.current = { ...oldBase, ...p };
    // Keep any photo added here that has not reached Cloud yet.
    setS((x) => {
      const keep = (f: "photos" | "fullPhotos") => { const out = { ...p[f] }; for (const [k, v] of Object.entries(x[f])) if (!oldBase || oldBase[f][k] !== v) out[k] = v; return out; };
      return { ...x, photos: keep("photos"), fullPhotos: keep("fullPhotos") };
    });
  }, []);
  const loadPhotos = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) return;
    try { const p = await photosFn({ data: { token, role: roleRef.current } }); setPhotos(p); writePhotoCache(JSON.stringify(p)); } catch { /* keep the photos already shown */ }
  }, [photosFn, setPhotos]);
  const adopt = useCallback((raw: string, keepSession: boolean, fromCache = false) => {
    const r = JSON.parse(raw) as { state: Partial<State>; userId: string; role?: Role | null };
    const v = normalize({ ...r.state, ...photosRef.current });
    baseRef.current = v as State;
    // Cloud answers with the portal it actually opened, so this browser and the server always agree.
    // The portal this browser chose wins over whatever an older answer says; Cloud's answer only fills in when none was chosen.
    if (!roleRef.current && r.role !== undefined) withRole(r.role);
    const chosen = roleRef.current ?? r.role ?? null;
    setS((prev) => ({ ...v as State, sessionId: keepSession && prev.sessionId ? prev.sessionId : r.userId, impersonatorId: keepSession ? prev.impersonatorId ?? null : null, adminId: keepSession ? prev.adminId ?? null : null, activeRole: chosen ?? prev.activeRole ?? null }));
    lastRaw.current = JSON.stringify(v);
    if (!fromCache) { freshRef.current = true; writeCloudCache(raw); }
  }, [withRole]);
  const refresh = useCallback(async (keepSession: boolean, attempt = 0): Promise<void> => {
    const token = tokenRef.current;
    if (!token) return;
    const seq = saveSeq.current;
    const asked = roleRef.current;
    try {
      const raw = await cloudLoadFn({ data: { token, role: asked } });
      // The portal was switched while this loaded: this copy is for the old portal, so drop it (the new portal's own load follows).
      if (roleRef.current !== asked) return;
      // Never put an older copy over what is on screen: skip it if a save went through while this loaded, one is still
      // in flight, or there are edits (a photo just added, say) that are not saved yet. They save next, and the newest copy follows.
      const pending = baseRef.current ? changesBetween(baseRef.current, sRef.current) : [];
      if (baseRef.current && freshRef.current && (saveSeq.current !== seq || busy.current || pending.length)) return;
      // Edits made while only the cached copy was showing (a photo added right away) are replayed onto the fresh copy so they save.
      adopt(raw, keepSession || pending.length > 0);
      if (pending.length) setS((x) => ({ ...advanceBase(x, pending), sessionId: x.sessionId, impersonatorId: x.impersonatorId ?? null, adminId: x.adminId ?? null }));
      void loadPhotos();
    }
    catch (e) {
      // Only a rejected sign-in ends the session; a network hiccup or slow server keeps you signed in and retries.
      const msg = e instanceof Error ? e.message : "";
      if (/sign in again|token|unauthori/i.test(msg)) { tokenRef.current = null; localStorage.removeItem(TOKEN); writeCloudCache(null); baseRef.current = null; setS((x) => ({ ...x, sessionId: null, impersonatorId: null, adminId: null })); return; }
      if (attempt < 4) { await new Promise((r) => setTimeout(r, 600 * (attempt + 1))); return refresh(keepSession, attempt + 1); }
    }
  }, [adopt, cloudLoadFn, loadPhotos]);
  useEffect(() => {
    void (async () => {
      tokenRef.current = localStorage.getItem(TOKEN);
      withRole(localStorage.getItem(ROLE_KEY));
      if (tokenRef.current) {
        // Show the last records instantly, then swap in fresh ones from Cloud without a blank page.
        const [cached, cachedPhotos] = await Promise.all([readCloudCache(), readPhotoCache()]);
        if (cachedPhotos) try { photosRef.current = JSON.parse(cachedPhotos); } catch { /* ignore bad cache */ }
        // The saved copy is for the portal it was loaded in; for another portal it would show empty pages until the fresh copy arrives.
        const cachedRole = (() => { try { return (JSON.parse(cached ?? "null") as { role?: string } | null)?.role; } catch { return undefined; } })();
        if (cached && !(roleRef.current && isRoleName(cachedRole) && cachedRole !== roleRef.current)) { try { adopt(cached, false, true); readyRef.current = true; setReady(true); } catch { /* ignore bad cache */ } }
        await refresh(false);
        if (!baseRef.current && tokenRef.current) setConnecting(true);
      }
      else try { const p = JSON.parse(await publicFn()) as { login: Settings["login"] | null; school: State["school"] | null }; setS((x) => ({ ...x, settings: { ...x.settings, login: { ...x.settings.login, ...p.login } }, ...(p.school ? { school: p.school } : {}) })); } catch { /* keep defaults */ }
      readyRef.current = true; setReady(true);
    })();
  }, []);
  // Pick up other people's changes when this window comes back into view.
  useEffect(() => {
    const bump = () => { if (document.visibilityState !== "hidden" && !busy.current && baseRef.current && JSON.stringify(stripSession(sRef.current)) === JSON.stringify(stripSession(baseRef.current))) void refresh(true); };
    window.addEventListener("focus", bump); document.addEventListener("visibilitychange", bump);
    return () => { window.removeEventListener("focus", bump); document.removeEventListener("visibilitychange", bump); };
  }, [refresh]);
  const sRef = useRef(s); sRef.current = s;
  const failRef = useRef(0);
  useEffect(() => {
    if (!ready || !tokenRef.current || !baseRef.current) return;
    // Edits made before the latest Cloud copy arrived are kept and saved once it does: keep trying to load it.
    if (!freshRef.current) { if (changesBetween(baseRef.current, sRef.current).length) { const r = setTimeout(() => void refresh(true), 3000); return () => clearTimeout(r); } return; }
    const t = setTimeout(() => void (async () => {
      if (busy.current || !baseRef.current || !tokenRef.current) return;
      const changes = changesBetween(baseRef.current, sRef.current);
      if (!changes.length) return;
      // Send in batches so a pile of photos never becomes one oversized request; the rest follow right after.
      const batch: Change[] = []; let size = 0;
      for (const c of changes) { const n = JSON.stringify(c).length; if (batch.length && size + n > 600_000) break; batch.push(c); size += n; }
      busy.current = true;
      let retry = false;
      try {
        const askedRole = roleRef.current;
        const raw = await cloudSaveFn({ data: { token: tokenRef.current, changes: JSON.stringify(batch), role: askedRole } });
        const r = JSON.parse(raw) as { state: Partial<State>; rejected: number };
        // Nothing turned down: the saved copy is the old one plus exactly what was sent, so other people's edits are never mistaken for this person's.
        baseRef.current = !r.rejected && baseRef.current ? advanceBase(baseRef.current, batch) : normalize({ ...r.state, photos: baseRef.current?.photos ?? {}, fullPhotos: baseRef.current?.fullPhotos ?? {} }) as State;
        saveSeq.current++;
        failRef.current = 0; writeCloudCache(raw);
        if (r.rejected) toast.error(`${r.rejected} change(s) were not allowed for your account and were undone.`);
        if (r.rejected && batch.length === changes.length && roleRef.current === askedRole) adopt(raw, true);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Changes could not be saved.";
        if (/sign in again/i.test(msg)) { toast.error(msg); await refresh(true); }
        else {
          // Never throw away unsaved edits (photos included): keep them on screen and keep retrying.
          failRef.current += 1; retry = true;
          if (failRef.current === 3 || failRef.current % 10 === 0) toast.error(`${msg} Your changes are kept and will retry.`);
        }
      } finally { busy.current = false; }
      if (retry) setTimeout(() => setS((x) => ({ ...x })), Math.min(1000 * 2 ** failRef.current, 15000));
      else if (baseRef.current && changesBetween(baseRef.current, sRef.current).length) setS((x) => ({ ...x }));
    })(), 500);
    return () => clearTimeout(t);
  }, [s, ready, cloudSaveFn, adopt, refresh]);
  // Records an administrator kept only in this browser can be copied into Cloud (missing records only).
  useEffect(() => {
    const me = s.users.find((u) => u.id === s.sessionId);
    if (!ready || me?.role !== "admin" || s.impersonatorId || sessionStorage.getItem("cra-import-asked")) return;
    sessionStorage.setItem("cra-import-asked", "1");
    void readSchool().then((raw) => {
      if (!raw) return;
      const local = JSON.parse(raw) as Partial<State>;
      const ids = (l?: { id: string }[]) => new Set((l ?? []).map((x) => x.id));
      const have = [ids(s.users), ids(s.courses), ids(s.sections)];
      const extra = [local.users, local.courses, local.sections].reduce((n, l, i) => n + (l ?? []).filter((x) => !have[i]!.has(x.id)).length, 0);
      if (!extra) return;
      toast(`${extra} records were saved only in this browser.`, { duration: 60000, action: { label: "Copy to Cloud", onClick: () => void importFn({ data: { token: tokenRef.current ?? "", local: raw, role: roleRef.current } }).then((r) => { adopt(r, true); toast.success("Browser records copied to Cloud."); }).catch(() => toast.error("Records could not be copied.")) } });
    }).catch(() => undefined);
  }, [ready, s.sessionId]);
  // Leaving with a change that has not reached Cloud (a reload, closing the tab) asks first, so nothing is lost silently.
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => { if (baseRef.current && (busy.current || changesBetween(baseRef.current, sRef.current).length > 0)) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  const update = useCallback((fn: (s: State) => State) => setS(fn), []);
  // The 2027-28 classes (seed-2728.ts) are added when an administrator has the school's records loaded and none of them exist yet.
  useEffect(() => {
    if (!ready || connecting || !s.sessionId || s.sections.some((c) => c.id.endsWith("-2728"))) return;
    const me = s.users.find((u) => u.id === s.sessionId);
    if (me?.role !== "admin" || s.impersonatorId || s.adminId) return;
    setS((x) => (x.sections.some((c) => c.id.endsWith("-2728")) ? x : add2728(x, BLANK_SITE)));
  }, [ready, connecting, s.sections, s.sessionId, s.users, s.impersonatorId, s.adminId]);

  // Creative and Performing Arts go to the bottom of the course ranking (once; see cpaToBottom).
  useEffect(() => {
    if (!ready || connecting || !s.sessionId || cpaToBottom(s.courses) === s.courses) return;
    const me = s.users.find((u) => u.id === s.sessionId);
    if (me?.role !== "admin" || s.impersonatorId || s.adminId) return;
    setS((x) => ({ ...x, courses: cpaToBottom(x.courses) }));
  }, [ready, connecting, s.courses, s.sessionId, s.users, s.impersonatorId, s.adminId]);
  // The middle school courses and classes (seed-middle-school.ts) are added the same way, when none of them exist yet.
  useEffect(() => {
    if (!ready || connecting || !s.sessionId) return;
    const have = new Set(s.sections.map((c) => c.id));
    if (middleSchoolClasses().some((x) => have.has(x.id))) return;
    const me = s.users.find((u) => u.id === s.sessionId);
    if (me?.role !== "admin" || s.impersonatorId || s.adminId) return;
    setS((x) => (middleSchoolClasses().some((c) => x.sections.some((y) => y.id === c.id)) ? x : addMiddleSchool(x, BLANK_SITE)));
  }, [ready, connecting, s.sections, s.sessionId, s.users, s.impersonatorId, s.adminId]);  // The administrator's assignment-type colors are read by every page through categoryColor().
  useMemo(() => { setTypeColors(s.assignmentTypes); }, [s.assignmentTypes]);
  // The school name, logo and contact details are read by every portal through SCHOOL.
  useMemo(() => { applySchool(s.school); }, [s.school]);
  // Admin-created people become lookup-able by every page (directories, rosters, teacher cards).
  useMemo(() => {
    const aideSet = new Set(s.sections.flatMap((c) => c.aideIds ?? []));
    EXTRA.teachers = s.users.filter((u) => (hasRole(u, "teacher") || aideSet.has(u.personId)) && u.personId).map((u) => ({ id: u.personId, prefix: u.prefix ?? "", first: u.preferred || u.first, last: u.last, email: u.email, dept: "", title: "Faculty" }));
    EXTRA.students = s.users.filter((u) => hasRole(u, "student") && u.personId).map((u) => {
      // A student's address, home phone and parents come from their household; people without one keep what is on their own record.
      const home = householdOf(s.households ?? [], u);
      // Parents are the ones the student lists plus everyone in the same household, even when the household record itself is not loaded.
      const parents = s.users.filter((p) => hasRole(p, "parent") && p.active && ((u.parents ?? []).includes(p.personId) || (!!u.household && p.household === u.household)))
        .sort((a, b) => Number((u.parents ?? []).includes(b.personId)) - Number((u.parents ?? []).includes(a.personId)));
      return { id: u.personId, first: u.preferred || u.first, last: u.last, email: u.email, grade: u.grade ?? 9, ...(home ? { household: home.id } : {}), address: home ? fullAddress(home) : [u.address, u.city, u.state, u.postal].filter(Boolean).join(", "), homePhone: home ? home.phone : u.phone ?? "", parents: parents.map((p) => ({ name: `${p.first} ${p.last}`, mobile: p.mobile ?? "", email: p.email })) };
    });
  }, [s.users, s.sections, s.households]);
  // The signed-in person, shown with the portal they are using. An account can hold several roles, so the portal
  // in use decides which records they see; switching it asks Cloud for that portal's records.
  const signedIn = s.users.find((u) => u.id === s.sessionId && u.active) ?? null;
  const activeRole: Role | null = signedIn && s.activeRole && rolesOf(signedIn).includes(s.activeRole) ? s.activeRole : signedIn?.role ?? null;
  const user = signedIn ? { ...signedIn, role: activeRole ?? signedIn.role } : null;
  // The school's own years and term dates replace the standard calendar everywhere (terms.ts reads them).
  setSchoolYears(s.schoolYears);
  const value = useMemo<SchoolContextValue>(() => ({
    ...s, ready, connecting, update,
    retryConnection: () => { void refresh(false).then(() => setConnecting(!baseRef.current && !!tokenRef.current)); },
    user,
    roles: portalsFor(signedIn),
    activeRole,
    setActiveRole: (r) => {
      if (!signedIn || !rolesOf(signedIn).includes(r)) return false;
      withRole(r);
      // Let the new portal's records in even if something here has not been saved yet: those edits are replayed on top.
      freshRef.current = false;
      setS((x) => ({ ...x, activeRole: r }));
      // Records are scoped to the portal in use (a parent's children, say, are not in the faculty copy), so wait for the new copy instead of showing an empty page.
      setConnecting(true);
      void refresh(true).finally(() => { if (roleRef.current === r) setConnecting(false); });
      return true;
    },
    login: async (username, password) => {
      const r = await signInFn({ data: { username, password } });
      if (!r.token) return { user: null, exists: r.exists, blocked: r.blocked };
      tokenRef.current = r.token; localStorage.setItem(TOKEN, r.token); withRole(null);
      const raw = await cloudLoadFn({ data: { token: r.token, role: null } });
      adopt(raw, false);
      void loadPhotos();
      const v = JSON.parse(raw) as { state: State; userId: string };
      return { user: v.state.users.find((u) => u.id === v.userId) ?? null, exists: true, blocked: false };
    },
    logout: () => { writeCloudCache(null); writePhotoCache(null); photosRef.current = { photos: {}, fullPhotos: {} }; freshRef.current = false; tokenRef.current = null; baseRef.current = null; withRole(null); localStorage.removeItem(TOKEN); setS((x) => ({ ...INITIAL, settings: { ...INITIAL.settings, login: x.settings.login }, ...(x.school ? { school: x.school } : {}), sessionId: null, impersonatorId: null, activeRole: null })); },
    impersonate: (id) => {
      // Switching from one child's pages to another's is still the parent acting; the administrator behind that parent (if any) is kept.
      const viewing = !!parentViewing(s.users, s.sessionId, s.impersonatorId);
      const actor = s.users.find((u) => u.id === (viewing ? s.impersonatorId : s.sessionId)) ?? null;
      const target = s.users.find((u) => u.id === id);
      if (!target || !canImpersonate(actor, target)) return false;
      withRole(null);
      setS((x) => ({ ...x, adminId: viewing ? x.adminId ?? null : actor && hasRole(actor, "parent") ? x.impersonatorId ?? null : null, impersonatorId: actor?.id ?? null, sessionId: id, activeRole: null })); return true;
    },
    // One step back: from a child's pages to the parent (still impersonated by the administrator, if that is how they got here). `all` goes back to the very first account.
    stopImpersonating: (all) => { withRole(null); setS((x) => all ? ({ ...x, sessionId: x.adminId ?? x.impersonatorId ?? x.sessionId, impersonatorId: null, adminId: null, activeRole: null }) : ({ ...x, sessionId: x.impersonatorId ?? x.sessionId, impersonatorId: x.adminId ?? null, adminId: null, activeRole: null })); },
  }), [s, ready, connecting, update, adopt, signInFn, cloudLoadFn, refresh, loadPhotos, user, signedIn, activeRole, withRole]);
  return <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>;
}

const short: Record<string, string> = { HOMEWORK: "HW", QUIZ: "QZ", TEST: "Test", COLLABORATION: "Col", "CLASSWORK/HOMEWORK": "CwHw", VOCABULARY: "Vocab", WRITING: "Wr", READING: "Rd" };
export function toAssignment(c: CustomAssignment, base?: Assignment): Assignment {
  return { score: base?.score, id: c.id, courseId: c.courseId, category: c.category, title: c.title, short: short[c.category] ?? "HW", due: parseISO(c.due), assigned: parseISO(c.assigned), points: c.points, notes: (c.details ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(), custom: true };
}
/** Classes the signed-in person sees: published ones they teach or are enrolled in (admins see all). */
export function useMySections(): (Section & { status: ClassStatus })[] {
  const { sections, user, courses } = useSchool();
  return useMemo(() => {
    // Order is set by the administrator: the course list order on Courses & Enrollment, then section order within a course.
    const rank = (courseNo: string) => { const i = courses.findIndex((x) => x.id === courseNo); return i < 0 ? 1e6 : i; };
    const pid = user?.personId ?? "";
    return sections
      .map((c, position) => ({ c, position }))
      .filter(({ c }) => user?.role === "admin" || (c.published && (user?.role === "teacher" ? c.teacherIds.includes(pid) : c.studentIds.includes(pid))))
      .map(({ c, position }) => ({ c: { ...c, status: classStatus(c.terms, today()) }, position }))
      .sort((a, b) => rank(a.c.courseNo) - rank(b.c.courseNo) || a.position - b.position)
      .map(({ c }) => c);
  }, [sections, user, courses]);
}
export function useSection(id: string): Section | undefined { const { sections } = useSchool(); return sections.find((c) => c.id === id); }
export const rosterOf = (c: Section | undefined): Student[] => (c ? c.studentIds.map(studentById).filter((x): x is Student => !!x).sort((a, b) => a.last.localeCompare(b.last)) : []);

/** Student view: assignments in the student's published classes; teacher-made ones only when "Display on portals" is on. */
export function useStudentAssignments(): Assignment[] {
  const { custom, scores, pub, user } = useSchool();
  const mine = useMySections();
  return useMemo(() => {
    const sid = user?.personId || "me";
    const ids = new Set(mine.map((c) => c.id));
    const byId = new Map(custom.map((c) => [c.id, c]));
    const base = ALL_ASSIGNMENTS.filter((a) => ids.has(a.courseId) && !byId.has(a.id));
    const own = custom.filter((c) => c.published && ids.has(c.courseId)).map((c) => toAssignment(c, ALL_ASSIGNMENTS.find((a) => a.id === c.id)));
    // A score shows up only while the teacher keeps "publish to portal" on.
    return [...base, ...own].map((a) => (pub[`${a.id}|${sid}`] === false ? { ...a, score: undefined } : { ...a, score: scoreOf(scores, a, sid) }));
  }, [custom, scores, pub, user, mine]);
}
/** The signed-in student's running average in one class (weighted by the teacher's category weights). */
export function useClassAverage(courseId: string): number | null {
  const all = useStudentAssignments();
  const { weights, custom } = useSchool();
  return useMemo(() => {
    const list = all.filter((a) => a.courseId === courseId && custom.find((x) => x.id === a.id)?.inCalc !== false);
    return weightedAverage(list, weights[courseId] ?? []);
  }, [all, weights, custom, courseId]);
}
/** Teacher view: every assignment for one section, newest last. */
export function useSectionAssignments(courseId: string): Assignment[] {
  const { custom } = useSchool();
  return useMemo(() => {
    const byId = new Map(custom.map((c) => [c.id, c]));
    const base = ALL_ASSIGNMENTS.filter((a) => a.courseId === courseId);
    const own = custom.filter((c) => c.courseId === courseId).map((c) => toAssignment(c, base.find((a) => a.id === c.id)));
    return [...base.filter((a) => !byId.has(a.id)), ...own].sort((a, b) => +a.due - +b.due);
  }, [custom, courseId]);
}
/** The class teacher followed by any teacher's aides, all shown the same way on portals. */
export const staffIds = (c: { teacherIds: string[]; aideIds?: string[] | undefined }): string[] => [...new Set([...c.teacherIds, ...(c.aideIds ?? [])])];
export const isoDay = (d: Date) => format(d, "yyyy-MM-dd");

/** Inbox for the signed-in person: school messages plus admin announcements sent to their audience. */
export function useInbox() {
  const { sent, user } = useSchool();
  return useMemo(() => {
    const aud = user?.role === "student" || user?.role === "parent" ? "students" : "faculty";
    const me = user?.personId ?? "";
    const extra = sent
      .filter((m) => (m.audience === "direct" ? (m.to ?? []).includes(me) || m.fromId === me : m.audience === "everyone" || m.audience === aud))
      .map((m) => ({ id: m.id, from: m.from, fromId: m.fromId ?? "", list: m.list, subject: m.subject, body: m.body, html: Boolean(m.html), date: parseISO(m.date) }));
    return [...extra, ...MESSAGES.map((m) => ({ ...m, fromId: "", html: false }))].sort((a, b) => +b.date - +a.date);
  }, [sent, user]);
}
