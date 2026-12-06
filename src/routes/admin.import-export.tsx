import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Download, FileUp, XCircle } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AxiomShell } from "@/components/admin/AxiomShell";
import { CatalogPanel } from "@/components/admin/CatalogPanel";
import { AxGroup, axSelect } from "@/components/admin/ax";
import { Button } from "@/components/ui/button";
import { catalogCounts, clearCatalog } from "@/lib/clear-catalog";
import { downloadCsv } from "@/lib/admin-tools";
import {
  applyClasses, applyCourses, applyHouseholds, applyUsers, autoMap, classesRows, coursesRows, FIELDS, householdsRows, KIND_LABEL, mappingProblem, parseCsv, planClasses, planCourses, planHouseholds, planUsers, templateRows, usersRows,
  type Kind, type Mapping, type Plan,
} from "@/lib/import-export";
import { pageHead } from "@/lib/head";
import { linkHouseholds } from "@/lib/households";
import { BLANK_SITE, useSchool } from "@/lib/school-store";

export const Route = createFileRoute("/admin/import-export")({
  head: () => pageHead("Axiom · Import & Export Data", "Export users, courses and classes to CSV, or import them from a CSV file after reviewing every change."),
  component: ImportExport,
});

const MAX_ROWS = 5000;
const KINDS: Kind[] = ["users", "households", "courses", "classes"];
const BLURB: Record<Kind, string> = {
  users: "People and their accounts (students, parents, faculty, administrators). Existing people are matched by username. A Household column puts them in a household.",
  households: "Family homes: name, address, home phone, and which students and parents live there. Import users first, then list their usernames.",
  courses: "The course catalog. Existing courses are matched by course number.",
  classes: "Scheduled classes with faculty, students, terms, block and room. Import users and courses first.",
};
type AnyPlan = Plan<unknown>;
const stamp = () => new Date().toISOString().slice(0, 10);
const badge = { add: "bg-vc-success/15 text-vc-success", update: "bg-vc-select text-vc-link-strong", unchanged: "bg-vc-panel text-muted-foreground", error: "bg-destructive/10 text-destructive" } as const;
const badgeText = { add: "New", update: "Update", unchanged: "No change", error: "Error" } as const;

