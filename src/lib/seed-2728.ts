// The 2027-28 classes (same as import-data/veracross-classes.csv), added once to a school's records by an administrator's session.
import type { CourseDef, Section, State } from "./school-store";

type Term = "FY" | "S1" | "S2";
const ARTS = "Creative and Performing Arts", SCI = "Science", MATH = "Mathematics", HIST = "History and Social Studies", ENG = "English", LANG = "Modern and Classical Languages", STUDY = "Scheduled Study";
/** [course number, name, type, department, [sections, term]...] */
const ROWS: [string, string, "ACADEMIC" | "ADVISORY", string, ...[string[], Term][]][] = [
  ["123", "United States History 10", "ACADEMIC", HIST, [["1", "2", "3", "4"], "FY"]],
  ["124", "Honors United States History 10", "ACADEMIC", HIST, [["1"], "FY"]],
  ["144", "Integrated Mathematics 2", "ACADEMIC", MATH, [["1", "2", "3"], "FY"]],
  ["145", "Honors Integrated Mathematics 2", "ACADEMIC", MATH, [["1"], "FY"]],
  ["103", "Honors English: Core 2", "ACADEMIC", ENG, [["1"], "FY"]],
  ["102", "English: Core 2", "ACADEMIC", ENG, [["1", "2", "3", "4"], "FY"]],
  ["212", "Honors Chemistry", "ACADEMIC", SCI, [["1"], "FY"]],
  ["211", "Chemistry", "ACADEMIC", SCI, [["1", "2"], "FY"]],
  ["282", "Physical Science", "ACADEMIC", SCI, [["1"], "FY"]],
  ["241", "Study Hall", "ACADEMIC", STUDY, [["1", "2", "3", "4", "5", "6", "7"], "S1"], [["9", "10", "11", "12", "13", "14", "15"], "S2"]],
  ["93", "Upper School Orchestra", "ACADEMIC", ARTS, [["1"], "FY"]],
  ["76", "Upper School Band", "ACADEMIC", ARTS, [["1"], "FY"]],
  ["78", "Upper School Choir", "ACADEMIC", ARTS, [["1"], "FY"]],
  ["190", "Chinese 2", "ACADEMIC", LANG, [["1"], "FY"]],
  ["191", "Chinese 3", "ACADEMIC", LANG, [["1"], "FY"]],
  ["192", "Chinese 4", "ACADEMIC", LANG, [["1"], "FY"]],
  ["196", "French 2", "ACADEMIC", LANG, [["1"], "FY"]],
  ["204", "Spanish 3", "ACADEMIC", LANG, [["1"], "FY"]],
  ["206", "Spanish 5", "ACADEMIC", LANG, [["1"], "FY"]],
  ["205", "Spanish 4", "ACADEMIC", LANG, [["1", "2"], "FY"]],
  ["285", "Yearbook Production", "ACADEMIC", ARTS, [["1"], "FY"]],
  ["253", "Roundtable", "ADVISORY", STUDY, [["10 - 1", "10 - 2", "10 - 3"], "FY"]],
  ["264", "US Advisory", "ADVISORY", STUDY, [["1", "2", "3", "4", "5", "6"], "FY"]],
];
const YEAR = 2027;
const TERMS: Record<Term, string[]> = { FY: [`${YEAR}-S1`, `${YEAR}-S2`], S1: [`${YEAR}-S1`], S2: [`${YEAR}-S2`] };
/** Class ID: course number, section (spaces and slashes as dashes) and the school-year suffix, so it never clashes with another year's class. */
const idOf = (no: string, section: string) => `${no}-${section.replace(/\s*[/ ]\s*/g, "-").replace(/-+/g, "-")}-2728`;

/** Adds any 2027-28 course or class that is not there yet; everything already in the school stays as it is. */
export function add2728(s: State, blankSite: Section["website"]): State {
  const haveCourse = new Set(s.courses.map((c) => c.id));
  const haveClass = new Set(s.sections.map((c) => c.id));
  const courses: CourseDef[] = [];
  const sections: Section[] = [];
  for (const [no, name, type, dept, ...groups] of ROWS) {
    if (!haveCourse.has(no)) { haveCourse.add(no); courses.push({ id: no, name, type, dept, credits: type === "ACADEMIC" ? 1 : 0, description: "" }); }
    const course = s.courses.find((c) => c.id === no);
    for (const [labels, term] of groups) for (const label of labels) {
      const id = idOf(no, label);
      if (haveClass.has(id)) continue;
      haveClass.add(id);
      sections.push({ id, code: id, name: course?.name ?? name, section: label, teacherId: "", block: "", room: "", letter: "", pct: 0, type: course?.type ?? type, days: [], time: "", courseNo: no, teacherIds: [], aideIds: [], terms: TERMS[term], published: false, studentIds: [], website: { ...blankSite } });
    }
  }
  return { ...s, courses: [...s.courses, ...courses], sections: [...s.sections, ...sections] };
}
