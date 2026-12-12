// Auto Scheduler: the Veracross Scheduler workflow as pure functions (no React) so the rules can be tested.
// Course requests (with alternates) -> a scenario (term, method, class sizes, constraints) -> run -> results -> apply.
import type { ScheduleBlock, SchedulingSet } from "./scheduling";
import { blockRequired, type ReviewSettings } from "./schedule-review";
import { makeYear, termLabel } from "./terms";

/**
 * One course a student asks for, in priority order. A requirement (the default) MUST be scheduled; a request is
 * scheduled only into blocks the requirements leave open; an alternate is used only when a requirement cannot be met.
 */
export type CourseRequest = { courseNo: string; alt?: boolean; optional?: boolean };
export type RequestKind = "required" | "request" | "alternate";
export const requestKind = (r: CourseRequest): RequestKind => (r.alt ? "alternate" : r.optional ? "request" : "required");
export const KIND_LABEL: Record<RequestKind, string> = { required: "Requirement", request: "Request", alternate: "Alternate" };
export const isRequired = (r: CourseRequest) => requestKind(r) === "required";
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
  /** Terms the run covers (blank = every term of the year). */
  termIds?: string[];
  /** Default class size limit and per-course overrides (the maximum). */
  maxSize: number; capacity?: Record<string, number>;
  /** Smallest class size wanted and per-course overrides; classes below it are reported (blank = no minimum). */
  minSize?: number; minCapacity?: Record<string, number>;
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
export type Unmet = { studentId: string; courseNo: string; reason: string; /** A request (not a requirement) that did not fit. */ optional?: boolean };
/** A student with more required courses in a term than the term has blocks. */
export type Overload = { studentId: string; termId: string; required: number; blocks: number };
export type UnderMin = { sectionId: string; size: number; min: number };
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
  /** Students whose requirements cannot all fit in a term, however the classes are placed. */
  overloaded: Overload[];
  /** Classes smaller than the minimum class size. */
  underMin: UnderMin[];
  /** Blocks (per semester) where a student with requests still has no class. */
  open: OpenBlock[];
  stats: { students: number; requests: number; met: number; viaAlternate: number; unmet: number; fullySatisfied: number; openSlots: number; sizeMin: number; sizeMax: number; sizeAvg: number; optionalRequests: number; optionalMet: number; overloaded: number; underMin: number };
};

export type RunInput = {
  scenario: Scenario; sections: SchedSection[]; sets: SchedulingSet[];
  studentIds: string[]; requests: Record<string, CourseRequest[]>; settings?: ReviewSettings;
};

const classBlocks = (set: SchedulingSet, settings?: ReviewSettings): ScheduleBlock[] => set.blocks.filter((b) => blockRequired(b, settings));
export const capacityFor = (s: Scenario, courseNo: string) => Math.max(1, s.capacity?.[courseNo] ?? s.maxSize);
export const minCapacityFor = (s: Scenario, courseNo: string) => Math.max(0, s.minCapacity?.[courseNo] ?? s.minSize ?? 0);
export const yearTermIds = (yearId: string) => makeYear(Number(yearId)).terms.map((t) => t.id);
/** The terms a scenario schedules: the ones chosen, or the whole year. */
export const scenarioTermIds = (s: Pick<Scenario, "yearId" | "termIds">) => { const all = yearTermIds(s.yearId); const pick = (s.termIds ?? []).filter((t) => all.includes(t)); return pick.length ? pick : all; };

/** Sections that meet in the scenario's year and whose course somebody requested. */
export function scopeSections(sections: SchedSection[], scenario: Scenario, requests: Record<string, CourseRequest[]>) {
  const wanted = new Set(Object.values(requests).flatMap((r) => r.map((x) => x.courseNo)));
  const terms = scenarioTermIds(scenario);
  return sections.filter((c) => c.terms.some((t) => terms.includes(t)) && wanted.has(c.courseNo));
}

