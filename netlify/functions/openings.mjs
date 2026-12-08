// Public list of current openings (expired ones are never returned).
import { getStore } from '@netlify/blobs';
import { publicList } from '../lib/openings-lib.mjs';

export default async (req) => {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  try {
    const store = getStore({ name: 'openings', consistency: 'strong' });
    const r = await publicList(store);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json', ...r.headers } });
  } catch (e) {
    console.error('openings list failed', e);
    return new Response(JSON.stringify({ openings: [], error: 'unavailable' }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
};
