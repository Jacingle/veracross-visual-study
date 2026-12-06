import { Plus, Search, X } from "lucide-react";
import { useState } from "react";
import { AxField, axInput } from "@/components/admin/AxiomDetail";
import { HouseholdDialog } from "@/components/admin/HouseholdDialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fullAddress, householdTitle, sortHouseholds, type Household } from "@/lib/households";
import { useSchool } from "@/lib/school-store";

/** The Household line on a person record: pick the family home they live in, or make a new one. The household holds the address, phone and parents. */
export function HouseholdPicker({ value, last, onChange }: { value: string; last: string; onChange: (id: string) => void }) {
  const { households = [] } = useSchool();
  const [open, setOpen] = useState(false);
  const [making, setMaking] = useState(false);
  const [q, setQ] = useState("");
  const chosen = households.find((h) => h.id === value);
  const find = q.trim().toLowerCase();
  const all = sortHouseholds(households).filter((h) => !find || `${householdTitle(h)} ${fullAddress(h)}`.toLowerCase().includes(find));
  const similar = last.trim() ? all.filter((h) => h.name.toLowerCase() === last.trim().toLowerCase()) : [];
  const rest = all.filter((h) => !similar.includes(h));
  const row = (h: Household) => (
    <button key={h.id} type="button" onClick={() => { onChange(h.id); setOpen(false); setQ(""); }} className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-[13px] hover:bg-vc-panel">
      <span>{householdTitle(h)}</span><span className="truncate text-[12px] text-vc-gray">{fullAddress(h)}</span></button>);
  const group = (title: string, list: Household[]) => list.length > 0 && <div><div className="bg-vc-panel px-3 py-1 text-[11px] font-semibold uppercase text-vc-gray-dark">{title}</div>{list.map(row)}</div>;
  return (
    <AxField label="Household">
      <div className="flex">
        <div aria-label="Household" className={`${axInput} flex items-center`}>{chosen ? householdTitle(chosen) : value ? <span className="text-vc-gray">{value} (not found)</span> : ""}</div>
        {value && <button type="button" aria-label="Remove household" onClick={() => onChange("")} className="grid h-[30px] w-[34px] shrink-0 place-items-center border border-l-0 border-vc-gray-light/80"><X className="size-4" /></button>}
        <button type="button" aria-label="Find household" onClick={() => setOpen(true)} className="grid h-[30px] w-[34px] shrink-0 place-items-center border border-l-0 border-vc-gray-light/80"><Search className="size-4" /></button>
        <button type="button" aria-label="New household" onClick={() => setMaking(true)} className="grid h-[30px] w-[34px] shrink-0 place-items-center border border-l-0 border-vc-gray-light/80"><Plus className="size-4" /></button>
      </div>
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQ(""); }}>
        <DialogContent className="max-w-[560px] gap-0 p-0">
          <DialogHeader className="border-b border-vc-line px-5 py-3"><DialogTitle className="text-[17px] font-normal">Select Household</DialogTitle><DialogDescription className="sr-only">Choose the household this person lives in.</DialogDescription></DialogHeader>
          <div className="px-5 py-3">
            <input autoFocus aria-label="Search households" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by family name or address" className={axInput} />
            <div className="mt-3 max-h-[320px] overflow-y-auto border border-vc-line">
              {group(last.trim() ? `Suggested: ${last.trim()}` : "Suggested", similar)}{group("All households", rest)}
              {!all.length && <div className="px-3 py-4 text-center text-[13px] text-vc-gray">{households.length ? "No households match." : "No households yet."}</div>}
            </div>
            <button type="button" onClick={() => { setOpen(false); setMaking(true); }} className="mt-3 text-[13px] text-vc-link hover:underline">+ New household</button>
          </div>
        </DialogContent>
      </Dialog>
      <HouseholdDialog open={making} onClose={(id) => { setMaking(false); if (id) onChange(id); }} />
    </AxField>
  );
}
