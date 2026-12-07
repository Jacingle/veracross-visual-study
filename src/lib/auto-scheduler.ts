// Auto Scheduler: the Veracross Scheduler workflow as pure functions (no React) so the rules can be tested.
// Course requests (with alternates) -> a scenario (term, method, class sizes, constraints) -> run -> results -> apply.
import type { ScheduleBlock, SchedulingSet } from "./scheduling";
import { blockRequired, type ReviewSettings } from "./schedule-review";
import { makeYear } from "./terms";

/** One course a student asks for. Requests are in priority order; alternates are used only when a request cannot be met. */
export type CourseRequest = { courseNo: string; alt?: boolean };
export type Method = "balanced" | "fill";
export const METHOD_LABEL: Record<Method, string> = { balanced: "Balance class sizes", fill: "Fill classes in order" };

export type Constraints = {
  /** A course may only be placed in these blocks (blank = any block). */
  courseBlocks?: Record<string, string[]>;
  /** A teacher is not available in these blocks. */
  teacherBlocked?: Record<string, string[]>;
};
/** A scenario schedules the whole school year: every class goes in one block, and each student gets one class per block per semester. */
export type Scenario = {
  id: string; name: string; yearId: string; method: Method;
  /** Default class size limit and per-course overrides. */
  maxSize: number; capacity?: Record<string, number>;
  /** Put classes that have no block yet into a block (classes that already have one keep it). */
  placeClasses: boolean;
  /** Keep students already enrolled in a class; otherwise unlocked classes of the requested courses start empty. */
  keepEnrolled: boolean;
  constraints?: Constraints;
  result?: ScenarioResult;
};
export type SchedSection = {
  id: string; code: string; name: string; courseNo: string; terms: string[]; teacherIds: string[]; room: string;
  studentIds: string[]; scheduleSetId?: string | undefined; scheduleBlockId?: string | undefined; scheduleLocked?: boolean | undefined;
};
export type Unmet = { studentId: string; courseNo: string; reason: string };
export type OpenBlock = { studentId: string; termId: string; blockName: string };
export type ScenarioResult = {
  ranAt: string;
  /** Block chosen for each class the run placed. */
  blocks: Record<string, { setId: string; blockId: string }>;
  /** The complete roster of every class in the run. */
  rosters: Record<string, string[]>;
  /** Classes that could not be given a block, and why. */
  unplaced: { sectionId: string; reason: string }[];
  unmet: Unmet[];
  /** Blocks (per semester) where a student with requests still has no class. */
  open: OpenBlock[];
  stats: { students: number; requests: number; met: number; viaAlternate: number; unmet: number; fullySatisfied: number; openSlots: number; sizeMin: number; sizeMax: number; sizeAvg: number };
};

export type RunInput = {
  scenario: Scenario; sections: SchedSection[]; sets: SchedulingSet[];
  studentIds: string[]; requests: Record<string, CourseRequest[]>; settings?: ReviewSettings;
};

const classBlocks = (set: SchedulingSet, settings?: ReviewSettings): ScheduleBlock[] => set.blocks.filter((b) => blockRequired(b, settings));
export const capacityFor = (s: Scenario, courseNo: string) => Math.max(1, s.capacity?.[courseNo] ?? s.maxSize);
export const yearTermIds = (yearId: string) => makeYear(Number(yearId)).terms.map((t) => t.id);

/** Sections that meet in the scenario's year and whose course somebody requested. */
export function scopeSections(sections: SchedSection[], scenario: Scenario, requests: Record<string, CourseRequest[]>) {
  const wanted = new Set(Object.values(requests).flatMap((r) => r.map((x) => x.courseNo)));
  const terms = yearTermIds(scenario.yearId);
  return sections.filter((c) => c.terms.some((t) => terms.includes(t)) && wanted.has(c.courseNo));
}

