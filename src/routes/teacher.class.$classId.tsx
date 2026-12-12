import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { fmtGrade } from "@/lib/fmt-grade";
import { VcSelect } from '@/components/teacher/VcSelect';
import { Book, ChevronLeft, ChevronRight, PanelsTopLeft } from "lucide-react"
import { Satt, Sbell, Scal, Sclass, Sgb, Sgr, Spho, Sset, Sstu, Sweb } from "@/components/portal/FacultyIcons";
import { Component, useEffect, useState, type ReactNode, type ComponentType } from "react";
import { z } from "zod";
import { GradebookIcon, WebsiteIcon } from "@/components/portal/icons";
import { ErrorPage } from "@/components/common/ErrorPage";
import { PortalShell } from "@/components/portal/PortalShell";
import { Detail } from "@/components/portal/GradeDetail";
import { Gradebook } from "@/components/teacher/Gradebook";
import { AssignmentsTab } from "@/components/teacher/AssignmentsTab";
import { Attendance, GradesComments, Reports, Weights } from "@/components/teacher/ClassTools";
import { classCode, courseTitle, teacherFull, today } from "@/lib/sis-data";
import { ClassCalendar, ClassNotifications, ClassPhotos, ClassSettings } from "@/components/teacher/ClassExtras";
import { WebsiteManager } from "@/components/teacher/WebsiteManager";
import { termLabel } from "@/lib/terms";
import { defaultWeights, letterFor, weightedAverage } from "@/lib/grading";
import { scoreOf } from "@/lib/gradebook";
import { isoDay, rosterOf, useMySections, useSchool, useSectionAssignments, type Section } from "@/lib/school-store";
import { StudentsTab } from "@/components/teacher/StudentsTab";
import { pageHead } from "@/lib/head";

const TABS = [
  { id: "overview", label: "Students", icon: Sstu }, { id: "attendance", label: "Attendance", icon: Satt },
  { id: "gradebook", label: "Gradebook", icon: Sgb }, { id: "grades", label: "Grades & Comments", icon: Sgr },
  { id: "notifications", label: "Notifications", icon: Sbell }, { id: "calendar", label: "Calendar", icon: Scal },
  { id: "website", label: "Website", icon: Sweb }, { id: "photos", label: "Photos", icon: Spho }, { id: "settings", label: "Settings", icon: Sset },
] as const;
/** Pages reached from inside the gradebook; the Gradebook item stays selected while on them. */
const UNDER_GRADEBOOK = ["assignments", "weights", "reports"];

export const Route = createFileRoute("/teacher/class/$classId")({
  validateSearch: z.object({
    tab: z.enum(["overview", "attendance", "assignments", "gradebook", "grades", "weights", "reports", "website", "notifications", "calendar", "photos", "settings", "gradedetail"]).optional(),
    aid: z.coerce.string().optional(), sub: z.enum(["details", "students"]).optional(), sid: z.coerce.string().optional(), date: z.coerce.string().optional(),
  }),
  head: ({ params }) => pageHead(`${params.classId} · Class Management`, "Attendance, assignments, gradebook, comments and website for this class."),
  component: ClassManager,
});

