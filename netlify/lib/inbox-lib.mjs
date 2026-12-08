// Applications and inquiries inbox. One record per submission, stored under its own key so that
// simultaneous submissions can never overwrite each other.
import { randomUUID } from 'node:crypto';

export const STATUSES = ['new', 'contacted', 'shortlisted', 'placed', 'closed'];
const FORM_LABELS = { candidate: 'Application', employer: 'Hiring request', inquiry: 'Inquiry', enquiry: 'Inquiry' };
const trim = (s, n) => String(s == null ? '' : s).slice(0, n);

export function recordFromSubmission(payload, extra = {}) {
  const data = payload.data || {};
  const form = String(payload.form_name || data['form-name'] || 'inquiry');
  const skip = new Set(['bot-field', 'form-name', 'ip', 'user_agent', 'referrer']);
  const human = Array.isArray(payload.ordered_human_fields) ? payload.ordered_human_fields : Object.keys(data).map((k) => ({ title: k, name: k, value: data[k] }));
  const fields = [];
  let name = '', email = '', phone = '', role = '', company = '';
  human.forEach((f) => {
    if (skip.has(f.name)) return;
    const raw = data[f.name];
    if (raw && typeof raw === 'object' && raw.url) return; // files are stored separately
    const value = Array.isArray(f.value) ? f.value.join(', ') : String(f.value == null ? '' : f.value).trim();
    if (!value) return;
    fields.push({ label: trim(String(f.title || f.name).replace(/\s*\*$/, ''), 80), value: trim(value, 5000) });
    if (!name && /^(c-|e-)?name$/.test(f.name)) name = value;
    if (!email && /email/i.test(f.name)) email = value;
    if (!phone && /phone/i.test(f.name)) phone = value;
    if (!role && /^(role|service)$/.test(f.name)) role = value;
    if (!company && /company/i.test(f.name)) company = value;
  });
  const id = `${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}-${randomUUID().slice(0, 8)}`;
  return {
    id, form, kind: FORM_LABELS[form] || 'Inquiry', created: new Date().toISOString(),
    name: trim(name, 120), email: trim(email, 200), phone: trim(phone, 60), role: trim(role, 120), company: trim(company, 120),
    fields, status: 'new', notes: [], ...extra,
  };
}

export async function saveRecord(store, rec) { await store.setJSON('sub/' + rec.id, rec); }

export async function listRecords(store, limit = 300) {
  const { blobs } = await store.list({ prefix: 'sub/' });
  const keys = blobs.map((b) => b.key).sort().reverse().slice(0, limit);
  const out = await Promise.all(keys.map((k) => store.get(k, { type: 'json' }).catch(() => null)));
  return out.filter(Boolean);
}

export async function inboxAction(stores, action, body) {
  const { inbox, files } = stores;
  const err = (status, error) => ({ status, body: { error } });
  const idOk = (id) => typeof id === 'string' && /^[0-9]{14}-[0-9a-f]{8}$/.test(id);
  if (action === 'list') return { status: 200, body: { ok: true, records: await listRecords(inbox), statuses: STATUSES } };
  if (!idOk(body.id)) return err(400, 'Invalid item.');
  const key = 'sub/' + body.id;
  const rec = await inbox.get(key, { type: 'json' });
  if (!rec) return err(404, 'That item was not found.');
  if (action === 'status') {
    if (!STATUSES.includes(body.status)) return err(400, 'Unknown status.');
    rec.status = body.status;
  } else if (action === 'note') {
    const text = trim(String(body.text || '').trim(), 1000);
    if (!text) return err(400, 'Please type a note.');
    rec.notes.push({ at: new Date().toISOString(), text });
  } else if (action === 'delete') {
    await inbox.delete(key);
    if (rec.resume && rec.resume.key) { try { await files.delete(rec.resume.key); } catch (e) { /* ignore */ } }
    return { status: 200, body: { ok: true } };
  } else return err(400, 'Unknown action.');
  await inbox.setJSON(key, rec);
  return { status: 200, body: { ok: true, record: rec } };
}
