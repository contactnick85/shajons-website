(function () {
  'use strict';
  var live = /(^|\.)shajons\.com$/.test(location.hostname) || /\.netlify\.app$/.test(location.hostname);
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var fmtDate = function (d) { var p = String(d).split('-'); return p.length === 3 ? parseInt(p[2], 10) + ' ' + MONTHS[parseInt(p[1], 10) - 1] + ' ' + p[0] : d; };
  var fmtTime = function (iso) { try { return new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; } };
  var isoIn = function (n) { return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10); };
  var password = '';
  try { password = sessionStorage.getItem('shajons-dash') || ''; } catch (e) { /* ignore */ }
  var state = { summary: null, records: [], openings: [], categories: [], pages: [], custom: [], drafts: null, defs: {}, imgCache: {} };

  // ---------------------------------------------------------------- API
  function api(action, extra) {
    var body = Object.assign({ password: password, action: action }, extra || {});
    if (!live) { try { return Promise.resolve(demo(action, body)); } catch (e) { return Promise.reject(e); } }
    return fetch('/.netlify/functions/manage-api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) { var e = new Error(d.error || 'Something went wrong.'); e.data = d; e.status = r.status; throw e; } return d; }); });
  }
  function toast(text, bad) {
    var t = $('toast'); t.textContent = text; t.className = 'dash-toast' + (bad ? ' bad' : ''); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, bad ? 7000 : 3500);
  }
  function fail(e) { toast(e && e.message ? e.message : 'Something went wrong.', true); }
  function twoTap(btn, label, fn) {
    if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.dataset.label = btn.textContent; btn.textContent = label; setTimeout(function () { if (btn.dataset.sure === '1') { btn.dataset.sure = ''; btn.textContent = btn.dataset.label; } }, 4000); return; }
    btn.dataset.sure = ''; fn();
  }

  // ---------------------------------------------------------------- demo backend (preview only)
  var LEAF_TAGS = 'h1|h2|h3|h4|h5|h6|p|li|span|a|figcaption|label|dt|dd|td|th|button|em|strong|b|small|summary|blockquote|div|i';
  var D = null;
  function demoInit() {
    if (D) return;
    var mk = function (n, form, name, role, st, extra) { return Object.assign({ id: '2026120' + n + '100000-abcd000' + n, form: form, kind: { candidate: 'Application', employer: 'Hiring request', inquiry: 'Inquiry' }[form], created: new Date(Date.now() - n * 7200000).toISOString(), name: name, email: name.toLowerCase().replace(/\W/g, '') + '@example.com', phone: '+971 50 111 22' + n + n, role: role, company: '', status: st, notes: [], fields: [] }, extra); };
    var a = mk(1, 'candidate', 'Sample Candidate', 'Electrician (Facility & Maintenance)', 'new', { resume: { key: 'x', filename: 'sample-cv.pdf', size: 120000 } });
    a.fields = [{ label: 'Full name', value: a.name }, { label: 'Email', value: a.email }, { label: 'Phone / WhatsApp', value: a.phone }, { label: 'Nationality', value: 'India' }, { label: 'Years of experience', value: '8' }, { label: 'Position', value: a.role }, { label: 'Availability', value: 'Within 2 weeks' }];
    var b = mk(2, 'employer', 'Sample Employer', '', 'contacted', { company: 'Example Hotels LLC' });
    b.fields = [{ label: 'Company', value: 'Example Hotels LLC' }, { label: 'Contact person', value: b.name }, { label: 'Hire type', value: 'Contract staff' }, { label: 'Number of people', value: '12' }, { label: 'Roles', value: 'Housekeepers and a supervisor' }];
    b.notes = [{ at: new Date().toISOString(), text: 'Sample note: sent our rate card.' }];
    var c = mk(3, 'inquiry', 'Sample Visitor', 'Cleaning Services', 'new', {});
    c.fields = [{ label: 'Full name', value: c.name }, { label: 'Service of interest', value: 'Cleaning Services' }, { label: 'How can we help?', value: 'We need weekly office cleaning in Business Bay.' }];
    D = { records: [a, b, c], openings: [
      { id: 'o1', category: 'Engineering & Construction', title: 'Civil Engineer', location: 'Dubai', requirements: '5+ years of experience.', closes: isoIn(21), hidden: false },
      { id: 'o2', category: 'Facility & Maintenance', title: 'Electrician', location: 'Abu Dhabi', requirements: '', closes: isoIn(30), hidden: false },
      { id: 'o3', category: 'Facility & Maintenance', title: 'HVAC / AC Technician', location: 'Dubai', requirements: '', closes: isoIn(12), hidden: true },
      { id: 'o4', category: 'Cleaning & Housekeeping', title: 'Housekeeper', location: 'Dubai', requirements: '', closes: isoIn(-3), hidden: false }],
      drafts: { text: {}, meta: {}, sitewide: [], pages: [], removePages: [] }, defs: {}, log: [] };
  }
  var CATS = ['Facility & Maintenance', 'Cleaning & Housekeeping', 'Hospitality & Food Service', 'Security & Driving', 'Retail, Warehouse & Logistics', 'Office & Administration', 'IT & Digital', 'Education', 'Healthcare', 'Management & Executive', 'Engineering & Construction'];
  var PAGE_LABELS = { 'index.html': 'Home', 'about.html': 'About us', 'services.html': 'All services', 'work-in-uae.html': 'Work in the UAE (careers)', 'job-openings.html': 'Job Openings', 'contact.html': 'Contact', 'restaurant-pos-tablyvio.html': 'Restaurant POS (Tablyvio)', 'building-maintenance.html': 'Building Maintenance', 'it-outsourcing.html': 'IT Outsourcing', 'cleaning-services.html': 'Cleaning Services', 'education-advisory.html': 'Education & Career Advisory', 'recruitment-services.html': 'Talent Acquisition' };
  function pendingCount(d) { return Object.keys(d.text).reduce(function (n, k) { return n + d.text[k].length; }, 0) + Object.keys(d.meta).length + d.sitewide.length + d.pages.length + d.removePages.length; }
  function oView() {
    var t = isoIn(0);
    return D.openings.map(function (o) { var ex = o.closes < t; return Object.assign({}, o, { expired: ex, status: ex ? 'expired' : o.hidden ? 'hidden' : 'live' }); })
      .sort(function (x, y) { var r = { live: 0, hidden: 1, expired: 2 }; return r[x.status] - r[y.status] || x.title.localeCompare(y.title); });
  }
  function demoLeaves(html) {
    var bs = html.search(/<body[\s>]/); if (bs < 0) return [];
    var masked = html.replace(/<!--[\s\S]*?-->/g, function (x) { return new Array(x.length + 1).join(' '); }).replace(/<(script|style|svg|select|textarea|template|noscript)\b[\s\S]*?<\/\1>/gi, function (x) { return '<' + new Array(x.length).join(' '); });
    var re = new RegExp('<(' + LEAF_TAGS + ')\\b[^>]*>([^<]*)</\\1>', 'gi'), out = [], x; re.lastIndex = bs;
    while ((x = re.exec(masked))) { if (x[2].trim()) out.push(x[2]); }
    return out;
  }
  function demo(action, b) {
    demoInit();
    var ok = function (x) { return Object.assign({ ok: true }, x || {}); };
    var rec = function () { return D.records.find(function (r) { return r.id === b.id; }); };
    switch (action) {
      case 'login': return ok();
      case 'summary': var o = oView(); return ok({ inboxNew: D.records.filter(function (r) { return r.status === 'new'; }).length, inboxTotal: D.records.length, live: o.filter(function (x) { return x.status === 'live'; }).length, hidden: o.filter(function (x) { return x.status === 'hidden'; }).length, expired: o.filter(function (x) { return x.status === 'expired'; }).length, pending: pendingCount(D.drafts), lastPublish: D.log[0] || null, githubReady: true });
      case 'inbox.list': return ok({ records: D.records.slice(), statuses: ['new', 'contacted', 'shortlisted', 'placed', 'closed'] });
      case 'inbox.status': rec().status = b.status; return ok({ record: rec() });
      case 'inbox.note': rec().notes.push({ at: new Date().toISOString(), text: b.text }); return ok({ record: rec() });
      case 'inbox.delete': D.records = D.records.filter(function (r) { return r.id !== b.id; }); return ok();
      case 'openings.list': return ok({ openings: oView(), categories: CATS });
      case 'openings.add': D.openings.push({ id: 'o' + Date.now(), category: b.opening.category, title: b.opening.title, location: b.opening.location, requirements: b.opening.requirements, closes: b.opening.closes || isoIn(30), hidden: false }); return ok({ openings: oView(), categories: CATS });
      case 'openings.update': D.openings.forEach(function (x) { if (x.id === b.id) Object.assign(x, b.opening); }); return ok({ openings: oView(), categories: CATS });
      case 'openings.hide': case 'openings.show': D.openings.forEach(function (x) { if (x.id === b.id) x.hidden = action === 'openings.hide'; }); return ok({ openings: oView(), categories: CATS });
      case 'openings.delete': D.openings = D.openings.filter(function (x) { return x.id !== b.id; }); return ok({ openings: oView(), categories: CATS });
      case 'openings.extend': D.openings.forEach(function (x) { if (x.id === b.id) { var d = new Date((x.closes < isoIn(0) ? isoIn(0) : x.closes) + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 30); x.closes = d.toISOString().slice(0, 10); } }); return ok({ openings: oView(), categories: CATS });
      case 'pages.list': return ok({ pages: Object.keys(PAGE_LABELS).map(function (p) { return { path: p, label: PAGE_LABELS[p], edits: (D.drafts.text[p] || []).length, seo: !!D.drafts.meta[p] }; }), custom: Object.keys(D.defs).map(function (s) { return Object.assign({}, D.defs[s], { pendingBuild: D.drafts.pages.indexOf(s) >= 0, pendingRemove: D.drafts.removePages.indexOf(s) >= 0 }); }) });
      case 'pages.source': return fetch(b.page === 'index.html' ? 'home.html' : b.page).then(function (r) { return r.text(); }).then(function (html) {
        var lv = demoLeaves(html); var t = (html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '', d = (html.match(/<meta name="description" content="([^"]*)"/i) || [])[1] || ''; return ok({ html: html, leaves: lv, meta: { title: t, description: d }, draft: { text: D.drafts.text[b.page] || [], meta: D.drafts.meta[b.page] || null } }); });
      case 'drafts.get': return ok({ drafts: D.drafts, defs: D.defs });
      case 'text.save': if (b.edits.length) D.drafts.text[b.page] = b.edits; else delete D.drafts.text[b.page]; return ok({ pending: pendingCount(D.drafts) });
      case 'meta.save': if (b.title === b.original.title && b.description === b.original.description) delete D.drafts.meta[b.page]; else D.drafts.meta[b.page] = { title: b.title, description: b.description }; return ok({ pending: pendingCount(D.drafts) });
      case 'sitewide.add': D.drafts.sitewide.push({ find: b.find, replace: b.replace }); return ok({ pending: pendingCount(D.drafts), sitewide: D.drafts.sitewide });
      case 'pagedef.save': if (b.isNew && D.defs[b.def.slug]) { var e = new Error('A page with that address already exists.'); throw e; } D.defs[b.def.slug] = Object.assign({ published: false }, D.defs[b.def.slug] || {}, b.def); if (D.drafts.pages.indexOf(b.def.slug) < 0) D.drafts.pages.push(b.def.slug); return ok({ pending: pendingCount(D.drafts) });
      case 'pagedef.remove': D.drafts.pages = D.drafts.pages.filter(function (s) { return s !== b.slug; }); if (D.defs[b.slug] && D.defs[b.slug].published) D.drafts.removePages.push(b.slug); else delete D.defs[b.slug]; return ok({ pending: pendingCount(D.drafts) });
      case 'image.upload': return ok({ path: 'img/uploads/demo-' + String(b.name).toLowerCase().replace(/[^a-z0-9.]+/g, '-') });
      case 'discard': var w = b.what; if (w === 'all') D.drafts = { text: {}, meta: {}, sitewide: [], pages: [], removePages: [] }; else if (w === 'text') delete D.drafts.text[b.page]; else if (w === 'meta') delete D.drafts.meta[b.page]; else if (w === 'sitewide') D.drafts.sitewide.splice(b.index, 1); else if (w === 'page') D.drafts.pages = D.drafts.pages.filter(function (s) { return s !== b.slug; }); else if (w === 'removePage') D.drafts.removePages = D.drafts.removePages.filter(function (s) { return s !== b.slug; }); return ok({ pending: pendingCount(D.drafts) });
      case 'publish': var n = pendingCount(D.drafts); D.drafts.pages.forEach(function (s) { D.defs[s].published = true; }); D.drafts.removePages.forEach(function (s) { delete D.defs[s]; }); D.drafts = { text: {}, meta: {}, sitewide: [], pages: [], removePages: [] }; D.log.unshift({ at: new Date().toISOString(), commit: 'demo', files: n, summary: {} }); return ok({ commit: 'demo', files: [], summary: {}, conflicts: [], pending: 0 });
    }
    throw new Error('Not available in the preview.');
  }

  // ---------------------------------------------------------------- shell
  var views = ['overview', 'inbox', 'jobs', 'pages', 'publish'];
  var current = 'overview';
  function showTab(t) {
    current = t;
    views.forEach(function (v) { $('v-' + v).hidden = v !== t; });
    Array.prototype.forEach.call($('tabs').children, function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
    window.scrollTo(0, 0);
    ({ overview: renderOverview, inbox: renderInbox, jobs: renderJobs, pages: renderPages, publish: renderPublish })[t]();
  }
  function refreshBadges() {
    return api('summary').then(function (s) {
      state.summary = s;
      var bi = $('b-inbox'), bp = $('b-pub');
      bi.hidden = !s.inboxNew; bi.textContent = s.inboxNew;
      bp.hidden = !s.pending; bp.textContent = s.pending;
      return s;
    });
  }
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) showTab(b.getAttribute('data-tab')); });
  $('logout').addEventListener('click', function () { password = ''; try { sessionStorage.removeItem('shajons-dash'); } catch (e) { /* ignore */ } $('app').hidden = true; $('login-view').hidden = false; $('pw').value = ''; });

  function enter() {
    $('login-view').hidden = true; $('app').hidden = false;
    if (!live) $('demo-banner').hidden = false;
    showTab('overview');
  }
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault(); password = $('pw').value; $('login-msg').textContent = 'Signing in...'; $('login-msg').className = 'dash-msg';
    api('login').then(function () { try { sessionStorage.setItem('shajons-dash', password); } catch (x) { /* ignore */ } $('login-msg').textContent = ''; enter(); })
      .catch(function (err) { $('login-msg').textContent = err.message; $('login-msg').className = 'dash-msg err'; });
  });

  // ---------------------------------------------------------------- overview
  function renderOverview() {
    var box = $('v-overview'); box.innerHTML = '<p class="dash-muted">Loading...</p>';
    refreshBadges().then(function (s) {
      var last = s.lastPublish ? 'Last published ' + esc(fmtTime(s.lastPublish.at)) : 'Nothing published from the dashboard yet';
      box.innerHTML = '<h1 class="dash-h1">Welcome back</h1><p class="dash-muted">Everything for the Shajons website in one place.</p>' +
        (!s.githubReady ? '<div class="dash-warn"><b>Page editing is not switched on yet.</b> Job openings and the inbox work now. To edit pages and publish, a GitHub access key must be added in Netlify (see the setup steps).</div>' : '') +
        '<div class="dash-stats">' +
        stat('New applications &amp; inquiries', s.inboxNew, 'inbox', 'of ' + s.inboxTotal + ' received') +
        stat('Live job openings', s.live, 'jobs', s.hidden + ' hidden, ' + s.expired + ' expired') +
        stat('Changes waiting to publish', s.pending, 'publish', last) + '</div>' +
        '<div class="dash-card"><h2>Quick actions</h2><div class="dash-actions">' +
        '<button class="btn" data-go="inbox">Open the inbox</button><button class="btn line" data-go="jobs">Add a job opening</button><button class="btn line" data-go="pages">Edit website pages</button></div></div>';
    }).catch(fail);
  }
  function stat(label, n, go, sub) { return '<button type="button" class="dash-stat" data-go="' + go + '"><span class="n">' + esc(n) + '</span><span class="l">' + label + '</span><span class="s">' + esc(sub) + '</span></button>'; }
  document.addEventListener('click', function (e) { var g = e.target.closest('[data-go]'); if (g) showTab(g.getAttribute('data-go')); });

  // ---------------------------------------------------------------- inbox
  var inboxF = { kind: 'all', status: 'all', q: '', open: null };
  var STATUS_LABEL = { new: 'New', contacted: 'Contacted', shortlisted: 'Shortlisted', placed: 'Placed', closed: 'Closed' };
  function renderInbox() {
    var box = $('v-inbox'); box.innerHTML = '<p class="dash-muted">Loading...</p>';
    api('inbox.list').then(function (d) { state.records = d.records; drawInbox(); refreshBadges(); }).catch(fail);
  }
  function drawInbox() {
    var box = $('v-inbox');
    var kinds = [['all', 'All'], ['candidate', 'Applications'], ['employer', 'Hiring requests'], ['inquiry', 'Inquiries']];
    var recs = state.records.filter(function (r) {
      var form = r.form === 'enquiry' ? 'inquiry' : r.form;
      if (inboxF.kind !== 'all' && form !== inboxF.kind) return false;
      if (inboxF.status !== 'all' && r.status !== inboxF.status) return false;
      if (inboxF.q) { var hay = (r.name + ' ' + r.email + ' ' + r.phone + ' ' + r.role + ' ' + r.company + ' ' + r.fields.map(function (f) { return f.value; }).join(' ')).toLowerCase(); if (hay.indexOf(inboxF.q.toLowerCase()) < 0) return false; }
      return true;
    });
    box.innerHTML = '<div class="dash-head"><div><h1 class="dash-h1">Applications &amp; inquiries</h1><p class="dash-muted">Everything sent through the website forms. Track each one from New to Placed.</p></div><button type="button" class="btn line" id="csv">Export to spreadsheet (CSV)</button></div>' +
      '<div class="dash-filters"><div class="dash-chips">' + kinds.map(function (k) { return '<button type="button" class="' + (inboxF.kind === k[0] ? 'on' : '') + '" data-kind="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
      '<select id="f-status" aria-label="Filter by status"><option value="all">All statuses</option>' + Object.keys(STATUS_LABEL).map(function (s) { return '<option value="' + s + '"' + (inboxF.status === s ? ' selected' : '') + '>' + STATUS_LABEL[s] + '</option>'; }).join('') + '</select>' +
      '<input id="f-q" type="search" placeholder="Search name, email, phone, role..." value="' + esc(inboxF.q) + '"></div>' +
      (recs.length ? '<div class="dash-list">' + recs.map(rowHtml).join('') + '</div>' : '<div class="dash-empty">Nothing here yet. New applications and inquiries from the website appear here automatically.</div>');
  }
  function rowHtml(r) {
    var open = inboxF.open === r.id;
    var sub = [r.role, r.company, r.email, r.phone].filter(Boolean).map(esc).join(' &middot; ');
    return '<article class="dash-item' + (r.status === 'new' ? ' is-new' : '') + '" data-id="' + esc(r.id) + '"><div class="dash-item-h" data-toggle="' + esc(r.id) + '">' +
      '<div class="who"><span class="kind k-' + esc(r.form) + '">' + esc(r.kind) + '</span><b>' + esc(r.name || '(no name)') + '</b><small>' + sub + '</small></div>' +
      '<div class="meta"><small>' + esc(fmtTime(r.created)) + '</small><span class="st st-' + esc(r.status) + '">' + esc(STATUS_LABEL[r.status] || r.status) + '</span></div></div>' +
      (open ? '<div class="dash-item-b"><dl class="dash-fields">' + r.fields.map(function (f) { return '<div><dt>' + esc(f.label) + '</dt><dd>' + esc(f.value) + '</dd></div>'; }).join('') + '</dl>' +
        '<div class="dash-row"><label>Status <select data-status="' + esc(r.id) + '">' + Object.keys(STATUS_LABEL).map(function (s) { return '<option value="' + s + '"' + (r.status === s ? ' selected' : '') + '>' + STATUS_LABEL[s] + '</option>'; }).join('') + '</select></label>' +
        (r.email ? '<a class="dash-btn-s" href="mailto:' + esc(r.email) + '">Email</a>' : '') +
        (r.phone ? '<a class="dash-btn-s" target="_blank" rel="noopener" href="https://wa.me/' + esc(r.phone.replace(/\D/g, '')) + '">WhatsApp</a>' : '') +
        (r.resume ? '<button type="button" class="dash-btn-s" data-resume="' + esc(r.id) + '">Download resume (' + esc(r.resume.filename) + ')</button>' : '') +
        '<button type="button" class="dash-btn-s danger" data-delrec="' + esc(r.id) + '">Delete</button></div>' +
        '<div class="dash-notes"><h4>Notes</h4>' + (r.notes.length ? r.notes.map(function (n) { return '<p><small>' + esc(fmtTime(n.at)) + '</small> ' + esc(n.text) + '</p>'; }).join('') : '<p class="dash-muted">No notes yet.</p>') +
        '<form data-noteform="' + esc(r.id) + '"><input type="text" maxlength="1000" placeholder="Add a note, for example: called, interview Monday" required><button class="dash-btn-s" type="submit">Add note</button></form></div></div>' : '') + '</article>';
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function exportCsv() {
    var labels = []; state.records.forEach(function (r) { r.fields.forEach(function (f) { if (labels.indexOf(f.label) < 0) labels.push(f.label); }); });
    var head = ['Received', 'Type', 'Status', 'Notes'].concat(labels);
    var rows = state.records.map(function (r) { var m = {}; r.fields.forEach(function (f) { m[f.label] = f.value; }); return [r.created, r.kind, STATUS_LABEL[r.status] || r.status, r.notes.map(function (n) { return n.text; }).join(' | ')].concat(labels.map(function (l) { return m[l] || ''; })); });
    var csv = [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'shajons-inbox.csv'; document.body.appendChild(a); a.click(); a.remove();
    if (!live) toast('Preview mode: the download works on the live dashboard.');
  }
  function downloadResume(id) {
    if (!live) { toast('Preview mode: resume downloads work on the live dashboard.'); return; }
    fetch('/.netlify/functions/manage-file', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: password, id: id }) })
      .then(function (r) { if (!r.ok) throw new Error('The resume file could not be found.'); return r.blob(); })
      .then(function (b) { var rec = state.records.find(function (x) { return x.id === id; }); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = rec && rec.resume ? rec.resume.filename : 'resume'; document.body.appendChild(a); a.click(); a.remove(); })
      .catch(fail);
  }
  $('v-inbox').addEventListener('click', function (e) {
    var t = e.target;
    if (t.id === 'csv') return exportCsv();
    var k = t.closest('[data-kind]'); if (k) { inboxF.kind = k.getAttribute('data-kind'); return drawInbox(); }
    var res = t.closest('[data-resume]'); if (res) return downloadResume(res.getAttribute('data-resume'));
    var del = t.closest('[data-delrec]'); if (del) return twoTap(del, 'Tap again to delete', function () { api('inbox.delete', { id: del.getAttribute('data-delrec') }).then(function () { state.records = state.records.filter(function (r) { return r.id !== del.getAttribute('data-delrec'); }); inboxF.open = null; drawInbox(); refreshBadges(); toast('Deleted.'); }).catch(fail); });
    var tg = t.closest('[data-toggle]'); if (tg) { var id = tg.getAttribute('data-toggle'); inboxF.open = inboxF.open === id ? null : id; drawInbox(); }
  });
  $('v-inbox').addEventListener('change', function (e) {
    if (e.target.id === 'f-status') { inboxF.status = e.target.value; return drawInbox(); }
    var id = e.target.getAttribute('data-status');
    if (id) api('inbox.status', { id: id, status: e.target.value }).then(function (d) { replaceRec(d.record); drawInbox(); refreshBadges(); toast('Status updated.'); }).catch(fail);
  });
  $('v-inbox').addEventListener('input', function (e) { if (e.target.id === 'f-q') { inboxF.q = e.target.value; var pos = e.target.selectionStart; drawInbox(); var q = $('f-q'); q.focus(); q.setSelectionRange(pos, pos); } });
  $('v-inbox').addEventListener('submit', function (e) {
    var id = e.target.getAttribute('data-noteform'); if (!id) return; e.preventDefault();
    api('inbox.note', { id: id, text: e.target.querySelector('input').value }).then(function (d) { replaceRec(d.record); drawInbox(); toast('Note added.'); }).catch(fail);
  });
  function replaceRec(rec) { state.records = state.records.map(function (r) { return r.id === rec.id ? rec : r; }); }

  // ---------------------------------------------------------------- job openings
  var jobEdit = null;
  function renderJobs() {
    var box = $('v-jobs'); box.innerHTML = '<p class="dash-muted">Loading...</p>';
    api('openings.list').then(function (d) { state.openings = d.openings; state.categories = d.categories; drawJobs(); }).catch(fail);
  }
  function drawJobs() {
    var box = $('v-jobs'); var ed = jobEdit ? state.openings.find(function (o) { return o.id === jobEdit; }) : null;
    var cats = state.categories.slice();
    state.openings.forEach(function (o) { if (cats.indexOf(o.category) < 0) cats.push(o.category); });
    var catOpts = cats.map(function (c) { return '<option' + (ed && ed.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '<option value="__new">+ Add a new category...</option>';
    var tag = { live: '<span class="st st-live">Live</span>', hidden: '<span class="st st-hidden">Hidden</span>', expired: '<span class="st st-expired">Expired</span>' };
    box.innerHTML = '<div class="dash-head"><div><h1 class="dash-h1">Job openings</h1><p class="dash-muted">Live openings appear on the Work in the UAE page and in the application form. Changes here are instant.</p></div></div>' +
      '<div class="dash-card"><h2>' + (ed ? 'Edit opening' : 'Add an opening') + '</h2><form id="job-form" class="dash-form">' +
      '<div><label for="j-cat">Category</label><select id="j-cat">' + catOpts + '</select></div><div id="j-newcat-box" hidden><label for="j-newcat">New category name</label><input id="j-newcat" type="text" maxlength="60"></div>' +
      '<div><label for="j-title">Job title *</label><input id="j-title" type="text" maxlength="80" required placeholder="e.g. Civil Engineer" value="' + esc(ed ? ed.title : '') + '"></div>' +
      '<div><label for="j-loc">Location</label><input id="j-loc" type="text" maxlength="60" placeholder="e.g. Dubai, UAE" value="' + esc(ed ? ed.location : '') + '"></div>' +
      '<div><label for="j-closes">Closing date (it disappears from the website after this day)</label><input id="j-closes" type="date" value="' + esc(ed ? ed.closes : isoIn(30)) + '"></div>' +
      '<div class="full"><label for="j-req">Requirements (optional)</label><textarea id="j-req" maxlength="600" placeholder="Experience, qualifications, licenses, language...">' + esc(ed ? ed.requirements : '') + '</textarea></div>' +
      '<div class="full dash-row"><button class="btn" type="submit">' + (ed ? 'Save changes' : 'Add opening') + '</button>' + (ed ? '<button class="btn line" type="button" id="j-cancel">Cancel</button>' : '') + '</div></form></div>' +
      '<div class="dash-card"><h2>All openings</h2>' + (state.openings.length ? '<div class="dash-list">' + state.openings.map(function (o) {
        return '<div class="dash-line' + (o.status !== 'live' ? ' dim' : '') + '"><div><b>' + esc(o.title) + '</b> ' + tag[o.status] + '<small>' + esc(o.category) + (o.location ? ' &middot; ' + esc(o.location) : '') + ' &middot; closes ' + esc(fmtDate(o.closes)) + '</small></div>' +
          '<div class="dash-row"><button type="button" class="dash-btn-s" data-jedit="' + esc(o.id) + '">Edit</button><button type="button" class="dash-btn-s" data-jtoggle="' + esc(o.id) + '" data-to="' + (o.hidden ? 'show' : 'hide') + '">' + (o.hidden ? 'Show' : 'Hide') + '</button>' +
          '<button type="button" class="dash-btn-s" data-jext="' + esc(o.id) + '">+30 days</button><button type="button" class="dash-btn-s danger" data-jdel="' + esc(o.id) + '">Delete</button></div></div>';
      }).join('') + '</div><p class="dash-muted">Hidden openings stay in this list but are not shown to visitors. Expired openings are removed automatically 30 days after they close.</p>' : '<div class="dash-empty">No openings yet. Add the first one above.</div>') + '</div>';
  }
  function setOpenings(d) { state.openings = d.openings; state.categories = d.categories || state.categories; drawJobs(); }
  $('v-jobs').addEventListener('change', function (e) { if (e.target.id === 'j-cat') $('j-newcat-box').hidden = e.target.value !== '__new'; });
  $('v-jobs').addEventListener('submit', function (e) {
    if (e.target.id !== 'job-form') return; e.preventDefault();
    var cat = $('j-cat').value === '__new' ? $('j-newcat').value.trim() : $('j-cat').value;
    var opening = { category: cat, title: $('j-title').value, location: $('j-loc').value, closes: $('j-closes').value, requirements: $('j-req').value };
    var act = jobEdit ? api('openings.update', { id: jobEdit, opening: opening }) : api('openings.add', { opening: opening });
    act.then(function (d) { toast(jobEdit ? 'Saved.' : 'Added. It is live on the website now.'); jobEdit = null; setOpenings(d); refreshBadges(); }).catch(fail);
  });
  $('v-jobs').addEventListener('click', function (e) {
    var t = e.target;
    if (t.id === 'j-cancel') { jobEdit = null; return drawJobs(); }
    var ed = t.closest('[data-jedit]'); if (ed) { jobEdit = ed.getAttribute('data-jedit'); drawJobs(); return window.scrollTo(0, 0); }
    var tg = t.closest('[data-jtoggle]'); if (tg) return api('openings.' + tg.getAttribute('data-to'), { id: tg.getAttribute('data-jtoggle') }).then(function (d) { toast(tg.getAttribute('data-to') === 'hide' ? 'Hidden from the website.' : 'Now visible on the website.'); setOpenings(d); }).catch(fail);
    var ex = t.closest('[data-jext]'); if (ex) return api('openings.extend', { id: ex.getAttribute('data-jext'), days: 30 }).then(function (d) { toast('Closing date extended by 30 days.'); setOpenings(d); }).catch(fail);
    var del = t.closest('[data-jdel]'); if (del) twoTap(del, 'Tap again to delete', function () { api('openings.delete', { id: del.getAttribute('data-jdel') }).then(function (d) { toast('Deleted.'); setOpenings(d); }).catch(fail); });
  });

  // ---------------------------------------------------------------- website pages
  var ED = null; // open page editor: {page,label,html,raw[],cur[],orig,meta,mode,sub}
  var NOEDIT = 'script,style,svg,select,textarea,template,noscript';
  function domLeaves(doc) {
    var out = [];
    Array.prototype.forEach.call(doc.body.querySelectorAll(LEAF_TAGS.split('|').join(',')), function (el) {
      if (el.children.length || !el.textContent.trim() || el.closest(NOEDIT)) return;
      out.push(el);
    });
    return out;
  }
  var decode = function (raw) { var t = document.createElement('textarea'); t.innerHTML = raw; return t.value; };
  var norm = function (s) { return String(s).replace(/\s+/g, ' ').trim(); };

  function renderPages() {
    var box = $('v-pages'); box.innerHTML = '<p class="dash-muted">Loading...</p>';
    ED = null; CP = null;
    Promise.all([api('pages.list'), api('drafts.get')]).then(function (r) { state.pages = r[0].pages; state.custom = r[0].custom; state.drafts = r[1].drafts; drawPages(); }).catch(fail);
  }
  function drawPages() {
    var box = $('v-pages'), sw = (state.drafts && state.drafts.sitewide) || [];
    box.innerHTML = '<div class="dash-head"><div><h1 class="dash-h1">Website pages</h1><p class="dash-muted">Edit the words on any page, or add new pages. Your changes are saved as drafts and only go live when you press <b>Publish all changes</b>.</p></div><button class="btn" type="button" id="newpage">+ Add a new page</button></div>' +
      '<div class="dash-card"><h2>Pages on the website</h2><div class="dash-list">' + state.pages.map(function (p) {
        return '<div class="dash-line"><div><b>' + esc(p.label) + '</b><small>/' + esc(p.path) + (p.edits || p.seo ? ' &middot; <span class="st st-new">draft changes</span>' : '') + '</small></div><div class="dash-row"><button type="button" class="dash-btn-s" data-edit="' + esc(p.path) + '">Edit page</button><a class="dash-btn-s" target="_blank" rel="noopener" href="/' + esc(p.path) + '">View</a></div></div>';
      }).join('') + '</div></div>' +
      (state.custom.length ? '<div class="dash-card"><h2>Pages you added</h2><div class="dash-list">' + state.custom.map(function (c) {
        return '<div class="dash-line' + (c.pendingRemove ? ' dim' : '') + '"><div><b>' + esc(c.title) + '</b><small>/' + esc(c.slug) + '.html &middot; ' + (c.pendingRemove ? 'will be removed when published' : c.pendingBuild ? (c.published ? 'edited, not yet live' : 'new, not yet live') : 'live') + '</small></div><div class="dash-row">' +
          (c.pendingRemove ? '' : '<button type="button" class="dash-btn-s" data-cedit="' + esc(c.slug) + '">Edit</button>') + (c.published && !c.pendingRemove ? '<a class="dash-btn-s" target="_blank" rel="noopener" href="/' + esc(c.slug) + '.html">View</a>' : '') +
          (c.pendingRemove ? '' : '<button type="button" class="dash-btn-s danger" data-cdel="' + esc(c.slug) + '">Remove</button>') + '</div></div>';
      }).join('') + '</div></div>' : '') +
      '<div class="dash-card"><h2>Change something everywhere</h2><p class="dash-muted">For example a new phone number or address. It is replaced on every page when you publish.</p>' +
      '<form id="sw-form" class="dash-form"><div><label for="sw-find">Find this text</label><input id="sw-find" type="text" maxlength="200" required placeholder="+971 4 000 0000"></div><div><label for="sw-rep">Replace with</label><input id="sw-rep" type="text" maxlength="200" required></div><div class="full dash-row"><button class="btn line" type="submit">Add to draft changes</button></div></form>' +
      (sw.length ? '<ul class="dash-plain">' + sw.map(function (x, i) { return '<li>"' + esc(x.find) + '" &rarr; "' + esc(x.replace) + '" <button type="button" class="dash-btn-s" data-swdel="' + i + '">Remove</button></li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  $('v-pages').addEventListener('submit', function (e) {
    if (e.target.id !== 'sw-form') return; e.preventDefault();
    api('sitewide.add', { find: $('sw-find').value, replace: $('sw-rep').value }).then(function (d) { state.drafts.sitewide = d.sitewide; drawPages(); refreshBadges(); toast('Added to your draft changes. Publish to make it live.'); }).catch(fail);
  });
  $('v-pages').addEventListener('click', function (e) {
    var t = e.target;
    if (t.id === 'newpage') return openCustom(null);
    var ed = t.closest('[data-edit]'); if (ed) return openEditor(ed.getAttribute('data-edit'));
    var ce = t.closest('[data-cedit]'); if (ce) return openCustom(ce.getAttribute('data-cedit'));
    var cd = t.closest('[data-cdel]'); if (cd) return twoTap(cd, 'Tap again to remove', function () { api('pagedef.remove', { slug: cd.getAttribute('data-cdel') }).then(function () { toast('Page marked for removal. It disappears when you publish.'); renderPages(); refreshBadges(); }).catch(fail); });
    var sd = t.closest('[data-swdel]'); if (sd) api('discard', { what: 'sitewide', index: +sd.getAttribute('data-swdel') }).then(function () { return api('drafts.get'); }).then(function (d) { state.drafts = d.drafts; drawPages(); refreshBadges(); }).catch(fail);
  });

  // ---- text editor
  function openEditor(page) {
    var box = $('v-pages'); box.innerHTML = '<p class="dash-muted">Opening the page...</p>';
    api('pages.source', { page: page }).then(function (d) {
      var lbl = (state.pages.find(function (p) { return p.path === page; }) || {}).label || page;
      var cur = d.leaves.map(function (r) { return decode(r); });
      (d.draft.text || []).forEach(function (e) { if (d.leaves[e.idx] === e.old) cur[e.idx] = e.new; });
      ED = { page: page, label: lbl, html: d.html, raw: d.leaves, orig: d.leaves.map(decode), cur: cur, meta: d.meta, metaNow: d.draft.meta || d.meta, mode: 'visual', sub: 'text', dirty: false };
      drawEditor();
    }).catch(function (e) { fail(e); renderPages(); });
  }
  function drawEditor() {
    var box = $('v-pages');
    box.innerHTML = '<div class="dash-head"><div><button type="button" class="dash-btn-s" id="ed-back">&larr; All pages</button><h1 class="dash-h1">' + esc(ED.label) + '</h1></div><div class="dash-row"><button class="btn" type="button" id="ed-save">Save as draft</button></div></div>' +
      '<div class="dash-chips"><button type="button" data-sub="text" class="' + (ED.sub === 'text' ? 'on' : '') + '">Page text</button><button type="button" data-sub="seo" class="' + (ED.sub === 'seo' ? 'on' : '') + '">Search appearance (SEO)</button></div><div id="ed-body"></div>';
    ED.sub === 'text' ? drawText() : drawSeo();
  }
  function drawSeo() {
    $('ed-body').innerHTML = '<div class="dash-card"><p class="dash-muted">This is how the page appears in Google results and when shared.</p><div class="dash-form"><div class="full"><label for="seo-t">Page title</label><input id="seo-t" maxlength="120" type="text" value="' + esc(ED.metaNow.title) + '"></div><div class="full"><label for="seo-d">Description</label><textarea id="seo-d" maxlength="300">' + esc(ED.metaNow.description) + '</textarea></div></div></div>';
  }
  function drawText() {
    var b = $('ed-body');
    b.innerHTML = '<div class="dash-card"><div class="dash-row"><span class="dash-muted" id="ed-hint"></span><span class="grow"></span><button type="button" class="dash-btn-s" data-mode="visual">Visual</button><button type="button" class="dash-btn-s" data-mode="list">List</button></div>' +
      '<div id="ed-area"></div></div>';
    ED.mode === 'visual' ? drawVisual() : drawList();
  }
  function changed() { return ED.cur.map(function (c, i) { return c !== ED.orig[i] ? { idx: i, old: ED.raw[i], new: c } : null; }).filter(Boolean); }
  function drawVisual() {
    var area = $('ed-area'); $('ed-hint').textContent = 'Click any text on the page and type. Links and buttons are not clickable here.';
    var fr = document.createElement('iframe'); fr.className = 'dash-frame'; fr.setAttribute('title', 'Page editor');
    var html = ED.html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<head([^>]*)>/i, '<head$1><base href="' + new URL('.', location.href).href + '" target="_blank"><style>[contenteditable]{outline:1px dashed rgba(201,162,39,.55);outline-offset:2px;cursor:text}[contenteditable]:focus{outline:2px solid #c9a227;background:rgba(201,162,39,.12)}.cms-edited{background:rgba(201,162,39,.18)}.reveal,.fade,[data-reveal]{opacity:1!important;transform:none!important}</style>');
    fr.srcdoc = html; area.appendChild(fr);
    fr.onload = function () {
      var doc; try { doc = fr.contentDocument; doc.body.innerHTML; } catch (e) { return fallback(); }
      var els = domLeaves(doc);
      var ok = els.length === ED.raw.length && els.every(function (el, i) { return norm(el.textContent) === norm(decode(ED.raw[i])); });
      if (!ok) return fallback();
      els.forEach(function (el, i) {
        el.textContent = ED.cur[i]; if (ED.cur[i] !== ED.orig[i]) el.classList.add('cms-edited');
        try { el.contentEditable = 'plaintext-only'; if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true'; } catch (x) { el.contentEditable = 'true'; }
        el.addEventListener('input', function () { ED.cur[i] = el.textContent; ED.dirty = true; el.classList.toggle('cms-edited', ED.cur[i] !== ED.orig[i]); });
        el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') ev.preventDefault(); });
      });
      doc.addEventListener('click', function (ev) { var a = ev.target.closest && ev.target.closest('a,button'); if (a) ev.preventDefault(); }, true);
      doc.addEventListener('submit', function (ev) { ev.preventDefault(); }, true);
      var resize = function () { fr.style.height = Math.max(600, doc.documentElement.scrollHeight + 40) + 'px'; }; resize(); setTimeout(resize, 600);
    };
    function fallback() { ED.mode = 'list'; toast('The visual editor could not be used on this page, so the list editor is shown instead.', true); drawText(); }
  }
  function drawList() {
    $('ed-hint').textContent = 'Every piece of text on the page, in order. Change what you need.';
    $('ed-area').innerHTML = '<div class="dash-textlist">' + ED.cur.map(function (c, i) {
      return '<div><label>#' + (i + 1) + (c !== ED.orig[i] ? ' <span class="st st-new">edited</span>' : '') + '</label><textarea data-leaf="' + i + '" rows="' + (c.length > 90 ? 3 : 1) + '">' + esc(c) + '</textarea></div>';
    }).join('') + '</div>';
  }
  function saveEditor() {
    if (ED.sub === 'seo' || $('seo-t')) { var t = $('seo-t'), d = $('seo-d'); if (t) ED.metaNow = { title: t.value, description: d.value }; }
    var edits = changed();
    return api('text.save', { page: ED.page, edits: edits }).then(function () {
      return api('meta.save', { page: ED.page, title: ED.metaNow.title, description: ED.metaNow.description, original: ED.meta });
    }).then(function (r) { ED.dirty = false; refreshBadges(); toast('Saved as a draft. Go to Publish when you are ready to make it live.'); return r; });
  }
  $('v-pages').addEventListener('input', function (e) { var i = e.target.getAttribute('data-leaf'); if (i !== null && ED) { ED.cur[+i] = e.target.value; ED.dirty = true; } });
  $('v-pages').addEventListener('click', function (e) {
    if (!ED) return; var t = e.target;
    if (t.id === 'ed-back') { if (ED.dirty && !t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Unsaved changes. Tap again to leave'; return; } return renderPages(); }
    if (t.id === 'ed-save') return saveEditor().catch(fail);
    var sub = t.closest('[data-sub]'); if (sub) { if (ED.sub === 'seo') { ED.metaNow = { title: $('seo-t').value, description: $('seo-d').value }; } ED.sub = sub.getAttribute('data-sub'); return drawEditor(); }
    var md = t.closest('[data-mode]'); if (md) { ED.mode = md.getAttribute('data-mode'); return drawText(); }
  });

  // ---- custom pages
  var CP = null;
  function openCustom(slug) {
    var def = slug ? api('drafts.get').then(function (d) { return d.defs[slug]; }) : Promise.resolve(null);
    def.then(function (d) {
      CP = d ? { isNew: false, def: JSON.parse(JSON.stringify(d)) } : { isNew: true, def: { slug: '', title: '', description: '', intro: '', hero: '', footer: true, blocks: [{ t: 'p', text: '' }] } };
      drawCustom();
    }).catch(fail);
  }
  var BLOCK_LABEL = { h2: 'Heading', h3: 'Subheading', p: 'Paragraph', ul: 'Bullet list (one per line)', btn: 'Button', img: 'Image' };
  function imgThumb(path) { return state.imgCache[path] ? '<img class="dash-thumb" src="' + state.imgCache[path] + '" alt="">' : (path ? '<span class="dash-muted">Uploaded: ' + esc(path) + '</span>' : ''); }
  function drawCustom() {
    var d = CP.def, box = $('v-pages');
    box.innerHTML = '<div class="dash-head"><div><button type="button" class="dash-btn-s" id="cp-back">&larr; All pages</button><h1 class="dash-h1">' + (CP.isNew ? 'New page' : 'Edit page') + '</h1></div><button class="btn" type="button" id="cp-save">Save as draft</button></div>' +
      '<div class="dash-card"><div class="dash-form"><div><label for="cp-title">Page title *</label><input id="cp-title" type="text" maxlength="100" value="' + esc(d.title) + '"></div>' +
      '<div><label for="cp-slug">Page address ' + (CP.isNew ? '' : '(fixed)') + '</label><input id="cp-slug" type="text" maxlength="60" placeholder="e.g. pest-control" value="' + esc(d.slug) + '"' + (CP.isNew ? '' : ' disabled') + '><small class="dash-muted">Will be shajons.com/<span id="cp-url">' + esc(d.slug || 'your-address') + '</span>.html</small></div>' +
      '<div class="full"><label for="cp-desc">Description for Google (one or two sentences)</label><input id="cp-desc" type="text" maxlength="300" value="' + esc(d.description) + '"></div>' +
      '<div class="full"><label for="cp-intro">Introduction under the title</label><textarea id="cp-intro" maxlength="500">' + esc(d.intro) + '</textarea></div>' +
      '<div class="full"><label>Top banner image (optional)</label><div class="dash-row"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-upload="hero">' + (d.hero ? '<button type="button" class="dash-btn-s" data-herodel="1">Remove image</button>' : '') + '</div>' + imgThumb(d.hero) + '</div>' +
      '<div class="full"><label class="dash-check"><input id="cp-footer" type="checkbox"' + (d.footer ? ' checked' : '') + '> Add a link to this page in the website footer</label></div></div></div>' +
      '<div class="dash-card"><h2>Page content</h2><div id="cp-blocks">' + d.blocks.map(blockHtml).join('') + '</div><div class="dash-row wrap"><span class="dash-muted">Add:</span>' +
      Object.keys(BLOCK_LABEL).map(function (k) { return '<button type="button" class="dash-btn-s" data-addblock="' + k + '">' + (k === 'ul' ? 'List' : BLOCK_LABEL[k]) + '</button>'; }).join('') + '</div></div>';
  }
  function blockHtml(b, i) {
    var f;
    if (b.t === 'h2' || b.t === 'h3') f = '<input type="text" data-b="text" maxlength="200" value="' + esc(b.text) + '">';
    else if (b.t === 'p') f = '<textarea data-b="text" rows="4" maxlength="4000">' + esc(b.text) + '</textarea>';
    else if (b.t === 'ul') f = '<textarea data-b="items" rows="4" maxlength="3000" placeholder="One point per line">' + esc((b.items || []).join('\n')) + '</textarea>';
    else if (b.t === 'btn') f = '<div class="dash-form"><div><input type="text" data-b="text" maxlength="80" placeholder="Button text" value="' + esc(b.text) + '"></div><div><input type="text" data-b="href" placeholder="Link, e.g. contact.html or https://..." value="' + esc(b.href) + '"></div></div>';
    else f = '<div class="dash-row"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-upload="block' + i + '"></div>' + imgThumb(b.src) + '<input type="text" data-b="alt" maxlength="200" placeholder="Short description of the picture" value="' + esc(b.alt) + '">';
    return '<div class="dash-block" data-i="' + i + '"><div class="dash-block-h"><b>' + BLOCK_LABEL[b.t] + '</b><span><button type="button" class="dash-btn-s" data-bmove="-1">&uarr;</button><button type="button" class="dash-btn-s" data-bmove="1">&darr;</button><button type="button" class="dash-btn-s danger" data-bdel="1">Delete</button></span></div>' + f + '</div>';
  }
  function slugify(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 58); }
  function readCustom() {
    var d = CP.def;
    d.title = $('cp-title').value; d.description = $('cp-desc').value; d.intro = $('cp-intro').value; d.footer = $('cp-footer').checked; if (CP.isNew) d.slug = $('cp-slug').value;
    Array.prototype.forEach.call($('cp-blocks').children, function (el, i) {
      var b = d.blocks[i];
      Array.prototype.forEach.call(el.querySelectorAll('[data-b]'), function (inp) { var k = inp.getAttribute('data-b'); b[k] = k === 'items' ? inp.value.split('\n') : inp.value; });
    });
  }
  function uploadImage(file, done) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast('That image is over 2 MB. Please choose a smaller one.', true);
    var r = new FileReader();
    r.onload = function () {
      var url = r.result, b64 = String(url).split(',')[1];
      api('image.upload', { name: file.name, base64: b64 }).then(function (d) { state.imgCache[d.path] = url; done(d.path); toast('Image uploaded.'); }).catch(fail);
    };
    r.readAsDataURL(file);
  }
  $('v-pages').addEventListener('change', function (e) {
    if (!CP || !e.target.hasAttribute('data-upload')) return;
    readCustom(); var which = e.target.getAttribute('data-upload');
    uploadImage(e.target.files[0], function (path) { if (which === 'hero') CP.def.hero = path; else CP.def.blocks[+which.slice(5)].src = path; drawCustom(); });
  });
  $('v-pages').addEventListener('input', function (e) { if (CP && e.target.id === 'cp-slug') { e.target.value = slugify(e.target.value.replace(/-$/, '') + (/-$/.test(e.target.value) ? '-' : '')); $('cp-url').textContent = e.target.value || 'your-address'; } if (CP && e.target.id === 'cp-title' && CP.isNew && !CP.slugTouched) { var s = $('cp-slug'); s.value = slugify(e.target.value); $('cp-url').textContent = s.value || 'your-address'; } });
  $('v-pages').addEventListener('keydown', function (e) { if (CP && e.target.id === 'cp-slug') CP.slugTouched = true; });
  $('v-pages').addEventListener('click', function (e) {
    if (!CP) return; var t = e.target;
    if (t.id === 'cp-back') return (CP = null, renderPages());
    if (t.id === 'cp-save') {
      readCustom(); var def = JSON.parse(JSON.stringify(CP.def));
      def.blocks = def.blocks.map(function (b) { return b.t === 'ul' ? { t: 'ul', items: (b.items || []).filter(Boolean) } : b; });
      return api('pagedef.save', { def: def, isNew: CP.isNew }).then(function () { toast('Saved as a draft. Go to Publish to put it on the website.'); CP = null; renderPages(); refreshBadges(); }).catch(fail);
    }
    if (t.hasAttribute('data-herodel')) { readCustom(); CP.def.hero = ''; return drawCustom(); }
    var add = t.closest('[data-addblock]'); if (add) { readCustom(); var k = add.getAttribute('data-addblock'); CP.def.blocks.push(k === 'ul' ? { t: 'ul', items: [''] } : k === 'btn' ? { t: 'btn', text: '', href: '' } : k === 'img' ? { t: 'img', src: '', alt: '' } : { t: k, text: '' }); return drawCustom(); }
    var blk = t.closest('.dash-block'); if (!blk) return; var i = +blk.getAttribute('data-i');
    if (t.hasAttribute('data-bdel')) { readCustom(); CP.def.blocks.splice(i, 1); return drawCustom(); }
    if (t.hasAttribute('data-bmove')) { readCustom(); var j = i + +t.getAttribute('data-bmove'); if (j < 0 || j >= CP.def.blocks.length) return; var bl = CP.def.blocks; var x = bl[i]; bl[i] = bl[j]; bl[j] = x; drawCustom(); }
  });

  // ---------------------------------------------------------------- publish
  function renderPublish() {
    var box = $('v-publish'); box.innerHTML = '<p class="dash-muted">Loading...</p>';
    Promise.all([api('drafts.get'), api('summary')]).then(function (r) { drawPublish(r[0].drafts, r[0].defs, r[1], null); refreshBadges(); }).catch(fail);
  }
  function drawPublish(dr, defs, s, result) {
    var box = $('v-publish'), items = [];
    Object.keys(dr.text).forEach(function (p) { items.push({ label: (PAGE_LABELS[p] || p) + ': ' + dr.text[p].length + ' text change' + (dr.text[p].length === 1 ? '' : 's'), d: { what: 'text', page: p } }); });
    Object.keys(dr.meta).forEach(function (p) { items.push({ label: (PAGE_LABELS[p] || p) + ': search appearance (title / description)', d: { what: 'meta', page: p } }); });
    dr.sitewide.forEach(function (x, i) { items.push({ label: 'Everywhere: "' + x.find + '" becomes "' + x.replace + '"', d: { what: 'sitewide', index: i } }); });
    dr.pages.forEach(function (sl) { var df = defs[sl] || {}; items.push({ label: (df.published ? 'Updated page: ' : 'New page: ') + (df.title || sl), d: { what: 'page', slug: sl } }); });
    dr.removePages.forEach(function (sl) { items.push({ label: 'Remove page: ' + ((defs[sl] || {}).title || sl), d: { what: 'removePage', slug: sl } }); });
    var res = '';
    if (result) {
      res = '<div class="dash-ok"><b>Published.</b> The website is rebuilding and the changes will be live in about a minute.</div>' +
        (result.conflicts && result.conflicts.length ? '<div class="dash-warn"><b>' + result.conflicts.length + ' text change' + (result.conflicts.length === 1 ? ' was' : 's were') + ' skipped</b> because that text changed on the website in the meantime. They are still in your drafts so you can review them.</div>' : '');
    }
    box.innerHTML = '<h1 class="dash-h1">Publish</h1><p class="dash-muted">Page edits, new pages and site-wide changes wait here. Publishing sends all of them live together. Job openings and the inbox are always instant and do not need publishing.</p>' + res +
      '<div class="dash-card"><h2>Waiting to go live (' + items.length + ')</h2>' + (items.length ? '<ul class="dash-plain">' + items.map(function (it, i) { return '<li>' + esc(it.label) + ' <button type="button" class="dash-btn-s" data-pdiscard="' + i + '">Discard</button></li>'; }).join('') + '</ul>' +
        '<div class="dash-row"><button class="btn" type="button" id="pub-go">Publish all changes</button><button class="btn line" type="button" id="pub-all">Discard everything</button></div>' : '<div class="dash-empty">Nothing is waiting. Edit a page and save it as a draft, and it will show up here.</div>') + '</div>' +
      '<div class="dash-card"><h2>Last publish</h2><p class="dash-muted">' + (s.lastPublish ? esc(fmtTime(s.lastPublish.at)) + ' (' + esc(s.lastPublish.files) + ' file' + (s.lastPublish.files === 1 ? '' : 's') + ' updated)' : 'Nothing has been published from the dashboard yet.') + '</p></div>';
    box._items = items;
  }
  $('v-publish').addEventListener('click', function (e) {
    var t = e.target, box = $('v-publish');
    var dis = t.closest('[data-pdiscard]'); if (dis) return api('discard', box._items[+dis.getAttribute('data-pdiscard')].d).then(renderPublish).catch(fail);
    if (t.id === 'pub-all') return twoTap(t, 'Tap again to discard all', function () { api('discard', { what: 'all' }).then(renderPublish).catch(fail); });
    if (t.id === 'pub-go') return twoTap(t, 'Tap again to publish now', function () {
      t.disabled = true; t.textContent = 'Publishing...';
      api('publish').then(function (r) { return Promise.all([api('drafts.get'), api('summary')]).then(function (x) { drawPublish(x[0].drafts, x[0].defs, x[1], r); refreshBadges(); }); })
        .catch(function (err) { t.disabled = false; t.textContent = 'Publish all changes'; fail(err); });
    });
  });

  // ---------------------------------------------------------------- start
  (function boot() {
    if (!live) { $('demo-banner').hidden = false; }
    if (password) { api('login').then(enter).catch(function () { try { sessionStorage.removeItem('shajons-dash'); } catch (e) { /* ignore */ } password = ''; }); }
  })();
})();