function ClassManager() {
  const { classId } = Route.useParams();
  const search = Route.useSearch();
  const mineAll = useMySections();
  const c = mineAll.find((x) => x.id === classId);
  if (!c) return <ErrorPage title="Access Restricted" message="You do not have access to this class." detail="It may be unpublished or not assigned to you." />;
  return search.tab === "gradedetail" ? <StudentPaper c={c} sid={search.sid} /> : <Manager key={c.id} c={c} mine={mineAll} />;
}
/** Shows what went wrong instead of a blank error page, so a broken document can be reported precisely. */
class PaperGuard extends Component<{ children: ReactNode }, { err: Error | null }> {
  override state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  override render() { return this.state.err ? <ErrorPage title="Something Went Wrong" message="This grade detail couldn't be shown." detail={`${this.state.err.message} Please contact your support representative if the problem continues.`} /> : this.props.children; }
}
/** A student's Grade Detail, same paper the student sees; opened in a new tab from the gradebook. */
function StudentPaper({ c, sid }: { c: Section; sid: string | undefined }) {
  const { scores } = useSchool();
  const all = useSectionAssignments(c.id);
  const s = rosterOf(c).find((x) => x.id === sid);
  const list = all.map((a) => ({ ...a, score: scoreOf(scores, a, sid ?? "") }));
  if (!s) return <ErrorPage title="Page Not Found" message="That student is not in this class." />;
  return <div className="min-h-screen bg-vc-paper"><div className="px-4 pt-3 text-[13px]"><Link to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "gradebook" }} className="text-vc-link-strong hover:underline">← Back to the gradebook</Link></div><PaperGuard><Detail standalone list={list} c={c} student={{ personId: s.id, first: s.first, last: s.last, grade: s.grade }} /></PaperGuard></div>;
}
/** The class page is drawn at this width (the real screenshots' box, in their pixels) and scaled to fit the window. */
const PAGE_BASE = 1065;
/** Sidebar and Settings were measured on a screenshot taken 1.228x larger than the others; this brings them to the same scale. */
const D2U = 1 / 1.228;
/**
 * The tabs were laid out at different type sizes, so each one is scaled so its body text matches the Settings tab (about 10.75px here).
 * Gradebook, Assignments and Weights were drawn small (about 8.9px text) and need scaling up; the rest were drawn at 12-14px and scale down.
 */
