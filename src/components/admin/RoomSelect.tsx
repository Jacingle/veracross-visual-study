import { axInput } from "@/components/admin/AxiomDetail";
import { useRooms } from "@/lib/use-rooms";

/** Pick a room from the school's rooms. A class that already has a room that is not on the list keeps it, marked, until it is changed. */
export function RoomSelect({ value, onChange, ariaLabel = "Room" }: { value: string; onChange: (room: string) => void; ariaLabel?: string }) {
  const { rooms } = useRooms();
  const known = rooms.some((r) => r.name === value);
  return (
    <select aria-label={ariaLabel} className={axInput} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{"<None Specified>"}</option>
      {value && !known && <option value={value}>{value} (not in the room list)</option>}
      {rooms.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
    </select>
  );
}
