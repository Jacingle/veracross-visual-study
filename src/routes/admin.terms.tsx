import { createFileRoute, Link } from '@tanstack/react-router';
import { format, parseISO } from 'date-fns';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AxiomShell } from '@/components/admin/AxiomShell';
import { AxFooter } from '@/components/admin/AxiomDetail';
import { DateField } from '@/components/common/DateField';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/head';
import { useSchool } from '@/lib/school-store';
import { currentYearId, defaultYearDef, schoolYears, validateYearDef, yearDef, type TermStructure, type YearDef } from '@/lib/terms';
export const Route = createFileRoute('/admin/terms')({ head: () => pageHead('Cedar Ridge · School Years & Terms', 'Set up school years, their terms and dates, and review classes by school year.'), component: Terms });

function Terms() {
 const { sections, update, schoolYears: saved } = useSchool();
 void saved;
 const years = schoolYears();
 const [yearId, setYearId] = useState(currentYearId(years));
 const year = years.find((y) => y.id === yearId) ?? years[0];
 if (!year) return null;
 const def = yearDef(Number(year.id));
 const used = sections.filter((c) => c.terms.some((t) => t.startsWith(`${year.id}-`))).length;
 const store = (next: YearDef) => update((s) => ({ ...s, schoolYears: [...(s.schoolYears ?? []).filter((y) => y.id !== next.id), next].sort((a, b) => a.id.localeCompare(b.id)) }));
 const setDate = (termId: string, key: 'start' | 'mid' | 'end', v: string | undefined) => {
  if (!v) return;
  const next = { ...def, terms: def.terms.map((t) => (t.id === termId ? { ...t, [key]: v } : t)) };
  const error = validateYearDef(next);
  if (error) { toast.error(error); return; }
  store(next); toast.success('Term dates saved');
 };
 const setStructure = (structure: TermStructure) => {
  if (structure === def.structure) return;
  if (used) { toast.error(`${used} class${used === 1 ? ' uses' : 'es use'} this year's terms. Move or delete them before changing between semesters and trimesters.`); return; }
  store(defaultYearDef(Number(year.id), structure));
 };
 const addYear = () => { const next = Number(years[years.length - 1]!.id) + 1; store(defaultYearDef(next)); setYearId(String(next)); toast.success(`School year ${next}-${String((next + 1) % 100).padStart(2, '0')} added`); };
 const dateCell = (termId: string, key: 'start' | 'mid' | 'end', value: string) => <DateField label={`${termId} ${key} date`} value={value} onChange={(v) => setDate(termId, key, v)} className="h-8 min-w-[150px] border border-vc-line bg-background px-2 text-[14px]" />;
 return <AxiomShell title="School Years & Terms"><div className="grid gap-3 lg:grid-cols-[180px_minmax(0,1fr)]">
 <aside className="border border-vc-line bg-background"><h2 className="border-b border-vc-line bg-ax-head px-3 py-2 font-semibold">SCHOOL YEARS</h2>{years.map((y) => <Button key={y.id} variant="ghost" onClick={() => setYearId(y.id)} className={`h-9 w-full justify-start rounded-none ${year.id === y.id ? 'border-l-4 border-vc-link bg-vc-select' : ''}`}>{y.label}{y.id === currentYearId(years) && <span className="ml-auto text-[11px] text-muted-foreground">Current</span>}</Button>)}
  <Button variant="ghost" onClick={addYear} className="h-9 w-full justify-start gap-1 rounded-none border-t border-vc-line text-vc-link-strong"><Plus className="size-4" />Add school year</Button></aside>
 <section className="min-w-0 border border-vc-line bg-background"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-vc-line px-4 py-3"><h2 className="text-[21px] font-light">SCHOOL YEAR: {year.label}</h2>
  <div className="flex items-center gap-3"><label className="flex items-center gap-2 text-[14px]">Terms are<select aria-label="Term structure" value={def.structure} onChange={(e) => setStructure(e.target.value as TermStructure)} className="h-8 border border-vc-line bg-background px-2"><option value="semesters">Semesters</option><option value="trimesters">Trimesters</option></select></label><Button asChild variant="outline" size="sm"><Link to="/admin/courses">Review Classes</Link></Button></div></div>
 <h3 className="border-b border-vc-line bg-ax-head px-3 py-2 font-semibold">Terms</h3><div className="overflow-x-auto"><table className="admin-grid w-full min-w-[720px]"><thead><tr><th>Term ID</th><th>Description</th><th>Start Date</th><th>Mid-Term (Progress Report)</th><th>End Date</th><th>Classes</th></tr></thead><tbody>{def.terms.map((t) => <tr key={t.id}><td>{t.id}</td><td>{t.label}</td><td>{dateCell(t.id, 'start', t.start)}</td><td>{dateCell(t.id, 'mid', t.mid)}</td><td>{dateCell(t.id, 'end', t.end)}</td><td>{sections.filter((c) => c.terms.includes(t.id)).length}</td></tr>)}</tbody></table></div><AxFooter count={def.terms.length} />
 <p className="border-t border-vc-line px-4 py-2 text-[13px] text-muted-foreground">Classes, schedules and attendance follow these dates: a class is current, future or past by the dates of its terms.</p>
 <h3 className="border-y border-vc-line bg-ax-head px-3 py-2 font-semibold">Grading Periods</h3><div className="overflow-x-auto"><table className="admin-grid w-full min-w-[560px]"><thead><tr><th>Period ID</th><th>Description</th><th>Term</th><th>Reporting Date</th></tr></thead><tbody>{def.terms.flatMap((t) => [{ id: `${t.id}-M`, label: `Mid-${t.label}`, date: t.mid, term: t.label }, { id: t.id, label: t.label, date: t.end, term: t.label }]).map((g) => <tr key={g.id}><td>{g.id}</td><td>{g.label}</td><td>{g.term}</td><td>{format(parseISO(g.date), 'MMM d, yyyy')}</td></tr>)}</tbody></table></div><AxFooter count={def.terms.length * 2} /></section></div></AxiomShell>;
}
