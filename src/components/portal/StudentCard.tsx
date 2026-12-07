import { PersonPhoto } from "@/components/common/PersonPhoto";
import { type Student, studentEmail } from "@/lib/sis-data";

/** One line of contact information: a small gray label and a blue link (nothing is shown when there is no value). */
function Line({ label, href, value }: { label: string; href: string; value: string }) {
  if (!value.trim()) return null;
  return <div className="flex items-baseline gap-3 text-[15.5px] leading-[26px]"><span className="w-[58px] shrink-0 text-[11.5px] font-semibold tracking-wider text-vc-gray">{label}</span><a href={href} className="min-w-0 truncate text-vc-link-strong">{value}</a></div>;
}

/** A class directory card: photo, name and grade, the student's email, then home address and phone, then each parent. */
export function StudentCard({ s }: { s: Student }) {
  const email = studentEmail(s);
  return (
    <div className="border border-vc-line bg-background px-[19px] pb-[19px] pt-[17px] shadow-[0_1px_2px_rgba(0,0,0,.12)]">
      <div className="flex gap-4">
        <PersonPhoto personId={s.id} className="size-[66px] shrink-0 object-cover" />
        <div className="min-w-0 flex-1 border-b border-vc-line pb-[15px]">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div>
              <div className="text-[21px] font-semibold leading-[27px] text-[#4b4b63]">{s.first} {s.last}</div>
              <span className="mt-1.5 inline-block rounded-[3px] bg-[#5b6dbb] px-2 py-[3px] text-[11.5px] font-semibold uppercase leading-none text-white">Grade {s.grade}</span>
            </div>
            <div className="pt-0.5"><Line label="EMAIL" href={`mailto:${email}`} value={email} /></div>
          </div>
        </div>
      </div>
      {s.address.trim() && <div className="mt-[18px] text-[17px] font-semibold leading-6 text-[#5c5c70]">{s.address}</div>}
      <Line label="HOME" href={`tel:${s.homePhone}`} value={s.homePhone} />
      {s.parents.length > 0 && <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">{s.parents.map((p) => (
        <div key={p.name}><div className="text-[17px] font-semibold leading-6 text-[#5c5c70]">{p.name}</div>
          <Line label="MOBILE" href={`tel:${p.mobile}`} value={p.mobile} />
          <Line label="EMAIL" href={`mailto:${p.email}`} value={p.email} /></div>))}</div>}
    </div>
  );
}
