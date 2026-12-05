import { createFileRoute } from "@tanstack/react-router";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AxAction, axInput, axTd, axTh } from "@/components/admin/AxiomDetail";
import { AxiomShell, Panel } from "@/components/admin/AxiomShell";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addRoom, clearRoom, defaultRooms, removeRoom, renameRoom, roomUsage, ROOM_NAME_MAX, sortRooms, validateRoom, type Room } from "@/lib/rooms";
import { useSchool } from "@/lib/school-store";
import { useRooms } from "@/lib/use-rooms";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/rooms")({
  head: () => pageHead("Axiom · Rooms", "The rooms classes can meet in: add, rename and remove them."),
  component: Rooms,
});

/** Rooms: the list classes choose from, alphabetical. */
function Rooms() {
  const { sections, update } = useSchool();
  const { rooms, change } = useRooms();
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<Room | null>(null);
  const shown = rooms.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase()));
  const add = () => {
    const err = validateRoom(rooms, name);
    if (err) { toast.error(err); return; }
    change((l) => addRoom(l, name));
    toast.success(`${name.trim()} added`);
    setName("");
  };
  const rename = () => {
    if (!editing) return;
    const err = validateRoom(rooms, editing.name, editing.id);
    if (err) { toast.error(err); return; }
    update((s) => { const r = renameRoom(sortRooms(s.rooms ?? defaultRooms()), s.sections, editing.id, editing.name); return r ? { ...s, rooms: r.rooms, sections: r.sections } : s; });
    setEditing(null);
  };
  return (
    <AxiomShell title="Rooms" crumbs={[]}>
      <div className="mx-auto max-w-[860px]">
        <Panel title={`Rooms (${rooms.length})`}>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <label className="block">Find a room<input aria-label="Find a room" className={`${axInput} mt-0.5 w-[200px]`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <div className="ml-auto flex items-end gap-2">
              <label className="block">New room<input aria-label="New room name" className={`${axInput} mt-0.5 w-[180px]`} maxLength={ROOM_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} /></label>
              <AxAction onClick={add}>Add Room</AxAction>
            </div>
          </div>
          <div className="max-h-[65vh] overflow-y-auto border border-vc-line">
            <table className="w-full border-collapse">
              <thead className="sticky top-0"><tr><th className={axTh}>Room</th><th className={`${axTh} w-[140px]`}>Classes</th><th className={`${axTh} w-[96px]`}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {shown.map((r) => {
                  const used = roomUsage(sections, r.name);
                  return (
                    <tr key={r.id}>
                      <td className={axTd}>{editing?.id === r.id
                        ? <input autoFocus aria-label={`Rename ${r.name}`} className={axInput} maxLength={ROOM_NAME_MAX} value={editing.name} onChange={(e) => setEditing({ id: r.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") rename(); if (e.key === "Escape") setEditing(null); }} />
                        : <span className="font-semibold">{r.name}</span>}</td>
                      <td className={axTd} title={used.map((c) => c.code).join(", ")}>{used.length || <span className="text-vc-gray">—</span>}</td>
                      <td className={axTd}>
                        <div className="flex gap-1">
                          {editing?.id === r.id ? <>
                            <button type="button" aria-label={`Save ${r.name}`} title="Save" onClick={rename} className="p-1 text-vc-success"><Check className="size-4" /></button>
                            <button type="button" aria-label="Cancel rename" title="Cancel" onClick={() => setEditing(null)} className="p-1 text-vc-gray"><X className="size-4" /></button>
                          </> : <>
                            <button type="button" aria-label={`Rename ${r.name}`} title="Rename" onClick={() => setEditing({ id: r.id, name: r.name })} className="p-1 text-vc-link-strong"><Pencil className="size-4" /></button>
                            <button type="button" aria-label={`Delete ${r.name}`} title="Delete" onClick={() => setDeleting(r)} className="p-1 text-destructive"><Trash2 className="size-4" /></button>
                          </>}
                        </div>
                      </td>
                    </tr>);
                })}
                {!shown.length && <tr><td colSpan={3} className="px-3 py-6 text-center text-vc-gray">{rooms.length ? "No rooms match." : "There are no rooms yet. Add one above."}</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      {deleting && <DeleteRoomDialog room={deleting} onClose={() => setDeleting(null)} />}
    </AxiomShell>
  );
}

/** A room that classes meet in can't be deleted until it is taken off those classes. */
function DeleteRoomDialog({ room, onClose }: { room: Room; onClose: () => void }) {
  const { sections, update } = useSchool();
  const used = roomUsage(sections, room.name);
  const btn = "h-[34px] px-4 text-[14px] font-semibold";
  const clear = () => { update((s) => ({ ...s, sections: clearRoom(s.sections, room.name) })); toast.success(`${room.name} was taken off ${used.length} ${used.length === 1 ? "class" : "classes"}`); };
  const del = () => { update((s) => ({ ...s, rooms: removeRoom(sortRooms(s.rooms ?? defaultRooms()), room.id) })); toast.success(`${room.name} was deleted`); onClose(); };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[500px] rounded-none text-[14px]">
        <DialogHeader>
          <DialogTitle className="border-b border-dotted border-vc-gray-light pb-2 text-[22px] font-normal">{used.length ? `Can't delete ${room.name} yet` : `Delete ${room.name}?`}</DialogTitle>
          <DialogDescription className="sr-only">A room that classes use needs to be taken off those classes before it is deleted.</DialogDescription>
        </DialogHeader>
        {used.length ? (<>
          <p>{room.name} is the room for {used.length} {used.length === 1 ? "class" : "classes"}. You can take the room off {used.length === 1 ? "it" : "them"} first, and then delete the room.</p>
          <ul aria-label="Classes" className="max-h-48 overflow-y-auto border border-vc-line">{used.map((c) => <li key={c.id} className="border-b border-vc-line px-3 py-1.5 last:border-0"><b>{c.code}</b> <span className="text-vc-gray">{c.name}</span></li>)}</ul>
          <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={clear} className={`${btn} bg-ax-go text-primary-foreground hover:brightness-95`}>Take off {used.length} {used.length === 1 ? "class" : "classes"}</button></div>
        </>) : (<>
          <p>No class meets in {room.name}. It will no longer be offered when choosing a room.</p>
          <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={`${btn} border border-vc-gray-light/80 hover:bg-vc-panel`}>Cancel</button><button type="button" onClick={del} className={`${btn} bg-destructive text-primary-foreground hover:brightness-95`}>Delete Room</button></div>
        </>)}
      </DialogContent>
    </Dialog>
  );
}
