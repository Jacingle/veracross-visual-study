import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const tok = z.string().min(10).max(2000);
/** The portal the person is acting in. It must be one their account holds; the server checks that. */
const role = z.enum(["admin", "teacher", "student", "parent"]).nullish();
export const cloudSignIn = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ username: z.string().max(200), password: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => { const m = await import("./school-cloud.server"); return m.signIn(data.username, data.password); });
export const cloudLoad = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: tok, role }).parse(d))
  .handler(async ({ data }) => { const m = await import("./school-cloud.server"); return JSON.stringify(await m.load(data.token, data.role)); });
export const cloudPublic = createServerFn({ method: "GET" })
  .handler(async () => { const m = await import("./school-cloud.server"); return JSON.stringify(await m.publicSettings()); });
export const cloudSave = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: tok, changes: z.string().max(40_000_000), role }).parse(d))
  .handler(async ({ data }) => { const m = await import("./school-cloud.server"); return JSON.stringify(await m.save(data.token, JSON.parse(data.changes), data.role)); });
export const cloudImport = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: tok, local: z.string().max(40_000_000), role }).parse(d))
  .handler(async ({ data }) => { const m = await import("./school-cloud.server"); return JSON.stringify(await m.importLocal(data.token, JSON.parse(data.local), data.role)); });
export const cloudPhotos = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: tok, role }).parse(d))
  .handler(async ({ data }) => { const m = await import("./school-cloud.server"); return await m.photos(data.token, data.role); });
