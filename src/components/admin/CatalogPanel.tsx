import { useState } from "react";
import { toast } from "sonner";
import { AxAction } from "@/components/admin/AxiomDetail";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { catalogCounts, replaceWithCatalog } from "@/lib/catalog";
import { BLANK_SITE, useSchool } from "@/lib/school-store";
import { yearStartFor } from "@/lib/terms";

/** Replace every course and class with the Upper School catalog. Nothing changes until the dialog is confirmed. */
export function CatalogPanel() {
  const { courses, sections, update } = useSchool();
  const [open, setOpen] = useState(false);
  const year = yearStartFor(new Date());
  const counts = catalogCounts(year, BLANK_SITE);
  const load = () => {
    update((s) => replaceWithCatalog(s, year, BLANK_SITE));
    setOpen(false);
    toast.success(`Loaded ${counts.courses} courses and ${counts.classes} classes`);
  };
  const btn = "h-[34px] px-4 text-[14px] font-semibold";
  return (
    <section aria-label="Course catalog" className="mt-6 border border-vc-line bg-background">
      <h2 className="border-b border-vc-line bg-ax-head px-3 py-1.5 text-[13px] font-semibold">Course Catalog</h2>
      <div className="space-y-3 p-4">
        <p>Load the Upper School catalog: {counts.courses} courses in nine departments and {counts.classes} classes for {year}–{String(year + 1).slice(2)}, as draft classes with no teacher, room, block or students. This <b>replaces</b> every course and class in the school.</p>
        <AxAction onClick={() => setOpen(true)}>Replace Courses and Classes...</AxAction>
      </div>
      {open && (
        <Dialog open onOpenChange={(v) => !v && setOpen(false)}>
          <DialogContent className="max-w-[540px] rounded-none text-[14px]">
            <DialogHeader>
              <DialogTitle className="border-b border-dotted border-vc-gray-light pb-2 text-[22px] font-normal">Replace all courses and classes?</DialogTitle>
              <DialogDescription className="sr-only">This deletes the school's current courses and classes and loads the catalog.</DialogDescription>
            </DialogHeader>
            <p>This deletes <b>{courses.length} {courses.length === 1 ? "course" : "courses"}</b> and <b>{sections.length} {sections.length === 1 ? "class" : "classes"}</b>, with everything that belongs to them: enrollments, assignments, grades, attendance, submissions and class websites. It can't be undone.</p>
            <p>It then creates <b>{counts.courses} courses</b> and <b>{counts.classes} classes</b>. People, photos, rooms, departments, timetables and school information are not changed.</p>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={load} className={`${btn} bg-destructive text-primary-foreground hover:brightness-95`}>Delete and Load Catalog</button></div>
          </DialogContent>
        </Dialog>)}
    </section>
  );
}
