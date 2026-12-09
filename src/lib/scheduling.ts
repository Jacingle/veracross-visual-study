import { termOn } from './terms';

export type ScheduleBlock = { id: string; name: string; days: number[]; start: string; end: string };
export type BlockMeeting = { id: string; day: number; start: string; end: string; blockId: string };
/** Blocks are defined first; `weekdays` is the set's length; `meetings` are the day's time slots with a block assigned. */
export type SchedulingSet = { id: string; name: string; terms: string[]; blocks: ScheduleBlock[]; weekdays?: number[]; meetings?: BlockMeeting[] };
export const blockMeetings = (set: SchedulingSet, blockId: string) => (set.meetings ?? []).filter((m) => m.blockId === blockId && (set.weekdays ?? []).includes(m.day));
export type ScheduledSection = { terms: string[]; days: number[]; time: string; scheduleSetId?: string | undefined; scheduleBlockId?: string | undefined; startDate?: string | undefined; endDate?: string | undefined };

/** A manual timetable can be limited to a start and end date (both days included). */
export function withinDates(section: Pick<ScheduledSection, 'startDate' | 'endDate'>, date: Date): boolean {
  const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return (!section.startDate || iso >= section.startDate) && (!section.endDate || iso <= section.endDate);
}

export const durationMinutes = (start: string, end: string) => {
  const minutes = (s: string) => { const [h, m] = s.split(':').map(Number); return (h ?? 0) * 60 + (m ?? 0); };
  return minutes(end) - minutes(start);
};
export function meetingsOn(section: ScheduledSection, sets: SchedulingSet[], date: Date) {
  if (!termOn(section.terms, date)) return [];
  if (!section.scheduleSetId) return section.days.includes(date.getDay()) && withinDates(section, date) ? [{ start: section.time, end: '', name: '' }] : [];
  const set = sets.find((x) => x.id === section.scheduleSetId);
  if (!set || !termOn(set.terms, date)) return [];
  if (set.meetings) return blockMeetings(set, section.scheduleBlockId ?? '').filter((m) => m.day === date.getDay()).map((m) => ({ ...m, name: set.blocks.find((b) => b.id === m.blockId)?.name ?? '' }));
  return set.blocks.filter((b) => b.id === section.scheduleBlockId && b.days.includes(date.getDay()));
}
export function validateSchedulingSet(set: SchedulingSet): string | null {
  if (!set.name.trim()) return 'Enter a scheduling set name.';
  if (!set.terms.length) return 'Select at least one term.';
  if (!set.blocks.length || set.blocks.some((b) => !b.name.trim())) return 'Add at least one named block.';
  if (!set.weekdays?.length) return 'Choose the days this scheduling set runs.';
  const ms = (set.meetings ?? []).filter((m) => set.weekdays?.includes(m.day));
  if (!ms.length) return 'Add meeting times to at least one day.';
  if (ms.some((m) => !/^\d{2}:\d{2}$/.test(m.start) || !/^\d{2}:\d{2}$/.test(m.end) || durationMinutes(m.start, m.end) <= 0)) return 'Each meeting time needs an end after its start.';
  if (ms.some((m) => !set.blocks.some((b) => b.id === m.blockId))) return 'Assign a block to every meeting time.';
  return null;
}

/** True while a class that starts at `start` (HH:MM) and ends at `end` is happening on `day`; an unknown end counts as an hour. */
export function isNow(day: Date, start: string, end: string, now: Date): boolean {
  if (!start || day.toDateString() !== now.toDateString()) return false;
  const mins = (t: string) => { const [h = "0", m = "0"] = t.split(":"); return Number(h) * 60 + Number(m); };
  const at = now.getHours() * 60 + now.getMinutes();
  const from = mins(start);
  return at >= from && at < (end ? mins(end) : from + 60);
}

/** Minutes after midnight for "13:05" or "1:05 pm"; null when it is not a time. */
export function clockMinutes(t: string): number | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*([ap]m?)?\s*$/i.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const ap = m[3]?.toLowerCase();
  if (ap) { if (ap.startsWith('p') && h < 12) h += 12; if (ap.startsWith('a') && h === 12) h = 0; }
  return h * 60 + Number(m[2]);
}
/** "07:30 AM" */
export const fmtClock = (mins: number) => `${String(Math.floor(mins / 60) % 12 || 12).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')} ${mins < 720 ? 'AM' : 'PM'}`;
