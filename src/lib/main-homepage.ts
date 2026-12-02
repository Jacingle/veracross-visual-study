// The Main homepage's three cards: General (an expander for each area, then the Find links), Today and Available Pages.
// Every entry points at a screen that exists in this app.
import { HOMEPAGES, type AdminPath, type HomeLink } from "./admin-homepages";

export type MainLink = { label: string; to: AdminPath; search?: Record<string, string> };
export type Expander = { title: string; links: HomeLink[] };
export type MainCounter = { label: string; count: number } & Pick<MainLink, "to"> & { search?: Record<string, string> };

const find = (label: string, to: AdminPath, search?: Record<string, string>): MainLink => ({ label, to, ...(search ? { search } : {}) });
/** Frequently used finds: bold in the General card. */
export const FIND_MAIN: MainLink[] = [
  find("Find People", "/admin/queries", { source: "people" }),
  find("Find Students", "/admin/queries", { source: "people", role: "student" }),
  find("Find Classes", "/admin/queries", { source: "classes" }),
  find("Find Staff/Faculty", "/admin/queries", { source: "people", role: "teacher" }),
];
/** Less common finds: lighter in the General card. */
export const FIND_MORE: MainLink[] = [
  find("Find Inactive People", "/admin/queries", { source: "people", status: "inactive" }),
  find("Find Unpublished Classes", "/admin/queries", { source: "classes", status: "draft" }),
];

const labelOf = (l: HomeLink) => l.label;
/** One expander per homepage, holding that homepage's links (each listed once). */
export function expanders(): Expander[] {
  return HOMEPAGES.map((h) => {
    const seen = new Set<string>();
    const links = h.sections.flatMap((s) => [...s.groups.flatMap((g) => g.links), ...(s.more ?? [])]).filter((l) => !seen.has(labelOf(l)) && !!seen.add(labelOf(l)));
    return { title: h.title, links };
  }).filter((e) => e.links.length);
}

/** Today's expander: what an administrator does every day. */
export const TODAY_LINKS: MainLink[] = [find("Send a Message", "/admin/messages"), find("Purchase Approvals", "/admin/purchases"), find("Student Schedules", "/admin/student-schedules")];

/** "Needs attention": counts that open the list behind them. Zero counts are left out. */
export function attention(m: { pendingPurchases: number; unpublished: number; unscheduled: number; inactive: number }): MainCounter[] {
  return ([
    { label: "Pending Purchase Requests", count: m.pendingPurchases, to: "/admin/purchases" },
    { label: "Unpublished Classes", count: m.unpublished, to: "/admin/queries", search: { source: "classes", status: "draft" } },
    { label: "Classes Without a Block", count: m.unscheduled, to: "/admin/queries", search: { source: "classes" } },
    { label: "Inactive Accounts", count: m.inactive, to: "/admin/queries", search: { source: "people", status: "inactive" } },
  ] satisfies MainCounter[]).filter((c) => c.count > 0);
}

export const DOCS = { label: "Documentation", href: "https://community.veracross.com" };
