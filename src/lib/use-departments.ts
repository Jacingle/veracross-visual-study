import { useMemo } from "react";
import { defaultDepartments, sortDepartments, type Department } from "./departments";
import { useSchool } from "./school-store";

/** The school's departments, alphabetical. Until an administrator changes them they are the default list. */
export function useDepartments() {
  const { departments, update } = useSchool();
  const list = useMemo(() => sortDepartments(departments ?? defaultDepartments()), [departments]);
  const change = (fn: (list: Department[]) => Department[]) => update((s) => ({ ...s, departments: fn(sortDepartments(s.departments ?? defaultDepartments())) }));
  return { departments: list, change };
}