export function runScheduler({ scenario, sections, sets, studentIds, requests, settings }: RunInput): ScenarioResult {
  const terms = yearTermIds(scenario.yearId);
  const termsOf = (c: SchedSection) => c.terms.filter((t) => terms.includes(t));
  const inScope = scopeSections(sections, scenario, requests);
  const scoped = new Set(inScope.map((c) => c.id));
  const inYear = sections.filter((c) => termsOf(c).length);
  const others = inYear.filter((c) => !scoped.has(c.id));
  const cons = scenario.constraints ?? {};
  const setOf = (c: SchedSection) => (c.scheduleSetId ? sets.find((x) => x.id === c.scheduleSetId) : undefined) ?? sets.find((x) => termsOf(c).some((t) => x.terms.includes(t)));
  const unplaced: ScenarioResult["unplaced"] = [];
  const blocks: ScenarioResult["blocks"] = {};
  const blockOf = new Map<string, { setId: string; blockId: string }>();
  for (const c of inYear) { const st = setOf(c); if (c.scheduleBlockId && st && st.blocks.some((b) => b.id === c.scheduleBlockId)) blockOf.set(c.id, { setId: st.id, blockId: c.scheduleBlockId }); }
  const keyOf = (id: string) => { const b = blockOf.get(id); return b ? `${b.setId}|${b.blockId}` : ""; };
  const slots = (c: SchedSection) => keyOf(c.id) ? termsOf(c).map((t) => `${t}|${keyOf(c.id)}`) : [];
  const overlap = (a: SchedSection, b: SchedSection) => termsOf(a).some((t) => termsOf(b).includes(t));

  // 1. Give classes without a block a block: hard limits first (teacher, room, allowed blocks), then spread the same course over different blocks.
  if (scenario.placeClasses) {
    const demand = (courseNo: string) => Object.values(requests).filter((r) => r.some((x) => x.courseNo === courseNo && !x.alt)).length;
    const todo = inScope.filter((c) => !blockOf.has(c.id)).sort((a, b) => demand(b.courseNo) - demand(a.courseNo) || a.id.localeCompare(b.id));
    for (const c of todo) {
      const set = setOf(c);
      if (!set) { unplaced.push({ sectionId: c.id, reason: "No scheduling set covers this class's semester." }); continue; }
      const options = classBlocks(set, settings);
      const allowed = cons.courseBlocks?.[c.courseNo]?.length ? options.filter((b) => cons.courseBlocks![c.courseNo]!.includes(b.id)) : options;
      const free = allowed.filter((b) => {
        for (const o of inYear) {
          if (o.id === c.id || keyOf(o.id) !== `${set.id}|${b.id}` || !overlap(o, c)) continue;
          if (o.teacherIds.some((t) => c.teacherIds.includes(t))) return false;
          if (c.room && o.room === c.room) return false;
        }
        return !c.teacherIds.some((t) => cons.teacherBlocked?.[t]?.includes(b.id));
      });
      if (!free.length) { unplaced.push({ sectionId: c.id, reason: allowed.length ? "Its teacher or room is already in every allowed block." : "No block is allowed for this class." }); continue; }
      const load = (b: ScheduleBlock) => inYear.filter((o) => keyOf(o.id) === `${set.id}|${b.id}` && overlap(o, c)).length;
      const same = (b: ScheduleBlock) => inYear.filter((o) => o.id !== c.id && o.courseNo === c.courseNo && keyOf(o.id) === `${set.id}|${b.id}`).length;
      const best = [...free].sort((a, b) => same(a) * 10 + load(a) - (same(b) * 10 + load(b)) || a.name.localeCompare(b.name))[0]!;
      blockOf.set(c.id, { setId: set.id, blockId: best.id }); blocks[c.id] = { setId: set.id, blockId: best.id };
    }
  } else for (const c of inScope) if (!blockOf.has(c.id)) unplaced.push({ sectionId: c.id, reason: "It has no block (placing classes is off)." });

  // 2. Enroll students: one class per block per semester, no repeated course, class size limits.
  const rosters: Record<string, string[]> = {};
  const used = new Map<string, Set<string>>(); // student -> "term|set|block" slots taken
  const has = new Map<string, Set<string>>();  // student -> courses taken
  const slotSet = (st: string) => used.get(st) ?? used.set(st, new Set()).get(st)!;
  const take = (st: string, c: SchedSection) => { (rosters[c.id] ??= []).push(st); for (const k of slots(c)) slotSet(st).add(k); (has.get(st) ?? has.set(st, new Set()).get(st)!).add(c.courseNo); };
  for (const c of inScope) {
    rosters[c.id] = [];
    if (c.scheduleLocked || scenario.keepEnrolled) for (const st of c.studentIds) take(st, c);
  }
  for (const c of others) for (const st of c.studentIds) for (const k of slots(c)) slotSet(st).add(k);
  const size = (c: SchedSection) => rosters[c.id]?.length ?? 0;
  const fits = (st: string, c: SchedSection) => { const sl = slots(c); return sl.length > 0 && size(c) < capacityFor(scenario, c.courseNo) && sl.every((k) => !used.get(st)?.has(k)); };
  const pick = (st: string, courseNo: string): SchedSection | undefined => {
    const options = inScope.filter((c) => c.courseNo === courseNo && fits(st, c)).sort((a, b) => a.id.localeCompare(b.id));
    return scenario.method === "fill" ? options[0] : options.sort((a, b) => size(a) - size(b) || a.id.localeCompare(b.id))[0];
  };
  const why = (courseNo: string) => {
    const all = inScope.filter((c) => c.courseNo === courseNo);
    if (!all.length) return "No class of this course is scheduled this year.";
    if (!all.some((c) => blockOf.has(c.id))) return "No class of this course has a block.";
    if (!all.some((c) => blockOf.has(c.id) && size(c) < capacityFor(scenario, courseNo))) return "Every class of this course is full.";
    return "Every open class meets in a block the student already has a class in.";
  };
  // Students with the most requests are the hardest to fit, so they go first.
  const order = [...studentIds].sort((a, b) => (requests[b]?.filter((r) => !r.alt).length ?? 0) - (requests[a]?.filter((r) => !r.alt).length ?? 0) || a.localeCompare(b));
  const unmet: Unmet[] = []; let met = 0, viaAlternate = 0, total = 0; const full = new Set<string>();
  for (const st of order) {
    const reqs = requests[st] ?? [];
    const alts = reqs.filter((r) => r.alt).map((r) => r.courseNo);
    let ok = true;
    for (const r of reqs.filter((x) => !x.alt)) {
      total++;
      if (has.get(st)?.has(r.courseNo)) { met++; continue; }
      let c = pick(st, r.courseNo);
      // Repair: move one of the student's own classes to another section of the same course to free the blocks this one needs.
      if (!c) {
        for (const target of inScope.filter((x) => x.courseNo === r.courseNo && slots(x).length && size(x) < capacityFor(scenario, r.courseNo) && !x.scheduleLocked)) {
          const tk = new Set(slots(target));
          const clash = inScope.find((x) => !x.scheduleLocked && (rosters[x.id] ?? []).includes(st) && slots(x).some((k) => tk.has(k)) && !(scenario.keepEnrolled && x.studentIds.includes(st)));
          if (!clash) continue;
          const free = new Set(slots(clash));
          const alt = inScope.find((x) => x.courseNo === clash.courseNo && x.id !== clash.id && size(x) < capacityFor(scenario, x.courseNo) && slots(x).length > 0 && slots(x).every((k) => !tk.has(k) && (!used.get(st)?.has(k) || free.has(k))));
          if (!alt) continue;
          rosters[clash.id] = rosters[clash.id]!.filter((x) => x !== st); for (const k of free) used.get(st)!.delete(k);
          for (const k of slots(alt)) used.get(st)!.add(k); (rosters[alt.id] ??= []).push(st);
          c = target; break;
        }
      }
      if (c) { take(st, c); met++; continue; }
      const sub = alts.find((a) => !has.get(st)?.has(a) && pick(st, a));
      if (sub) { take(st, pick(st, sub)!); met++; viaAlternate++; alts.splice(alts.indexOf(sub), 1); continue; }
      ok = false; unmet.push({ studentId: st, courseNo: r.courseNo, reason: why(r.courseNo) });
    }
    if (ok && reqs.some((r) => !r.alt)) full.add(st);
  }
  // 3. Blocks that still have no class for a student, each semester.
  const open: OpenBlock[] = [];
  for (const st of order) {
    if (!(requests[st]?.length)) continue;
    for (const t of terms) {
      const set = sets.find((x) => x.terms.includes(t)); if (!set) continue;
      for (const b of classBlocks(set, settings)) if (!used.get(st)?.has(`${t}|${set.id}|${b.id}`)) open.push({ studentId: st, termId: t, blockName: b.name });
    }
  }
  const sizes = inScope.map(size);
  return {
    ranAt: new Date().toISOString(), blocks, rosters, unplaced, unmet, open,
    stats: { students: studentIds.length, requests: total, met, viaAlternate, unmet: unmet.length, fullySatisfied: full.size, openSlots: open.length, sizeMin: sizes.length ? Math.min(...sizes) : 0, sizeMax: sizes.length ? Math.max(...sizes) : 0, sizeAvg: sizes.length ? Math.round((sizes.reduce((a, b) => a + b, 0) / sizes.length) * 10) / 10 : 0 },
  };
}

