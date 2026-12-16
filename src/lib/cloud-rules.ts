import type { State, Section } from './school-store';
import { hasRole, type Role, type User } from './auth-rules';

export type Actor = { userId: string; schoolUserId: string; personId: string; role: Role };
export type Change = { field: string; key?: string; kind: 'map' | 'list' | 'value'; before: unknown; after: unknown };
const lists = new Set(['users', 'custom', 'courses', 'sections', 'sent', 'purchases', 'schedulingSets', 'portals', 'assignmentTypes', 'workspaces', 'rooms', 'departments', 'schoolYears', 'households', 'lessonPlans', 'migrations', 'library']);
const maps = new Set(['scores', 'aStatus', 'pub', 'attendance', 'attNotes', 'comments', 'termGrades', 'submissions', 'weights', 'courseFlags', 'photos', 'fullPhotos']);
export const fields = [...lists, ...maps, 'attDone', 'settings', 'docLayout', 'scheduleReview', 'scheduler', 'school'];
const equal = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const rec = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const rows = (v: unknown): Record<string, unknown>[] => Array.isArray(v) ? v.map(rec) : [];

export function changesBetween(before: Partial<State>, after: Partial<State>): Change[] {
  const b = before as Record<string, unknown>, a = after as Record<string, unknown>;
  const changes: Change[] = [];
  for (const field of fields) {
    if (equal(b[field], a[field])) continue;
    if (maps.has(field)) {
      const bm = rec(b[field]), am = rec(a[field]);
      for (const key of new Set([...Object.keys(bm), ...Object.keys(am)])) if (!equal(bm[key], am[key])) changes.push({field, key, kind:'map', before:bm[key] ?? null, after:am[key] ?? null});
    } else if (lists.has(field)) {
      const bm = new Map(rows(b[field]).map(x => [String(x['id']), x])), am = new Map(rows(a[field]).map(x => [String(x['id']), x]));
      for (const key of new Set([...bm.keys(), ...am.keys()])) if (!equal(bm.get(key), am.get(key))) changes.push({field, key, kind:'list', before:bm.get(key) ?? null, after:am.get(key) ?? null});
      if (equal([...bm.keys()].sort(), [...am.keys()].sort()) && !equal([...bm.keys()], [...am.keys()])) changes.push({field, kind:'value', before:b[field], after:a[field]});
    } else changes.push({field, kind:'value', before:b[field] ?? null, after:a[field] ?? null});
  }
  return changes;
}

const teaches = (s: Section, a: Actor) => s.teacherIds.includes(a.personId) || (s.aideIds ?? []).includes(a.personId);
function keyContext(state: State, field: string, key: string) {
  let parts = key.split('|');
  if (field === 'comments' && ['a','at','d','n'].includes(parts[0] ?? '')) parts = parts.slice(1);
  const assignment = state.custom.find(x => x.id === parts[0]);
  const section = state.sections.find(x => x.id === (assignment?.courseId ?? parts[0]));
  const student = field === 'attendance' || field === 'attNotes' ? parts[2] : parts[1];
  return { section, student, assignment, parts };
}

