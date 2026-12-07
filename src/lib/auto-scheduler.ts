// Auto Scheduler: the Veracross Scheduler workflow as pure functions (no React) so the rules can be tested.
// Course requests (with alternates) -> a scenario (term, method, class sizes, constraints) -> run -> results -> apply.
import type { ScheduleBlock, SchedulingSet } from "./scheduling";
import { blockRequired, type ReviewSettings } from "./schedule-review";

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
export type Scenario = {
  id: string; name: string; yearId: string; termId: string; method: Method;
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
export type ScenarioResult = {
  ranAt: string;
  /** Block chosen for each class the run placed. */
  blocks: Record<string, { setId: string; blockId: string }>;
  /** The complete roster of every class in the run. */
  rosters: Record<string, string[]>;
  /** Classes that could not be given a block, and why. */
  unplaced: { sectionId: string; reason: string }[];
  unmet: Unmet[];
  stats: { students: number; requests: number; met: number; viaAlternate: number; unmet: number; fullySatisfied: number; sizeMin: number; sizeMax: number; sizeAvg: number };
};

export type RunInput = {
  scenario: Scenario; sections: SchedSection[]; set: SchedulingSet | undefined;
  studentIds: string[]; requests: Record<string, CourseRequest[]>; settings?: ReviewSettings;
};

const classBlocks = (set: SchedulingSet, settings?: ReviewSettings): ScheduleBlock[] => set.blocks.filter((b) => blockRequired(b, settings));
export const capacityFor = (s: Scenario, courseNo: string) => Math.max(1, s.capacity?.[courseNo] ?? s.maxSize);

/** Sections of the scenario's term whose course somebody requested. */
export function scopeSections(sections: SchedSection[], scenario: Scenario, requests: Record<string, CourseRequest[]>) {
  const wanted = new Set(Object.values(requests).flatMap((r) => r.map((x) => x.courseNo)));
  return sections.filter((c) => c.terms.includes(scenario.termId) && wanted.has(c.courseNo));
}

export function runScheduler({ scenario, sections, set, studentIds, requests, settings }: RunInput): ScenarioResult {
  const inScope = scopeSections(sections, scenario, requests);
  const scoped = new Set(inScope.map((c) => c.id));
  const others = sections.filter((c) => c.terms.includes(scenario.termId) && !scoped.has(c.id));
  const cons = scenario.constraints ?? {};
  const unplaced: ScenarioResult["unplaced"] = [];
  const blocks: ScenarioResult["blocks"] = {};
  const blockOf = new Map<string, string>(); // section id -> block id in this term's timetable
  for (const c of sections) if (c.scheduleSetId === set?.id && c.scheduleBlockId && c.terms.includes(scenario.termId)) blockOf.set(c.id, c.scheduleBlockId);

  // 1. Give classes without a block a block: hard limits first (teacher, room, allowed blocks), then spread the same course over different blocks.
  if (set && scenario.placeClasses) {
    const options = classBlocks(set, settings);
    const demand = (courseNo: string) => Object.values(requests).filter((r) => r.some((x) => x.courseNo === courseNo && !x.alt)).length;
    const todo = inScope.filter((c) => !blockOf.has(c.id)).sort((a, b) => demand(b.courseNo) - demand(a.courseNo) || a.id.localeCompare(b.id));
    for (const c of todo) {
      const allowed = cons.courseBlocks?.[c.courseNo]?.length ? options.filter((b) => cons.courseBlocks![c.courseNo]!.includes(b.id)) : options;
      const free = allowed.filter((b) => {
        for (const o of sections) {
          if (o.id === c.id || blockOf.get(o.id) !== b.id || !o.terms.includes(scenario.termId)) continue;
          if (o.teacherIds.some((t) => c.teacherIds.includes(t))) return false;
          if (c.room && o.room === c.room) return false;
        }
        return !c.teacherIds.some((t) => cons.teacherBlocked?.[t]?.includes(b.id));
      });
      if (!free.length) { unplaced.push({ sectionId: c.id, reason: allowed.length ? "Its teacher or room is already in every allowed block." : "No block is allowed for this class." }); continue; }
      const load = (b: ScheduleBlock) => sections.filter((o) => blockOf.get(o.id) === b.id).length;
      const same = (b: ScheduleBlock) => sections.filter((o) => o.id !== c.id && o.courseNo === c.courseNo && blockOf.get(o.id) === b.id).length;
      const best = [...free].sort((a, b) => same(a) * 10 + load(a) - (same(b) * 10 + load(b)) || a.name.localeCompare(b.name))[0]!;
      blockOf.set(c.id, best.id); blocks[c.id] = { setId: set.id, blockId: best.id };
    }
  } else for (const c of inScope) if (!blockOf.has(c.id)) unplaced.push({ sectionId: c.id, reason: set ? "It has no block (placing classes is off)." : "No scheduling set covers this term." });

  // 2. Enroll students from their requests.
  const rosters: Record<string, string[]> = {};
  const used = new Map<string, Set<string>>(); // student -> blocks taken
  const has = new Map<string, Set<string>>();  // student -> courses taken
  const take = (st: string, c: SchedSection) => { (rosters[c.id] ??= []).push(st); (used.get(st) ?? used.set(st, new Set()).get(st)!).add(blockOf.get(c.id) ?? ""); (has.get(st) ?? has.set(st, new Set()).get(st)!).add(c.courseNo); };
  for (const c of inScope) {
    rosters[c.id] = [];
    if (c.scheduleLocked || scenario.keepEnrolled) for (const st of c.studentIds) take(st, c);
  }
  // Students in classes outside this run still occupy their blocks.
  for (const c of others) { const b = blockOf.get(c.id); if (b) for (const st of c.studentIds) (used.get(st) ?? used.set(st, new Set()).get(st)!).add(b); }
  const size = (c: SchedSection) => rosters[c.id]?.length ?? 0;
  const fits = (st: string, c: SchedSection) => {
    const b = blockOf.get(c.id); if (!b) return false;
    return size(c) < capacityFor(scenario, c.courseNo) && !used.get(st)?.has(b);
  };
  const pick = (st: string, courseNo: string): SchedSection | undefined => {
    const options = inScope.filter((c) => c.courseNo === courseNo && fits(st, c)).sort((a, b) => a.id.localeCompare(b.id));
    return scenario.method === "fill" ? options[0] : options.sort((a, b) => size(a) - size(b) || a.id.localeCompare(b.id))[0];
  };
  const why = (st: string, courseNo: string) => {
    const all = inScope.filter((c) => c.courseNo === courseNo);
    if (!all.length) return "No class of this course is scheduled this term.";
    const placed = all.filter((c) => blockOf.has(c.id));
    if (!placed.length) return "No class of this course has a block.";
    if (!placed.some((c) => size(c) < capacityFor(scenario, courseNo))) return "Every class of this course is full.";
    return "Every open class meets at the same time as another of the student's classes.";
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
      // Repair: move one of the student's own classes to another section of the same course to free the block this one needs.
      if (!c) {
        for (const target of inScope.filter((x) => x.courseNo === r.courseNo && blockOf.has(x.id) && size(x) < capacityFor(scenario, r.courseNo) && !x.scheduleLocked)) {
          const clash = inScope.find((x) => !x.scheduleLocked && (rosters[x.id] ?? []).includes(st) && blockOf.get(x.id) === blockOf.get(target.id) && !(scenario.keepEnrolled && x.studentIds.includes(st)));
          if (!clash) continue;
          const alt = inScope.find((x) => x.courseNo === clash.courseNo && x.id !== clash.id && blockOf.has(x.id) && size(x) < capacityFor(scenario, x.courseNo) && !used.get(st)?.has(blockOf.get(x.id)!) && blockOf.get(x.id) !== blockOf.get(target.id));
          if (!alt) continue;
          rosters[clash.id] = rosters[clash.id]!.filter((s) => s !== st); used.get(st)!.delete(blockOf.get(clash.id)!);
          used.get(st)!.add(blockOf.get(alt.id)!); (rosters[alt.id] ??= []).push(st);
          c = target; break;
        }
      }
      if (c) { take(st, c); met++; continue; }
      const sub = alts.find((a) => !has.get(st)?.has(a) && pick(st, a));
      if (sub) { take(st, pick(st, sub)!); met++; viaAlternate++; alts.splice(alts.indexOf(sub), 1); continue; }
      ok = false; unmet.push({ studentId: st, courseNo: r.courseNo, reason: why(st, r.courseNo) });
    }
    if (ok && reqs.some((r) => !r.alt)) full.add(st);
  }
  const sizes = inScope.map(size);
  return {
    ranAt: new Date().toISOString(), blocks, rosters, unplaced, unmet,
    stats: { students: studentIds.length, requests: total, met, viaAlternate, unmet: unmet.length, fullySatisfied: full.size, sizeMin: sizes.length ? Math.min(...sizes) : 0, sizeMax: sizes.length ? Math.max(...sizes) : 0, sizeAvg: sizes.length ? Math.round((sizes.reduce((a, b) => a + b, 0) / sizes.length) * 10) / 10 : 0 },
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
  if (!s.termId) return "Choose a term.";
  if (!Number.isFinite(s.maxSize) || s.maxSize < 1) return "Class size must be at least 1.";
  return null;
}
