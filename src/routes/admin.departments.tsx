import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "sonner";
import { AxAction, AxField, AxToggle, axInput, axTd, axTh } from "@/components/admin/AxiomDetail";
import { AxiomShell, Panel } from "@/components/admin/AxiomShell";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { COURSE_TYPES, DEFAULT_COURSE_TYPE, TYPE_LABEL, type CourseType } from "@/lib/course-types";
import { addDepartment, clearDepartment, defaultDepartments, departmentClasses, departmentCourses, removeDepartment, sortDepartments, updateDepartment, validateDepartment, type Department, type DepartmentDraft } from "@/lib/departments";
import { useSchool } from "@/lib/school-store";
import { useDepartments } from "@/lib/use-departments";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/departments")({
  head: () => pageHead("Axiom · Departments", "The departments (subjects) courses belong to: head, type and the courses and classes in each."),
  component: Departments,
});

const blank: DepartmentDraft = { name: "", head: "", type: DEFAULT_COURSE_TYPE, description: "", active: true };

/** Departments: each has a head, a type and a description; the courses and classes assigned to it are listed under it. */
function Departments() {
  const { courses, sections } = useSchool();
  const { departments } = useDepartments();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [edit, setEdit] = useState<{ id: string | null; draft: DepartmentDraft } | null>(null);
  const [deleting, setDeleting] = useState<Department | null>(null);
  const needle = q.trim().toLowerCase();
  const shown = departments.filter((d) => !needle || `${d.name} ${d.head}`.toLowerCase().includes(needle));
  return (
    <AxiomShell title="Departments" crumbs={[]} actions={<AxAction onClick={() => setEdit({ id: null, draft: blank })}>Add Department</AxAction>}>
      <div className="mx-auto max-w-[1000px]">
        <Panel title={`Departments (${departments.length})`}>
          <label className="mb-3 block">Find a department<input aria-label="Find a department" className={`${axInput} mt-0.5 w-[240px]`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="overflow-x-auto border border-vc-line">
            <table className="w-full min-w-[720px] border-collapse">
              <thead><tr><th className={`${axTh} w-[36px]`}><span className="sr-only">Show courses</span></th><th className={axTh}>Department</th><th className={axTh}>Head / Faculty</th><th className={`${axTh} w-[100px]`}>Type</th><th className={`${axTh} w-[80px]`}>Courses</th><th className={`${axTh} w-[80px]`}>Classes</th><th className={`${axTh} w-[80px]`}>Active</th><th className={`${axTh} w-[84px]`}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {shown.map((d) => {
                  const cs = departmentCourses(courses, d.name);
                  const nClasses = departmentClasses(courses, sections, d.name).length;
                  const isOpen = open[d.id] ?? false;
                  return (
                    <Fragment key={d.id}>
                      <tr>
                        <td className={axTd}><button type="button" aria-label={`${isOpen ? "Hide" : "Show"} courses in ${d.name}`} aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [d.id]: !isOpen }))} className="p-0.5 text-vc-link-strong">{isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}</button></td>
                        <td className={`${axTd} font-semibold`}>{d.name}</td>
                        <td className={axTd}>{d.head || <span className="text-vc-gray">—</span>}</td>
                        <td className={axTd}>{TYPE_LABEL[d.type]}</td>
                        <td className={axTd}>{cs.length}</td><td className={axTd}>{nClasses}</td>
                        <td className={axTd}>{d.active ? "Yes" : <span className="text-vc-gray">No</span>}</td>
                        <td className={axTd}><div className="flex gap-1">
                          <button type="button" aria-label={`Edit ${d.name}`} title="Edit" onClick={() => setEdit({ id: d.id, draft: { name: d.name, head: d.head, type: d.type, description: d.description, active: d.active } })} className="p-1 text-vc-link-strong"><Pencil className="size-4" /></button>
                          <button type="button" aria-label={`Delete ${d.name}`} title="Delete" onClick={() => setDeleting(d)} className="p-1 text-destructive"><Trash2 className="size-4" /></button>
                        </div></td>
                      </tr>
                      {isOpen && <tr><td className={axTd} /><td colSpan={7} className={`${axTd} bg-vc-panel`}>
                        {d.description && <p className="mb-2 text-vc-gray-dark">{d.description}</p>}
                        {cs.length ? <ul aria-label={`Courses in ${d.name}`} className="grid gap-x-6 sm:grid-cols-2">{cs.map((c) => <li key={c.id} className="flex justify-between gap-3 border-b border-dotted border-vc-gray-light py-0.5"><span><b>{c.id}</b> {c.name}</span><span className="text-vc-gray">{sections.filter((s) => s.courseNo === c.id).length} classes</span></li>)}</ul> : <p className="text-vc-gray">No courses are assigned to this department yet.</p>}
                      </td></tr>}
                    </Fragment>);
                })}
                {!shown.length && <tr><td colSpan={8} className="px-3 py-6 text-center text-vc-gray">{departments.length ? "No departments match." : "There are no departments yet."}</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      {edit && <DepartmentDialog key={edit.id ?? "new"} start={edit} onClose={() => setEdit(null)} />}
      {deleting && <DeleteDepartmentDialog department={deleting} onClose={() => setDeleting(null)} />}
    </AxiomShell>
  );
}