function ImportExport() {
  const { users, courses, sections, courseFlags, households = [], update } = useSchool();
  const [kind, setKind] = useState<Kind>("users");
  const [step, setStep] = useState<"upload" | "match" | "review" | "done">("upload");
  const [file, setFile] = useState<{ name: string; table: string[][] } | null>(null);
  const [mapping, setMapping] = useState<Mapping>([]);
  const [problemsOnly, setProblemsOnly] = useState(false);
  const [done, setDone] = useState<{ add: number; update: number; skipped: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [clearing, setClearing] = useState(false);
  const [typed, setTyped] = useState("");
  const counts: Record<Kind, number> = { users: users.length, households: households.length, courses: courses.length, classes: sections.length };

  const exportKind = (k: Kind) => downloadCsv(`${k}-${stamp()}.csv`, k === "users" ? usersRows(users, households) : k === "households" ? householdsRows(households, users) : k === "courses" ? coursesRows(courses) : classesRows(sections, users));
  const reset = () => { setStep("upload"); setFile(null); setMapping([]); setDone(null); setProblemsOnly(false); if (input.current) input.current.value = ""; };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast.error("That file is over 5 MB. Split it into smaller files."); return; }
    const table = parseCsv(await f.text());
    if (table.length < 2) { toast.error("The file needs a header row and at least one row of data."); return; }
    if (table.length - 1 > MAX_ROWS) { toast.error(`Import up to ${MAX_ROWS.toLocaleString()} rows at a time.`); return; }
    setFile({ name: f.name, table }); setMapping(autoMap(kind, table[0]!)); setStep("match");
  };

  const plan = useMemo<AnyPlan | null>(() => {
    if (step !== "review" || !file) return null;
    const newId = () => crypto.randomUUID().slice(0, 8);
    if (kind === "users") return planUsers(file.table, mapping, users, newId, households) as AnyPlan;
    if (kind === "households") return planHouseholds(file.table, mapping, { households, users }) as AnyPlan;
    if (kind === "courses") return planCourses(file.table, mapping, courses) as AnyPlan;
    return planClasses(file.table, mapping, { sections, courses, users }) as AnyPlan;
  }, [step, file, kind, mapping, users, households, courses, sections]);

  const problem = file ? mappingProblem(kind, mapping) : null;
  const setMap = (col: number, key: string) => setMapping((m) => m.map((x, i) => (i === col ? (key || null) : x === key && key ? null : x)));
  const ready = plan ? plan.counts.add + plan.counts.update : 0;

  const runImport = () => {
    if (!plan || !ready) return;
    if (kind === "users") update((s) => ({ ...s, users: linkHouseholds(applyUsers(s.users, plan as never)) }));
    else if (kind === "households") update((s) => ({ ...s, ...applyHouseholds({ households: s.households ?? [], users: s.users }, plan as never) }));
    else if (kind === "courses") update((s) => ({ ...s, courses: applyCourses(s.courses, plan as never) }));
    else update((s) => ({ ...s, ...applyClasses(s.sections, s.courseFlags, plan as never, BLANK_SITE) }));
    setDone({ add: plan.counts.add, update: plan.counts.update, skipped: plan.counts.error });
    setStep("done");
    toast.success(`${ready} ${KIND_LABEL[kind].toLowerCase()} imported`);
  };

  const shown = plan ? plan.rows.filter((r) => !problemsOnly || r.action === "error" || r.warnings.length > 0) : [];
  const steps = [["upload", "1. Upload"], ["match", "2. Match columns"], ["review", "3. Review"], ["done", "4. Done"]] as const;

  return (
    <AxiomShell title="Import & Export Data">
      <div className="space-y-5 p-3 text-[13px]">
        <AxGroup title="Export">
          <p className="text-muted-foreground">Download your records as CSV files. Exports use the same columns the importer reads, so you can edit a file and import it back. Passwords are never exported.</p>
          <table className="admin-grid w-full max-w-[760px]">
            <thead><tr><th>Data</th><th>Records</th><th /></tr></thead>
            <tbody>{KINDS.map((k) => (
              <tr key={k}><td><div className="font-semibold">{KIND_LABEL[k]}</div><div className="text-[12px] text-muted-foreground">{BLURB[k]}</div></td><td>{counts[k]}</td>
                <td className="whitespace-nowrap text-right">
                  <Button size="sm" variant="outline" onClick={() => exportKind(k)}><Download className="mr-1.5 size-3.5" />Export CSV</Button>{" "}
                  <Button size="sm" variant="ghost" onClick={() => downloadCsv(`${k}-template.csv`, templateRows(k))}>Blank template</Button></td></tr>))}</tbody>
          </table>
        </AxGroup>

        <AxGroup title="Import">
          <ol className="flex flex-wrap gap-x-5 gap-y-1 text-[12px]">{steps.map(([id, label]) => <li key={id} className={step === id ? "font-semibold text-vc-link-strong" : "text-muted-foreground"}>{label}</li>)}</ol>

          {step === "upload" && (
            <div className="space-y-3">
              <label className="block max-w-[320px]"><span className="text-[11px] uppercase text-muted-foreground">What are you importing?</span>
                <select className={axSelect} value={kind} onChange={(e) => setKind(e.target.value as Kind)}>{KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></label>
              <p className="max-w-[640px] text-muted-foreground">{BLURB[kind]} Only include the columns you want. Existing records are updated with the values you give, empty cells leave what is already there, and nothing changes until you review and confirm.</p>
              <div className="max-w-[760px] overflow-x-auto border border-vc-line">
                <table className="admin-grid w-full"><thead><tr><th>Column</th><th>Notes</th></tr></thead>
                  <tbody>{FIELDS[kind].map((f) => <tr key={f.key}><td className="whitespace-nowrap font-semibold">{f.label}</td><td className="text-muted-foreground">{f.note || "Optional."}</td></tr>)}</tbody></table>
              </div>
              <input ref={input} type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
              <Button onClick={() => input.current?.click()}><FileUp className="mr-1.5 size-4" />Choose CSV file</Button>
            </div>
          )}

          {step === "match" && file && (
            <div className="space-y-3">
              <p><span className="font-semibold">{file.name}</span> · {file.table.length - 1} row{file.table.length === 2 ? "" : "s"} · importing {KIND_LABEL[kind].toLowerCase()}. Check where each column goes. Columns set to “Don't import” are skipped.</p>
              <div className="max-w-[900px] overflow-x-auto border border-vc-line">
                <table className="admin-grid w-full"><thead><tr><th>Column in your file</th><th>Example values</th><th>Imports into</th></tr></thead>
                  <tbody>{file.table[0]!.map((h, c) => (
                    <tr key={c}><td className="font-semibold">{h || `(column ${c + 1})`}</td>
                      <td className="max-w-[320px] truncate text-muted-foreground">{file.table.slice(1, 4).map((r) => r[c]).filter(Boolean).join(" · ") || "—"}</td>
                      <td><select aria-label={`Field for ${h}`} className={axSelect} value={mapping[c] ?? ""} onChange={(e) => setMap(c, e.target.value)}>
                        <option value="">Don't import</option>{FIELDS[kind].map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select></td></tr>))}</tbody></table>
              </div>
              {problem && <p role="alert" className="flex items-center gap-1.5 text-destructive"><AlertTriangle className="size-4" />{problem}</p>}
              <div className="flex gap-2"><Button variant="outline" onClick={reset}>Cancel</Button><Button disabled={!!problem} onClick={() => setStep("review")}>Review changes</Button></div>
            </div>
          )}

          {step === "review" && file && plan && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-[12px]">
                <span className={`px-2 py-1 ${badge.add}`}>{plan.counts.add} new</span><span className={`px-2 py-1 ${badge.update}`}>{plan.counts.update} updates</span>
                <span className={`px-2 py-1 ${badge.unchanged}`}>{plan.counts.unchanged} no change</span>
                <span className={`px-2 py-1 ${plan.counts.error ? badge.error : badge.unchanged}`}>{plan.counts.error} with errors</span>
                {plan.counts.warnings > 0 && <span className="bg-vc-note px-2 py-1">{plan.counts.warnings} with warnings</span>}
              </div>
              <p className="text-muted-foreground">Rows with errors are skipped. Fix them in your file and import it again, or import the rows that are ready now. Nothing has been changed yet.</p>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={problemsOnly} onChange={(e) => setProblemsOnly(e.target.checked)} />Show only errors and warnings</label>
              <div className="max-h-[420px] max-w-[980px] overflow-auto border border-vc-line">
                <table className="admin-grid w-full"><thead className="sticky top-0"><tr><th className="w-[56px]">Line</th><th className="w-[96px]">Result</th><th>Record</th><th>What will happen</th></tr></thead>
                  <tbody>{shown.slice(0, 300).map((r) => (
                    <tr key={r.line} className={r.action === "error" ? "bg-destructive/5" : ""}>
                      <td>{r.line}</td><td><span className={`px-1.5 py-0.5 text-[11px] ${badge[r.action]}`}>{badgeText[r.action]}</span></td><td className="font-semibold">{r.label}</td>
                      <td className="space-y-0.5">
                        {r.errors.map((e) => <div key={e} className="flex items-start gap-1 text-destructive"><XCircle className="mt-0.5 size-3.5 shrink-0" />{e}</div>)}
                        {r.warnings.map((e) => <div key={e} className="flex items-start gap-1 text-[#8a6d00]"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{e}</div>)}
                        {r.changes.map((e) => <div key={e}>{e}</div>)}
                        {!r.changes.length && !r.errors.length && <span className="text-muted-foreground">Already up to date.</span>}</td></tr>))}
                    {!shown.length && <tr><td colSpan={4} className="py-4 text-center text-muted-foreground">Nothing to show.</td></tr>}</tbody></table>
              </div>
              {shown.length > 300 && <p className="text-[12px] text-muted-foreground">Showing the first 300 of {shown.length} rows. Every ready row is imported.</p>}
              <div className="flex gap-2"><Button variant="outline" onClick={() => setStep("match")}>Back</Button><Button variant="outline" onClick={reset}>Cancel</Button>
                <Button disabled={!ready} onClick={runImport}>Import {ready} {ready === 1 ? "row" : "rows"}</Button></div>
            </div>
          )}

          {step === "done" && done && (
            <div className="space-y-3">
              <p className="flex items-center gap-1.5 text-[15px]"><CheckCircle2 className="size-5 text-vc-success" />Import finished.</p>
              <p>{done.add} added · {done.update} updated · {done.skipped} skipped because of errors.</p>
              <Button onClick={reset}>Import another file</Button>
            </div>
          )}
        </AxGroup>

        <AxGroup title="Clear Courses & Classes">
          <p className="max-w-[760px] text-muted-foreground">Starting over? This deletes every course and class, with their enrollments, assignments, grades, attendance, comments and submissions. People, photos and rooms stay. Export first if you may need them back.</p>
          {!clearing ? <Button variant="outline" className="text-destructive" onClick={() => { setTyped(""); setClearing(true); }}>Delete all courses and classes…</Button> : (
            <div className="max-w-[520px] space-y-2 border border-destructive/40 bg-destructive/5 p-3">
              <p>This will delete <b>{catalogCounts({ courses, sections }).courses} courses</b> and <b>{catalogCounts({ courses, sections }).classes} classes</b>. It can't be undone. Type <b>DELETE</b> to confirm.</p>
              <input aria-label="Type DELETE to confirm" className={axSelect} value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
              <div className="flex gap-2"><Button variant="outline" onClick={() => setClearing(false)}>Cancel</Button>
                <Button disabled={typed.trim() !== "DELETE"} className="bg-destructive text-primary-foreground" onClick={() => { update((st) => clearCatalog(st)); setClearing(false); reset(); toast.success("All courses and classes were deleted"); }}>Delete everything</Button></div>
            </div>)}
        </AxGroup>
      </div>
      <CatalogPanel />
    </AxiomShell>
  );
}
