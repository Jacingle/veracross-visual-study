import { describe, expect, it } from "vitest";
import { addDepartment, clearDepartment, defaultDepartments, departmentClasses, departmentCourses, removeDepartment, sortDepartments, updateDepartment, validateDepartment, type DepartmentDraft } from "./departments";

const list = defaultDepartments();
const draft = (over: Partial<DepartmentDraft> = {}): DepartmentDraft => ({ name: "Library", head: "Ms. Reed", type: "ACADEMIC", description: "", active: true, ...over });

describe("departments", () => {
  it("starts with the nine academic departments and their heads, alphabetically", () => {
    expect(list.map((d) => d.name)).toEqual(["Academic Research Program", "Creative and Performing Arts", "English", "History and Social Studies", "Mathematics", "Modern and Classical Languages", "Physical Education", "Scheduled Study", "Science"]);
    const head = (n: string) => list.find((d) => d.name === n)?.head;
    expect(head("Mathematics")).toBe("Laskowski");
    expect(head("History and Social Studies")).toBe("Dr. Lam");
    expect(head("English")).toBe("Dr. Moiles");
    expect(head("Science")).toBe("Mr. Brunner");
    expect(head("Academic Research Program")).toBe("Mr. Van Meter");
    expect(head("Physical Education")).toBe("Mr. Costanzo");
    expect(head("Modern and Classical Languages")).toBe("Mme. Karolak");
    expect(head("Scheduled Study")).toBe("N/A");
    expect(head("Creative and Performing Arts")).toBe("Urbiel, Mrs. Osman");
    expect(list.every((d) => d.type === "ACADEMIC" && d.active)).toBe(true);
  });
  it("validates name, uniqueness, head length and type", () => {
    expect(validateDepartment(list, draft({ name: "  " }))).toMatch(/Enter/);
    expect(validateDepartment(list, draft({ name: "x".repeat(61) }))).toMatch(/at most 60/);
    expect(validateDepartment(list, draft({ name: "english" }))).toMatch(/already a department/);
    expect(validateDepartment(list, draft({ name: "english" }), "English")).toBeNull();
    expect(validateDepartment(list, draft({ head: "x".repeat(81) }))).toMatch(/head/);
    expect(validateDepartment(list, draft({ type: "NOPE" as never }))).toMatch(/type/);
    expect(validateDepartment(list, draft())).toBeNull();
  });
  it("adds a department tidily, in order", () => {
    const next = addDepartment(list, draft({ name: "  Library   Media " }));
    expect(next.map((d) => d.name)).toContain("Library Media");
    expect(next.findIndex((d) => d.name === "Library Media")).toBe(next.findIndex((d) => d.name === "Mathematics") - 1);
    expect(addDepartment(next, draft({ name: "library media" }))).toBe(next);
  });
  it("edits a department, and a rename follows the courses in it", () => {
    const courses = [{ id: "1", dept: "English" }, { id: "2", dept: "Science" }];
    const r = updateDepartment(list, courses, "English", draft({ name: "English Language Arts", head: "Dr. Moiles", type: "ACADEMIC" }))!;
    expect(r.departments.find((d) => d.id === "English")?.name).toBe("English Language Arts");
    expect(r.courses.map((c) => c.dept)).toEqual(["English Language Arts", "Science"]);
    expect(updateDepartment(list, courses, "English", draft({ name: "Science" }))).toBeNull();
    expect(updateDepartment(list, courses, "nope", draft())).toBeNull();
  });
  it("finds a department's courses and classes, clears it from courses, and removes it", () => {
    const courses = [{ id: "100", dept: "English" }, { id: "101", dept: "English" }, { id: "209", dept: "Science" }];
    const sections = [{ courseNo: "100" }, { courseNo: "100" }, { courseNo: "209" }];
    expect(departmentCourses(courses, "English")).toHaveLength(2);
    expect(departmentClasses(courses, sections, "English")).toHaveLength(2);
    expect(departmentClasses(courses, sections, "Physical Education")).toEqual([]);
    expect(clearDepartment(courses, "English").map((c) => c.dept)).toEqual(["", "", "Science"]);
    expect(removeDepartment(list, "English")).toHaveLength(8);
    expect(sortDepartments([{ ...list[0]!, name: "b" }, { ...list[1]!, name: "a" }]).map((d) => d.name)).toEqual(["a", "b"]);
  });
});