const TAB_ZOOM = 1240 / PAGE_BASE;
const TAB_SCALE: Record<string, number> = { overview: 0.8, attendance: 0.9, grades: 0.83, reports: 0.9, website: 0.77, notifications: 0.83, calendar: 0.83, photos: 0.83 };
const SIDEBAR = 245;
const RAIL = 65;
/** Sidebar icons are cut from a smaller screenshot; this draws them at the size they have there. */
const ICON_ZOOM = 1.2;
const Ico = ({ I, className }: { I: ComponentType<{ className?: string }>; className?: string }) => <span className="inline-flex shrink-0" style={{ zoom: ICON_ZOOM }}><I className={className ?? ""} /></span>;
function Manager({ c, mine }: { c: Section; mine: Section[] }) {
  const { tab = "overview", aid, sub, sid, date } = Route.useSearch();
  const { scores, weights, custom } = useSchool();
  const nav = useNavigate();
  const list = useSectionAssignments(c.id);
  const roster = rosterOf(c);
  const w = weights[c.id] ?? [];
  const [open, setOpen] = useState(true);
  const [wterm, setWterm] = useState(c.terms[0] ?? "");
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    // Read the window, not the frame element: the frame is swapped while the page loads, and a stale observer left the grid at the wrong size.
    const fit = () => { const w = Math.min(2400, document.documentElement.clientWidth - 32); if (w > 0) setZoom(Math.min(2.4, Math.max(0.6, w / PAGE_BASE))); };
    fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit);
  }, []);
  const prefs = c.classPrefs;
  const labels: Record<string, string> = { overview: prefs?.studentsLabel?.trim() || "Students", attendance: prefs?.attendanceLabel?.trim() || "Attendance" };
  const active = UNDER_GRADEBOOK.includes(tab) ? "gradebook" : tab;
  return (
    <PortalShell portal="teacher" area="teacher" bare maxWidth={2400}>
      <div style={{ zoom, gridTemplateColumns: `${(open ? SIDEBAR : RAIL) * D2U}px minmax(0,1fr)`, minHeight: 540 }} className="relative grid rounded-[13px] bg-background shadow-2xl">
      <aside className="relative rounded-l-[13px] bg-[#f3f6f7]">
        <div style={{ zoom: D2U }}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Collapse menu" : "Expand menu"} title={open ? "Collapse menu" : "Expand menu"} style={{ left: (open ? SIDEBAR : RAIL) - 12.5 }} className="absolute top-[12.5px] z-20 grid size-[23px] place-items-center rounded-full border border-[#d2d4d6] bg-background shadow-sm">{open ? <ChevronLeft className="size-[12px]" strokeWidth={3} /> : <ChevronRight className="size-[12px]" strokeWidth={3} />}</button>
        <div className="relative h-[75px]"><Ico I={Sclass} className="absolute left-[23.5px] top-[19.5px] text-[#9a9ba1]" />
          {open && <div className="absolute left-[54px] right-[17px] top-[14.5px] min-w-0"><div className="truncate text-[13.2px] font-semibold leading-[18px] text-[#515352]">{classCode(c.id)}: {c.name}</div>
            <VcSelect aria-label="Change class" className="w-full cursor-pointer bg-transparent text-[11.3px] leading-[16px] text-[#a7a8aa] outline-none" value={c.id} onChange={(e) => nav({ to: "/teacher/class/$classId", params: { classId: e.target.value }, search: { tab: active } })}>
              <option value={c.id} disabled>change class</option>{mine.map((x) => <option key={x.id} value={x.id}>{courseTitle(x)}</option>)}</VcSelect></div>}</div>
        {TABS.map(({ id, label, icon: Icon }) => { const text = labels[id] ?? label; return (
          <Link key={id} to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: id }} aria-current={active === id ? "page" : undefined} aria-label={text} title={open ? undefined : text}
            className={`mb-[15.5px] flex h-[38px] items-center rounded-[8px] text-[13.2px] ${open ? "mx-[12.5px] gap-[12.5px] pl-[11px]" : "mx-[11.5px] justify-center"} ${active === id ? "bg-[#cfe8f8] text-[#4f6579]" : "text-[#8c8e90] hover:bg-background"}`}><Ico I={Icon} className={active === id ? "text-[#465c6c]" : "text-[#9a9ba1]"} />{open && text}</Link>); })}
        </div>
      </aside>
      <div className="min-w-0 overflow-hidden rounded-r-[13px]">
      {tab === "settings" ? <div style={{ zoom: D2U }}><ClassSettings c={c} /></div> : <div style={{ zoom: TAB_SCALE[tab] ?? TAB_ZOOM }}>
      {tab === "weights" && <div className="flex items-start border-b border-[#ececec] pl-[13px]">
        <Link to="/teacher/class/$classId" params={{ classId: c.id }} search={{ tab: "gradebook" }} className="mt-[5.6px] flex h-[20.6px] shrink-0 items-center gap-[4.7px] whitespace-nowrap rounded-[4px] bg-[#4d4d4d] pl-[11px] pr-[10px] text-[9.1px] font-medium text-primary-foreground hover:brightness-110"><span className="grid size-[13px] place-items-center rounded-full bg-primary-foreground text-[#4a4a4a]"><ChevronLeft className="size-[9px]" strokeWidth={3.5} /></span>Back to Scores</Link>
        <span className="ml-[15.7px] h-[32.7px] border-b-2 border-[#4fb3e6] px-[2.8px] pt-[11.5px] text-[9.4px] leading-[10px] text-[#4fb3e6]">Weights</span>
        <span className="relative ml-[15px] mt-[5.6px]"><VcSelect aria-label="Term" value={wterm} onChange={(e) => setWterm(e.target.value)} className="h-[21.4px] w-[85px] rounded-[3.6px] border border-[#ececec] bg-background pl-[7px] pr-[6px] text-[8.7px] text-[#8a8a8a] outline-none">{c.terms.map((x) => <option key={x} value={x}>{termLabel(x).replace(/^\d{4}-\d{2} /, "")}</option>)}</VcSelect></span>
      </div>}
      <div className={tab === "attendance" ? "px-6 py-6" : tab === "overview" || tab === "gradebook" || tab === "weights" || tab === "assignments" || tab === "grades" ? "" : "px-5 py-5"}>
        {tab === "overview" && <StudentsTab c={c} roster={roster} list={list} />}
        {tab === "attendance" && <Attendance c={c} roster={roster} date={date ?? isoDay(today())} />}
        {tab === "assignments" && <AssignmentsTab courseId={c.id} list={list} roster={roster} aid={aid} sub={sub} />}
        {tab === "gradebook" && <Gradebook courseId={c.id} terms={c.terms} list={list} roster={roster} />}
        {tab === "grades" && <GradesComments c={c} roster={roster} list={list} sid={sid} />}
        {tab === "weights" && <Weights key={c.id} c={c} list={list} termId={wterm} />}
        {tab === "reports" && <Reports list={list} roster={roster} />}
        {tab === "website" && <WebsiteManager c={c} />}
        {tab === "notifications" && <ClassNotifications c={c} list={list} roster={roster} />}
        {tab === "calendar" && <ClassCalendar c={c} list={list} />}
        {tab === "photos" && <ClassPhotos roster={roster} />}
      </div></div>}
      </div>
      </div>
    </PortalShell>
  );
}
