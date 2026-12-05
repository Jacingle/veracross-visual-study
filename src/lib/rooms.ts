// Rooms: the places classes meet. A class stores the room's name, so every screen that shows a room keeps working.

export type Room = { id: string; name: string };

const range = (prefix: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);
/** The rooms every school starts with: U116 to U217, M101 to M108, M201, M203, MS Commons, USLibrary, USRefRoom and U105 to U109. */
export const DEFAULT_ROOM_NAMES = [...range("U", 116, 217), ...range("M", 101, 108), "M201", "M203", "MS Commons", "USLibrary", "USRefRoom", ...range("U", 105, 109)];

/** Alphabetical, with numbers in numeric order (U9 before U10), and numbers ahead of letters (M203 before MS Commons). */
export const compareRooms = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
export const sortRooms = (list: Room[]) => [...list].sort((a, b) => compareRooms(a.name, b.name));
export const defaultRooms = (): Room[] => sortRooms(DEFAULT_ROOM_NAMES.map((name) => ({ id: name, name })));

export const cleanRoomName = (s: string) => s.trim().replace(/\s+/g, " ");
export const ROOM_NAME_MAX = 20;
/** The first problem with a room name, or null when it can be used. `exceptId` is the room being renamed. */
export function validateRoom(list: Room[], name: string, exceptId?: string): string | null {
  const n = cleanRoomName(name);
  if (!n) return "Enter a room name.";
  if (n.length > ROOM_NAME_MAX) return `A room name can be at most ${ROOM_NAME_MAX} characters.`;
  if (list.some((r) => r.id !== exceptId && r.name.toLowerCase() === n.toLowerCase())) return `${n} is already a room.`;
  return null;
}

export function addRoom(list: Room[], name: string): Room[] {
  if (validateRoom(list, name)) return list;
  const n = cleanRoomName(name);
  let id = n;
  for (let i = 2; list.some((r) => r.id === id); i++) id = `${n}-${i}`;
  return sortRooms([...list, { id, name: n }]);
}
export const removeRoom = (list: Room[], id: string) => list.filter((r) => r.id !== id);

type WithRoom = { id: string; room: string };
/** Classes that meet in a room. */
export const roomUsage = <T extends WithRoom>(sections: T[], name: string) => sections.filter((c) => c.room === name);
/** Renaming a room renames it on every class that meets there too. The room keeps its id. */
export function renameRoom<T extends WithRoom>(list: Room[], sections: T[], id: string, name: string): { rooms: Room[]; sections: T[] } | null {
  const old = list.find((r) => r.id === id);
  if (!old || validateRoom(list, name, id)) return null;
  const n = cleanRoomName(name);
  return { rooms: sortRooms(list.map((r) => (r.id === id ? { ...r, name: n } : r))), sections: sections.map((c) => (c.room === old.name ? { ...c, room: n } : c)) };
}
/** Take a room off every class that meets there (so the room can be deleted). */
export const clearRoom = <T extends WithRoom>(sections: T[], name: string): T[] => sections.map((c) => (c.room === name ? { ...c, room: "" } : c));
