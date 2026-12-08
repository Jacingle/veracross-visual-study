import { PersonPhoto } from "@/components/common/PersonPhoto";
import { type Student, studentEmail } from "@/lib/sis-data";

/** One line of contact information: a small gray label and a blue link (nothing is shown when there is no value). */
function Line({ label, href, value }: { label: string; href: string; value: string }) {
  if (!value.trim()) return null;
  return <div className="flex items-baseline text-[18px] leading-[26.5px]"><span className="w-[58px] shrink-0 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#9a9a9a]">{label}</span><a href={href} className="min-w-0 truncate text-vc-site-blue">{value}</a></div>;
}

type Parent = Student["parents"][number];
const ParentBlock = ({ p, first }: { p: Parent; first?: boolean }) => (
  <div className={first ? "" : "mt-[9px]"}>
    <div className="text-[18px] font-semibold leading-[26.5px] text-[#5a5a74]">{p.name}</div>
    <Line label="MOBILE" href={`tel:${p.mobile}`} value={p.mobile} />
    <Line label="EMAIL" href={`mailto:${p.email}`} value={p.email} />
  </div>
);

/**
 * A class directory card, as the class website shows it: photo, name, grade and the student's email; then the family. With two or more
 * parents the first is listed above a dotted line, and the home address, home phone and the other parents follow it.
 */
export function StudentCard({ s }: { s: Student }) {
  const email = studentEmail(s);
  const [first, ...rest] = s.parents;
  const split = s.parents.length > 1 && !!first;
  const home = (s.address.trim() || s.homePhone.trim()) && (
    <div>
      {s.address.trim() && <div className="text-[18px] font-semibold leading-[26.5px] text-[#6a6a6a]">{s.address}</div>}
      <Line label="HOME" href={`tel:${s.homePhone}`} value={s.homePhone} />
    </div>
  );
  return (
    <div className="rounded-[3px] border border-[#dcdcdc] bg-background px-[23px] pb-[18px] pt-[23px]">
      <div className="flex">
        <PersonPhoto personId={s.id} className="size-[80px] shrink-0 object-cover" />
        <div className="ml-[17.8px] flex h-[80px] min-w-0 flex-1 border-b border-[#bdbdbd] pl-[4.5px]">
          <div className="w-[247px] shrink-0">
            <div className="text-[22px] font-semibold leading-[30px] text-[#2f2f2f]">{s.first} {s.last}</div>
            <span className="mt-[5px] inline-block rounded-[3px] bg-[#5a69b3] px-[7px] py-[5px] text-[12.5px] font-semibold uppercase leading-[13px] text-white">Grade {s.grade}</span>
          </div>
          <div className="pt-[2px]"><Line label="EMAIL" href={`mailto:${email}`} value={email} /></div>
        </div>
      </div>
      <div className="mt-[46px]">
        {split ? <>
          <ParentBlock p={first} first />
          <div className="my-[32px] border-t-2 border-dotted border-[#cfcfcf]" />
          {home}
          <div className="mt-[9px]">{rest.map((p, i) => <ParentBlock key={p.name} p={p} first={i === 0} />)}</div>
        </> : <>
          {home}
          <div className="mt-[9px]">{s.parents.map((p, i) => <ParentBlock key={p.name} p={p} first={i === 0} />)}</div>
        </>}
      </div>
    </div>
  );
}
