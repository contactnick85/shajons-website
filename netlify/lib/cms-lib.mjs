// Website editing: text edits, SEO fields, site-wide replacements, new pages, and one-commit publishing to GitHub.
// Everything here is plain string work (no HTML parser) and the GitHub client is injected, so it is fully testable.

export const ESC = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const ESC_ATTR = (s) => ESC(s).replace(/"/g, '&quot;');

// ---------- editable text ("leaves") ----------
export const LEAF_TAGS = 'h1|h2|h3|h4|h5|h6|p|li|span|a|figcaption|label|dt|dd|td|th|button|em|strong|b|small|summary|blockquote|div|i';
const MASK_COMMENT = /<!--[\s\S]*?-->/g;
const MASK_BLOCK = /<(script|style|svg|select|textarea|template|noscript)\b[\s\S]*?<\/\1>/gi;
// Comments become blanks (invisible to the browser); script/svg/etc. become '<' + blanks so an element holding one is never treated as plain text.
const maskHtml = (html) => html.replace(MASK_COMMENT, (m) => ' '.repeat(m.length)).replace(MASK_BLOCK, (m) => '<' + ' '.repeat(m.length - 1));

// Returns [{idx, text, start, end}] for every element in <body> that holds only text.
// The browser editor uses the same rule on the DOM, so indexes line up (checked in tests on every page).
export function leaves(html) {
  const bs = html.search(/<body[\s>]/);
  if (bs < 0) return [];
  const masked = maskHtml(html);
  const re = new RegExp('<(' + LEAF_TAGS + ')\\b[^>]*>([^<]*)</\\1>', 'gi');
  re.lastIndex = bs;
  const out = [];
  let m;
  while ((m = re.exec(masked))) {
    if (!m[2].trim()) continue;
    const end = m.index + m[0].length - (m[1].length + 3);
    out.push({ idx: out.length, text: m[2], start: end - m[2].length, end });
  }
  return out;
}

export function applyTextEdits(html, edits) {
  const ls = leaves(html);
  const applied = [], conflicts = [];
  const ok = [];
  for (const e of edits) {
    const leaf = ls[e.idx];
    if (!leaf || leaf.text !== e.old) { conflicts.push({ idx: e.idx, old: e.old, reason: 'The text on the page has changed since you edited it.' }); continue; }
    ok.push({ leaf, e });
  }
  ok.sort((a, b) => b.leaf.start - a.leaf.start);
  let out = html;
  for (const { leaf, e } of ok) {
    const lead = (leaf.text.match(/^\s*/) || [''])[0];
    const trail = (leaf.text.match(/\s*$/) || [''])[0];
    const next = lead + ESC(String(e.new).replace(/\s+/g, ' ').trim()) + trail;
    out = out.slice(0, leaf.start) + next + out.slice(leaf.end);
    applied.push(e.idx);
  }
  return { html: out, applied: applied.length, conflicts };
}

// ---------- SEO fields ----------
const replaceFirst = (html, re, fn) => { let hit = false; const out = html.replace(re, (...a) => { if (hit) return a[0]; hit = true; return fn(...a); }); return out; };
export function applyMeta(html, meta) {
  let out = html;
  if (meta.title != null && String(meta.title).trim()) {
    const t = ESC(String(meta.title).trim().slice(0, 120));
    out = replaceFirst(out, /(<title>)[\s\S]*?(<\/title>)/i, (m, a, b) => a + t + b);
    out = replaceFirst(out, /(<meta property="og:title" content=")[^"]*(")/i, (m, a, b) => a + ESC_ATTR(String(meta.title).trim().slice(0, 120)) + b);
  }
  if (meta.description != null && String(meta.description).trim()) {
    const d = ESC_ATTR(String(meta.description).trim().slice(0, 300));
    out = replaceFirst(out, /(<meta name="description" content=")[^"]*(")/i, (m, a, b) => a + d + b);
    out = replaceFirst(out, /(<meta property="og:description" content=")[^"]*(")/i, (m, a, b) => a + d + b);
  }
  return out;
}
export function readMeta(html) {
  const t = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
  const d = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || '';
  const un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  return { title: un(t), description: un(d) };
}

// ---------- site-wide text replacement ----------
export function applySitewide(html, pairs) {
  let out = html, count = 0;
  for (const p of pairs) {
    const find = ESC(p.find), rep = ESC(p.replace);
    if (!find) continue;
    const parts = out.split(find);
    count += parts.length - 1;
    out = parts.join(rep);
  }
  return { html: out, count };
}

// ---------- new pages ----------
export const RESERVED = ['index', 'about', 'services', 'contact', 'manage', 'openings-admin', 'sitemap', 'robots', 'work-in-uae', 'job-openings',
  'restaurant-pos-tablyvio', 'building-maintenance', 'it-outsourcing', 'cleaning-services', 'education-advisory', 'recruitment-services', 'educational-consultancy'];
export function safeHref(h) {
  const s = String(h || '').trim();
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(s)) return s;
  if (/^[a-z0-9\-_/]+\.html(#[\w-]*)?$/i.test(s)) return s;
  return '';
}
export function validatePageDef(d) {
  const slug = String(d.slug || '').toLowerCase().trim();
  if (!/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(slug)) return { error: 'The page address may use only lowercase letters, numbers and hyphens (at least 3 characters).' };
  if (RESERVED.includes(slug)) return { error: 'That page address is already used by the website.' };
  const title = String(d.title || '').trim().slice(0, 100);
  if (!title) return { error: 'Please enter a page title.' };
  const blocks = [];
  for (const b of (Array.isArray(d.blocks) ? d.blocks : []).slice(0, 80)) {
    if (b.t === 'h2' || b.t === 'h3') { const text = String(b.text || '').trim().slice(0, 200); if (text) blocks.push({ t: b.t, text }); }
    else if (b.t === 'p') { const text = String(b.text || '').trim().slice(0, 4000); if (text) blocks.push({ t: 'p', text }); }
    else if (b.t === 'ul') { const items = (Array.isArray(b.items) ? b.items : String(b.text || '').split('\n')).map((x) => String(x).trim().slice(0, 300)).filter(Boolean).slice(0, 40); if (items.length) blocks.push({ t: 'ul', items }); }
    else if (b.t === 'btn') { const href = safeHref(b.href), text = String(b.text || '').trim().slice(0, 80); if (href && text) blocks.push({ t: 'btn', text, href }); }
    else if (b.t === 'img') { const src = String(b.src || ''); if (/^img\/uploads\/[\w.-]+$/.test(src)) blocks.push({ t: 'img', src, alt: String(b.alt || '').trim().slice(0, 200) }); }
  }
  const hero = /^img\/uploads\/[\w.-]+$/.test(String(d.hero || '')) ? String(d.hero) : '';
  return { value: { slug, title, description: String(d.description || '').trim().slice(0, 300), intro: String(d.intro || '').trim().slice(0, 500), hero, footer: !!d.footer, blocks } };
}
const para = (t) => ESC(t).split('\n').join('<br>');
export function renderBlocks(blocks) {
  return blocks.map((b) => {
    if (b.t === 'h2') return `<h2>${ESC(b.text)}</h2>`;
    if (b.t === 'h3') return `<h3>${ESC(b.text)}</h3>`;
    if (b.t === 'p') return `<p>${para(b.text)}</p>`;
    if (b.t === 'ul') return `<ul class="cms-list">${b.items.map((i) => `<li>${ESC(i)}</li>`).join('')}</ul>`;
    if (b.t === 'btn') return `<p><a class="btn" href="${ESC_ATTR(b.href)}"${/^https?:/i.test(b.href) ? ' target="_blank" rel="noopener"' : ''}>${ESC(b.text)}</a></p>`;
    if (b.t === 'img') return `<figure class="cms-fig"><img src="${ESC_ATTR(b.src)}" alt="${ESC_ATTR(b.alt)}" loading="lazy"></figure>`;
    return '';
  }).join('\n');
}
// Builds a complete page using the header, footer and call-to-action band of an existing page.
export function renderPage(def, template) {
  const headEnd = template.indexOf('</head>') + 7;
  const mainStart = template.indexOf('<main');
  const mainEnd = template.indexOf('</main>');
  const ctaStart = template.indexOf('<div class="ctaband">');
  if (headEnd < 7 || mainStart < 0 || mainEnd < 0) throw new Error('The page template could not be read.');
  let head = template.slice(0, headEnd);
  const desc = def.description || def.intro || def.title;
  const url = `https://shajons.com/${def.slug}.html`;
  head = applyMeta(head, { title: `${def.title} | Shajons Facility Management`, description: desc });
  head = replaceFirst(head, /(<link rel="canonical" href=")[^"]*(")/i, (m, a, b) => a + url + b);
  head = replaceFirst(head, /(<meta property="og:url" content=")[^"]*(")/i, (m, a, b) => a + url + b);
  const bodyStart = template.slice(head.length === 0 ? 0 : template.indexOf('</head>') + 7, mainStart);
  const cta = ctaStart >= 0 && ctaStart < mainEnd ? template.slice(ctaStart, mainEnd) : '';
  const hero = def.hero ? `<figure><img src="${ESC_ATTR(def.hero)}" alt="" width="800" height="560"></figure>` : '';
  const main = `<main id="main" class="">\n<!-- cms-page -->\n<div class="pagehead"><div class="wrap"><div><div class="crumbs"><a href="index.html">Home</a> / ${ESC(def.title)}</div>\n<h1>${ESC(def.title)}</h1>${def.intro ? `\n<p class="lede">${ESC(def.intro)}</p>` : ''}</div>${hero}</div></div>\n` +
    `<section><div class="wrap"><div class="prose cms-body">\n${renderBlocks(def.blocks)}\n</div></div></section>\n${cta}</main>\n`;
  return head + bodyStart + main + template.slice(mainEnd + 7);
}
const footerRange = (html) => { const s = html.indexOf('<footer'); return s < 0 ? null : [s, html.indexOf('</footer>', s)]; };
export function addFooterLink(html, slug, title) {
  const r = footerRange(html); if (!r) return html;
  const foot = html.slice(r[0], r[1]);
  const link = `<a href="${slug}.html">${ESC(title)}</a>`;
  if (foot.includes(`href="${slug}.html"`)) return html;
  const anchor = '<a href="services.html">All services</a>';
  if (!foot.includes(anchor)) return html;
  return html.slice(0, r[0]) + foot.replace(anchor, anchor + link) + html.slice(r[1]);
}
export function removeFooterLink(html, slug) {
  const r = footerRange(html); if (!r) return html;
  const foot = html.slice(r[0], r[1]).replace(new RegExp(`<a href="${slug}\\.html">[^<]*</a>`, 'g'), '');
  return html.slice(0, r[0]) + foot + html.slice(r[1]);
}
export function sitemapAdd(xml, slug) {
  const loc = `https://shajons.com/${slug}.html`;
  if (xml.includes(`<loc>${loc}</loc>`)) return xml;
  return xml.replace('</urlset>', `<url><loc>${loc}</loc></url>\n</urlset>`);
}
export function sitemapRemove(xml, slug) { return xml.replace(new RegExp(`<url><loc>https://shajons\\.com/${slug}\\.html</loc></url>\\n?`, 'g'), ''); }

// ---------- GitHub ----------
export function githubClient({ token, repo, branch = 'main', fetchFn = fetch, base = 'https://api.github.com' }) {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'shajons-dashboard', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' };
  async function api(method, path, body) {
    const r = await fetchFn(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    let data; try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { message: text }; }
    if (!r.ok) { const e = new Error(data.message || ('GitHub error ' + r.status)); e.status = r.status; throw e; }
    return data;
  }
  return {
    async head() {
      const ref = await api('GET', `/repos/${repo}/git/ref/heads/${branch}`);
      const commit = await api('GET', `/repos/${repo}/git/commits/${ref.object.sha}`);
      return { commitSha: ref.object.sha, treeSha: commit.tree.sha };
    },
    async tree(treeSha) { return (await api('GET', `/repos/${repo}/git/trees/${treeSha}?recursive=1`)).tree || []; },
    async text(path, ref) {
      const c = await api('GET', `/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${ref || branch}`);
      return Buffer.from(c.content || '', 'base64').toString('utf8');
    },
    async commit({ message, files, head }) {
      const entries = [];
      for (const [path, v] of Object.entries(files)) {
        if (v === null) { entries.push({ path, mode: '100644', type: 'blob', sha: null }); continue; }
        const blob = await api('POST', `/repos/${repo}/git/blobs`, v.base64 != null ? { content: v.base64, encoding: 'base64' } : { content: v.text, encoding: 'utf-8' });
        entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const tree = await api('POST', `/repos/${repo}/git/trees`, { base_tree: head.treeSha, tree: entries });
      const commit = await api('POST', `/repos/${repo}/git/commits`, { message, tree: tree.sha, parents: [head.commitSha] });
      await api('PATCH', `/repos/${repo}/git/refs/heads/${branch}`, { sha: commit.sha, force: false });
      return commit.sha;
    },
  };
}

export const PAGE_LABELS = {
  'index.html': 'Home', 'about.html': 'About us', 'services.html': 'All services', 'work-in-uae.html': 'Work in the UAE (careers)', 'job-openings.html': 'Job Openings',
  'contact.html': 'Contact', 'restaurant-pos-tablyvio.html': 'Restaurant POS (Tablyvio)', 'building-maintenance.html': 'Building Maintenance',
  'it-outsourcing.html': 'IT Outsourcing', 'cleaning-services.html': 'Cleaning Services', 'education-advisory.html': 'Education & Career Advisory',
  'recruitment-services.html': 'Talent Acquisition',
};
export const isManagedPage = (path) => /^[a-z0-9-]+\.html$/.test(path) && path !== 'manage.html' && path !== 'openings-admin.html';

// Applies every draft in ONE commit. `drafts` shape:
// { text:{page:[{idx,old,new}]}, meta:{page:{title,description}}, sitewide:[{find,replace}],
//   pages:[slug,...] (to build/update), removePages:[slug,...], uploads:[path,...] }  + defs:{slug:def}, getUpload(path)->base64
export async function publishAll({ drafts, defs, getUpload, gh, message }) {
  const head = await gh.head();
  const tree = await gh.tree(head.treeSha);
  const rootHtml = tree.filter((e) => e.type === 'blob' && isManagedPage(e.path));
  const cache = {};
  const read = async (p) => (cache[p] ??= await gh.text(p, head.commitSha));
  const files = {};            // path -> {text} | {base64} | null
  const summary = { textEdits: 0, seoPages: 0, replacements: 0, pagesBuilt: 0, pagesRemoved: 0, images: 0 };
  const conflicts = [];

  for (const [page, edits] of Object.entries(drafts.text || {})) {
    if (!edits.length) continue;
    if (!rootHtml.find((e) => e.path === page)) { conflicts.push({ page, reason: 'The page no longer exists.' }); continue; }
    const r = applyTextEdits(files[page] ? files[page].text : await read(page), edits);
    summary.textEdits += r.applied;
    r.conflicts.forEach((c) => conflicts.push({ page, ...c }));
    if (r.applied) files[page] = { text: r.html };
  }
  for (const [page, meta] of Object.entries(drafts.meta || {})) {
    if (!rootHtml.find((e) => e.path === page)) continue;
    const cur = files[page] ? files[page].text : await read(page);
    const next = applyMeta(cur, meta);
    if (next !== cur) { files[page] = { text: next }; summary.seoPages++; }
  }
  const removed = new Set(drafts.removePages || []);
  const built = (drafts.pages || []).filter((s) => !removed.has(s) && defs[s]);
  if (built.length) {
    const template = await read('about.html');
    for (const slug of built) {
      files[`${slug}.html`] = { text: renderPage(defs[slug], template) };
      summary.pagesBuilt++;
    }
  }
  let stale = 0;
  for (const slug of removed) { if (tree.find((e) => e.path === `${slug}.html`)) { files[`${slug}.html`] = null; summary.pagesRemoved++; } else stale++; }

  // site-wide replacements, footer links and sitemap run over every page in the repo
  const sitewide = drafts.sitewide || [];
  const touchesNav = built.length || removed.size;
  if (sitewide.length || touchesNav) {
    const all = new Set(rootHtml.map((e) => e.path));
    built.forEach((s) => all.add(`${s}.html`));
    for (const path of all) {
      if (files[path] === null) continue;
      let text = files[path] ? files[path].text : await read(path);
      const before = text;
      if (sitewide.length) { const r = applySitewide(text, sitewide); text = r.html; summary.replacements += r.count; }
      for (const s of built) if (defs[s].footer) text = addFooterLink(text, s, defs[s].title); else text = removeFooterLink(text, s);
      for (const s of removed) text = removeFooterLink(text, s);
      if (text !== before) files[path] = { text };
    }
  }
  if (built.length || removed.size) {
    let xml = await read('sitemap.xml');
    const before = xml;
    built.forEach((s) => { xml = sitemapAdd(xml, s); });
    removed.forEach((s) => { xml = sitemapRemove(xml, s); });
    if (xml !== before) files['sitemap.xml'] = { text: xml };
  }
  // images used by new pages
  const used = new Set();
  built.forEach((s) => { const d = defs[s]; if (d.hero) used.add(d.hero); d.blocks.forEach((b) => b.t === 'img' && used.add(b.src)); });
  for (const p of used) {
    if (tree.find((e) => e.path === p)) continue;
    const b64 = await getUpload(p);
    if (b64) { files[p] = { base64: b64 }; summary.images++; }
  }

  const changed = Object.keys(files);
  if (!changed.length && stale && !conflicts.length) return { ok: true, noop: true, files: [], summary, conflicts, commit: null };
  if (!changed.length) return { ok: false, error: conflicts.length ? 'None of the changes could be applied because the pages changed. Please review them.' : 'There is nothing to publish.', conflicts, summary };
  const sha = await gh.commit({ message: message || 'Website update from the owner dashboard', files, head });
  return { ok: true, commit: sha, files: changed, summary, conflicts };
}
