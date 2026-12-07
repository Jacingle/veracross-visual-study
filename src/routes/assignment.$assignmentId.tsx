import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { AssignmentSheet } from "@/components/portal/AssignmentDialog";
import { PortalShell } from "@/components/portal/PortalShell";
import { pageHead } from "@/lib/head";
import { toAssignment, useSchool } from "@/lib/school-store";
import { ALL_ASSIGNMENTS } from "@/lib/sis-data";

export const Route = createFileRoute("/assignment/$assignmentId")({
  head: () => pageHead("Assignment", "Assignment details: due date, max score, weight and notes."),
  component: AssignmentPage,
});

/** An assignment on a page of its own (same frame as a message): the portal background and nothing over it. */
function AssignmentPage() {
  const { assignmentId } = Route.useParams();
  const { custom, sections } = useSchool();
  const assignment = useMemo(() => {
    const base = ALL_ASSIGNMENTS.find((a) => a.id === assignmentId);
    const own = custom.find((c) => c.id === assignmentId);
    return own ? toAssignment(own, base) : base;
  }, [assignmentId, custom]);
  // Only assignments in a class this person can see.
  const visible = !!assignment && sections.some((s) => s.id === assignment.courseId);
  return (
    <PortalShell maxWidth={640}>
      {assignment && visible
        ? <AssignmentSheet assignment={assignment} />
        : <p className="py-16 text-center text-[14px] text-muted-foreground">This assignment isn't available.</p>}
    </PortalShell>
  );
}
