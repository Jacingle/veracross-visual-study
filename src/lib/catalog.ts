// The Upper School course catalog: every course with its subject, type, ID and name, and the classes (sections) to create for it.
import type { CourseType } from "./course-types";
import type { CourseDef, Section, State } from "./school-store";

type Term = "S1" | "S2" | "FY";
type Spec = { label: string; term: Term };
type Row = { subject: string; id: string; name: string; type: CourseType; classes: Spec[] };

const fy = (...labels: string[]): Spec[] => labels.map((label) => ({ label, term: "FY" }));
const s1 = (...labels: string[]): Spec[] => labels.map((label) => ({ label, term: "S1" }));
const s2 = (...labels: string[]): Spec[] => labels.map((label) => ({ label, term: "S2" }));
const c = (subject: string, id: string, name: string, classes: Spec[] = [], type: CourseType = "ACADEMIC"): Row => ({ subject, id, name, type, classes });
const ARP = "Academic Research Program", ENG = "English", SCI = "Science", MATH = "Mathematics", HIST = "History and Social Studies", LANG = "Modern and Classical Languages", ARTS = "Creative and Performing Arts", STUDY = "Scheduled Study";

/** Courses are listed as in the catalog; a course with classes lists the sections to create, and whether each runs the full year or one semester. */
export const CATALOG: Row[] = [
  c(ARP, "68", "Academic Research Program 9", [...s1("1", "3"), ...s2("1", "2", "3")]), c(ARP, "70", "Academic Research Program 11"), c(ARP, "71", "Academic Research Program 12"),
  c(ENG, "100", "English: Core 1", fy("1", "2", "3", "4")), c(ENG, "101", "Honors English: Core 1", fy("1")), c(ENG, "102", "English: Core 2"), c(ENG, "103", "Honors English: Core 2"),
  c(SCI, "209", "Biology", fy("1", "2", "3")), c(SCI, "210", "Honors Biology", fy("1")), c(SCI, "211", "Chemistry"), c(SCI, "212", "Honors Chemistry"), c(SCI, "282", "Physical Science"),
  c(MATH, "142", "Integrated Mathematics 1", fy("1", "2", "3")), c(MATH, "143", "Honors Integrated Mathematics 1", fy("1")), c(MATH, "144", "Integrated Mathematics 2"), c(MATH, "145", "Honors Integrated Mathematics 2"),
  c(MATH, "146", "Integrated Mathematics 3"), c(MATH, "147", "Precalculus"), c(MATH, "148", "Honors Precalculus"), c(MATH, "149", "Honors Calculus 1"), c(MATH, "150", "Honors Calculus 2"), c(MATH, "151", "Statistics"),
  c(MATH, "153", "Fundamentals of Integrated Mathematics 1"), c(MATH, "154", "Fundamentals of Integrated Mathematics 2"), c(MATH, "155", "Fundamentals of Integrated Mathematics 3"),
  c(HIST, "121", "World History 9", fy("1", "2", "3")), c(HIST, "122", "Honors World History 9", fy("1")), c(HIST, "123", "United States History 10"), c(HIST, "124", "Honors United States History 10"),
  c(LANG, "189", "Chinese 1", fy("1")), c(LANG, "190", "Chinese 2", fy("1")), c(LANG, "191", "Chinese 3", fy("1")), c(LANG, "192", "Chinese 4"), c(LANG, "193", "Chinese: Culture & Civilization"), c(LANG, "194", "Chinese: Literature"),
  c(LANG, "195", "French 1", fy("1")), c(LANG, "196", "French 2"), c(LANG, "197", "French 3"), c(LANG, "198", "French 4"), c(LANG, "199", "French 5"), c(LANG, "200", "French: Francophone Literature"),
  c(LANG, "202", "Spanish 1", fy("1")), c(LANG, "203", "Spanish 2", fy("1")), c(LANG, "204", "Spanish 3", fy("1")), c(LANG, "205", "Spanish 4", fy("1")), c(LANG, "206", "Spanish 5"), c(LANG, "208", "Spanish: Hispanic Literature"),
  c(ARTS, "94", "Photography", s1("1")), c(ARTS, "93", "Upper School Orchestra", fy("1")), c(ARTS, "76", "Upper School Band", fy("1")), c(ARTS, "77", "Advanced Upper School Band"),
  c(ARTS, "78", "Upper School Choir", fy("1")), c(ARTS, "79", "Advanced Upper School Choir"), c(ARTS, "99", "Advanced Upper School Orchestra"),
  c(ARTS, "73", "Art Studio", [...s1("1", "2"), ...s2("1")]), c(ARTS, "284", "Introduction to Theater Production", s1("1")),
  c(STUDY, "240", "Structured Study Hall", [...s1("4", "6", "7"), ...s2("12", "14", "15")]),
  c(STUDY, "241", "Study Hall", [...s1("1", "2", "3", "4", "5", "6", "7"), ...s2("9", "10", "11", "12", "13", "14", "15")]),
  c(STUDY, "253", "Roundtable", fy("9 - 1", "9 - 2", "9 - 3"), "ADVISORY"),
  c(STUDY, "264", "US Advisory", fy("Minwalla/Bianchi-Hemler", "Fielder", "Jordan", "Van Meter", "Walker/Johnson", "Watson"), "ADVISORY"),
];