/** The classes as they would be after the result is applied (locked classes keep their block and roster). */
export function applyResult<T extends SchedSection>(sections: T[], result: ScenarioResult): T[] {
  return sections.map((c) => {
    if (c.scheduleLocked) return c;
    const b = result.blocks[c.id];
    const roster = result.rosters[c.id];
    return { ...c, ...(b ? { scheduleSetId: b.setId, scheduleBlockId: b.blockId } : {}), ...(roster ? { studentIds: roster } : {}) };
  });
}

/** True when the student took (or is taking, in an earlier year) a class of this course before the given school year. */
export const tookBefore = (sections: SchedSection[], studentId: string, courseNo: string, yearId: string) =>
  sections.some((c) => c.courseNo === courseNo && c.studentIds.includes(studentId) && c.terms.length > 0 && c.terms.every((t) => Number(t.split("-")[0]) < Number(yearId)));

/** Requests for every student built from the classes they already take in a term. */
export function requestsFromClasses(sections: SchedSection[], termId: string, studentIds: string[]): Record<string, CourseRequest[]> {
  const out: Record<string, CourseRequest[]> = {};
  for (const st of studentIds) {
    const list = [...new Set(sections.filter((c) => c.terms.includes(termId) && c.studentIds.includes(st)).map((c) => c.courseNo))];
    if (list.length) out[st] = list.map((courseNo) => ({ courseNo }));
  }
  return out;
}

export function validateScenario(s: Scenario): string | null {
  if (!s.name.trim()) return "Name the scenario.";
  if (!Number.isFinite(s.maxSize) || s.maxSize < 1) return "Class size must be at least 1.";
  return null;
}
