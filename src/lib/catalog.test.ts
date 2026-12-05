import { describe, expect, it } from "vitest";
import { buildCatalog, CATALOG, catalogCounts, replaceWithCatalog } from "./catalog";
import { DEFAULT_DEPARTMENTS } from "./departments";
import type { State } from "./school-store";

const SITE = { bg: "none", color: "#3a6ea5", photo: "", sections: [], pages: [] } as unknown as Parameters<typeof buildCatalog>[1];
const b = buildCatalog(2026, SITE);
const sec = (id: string) => b.sections.find((s) => s.id === id)!;
const classesOf = (courseId: string) => b.sections.filter((s) => s.courseNo === courseId).map((s) => [s.id, s.terms.map((t) => t.split("-")[1]).join("+")]);

describe("the course catalog", () => {
  it("has every course once, 60 courses and 67 classes", () => {
    expect(b.courses).toHaveLength(60);
    expect(new Set(b.courses.map((c) => c.id)).size).toBe(60);
    expect(b.sections).toHaveLength(67);
    expect(new Set(b.sections.map((s) => s.id)).size).toBe(67);
    expect(catalogCounts(2026, SITE)).toEqual({ courses: 60, classes: 67 });
  });
  it("puts every course in one of the departments", () => {
    const names = new Set(DEFAULT_DEPARTMENTS.map((d) => d.name));
    for (const c of b.courses) expect(names.has(c.dept), `${c.id} ${c.dept}`).toBe(true);
    const per = (d: string) => b.courses.filter((c) => c.dept === d).length;
    expect([per("Academic Research Program"), per("English"), per("Science"), per("Mathematics"), per("History and Social Studies"), per("Modern and Classical Languages"), per("Creative and Performing Arts"), per("Scheduled Study"), per("Physical Education")]).toEqual([3, 4, 5, 13, 4, 18, 9, 4, 0]);
  });
  it("keeps names that contain colons, trims spaces, and gives Advisory courses the Advisory type", () => {
    expect(b.courses.find((c) => c.id === "100")?.name).toBe("English: Core 1");
    expect(b.courses.find((c) => c.id === "193")?.name).toBe("Chinese: Culture & Civilization");
    expect(b.courses.find((c) => c.id === "78")?.name).toBe("Upper School Choir");
    expect(b.courses.filter((c) => c.type === "ADVISORY").map((c) => c.id)).toEqual(["253", "264"]);
    expect(b.courses.find((c) => c.id === "253")).toMatchObject({ dept: "Scheduled Study", credits: 0 });
    expect(b.courses.find((c) => c.id === "209")).toMatchObject({ dept: "Science", type: "ACADEMIC", credits: 1 });
  });
  it("makes full-year classes from 2 terms and half-year classes from 1", () => {
    expect(classesOf("100")).toEqual([["100-1", "S1+S2"], ["100-2", "S1+S2"], ["100-3", "S1+S2"], ["100-4", "S1+S2"]]);
    expect(classesOf("101")).toEqual([["101-1", "S1+S2"]]);
    expect(classesOf("94")).toEqual([["94-1", "S1"]]);
    expect(classesOf("284")).toEqual([["284-1", "S1"]]);
    expect(classesOf("102")).toEqual([]);
  });
  it("Academic Research Program 9: sections 1 and 3 in the first semester, 1, 2 and 3 in the second", () => {
    expect(classesOf("68")).toEqual([["68-1", "S1"], ["68-3", "S1"], ["68-1S2", "S2"], ["68-2", "S2"], ["68-3S2", "S2"]]);
    expect(sec("68-1S2")).toMatchObject({ name: "Academic Research Program 9 - 1", section: "1" });
  });
  it("Art Studio: sections 1 and 2 in the first semester, 1 in the second", () => {
    expect(classesOf("73")).toEqual([["73-1", "S1"], ["73-2", "S1"], ["73-1S2", "S2"]]);
  });
  it("Study Hall is 14 classes (1-7 in the first semester, 9-15 in the second); Structured Study Hall is 6", () => {
    const sh = classesOf("241");
    expect(sh).toHaveLength(14);
    expect(sh.slice(0, 7).map(([id, t]) => `${id}/${t}`)).toEqual(["241-1/S1", "241-2/S1", "241-3/S1", "241-4/S1", "241-5/S1", "241-6/S1", "241-7/S1"]);
    expect(sh.slice(7).map(([id, t]) => `${id}/${t}`)).toEqual(["241-9/S2", "241-10/S2", "241-11/S2", "241-12/S2", "241-13/S2", "241-14/S2", "241-15/S2"]);
    expect(classesOf("240")).toEqual([["240-4", "S1"], ["240-6", "S1"], ["240-7", "S1"], ["240-12", "S2"], ["240-14", "S2"], ["240-15", "S2"]]);
  });
  it("Roundtable and US Advisory are full-year Advisory classes named by their section", () => {
    expect(classesOf("253")).toEqual([["253-9-1", "S1+S2"], ["253-9-2", "S1+S2"], ["253-9-3", "S1+S2"]]);
    expect(sec("253-9-1")).toMatchObject({ name: "Roundtable - 9 - 1", section: "9 - 1", type: "ADVISORY" });
    expect(classesOf("264").map(([id]) => id)).toEqual(["264-Minwalla-Bianchi-Hemler", "264-Fielder", "264-Jordan", "264-Van-Meter", "264-Walker-Johnson", "264-Watson"]);
    expect(sec("264-Watson").name).toBe("US Advisory - Watson");
    expect(sec("264-Minwalla-Bianchi-Hemler").name).toBe("US Advisory - Minwalla/Bianchi-Hemler");
  });
  it("creates draft classes with no teacher, room, block or students, in the given school year", () => {
    for (const s of b.sections) expect(s).toMatchObject({ published: false, teacherIds: [], studentIds: [], room: "", block: "", teacherId: "" });
    expect(buildCatalog(2027, SITE).sections[0]?.terms).toEqual(["2027-S1"]);
    expect(CATALOG).toHaveLength(60);
  });
});

describe("replacing the catalog", () => {
  it("replaces courses and classes and what hangs off them, and keeps everything else", () => {
    const old = { users: [{ id: "u" }], photos: { p: "x" }, rooms: [{ id: "A", name: "A" }], schedulingSets: [{ id: "s" }], courses: [{ id: "OLD" }], sections: [{ id: "OLD-1" }], courseFlags: { "OLD-1": { a: true } }, custom: [{ id: "c" }], scores: { "OLD-1|x": "5" }, aStatus: { k: "v" }, pub: { k: true }, attendance: { k: "P" }, attNotes: { k: "n" }, attDone: ["k"], comments: { k: "c" }, termGrades: { k: "A" }, submissions: { k: [] }, weights: { OLD: [] }, school: { name: "S" } } as unknown as State;
    const next = replaceWithCatalog(old, 2026, SITE);
    expect(next.courses).toHaveLength(60);
    expect(next.sections).toHaveLength(67);
    for (const k of ["courseFlags", "scores", "aStatus", "pub", "attendance", "attNotes", "comments", "termGrades", "submissions", "weights"] as const) expect(next[k]).toEqual({});
    expect(next.custom).toEqual([]);
    expect(next.attDone).toEqual([]);
    expect(next.users).toBe(old.users);
    expect(next.photos).toBe(old.photos);
    expect(next.rooms).toBe(old.rooms);
    expect(next.schedulingSets).toBe(old.schedulingSets);
    expect(next.school).toBe(old.school);
  });
});
