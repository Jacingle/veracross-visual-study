import "@testing-library/jest-dom/vitest";

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Component tests keep the school record in localStorage ("cra-school-v2") in place of Lovable Cloud.
import { vi } from "vitest";
vi.mock("@/lib/school-cloud.functions", async () => {
  const { applyChanges, scopeSchool } = await import("@/lib/cloud-rules");
  const KEY = "cra-school-v2";
  const read = () => JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown> & { sessionId?: string; users?: { id: string; role: string; personId: string }[] };
  const realGet = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k: string) { return k === "cra-cloud-session" ? ((read().sessionId as string | undefined) ?? realGet.call(this, k)) : realGet.call(this, k); };
  const view = (userId: string) => JSON.stringify({ state: read(), userId, revision: 1, rejected: 0 });
  return {
    cloudSignIn: async ({ data }: { data: { username: string } }) => {
      const u = (read().users ?? []).find((x) => (x as { email?: string }).email === data.username);
      return u ? { token: `tok-${u.id}-xxxxxxxx`, exists: true, blocked: false } : { token: null, exists: false, blocked: false };
    },
    cloudLoad: async ({ data }: { data: { token: string } }) => {
      const g = globalThis as { __cloudLoad?: { fail: number; message: string } };
      if (g.__cloudLoad && g.__cloudLoad.fail > 0) { g.__cloudLoad.fail--; throw new Error(g.__cloudLoad.message); }
      return view(data.token.replace(/^tok-|-xxxxxxxx$/g, ""));
    },
    cloudPublic: async () => JSON.stringify({ login: null, school: null }),
    cloudSave: async ({ data }: { data: { token: string; changes: string } }) => {
      const cur = read();
      const full = { users: [], custom: [], scores: {}, aStatus: {}, pub: {}, attendance: {}, attNotes: {}, attDone: [], comments: {}, termGrades: {}, submissions: {}, weights: {}, sent: [], purchases: [], courseFlags: {}, courses: [], sections: [], photos: {}, fullPhotos: {}, ...cur };
      const next = applyChanges(full as never, JSON.parse(data.changes), { userId: "", schoolUserId: "", personId: "", role: "admin" });
      localStorage.setItem(KEY, JSON.stringify({ ...next, sessionId: cur.sessionId }));
      void scopeSchool;
      return view(data.token);
    },
    cloudImport: async () => view(""),
    // Photos live in their own Cloud table; the record kept in localStorage holds the same maps.
    cloudPhotos: async () => {
      const c = read() as { photos?: Record<string, string>; fullPhotos?: Record<string, string> };
      return { photos: c.photos ?? {}, fullPhotos: c.fullPhotos ?? {} };
    },
  };
});
vi.mock("@tanstack/react-start", async (orig) => ({ ...(await orig<object>()), useServerFn: (f: unknown) => f }));
