import { createFileRoute, Link } from "@tanstack/react-router";
import { addDays, isSameDay } from "date-fns";
import { useMemo, useState, type ComponentType } from "react";
import { toast } from "sonner";

import { PersonPhoto } from "@/components/common/PersonPhoto";
import { CHILD_LINKS, useViewChild } from "@/components/parent/ChildMenu";
import { PortalShell } from "@/components/portal/PortalShell";
import { AthleticTile, AttendanceTile, CalendarTile, EmailTile, FacultyDirTile, MessagesTile, ProfileTile, StudentDirTile } from "@/components/portal/TileIcons";
import { childrenOf, initialsOf, type User } from "@/lib/auth-rules";
import { pageHead } from "@/lib/head";
import { childAssignments } from "@/lib/parent-view";
import { useSchool } from "@/lib/school-store";
import { events, fmtDay, today } from "@/lib/sis-data";

export const Route = createFileRoute("/parent")({
  head: () => pageHead("Parent Portal", "Your children's schedules, assignments and school links in one place."),
  component: ParentHome,
});

type TileIcon = ComponentType<{ className?: string }>;
const TILE = "flex h-[66px] flex-col items-center justify-center gap-[7px] bg-vc-tile text-[12px] leading-[17px] text-vc-tile-fg";
const H2 = "text-[16px] leading-[26px]";

/** A tile that goes to a page. */
function LinkTile({ to, label, icon: Icon }: { to: "/messages" | "/calendar" | "/directories"; label: string; icon: TileIcon }) {
  return <Link to={to} className={TILE}><Icon />{label}</Link>;
}
/** A tile that is in place but does nothing yet (attendance, family profile, email preferences). */
function IdleTile({ label, icon: Icon }: { label: string; icon: TileIcon }) {
  return <button type="button" className={TILE}><Icon />{label}</button>;
}

/** The reports a child has: the same ones as on Classes & Reports under Reports (the progress report and the NWEA MAP growth report). */
function ChildReports({ kid }: { kid: User }) {
  const go = useViewChild();
  const row = "mt-[7px] block h-[36px] w-full rounded-[2px] border border-[#e5e5e5] bg-background text-center text-[12.5px] leading-[34px] text-vc-link-strong hover:bg-vc-panel";
  return (
    <div className="mt-[7px] pl-[3px] pr-[2px]">
      <div className="text-[10.5px] uppercase text-vc-gray-dark">Progress Report</div>
      <button type="button" onClick={() => go(kid, "/report-card")} className={row}>Mid-Semester 1</button>
      <div className="mt-[22px] text-[10.5px] uppercase text-vc-gray-dark">NWEA MAP Growth</div>
      <button type="button" onClick={() => toast.info("The NWEA MAP Growth report is not available in this version yet.")} className={row}>NWEA MAP Growth Fall 2026</button>
    </div>
  );
}

/** One child: their full photo, name, Info and Reports tabs, the four student pages, and where they are right now. */
function ChildCard({ kid }: { kid: User }) {
  const [tab, setTab] = useState<"Info" | "Reports">("Info");
  const go = useViewChild();
  return (
    <div className="mb-7 flex gap-[13px]">
      <PersonPhoto personId={kid.personId} full className="w-[43px] self-start border border-[#dadada] shadow-sm" alt="" />
      <div className="min-w-0 flex-1">
        <div className="flex items-end justify-between border-b border-[#d9d9d9]">
          <h3 className="pb-[2px] text-[17px] font-semibold leading-[24px] text-[#3c3c3c]">{kid.preferred || kid.first}</h3>
          <div role="tablist" aria-label={`${kid.first} views`} className="flex">
            {(["Info", "Reports"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`border border-b-0 px-[17px] py-[5px] text-[12px] ${tab === t ? "-mb-px rounded-t-[2px] border-[#d9d9d9] bg-background text-[#1f3f72]" : "border-transparent text-[#666]"}`}>{t}</button>))}
          </div>
        </div>
        {tab === "Info" ? (
          <>
            <div className="mt-[11px] flex flex-wrap gap-2">
              {CHILD_LINKS.map(({ to, label, icon: Icon }) => (
                <button key={to} type="button" onClick={() => go(kid, to)} className="flex h-[50px] flex-col items-center justify-center gap-[3px] rounded-[2px] border border-[#e5e5e5] bg-background px-[20px] text-[12px] leading-[15px] text-[#2f6fba] hover:bg-vc-panel">
                  <Icon className="size-[15px]" />{label}
                </button>))}
            </div>
            <div className="mt-[22px] text-[10px] uppercase text-vc-gray">Current Location</div>
            <div className="text-[13px] leading-[18px] text-[#222]">N/A</div>
          </>
        ) : <ChildReports kid={kid} />}
      </div>
    </div>
  );
}

