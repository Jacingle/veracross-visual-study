import { createFileRoute, Link } from "@tanstack/react-router";
import { addDays, isSameDay } from "date-fns";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { toast } from "sonner";

import { PersonPhoto } from "@/components/common/PersonPhoto";
import { CHILD_LINKS, useParent, useViewChild } from "@/components/parent/ChildMenu";
import { PortalShell } from "@/components/portal/PortalShell";
import { AthleticTile, AttendanceTile, CalendarTile, EmailTile, FacultyDirTile, MessagesTile, ProfileTile, StudentDirTile } from "@/components/portal/TileIcons";
import { childrenOf, initialsOf, type User } from "@/lib/auth-rules";
import { pageHead } from "@/lib/head";
import { childAssignments, currentLocation } from "@/lib/parent-view";
import { useSchool } from "@/lib/school-store";
import { events, fmtDay, today } from "@/lib/sis-data";

export const Route = createFileRoute("/parent")({
  head: () => pageHead("Parent Portal", "Your children's schedules, assignments and school links in one place."),
  component: ParentHome,
});

type TileIcon = ComponentType<{ className?: string }>;
const TILE = "flex h-[66px] flex-col items-center gap-[8.5px] bg-vc-tile pt-[8.5px] text-[12px] leading-[17px] text-vc-tile-fg";
const H2 = "text-[20px] leading-[30px]";
/** Icons differ in height; each sits in the same 27px box so the labels line up. */
const IconBox = ({ icon: Icon }: { icon: TileIcon }) => <span className="grid h-[27px] place-items-center"><Icon /></span>;

/** A tile that goes to a page. */
function LinkTile({ to, label, icon: Icon }: { to: "/messages" | "/calendar" | "/directories"; label: string; icon: TileIcon }) {
  return <Link to={to} className={TILE}><IconBox icon={Icon} />{label}</Link>;
}
/** A tile that is in place but does nothing yet (attendance, family profile, email preferences). */
function IdleTile({ label, icon: Icon }: { label: string; icon: TileIcon }) {
  return <button type="button" className={TILE}><IconBox icon={Icon} />{label}</button>;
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
  const { sections, schedulingSets, users } = useSchool();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(t); }, []);
  const where = useMemo(() => currentLocation(kid.personId, { sections, sets: schedulingSets, users, now }), [kid.personId, sections, schedulingSets, users, now]);
  return (
    <div className="mb-[26px] flex gap-[11px]">
      <PersonPhoto personId={kid.personId} full className="w-[43px] self-start border border-[#dadada] shadow-sm" alt="" />
      <div className="min-w-0 flex-1">
        <div className="flex items-end justify-between border-b border-[#d9d9d9]">
          <h3 className="text-[20px] font-normal leading-[24px] text-[#333]">{kid.preferred || kid.first}</h3>
          <div role="tablist" aria-label={`${kid.first} views`} className="flex">
            {(["Info", "Reports"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`border border-b-0 px-[19px] py-[5px] text-[12.5px] leading-[15px] ${tab === t ? "-mb-px rounded-t-[2px] border-[#d9d9d9] bg-background text-[#1f3f72]" : "border-transparent text-[#666]"}`}>{t}</button>))}
          </div>
        </div>
        {tab === "Info" ? (
          <>
            <div className="mt-[13px] flex flex-nowrap gap-[7.5px] pl-[2px]">
              {CHILD_LINKS.map(({ to, label, icon: Icon }) => (
                <button key={to} type="button" onClick={() => go(kid, to)} className="flex h-[50.5px] min-w-0 flex-col items-center justify-center gap-[3px] whitespace-nowrap rounded-[2px] border border-[#e5e5e5] bg-background px-[14px] md:px-[20px] text-[12.5px] leading-[15px] text-[#2f6fba] hover:bg-vc-panel">
                  <Icon className="size-[14px]" />{label}
                </button>))}
            </div>
            <div className="mt-[22px] text-[10.5px] uppercase leading-[13px] text-vc-gray">Current Location</div>
            <div className="mt-[2px] text-[13px] leading-[18px] text-[#222]">{where}</div>
          </>
        ) : <ChildReports kid={kid} />}
      </div>
    </div>
  );
}