export function allowedChange(state: State, actor: Actor, c: Change): boolean {
  if (!fields.includes(c.field)) return false;
  if (actor.role === 'admin') return true;
  if (['photos','fullPhotos'].includes(c.field)) return c.key === actor.personId;
  if (actor.role === 'teacher') {
    if (c.field === 'sections' && c.kind === 'list') {
      const section = state.sections.find(x => x.id === c.key);
      const after = rec(c.after);
      if (!section || !teaches(section,actor) || !c.after) return false;
      const {website: _old, classPrefs: _oldPrefs, ...old} = section;
      const {website: _new, classPrefs: _newPrefs, ...next} = after;
      return equal(old,next);
    }
    if (c.field === 'lessonPlans' && c.kind === 'list') {
      return [c.before,c.after].filter(Boolean).every(v => {
        const section = state.sections.find(s => s.id === rec(v)['courseId']);
        return section && teaches(section,actor);
      });
    }
    if (c.field === 'library' && c.kind === 'list') {
      return [c.before,c.after].filter(Boolean).every(v => rec(v)['ownerId'] === actor.personId);
    }
    if (c.field === 'migrations' && c.kind === 'list') {
      return !c.before && !!c.after && [rec(c.after)['from'],rec(c.after)['to']].every(id => { const section = state.sections.find(s => s.id === id); return section && teaches(section,actor); });
    }
    if (c.field === 'custom' && c.kind === 'list') {
      return [c.before,c.after].filter(Boolean).every(v => {
        const section = state.sections.find(s => s.id === rec(v)['courseId']);
        return section && teaches(section,actor);
      });
    }
    if (['weights','courseFlags'].includes(c.field)) return state.sections.some(s => s.id === c.key && teaches(s,actor));
    if (c.field === 'attDone') {
      const changed = [...new Set([...(Array.isArray(c.before) ? c.before : []), ...(Array.isArray(c.after) ? c.after : [])])].filter(k => (c.before as string[] ?? []).includes(k) !== (c.after as string[] ?? []).includes(k));
      return changed.every(k => state.sections.some(s => s.id === String(k).split('|')[0] && teaches(s,actor)));
    }
    if (c.field === 'purchases' && !c.before && c.kind === 'list') return rec(c.after)['status'] === 'Pending' && rec(c.after)['by'] === state.users.find(u=>u.id===actor.schoolUserId)?.email;
    if (c.field === 'sent' && !c.before && c.kind === 'list') return rec(c.after)['fromId'] === actor.personId;
    if (maps.has(c.field) && c.key) {
      const {section,student} = keyContext(state,c.field,c.key);
      return Boolean(section && teaches(section,actor) && (!student || section.studentIds.includes(student)));
    }
    return false;
  }
  if (!c.key || !['submissions','aStatus','comments'].includes(c.field)) return false;
  const {section,student,assignment} = keyContext(state,c.field,c.key);
  if (!section?.published || !assignment?.published || student !== actor.personId || !section.studentIds.includes(actor.personId)) return false;
  if (c.field === 'comments') return c.key.startsWith('d|') && c.after === 'Received' && ['Expecting','Received'].includes(state.comments[c.key] ?? '');
  if (c.field === 'aStatus') return !['Late','Missing','Excused'].includes(state.aStatus[c.key] ?? '') && (c.after === 'Complete' || c.after === null);
  const existing = state.submissions[c.key] ?? [];
  const next = Array.isArray(c.after) ? c.after : [];
  return ['Expecting','Received'].includes(state.comments[`d|${c.key}`] ?? '') && next.length === existing.length + 1 && equal(next.slice(0,-1),existing);
}

/**
 * Three-way merge so a save never fails because someone else saved first. Only what this change touched is applied:
 * record fields it changed, or list entries it added or removed. Everything the other session changed stays.
 */
function merged(before: unknown, after: unknown, current: unknown): unknown {
  if (after === null || after === undefined) return null;
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(current) && [...before, ...after, ...current].every(x => typeof x === 'string')) {
    const b = new Set(before as string[]), a = new Set(after as string[]);
    const removed = new Set([...b].filter(x => !a.has(x)));
    const added = [...a].filter(x => !b.has(x));
    return [...new Set([...(current as string[]).filter(x => !removed.has(x)), ...added])];
  }
  const isObj = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!isObj(before) || !isObj(after) || !isObj(current)) return after;
  const b = before as Record<string, unknown>, a = after as Record<string, unknown>, out = { ...(current as Record<string, unknown>) };
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (equal(b[k], a[k])) continue;
    if (k in a) out[k] = a[k]; else delete out[k];
  }
  return out;
}

export function applyChanges(state: State, changes: Change[], actor: Actor): State {
  const out = structuredClone(state) as State & Record<string, unknown>;
  for (const c of changes) {
    if (!allowedChange(state,actor,c)) throw new Error('You do not have permission to change this record.');
    const current = c.kind === 'map' ? rec(out[c.field])[c.key ?? ''] : c.kind === 'list' ? rows(out[c.field]).find(x=>x['id']===c.key) : out[c.field];
    // Another session may have saved first. Never reject: keep its edits and layer this change on top (see `merged`).
    const after = merged(c.before, c.after, current);
    if (c.kind === 'map') {
      const map = {...rec(out[c.field])};
      if (after === null) delete map[c.key ?? '']; else map[c.key ?? ''] = after;
      out[c.field] = map;
    } else if (c.kind === 'list') {
      const list = rows(out[c.field]);
      const idx = list.findIndex(x=>x['id']===c.key);
      if (after === null) out[c.field] = list.filter(x=>x['id']!==c.key);
      else if (idx < 0) out[c.field] = [...list,after];
      else out[c.field] = list.map((x,i)=>i===idx?after:x);
    } else out[c.field] = after;
  }
  return out;
}

