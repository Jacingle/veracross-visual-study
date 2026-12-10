import { Clock, Mail } from "lucide-react";
import { useState } from "react";
import type { User } from "@/lib/auth-rules";
import type { Section } from "@/lib/school-store";
import { courseTitle, today, type Student } from "@/lib/sis-data";

const SUB = ["General", "Family", "Profile Codes", "Transportation"] as const;
const label = "inline-block w-[92px] text-[12px] text-[#666]";
const value = "text-[16px] leading-[24px] text-[#222]";
const head = "text-[19px] font-light uppercase leading-6 text-[#777]";
const link = "text-[#2f72d6] hover:underline";

/** The Profile tab of the student window: contact, classification, parents, activities, and where the student is now. */
export function StudentProfileGeneral({ student, su, classes, users, onSchedule }: { student: Student; su: User | undefined; classes: Section[]; users: User[]; onSchedule: () => void }) {
  const [sub, setSub] = useState<(typeof SUB)[number]>("General");
  const advisory = classes.find((c) => c.type === "ADVISORY");
  const advisor = advisory ? users.find((u) => advisory.teacherIds.includes(u.personId)) : undefined;
  const todays = classes.filter((c) => c.days.includes(today().getDay()));
  const now = todays[0];
  const parentMail = student.parents.map((p) => p.email).filter(Boolean).join(",");
  const addr = (student.address || "").split(/,\s*/);
  const kids = su?.household ? users.filter((u) => u.role === "student" && u.household === su.household && u.personId !== student.id) : [];
  return (
    <div className="flex min-h-full flex-col">
      <div role="tablist" className="flex h-[40px] shrink-0 items-center gap-[6px] border-b border-[#e6e6e6] px-[10px]">
        {SUB.map((t) => <button key={t} role="tab" aria-selected={sub === t} type="button" onClick={() => setSub(t)} className={`rounded-[2px] px-[9px] py-[3px] text-[13px] ${sub === t ? "bg-[#41578c] font-semibold text-white" : "px-[14px] text-[#41578c] hover:underline"}`}>{t}</button>)}
      </div>
      <div className="flex-1 px-[10px] pb-4">
        {sub === "General" && <>
          <section className="border-b border-[#eee] py-[14px]">
            <h3 className={head}>Contact Information</h3>
            <div className="mt-3 grid grid-cols-[1fr_auto] gap-x-8">
              <div>
                {su?.email && <a href={`mailto:${su.email}`} className={`block text-[13px] underline ${link}`}>{su.email}</a>}
                <div className="mt-1"><span className={label}>home:</span><span className={value}>{student.homePhone || "—"}</span></div>
                <div><span className={label}>mobile:</span><span className={value}>{su?.mobile || "—"}</span></div>
                <div><span className={label}>birthday:</span><span className={value}>{su?.birthday || "—"}</span></div>
              </div>
              <div className={`${value} pt-[6px]`}>{addr.length > 1 ? <>{addr[0]}<br />{addr.slice(1).join(", ")}</> : student.address || "—"}</div>
            </div>
          </section>
          <section className="border-b border-[#eee] py-[14px]">
            <h3 className={head}>Classification</h3>
            <div className="mt-3 space-y-[10px]">
              <div><span className={`${label} w-[120px]`}>Grade:</span><span className={value}>{student.grade}</span></div>
              <div><span className={`${label} w-[120px]`}>Homeroom:</span><span className={value}>{advisory ? courseTitle(advisory) : "---"}</span></div>
              <div><span className={`${label} w-[120px]`}>Advisor:</span><span className={value}>{advisor ? `${advisor.first} ${advisor.last}` : "---"}</span></div>
            </div>
          </section>
          <section className="border-b border-[#eee] py-[14px]">
            <h3 className={`${head} flex items-center gap-3`}>Parents {parentMail && <a href={`mailto:${parentMail}`} className={`flex items-center gap-1 text-[15px] normal-case ${link}`}><Mail className="size-[16px]" strokeWidth={1.5} />Email Parents</a>}</h3>
            <div className="mt-3 grid grid-cols-2 gap-x-8 gap-y-4">
              {student.parents.map((p) => (
                <div key={p.name}>
                  <div className="text-[17px] font-bold leading-6 text-[#222]">{p.name}</div>
                  {p.email && <a href={`mailto:${p.email}`} className={`block text-[13px] underline ${link}`}>{p.email}</a>}
                  <div className="mt-1"><span className={label}>Home:</span><span className={value}>{student.homePhone || "—"}</span></div>
                  <div><span className={label}>Mobile:</span><span className={value}>{p.mobile || "—"}</span></div>
                </div>))}
              {!student.parents.length && <p className="text-[14px] text-[#888]">No parents on file.</p>}
            </div>
          </section>
          <section className="py-[14px]"><h3 className={head}>Activities</h3><p className={`${value} mt-2`}>None</p></section>
        </>}
        {sub === "Family" && <section className="py-[14px]"><h3 className={head}>Household</h3>
          {student.household || kids.length ? <ul className="mt-3 space-y-1">{kids.map((k) => <li key={k.personId} className={value}>{k.first} {k.last} <span className="text-[13px] text-[#777]">(Grade {k.grade ?? "—"})</span></li>)}{!kids.length && <li className="text-[14px] text-[#888]">No other students in this household.</li>}</ul> : <p className="mt-3 text-[14px] text-[#888]">No household on file.</p>}</section>}
        {sub === "Profile Codes" && <section className="py-[14px]"><h3 className={head}>Profile Codes</h3><p className="mt-3 text-[14px] text-[#888]">None on file.</p></section>}
        {sub === "Transportation" && <section className="py-[14px]"><h3 className={head}>Transportation</h3><p className="mt-3 text-[14px] text-[#888]">None on file.</p></section>}
      </div>
      <div className="flex shrink-0 items-center justify-between border-t-[3px] border-t-[#e8a33a] bg-[#f0f0f0] px-[10px] py-[8px]">
        <div><div className="flex items-center gap-1.5 text-[12px] font-bold uppercase text-[#222]"><Clock className="size-[14px] text-[#e8a33a]" />Current Location</div><div className="text-[15px] leading-5 text-[#333]">{now ? `${now.block}: ${courseTitle(now)}, Room ${now.room}` : "FREE, no more classes"}</div></div>
        <button type="button" onClick={onSchedule} className="h-[32px] border border-[#ddd] bg-background px-4 text-[13px] font-semibold text-[#333] hover:bg-[#fafafa]">View Schedule</button>
      </div>
    </div>
  );
}
