import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Undo2 } from "lucide-react";
import { useMemo } from "react";
import { AssignmentSheet } from "@/components/portal/AssignmentDialog";
import { PortalShell } from "@/components/portal/PortalShell";
import { homeFor } from "@/lib/auth-rules";
import { pageHead } from "@/lib/head";
import { toAssignment, useSchool } from "@/lib/school-store";
import { ALL_ASSIGNMENTS } from "@/lib/sis-data";

export const Route = createFileRoute("/assignment/$assignmentId")({
  head: () => pageHead("Assignment", "Assignment details: due date, max score, weight and notes."),
  component: AssignmentPage,
});

const outlineBtn = "inline-flex h-[27px] items-center gap-1.5 rounded-[3px] border border-[#d4d4d4] bg-white px-[10px] text-[12px] font-semibold text-[#444] shadow-[0_1px_1px_rgba(0,0,0,.18)] hover:bg-[#fafafa]";

/** An assignment on a page of its own (same frame as a message): the portal background and nothing over it. */
function AssignmentPage() {
  const { assignmentId } = Route.useParams();
  const { custom, sections, user } = useSchool();
  const nav = useNavigate();
  const assignment = useMemo(() => {
    const base = ALL_ASSIGNMENTS.find((a) => a.id === assignmentId);
    const own = custom.find((c) => c.id === assignmentId);
    return own ? toAssignment(own, base) : base;
  }, [assignmentId, custom]);
  // Only assignments in a class this person can see.
  const visible = !!assignment && sections.some((s) => s.id === assignment.courseId);
  const back = () => { if (window.history.length > 1) window.history.back(); else void nav({ to: user ? homeFor(user.role) : "/" }); };
  return (
    <PortalShell maxWidth={640}>
      <div className="flex h-[48px] items-center justify-between border-b border-[#dcdcdc] bg-[#f5f5f5] px-[17px]">
        <button type="button" onClick={back} className={outlineBtn}><Undo2 className="size-3.5" />Back</button>
        <span className="text-[12px] font-semibold uppercase text-[#444]">Assignment</span>
      </div>
      {assignment && visible
        ? <AssignmentSheet assignment={assignment} />
        : <p className="py-16 text-center text-[14px] text-muted-foreground">This assignment isn't available.</p>}
    </PortalShell>
  );
}
