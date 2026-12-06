import { createFileRoute, Link } from "@tanstack/react-router";
import { addDays, isSameDay } from "date-fns";
import { BookUser, CalendarCheck, CalendarDays, Contact, SlidersHorizontal } from "lucide-react";
import { useMemo, useState, type ComponentType } from "react";

import { PersonPhoto } from "@/components/common/PersonPhoto";
import { CHILD_LINKS, useViewChild } from "@/components/parent/ChildMenu";
import { PortalShell } from "@/components/portal/PortalShell";
import { Basketball, MailOutline } from "@/components/portal/icons";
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
const TILE = "flex h-[74px] flex-col items-center justify-between bg-vc-tile pb-1 pt-2.5 text-[14px] leading-[22px] text-vc-tile-fg [--cut:var(--vc-tile)]";
const H2 = "text-[20px] leading-[30px]";

/** A tile that goes to a page. */
function LinkTile({ to, label, icon: Icon, solid }: { to: "/messages" | "/calendar" | "/directories"; label: string; icon: TileIcon; solid?: boolean }) {
  return <Link to={to} className={TILE}><Icon className={solid ? "size-6 fill-current stroke-(--cut)" : "size-6"} />{label}</Link>;
}
/** A tile that is in place but does nothing yet (attendance, family profile, email preferences). */
function IdleTile({ label, icon: Icon, solid }: { label: string; icon: TileIcon; solid?: boolean }) {
  return <button type="button" className={TILE}><Icon className={solid ? "size-6 fill-current stroke-(--cut)" : "size-6"} />{label}</button>;
}

/** One child: photo, name, Info and Reports tabs, the four student pages, and where they are right now. */
function ChildCard({ kid }: { kid: User }) {
  const [tab, setTab] = useState<"Info" | "Reports">("Info");
  const go = useViewChild();
  return (
    <div className="mb-7 flex gap-3.5">
      <PersonPhoto personId={kid.personId} className="h-[52px] w-[43px] shrink-0 object-cover shadow-sm" fit={{ w: 43, h: 52 }} alt="" />
      <div className="min-w-0 flex-1">
        <div className="flex items-end justify-between border-b border-vc-line">
          <h3 className="pb-1 text-[22px] leading-[30px]">{kid.preferred || kid.first}</h3>
          <div className="flex">
            {(["Info", "Reports"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`border border-b-0 px-[22px] py-2 text-[15px] ${tab === t ? "-mb-px border-vc-line bg-background text-vc-link" : "border-transparent text-vc-gray"}`}>{t}</button>))}
          </div>
        </div>
        {tab === "Info" ? (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CHILD_LINKS.map(({ to, label, icon: Icon }) => (
                <button key={to} type="button" onClick={() => go(kid, to)} className="flex h-[50px] flex-col items-center justify-center gap-0.5 border border-vc-line bg-background text-[14px] leading-[18px] text-vc-link-strong hover:bg-vc-panel">
                  <Icon className="size-[18px]" />{label}
                </button>))}
            </div>
            <div className="mt-6 text-[12px] uppercase text-vc-gray">Current Location</div>
            <div className="text-[15px]">N/A</div>
          </>
        ) : (
          <div className="mt-3 text-[12px] uppercase text-vc-gray">Progress Report
            <button type="button" onClick={() => go(kid, "/classes")} className="mt-1 block h-[40px] w-full border border-vc-line bg-background text-center text-[15px] normal-case text-vc-link-strong hover:bg-vc-panel">Current grades and reports for {kid.preferred || kid.first}</button>
          </div>)}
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
      <div className="grid grid-cols-1 gap-8 px-3 pb-8 pt-[13px] md:grid-cols-[minmax(0,1fr)_304px]">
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
            <LinkTile to="/messages" label="My Messages" icon={MailOutline} />
            <IdleTile label="Student Attendance" icon={CalendarCheck} solid />
            <IdleTile label="Update Family Profile" icon={Contact} solid />
            <IdleTile label="Email Preferences" icon={SlidersHorizontal} solid />
          </div>
          <h2 className={`mb-[11px] mt-5 ${H2}`}>School Links</h2>
          <div className="grid grid-cols-2 gap-2">
            <LinkTile to="/calendar" label="School Calendar" icon={CalendarDays} solid />
            <LinkTile to="/calendar" label="Athletic Calendar" icon={Basketball} />
            <LinkTile to="/directories" label="Student Directory" icon={BookUser} solid />
            <LinkTile to="/directories" label="Faculty/Staff Directory" icon={BookUser} solid />
          </div>
          <h2 className={`mb-[11px] mt-5 ${H2}`}>School News</h2>
          <div className="border border-vc-line bg-vc-panel py-3.5 text-center text-[15px] text-vc-gray">No articles to show</div>
        </aside>
      </div>
    </PortalShell>
  );
}
