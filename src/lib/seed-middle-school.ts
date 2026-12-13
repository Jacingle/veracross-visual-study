// The middle school courses and their classes for 2023-24 (Y1), 2024-25 (Y2) and 2025-26 (Y3), added once to a school's records by an administrator's session.
import { defaultDepartments } from "./departments";
import { fullYearTerms } from "./terms";
import type { CourseDef, Section, State } from "./school-store";

const CPA = "Creative and Performing Arts", ENG = "English", MATH = "Mathematics", HIST = "History and Social Studies", SCI = "Science", PE = "Physical Education", LANG = "Modern and Classical Languages", STUDY = "Structured Study Hall";
const YEAR = { Y1: 2023, Y2: 2024, Y3: 2025 } as const;
type Y = keyof typeof YEAR;
type Trim = "T1" | "T2" | "T3";
/** Classes of one course in one school year. `terms`, when given, lines up with `sections` (a class in one trimester only); otherwise the class is full year. */
type Group = { y: Y; sections: string[]; terms?: Trim[] };
type Row = { code: string; name: string; dept: string; advisory?: boolean; groups?: Group[] };
const nums = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
const g = (y: Y, n: number, terms?: Trim[]): Group => ({ y, sections: nums(n), ...(terms ? { terms } : {}) });
const one = (y: Y, term?: Trim): Group => g(y, 1, term ? [term] : undefined);
const sixth: Group[] = [g("Y1", 3, ["T1", "T2", "T3"])];
const all3 = (n: number): Group[] => [g("Y1", n), g("Y2", n), g("Y3", n)];

export const MIDDLE_SCHOOL: Row[] = [
  // Creative and Performing Arts
  { code: "21", name: "Orchestra I", dept: CPA, groups: [one("Y1")] },
  { code: "22", name: "Orchestra II", dept: CPA, groups: [one("Y2"), one("Y3")] },
  { code: "18", name: "Innovation and Design 6th Grade", dept: CPA, groups: sixth },
  { code: "17", name: "Drama 6th Grade: Foundations in Theater", dept: CPA, groups: sixth },
  { code: "16", name: "Art - 6th Grade", dept: CPA, groups: sixth },
  { code: "15", name: "Band II", dept: CPA, groups: [one("Y2"), one("Y3")] },
  { code: "14", name: "Band I", dept: CPA, groups: [one("Y1")] },
  { code: "20", name: "Choir II", dept: CPA, groups: [one("Y2"), one("Y3")] },
  { code: "19", name: "Choir I", dept: CPA, groups: [one("Y1")] },
  { code: "66", name: "Theater Production", dept: CPA, groups: [one("Y2"), one("Y3")] },
  { code: "23", name: "Art Studio", dept: CPA, groups: [one("Y2"), one("Y3")] },
  { code: "24", name: "Craft Aesthetics", dept: CPA },
  { code: "25", name: "The Printed Image", dept: CPA },
  { code: "26", name: "Drawing", dept: CPA, groups: [one("Y3", "T3")] },
  { code: "67", name: "Film Making", dept: CPA, groups: [one("Y2", "T1")] },
  { code: "27", name: "Public Speaking", dept: CPA },
  { code: "28", name: "Stage Combat", dept: CPA },
  { code: "29", name: "Bucket Drumline", dept: CPA },
  { code: "30", name: "Groove Academy", dept: CPA },
  { code: "31", name: "DJ Academy", dept: CPA },
  { code: "32", name: "Piano Lab", dept: CPA },
  { code: "33", name: "Rock The Stage: An Exploration of Pop/Rock", dept: CPA },
  { code: "34", name: "Songwriters Studio", dept: CPA },
  { code: "35", name: "Movie Music", dept: CPA, groups: [one("Y3", "T1")] },
  { code: "36", name: "World Music and Dance", dept: CPA },
  { code: "37", name: "Music of Detroit", dept: CPA },
  { code: "38", name: "The Shield", dept: CPA, groups: [one("Y2", "T2"), one("Y3", "T2")] },
  // English
  { code: "42", name: "English 6", dept: ENG, groups: [g("Y1", 3)] },
  { code: "43", name: "English 7", dept: ENG, groups: [g("Y2", 3)] },
  { code: "44", name: "English 8", dept: ENG, groups: [g("Y3", 3)] },
  // Mathematics
  { code: "3", name: "Math 6", dept: MATH, groups: [g("Y1", 3)] },
  { code: "4", name: "Math 7", dept: MATH, groups: [g("Y2", 3)] },
  { code: "5", name: "Math 8", dept: MATH, groups: [g("Y3", 3)] },
  { code: "6", name: "Fundamentals Math", dept: MATH, groups: [one("Y1")] },
  { code: "7", name: "More Math", dept: MATH, groups: [one("Y2", "T3")] },
  // History and Social Studies
  { code: "47", name: "Social Studies/History 6", dept: HIST, groups: [g("Y1", 3)] },
  { code: "48", name: "Social Studies/History 7", dept: HIST, groups: [g("Y2", 3)] },
  { code: "49", name: "Social Studies/History 8", dept: HIST, groups: [g("Y3", 3)] },
  // Science
  { code: "59", name: "Science 6", dept: SCI, groups: [g("Y1", 3)] },
  { code: "60", name: "Science 7", dept: SCI, groups: [g("Y2", 3)] },
  { code: "61", name: "Science 8", dept: SCI, groups: [g("Y3", 3)] },
  // Physical Education
  { code: "57", name: "Physical Education 6", dept: PE, groups: [g("Y1", 2)] },
  { code: "58", name: "Physical Education 7/8", dept: PE, groups: [g("Y2", 8), g("Y3", 8)] },
  // Modern and Classical Languages
  { code: "50", name: "Chinese: Introductory", dept: LANG, groups: [one("Y1")] },
  { code: "51", name: 'Chinese "A"', dept: LANG, groups: [one("Y2")] },
  { code: "52", name: 'Chinese "B"', dept: LANG, groups: [one("Y3")] },
  { code: "53", name: "Spanish: Introductory", dept: LANG, groups: [g("Y1", 2)] },
  { code: "54", name: 'Spanish "A"', dept: LANG, groups: [g("Y2", 2)] },
  { code: "55", name: 'Spanish "B"', dept: LANG, groups: [g("Y3", 2)] },
  { code: "62", name: "Linguistics and Academic Skills 6", dept: LANG, groups: [one("Y1")] },
  { code: "63", name: "Linguistics and Academic Skills 7", dept: LANG, groups: [one("Y2")] },
  { code: "64", name: "Linguistics and Academic Skills 8", dept: LANG, groups: [one("Y3")] },
  // Structured Study Hall (the four advisory-type courses are the only advisories)
  { code: "65", name: "Structured Study MS", dept: STUDY },
  { code: "13", name: "MS Advisory", dept: STUDY, advisory: true, groups: all3(4) },
  { code: "12", name: "MS Groups", dept: STUDY, advisory: true },
  { code: "11", name: "MS Houses", dept: STUDY, advisory: true, groups: all3(6) },
  { code: "10", name: "MS Deans", dept: STUDY, advisory: true, groups: [{ y: "Y1", sections: ["6th Grade"] }, { y: "Y2", sections: ["7th Grade"] }, { y: "Y3", sections: ["8th Grade"] }] },
];

