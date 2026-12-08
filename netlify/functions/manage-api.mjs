// Owner dashboard API. Every call carries the dashboard password (ADMIN_PASSWORD, set in Netlify).
import { getStore } from '@netlify/blobs';
import { handle } from '../lib/manage-core.mjs';
import { githubClient } from '../lib/cms-lib.mjs';

const store = (name) => getStore({ name, consistency: 'strong' });
export default async (req) => {
  const H = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body;
  try { body = await req.json(); } catch (e) { return new Response(JSON.stringify({ error: 'Invalid request' }), { status: 400, headers: H }); }
  try {
    const r = await handle(body, {
      env: process.env,
      stores: { openings: store('openings'), inbox: store('inbox'), files: store('files'), cms: store('cms') },
      makeGithub: () => githubClient({ token: process.env.GITHUB_TOKEN, repo: process.env.GITHUB_REPO || 'contactnick85/shajons-website', branch: process.env.GITHUB_BRANCH || 'main' }),
    });
    return new Response(JSON.stringify(r.body), { status: r.status, headers: H });
  } catch (e) {
    console.error('manage-api failed', e);
    return new Response(JSON.stringify({ error: 'Something went wrong. Please try again.' }), { status: 500, headers: H });
  }
};
