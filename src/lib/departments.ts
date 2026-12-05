// Departments: the subjects courses belong to. A department has a head (faculty), a type and a description; the courses and
// classes assigned to it are found through its name, which is what a course stores as its Subject.
import { COURSE_TYPES, DEFAULT_COURSE_TYPE, type CourseType } from "./course-types";

export type Department = { id: string; name: string; /** Head of the department and other faculty, as text. */ head: string; type: CourseType; description: string; active: boolean };

const dept = (name: string, head: string): Department => ({ id: name, name, head, type: DEFAULT_COURSE_TYPE, description: "", active: true });
/** The departments a school starts with. */
export const DEFAULT_DEPARTMENTS: Department[] = [
  dept("Academic Research Program", "Mr. Van Meter"), dept("Creative and Performing Arts", "Urbiel, Mrs. Osman"), dept("English", "Dr. Moiles"),
  dept("History and Social Studies", "Dr. Lam"), dept("Mathematics", "Laskowski"), dept("Modern and Classical Languages", "Mme. Karolak"),
  dept("Physical Education", "Mr. Costanzo"), dept("Science", "Mr. Brunner"), dept("Scheduled Study", "N/A"),
];

export const compareDepartments = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
export const sortDepartments = (list: Department[]) => [...list].sort((a, b) => compareDepartments(a.name, b.name));
export const defaultDepartments = () => sortDepartments(DEFAULT_DEPARTMENTS.map((d) => ({ ...d })));

export const DEPARTMENT_NAME_MAX = 60;
const clean = (s: string) => s.trim().replace(/\s+/g, " ");
export type DepartmentDraft = Pick<Department, "name" | "head" | "type" | "description" | "active">;
/** The first problem with a department, or null when it can be saved. `exceptId` is the department being edited. */
export function validateDepartment(list: Department[], d: DepartmentDraft, exceptId?: string): string | null {
  const name = clean(d.name);
  if (!name) return "Enter the department's name.";
  if (name.length > DEPARTMENT_NAME_MAX) return `A department name can be at most ${DEPARTMENT_NAME_MAX} characters.`;
  if (list.some((x) => x.id !== exceptId && x.name.toLowerCase() === name.toLowerCase())) return `${name} is already a department.`;
  if (d.head.length > 80) return "The head can be at most 80 characters.";
  if (!(COURSE_TYPES as readonly string[]).includes(d.type)) return "Choose a type.";
  return null;
}
export const cleanDepartment = (d: DepartmentDraft): DepartmentDraft => ({ ...d, name: clean(d.name), head: clean(d.head), description: d.description.trim() });

export function addDepartment(list: Department[], d: DepartmentDraft): Department[] {
  if (validateDepartment(list, d)) return list;
  const c = cleanDepartment(d);
  let id = c.name;
  for (let i = 2; list.some((x) => x.id === id); i++) id = `${c.name}-${i}`;
  return sortDepartments([...list, { ...c, id }]);
}
type WithDept = { dept: string };
/** Saving a department; a rename follows the courses in it (a course's Subject is the department's name). Returns null when the draft is invalid. */
export function updateDepartment<T extends WithDept>(list: Department[], courses: T[], id: string, d: DepartmentDraft): { departments: Department[]; courses: T[] } | null {
  const old = list.find((x) => x.id === id);
  if (!old || validateDepartment(list, d, id)) return null;
  const c = cleanDepartment(d);
  return { departments: sortDepartments(list.map((x) => (x.id === id ? { ...x, ...c } : x))), courses: courses.map((x) => (x.dept === old.name ? { ...x, dept: c.name } : x)) };
}
export const removeDepartment = (list: Department[], id: string) => list.filter((x) => x.id !== id);
/** Courses in a department, and the classes of those courses. */
export const departmentCourses = <T extends WithDept>(courses: T[], name: string) => courses.filter((c) => c.dept === name);
export const departmentClasses = <C extends { id: string }, S extends { courseNo: string }>(courses: C[], sections: S[], name: string) => {
  const ids = new Set(departmentCourses(courses as unknown as (C & WithDept)[], name).map((c) => c.id));
  return sections.filter((s) => ids.has(s.courseNo));
};
/** Take a department off every course in it, so the department can be deleted. */
export const clearDepartment = <T extends WithDept>(courses: T[], name: string): T[] => courses.map((c) => (c.dept === name ? { ...c, dept: "" } : c));