function ParentHome() {
  const { user, users, sections, custom } = useSchool();
  const go = useViewChild();
  // Oldest to youngest.
  const kids = useMemo(() => (user ? childrenOf(users, user) : []), [users, user]);
  const work = useMemo(() => kids.map((kid) => ({ kid, list: childAssignments(kid.personId, { sections, custom }) })), [kids, sections, custom]);
  const days = Array.from({ length: 5 }, (_, i) => addDays(today(), i - 1));
  const evs = events();
  return (
    <PortalShell portal="parent" area="parent" maxWidth={880}>
      <div className="border-b border-vc-line px-4 py-[10.5px] text-[18px] leading-[27px]">Home</div>
      <div className="grid grid-cols-1 gap-7 pb-8 pl-[21px] pr-[10px] pt-[13px] md:grid-cols-[minmax(0,1fr)_266px]">
        <section className="min-w-0">
          <h2 className={`mb-[11px] ${H2}`}>Upcoming</h2>
          <div className="grid grid-cols-5 border border-vc-line">
            {days.map((d) => (
              <div key={d.toISOString()} className="min-w-0 border-r border-vc-line last:border-r-0">
                <div className={`border-b border-vc-line py-[5px] text-center text-[12px] font-semibold leading-4 text-vc-gray-dark ${isSameDay(d, today()) ? "bg-vc-today" : "bg-vc-panel"}`}>{fmtDay(d)}</div>
                <div className="min-h-[103px] space-y-[6.5px] p-[4.5px] text-[12px] leading-[15px]">
                  {evs.filter((e) => isSameDay(e.date, d)).map((e) => (
                    <Link key={e.title} to="/calendar" className="block text-vc-event-green hover:underline">{e.time && <b className="text-[10px] text-foreground">{e.time} </b>}{e.title}</Link>))}
                  {work.flatMap(({ kid, list }) => list.filter((a) => isSameDay(a.due, d)).map((a) => (
                    <button key={`${kid.id}-${a.id}`} type="button" onClick={() => go(kid, "/assignments")} className="block w-full truncate p-0 text-left text-[12px] font-normal leading-[15px] text-vc-event hover:underline">{initialsOf(kid)}.{a.courseId}.{a.short}</button>)))}
                </div>
              </div>))}
          </div>
          <h2 className={`mb-[10.5px] mt-6 ${H2}`}>My Children</h2>
          {kids.length === 0
            ? <p className="py-6 text-[14px] text-muted-foreground">No children are linked to your account yet. Please contact the school office.</p>
            : kids.map((kid) => <ChildCard key={kid.id} kid={kid} />)}
        </section>
        <aside>
          <h2 className={`mb-[11px] ${H2}`}>My Household</h2>
          <div className="grid grid-cols-2 gap-2">
            <LinkTile to="/messages" label="My Messages" icon={MessagesTile} />
            <IdleTile label="Student Attendance" icon={AttendanceTile} />
            <IdleTile label="Update Family Profile" icon={ProfileTile} />
            <IdleTile label="Email Preferences" icon={EmailTile} />
          </div>
          <h2 className={`mb-[11px] mt-5 ${H2}`}>School Links</h2>
          <div className="grid grid-cols-2 gap-2">
            <LinkTile to="/calendar" label="School Calendar" icon={CalendarTile} />
            <LinkTile to="/calendar" label="Athletic Calendar" icon={AthleticTile} />
            <LinkTile to="/directories" label="Student Directory" icon={StudentDirTile} />
            <LinkTile to="/directories" label="Faculty/Staff Directory" icon={FacultyDirTile} />
          </div>
          <h2 className={`mb-[11px] mt-5 ${H2}`}>School News</h2>
          <div className="border border-vc-line bg-vc-panel py-3.5 text-center text-[12.5px] text-vc-gray">No articles to show</div>
        </aside>
      </div>
    </PortalShell>
  );
}
