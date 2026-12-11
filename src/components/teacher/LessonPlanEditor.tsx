import { useEffect, useState } from "react";
import { LayoutGrid, Upload } from "lucide-react";
import { toast } from "sonner";
import { DateField } from "@/components/common/DateField";
import { RichText } from "@/components/teacher/RichText";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PLAN_STATUS, shownText, type LessonPlan } from "@/lib/lesson-plans";
import { useSchool } from "@/lib/school-store";
import { classCode, courseTitle } from "@/lib/sis-data";

const label = "text-[15px] uppercase leading-5 text-[#222]";
const line = "w-full border-0 border-b border-dotted border-[#999] bg-transparent px-0 pb-1 text-[22px] font-light leading-8 outline-none placeholder:text-[#9a9a9a]";

/** The Write Lesson Plan window: General (title, display status, the plan, attachments, class and date, tasks) and Preview (what students read). */
export function LessonPlanEditor({ plan, existing, onClose }: { plan: LessonPlan | null; existing: boolean; onClose: () => void }) {
  const { sections, update } = useSchool();
  const [d, setD] = useState<LessonPlan | null>(plan);
  const [tab, setTab] = useState<"general" | "preview">("general");
  const [part, setPart] = useState<"plan" | "override">("plan");
  useEffect(() => { setD(plan); setTab("general"); setPart("plan"); }, [plan]);
  const c = d ? sections.find((s) => s.id === d.courseId) : undefined;
  const save = () => {
    if (!d) return;
    update((s) => ({ ...s, lessonPlans: [...(s.lessonPlans ?? []).filter((p) => p.id !== d.id), { ...d, title: d.title.trim(), tasks: d.tasks.filter((t) => t.text.trim()) }] }));
    toast.success("Lesson plan saved");
    onClose();
  };
  const remove = () => {
    if (!d || !window.confirm("Delete this lesson plan?")) return;
    update((s) => ({ ...s, lessonPlans: (s.lessonPlans ?? []).filter((p) => p.id !== d.id) }));
    onClose();
  };
  return (
    <Dialog open={!!plan} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex h-[min(840px,94vh)] max-w-[828px] flex-col gap-0 overflow-hidden rounded-none border-0 p-0 sm:max-w-[828px] [&>button]:text-white">
        {d && c && <>
          <div className="bg-[#41578c] px-[9px] pt-[8px]">
            <DialogTitle className="text-left text-[24px] font-light leading-[34px] text-white">{c.name} – Lesson Plan</DialogTitle>
            <DialogDescription className="sr-only">Write a lesson plan for this class day.</DialogDescription>
            <div className="mt-[6px] flex gap-[9px]">
              {(["general", "preview"] as const).map((t) => <button key={t} type="button" onClick={() => setTab(t)} className={`h-[39px] px-[19px] text-[13px] capitalize ${tab === t ? "bg-background font-semibold text-[#222]" : "text-white"}`}>{t}</button>)}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-[14px] py-[14px]">
            {tab === "preview" ? (
              <div className="max-w-[640px] text-[#222]">
                <div className="flex items-center gap-2 text-[22px] leading-8">Portal Display Status:
                  <span className="inline-flex items-center gap-[6px] rounded-[4px] bg-black px-[7px] py-[1px] text-[16px] font-bold leading-6 text-white"><span aria-hidden className={`size-[11px] rounded-full border-2 border-white ${d.status === "Displayed" ? "bg-white" : ""}`} />{d.status}</span></div>
                <p className="mt-3 text-[13px] leading-[19px]">Shared lesson plans will be displayed in the Parent &amp; Student Portal on the Assignment Planner and the Class Website calendar.<br />In addition, the current day&rsquo;s lesson plan will be displayed on the Class Website homepage.</p>
                <p className="mt-4 text-[13px] leading-[19px]">Below is a preview of what Parents and Students will see if the Lesson Plan is displayed.</p>
                <hr className="mt-3 border-[#ddd]" />
                <h2 className="mt-3 text-[26px] font-bold leading-8 text-black">{d.title || "Lesson plan title"}</h2>
                <div className="mt-1 text-[13px] leading-5 [&_a]:text-vc-link [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: shownText(d) || "<p style='color:#999'>Nothing to show yet.</p>" }} />
              </div>
            ) : (
              <div className="grid grid-cols-[minmax(0,1fr)_216px] gap-x-[14px]">
                <div className="min-w-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_132px] gap-x-[12px]">
                    <div><div className={label}>Title</div><input aria-label="Lesson plan title" className={line} placeholder="Lesson plan title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></div>
                    <div><div className={label}>Portal display status</div>
                      <select aria-label="Portal display status" value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as LessonPlan["status"] })} className="mt-[6px] h-[26px] w-full border border-black bg-background px-[3px] text-[16px]">{PLAN_STATUS.map((x) => <option key={x}>{x}</option>)}</select></div>
                  </div>
                  <div className="mt-[22px] flex gap-[3px]">
                    {([["plan", "Lesson Plan"], ["override", "Parent & Student Override"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setPart(k)} className={`h-[39px] px-[20px] text-[15px] ${part === k ? "bg-[#ebebeb] font-semibold text-black" : "bg-[#f4f4f4] text-[#333]"}`}>{l}</button>)}
                  </div>
                  <div className="mt-[6px]">
                    {part === "plan"
                      ? <RichText key="plan" label="Lesson plan" value={d.body} onChange={(body) => setD((x) => x && { ...x, body })} />
                      : <RichText key="override" label="Parent and student override" value={d.override} onChange={(override) => setD((x) => x && { ...x, override })} />}
                  </div>
                  <div className="mt-[28px] text-[15px] uppercase leading-5">Attachments <span className="ml-1 text-[13px] normal-case italic text-[#666]">Not visible to Parents and Students.</span></div>
                  <div className="mt-[8px] flex flex-wrap gap-[4px]">
                    <button type="button" onClick={() => { const n = window.prompt("Name of the library item to attach"); if (n?.trim()) setD({ ...d, attachments: [...d.attachments, n.trim()] }); }} className="flex h-[28px] items-center gap-1.5 border border-[#ccc] bg-[#f6f6f6] px-[12px] text-[13px] font-semibold shadow-sm"><LayoutGrid className="size-3.5" fill="currentColor" />Select from Library</button>
                    <label className="flex h-[28px] cursor-pointer items-center gap-1.5 border border-[#ccc] bg-[#f6f6f6] px-[12px] text-[13px] font-semibold shadow-sm"><Upload className="size-3.5" />Upload Files<input type="file" multiple className="sr-only" onChange={(e) => { const names = [...(e.target.files ?? [])].map((f) => f.name); if (names.length) setD({ ...d, attachments: [...d.attachments, ...names] }); e.target.value = ""; }} /></label>
                  </div>
                  <ul className="mt-2 space-y-1 text-[13px]">{d.attachments.map((a, i) => <li key={`${a}-${i}`} className="flex items-center gap-2">{a}<button type="button" aria-label={`Remove ${a}`} onClick={() => setD({ ...d, attachments: d.attachments.filter((_, j) => j !== i) })} className="text-[#999] hover:text-foreground">×</button></li>)}</ul>
                </div>
                <div>
                  <div className={label}>Classes &amp; dates</div>
                  <div className="mt-[18px] text-[16px] leading-[21px] text-[#7f8ea8]"><b className="text-[#41578c]">{classCode(c.id)}</b> <span className="uppercase">{courseTitle(c)}</span></div>
                  <div className="mt-[6px] border-b border-dotted border-[#999] bg-[#e8eefb] px-[2px] py-[2px] text-[20px] font-light"><DateField label="Lesson plan date" value={d.date} onChange={(v) => v && setD({ ...d, date: v })} className="w-full text-[20px] font-light" /></div>
                  <div className={`${label} mt-[36px]`}>Tasks</div>
                  <div className="mt-[12px] space-y-[8px]">
                    {d.tasks.map((t, i) => <label key={i} className="flex items-center gap-2 text-[16px]"><input type="checkbox" checked={t.done} onChange={(e) => setD({ ...d, tasks: d.tasks.map((x, j) => (j === i ? { ...x, done: e.target.checked } : x)) })} /><input aria-label={`Task ${i + 1}`} value={t.text} onChange={(e) => setD({ ...d, tasks: d.tasks.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} className="w-full border-0 border-b border-dotted border-[#999] bg-transparent outline-none" /></label>)}
                    <label className="flex items-center gap-2 text-[16px] text-[#999]"><input type="checkbox" disabled /><input aria-label="Add a task" placeholder="Add a task" value="" onChange={(e) => setD({ ...d, tasks: [...d.tasks, { text: e.target.value, done: false }] })} className="w-[170px] border-0 border-b border-dotted border-[#999] bg-transparent outline-none placeholder:text-[#999]" /></label>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 border-t border-[#ddd] bg-[#f0f0f0] px-[14px] py-[10px]">
            <button type="button" onClick={save} className="h-[34px] border border-[#ccc] bg-[#f8f8f8] px-[26px] text-[15px] font-semibold shadow-sm hover:bg-white">Save Lesson Plan</button>
            {existing && <button type="button" onClick={remove} className="h-[34px] px-3 text-[13px] text-destructive hover:underline">Delete</button>}
          </div>
        </>}
      </DialogContent>
    </Dialog>
  );
}
