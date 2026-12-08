import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { hasRole } from "@/lib/auth-rules";
import { z } from "zod";
import { FacultyEntry, HouseholdEntry, StudentEntry, type DirHousehold } from "@/components/portal/DirectoryCards";
import { FacultyIcon, HouseholdsIcon, StudentsIcon } from "@/components/portal/DirIcons";
import { PortalShell } from "@/components/portal/PortalShell";
import { pageHead } from "@/lib/head";
import { fullAddress, nearbyHouseholds } from "@/lib/households";
import { useSchool } from "@/lib/school-store";
import { EXTRA, STUDENTS, TEACHERS, type Student } from "@/lib/sis-data";

const PAGE = 20;
const BLUE = "text-[#4a7dd0]";
const S = z.object({
  type: z.enum(["students", "households", "faculty"]).optional(), cat: z.string().optional(), dir: z.string().optional(),
  first: z.string().optional(), last: z.string().optional(), city: z.string().optional(), postal: z.string().optional(),
  loc: z.string().optional(), grade: z.coerce.number().optional(), homeroom: z.string().optional(),
});
export const Route = createFileRoute("/directories")({
  validateSearch: S,
  head: () => pageHead("Directories", "Search the student, household and faculty/staff directories."),
  component: Dir,
});

/** Grade levels the directories are split by, as Veracross lists them. */
const GRADES: { n: number; label: string }[] = [{ n: -1, label: "Pre-School" }, { n: 0, label: "Kindergarten" }, ...Array.from({ length: 12 }, (_, i) => ({ n: i + 1, label: `Grade ${i + 1}` }))];
const LOCATIONS = [["lower", "Lower School", (g: number) => g <= 5], ["middle", "Middle School", (g: number) => g >= 6 && g <= 8], ["upper", "Upper School", (g: number) => g >= 9]] as const;
const TYPE_NAME = { students: "Students", households: "Households", faculty: "Faculty & Staff" } as const;
const HOME_TITLE = { students: "Student Directories", households: "Household Directories", faculty: "Faculty & Staff Directories" } as const;