export function runScheduler({ scenario, sections, sets, studentIds, requests, settings }: RunInput): ScenarioResult {
  const terms = scenarioTermIds(scenario);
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
  const fits = (st: string, c: SchedSection) => { const sl = slots(c); return sl.length > 0 && !c.scheduleLocked && size(c) < capacityFor(scenario, c.courseNo) && sl.every((k) => !used.get(st)?.has(k)); };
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
  // Students with the most requirements are the hardest to fit, so they go first.
  const requiredOf = (st: string) => (requests[st] ?? []).filter(isRequired);
  const order = [...studentIds].sort((a, b) => requiredOf(b).length - requiredOf(a).length || a.localeCompare(b));
  const unmet: Unmet[] = []; let met = 0, viaAlternate = 0, total = 0; const full = new Set<string>();
  // The blocks a student still has no class in (each semester, only blocks that need a class).
  const openFor = (st: string): OpenBlock[] => {
    const out: OpenBlock[] = [];
    for (const t of terms) {
      const set = sets.find((x) => x.terms.includes(t)); if (!set) continue;
      for (const b of classBlocks(set, settings)) if (!used.get(st)?.has(`${t}|${set.id}|${b.id}`)) out.push({ studentId: st, termId: t, blockName: b.name });
    }
    return out;
  };

  // 2a. Requirements first, for every student, so requests can never take a seat a requirement needs.
  for (const st of order) {
    const reqs = requests[st] ?? [];
    const alts = reqs.filter((r) => r.alt).map((r) => r.courseNo);
    let ok = true;
    for (const r of requiredOf(st)) {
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
          const alt = inScope.find((x) => x.courseNo === clash.courseNo && x.id !== clash.id && !x.scheduleLocked && size(x) < capacityFor(scenario, x.courseNo) && slots(x).length > 0 && slots(x).every((k) => !tk.has(k) && (!used.get(st)?.has(k) || free.has(k))));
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
    if (ok && requiredOf(st).length) full.add(st);
  }

  // 2b. Requests (not requirements) fill the blocks still open, students with the most open blocks first, in the order they asked.
  let optionalRequests = 0, optionalMet = 0;
  const order2 = [...order].sort((a, b) => openFor(b).length - openFor(a).length || a.localeCompare(b));
  for (const st of order2) {
    for (const r of (requests[st] ?? []).filter((x) => x.optional && !x.alt)) {
      optionalRequests++;
      if (has.get(st)?.has(r.courseNo)) { optionalMet++; continue; }
      const c = openFor(st).length ? pick(st, r.courseNo) : undefined;
      if (c) { take(st, c); optionalMet++; continue; }
      unmet.push({ studentId: st, courseNo: r.courseNo, optional: true, reason: openFor(st).length ? why(r.courseNo) : "Every block already has a class." });
    }
  }

  // 2c. Even out class sizes: move students from the biggest class of a course to the smallest while each move still fits.
  if (scenario.method === "balanced") {
    for (const courseNo of new Set(inScope.map((c) => c.courseNo))) {
      const group = inScope.filter((c) => c.courseNo === courseNo && slots(c).length > 0 && !c.scheduleLocked);
      if (group.length < 2) continue;
      for (let guard = 0; guard < 1000; guard++) {
        let moved = false;
        const froms = [...group].sort((a, b) => size(b) - size(a) || a.id.localeCompare(b.id));
        const tos = [...group].sort((a, b) => size(a) - size(b) || a.id.localeCompare(b.id));
        search: for (const from of froms) for (const to of tos) {
          if (from.id === to.id || size(from) - size(to) < 2 || size(to) >= capacityFor(scenario, courseNo)) continue;
          const freed = new Set(slots(from));
          for (const st of rosters[from.id] ?? []) {
            if (scenario.keepEnrolled && from.studentIds.includes(st)) continue;
            if (!slots(to).every((k) => freed.has(k) || !used.get(st)?.has(k))) continue;
            rosters[from.id] = rosters[from.id]!.filter((x) => x !== st); for (const k of freed) used.get(st)?.delete(k);
            (rosters[to.id] ??= []).push(st); for (const k of slots(to)) slotSet(st).add(k);
            moved = true; break search;
          }
        }
        if (!moved) break;
      }
    }
  }

  // 3. Problems: blocks with no class, students whose requirements cannot all fit, classes under the minimum.
  const open: OpenBlock[] = [];
  const overloaded: Overload[] = [];
  for (const st of order) {
    if (!(requests[st]?.length)) continue;
    open.push(...openFor(st));
    for (const t of terms) {
      const set = sets.find((x) => x.terms.includes(t)); if (!set) continue;
      const blocksHere = classBlocks(set, settings).length;
      const need = requiredOf(st).filter((r) => inScope.some((c) => c.courseNo === r.courseNo && c.terms.includes(t))).length;
      if (need > blocksHere) overloaded.push({ studentId: st, termId: t, required: need, blocks: blocksHere });
    }
  }
  const underMin: UnderMin[] = inScope.filter((c) => size(c) < minCapacityFor(scenario, c.courseNo)).map((c) => ({ sectionId: c.id, size: size(c), min: minCapacityFor(scenario, c.courseNo) }));
  const sizes = inScope.map(size);
  return {
    ranAt: new Date().toISOString(), blocks, rosters, unplaced, unmet, overloaded, underMin, open,
    stats: { students: studentIds.length, requests: total, met, viaAlternate, unmet: unmet.filter((u) => !u.optional).length, fullySatisfied: full.size, openSlots: open.length, sizeMin: sizes.length ? Math.min(...sizes) : 0, sizeMax: sizes.length ? Math.max(...sizes) : 0, sizeAvg: sizes.length ? Math.round((sizes.reduce((a, b) => a + b, 0) / sizes.length) * 10) / 10 : 0, optionalRequests, optionalMet, overloaded: overloaded.length, underMin: underMin.length },
  };
}

/** One block of a student's term in the results: the class in it, a free period, or an open block that still needs a class. */
export type GridRow = { blockId: string; blockName: string; required: boolean; sectionId?: string; kind: "class" | "free" | "open" };
export type StudentGrid = { terms: { termId: string; rows: GridRow[]; /** Classes of this student that are not in a block of the term's timetable. */ loose: string[] }[]; messages: string[] };

/** One student's schedule as the run built it, block by block, with notes on anything missing. Pure, so it can be tested. */
export function studentGrid({ scenario, result, sections, sets, settings, studentId, requests }: { scenario: Scenario; result: ScenarioResult; sections: SchedSection[]; sets: SchedulingSet[]; settings?: ReviewSettings; studentId: string; requests: CourseRequest[] }): StudentGrid {
  const terms = scenarioTermIds(scenario);
  const mine = sections.filter((c) => (result.rosters[c.id] ?? (c.scheduleLocked ? c.studentIds : [])).includes(studentId));
  const blockOf = (c: SchedSection) => result.blocks[c.id] ?? (c.scheduleSetId && c.scheduleBlockId ? { setId: c.scheduleSetId, blockId: c.scheduleBlockId } : undefined);
  const messages: string[] = [];
  const out: StudentGrid["terms"] = [];
  for (const t of terms) {
    const set = sets.find((x) => x.terms.includes(t));
    const here = mine.filter((c) => c.terms.includes(t));
    const rows: GridRow[] = (set?.blocks ?? []).map((b) => {
      const needs = blockRequired(b, settings);
      const c = here.find((x) => { const bl = blockOf(x); return bl?.setId === set!.id && bl.blockId === b.id; });
      return c ? { blockId: b.id, blockName: b.name, required: needs, sectionId: c.id, kind: "class" as const } : { blockId: b.id, blockName: b.name, required: needs, kind: needs ? "open" as const : "free" as const };
    });
    const placed = new Set(rows.flatMap((r) => (r.sectionId ? [r.sectionId] : [])));
    out.push({ termId: t, rows, loose: here.filter((c) => !placed.has(c.id)).map((c) => c.id) });
    const openRows = rows.filter((r) => r.kind === "open");
    if (openRows.length) {
      const asked = new Set(requests.map((r) => r.courseNo).filter((no) => sections.some((c) => c.courseNo === no && c.terms.includes(t))));
      const label = termLabel(t);
      messages.push(asked.size < rows.filter((r) => r.required).length
        ? `Not enough course requests to fill every block in ${label}: ${asked.size} ${asked.size === 1 ? "course" : "courses"} for ${rows.filter((r) => r.required).length} blocks. Open: ${openRows.map((r) => r.blockName).join(", ")}.`
        : `${openRows.map((r) => r.blockName).join(", ")} still ${openRows.length === 1 ? "has" : "have"} no class in ${label}; the requested classes could not fit.`);
    }
  }
  for (const o of result.overloaded.filter((x) => x.studentId === studentId)) messages.push(`More requirements than blocks in ${termLabel(o.termId)}: ${o.required} required courses but only ${o.blocks} blocks.`);
  for (const u of result.unmet.filter((x) => x.studentId === studentId)) messages.push(`${u.optional ? "Request" : "Requirement"} ${u.courseNo} was not scheduled: ${u.reason}`);
  return { terms: out, messages };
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

/** The same course with its type changed (requirement, request or alternate). */
export const withKind = (r: CourseRequest, kind: RequestKind): CourseRequest => ({ courseNo: r.courseNo, ...(kind === "alternate" ? { alt: true } : kind === "request" ? { optional: true } : {}) });