const termsFor = (year: number, t: Term) => (t === "FY" ? [`${year}-S1`, `${year}-S2`] : [`${year}-${t}`]);
/** A class ID is made of the course ID and the section, with spaces and slashes turned into dashes: 253 and "9 - 1" make 253-9-1. */
const idPart = (label: string) => label.replace(/\s*[/ ]\s*/g, "-").replace(/-+/g, "-");

/** Builds the courses and classes for a school year. A second-semester class whose section is already taken in the first semester gets an S2 after the section (68-1 and 68-1S2). */
export function buildCatalog(year: number, blankSite: Section["website"]): { courses: CourseDef[]; sections: Section[] } {
  const courses: CourseDef[] = CATALOG.map((r) => ({ id: r.id, name: r.name, type: r.type, dept: r.subject, credits: r.type === "ACADEMIC" ? 1 : 0, description: "" }));
  const sections: Section[] = [];
  for (const r of CATALOG) {
    const taken = new Set<string>();
    for (const k of r.classes) {
      let part = idPart(k.label);
      if (taken.has(part)) part += k.term === "S2" ? "S2" : "-2";
      taken.add(part);
      const id = `${r.id}-${part}`;
      sections.push({ id, code: id, name: `${r.name} - ${k.label}`, section: k.label, teacherId: "", block: "", room: "", letter: "", pct: 0, type: r.type, days: [], time: "", courseNo: r.id, teacherIds: [], aideIds: [], terms: termsFor(year, k.term), published: false, studentIds: [], website: { ...blankSite } });
    }
  }
  return { courses, sections };
}

/** What the catalog would delete and create, for the confirmation. */
export const catalogCounts = (year: number, blankSite: Section["website"]) => { const b = buildCatalog(year, blankSite); return { courses: b.courses.length, classes: b.sections.length }; };

/**
 * Replace every course and class with the catalog. Everything that hangs off a class goes with it: assignments, grades, attendance,
 * submissions, comments, weights and registrations. People, photos, rooms, departments, schedules' timetables and school settings stay.
 */
export function replaceWithCatalog(s: State, year: number, blankSite: Section["website"]): State {
  const b = buildCatalog(year, blankSite);
  return { ...s, courses: b.courses, sections: b.sections, courseFlags: {}, custom: [], scores: {}, aStatus: {}, pub: {}, attendance: {}, attNotes: {}, attDone: [], comments: {}, termGrades: {}, submissions: {}, weights: {} };
}
