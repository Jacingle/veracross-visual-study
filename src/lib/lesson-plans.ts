import type { CustomAssignment, Section, State } from "./school-store";

/** What students and parents see of a lesson plan. */
export const PLAN_STATUS = ["Not Displayed", "Displayed"] as const;
export type PlanStatus = (typeof PLAN_STATUS)[number];

export type LessonPlan = {
  id: string; courseId: string;
  /** The class day it is for, yyyy-MM-dd. */
  date: string;
  title: string;
  /** The plan (HTML from the editor). */
  body: string;
  /** What students and parents read instead of the plan, when it is filled in ("Parent & Student Override"). */
  override: string;
  status: PlanStatus;
  tasks: { text: string; done: boolean }[];
  attachments: string[];
  by: string;
};

/** A class migration: all the content of one class copied to another. */
export type Migration = { id: string; from: string; to: string; at: string; by: string };

export const newPlanId = () => `lp-${crypto.randomUUID().slice(0, 8)}`;
export const blankPlan = (courseId: string, date: string, by: string): LessonPlan => ({ id: newPlanId(), courseId, date, title: "", body: "", override: "", status: "Not Displayed", tasks: [], attachments: [], by });

export const plansOn = (plans: LessonPlan[] | undefined, courseId: string, iso: string) => (plans ?? []).filter((p) => p.courseId === courseId && p.date === iso);
/** What a student or parent reads: the override when there is one, otherwise the plan. */
export const shownText = (p: LessonPlan) => (p.override.trim() ? p.override : p.body);
export const plainText = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

export type Counts = { assignments: number; lessonPlans: number; pages: number };

/**
 * Copies everything a class holds (assignments, lesson plans and website pages) into another class. The copies get new ids; assignments
 * start unpublished and keep their dates, and the destination keeps its own roster, scores and settings.
 */
export function migrateClass(s: State, from: string, to: string, by: string, at: string): { next: State; counts: Counts } {
  const src = s.sections.find((x) => x.id === from);
  const dst = s.sections.find((x) => x.id === to);
  if (!src || !dst || from === to) return { next: s, counts: { assignments: 0, lessonPlans: 0, pages: 0 } };
  const assignments: CustomAssignment[] = s.custom.filter((a) => a.courseId === from && !a.linkId).map((a) => ({ ...a, id: `c-${crypto.randomUUID().slice(0, 8)}`, courseId: to, published: false }));
  const plans: LessonPlan[] = (s.lessonPlans ?? []).filter((p) => p.courseId === from).map((p) => ({ ...p, id: newPlanId(), courseId: to, status: "Not Displayed" as const, by }));
  const website: Section["website"] = JSON.parse(JSON.stringify(src.website));
  const sections = s.sections.map((x) => (x.id === to ? { ...x, website } : x));
  const pages = (website as { pages?: unknown[] }).pages?.length ?? 0;
  return {
    next: { ...s, custom: [...s.custom, ...assignments], lessonPlans: [...(s.lessonPlans ?? []), ...plans], sections, migrations: [...(s.migrations ?? []), { id: `mg-${crypto.randomUUID().slice(0, 8)}`, from, to, at, by }] },
    counts: { assignments: assignments.length, lessonPlans: plans.length, pages },
  };
}
