import { axInput } from "@/components/admin/AxiomDetail";
import { useDepartments } from "@/lib/use-departments";

/** Pick a course's Subject from the departments. A course whose subject is not a department keeps it, marked, until it is changed. */
export function DepartmentSelect({ value, onChange, ariaLabel = "Subject" }: { value: string; onChange: (department: string) => void; ariaLabel?: string }) {
  const { departments } = useDepartments();
  const known = departments.some((d) => d.name === value);
  return (
    <select aria-label={ariaLabel} className={axInput} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{"<None Specified>"}</option>
      {value && !known && <option value={value}>{value} (not a department)</option>}
      {departments.filter((d) => d.active || d.name === value).map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
    </select>
  );
}