export function scopeSchool(state: State, actor: Actor): State {
  const out = structuredClone(state);
  out.users = out.users.map(u=>({...u,password:''}));
  if (actor.role === 'admin') return out;
  delete out.scheduler;
  // A parent sees what each of their children sees: the students whose record lists this parent.
  const mine = new Set(actor.role==='parent' ? state.users.filter(u=>hasRole(u,'student')&&u.active&&(u.parents??[]).includes(actor.personId)).map(u=>u.personId) : [actor.personId]);
  out.sections = out.sections.filter(s=>actor.role==='teacher' ? teaches(s,actor) : s.published && s.studentIds.some(id=>mine.has(id)));
  const ids = new Set(out.sections.map(s=>s.id));
  const kidFields = (u: User) => actor.role==='parent'&&mine.has(u.personId) ? {...(u.birthday?{birthday:u.birthday}:{}),...(u.middle?{middle:u.middle}:{}),...(u.parents?{parents:u.parents}:{})} : {};
  // A class directory shows each student's address, phones and parents to the teacher and to classmates, so those records come along (only for students in their classes).
  const sees = actor.role==='teacher' || actor.role==='student';
  const roster = new Set(sees ? out.sections.flatMap(s=>s.studentIds) : []);
  const kin = new Set(sees ? state.users.filter(p=>hasRole(p,'parent')&&p.active&&state.users.some(u=>roster.has(u.personId)&&((u.parents??[]).includes(p.personId)||(!!p.household&&p.household===u.household)))).map(p=>p.personId) : []);
  const contactFields = (u: User) => !roster.has(u.personId)&&!kin.has(u.personId) ? {} : Object.fromEntries((['household','phone','mobile','address','address2','city','state','postal','parents'] as const).filter(k=>u[k]!==undefined&&u[k]!=='').map(k=>[k,u[k]])) as Partial<Pick<User,'household'|'phone'|'mobile'|'address'|'address2'|'city'|'state'|'postal'|'parents'>>;
  const people = new Set([actor.personId,...mine,...kin,...out.sections.flatMap(s=>[...s.studentIds,...s.teacherIds,...(s.aideIds??[])])]);
  out.users = out.users.filter(u=>people.has(u.personId)).map(u=>({id:u.id,personId:u.personId,first:u.first,last:u.last,prefix:u.prefix??'',preferred:u.preferred??'',email:u.email,grade:u.grade??9,active:u.active,role:u.role,password:'',...(u.roles?{roles:u.roles}:{}),...kidFields(u),...contactFields(u)}));
  out.households = (state.households??[]).filter(h=>state.users.some(u=>u.household===h.id&&people.has(u.personId)));
  out.courses = out.courses.filter(c=>out.sections.some(s=>s.courseNo===c.id));
  out.custom = out.custom.filter(a=>ids.has(a.courseId) && (actor.role==='teacher'||a.published));
  out.lessonPlans = (state.lessonPlans??[]).filter(p=>ids.has(p.courseId) && (actor.role==='teacher'||p.status==='Displayed'));
  out.library = actor.role==='teacher' ? (state.library??[]).filter(r=>r.ownerId===actor.personId) : [];
  out.migrations = actor.role==='teacher' ? (state.migrations??[]).filter(m=>ids.has(m.from)||ids.has(m.to)) : [];
  const visible = new Set(out.custom.map(a=>a.id));
  for (const field of ['scores','pub','aStatus','attendance','attNotes','comments','termGrades','submissions','weights','courseFlags'] as const) {
    out[field] = Object.fromEntries(Object.entries(state[field]).filter(([key])=>{
      if (['weights','courseFlags'].includes(field)) return ids.has(key);
      const {section,student,assignment,parts} = keyContext(state,field,key);
      if (!section || !ids.has(section.id)) return false;
      if (actor.role==='teacher') return true;
      if (!mine.has(student??'') || (assignment && !visible.has(assignment.id))) return false;
      if (field==='comments' && !['a','at','d'].includes(key.split('|')[0]??'') && parts.length<3) return false;
      if (field==='scores' && state.pub[key]===false) return false;
      return true;
    })) as never;
  }
  for (const field of ['photos','fullPhotos'] as const) out[field] = Object.fromEntries(Object.entries(out[field]).filter(([id])=>people.has(id)));
  out.attDone = out.attDone.filter(k=>ids.has(k.split('|')[0]??''));
  out.sent = out.sent.filter(m=>m.fromId===actor.personId || (m.audience==='direct'?(m.to??[]).includes(actor.personId):m.audience==='everyone'||m.audience===(actor.role==='student'||actor.role==='parent'?'students':'faculty')));
  out.purchases = actor.role==='teacher'?out.purchases.filter(p=>p.by===state.users.find(u=>u.id===actor.schoolUserId)?.email):[];
  out.workspaces = [];
  if (actor.role!=='teacher') out.sections = out.sections.map(s=>({...s,regs:{},website:{...s.website,pageContent:Object.fromEntries(Object.entries(s.website.pageContent??{}).filter(([,p])=>p.published))}}));
  return out;
}

/** Import only missing records; never overwrite a Cloud record with a browser copy. */
export function mergeLocal(cloud: State, local: Partial<State>): State {
  const out = structuredClone(cloud) as State & Record<string,unknown>;
  for (const field of fields) {
    const value = (local as Record<string,unknown>)[field];
    if (value === undefined) continue;
    if (lists.has(field)) {
      const existing = rows(out[field]), ids = new Set(existing.map(x=>x['id']));
      out[field] = [...existing,...rows(value).filter(x=>!ids.has(x['id']))];
    } else if (maps.has(field)) out[field] = {...rec(value),...rec(out[field])};
  }
  return out;
}