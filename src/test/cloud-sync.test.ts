import { describe, expect, it } from "vitest";
import { keepPasswords } from "@/lib/cloud-sync";
import type { User } from "@/lib/auth-rules";

const u = (id: string, password: string) => ({ id, password, email: `${id}@x.org`, role: "student", first: "A", last: "B", personId: id, active: true }) as User;
describe("keepPasswords", () => {
  it("keeps the stored password when a save sends it blank", () => {
    expect(keepPasswords([u("a", "secret")], { users: [u("a", "")] }).users[0]!.password).toBe("secret");
  });
  it("uses a password an administrator typed", () => {
    expect(keepPasswords([u("a", "secret")], { users: [u("a", "new-one")] }).users[0]!.password).toBe("new-one");
  });
});
