// The dashboard's brain: one function that handles every owner action. Storage and GitHub are injected for testing.
import { passwordOk } from './auth.mjs';
import { openingsAction } from './openings-lib.mjs';
import { inboxAction, listRecords, STATUSES } from './inbox-lib.mjs';
import { leaves, readMeta, validatePageDef, publishAll, PAGE_LABELS, isManagedPage } from './cms-lib.mjs';

const ok = (body) => ({ status: 200, body: { ok: true, ...body } });
const err = (status, error) => ({ status, body: { error } });
const clip = (s, n) => String(s == null ? '' : s).slice(0, n);

async function getJSON(store, key, fallback) { const v = await store.get(key, { type: 'json' }); return v == null ? fallback : v; }
const emptyDrafts = () => ({ text: {}, meta: {}, sitewide: [], pages: [], removePages: [] });
export async function loadDrafts(cms) { return { ...emptyDrafts(), ...(await getJSON(cms, 'drafts', {})) }; }
const saveDrafts = (cms, d) => cms.setJSON('drafts', d);
export function countDrafts(d) {
  return Object.values(d.text || {}).reduce((n, a) => n + a.length, 0) + Object.keys(d.meta || {}).length + (d.sitewide || []).length + (d.pages || []).length + (d.removePages || []).length;
}

// A phone number such as "+971 55 819 4662" also appears as digits only inside WhatsApp links.
function sitewidePairs(find, replace) {
  const pairs = [{ find, replace }];
  if (/^\+?[\d\s()-]{8,}$/.test(find) && /^\+?[\d\s()-]{8,}$/.test(replace)) {
    const d = (s) => s.replace(/\D/g, '');
    if (d(find) && d(replace) && d(find) !== d(replace)) pairs.push({ find: d(find), replace: d(replace) });
  }
  return pairs;
}

