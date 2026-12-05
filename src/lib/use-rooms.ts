import { useMemo } from "react";
import { defaultRooms, sortRooms, type Room } from "./rooms";
import { useSchool } from "./school-store";

/** The school's rooms, alphabetical. Until an administrator changes them they are the default list. */
export function useRooms() {
  const { rooms, update } = useSchool();
  const list = useMemo(() => sortRooms(rooms ?? defaultRooms()), [rooms]);
  const change = (fn: (rooms: Room[]) => Room[]) => update((s) => ({ ...s, rooms: fn(sortRooms(s.rooms ?? defaultRooms())) }));
  return { rooms: list, change };
}
