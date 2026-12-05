import type { Change } from "./cloud-rules";
import type { State } from "./school-store";

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/**
 * The saved copy after these changes went through: this browser's last known copy plus exactly what it just sent.
 * Other people's edits are left out on purpose, so they are never mistaken for this person's own unsaved edits
 * (which would send them back as "changes" and undo them).
 */
export function advanceBase(base: State, changes: Change[]): State {
  const out = { ...base } as State & Record<string, unknown>;
  for (const c of changes) {
    const gone = c.after === null || c.after === undefined;
    if (c.kind === "value") { out[c.field] = c.after; continue; }
    if (c.kind === "map") {
      const map = { ...rec(out[c.field]) };
      if (gone) delete map[c.key ?? ""]; else map[c.key ?? ""] = c.after;
      out[c.field] = map;
      continue;
    }
    const list = Array.isArray(out[c.field]) ? [...(out[c.field] as Record<string, unknown>[])] : [];
    const i = list.findIndex((x) => String(rec(x)["id"]) === c.key);
    if (gone) { if (i >= 0) list.splice(i, 1); }
    else if (i >= 0) list[i] = rec(c.after);
    else list.push(rec(c.after));
    out[c.field] = list;
  }
  return out;
}
