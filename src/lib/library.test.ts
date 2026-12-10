import { describe, expect, it } from "vitest";
import { cleanUrl, collectionsOf, itemsIn, removeCollection, validateName, type LibraryRecord } from "./library";

const col = (id: string, name: string, ownerId = "t1"): LibraryRecord => ({ id, ownerId, kind: "collection", name, at: "2026-12-09" });
const link = (id: string, collectionId?: string): LibraryRecord => ({ id, ownerId: "t1", kind: "link", name: id, url: "https://x.org", ...(collectionId ? { collectionId } : {}), at: "2026-12-09" });

describe("library", () => {
  it("lists a teacher's own collections A to Z", () => {
    const list = [col("b", "Geometry"), col("a", "Algebra"), col("c", "Other", "t2")];
    expect(collectionsOf(list, "t1").map((c) => c.name)).toEqual(["Algebra", "Geometry"]);
  });
  it("checks names, and repeats of a collection name", () => {
    const list = [col("a", "Algebra")];
    expect(validateName(list, "collection", " ", "t1")).toMatch(/Enter a name/);
    expect(validateName(list, "collection", "algebra", "t1")).toMatch(/already have/);
    expect(validateName(list, "collection", "Algebra", "t1", "a")).toBeNull();
    expect(validateName(list, "collection", "Algebra", "t2")).toBeNull();
  });
  it("accepts web addresses only", () => {
    expect(cleanUrl("khanacademy.org")).toEqual({ url: "https://khanacademy.org/" });
    expect(cleanUrl("http://a.org/x?y=1")).toEqual({ url: "http://a.org/x?y=1" });
    expect(cleanUrl("javascript:alert(1)")).toMatchObject({ error: expect.stringMatching(/http/) });
    expect(cleanUrl("nothing")).toMatchObject({ error: expect.any(String) });
  });
  it("deleting a collection deletes what is in it, and nothing else", () => {
    const list = [col("a", "Algebra"), link("l1", "a"), link("l2"), col("b", "Geometry"), link("l3", "b")];
    expect(removeCollection(list, "a").map((r) => r.id)).toEqual(["l2", "b", "l3"]);
    expect(itemsIn(list, "t1", "a").map((r) => r.id)).toEqual(["l1"]);
    expect(itemsIn(list, "t1").map((r) => r.id)).toEqual(["l2"]);
  });
});