const field = "h-[34px] w-full rounded-none border border-[#ccc] bg-background px-[11px] text-[15px] text-[#333] outline-none placeholder:text-[#757575] focus:border-[#5daef8]";
function Sel({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} appearance-none pr-8 ${value ? "" : "text-[#757575]"}`}>{children}</select>
      <svg aria-hidden className="pointer-events-none absolute right-[11px] top-1/2 -translate-y-1/2" width="9" height="14" viewBox="0 0 9 14"><path d="M4.5 0 9 5.5H0zM4.5 14 0 8.5h9z" fill="#333" /></svg>
    </div>
  );
}
const Heading = ({ children, left = false }: { children: React.ReactNode; left?: boolean }) => <h2 className={`mb-[14px] mt-9 text-[24px] font-normal leading-8 text-[#666] ${left ? "" : "text-center"}`}>{children}</h2>;
/** A directory in a list: small caps label, blue name, and its type. */
function DirRow({ label, name, type, onOpen }: { label: string; name: string; type: string; onOpen: () => void }) {
  return (
    <div className="grid grid-cols-[472px_minmax(0,1fr)] border-b border-[#eee] border-l-4 border-l-[#4a7dd0] bg-[#fcfcfc] py-[12px] pl-6 shadow-[0_1px_2px_rgba(0,0,0,.05)]">
      <div><div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#aaa]">{label}</div><button type="button" onClick={onOpen} className={`text-[19px] leading-[28px] ${BLUE} hover:underline`}>{name}</button></div>
      <div><div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#aaa]">Type</div><div className="text-[19px] leading-[28px] text-[#666]">{type}</div></div>
    </div>
  );
}

function Dir() {
  const { users, sections, households: homes = [], user: me } = useSchool();
  const sp = Route.useSearch();
  const { type = "students", cat, dir, first = "", last = "", city = "", postal = "", loc = "", grade, homeroom = "" } = sp;
  const nav = useNavigate({ from: "/directories" });
  const [f, setF] = useState({ first, last, city, postal, loc, grade: grade === undefined ? "" : String(grade), homeroom });
  const [shown, setShown] = useState(PAGE);
  // The form follows the address bar: a new tab, directory or Back button starts from what the URL says.
  useEffect(() => { setF({ first, last, city, postal, loc, grade: grade === undefined ? "" : String(grade), homeroom }); setShown(PAGE); }, [type, cat, dir, first, last, city, postal, loc, grade, homeroom]);
  const has = (v: string, q: string) => v.toLowerCase().includes(q.toLowerCase());
  const filtering = Boolean(first || last || city || postal || loc || grade !== undefined || homeroom);

  const advisories = sections.filter((s) => s.type === "ADVISORY");
  const gradeDir = /^grade-(-?\d+)$/.exec(dir ?? "")?.[1];
  const wanted = gradeDir !== undefined ? Number(gradeDir) : grade;
  const students = useMemo(() => {
    const room = advisories.find((a) => a.id === homeroom);
    const where = LOCATIONS.find((l) => l[0] === loc);
    return [...STUDENTS, ...EXTRA.students]
      .filter((s) => users.some((u) => u.personId === s.id && u.active) && has(s.first, first) && has(s.last, last) && has(s.address, city) && has(s.address, postal) && (wanted === undefined || s.grade === wanted) && (!where || where[2](s.grade)) && (!room || room.studentIds.includes(s.id)))
      .sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, sections, first, last, city, postal, loc, wanted, homeroom]);
  // Households come from the household records; students without one are still grouped by family name and address.
  const households = useMemo<DirHousehold[]>(() => {
    const m = new Map<string, Student[]>();
    for (const s of students) { const k = s.household ?? `${s.last}|${s.address}`; m.set(k, [...(m.get(k) ?? []), s]); }
    return [...m.entries()].map(([k, kids]) => {
      const home = homes.find((h) => h.id === k);
      // Everyone who lives there plus every child's listed parents, each once.
      const lived = home ? users.filter((p) => hasRole(p, "parent") && p.active && p.household === home.id).map((p) => ({ name: `${p.first} ${p.last}`, mobile: p.mobile ?? "", email: p.email })) : [];
      const parents = [...lived, ...kids.flatMap((s) => s.parents)].filter((p, i, all) => all.findIndex((q) => q.name === p.name && q.email === p.email) === i);
      return { id: home?.id ?? k, name: home?.name ?? kids[0]!.last, address: home ? fullAddress(home) : kids[0]!.address, phone: home?.phone ?? kids[0]!.homePhone, kids, parents };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [students, homes, users]);
  // "Nearby": households within 10 miles of the viewer's own, nearest first. Without a map position for theirs, everyone is listed.
  const myHome = homes.find((h) => h.id === me?.household);
  const near = useMemo(() => nearbyHouseholds(homes, myHome, 10), [homes, myHome]);
  const nearList = useMemo(() => (near ? near.flatMap((n) => { const h = households.find((x) => x.id === n.household.id); return h ? [{ ...h, miles: n.miles }] : []; }) : null), [near, households]);
  const nearby = dir === "nearby" && type === "households";
  const faculty = [...TEACHERS, ...EXTRA.teachers].filter((t) => users.some((u) => u.personId === t.id && u.active) && has(t.first, first) && has(t.last, last)).sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first));

  const go = (next: Record<string, unknown>) => { setShown(PAGE); void nav({ search: next as never }); };
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    go({ type, ...(dir && { dir }), ...(f.first && { first: f.first }), ...(f.last && { last: f.last }), ...(f.city && { city: f.city }), ...(f.postal && { postal: f.postal }), ...(f.loc && { loc: f.loc }), ...(f.grade && { grade: Number(f.grade) }), ...(f.homeroom && { homeroom: f.homeroom }) });
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const btn = "h-[35px] w-full rounded-[3px] border border-[#0071bd] bg-gradient-to-b from-[#38afff] to-[#0071bd] text-[15px] font-semibold text-white [text-shadow:0_-1px_#004370] hover:brightness-105";
  const clearBtn = "h-[35px] w-full rounded-[3px] border border-[#c63736] bg-gradient-to-b from-[#d87474] to-[#c63736] text-[15px] font-semibold text-white [text-shadow:0_-1px_maroon] hover:brightness-105";
  const clear = () => { setF({ first: "", last: "", city: "", postal: "", loc: "", grade: "", homeroom: "" }); go({ type, ...(dir && { dir }), ...(cat && { cat }) }); };
  const Clear = (span: string) => filtering ? <button type="button" onClick={clear} className={`${clearBtn} ${span}`}>Clear</button> : null;

  const Form = (
    <form onSubmit={search} className="mx-[34px] grid grid-cols-12 gap-x-2 gap-y-[9px] pt-[22px]">
      <input aria-label="First name" placeholder="Search by First Name" value={f.first} onChange={set("first")} maxLength={40} className={`${field} col-span-4`} />
      <input aria-label="Last name" placeholder="Search by Last Name" value={f.last} onChange={set("last")} maxLength={40} className={`${field} col-span-4`} />
      {type === "faculty" ? <><button className={`${btn} ${filtering ? "col-span-2" : "col-span-4"}`}>Search</button>{Clear("col-span-2")}</> : <input aria-label="City" placeholder="Search by City" value={f.city} onChange={set("city")} maxLength={40} className={`${field} col-span-3`} />}
      {type !== "faculty" && <>
        <div className="col-span-3 col-start-1"><Sel label="Location" value={f.loc} onChange={(v) => setF({ ...f, loc: v })}><option value="">Filter by Location</option>{LOCATIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Sel></div>
        <input aria-label="Postal code" placeholder="Search by Postal Code" value={f.postal} onChange={set("postal")} maxLength={12} className={`${field} col-span-3`} />
        {type === "students" ? <>
          <div className="col-span-3"><Sel label="Grade level" value={f.grade} onChange={(v) => setF({ ...f, grade: v })}><option value="">Filter by Grade Level</option>{GRADES.map((g) => <option key={g.n} value={g.n}>{g.label}</option>)}</Sel></div>
          <div className="col-span-3"><Sel label="Homeroom" value={f.homeroom} onChange={(v) => setF({ ...f, homeroom: v })}><option value="">Filter by Homeroom</option>{advisories.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Sel></div>
          <button className={`${btn} ${filtering ? "col-span-6" : "col-span-12"}`}>Search</button>{Clear("col-span-6")}</>
          : <><button className={`${btn} ${filtering ? "col-span-3" : "col-span-6"}`}>Search</button>{Clear("col-span-3")}</>}
      </>}
    </form>
  );
  const Divider = <div className="mx-[16px] mt-[20px] border-t border-[#eee]" />;

  // What this screen is: the homepage, a category of directories, or the people in one directory.
  const view = cat ? "category" : dir || filtering ? "list" : "home";
  const gradeLabel = GRADES.find((g) => String(g.n) === gradeDir)?.label;
  const listName = dir === "nearby" ? "Nearby Student Households (< 10mi)" : gradeLabel ? `${TYPE_NAME[type === "faculty" ? "students" : type]} (${gradeLabel})` : dir === "all" ? (type === "students" ? "All Students" : type === "households" ? "All Student Households" : "All Faculty & Staff") : "Search Results";
  const eyebrow = view === "home" ? "Directory Homepage" : view === "category" ? "Directory Category" : "Directory";
  const title = view === "home" ? HOME_TITLE[type] : view === "category" ? `${TYPE_NAME[type === "faculty" ? "students" : type]} by Grade Level` : listName;

  const items = type === "faculty" ? faculty : type === "households" ? (nearby && nearList ? nearList : households) : students;
  const lastOf = (x: unknown) => (type === "faculty" ? (x as (typeof faculty)[number]).last : type === "households" ? (x as DirHousehold).name : (x as Student).last);
  const visible = items.slice(0, shown);
  const groups: { letter: string; rows: unknown[] }[] = [];
  for (const x of visible) { const L = nearby && nearList ? "" : (lastOf(x)[0] ?? "#").toUpperCase(); const g = groups[groups.length - 1]; if (g && g.letter === L) g.rows.push(x); else groups.push({ letter: L, rows: [x] }); }

  return (
    <PortalShell maxWidth={1000}>
      <div className="flex items-stretch justify-between border-b border-[#ddd] bg-[#f5f5f5]">
        <div className="py-[15px] pl-8"><div className="text-[12px] font-semibold uppercase leading-4 tracking-[0.06em] text-[#777]">{eyebrow}</div><div className="text-[23px] leading-8 text-[#222]">{title}</div></div>
        <div role="tablist" className="flex">{(["students", "households", "faculty"] as const).map((t) => {
          const Icon = t === "students" ? StudentsIcon : t === "households" ? HouseholdsIcon : FacultyIcon; const on = type === t;
          return <button key={t} role="tab" aria-selected={on} type="button" onClick={() => go({ type: t })} className={`flex w-[125px] flex-col items-center justify-center gap-[7px] border-l border-[#ddd] pt-[2px] text-[14px] ${on ? "-mb-px bg-background text-[#5daef8]" : "text-[#555] hover:bg-[#eee]"}`}><Icon />{TYPE_NAME[t]}</button>;
        })}</div>
      </div>

      {view !== "category" && Form}
      {view !== "category" && Divider}

      {view === "home" && (
        <div className="px-[34px] pb-[50px]">
          <Heading>General Directories</Heading>
          <div className="space-y-px">
            <DirRow label="General" name={type === "students" ? "All Students" : type === "households" ? "All Student Households" : "All Faculty & Staff"} type={TYPE_NAME[type]} onOpen={() => go({ type, dir: "all" })} />
            {type === "households" && <DirRow label="General" name="Nearby Student Households (< 10mi)" type="Households" onOpen={() => go({ type, dir: "nearby" })} />}
          </div>
          {type !== "faculty" && <>
            <Heading>Browse Categories</Heading>
            <button type="button" onClick={() => go({ type, cat: "grade" })} className="mx-auto block w-[305px] bg-[#f3f3f3] px-4 py-[18px] text-center hover:bg-[#eee]"><span className="block text-[19px] leading-7 text-[#333]">{TYPE_NAME[type]} by Grade Level</span><span className="mt-1 block text-[14px] tracking-[0.05em] text-[#888]">{GRADES.length} Directories</span></button></>}
        </div>
      )}

      {view === "category" && (
        <div className="px-[34px] pb-[50px] pt-1">
          <Heading left>Directories</Heading>
          <div className="space-y-px">{GRADES.map((g) => <DirRow key={g.n} label={`${TYPE_NAME[type === "faculty" ? "students" : type]} by Grade Level`} name={`${TYPE_NAME[type === "faculty" ? "students" : type]} (${g.label})`} type={TYPE_NAME[type]} onOpen={() => go({ type, dir: `grade-${g.n}` })} />)}</div>
        </div>
      )}

      {view === "list" && (
        <div className="px-[34px] pb-[60px] pt-[30px]">
          {nearby && !nearList && <p className="mb-4 text-[14px] text-[#888]">Distances need a map position for your household, so every household is listed.</p>}
          {groups.map((g, i) => (
            <div key={g.letter} className={`grid ${g.letter ? "grid-cols-[156px_minmax(0,1fr)]" : ""} ${i ? "mt-6 border-t border-[#eee] pt-[26px]" : ""}`}>
              {g.letter && <div className="text-[46px] font-semibold leading-[52px] text-[#666]">{g.letter}</div>}
              <div className="space-y-[21px]">{g.rows.map((x) => type === "faculty" ? <FacultyEntry key={(x as (typeof faculty)[number]).id} t={x as (typeof faculty)[number]} jobTitle={users.find((u) => u.personId === (x as (typeof faculty)[number]).id)?.jobTitle ?? ""} />
                : type === "households" ? <HouseholdEntry key={(x as DirHousehold).id} h={x as DirHousehold} />
                : <StudentEntry key={(x as Student).id} s={x as Student} />)}</div>
            </div>))}
          {!items.length && <p className="py-10 text-center text-[16px] text-[#888]">No matches.</p>}
          {shown < items.length && <div className="mt-8 border-t border-[#eee] pt-[18px] text-center"><button type="button" onClick={() => setShown(shown + PAGE)} className="h-[35px] w-[200px] rounded-[3px] border border-[#ccc] bg-gradient-to-b from-white to-[#ebebeb] text-[16px] font-semibold text-[#333] shadow-sm hover:to-[#e2e2e2]">Load More</button></div>}
        </div>
      )}
    </PortalShell>
  );
}