/** Class ID shown to people: the course code and the section. */
export const classIdOf = (code: string, section: string) => `${code}-${section}`;
const FLAGS = { report: true, transcript: true, gpa: true, request: true, archive: false };

/** One record per class: the unique record id (a year is added when the same class ID repeats in another year) and the class ID people see. */
export function middleSchoolClasses() {
  const rows = MIDDLE_SCHOOL.flatMap((r) => (r.groups ?? []).flatMap((gr) => gr.sections.map((sec, i) => ({ r, year: YEAR[gr.y], code: classIdOf(r.code, sec), section: sec, term: gr.terms?.[i] }))));
  const count = new Map<string, number>();
  for (const x of rows) count.set(x.code, (count.get(x.code) ?? 0) + 1);
  return rows.map((x) => ({ ...x, id: count.get(x.code)! > 1 ? `${x.code}-${x.year}` : x.code, terms: x.term ? [`${x.year}-${x.term}`] : fullYearTerms(String(x.year)) }));
}

/** Adds any of these subjects, courses and classes that are not in the school's records yet; everything already there stays. */
export function addMiddleSchool(s: State, blankSite: Section["website"]): State {
  const haveCourse = new Set(s.courses.map((c) => c.id));
  const haveClass = new Set(s.sections.map((c) => c.id));
  // Creative and Performing Arts go last in the course ranking; everything else keeps the order given.
  const ranked = [...MIDDLE_SCHOOL.filter((r) => r.dept !== CPA), ...MIDDLE_SCHOOL.filter((r) => r.dept === CPA)];
  const courses: CourseDef[] = ranked.filter((r) => !haveCourse.has(r.code)).map((r) => ({ id: r.code, name: r.name, type: r.advisory ? "ADVISORY" : "ACADEMIC", dept: r.dept, credits: r.advisory ? 0 : 1, description: "" }));
  const byCode = new Map(MIDDLE_SCHOOL.map((r) => [r.code, r]));
  const sections: Section[] = [];
  for (const x of middleSchoolClasses()) {
    if (haveClass.has(x.id)) continue;
    const name = (s.courses.find((c) => c.id === x.r.code) ?? courses.find((c) => c.id === x.r.code))?.name ?? x.r.name;
    sections.push({ id: x.id, code: x.code, name, section: x.section, teacherId: "", block: "", room: "", letter: "", pct: 0, type: byCode.get(x.r.code)?.advisory ? "ADVISORY" : "ACADEMIC", days: [], time: "", courseNo: x.r.code, teacherIds: [], aideIds: [], terms: x.terms, published: false, studentIds: [], website: { ...blankSite } });
  }
  const depts = s.departments ?? defaultDepartments();
  const missing = [PE, STUDY].filter((n) => !depts.some((d) => d.name.toLowerCase() === n.toLowerCase()));
  const departments = missing.length ? [...depts, ...missing.map((name) => ({ id: name, name, head: "", type: "ACADEMIC" as const, description: "", active: true }))] : s.departments;
  const courseFlags = { ...s.courseFlags };
  for (const c of courses) courseFlags[`course:${c.id}`] = { ...FLAGS };
  return { ...s, ...(departments ? { departments } : {}), courses: [...s.courses, ...courses], sections: [...s.sections, ...sections], courseFlags };
}

/** The new Creative and Performing Arts courses, moved to the bottom of the course ranking, where the first version of the seed left them just before English. Only does that while they are still there, so a ranking set by hand afterwards is never undone. */
export function cpaToBottom(courses: CourseDef[]): CourseDef[] {
  const ids = new Set(MIDDLE_SCHOOL.filter((r) => r.dept === CPA).map((r) => r.code));
  const at = courses.findIndex((c) => c.id === "38");
  if (at < 0 || courses[at + 1]?.id !== "42") return courses;
  const moved = courses.filter((c) => ids.has(c.id));
  return [...courses.filter((c) => !ids.has(c.id)), ...moved];
}
