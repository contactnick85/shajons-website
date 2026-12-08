// Downloads a candidate's resume for the owner (password protected).
import { getStore } from '@netlify/blobs';
import { passwordOk } from '../lib/auth.mjs';

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body; try { body = await req.json(); } catch (e) { return new Response('Bad request', { status: 400 }); }
  if (!process.env.ADMIN_PASSWORD || !passwordOk(body.password, process.env.ADMIN_PASSWORD)) return new Response('Unauthorized', { status: 401 });
  if (!/^[0-9]{14}-[0-9a-f]{8}$/.test(String(body.id || ''))) return new Response('Bad request', { status: 400 });
  const inbox = getStore({ name: 'inbox', consistency: 'strong' });
  const files = getStore({ name: 'files', consistency: 'strong' });
  const rec = await inbox.get('sub/' + body.id, { type: 'json' });
  if (!rec || !rec.resume) return new Response('Not found', { status: 404 });
  const data = await files.get(rec.resume.key, { type: 'arrayBuffer' });
  if (!data) return new Response('Not found', { status: 404 });
  const name = String(rec.resume.filename || 'resume').replace(/[^\w.\- ]/g, '_');
  return new Response(data, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } });
};
