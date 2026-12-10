// A teacher's personal library: collections, and the files and links filed in them (or loose).
export type LibraryRecord =
  | { id: string; ownerId: string; kind: "collection"; name: string; at: string }
  | { id: string; ownerId: string; kind: "link"; name: string; url: string; collectionId?: string; at: string }
  | { id: string; ownerId: string; kind: "file"; name: string; mime: string; size: number; data: string; collectionId?: string; at: string };

export const MAX_FILE_BYTES = 1_000_000;
export const MAX_NAME = 80;
export const newLibraryId = () => `lib-${crypto.randomUUID().slice(0, 8)}`;

/** Why a collection name (or file or link title) can't be used, or null. */
export function validateName(list: LibraryRecord[], kind: "collection" | "link" | "file", name: string, ownerId: string, editingId?: string): string | null {
  const n = name.trim();
  if (!n) return "Enter a name.";
  if (n.length > MAX_NAME) return `Names can be at most ${MAX_NAME} characters.`;
  if (kind === "collection" && list.some((r) => r.kind === "collection" && r.ownerId === ownerId && r.id !== editingId && r.name.toLowerCase() === n.toLowerCase())) return `You already have a collection named ${n}.`;
  return null;
}
/** A link must be a web address. Returns the cleaned address or an error. */
export function cleanUrl(text: string): { url: string } | { error: string } {
  const t = text.trim();
  if (!t) return { error: "Enter the web address." };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return { error: "Links must start with http:// or https://." };
    if (!u.hostname.includes(".")) return { error: "That doesn't look like a web address." };
    return { url: u.toString() };
  } catch { return { error: "That doesn't look like a web address." }; }
}
export const collectionsOf = (list: LibraryRecord[], ownerId: string) => list.filter((r): r is Extract<LibraryRecord, { kind: "collection" }> => r.kind === "collection" && r.ownerId === ownerId).sort((a, b) => a.name.localeCompare(b.name));
export const itemsIn = (list: LibraryRecord[], ownerId: string, collectionId?: string) => list.filter((r): r is Exclude<LibraryRecord, { kind: "collection" }> => r.kind !== "collection" && r.ownerId === ownerId && r.collectionId === collectionId).sort((a, b) => a.name.localeCompare(b.name));
/** Delete a collection together with what is filed in it. */
export const removeCollection = (list: LibraryRecord[], id: string) => list.filter((r) => r.id !== id && !(r.kind !== "collection" && r.collectionId === id));
export const sizeText = (n: number) => (n < 1024 ? `${n} B` : n < 1_048_576 ? `${Math.round(n / 1024)} KB` : `${(n / 1_048_576).toFixed(1)} MB`);