function DepartmentDialog({ start, onClose }: { start: { id: string | null; draft: DepartmentDraft }; onClose: () => void }) {
  const { departments, change } = useDepartments();
  const { update } = useSchool();
  const [d, setD] = useState(start.draft);
  const set = (p: Partial<DepartmentDraft>) => setD({ ...d, ...p });
  const save = () => {
    const err = validateDepartment(departments, d, start.id ?? undefined);
    if (err) { toast.error(err); return; }
    if (start.id === null) change((l) => addDepartment(l, d));
    else update((s) => { const r = updateDepartment(sortDepartments(s.departments ?? defaultDepartments()), s.courses, start.id!, d); return r ? { ...s, departments: r.departments, courses: r.courses } : s; });
    toast.success(start.id === null ? `${d.name.trim()} added` : "Department saved");
    onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[560px] rounded-none text-[13px]">
        <DialogHeader>
          <DialogTitle className="border-b border-dotted border-vc-gray-light pb-2 text-[22px] font-normal">{start.id === null ? "Add Department" : "Edit Department"}</DialogTitle>
          <DialogDescription className="sr-only">A department has a name, a head, a type and a description.</DialogDescription>
        </DialogHeader>
        <AxField label="Department" required><input aria-label="Department name" className={axInput} maxLength={60} value={d.name} onChange={(e) => set({ name: e.target.value })} /></AxField>
        <AxField label="Head / Faculty"><input aria-label="Head or faculty" className={axInput} maxLength={80} value={d.head} onChange={(e) => set({ head: e.target.value })} /></AxField>
        <AxField label="Type" required><select aria-label="Department type" className={axInput} value={d.type} onChange={(e) => set({ type: e.target.value as CourseType })}>{COURSE_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select></AxField>
        <AxField label="Description"><textarea aria-label="Department description" className={`${axInput} h-[70px] py-1`} value={d.description} onChange={(e) => set({ description: e.target.value })} /></AxField>
        <AxField label="Active"><AxToggle label="Active" on={d.active} onChange={(v) => set({ active: v })} /></AxField>
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="h-[34px] border border-vc-gray-light/80 px-4 hover:bg-vc-panel">Cancel</button><AxAction onClick={save}>{start.id === null ? "Add Department" : "Update"}</AxAction></div>
      </DialogContent>
    </Dialog>
  );
}

/** A department that courses are assigned to can't be deleted until it is taken off those courses. */
function DeleteDepartmentDialog({ department, onClose }: { department: Department; onClose: () => void }) {
  const { courses, update } = useSchool();
  const used = departmentCourses(courses, department.name);
  const btn = "h-[34px] px-4 text-[14px] font-semibold";
  const clear = () => { update((s) => ({ ...s, courses: clearDepartment(s.courses, department.name) })); toast.success(`${department.name} was taken off ${used.length} ${used.length === 1 ? "course" : "courses"}`); };
  const del = () => { update((s) => ({ ...s, departments: removeDepartment(sortDepartments(s.departments ?? defaultDepartments()), department.id) })); toast.success(`${department.name} was deleted`); onClose(); };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[500px] rounded-none text-[14px]">
        <DialogHeader>
          <DialogTitle className="border-b border-dotted border-vc-gray-light pb-2 text-[22px] font-normal">{used.length ? `Can't delete ${department.name} yet` : `Delete ${department.name}?`}</DialogTitle>
          <DialogDescription className="sr-only">A department with courses needs to be taken off those courses before it is deleted.</DialogDescription>
        </DialogHeader>
        {used.length ? (<>
          <p>{used.length} {used.length === 1 ? "course is" : "courses are"} assigned to {department.name}. You can take the department off {used.length === 1 ? "it" : "them"} first, and then delete the department.</p>
          <ul aria-label="Courses" className="max-h-48 overflow-y-auto border border-vc-line">{used.map((c) => <li key={c.id} className="border-b border-vc-line px-3 py-1.5 last:border-0"><b>{c.id}</b> <span className="text-vc-gray">{c.name}</span></li>)}</ul>
          <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={clear} className={`${btn} bg-ax-go text-primary-foreground hover:brightness-95`}>Take off {used.length} {used.length === 1 ? "course" : "courses"}</button></div>
        </>) : (<>
          <p>No course is assigned to {department.name}. It will no longer be offered when choosing a subject.</p>
          <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={del} className={`${btn} bg-destructive text-primary-foreground hover:brightness-95`}>Delete Department</button></div>
        </>)}
      </DialogContent>
    </Dialog>
  );
}
