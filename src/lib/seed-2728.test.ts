import { describe, expect, it } from "vitest";
import { add2728 } from "./seed-2728";
import type { State } from "./school-store";

describe("add2728", () => {
  const base = { courses: [], sections: [] } as unknown as State;
  const out = add2728(base, { bg: "none", color: "#000", photo: "", sections: [], pages: [] });
  it("adds the 53 classes and 23 courses once", () => {
    expect(out.sections).toHaveLength(53);
    expect(out.courses).toHaveLength(23);
    expect(out.sections.filter((c) => c.courseNo === "241")).toHaveLength(14);
    expect(out.sections.map((c) => c.id)).toContain("253-10-1-2728");
    expect(add2728(out, { bg: "none", color: "#000", photo: "", sections: [], pages: [] }).sections).toHaveLength(53);
  });
});