function ParentHome() {
  const { users, sections, custom } = useSchool();
  const user = useParent();
  const go = useViewChild();
  // Oldest to youngest.
  const kids = useMemo(() => (user ? childrenOf(users, user) : []), [users, user]);
  const work = useMemo(() => kids.map((kid) => ({ kid, list: childAssignments(kid.personId, { sections, custom }) })), [kids, sections, custom]);
  const days = Array.from({ length: 5 }, (_, i) => addDays(today(), i - 1));
  const evs = events();
  return (
    <PortalShell portal="parent" area="parent" maxWidth={880}>
      <div className="border-b border-vc-line px-4 py-[8.5px] text-[18px] leading-[27px]">Home</div>
      <div className="grid grid-cols-1 gap-[29px] pb-8 pl-[10.5px] pr-[10.5px] pt-[9px] md:grid-cols-[minmax(0,1fr)_269px]">
        <section className="min-w-0">
          <h2 className={`mb-[8px] ${H2}`}>Upcoming</h2>
          <div className="grid grid-cols-5 border border-vc-line">
            {days.map((d) => (
              <div key={d.toISOString()} className="min-w-0 border-r border-vc-line last:border-r-0">
                <div className={`border-b border-vc-line py-[3.5px] text-center text-[12px] font-semibold leading-4 text-vc-gray-dark ${isSameDay(d, today()) ? "bg-vc-today" : "bg-vc-panel"}`}>{fmtDay(d)}</div>
                <div className="min-h-[103px] space-y-[5.4px] p-[4.5px] text-[12px] leading-[13.6px]">
                  {evs.filter((e) => isSameDay(e.date, d)).map((e) => (
                    <Link key={e.title} to="/calendar" className="block text-vc-event-green hover:underline">{e.time && <b className="text-[10px] text-foreground">{e.time} </b>}{e.title}</Link>))}
                  {work.flatMap(({ kid, list }) => list.filter((a) => isSameDay(a.due, d)).map((a) => (
                    <button key={`${kid.id}-${a.id}`} type="button" onClick={() => go(kid, "/assignments")} className="block w-full truncate p-0 text-left text-[12px] font-normal leading-[13.6px] text-vc-event hover:underline">{initialsOf(kid)}.{a.courseId}.{a.short}</button>)))}
                </div>
              </div>))}
          </div>
          <h2 className={`mb-[18px] mt-[8.7px] ${H2}`}>My Children</h2>
          {kids.length === 0
            ? <p className="py-6 text-[14px] text-muted-foreground">No children are linked to your account yet. Please contact the school office.</p>
            : kids.map((kid) => <ChildCard key={kid.id} kid={kid} />)}
        </section>
        <aside>
          <h2 className={`mb-[8px] ${H2}`}>My Household</h2>
          <div className="grid grid-cols-2 gap-[7px]">
            <LinkTile to="/messages" label="My Messages" icon={MessagesTile} />
            <IdleTile label="Student Attendance" icon={AttendanceTile} />
            <IdleTile label="Update Family Profile" icon={ProfileTile} />
            <IdleTile label="Email Preferences" icon={EmailTile} />
          </div>
          <h2 className={`mb-[8px] mt-[8.7px] ${H2}`}>School Links</h2>
          <div className="grid grid-cols-2 gap-[7px]">
            <LinkTile to="/calendar" label="School Calendar" icon={CalendarTile} />
            <LinkTile to="/calendar" label="Athletic Calendar" icon={AthleticTile} />
            <LinkTile to="/directories" label="Student Directory" icon={StudentDirTile} />
            <LinkTile to="/directories" label="Faculty/Staff Directory" icon={FacultyDirTile} />
          </div>
          <h2 className={`mb-[8px] mt-[8.7px] ${H2}`}>School News</h2>
          <div className="-mx-[3px] flex h-[35px] items-center justify-center border border-vc-line bg-vc-panel text-[12.5px] text-vc-gray">No articles to show</div>
        </aside>
      </div>
    </PortalShell>
  );
}
