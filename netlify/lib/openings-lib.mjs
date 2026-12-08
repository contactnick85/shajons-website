// Job openings: storage-agnostic logic (the store is injected so it can be tested without Netlify).
import { randomUUID } from 'node:crypto';

export const CATEGORIES = [
  'Facility & Maintenance', 'Cleaning & Housekeeping', 'Hospitality & Food Service', 'Security & Driving',
  'Retail, Warehouse & Logistics', 'Office & Administration', 'IT & Digital', 'Education', 'Healthcare',
  'Management & Executive', 'Engineering & Construction',
];
const KEY = 'list';
const MAX_OPENINGS = 300;
const PURGE_AFTER_DAYS = 30; // expired openings are deleted this many days after their closing date

export function today(now = new Date()) { return new Date(now.getTime() + 4 * 3600 * 1000).toISOString().slice(0, 10); } // Dubai date
export function addDays(dateStr, n) { const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const cleanMulti = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00Z').getTime());

export function validate(input, now, { allowPast = false } = {}) {
  const category = clean(input.category, 60);
  const title = clean(input.title, 80);
  if (!category) return { error: 'Please choose or type a category.' };
  if (!title) return { error: 'Please enter the job title.' };
  const t = today(now);
  let closes = clean(input.closes, 10);
  if (!closes) closes = addDays(t, 30);
  if (!isDate(closes)) return { error: 'The closing date is not valid.' };
  if (!allowPast && closes < t) return { error: 'The closing date is in the past.' };
  if (closes > addDays(t, 365)) return { error: 'The closing date is more than a year away.' };
  return { value: { category, title, location: clean(input.location, 60), requirements: cleanMulti(input.requirements, 600), closes } };
}

export async function load(store) { const d = await store.get(KEY, { type: 'json' }); return Array.isArray(d) ? d : []; }
export async function save(store, list) { await store.setJSON(KEY, list); }

export const isExpired = (o, now) => o.closes < today(now);
export function publicView(list, now) {
  return list.filter((o) => !o.hidden && !isExpired(o, now))
    .sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title))
    .map(({ id, category, title, location, requirements, closes }) => ({ id, category, title, location, requirements, closes }));
}
export function purgeOld(list, now) { const limit = addDays(today(now), -PURGE_AFTER_DAYS); return list.filter((o) => o.closes >= limit); }
export async function publicList(store, now = new Date()) {
  return { status: 200, body: { openings: publicView(await load(store), now), categories: CATEGORIES }, headers: { 'Cache-Control': 'public, max-age=30' } };
}

// Owner actions. Authentication is done by the caller.
export async function openingsAction(store, action, body, now = new Date()) {
  let list = purgeOld(await load(store), now);
  const t = today(now);
  const view = () => list.map((o) => ({ ...o, expired: o.closes < t, status: o.closes < t ? 'expired' : o.hidden ? 'hidden' : 'live' }))
    .sort((a, b) => ({ live: 0, hidden: 1, expired: 2 }[a.status] - { live: 0, hidden: 1, expired: 2 }[b.status]) || a.category.localeCompare(b.category) || a.title.localeCompare(b.title));
  const reply = (extra = {}) => ({ status: 200, body: { ok: true, openings: view(), categories: CATEGORIES, ...extra } });
  const err = (status, error) => ({ status, body: { error } });
  switch (action) {
    case 'list': await save(store, list); return reply();
    case 'add': {
      if (list.length >= MAX_OPENINGS) return err(400, 'Too many openings. Please delete some first.');
      const v = validate(body.opening || {}, now);
      if (v.error) return err(400, v.error);
      const o = { id: randomUUID(), ...v.value, hidden: false, created: t };
      list.push(o); await save(store, list); return reply({ added: o.id });
    }
    case 'update': {
      const o = list.find((x) => x.id === body.id);
      if (!o) return err(404, 'That opening was not found.');
      const v = validate(body.opening || {}, now, { allowPast: true });
      if (v.error) return err(400, v.error);
      Object.assign(o, v.value); await save(store, list); return reply();
    }
    case 'hide': case 'show': {
      const o = list.find((x) => x.id === body.id);
      if (!o) return err(404, 'That opening was not found.');
      o.hidden = action === 'hide'; await save(store, list); return reply();
    }
    case 'delete': {
      const n = list.length; list = list.filter((o) => o.id !== body.id);
      if (list.length === n) return err(404, 'That opening was not found.');
      await save(store, list); return reply();
    }
    case 'extend': {
      const o = list.find((x) => x.id === body.id);
      if (!o) return err(404, 'That opening was not found.');
      const days = Math.min(Math.max(parseInt(body.days, 10) || 30, 1), 180);
      const next = addDays(o.closes < t ? t : o.closes, days);
      o.closes = next > addDays(t, 365) ? addDays(t, 365) : next;
      await save(store, list); return reply();
    }
    default: return err(400, 'Unknown action.');
  }
}
