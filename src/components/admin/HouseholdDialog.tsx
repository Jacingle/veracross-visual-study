import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AxAction, axInput } from "@/components/admin/AxiomDetail";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Role, User } from "@/lib/auth-rules";
import { HOUSEHOLD_NAME_MAX, householdTitle, membersOf, newHouseholdId, setMembers, validateHousehold, type Household } from "@/lib/households";
import { useSchool } from "@/lib/school-store";

const lbl = "block text-[12px] font-semibold uppercase text-vc-gray-dark";

/** The students or parents in a household: the people chosen so far, and a menu to add more. */
function Members({ label, role, ids, onChange, here }: { label: string; role: Role; ids: string[]; onChange: (ids: string[]) => void; here: string }) {
  const { users, households = [] } = useSchool();
  const byId = new Map(users.map((u) => [u.personId, u]));
  const nameOf = (u: User) => `${u.last}, ${u.first}${u.role === "student" ? ` (${u.grade ?? 9})` : ""}`;
  const homeName = (u: User) => { const h = households.find((x) => x.id === u.household); return h && h.id !== here ? ` · in ${householdTitle(h)}` : ""; };
  const options = users.filter((u) => u.role === role && u.active && !ids.includes(u.personId)).sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));
  return (
    <div>
      <div className={lbl}>{label}</div>
      <ul className="mt-1 divide-y divide-vc-line border border-vc-line empty:hidden">{ids.map((id) => { const u = byId.get(id); return (
        <li key={id} className="flex items-center justify-between px-2.5 py-1 text-[13px]"><span>{u ? nameOf(u) : id}</span>
          <button type="button" aria-label={`Remove ${u ? nameOf(u) : id}`} onClick={() => onChange(ids.filter((x) => x !== id))} className="text-vc-gray hover:text-foreground"><X className="size-4" /></button></li>); })}</ul>
      <select aria-label={`Add ${role}`} className={`${axInput} mt-1`} value="" onChange={(e) => e.target.value && onChange([...ids, e.target.value])}>
        <option value="">Add {role === "student" ? "a student" : "a parent"}…</option>{options.map((u) => <option key={u.id} value={u.personId}>{nameOf(u)}{homeName(u)}</option>)}</select>
    </div>
  );
}

function Form({ household, onDone }: { household?: Household | undefined; onDone: (id?: string) => void }) {
  const { users, households = [], update } = useSchool();
  const inside = household ? membersOf(users, household.id) : { students: [], parents: [] };
  const [f, setF] = useState({ name: household?.name ?? "", address: household?.address ?? "", address2: household?.address2 ?? "", city: household?.city ?? "", state: household?.state ?? "", postal: household?.postal ?? "", phone: household?.phone ?? "", lat: household?.lat === undefined ? "" : String(household.lat), lng: household?.lng === undefined ? "" : String(household.lng) });
  const [students, setStudents] = useState(inside.students.map((u) => u.personId));
  const [parents, setParents] = useState(inside.parents.map((u) => u.personId));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const T = (k: keyof typeof f, label: string, max = 80) => <label className="block"><span className={lbl}>{label}</span><input aria-label={label} className={`${axInput} mt-0.5`} maxLength={max} value={f[k]} onChange={set(k)} /></label>;
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = f.lat.trim(), lng = f.lng.trim();
    if ((lat && Number.isNaN(Number(lat))) || (lng && Number.isNaN(Number(lng)))) { toast.error("Latitude and longitude should be numbers."); return; }
    const h: Household = { id: household?.id ?? newHouseholdId(), name: f.name.trim(), address: f.address.trim(), city: f.city.trim(), state: f.state.trim(), postal: f.postal.trim(), phone: f.phone.trim(), ...(f.address2.trim() ? { address2: f.address2.trim() } : {}), ...(lat && lng ? { lat: Number(lat), lng: Number(lng) } : lat ? { lat: Number(lat) } : lng ? { lng: Number(lng) } : {}) };
    const err = validateHousehold(households, h, household?.id);
    if (err) { toast.error(err); return; }
    update((s) => ({ ...s, households: household ? (s.households ?? []).map((x) => (x.id === h.id ? h : x)) : [...(s.households ?? []), h], users: setMembers(s.users, h.id, students, parents) }));
    toast.success(household ? `${householdTitle(h)} saved` : `${householdTitle(h)} created`);
    onDone(h.id);
  };
  return (
    <form onSubmit={save} className="space-y-3 px-5 py-4 text-[13px]">
      {T("name", "Household name (family name)", HOUSEHOLD_NAME_MAX)}
      {T("address", "Address 1")}{T("address2", "Address 2")}
      <div className="grid grid-cols-[1fr_70px_100px] gap-2">{T("city", "City", 60)}{T("state", "State", 20)}{T("postal", "Postal", 12)}</div>
      {T("phone", "Home phone", 30)}
      <div className="grid grid-cols-2 gap-2">{T("lat", "Latitude (optional)", 12)}{T("lng", "Longitude (optional)", 12)}</div>
      <p className="text-[12px] text-vc-gray">Latitude and longitude put the household on the map for “Nearby Student Households”.</p>
      <Members label="Students" role="student" ids={students} onChange={setStudents} here={household?.id ?? ""} />
      <Members label="Parents" role="parent" ids={parents} onChange={setParents} here={household?.id ?? ""} />
      <p className="text-[12px] text-vc-gray">Everyone here shares the address and phone above. A student's parents are the parents in their household.</p>
      <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => onDone()} className="h-[34px] border border-vc-gray-light px-4 text-[14px]">Cancel</button><AxAction type="submit">{household ? "Save Household" : "Create Household"}</AxAction></div>
    </form>
  );
}

/** Create a household, or edit one: its address and phone, and the students and parents who live there. */
export function HouseholdDialog({ open, household, onClose }: { open: boolean; household?: Household | undefined; onClose: (savedId?: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-[560px] gap-0 overflow-y-auto p-0">
        <DialogHeader className="border-b border-vc-line px-5 py-3"><DialogTitle className="text-[17px] font-normal">{household ? householdTitle(household) : "New Household"}</DialogTitle><DialogDescription className="sr-only">Address, home phone, students and parents of one household.</DialogDescription></DialogHeader>
        {open && <Form key={household?.id ?? "new"} household={household} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
