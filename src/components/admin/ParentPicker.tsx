import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useState } from "react";
import { AxField, axInput } from "@/components/admin/AxiomDetail";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { childrenOf, parentChoices, type User } from "@/lib/auth-rules";
import { useSchool } from "@/lib/school-store";

const fullName = (u: Pick<User, "first" | "last">) => `${u.last}, ${u.first}`;

/** One "Parent n" line on a student record: pick from the parent accounts that already exist. Similar last names are suggested first. */
export function ParentPicker({ index, value, last, taken, onChange }: { index: number; value: string; last: string; taken: string[]; onChange: (personId: string) => void }) {
  const { users } = useSchool();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const chosen = users.find((u) => u.role === "parent" && u.personId === value);
  const { suggested, others } = parentChoices(users, last, taken);
  const find = q.trim().toLowerCase();
  const shown = (list: User[]) => list.filter((u) => !find || `${u.first} ${u.last} ${u.email}`.toLowerCase().includes(find));
  const pick = (u: User) => { onChange(u.personId); setOpen(false); setQ(""); };
  const row = (u: User) => (
    <button key={u.id} type="button" onClick={() => pick(u)} className="flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-[13px] hover:bg-vc-panel">
      <span>{fullName(u)}</span><span className="truncate text-[12px] text-vc-gray">{u.email}</span>
    </button>);
  const group = (title: string, list: User[]) => list.length > 0 && <div><div className="bg-vc-panel px-3 py-1 text-[11px] font-semibold uppercase text-vc-gray-dark">{title}</div>{list.map(row)}</div>;
  const s = shown(suggested), o = shown(others);
  return (
    <AxField label={`Parent ${index + 1}`}>
      <div className="flex">
        <div aria-label={`Parent ${index + 1}`} className={`${axInput} flex items-center`}>{chosen ? fullName(chosen) : value ? <span className="text-vc-gray">{value} (no parent account)</span> : ""}</div>
        {value && <button type="button" aria-label={`Remove parent ${index + 1}`} onClick={() => onChange("")} className="grid h-[30px] w-[34px] shrink-0 place-items-center border border-l-0 border-vc-gray-light/80"><X className="size-4" /></button>}
        <button type="button" aria-label={`Find parent ${index + 1}`} onClick={() => setOpen(true)} className="grid h-[30px] w-[34px] shrink-0 place-items-center border border-l-0 border-vc-gray-light/80"><Search className="size-4" /></button>
      </div>
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQ(""); }}>
        <DialogContent className="max-w-[520px] gap-0 p-0">
          <DialogHeader className="border-b border-vc-line px-5 py-3"><DialogTitle className="text-[17px] font-normal">Select Parent {index + 1}</DialogTitle></DialogHeader>
          <div className="px-5 py-3">
            <input autoFocus aria-label="Search parents" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className={axInput} />
            <div className="mt-3 max-h-[320px] overflow-y-auto border border-vc-line">
              {group(last.trim() ? `Suggested: similar to “${last.trim()}”` : "Suggested", s)}
              {group("All parents", o)}
              {!s.length && !o.length && (suggested.length + others.length === 0
                ? <p className="px-3 py-4 text-[13px] text-vc-gray">There are no parent accounts to pick from yet. <Link to="/admin/users" search={{ add: "user" }} onClick={() => setOpen(false)} className="text-vc-link-strong hover:underline">Create one</Link> and choose the role Parent.</p>
                : <p className="px-3 py-4 text-[13px] text-vc-gray">No parents match “{q}”.</p>)}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AxField>
  );
}

/** On a parent's own record: the students whose record lists this parent. */
export function ChildrenOf({ personId }: { personId: string }) {
  const { users } = useSchool();
  const kids = childrenOf(users, { personId });
  return <div className="flex min-h-[30px] items-center bg-vc-panel px-2.5 text-[13px]">{kids.length ? kids.map((k) => `${k.first} ${k.last}`).join(", ") : <span className="text-vc-gray">None linked yet. Open a student's record and pick this parent under Parent 1–3.</span>}</div>;
}
