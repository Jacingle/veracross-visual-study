import { Link } from "@tanstack/react-router";
import { fmtGrade } from "@/lib/fmt-grade";
import { VcSelect } from '@/components/teacher/VcSelect';
import { format } from "date-fns";
import { Eye, EyeOff, Pencil, Plus, Scale } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PersonPhoto } from "@/components/common/PersonPhoto";
import { useCategoryStyle } from "@/lib/category-colors";
import { dropboxOf, onScoreEntered } from "@/lib/dropbox";
import { isScoreInput, scoreKey, scoreOf } from "@/lib/gradebook";
import { weightedAverage } from "@/lib/grading";
import { isoDay, useSchool } from "@/lib/school-store";
import { today, type Assignment, type Student } from "@/lib/sis-data";
import { termById, termOn } from "@/lib/terms";

const sel = "h-[21.4px] w-[85px] rounded-[3.6px] border border-[#ececec] bg-background pl-[7px] pr-[6px] text-[8.7px] text-[#8a8a8a] outline-none shadow-[0_1px_2px_rgba(0,0,0,.05)]";

/** Small black document with a folded corner and text lines. */
function PaperIcon() {
  return (
    <svg aria-hidden width="13" height="16" viewBox="0 0 13 16" className="block">
      <path d="M1.5 0.5h6.2L12.5 5.3V14a1.5 1.5 0 0 1-1.5 1.5H1.5A1.5 1.5 0 0 1 0 14V2A1.5 1.5 0 0 1 1.5 0.5Z" fill="currentColor" />
      <path d="M7.5 0.5V4.2a1 1 0 0 0 1 1h4" fill="none" stroke="#fff" strokeWidth="0.9" />
      <path d="M2.6 8.3h7.3M2.6 10.4h7.3M2.6 12.5h4.6" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

/** Faculty gradebook: one card per assignment, one row per student. Unpublished columns are yellow. */
export function Gradebook({ courseId, terms, list: all, roster }: { courseId: string; terms: string[]; list: Assignment[]; roster: Student[] }) {
  const { scores, weights, update, custom, comments } = useSchool();
  const w = weights[courseId] ?? [];
  const chip = useCategoryStyle(courseId);
  const [type, setType] = useState("all");
  const [desc, setDesc] = useState(false);
  const [termId, setTermId] = useState(termOn(terms, today())?.id ?? terms[0] ?? "");
  const term = termById(termId);
  const inTerm = useMemo(() => all.filter((a) => !term || (a.due >= term.start && +a.due <= +term.end + 86399999)), [all, term]);
  const types = [...new Set(inTerm.map((a) => a.category))];
  const list = inTerm.filter((a) => w.find((x) => x.cat === a.category)?.show !== false && (type === "all" || a.category === type)).sort((a, b) => (desc ? +b.due - +a.due : +a.due - +b.due));
  const isHidden = (a: Assignment) => custom.find((x) => x.id === a.id)?.published === false;
  const set = (aid: string, sid: string, v: string) => update((s) => ({ ...s, scores: { ...s.scores, [scoreKey(aid, sid)]: v }, aStatus: onScoreEntered(s.aStatus, scoreKey(aid, sid), v) }));
  const avgFor = (sid: string) => weightedAverage(inTerm.filter((a) => custom.find((x) => x.id === a.id)?.inCalc !== false).map((a) => ({ category: a.category, points: a.points, score: scoreOf(scores, a, sid) })), w);
  const togglePublished = (a: Assignment) => {
    const hidden = isHidden(a);
    update((s) => {
      const have = s.custom.find((x) => x.id === a.id);
      const base = have ?? { id: a.id, courseId, title: a.title, category: a.category, assigned: isoDay(a.assigned), due: isoDay(a.due), points: a.points, details: "", notes: a.notes ?? "", published: true, inCalc: true, extraCredit: false, allSections: false, method: "Points" };
      return { ...s, custom: [...s.custom.filter((x) => x.id !== a.id), { ...base, published: hidden }] };
    });
    toast.success(hidden ? `${a.title} is now visible to students` : `${a.title} is now hidden from students`);
  };
  const nums = (a: Assignment) => roster.map((s) => scoreOf(scores, a, s.id)).filter((x): x is number => x !== undefined);
  const avgList = roster.map((s) => avgFor(s.id)).filter((x): x is number => x !== null);
  const median = (v: number[]) => { if (!v.length) return null; const t = [...v].sort((x, y) => x - y); const m = Math.floor(t.length / 2); return t.length % 2 ? t[m] ?? null : ((t[m - 1] ?? 0) + (t[m] ?? 0)) / 2; };
  const sd = (v: number[]) => { if (v.length < 2) return null; const m = v.reduce((x, y) => x + y, 0) / v.length; return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length); };
  const stats: [string, (v: number[]) => number | null][] = [["Class Average", (v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : null)], ["Class Median", median], ["Standard Dev", sd]];
  const today0 = +today();
  // The thin blue line marks today: it sits before the first assignment that is due after it.
  const nowAt = list.findIndex((a) => +a.due > today0);
  const wrap = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLTableCellElement>(null);
  const [line, setLine] = useState<{ x: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const th = mark.current; const box = wrap.current;
    setLine(th && box && nowAt > 0 ? { x: th.offsetLeft - 3, h: box.scrollHeight - 22 } : null);
  }, [nowAt, list.length, roster.length, scores]);
  const cell = "h-[25.5px] w-full rounded-[3.6px] bg-[#f5f5f5] text-center text-[8.9px] text-[#545454] shadow-[0_0_0_1px_rgba(0,0,0,.025)]";
  const warm = "bg-[#fcf4e0]";
  const link = (a: Assignment) => ({ to: "/teacher/class/$classId" as const, params: { classId: courseId }, search: { tab: "assignments" as const, aid: a.id } });
  return (
    <div>
      <div className="flex h-[32px] items-center gap-[10.7px] border-b border-[#f0f0f0] pl-[13.7px] pr-[17.8px]">
        <Link to="/teacher/class/$classId" params={{ classId: courseId }} search={{ tab: "assignments", aid: "new" }} className="flex h-[20.4px] w-[95.7px] items-center gap-[8px] rounded-[3.6px] bg-[#60ac70] pl-[8px] text-[8.9px] font-medium text-primary-foreground hover:brightness-95"><span className="grid size-[9px] place-items-center rounded-full border-[1px] border-primary-foreground"><Plus className="size-[6px]" strokeWidth={3.5} /></span>Add Assignment</Link>
        <Link to="/teacher/class/$classId" params={{ classId: courseId }} search={{ tab: "weights" }} className="flex h-[20.4px] w-[71.3px] items-center gap-[8px] rounded-[3.6px] bg-[#5cacf8] pl-[8px] text-[8.9px] font-medium text-primary-foreground hover:brightness-95"><Scale className="size-[10px]" strokeWidth={2} />Weighting</Link>
        <div className="ml-auto flex items-center gap-[9.7px]">
          <button type="button" onClick={() => setDesc((v) => !v)} className="mr-[3px] flex items-center gap-[4px] text-[8.7px] text-[#969696]" aria-label="Date order" title="Switch date order">Date Order <SortIcon up={!desc} /></button>
          <div className="relative"><VcSelect aria-label="Term" className={sel} value={termId} onChange={(e) => setTermId(e.target.value)}>{terms.map((t) => <option key={t} value={t}>{termById(t)?.label ?? t}</option>)}</VcSelect></div>
          <div className="relative"><VcSelect aria-label="Assignment type filter" value={type} onChange={(e) => setType(e.target.value)} className={`${sel} !w-[118px]`}><option value="all">All Assignment Types</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</VcSelect></div>
        </div>
      </div>
      <div ref={wrap} className="relative overflow-x-auto pb-[14px] pl-[13.7px] pr-[8px] pt-[13.3px]">
        {line && <span aria-hidden className="pointer-events-none absolute top-[13.3px] z-10 w-[1.5px] bg-[#d5e7fa]" style={{ left: line.x, height: line.h }} />}
        <table className="border-separate border-spacing-x-[3.6px] border-spacing-y-[4px]">
          <thead><tr>
            <th className="sticky left-0 z-10 min-w-[80px] bg-background" />
            <th className="h-[75.3px] min-w-[64px] max-w-[64px] rounded-[3.6px] bg-[#edf4fb] px-1 pb-[8px] text-center align-bottom text-[9.2px] font-bold leading-[11.5px] text-[#182029] shadow-[0_0_0_1px_#e0ebf7]">Calculated Grade</th>
            {list.map((a, i) => { const hidden = isHidden(a); return (
              <th key={a.id} ref={i === nowAt ? mark : undefined} className={`group relative h-[75.3px] min-w-[95.7px] max-w-[95.7px] rounded-[3.6px] p-0 text-left align-top font-normal transition-none ${hidden ? warm : "bg-[#f5f5f5]"} shadow-[0_0_0_1px_rgba(0,0,0,.02)] hover:!bg-[#a8adb6]`}>
                <Link {...link(a)} className="block h-full px-[5.6px] pb-2 pt-[6px]" aria-label={`Open assignment ${a.title}`}>
                  <span style={chip(a.category)} className="inline-block h-[10.2px] rounded-[1.5px] px-[3px] text-[5.9px] font-bold uppercase leading-[10.2px] tracking-[0.02em] text-primary-foreground">{a.category}</span>
                  <span className="mt-[4px] line-clamp-2 break-words text-[8.9px] font-bold leading-[10.7px] text-[#252525]" title={a.title}>{a.title}</span>
                  <span className="absolute bottom-[10px] left-[5.6px] text-[8.4px] text-[#a7a7a7] group-hover:text-[#8a8f99]">{format(a.due, "MMM dd")}</span>
                  <span className="absolute bottom-[9px] right-[6px] hidden items-center gap-[3px] text-[8.2px] font-bold uppercase text-[#1b1f27] group-hover:flex"><Pencil className="size-[9px]" fill="currentColor" />Edit</span>
                </Link>
                <button type="button" onClick={() => togglePublished(a)} aria-label={hidden ? `Show ${a.title} to students` : `Hide ${a.title} from students`} title={hidden ? "Hidden from students. Click to publish scores." : "Visible to students. Click to hide scores."} className="absolute right-1 top-1 hidden size-[14px] place-items-center rounded-full text-foreground/70 hover:bg-background/60 group-hover:grid">{hidden ? <EyeOff className="size-[10px]" /> : <Eye className="size-[10px]" />}</button>
              </th>); })}
          </tr></thead>
          <tbody>
            {roster.map((s) => { const av = avgFor(s.id); return (
              <tr key={s.id}>
                <td className="sticky left-0 z-10 bg-background pr-[6px]"><div className="flex items-center gap-[7.6px]"><PersonPhoto personId={s.id} className="size-[23.4px] shrink-0 rounded-full" /><div className="leading-[11px]"><div className="text-[8.9px] font-semibold text-[#4c4c4c]">{s.first}</div><div className="text-[8.4px] text-[#b8b8b8]">{s.last}</div></div></div></td>
                <td className="group/g h-[25.5px] rounded-[3.6px] bg-[#edf4fb] p-0 text-center text-[8.9px] font-medium text-[#38414a] shadow-[0_0_0_1px_#e0ebf7]">
                  <span className="relative inline-flex items-center justify-center px-0">{av !== null ? fmtGrade(av) : "—"}
                    <Link to="/teacher/class/$classId" params={{ classId: courseId }} search={{ tab: "gradedetail", sid: s.id }} aria-label={`Open ${s.first} ${s.last}'s grade detail`} title="Grade detail" className="absolute -right-[16px] top-1/2 hidden -translate-y-1/2 text-black group-hover/g:block"><PaperIcon /></Link></span>
                </td>
                {list.map((a) => { const k = scoreKey(a.id, s.id); const v = k in scores ? scores[k] ?? "" : String(scoreOf(scores, a, s.id) ?? ""); const low = v !== "" && Number(v) / a.points < 0.7; const hidden = isHidden(a); const drop = dropboxOf(comments, k); return (
                  <td key={a.id} className="relative p-0">
                    <input aria-label={`${s.first} ${s.last} – ${a.title}`} value={v === "" ? "" : v} placeholder="-" inputMode="decimal"
                      onChange={(e) => { if (isScoreInput(e.target.value)) set(a.id, s.id, e.target.value); else toast.error("Scores must be numbers"); }}
                      className={`${cell} ${hidden ? warm : ""} outline-none placeholder:text-[#8a8a8a] focus:bg-vc-select ${low ? "text-destructive" : ""}`} />
                    {drop !== "Closed" && <span aria-hidden title={`Dropbox: ${drop}`} className="pointer-events-none absolute bottom-[2px] left-[2px] size-0 border-b-[6px] border-r-[6px] border-r-transparent" style={{ borderBottomColor: drop === "Received" ? "#4caf7a" : "#f2a33a" }} />}
                  </td>); })}
              </tr>); })}
            <tr><td colSpan={list.length + 2}><div className="h-1 bg-vc-line/40" /></td></tr>
            {stats.map(([label, fn]) => { const g = fn(avgList); return (
              <tr key={label}>
                <td className="sticky left-0 z-10 bg-background pr-[6px] text-right text-[8.4px] text-[#8a8a8a]">{label}</td>
                <td className="h-[25.5px] rounded-[3.6px] bg-[#edf4fb] text-center text-[8.9px] text-[#38414a]">{g !== null ? fmtGrade(g) : "—"}</td>
                {list.map((a) => { const r = fn(nums(a)); return <td key={a.id} className={`h-[25.5px] rounded-[3.6px] text-center text-[8.9px] text-[#545454] ${isHidden(a) ? warm : "bg-[#f5f5f5]"}`}>{r !== null ? fmtGrade(r) : ""}</td>; })}
              </tr>); })}
          </tbody>
        </table>
        {!list.length && <p className="py-10 text-center text-[11px] text-muted-foreground">No assignments in this term. Choose Add Assignment to create one.</p>}
      </div>
    </div>
  );
}

/** The small sort-bars icon next to "Date Order". */
function SortIcon({ up }: { up: boolean }) {
  return (
    <svg aria-hidden width="9" height="9" viewBox="0 0 9 9" className="block text-[#555]" fill="currentColor">
      {up ? <><rect x="0" y="0.5" width="9" height="1.6" rx=".4" /><rect x="0" y="3.6" width="6.4" height="1.6" rx=".4" /><rect x="0" y="6.7" width="3.6" height="1.6" rx=".4" /></> : <><rect x="0" y="0.5" width="3.6" height="1.6" rx=".4" /><rect x="0" y="3.6" width="6.4" height="1.6" rx=".4" /><rect x="0" y="6.7" width="9" height="1.6" rx=".4" /></>}
    </svg>
  );
}
