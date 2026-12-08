(function () {
  // Swap in live Tablyvio screenshots when reachable; bundled placeholders stay otherwise.
  Array.prototype.forEach.call(document.querySelectorAll('img[data-remote]'), function (img) {
    function tryLoad(urls) {
      if (!urls.length) return;
      var t = new Image();
      t.onload = function () { img.src = t.src; };
      t.onerror = function () { tryLoad(urls.slice(1)); };
      t.src = urls[0];
    }
    tryLoad([img.getAttribute('data-remote'), img.getAttribute('data-remote2')].filter(Boolean));
  });
  var nav = document.getElementById('nav');
  var btn = document.getElementById('menu');
  if (nav && btn) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Close' : 'Menu';
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = 'Menu';
      }
    });
  }
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();


  // ---- Current openings (work-in-uae page): list + fill the application dropdown ----
  var opBox = document.getElementById('openings-list');
  var roleSel = document.getElementById('c-role');
  if (opBox || roleSel) {
    var GENERAL = 'General application (position not listed)';
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var fmt = function (d) {
      var p = String(d).split('-'); var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return p.length === 3 ? parseInt(p[2], 10) + ' ' + m[parseInt(p[1], 10) - 1] + ' ' + p[0] : d;
    };
    var valueOf = function (o) { return o.title + ' (' + o.category + ')'; };
    var render = function (list, sample) {
      if (roleSel) {
        var groups = {};
        list.forEach(function (o) { (groups[o.category] = groups[o.category] || []).push(o); });
        var html = '<option value="">Select a position...</option>';
        Object.keys(groups).forEach(function (c) {
          html += '<optgroup label="' + esc(c) + '">' + groups[c].map(function (o) { return '<option value="' + esc(valueOf(o)) + '">' + esc(o.title) + '</option>'; }).join('') + '</optgroup>';
        });
        html += '<option value="' + GENERAL + '">' + GENERAL + '</option>';
        roleSel.innerHTML = html;
        try {
          var want = new URLSearchParams(location.search).get('role');
          if (want) { roleSel.value = want; if (roleSel.value !== want) { var op = document.createElement('option'); op.value = want; op.textContent = want.replace(/ \(.*\)$/, ''); roleSel.insertBefore(op, roleSel.children[1]); roleSel.value = want; } }
        } catch (e) { /* ignore */ }
      }
      if (!opBox) return;
      if (!list.length) {
        opBox.innerHTML = '<p class="op-empty">There are no openings listed right now. Send a general application below and we will contact you when a suitable position opens.</p>';
        return;
      }
      var groups2 = {};
      list.forEach(function (o) { (groups2[o.category] = groups2[o.category] || []).push(o); });
      opBox.innerHTML = (sample ? '<p class="op-note">Preview sample only. These are not real openings.</p>' : '') + '<div class="op-groups">' +
        Object.keys(groups2).map(function (c) {
          return '<div class="op-group"><h3>' + esc(c) + '</h3><div class="op-grid">' + groups2[c].map(function (o) {
            return '<article class="op-card"><h4>' + esc(o.title) + '</h4><div class="op-meta">' +
              (o.location ? '<span>' + esc(o.location) + '</span>' : '') + '<span class="closes">Closes ' + esc(fmt(o.closes)) + '</span></div>' +
              (o.requirements ? '<p class="op-req">' + esc(o.requirements) + '</p>' : '') +
              '<a class="btn" href="' + (roleSel ? '#apply' : 'work-in-uae.html?role=' + encodeURIComponent(valueOf(o)) + '#apply') + '" data-apply="' + esc(valueOf(o)) + '">Apply for this position</a></article>';
          }).join('') + '</div></div>';
        }).join('') + '</div>';
    };
    if (opBox) {
      opBox.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('[data-apply]') : null;
        if (!a || !roleSel) return;
        roleSel.value = a.getAttribute('data-apply');
      });
    }
    var isLive = /(^|\.)shajons\.com$/.test(location.hostname) || /\.netlify\.app$/.test(location.hostname);
    if (isLive) {
      fetch('/.netlify/functions/openings', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) { render(Array.isArray(d.openings) ? d.openings : [], false); })
        .catch(function () { render([], false); });
    } else {
      var inDays = function (n) { var d = new Date(Date.now() + n * 86400000); return d.toISOString().slice(0, 10); };
      render([
        { id: 's1', category: 'Engineering & Construction', title: 'Civil Engineer', location: 'Dubai', requirements: '5+ years of experience. UAE experience preferred.', closes: inDays(21) },
        { id: 's2', category: 'Facility & Maintenance', title: 'Electrician', location: 'Abu Dhabi', requirements: '', closes: inDays(30) },
        { id: 's3', category: 'Facility & Maintenance', title: 'HVAC / AC Technician', location: 'Dubai', requirements: 'Valid UAE driving license is an advantage.', closes: inDays(30) }
      ], true);
    }
  }

  var live = /(^|\.)shajons\.com$/.test(location.hostname) || /\.netlify\.app$/.test(location.hostname);
  var forms = document.querySelectorAll('form.enq');
  Array.prototype.forEach.call(forms, function (form) {
    var msg = form.querySelector('.msg') || document.getElementById('msg');
    var okText = form.name === 'candidate' ? 'Thank you. Your application and CV have been received. Our recruiters will contact you when a suitable role opens.'
      : form.name === 'employer' ? 'Thank you. Your hiring request has been received and a recruiter will contact you shortly.'
      : 'Thank you. Your inquiry has been received and a member of our team will respond shortly.';
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var emailEl = form.querySelector('input[type=email]');
      var nameEl = form.querySelector('input[name=name], input[id$="-name"]');
      var missing = Array.prototype.some.call(form.querySelectorAll('[required]'), function (el) {
        return el.type === 'checkbox' ? !el.checked : !String(el.value || '').trim();
      });
      if (missing || (emailEl && !/\S+@\S+\.\S+/.test(emailEl.value.trim()))) {
        msg.textContent = 'Please complete the required fields (*) and enter a valid email address.';
        return;
      }
      var fileEl = form.querySelector('input[type=file]');
      if (fileEl && fileEl.files[0] && fileEl.files[0].size > 8 * 1024 * 1024) {
        msg.textContent = 'Your file is larger than 8 MB. Please upload a smaller CV.';
        return;
      }
      if (!live) {
        msg.textContent = 'Preview only: the form sends once the site is live on shajons.com.';
        return;
      }
      var data = new FormData(form);
      var opts = { method: 'POST' };
      if (fileEl) { opts.body = data; }
      else { opts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' }; opts.body = new URLSearchParams(data).toString(); }
      msg.textContent = 'Sending...';
      fetch('/', opts)
        .then(function (r) {
          if (!r.ok) throw new Error('bad status');
          form.reset();
          msg.textContent = okText;
        })
        .catch(function () {
          msg.textContent = 'Sorry, we could not send this. Please try again in a moment, or message us on WhatsApp.';
        });
    });
  });
})();