export async function handle(body, ctx) {
  const { env, stores, makeGithub, now = new Date(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = ctx;
  if (!env.ADMIN_PASSWORD) return err(503, 'The dashboard password has not been set up yet.');
  if (!passwordOk(body && body.password, env.ADMIN_PASSWORD)) { await sleep(800); return err(401, 'Incorrect password.'); }
  const action = String(body.action || '');
  const { openings, inbox, files, cms } = stores;

  if (action === 'login') return ok({});

  if (action === 'summary') {
    const [list, recs, drafts, log] = await Promise.all([openingsAction(openings, 'list', {}, now), listRecords(inbox), loadDrafts(cms), getJSON(cms, 'publishlog', [])]);
    const o = list.body.openings;
    return ok({
      inboxNew: recs.filter((r) => r.status === 'new').length, inboxTotal: recs.length,
      live: o.filter((x) => x.status === 'live').length, hidden: o.filter((x) => x.status === 'hidden').length, expired: o.filter((x) => x.status === 'expired').length,
      pending: countDrafts(drafts), lastPublish: log[0] || null, githubReady: !!env.GITHUB_TOKEN,
    });
  }

  if (action.startsWith('openings.')) { const r = await openingsAction(openings, action.slice(9), body, now); return r; }
  if (action.startsWith('inbox.')) { return inboxAction({ inbox, files }, action.slice(6), body); }

  // ----- website editing -----
  if (action === 'pages.list') {
    const defs = await getJSON(cms, 'defs', {});
    const drafts = await loadDrafts(cms);
    let site = Object.keys(PAGE_LABELS);
    if (env.GITHUB_TOKEN) { try { const gh = makeGithub(); const head = await gh.head(); const t = await gh.tree(head.treeSha); site = t.filter((e) => e.type === 'blob' && isManagedPage(e.path) && !Object.keys(defs).includes(e.path.replace(/\.html$/, ''))).map((e) => e.path); } catch (e) { /* fall back to the known list */ } }
    site.sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
    return ok({
      pages: site.map((p) => ({ path: p, label: PAGE_LABELS[p] || p.replace(/\.html$/, ''), edits: (drafts.text[p] || []).length, seo: !!drafts.meta[p] })),
      custom: Object.values(defs).map((d) => ({ ...d, pendingBuild: drafts.pages.includes(d.slug), pendingRemove: drafts.removePages.includes(d.slug) })),
    });
  }
  if (action === 'pages.source') {
    const page = String(body.page || '');
    if (!isManagedPage(page)) return err(400, 'Unknown page.');
    if (!env.GITHUB_TOKEN) return err(503, 'Page editing is not set up yet. A GitHub access key is needed (see the setup steps).');
    try {
      const gh = makeGithub(); const head = await gh.head(); const html = await gh.text(page, head.commitSha);
      const drafts = await loadDrafts(cms);
      return ok({ html, meta: readMeta(html), leafCount: leaves(html).length, leaves: leaves(html).map((l) => l.text), draft: { text: drafts.text[page] || [], meta: drafts.meta[page] || null } });
    } catch (e) { return err(502, 'Could not read the page from GitHub: ' + e.message); }
  }
  if (action === 'drafts.get') return ok({ drafts: await loadDrafts(cms), defs: await getJSON(cms, 'defs', {}) });

  if (action === 'text.save') {
    const page = String(body.page || ''); if (!isManagedPage(page)) return err(400, 'Unknown page.');
    const edits = (Array.isArray(body.edits) ? body.edits : []).slice(0, 400).filter((e) => Number.isInteger(e.idx) && typeof e.old === 'string' && typeof e.new === 'string' && e.old !== e.new)
      .map((e) => ({ idx: e.idx, old: clip(e.old, 6000), new: clip(e.new, 6000) }));
    const d = await loadDrafts(cms);
    if (edits.length) d.text[page] = edits; else delete d.text[page];
    await saveDrafts(cms, d); return ok({ pending: countDrafts(d) });
  }
  if (action === 'meta.save') {
    const page = String(body.page || ''); if (!isManagedPage(page)) return err(400, 'Unknown page.');
    const d = await loadDrafts(cms);
    const orig = body.original || {};
    const title = clip(body.title, 120).trim(), description = clip(body.description, 300).trim();
    if (title === (orig.title || '') && description === (orig.description || '')) delete d.meta[page]; else d.meta[page] = { title, description };
    await saveDrafts(cms, d); return ok({ pending: countDrafts(d) });
  }
  if (action === 'sitewide.add') {
    const find = clip(body.find, 200).trim(), replace = clip(body.replace, 200).trim();
    if (!find) return err(400, 'Please enter the text to find.');
    if (find === replace) return err(400, 'The new text is the same as the old text.');
    const d = await loadDrafts(cms);
    sitewidePairs(find, replace).forEach((p) => { if (!d.sitewide.find((x) => x.find === p.find)) d.sitewide.push(p); });
    await saveDrafts(cms, d); return ok({ pending: countDrafts(d), sitewide: d.sitewide });
  }
  if (action === 'pagedef.save') {
    const v = validatePageDef(body.def || {}); if (v.error) return err(400, v.error);
    const defs = await getJSON(cms, 'defs', {}); const d = await loadDrafts(cms);
    const prev = defs[v.value.slug];
    if (!prev && body.isNew === false) return err(404, 'That page was not found.');
    if (prev && body.isNew) return err(400, 'A page with that address already exists.');
    defs[v.value.slug] = { ...v.value, published: prev ? !!prev.published : false };
    d.removePages = d.removePages.filter((s) => s !== v.value.slug);
    if (!d.pages.includes(v.value.slug)) d.pages.push(v.value.slug);
    await cms.setJSON('defs', defs); await saveDrafts(cms, d); return ok({ pending: countDrafts(d), def: defs[v.value.slug] });
  }
  if (action === 'pagedef.remove') {
    const slug = String(body.slug || ''); const defs = await getJSON(cms, 'defs', {}); const d = await loadDrafts(cms);
    if (!defs[slug]) return err(404, 'That page was not found.');
    d.pages = d.pages.filter((s) => s !== slug);
    if (defs[slug].published) { if (!d.removePages.includes(slug)) d.removePages.push(slug); } else { delete defs[slug]; await cms.setJSON('defs', defs); }
    await saveDrafts(cms, d); return ok({ pending: countDrafts(d) });
  }
  if (action === 'image.upload') {
    const name = String(body.name || '').toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    if (!/\.(jpe?g|png|webp|gif)$/.test(name)) return err(400, 'Please upload a JPG, PNG, WebP or GIF image.');
    const b64 = String(body.base64 || '');
    if (!b64 || b64.length > 3 * 1024 * 1024) return err(400, 'The image is too large. Please use one under 2 MB.');
    const stamp = now.getTime().toString(36);
    const path = `img/uploads/${stamp}-${name}`;
    await files.set('upload/' + path, Buffer.from(b64, 'base64'));
    return ok({ path });
  }
  if (action === 'discard') {
    const d = await loadDrafts(cms); const w = String(body.what || '');
    if (w === 'all') { const defs = await getJSON(cms, 'defs', {}); Object.keys(defs).forEach((s) => { if (!defs[s].published) delete defs[s]; }); await cms.setJSON('defs', defs); await saveDrafts(cms, emptyDrafts()); }
    else if (w === 'text') delete d.text[body.page];
    else if (w === 'meta') delete d.meta[body.page];
    else if (w === 'sitewide') d.sitewide.splice(parseInt(body.index, 10), 1);
    else if (w === 'page') d.pages = d.pages.filter((s) => s !== body.slug);
    else if (w === 'removePage') d.removePages = d.removePages.filter((s) => s !== body.slug);
    else return err(400, 'Unknown item.');
    if (w !== 'all') await saveDrafts(cms, d);
    return ok({ pending: countDrafts(await loadDrafts(cms)) });
  }
  if (action === 'publish') {
    if (!env.GITHUB_TOKEN) return err(503, 'Publishing is not set up yet. A GitHub access key is needed (see the setup steps).');
    const d = await loadDrafts(cms);
    if (!countDrafts(d)) return err(400, 'There are no changes to publish.');
    const defs = await getJSON(cms, 'defs', {});
    let r;
    try {
      r = await publishAll({ drafts: d, defs, gh: makeGithub(), getUpload: async (p) => { const buf = await files.get('upload/' + p, { type: 'arrayBuffer' }); return buf ? Buffer.from(buf).toString('base64') : null; }, message: `Website update from the owner dashboard (${countDrafts(d)} change${countDrafts(d) === 1 ? '' : 's'})` });
    } catch (e) { return err(502, 'Publishing failed: ' + e.message); }
    if (!r.ok) return { status: 400, body: { error: r.error, conflicts: r.conflicts } };
    // success: clear what was published, keep anything that conflicted so the owner can review it
    const left = emptyDrafts();
    const bad = new Set((r.conflicts || []).map((c) => c.page + ':' + c.idx));
    Object.entries(d.text).forEach(([p, edits]) => { const keep = edits.filter((e) => bad.has(p + ':' + e.idx)); if (keep.length) left.text[p] = keep; });
    (d.removePages || []).forEach((s) => delete defs[s]);
    (d.pages || []).forEach((s) => { if (defs[s]) defs[s].published = true; });
    await cms.setJSON('defs', defs); await saveDrafts(cms, left);
    const log = await getJSON(cms, 'publishlog', []);
    if (r.commit) { log.unshift({ at: now.toISOString(), commit: r.commit, files: r.files.length, summary: r.summary }); await cms.setJSON('publishlog', log.slice(0, 20)); }
    return ok({ commit: r.commit, files: r.files, summary: r.summary, conflicts: r.conflicts, pending: countDrafts(left) });
  }
  return err(400, 'Unknown action.');
}
export { STATUSES };
