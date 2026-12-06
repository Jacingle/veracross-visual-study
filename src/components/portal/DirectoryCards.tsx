import { PersonPhoto } from "@/components/common/PersonPhoto";
import { studentEmail, type Student, type Teacher } from "@/lib/sis-data";
import { MapIcon } from "./DirIcons";

const LINK = "text-[#4a7dd0] hover:underline";
const Lbl = ({ children }: { children: React.ReactNode }) => <span className="inline-block w-[54px] text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#aaa]">{children}</span>;
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="leading-[21px]"><Lbl>{label}</Lbl>{children}</div>;
const card = "rounded-[2px] border border-[#dbdbdb] bg-background shadow-[0_1px_2px_rgba(0,0,0,.08)]";
const name = "text-[19px] font-semibold leading-[24px] text-[#333]";
const photo = "size-[70px] shrink-0 !rounded-[3px]";

function Address({ s }: { s: Student }) {
  return (
    <div className="mt-[18px]">
      <div className="flex items-center gap-2 text-[15px] font-semibold leading-[21px] text-[#6e6e6e]">{s.address}<MapIcon className="text-[#4a7dd0]" /></div>
      <Row label="Home"><a href={`tel:${s.homePhone}`} className={`text-[15px] ${LINK}`}>{s.homePhone}</a></Row>
    </div>
  );
}
function Parents({ parents }: { parents: Student["parents"] }) {
  return (
    <div className="mt-[18px] grid grid-cols-2 gap-x-6 gap-y-4">{parents.map((p) => (
      <div key={p.name}>
        <div className="text-[15px] font-semibold leading-[21px] text-[#656479]">{p.name}</div>
        <Row label="Mobile">{p.mobile ? <a href={`tel:${p.mobile}`} className={`text-[15px] ${LINK}`}>{p.mobile}</a> : <span className="text-[15px] text-[#666]">--</span>}</Row>
        <Row label="Email">{p.email ? <a href={`mailto:${p.email}`} className={`text-[15px] ${LINK}`}>{p.email}</a> : <span className="text-[15px] text-[#666]">--</span>}</Row>
      </div>))}</div>
  );
}

/** One student in a directory: photo, grade badge, contact and address, then the parents. */
export function StudentEntry({ s }: { s: Student }) {
  const email = studentEmail(s);
  return (
    <div className={`${card} px-5 pb-8 pt-5`}>
      <div className="flex gap-5">
        <PersonPhoto personId={s.id} fit={{ w: 70, h: 70 }} squareIfMissing alt="" className={photo} />
        <div className="min-w-0 flex-1 border-b border-[#ccc] pb-5">
          <div className="flex justify-between gap-4">
            <div><div className={name}>{s.first} {s.last}</div><span className="mt-2 inline-block rounded-[2px] bg-[#6471b2] px-[6px] py-[2px] text-[9.5px] font-semibold uppercase leading-[13px] tracking-wide text-white">Grade {s.grade}</span></div>
            <div className="w-[360px] shrink-0 pt-px">
              {s.homePhone && <Row label="Mobile"><a href={`tel:${s.homePhone}`} className={`text-[15px] ${LINK}`}>{s.homePhone}</a></Row>}
              {email && <Row label="Email"><a href={`mailto:${email}`} className={`text-[15px] ${LINK}`}>{email}</a></Row>}
            </div>
          </div>
        </div>
      </div>
      <Address s={s} />
      <Parents parents={s.parents} />
    </div>
  );
}

/** A household as the directory lists it. */
export type DirHousehold = { id: string; name: string; address: string; phone: string; kids: Student[]; parents: Student["parents"]; /** Straight-line miles from the viewer's household, when known. */ miles?: number };

/** One household: the family name (and how far away it is), the address, the related students, then the parents. */
export function HouseholdEntry({ h }: { h: DirHousehold }) {
  return (
    <div className={`${card} px-5 pb-8 pt-5`}>
      <div className={name}>{h.name} Household{h.miles !== undefined && <span className="ml-1.5 text-[13px] font-semibold text-[#999]">({h.miles.toFixed(2)} miles away)</span>}</div>
      <div className="mt-1 flex items-center gap-2 text-[15px] font-semibold leading-[21px] text-[#6e6e6e]">{h.address}{h.address && <MapIcon className="text-[#4a7dd0]" />}</div>
      {h.phone && <Row label="Home"><a href={`tel:${h.phone}`} className={`text-[15px] ${LINK}`}>{h.phone}</a></Row>}
      <div className="-mx-[5px] mt-4 border-t border-[#ccc] px-[5px] pt-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#aaa]">Related students</div>
        <div className="text-[15px] leading-[24px] text-[#666]">{h.kids.map((k) => `${k.first} ${k.last} (${k.grade})`).join(", ")}</div>
      </div>
      <Parents parents={h.parents} />
    </div>
  );
}

/** One faculty or staff member: photo, title, and email. */
export function FacultyEntry({ t, jobTitle }: { t: Teacher; jobTitle?: string | undefined }) {
  return (
    <div className={`${card} flex gap-5 px-5 py-5`}>
      <PersonPhoto personId={t.id} fit={{ w: 70, h: 70 }} squareIfMissing alt="" className={photo} />
      <div className="flex min-w-0 flex-1 justify-between gap-4">
        <div className="max-w-[330px]"><div className={name}>{t.first} {t.last}</div>{(jobTitle || t.title) && <div className="mt-1 text-[14px] leading-[20px] text-[#6e6e6e]">{jobTitle || t.title}</div>}</div>
        <div className="w-[360px] shrink-0 pt-px"><Row label="Email"><a href={`mailto:${t.email}`} className={`text-[15px] ${LINK}`}>{t.email}</a></Row></div>
      </div>
    </div>
  );
}
