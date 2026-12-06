import { describe, expect, it } from "vitest";
import type { User } from "./auth-rules";
import { assignHousehold, distanceMiles, fullAddress, linkHouseholds, membersOf, nearbyHouseholds, removeHousehold, setMembers, validateHousehold, type Household } from "./households";

const u = (id: string, role: User["role"], over: Partial<User> = {}): User => ({ id: `u-${id}`, email: `${id}@x.org`, password: "pw12", role, first: id, last: "Abbott", personId: id, active: true, ...over });
const hh = (over: Partial<Household> = {}): Household => ({ id: "h1", name: "Abbott", address: "880 Crescent Lane", city: "Grosse Pointe Woods", state: "MI", postal: "48236-2702", phone: "313-970-6325", ...over });

describe("households", () => {
  it("writes the address like the directory", () => {
    expect(fullAddress(hh())).toBe("880 Crescent Lane, Grosse Pointe Woods, MI 48236-2702");
    expect(fullAddress(hh({ address2: "Apt 2" }))).toBe("880 Crescent Lane, Apt 2, Grosse Pointe Woods, MI 48236-2702");
  });
  it("validates", () => {
    expect(validateHousehold([], hh({ name: " " }))).toMatch(/household name/);
    expect(validateHousehold([hh()], hh({ id: "h2" }))).toMatch(/already a Abbott household/);
    expect(validateHousehold([hh()], hh({ id: "h2", address: "1 Other St" }))).toBeNull();
    expect(validateHousehold([hh()], hh())).toBeNull();
    expect(validateHousehold([], hh({ lat: 91, lng: 0 }))).toMatch(/Latitude/);
    expect(validateHousehold([], hh({ lat: 10 }))).toMatch(/both/);
  });
  it("links a student to the parents of the household, household parents first", () => {
    const users = [u("kid", "student", { parents: ["old"] }), u("mom", "parent"), u("dad", "parent")];
    const out = setMembers(users, "h1", ["kid"], ["mom", "dad"]);
    expect(out.find((x) => x.personId === "kid")).toMatchObject({ household: "h1", parents: ["mom", "dad", "old"] });
    expect(membersOf(out, "h1").parents.map((p) => p.personId)).toEqual(["dad", "mom"]);
  });
  it("keeps three parents at most, and is repeatable", () => {
    const users = [u("kid", "student", { household: "h1" }), ...["a", "b", "c", "d"].map((p) => u(p, "parent", { household: "h1" }))];
    const once = linkHouseholds(users);
    expect(once.find((x) => x.personId === "kid")!.parents).toEqual(["a", "b", "c"]);
    expect(linkHouseholds(once)).toEqual(once);
  });
  it("moves people between households and removes a household without deleting anyone", () => {
    let users = setMembers([u("kid", "student"), u("mom", "parent")], "h1", ["kid"], ["mom"]);
    users = assignHousehold(users, ["kid"], "h2");
    expect(users.find((x) => x.personId === "kid")!.household).toBe("h2");
    const gone = removeHousehold([hh(), hh({ id: "h2" })], users, "h1");
    expect(gone.households.map((h) => h.id)).toEqual(["h2"]);
    expect(gone.users.find((x) => x.personId === "mom")!.household).toBeUndefined();
    expect(gone.users).toHaveLength(2);
  });
  it("finds nearby households, nearest first", () => {
    expect(distanceMiles({ lat: 42.4, lng: -82.9 }, { lat: 42.4, lng: -82.9 })).toBe(0);
    const home = hh({ lat: 42.4, lng: -82.9 });
    const list = [home, hh({ id: "h2", name: "Near", lat: 42.401, lng: -82.9 }), hh({ id: "h3", name: "Far", lat: 43.5, lng: -82.9 }), hh({ id: "h4", name: "NoMap" })];
    const near = nearbyHouseholds(list, home)!;
    expect(near.map((x) => x.household.name)).toEqual(["Near"]);
    expect(near[0]!.miles).toBeCloseTo(0.069, 2);
    expect(nearbyHouseholds(list, hh({ id: "x" }))).toBeNull();
  });
});
