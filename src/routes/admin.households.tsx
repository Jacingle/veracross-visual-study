import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AxAction, axInput, axTd, axTh } from "@/components/admin/AxiomDetail";
import { AxiomShell, Panel } from "@/components/admin/AxiomShell";
import { HouseholdDialog } from "@/components/admin/HouseholdDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fullAddress, householdTitle, membersOf, removeHousehold, sortHouseholds, type Household } from "@/lib/households";
import { pageHead } from "@/lib/head";
import { useSchool } from "@/lib/school-store";

export const Route = createFileRoute("/admin/households")({
  head: () => pageHead("Axiom · Households", "Family homes: address, home phone, and the students and parents who live there."),
  component: Households,
});

function Households() {
  const { users, households = [], update } = useSchool();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Household | "new" | null>(null);
  const [deleting, setDeleting] = useState<Household | null>(null);
  const find = q.trim().toLowerCase();
  const shown = sortHouseholds(households).filter((h) => !find || `${householdTitle(h)} ${fullAddress(h)} ${h.phone}`.toLowerCase().includes(find));
  const names = (list: { first: string; last: string }[]) => list.map((u) => `${u.first} ${u.last}`).join(", ") || "—";
  return (
    <AxiomShell title="Households" crumbs={[]}>
      <div className="mx-auto max-w-[1100px]">
        <Panel title={`Households (${households.length})`}>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <label className="block">Find a household<input aria-label="Find a household" className={`${axInput} mt-0.5 w-[260px]`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <div className="ml-auto"><AxAction onClick={() => setEditing("new")}>New Household</AxAction></div>
          </div>
          <div className="max-h-[68vh] overflow-auto border border-vc-line">
            <table className="w-full border-collapse">
              <thead className="sticky top-0"><tr><th className={axTh}>Household</th><th className={axTh}>Address</th><th className={axTh}>Home Phone</th><th className={axTh}>Students</th><th className={axTh}>Parents</th><th className={`${axTh} w-[84px]`}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {shown.map((h) => { const m = membersOf(users, h.id); return (
                  <tr key={h.id}>
                    <td className={axTd}>{householdTitle(h)}</td><td className={axTd}>{fullAddress(h) || "—"}</td><td className={axTd}>{h.phone || "—"}</td>
                    <td className={axTd}>{names(m.students)}</td><td className={axTd}>{names(m.parents)}</td>
                    <td className={`${axTd} whitespace-nowrap text-right`}>
                      <button type="button" aria-label={`Edit ${householdTitle(h)}`} onClick={() => setEditing(h)} className="p-1 text-vc-gray hover:text-foreground"><Pencil className="size-4" /></button>
                      <button type="button" aria-label={`Delete ${householdTitle(h)}`} onClick={() => setDeleting(h)} className="p-1 text-vc-gray hover:text-destructive"><Trash2 className="size-4" /></button></td>
                  </tr>); })}
                {!shown.length && <tr><td colSpan={6} className={`${axTd} py-6 text-center text-vc-gray`}>{households.length ? "No households match." : "No households yet. Create one, or import them from Import & Export Data."}</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <HouseholdDialog open={editing !== null} household={editing === "new" || editing === null ? undefined : editing} onClose={() => setEditing(null)} />
      <Dialog open={!!deleting} onOpenChange={(v) => !v && setDeleting(null)}>
        <DialogContent className="max-w-[440px]">
          <DialogHeader><DialogTitle>Delete {deleting ? householdTitle(deleting) : ""}?</DialogTitle><DialogDescription>The household is removed. Its students and parents stay in the school, just no longer linked to it.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setDeleting(null)} className="h-[34px] border border-vc-gray-light px-4 text-[14px]">Cancel</button>
            <button type="button" onClick={() => { if (!deleting) return; update((s) => ({ ...s, ...removeHousehold(s.households ?? [], s.users, deleting.id) })); toast.success(`${householdTitle(deleting)} deleted`); setDeleting(null); }} className="h-[34px] bg-destructive px-4 text-[14px] font-semibold text-white">Delete</button></div>
        </DialogContent>
      </Dialog>
    </AxiomShell>
  );
}
