/* JVG Saathi – Saathi Control (JVG staff): candidates, offers, employees, gate, approvals */
(function (A) {
  'use strict';
  var $ = A.$, $$ = A.$$, esc = A.esc, S = A.S, C = A.C = { tab: '', co: '', un: '', q: '', st: '', pg: 0, sel: {} };
  var RANK = { supervisor: 1, manager: 2, admin: 3, md: 4 };
  A.rank = function () { return RANK[S.staff.role] || 0; };
  A.companies = function (all) { return C.comps ? Promise.resolve(C.comps) : A.run(A.sb.from('companies').select('*').eq('active', true).order('name')).then(function (r) { var m = S.staff.companies || [], adm = A.rank() >= 3; C.comps = adm || !m.length ? r : r.filter(function (c) { return m.indexOf(c.code) >= 0; }); return C.comps; }); };
  A.coOpts = function (sel, first) { return A.opts(C.comps.map(function (c) { return [c.code, c.name]; }), sel, first); };
  A.panes = {};
  A.control = function () {
    A.stopCam(); var st = S.staff, r = A.rank(), sec = st.role === 'security';
    A.topNav('<span class="chip who">' + esc(st.name) + ' · ' + esc(st.role) + '</span>');
    var tabs = sec ? [['gate', '📷 Gate']] : [['dash', '📊 Dashboard'], ['cand', '👥 Candidates']].concat(r >= 1 ? [['emp', '🧑‍🏭 Employees'], ['att', '🕘 Attendance'], ['appr', '✋ Approvals']] : []).concat([['gate', '📷 Gate']]).concat(r >= 3 ? [['md', '📈 Company performance']] : []).concat(r >= 2 ? [['set', '⚙ Setup']] : []);
    if (!tabs.some(function (t) { return t[0] === C.tab; })) C.tab = tabs[0][0];
    A.app.innerHTML = '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button role="tab" aria-selected="' + (C.tab === t[0]) + '" data-tab="' + t[0] + '" class="' + (C.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="pane">' + A.spin + '</div>';
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { C.tab = b.getAttribute('data-tab'); C.sub = ''; C.pg = 0; C.st = ''; C.sel = {}; A.control(); }; });
    var ot = $('.tabs .on'); if (ot && ot.parentNode.scrollWidth > ot.parentNode.clientWidth) ot.parentNode.scrollLeft = ot.offsetLeft - 60;
    A.companies().then(function () { return A.panes[C.tab](); }).catch(A.paneErr);
    if (r >= 1) A.rpc('pending_requests').then(function (q) { var n = q.filter(function (x) { return x.mine; }).length, b = $('[data-tab=appr]'); if (b && n) b.innerHTML = '✋ Approvals <span class="badge">' + n + '</span>'; }).catch(function () { });
  };
  A.paneErr = function (e) { if ($('#pane')) $('#pane').innerHTML = '<div class="card err">' + esc(A.msg(e)) + '</div>'; };
  A.refresh = function () { A.companies().then(function () { return A.panes[C.tab](); }).catch(A.paneErr); };
  A.subtabs = function (list) { if (!list.some(function (x) { return x[0] === C.sub; })) C.sub = list[0][0]; return '<div class="tabs sub">' + list.map(function (x) { return '<button data-sub="' + x[0] + '" class="' + (C.sub === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
  A.subWire = function (redraw) { $$('[data-sub]').forEach(function (b) { b.onclick = function () { C.sub = b.getAttribute('data-sub'); redraw(); }; }); };

  /* ================================================================== messages */
  var link = function () { return A.CFG.appLink || location.href.split(/[?#]/)[0]; };
  var how = function (p) { return A.mode !== 'sms' && p.email ? 'your e-mail ' + p.email : 'this mobile number'; };
  var TXT = {
    invite: function (p) { return 'Dear ' + p.name + ', JVG Consulting has lined you up for an interview' + (p.company ? ' at ' + coName(p.company) : '') + (p.post ? ' (' + p.post + ')' : '') + (p.interview_at ? ' on ' + A.dt(p.interview_at) : '') + '. Open JVG Saathi, sign in with ' + how(p) + ' and upload your documents to get your interview pass: ' + link() + ' - JVG Consulting'; },
    docs: function (p) { return 'Dear ' + p.name + ', some documents are still missing in JVG Saathi. Please upload them to get your interview pass: ' + link() + ' - JVG Consulting'; },
    offer: function (p) { return 'Dear ' + p.name + ', congratulations! Your offer letter is ready in JVG Saathi. Please open it and accept: ' + link() + ' - JVG Consulting'; },
    payslip: function (p) { return 'Dear ' + p.name + ', your payslips and documents are in JVG Saathi. Sign in with ' + how(p) + ': ' + link() + ' - JVG Consulting'; }
  };
  var coName = A.coName = function (c) { return ((C.comps || []).filter(function (x) { return x.code === c; })[0] || { name: c }).name; };
  A.sendButtons = function (p, kind) { var t = encodeURIComponent(TXT[kind](p)); return '<a class="btn wa sm" target="_blank" rel="noopener" href="https://wa.me/91' + esc(p.phone) + '?text=' + t + '">💬 WhatsApp</a><a class="btn sec sm" href="sms:+91' + esc(p.phone) + '?body=' + t + '">✉ SMS from my phone</a>'; };
  /* automatic SMS (Edge Function "notify"); stays silent when the SMS templates are not set up */
  A.notify = function (kind, ids) { return A.sb.functions.invoke('notify', { body: { kind: kind, ids: ids } }).then(function (r) { return (r.data && r.data.sent) || 0; }).catch(function () { return 0; }); };

  /* ================================================================== candidates */
  var ORDER = ['Lined up', 'Documents pending', 'Documents complete', 'Attended', 'Selected', 'On hold', 'Not selected', 'Offer sent', 'Accepted'], PER = 100;
  function people(stage) {
    var pane = $('#pane'), emp = stage === 'employees', r = A.rank();
    return A.rpc('people_list', { stage: stage, q: C.q, st: C.st, co: C.co, lim: PER, off_: C.pg * PER }).then(function (x) {
      var all = 0; Object.keys(x.counts).forEach(function (k) { all += x.counts[k]; }); C.rows = x.rows;
      pane.innerHTML = '<div class="kpis"><button class="kpi ' + (!C.st ? 'on' : '') + '" data-f=""><small>All</small><b>' + all + '</b></button>' + (emp ? ['Joined', 'Left'] : ORDER).filter(function (s) { return x.counts[s]; }).map(function (s) { return '<button class="kpi ' + (C.st === s ? 'on' : '') + '" data-f="' + esc(s) + '"><small>' + (s === 'Joined' ? 'Working' : esc(s)) + '</small><b>' + x.counts[s] + '</b></button>'; }).join('') + '</div>' +
        '<div class="card"><div class="row tools">' + (emp ? '' : '<button class="btn sm" id="add">➕ Add candidate</button><button class="btn sec sm" id="addx">📥 Add from Excel</button>' + (r >= 2 ? '<button class="btn sec sm" id="bulk">📄 Offers from Excel</button>' : '')) + (emp ? '<button class="btn sec sm" id="ex">⬇ Excel</button>' : '') + '</div>' +
        '<div class="row"><input id="q" type="search" aria-label="Search" placeholder="Search name, mobile, pass / JVG ID, E.Code, post…" value="' + esc(C.q) + '"><select id="cf" aria-label="Company">' + A.coOpts(C.co, 'All companies') + '</select></div>' +
        '<div class="row bulk" id="bk" hidden><b id="bn"></b>' + (emp ? '' : '<button class="btn ok sm" data-bs="Selected">✔ Selected</button><button class="btn amb sm" data-bs="On hold">On hold</button><button class="btn bad sm" data-bs="Not selected">✖ Not selected</button>') + '</div>' +
        '<div class="scroll"><table class="list"><thead><tr>' + (emp ? '' : '<th><input type="checkbox" id="ca" aria-label="Select all"></th>') + '<th>Name</th><th>Company · post</th><th>' + (emp ? 'Joined' : 'Interview') + '</th><th>Status</th></tr></thead><tbody>' + (x.rows.length ? x.rows.map(function (p) {
          return '<tr class="click" data-id="' + p.id + '">' + (emp ? '' : '<td><input type="checkbox" data-ck="' + p.id + '" aria-label="Select ' + esc(p.name) + '"' + (C.sel[p.id] ? ' checked' : '') + '></td>') + '<td><b>' + esc(p.name) + '</b><br><small class="mut">' + esc(emp ? [p.jvg_id, p.emp_code].filter(Boolean).join(' · ') || p.phone : p.temp_id + ' · ' + p.phone) + '</small></td><td>' + esc(coName(p.company)) + '<br><small class="mut">' + esc([p.unit, p.post].filter(Boolean).join(' · ')) + '</small></td><td><small>' + esc(emp ? A.d(p.doj) : A.dt(p.interview_at)) + '</small></td><td>' + A.chip(p.status, p.status === 'Joined' ? 'Working' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="5" class="mut">' + (all ? 'Nobody matches this choice.' : emp ? 'No employees yet. They come here when a candidate is marked Joined, or from the Master System sync.' : 'No candidates yet. Press “Add candidate”.') + '</td></tr>') + '</tbody></table></div>' +
        (x.total > PER ? '<div class="row pager"><button class="btn sec sm" id="pv"' + (C.pg ? '' : ' disabled') + '>← Previous</button><span>' + (C.pg * PER + 1) + ' – ' + Math.min(x.total, (C.pg + 1) * PER) + ' of ' + x.total + '</span><button class="btn sec sm" id="nx"' + ((C.pg + 1) * PER < x.total ? '' : ' disabled') + '>Next →</button></div>' : '') + '</div>';
      var redo = function () { people(stage).catch(A.paneErr); };
      $$('[data-f]').forEach(function (k) { k.onclick = function () { C.st = k.getAttribute('data-f'); C.pg = 0; redo(); }; });
      var tm; $('#q').oninput = function () { var v = this.value; clearTimeout(tm); tm = setTimeout(function () { C.q = v; C.pg = 0; people(stage).then(function () { var i = $('#q'); i.focus(); i.setSelectionRange(v.length, v.length); }).catch(A.paneErr); }, 350); };
      $('#cf').onchange = function () { C.co = this.value; C.pg = 0; redo(); };
      if ($('#pv')) { $('#pv').onclick = function () { C.pg--; redo(); }; $('#nx').onclick = function () { C.pg++; redo(); }; }
      $$('[data-id]').forEach(function (tr) { tr.onclick = function (e) { if (e.target.matches('input')) return; (emp ? empDetail : detail)(tr.getAttribute('data-id')); }; });
      if (emp) { $('#ex').onclick = function () { A.busy(this, exportEmp()).catch(function () { }); }; return; }
      var bar = function () { var n = Object.keys(C.sel).length; $('#bk').hidden = !n; $('#bn').textContent = n + ' chosen'; };
      $$('[data-ck]').forEach(function (k) { k.onchange = function () { var i = k.getAttribute('data-ck'); if (k.checked) C.sel[i] = 1; else delete C.sel[i]; bar(); }; }); bar();
      $('#ca').onchange = function () { var on = this.checked; $$('[data-ck]').forEach(function (k) { k.checked = on; k.onchange(); }); };
      $$('[data-bs]').forEach(function (b) { b.onclick = function () { var ids = Object.keys(C.sel), s = b.getAttribute('data-bs'); A.sure('Mark ' + ids.length + ' candidate(s) as "' + s + '"?', 'Yes, mark', function () { return A.rpc('set_status', { ids: ids, new_status: s }); }).then(function (r) { if (r) { C.sel = {}; A.toast('✔ Done'); redo(); } }); }; });
      $('#add').onclick = function () { addOne(); }; $('#addx').onclick = addMany; if ($('#bulk')) $('#bulk').onclick = bulkOffers;
    });
  }
  A.panes.cand = function () { return people('candidates'); };
  A.panes.emp = function () { return people('employees'); };
  function exportEmp() {
    var rows = [], go = function (o) { return A.rpc('people_list', { stage: 'employees', q: C.q, st: C.st, co: C.co, lim: 500, off_: o }).then(function (x) { rows = rows.concat(x.rows); return rows.length < x.total && x.rows.length ? go(o + 500) : rows; }); };
    return go(0).then(function () { return A.xlsx('JVG Saathi employees', [{ name: 'Employees', freeze: 2, cols: [['JVG ID', 24], ['E.CODE'], ['Name', 26], ['Mobile'], ['E-mail', 26], ['Company', 10], ['Unit'], ['Department'], ['Post', 20], ['Joined'], ['Exit'], ['Status']].map(function (c) { return { h: c[0], w: c[1] }; }), rows: rows.map(function (p) { return [p.jvg_id, p.emp_code, p.name, p.phone, p.email, p.company, p.unit, p.dept, p.post, p.doj, p.exit_date, p.status === 'Joined' ? 'Working' : p.status]; }) }]); });
  }
  var iso = function (v) { return v ? new Date(v + ':00+05:30').toISOString() : null; };
  function addOne() {
    A.ask('Line up a candidate', [{ k: 'name', l: 'Full name', req: 1 }, { k: 'phone', l: 'Mobile', req: 1, type: 'tel', ph: '10 digits' }, { k: 'email', l: 'E-mail (gets the login code)', type: 'email', req: A.mode === 'email', ph: 'name@gmail.com' }, { k: 'company', l: 'Company', type: 'select', req: 1, first: 'Choose…', v: C.co, opts: C.comps.map(function (c) { return [c.code, c.name]; }) }, { k: 'unit', l: 'Unit' }, { k: 'post', l: 'Post', req: 1, ph: 'e.g. Machine Operator' }, { k: 'at', l: 'Interview date & time', type: 'datetime-local' }, { k: 'track', l: 'Track', type: 'select', opts: [['CS', 'Contract staffing'], ['Permanent', 'Permanent staffing']], v: S.staff.track || 'CS' }, { k: 'notes', l: 'Notes' }], 'Add candidate', function (v) {
      v.phone = v.phone.replace(/\D/g, '').slice(-10); if (!/^[6-9]\d{9}$/.test(v.phone)) throw new Error('Type a valid 10-digit mobile.');
      v.interview_at = iso(v.at); delete v.at; v.unit = v.unit || null; v.notes = v.notes || null;
      v.email = v.email || null; return A.run(A.sb.from('people').insert(v).select().single()).catch(function (e) { throw /people_email/.test(e.message) ? new Error('This e-mail is already used by another person in JVG Saathi.') : /duplicate|unique/i.test(e.message) ? new Error('This mobile is already in JVG Saathi – search for it in Candidates or Employees.') : /security/i.test(e.message) ? new Error('This company / unit is not in your list.') : e; });
    }, 'The candidate can sign in to JVG Saathi only after you add them here.').then(function (p) { if (!p) return; A.refresh(); A.notify('invite', [p.id]).then(function (n) { A.modal('<h2>✔ ' + esc(p.name) + ' added</h2><p>Pass number <b>' + esc(p.temp_id) + '</b></p><p class="sub">' + (n ? 'The invite SMS has been sent. You can also send it on WhatsApp:' : 'Now send the invite – it has the app link and asks for the documents.') + '</p><div class="row">' + A.sendButtons(p, 'invite') + '</div>'); }); });
  }
  /* columns are matched by their headings, in any order */
  var HEADS = { email: /e-?\s*mail/i, name: /^(candidate|employee|full)?\s*name|^candidate$/i, phone: /mobile|phone|contact/i, company: /company|client/i, unit: /unit|location|plant|site/i, post: /post|position|designation|role/i, at: /interview/i, pass: /pass|jvg-?t|ticket/i, doj: /joining|doj/i, basic: /^basic/i, vda: /vda|^da$|dearness/i, hra: /hra|house/i, washing: /wash/i, special: /special|^sa$/i, designation: /designation|post|position/i, location: /location|unit|plant/i, report_place: /report.*(place|at|to)/i, report_time: /report.*time/i, shift: /shift/i, code: /e\.?\s*code|emp.*(id|code|no)/i };
  function mapCols(rows, want) {
    for (var i = 0; i < Math.min(rows.length, 15); i++) { var m = {}; rows[i].forEach(function (h, j) { h = String(h).trim(); if (!h) return; for (var k = 0; k < want.length; k++) if (m[want[k]] === undefined && HEADS[want[k]].test(h)) { m[want[k]] = j; break; } }); if (Object.keys(m).length >= 3) return { at: i, m: m }; }
    throw new Error('The headings were not found. Use the blank format from here, or name the columns like it.');
  }
  function addMany() {
    var cols = [{ h: 'Name', w: 26 }, { h: 'Mobile', w: 14 }, { h: 'E-mail', w: 26 }, { h: 'Company code', w: 14 }, { h: 'Unit' }, { h: 'Post', w: 22 }, { h: 'Interview (dd-mm-yyyy hh:mm)', w: 26 }];
    A.modal('<h2>Add candidates from Excel</h2><p class="sub">One row per candidate. Company codes: ' + C.comps.map(function (c) { return '<b>' + esc(c.code) + '</b> ' + esc(c.name); }).join(', ') + '.</p><div class="row"><button class="btn sec" id="bf">⬇ Blank format</button><button class="btn" id="up">📥 Choose the filled file</button></div><div id="amr"></div>');
    $('#bf').onclick = function () { A.busy(this, A.xlsx('Saathi candidates format', [{ name: 'Candidates', cols: cols, rows: [] }])).catch(function () { }); };
    $('#up').onclick = function () {
      A.pickFile('.xlsx').then(A.readXlsx).then(function (rows) {
        var h = mapCols(rows, ['email', 'name', 'phone', 'company', 'unit', 'post', 'at']), good = [], bad = [], g = function (r, k) { return h.m[k] === undefined ? '' : String(r[h.m[k]] == null ? '' : r[h.m[k]]).trim(); };
        rows.slice(h.at + 1).forEach(function (r, i) {
          var n = g(r, 'name'), ph = g(r, 'phone').replace(/\D/g, '').slice(-10), c = g(r, 'company'), a = g(r, 'at'); if (!n && !ph) return;
          var co = C.comps.filter(function (x) { return x.code.toLowerCase() === c.toLowerCase() || x.name.toLowerCase() === c.toLowerCase(); })[0], d = A.isoDate(a.split(/\s+/)[0]), tm = (a.match(/(\d{1,2}):(\d{2})/) || [0, '09', '00']);
          var em = g(r, 'email').toLowerCase(), why = !n ? 'no name' : !/^[6-9]\d{9}$/.test(ph) ? 'mobile is not valid' : em && !A.isMail(em) ? 'e-mail is not valid' : !em && A.mode === 'email' ? 'no e-mail (needed for the login code)' : !co ? 'company "' + c + '" not known' : !g(r, 'post') ? 'no post' : a && !d ? 'interview date not understood' : '';
          if (why) bad.push('Row ' + (h.at + i + 2) + ' – ' + (n || ph) + ': ' + why); else good.push({ name: n, phone: ph, email: em || null, company: co.code, unit: g(r, 'unit') || null, post: g(r, 'post'), interview_at: d ? iso(d + 'T' + ('0' + tm[1]).slice(-2) + ':' + tm[2]) : null, track: S.staff.track || 'CS' });
        });
        $('#amr').innerHTML = '<p style="margin-top:14px"><b>' + good.length + '</b> ready' + (bad.length ? ', <b>' + bad.length + '</b> with a problem (they are left out):</p><ul class="hist">' + bad.slice(0, 40).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' : '.</p>') + (good.length ? '<button class="btn" id="ag">Add ' + good.length + ' candidate(s)</button>' : '');
        if (good.length) $('#ag').onclick = function () {
          var done = [], dup = [], k = 0, b = this; b.disabled = true;
          var next = function () { if (k >= good.length) return Promise.resolve(); var v = good[k++]; b.textContent = 'Adding ' + k + ' of ' + good.length; return A.run(A.sb.from('people').insert(v).select('id').single()).then(function (r) { done.push(r.id); }, function (e) { dup.push(v.name + ' (' + v.phone + '): ' + (/people_email/.test(e.message) ? 'e-mail already used by another person' : /duplicate/i.test(e.message) ? 'already in Saathi' : e.message)); }).then(next); };
          next().then(function () { return done.length ? A.notify('invite', done) : 0; }).then(function (n) { $('#amr').innerHTML = '<p style="margin-top:14px">✔ <b>' + done.length + '</b> added' + (n ? ', ' + n + ' invite SMS sent' : '') + '.</p>' + (dup.length ? '<p>Not added:</p><ul class="hist">' + dup.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : ''); A.refresh(); });
        };
      }).catch(function (e) { $('#amr').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
    };
  }

  /* ---------- one candidate */
  function hist(ev) { return '<h2 class="mt">History</h2><ul class="hist">' + ev.map(function (e) { return '<li>' + esc(A.dt(e.at)) + ' · <b>' + esc(e.action) + '</b> · ' + esc(e.actor || '') + (e.detail ? ' – ' + esc(e.detail) : '') + '</li>'; }).join('') + '</ul>'; }
  function thumbs(types, docs) {
    return '<h2 class="mt">Documents</h2><div class="thumbs">' + types.map(function (x) {
      var d = docs[x.code]; return '<div class="thumb"><b>' + esc(x.label) + '</b><br>' + (d ? A.chip(d.status) + (d.reason ? '<br><small class="mut">' + esc(d.reason) + '</small>' : '') + (x.sensitive || /\.pdf$/i.test(d.path) ? '<button class="btn sec sm vw" data-vw="' + esc(x.code) + '">👁 View</button>' : '<img alt="' + esc(x.label) + '" data-img="' + esc(d.path) + '" data-vw="' + esc(x.code) + '">') + (d.status !== 'Approved' ? '<div class="acts"><button class="btn ok sm" data-ok="' + d.id + '" aria-label="Approve ' + esc(x.label) + '">✔</button><button class="btn bad sm" data-no="' + d.id + '" aria-label="Reject ' + esc(x.label) + '">✖</button></div>' : '') : '<small class="mut">' + (x.required ? 'Missing' : 'Optional – not given') + '</small>') + '</div>';
    }).join('') + '</div>';
  }
  function docWire(p, types, docs, again) {
    $$('[data-img]').forEach(function (i) { A.signed(i.getAttribute('data-img')).then(function (u) { i.src = u; }); });
    $$('[data-vw]').forEach(function (b) { b.onclick = function () { var c = b.getAttribute('data-vw'), x = types.filter(function (y) { return y.code === c; })[0]; if (x.sensitive) A.sb.rpc('log_doc_view', { pid: p.id, what: x.label }).then(function () { }); A.signed(docs[c].path).then(function (u) { b.outerHTML = /\.pdf$/i.test(docs[c].path) ? '<a class="btn sm vw" target="_blank" rel="noopener" href="' + esc(u) + '">📄 Open PDF</a>' : '<a target="_blank" rel="noopener" href="' + esc(u) + '"><img alt="' + esc(x.label) + '" src="' + esc(u) + '"></a>'; }); }; });
    $$('[data-ok]').forEach(function (b) { b.onclick = function () { A.busy(b, A.run(A.sb.from('documents').update({ status: 'Approved', reason: null }).eq('id', b.getAttribute('data-ok')))).then(again, function () { }); }; });
    $$('[data-no]').forEach(function (b) { b.onclick = function () { A.ask('Reject this document', [{ k: 'r', l: 'Reason (the person sees this)', req: 1, full: 1, v: 'Not clear – please upload a clearer photo' }], 'Reject', function (v) { return A.run(A.sb.from('documents').update({ status: 'Rejected', reason: v.r }).eq('id', b.getAttribute('data-no'))); }).then(again); }; });
  }
  function load(id) { return Promise.all([A.run(A.sb.from('people').select('*').eq('id', id).single()), A.run(A.sb.from('doc_types').select('*').order('sort')), A.run(A.sb.from('documents').select('*').eq('person_id', id)), A.run(A.sb.from('events').select('*').eq('person_id', id).order('at', { ascending: false }).limit(40)), A.rank() >= 2 ? A.run(A.sb.from('offers').select('*').eq('person_id', id).order('created_at', { ascending: false }).limit(5)) : []]).then(function (r) { var d = {}; r[2].forEach(function (x) { d[x.type] = x; }); return { p: r[0], types: r[1], docs: d, ev: r[3], offers: r[4] }; }); }
  var head = function (p) { return '<h2>' + esc(p.name) + ' ' + A.chip(p.status, p.status === 'Joined' ? 'Working' : '') + '</h2><p class="sub">' + esc([p.jvg_id || p.temp_id, p.emp_code, '+91 ' + p.phone, p.email, coName(p.company), p.unit, p.post].filter(Boolean).join(' · ')) + (p.interview_at && !p.jvg_id ? ' · ' + esc(A.dt(p.interview_at)) : '') + '</p>'; };
  function detail(id) {
    A.modal(A.spin, true);
    load(id).then(function (x) {
      var p = x.p, r = A.rank(), o = x.offers[0], again = function () { detail(id); A.refresh(); };
      var nx = { 'Documents complete': [['Attended', 'Mark attended', '']], 'Attended': [['Selected', '✔ Selected', 'ok'], ['On hold', 'On hold', 'amb'], ['Not selected', '✖ Not selected', 'bad']], 'On hold': [['Selected', '✔ Selected', 'ok'], ['Not selected', '✖ Not selected', 'bad']], 'Not selected': [['Lined up', '↻ Line up again', 'sec']] }[p.status] || (r >= 2 && (p.status === 'Lined up' || p.status === 'Documents pending') ? [['Attended', 'Mark attended (documents later)', 'sec']] : []);
      var kind = p.status === 'Offer sent' ? 'offer' : p.status === 'Documents pending' ? 'docs' : 'invite';
      $('#mbody').innerHTML = head(p) + '<div class="row">' + A.sendButtons(p, kind) + '<button class="btn sec sm" id="ed">✏️ Edit</button>' + (r >= 1 ? '<button class="btn sec sm" id="ky">🔒 KYC details</button>' : '') + '</div>' + (nx.length ? '<div class="row">' + nx.map(function (n) { return '<button class="btn ' + n[2] + ' sm" data-st="' + esc(n[0]) + '">' + n[1] + '</button>'; }).join('') + '</div>' : '') +
        (r >= 2 && ['Selected', 'Offer sent', 'Accepted'].indexOf(p.status) >= 0 ? '<div class="box"><b>Offer letter</b> ' + (o ? A.chip(o.status) + ' <small>gross ' + A.inr(o.calc.gross) + ' · CTC ' + A.inr(o.calc.ctc) + ' · joining ' + esc(A.d(o.doj)) + '</small>' + (o.answer_note ? '<br><small>Reason: ' + esc(o.answer_note) + '</small>' : '') : '<small class="mut">not made yet</small>') + '<div class="row">' + (o ? '<button class="btn sec sm" id="os">👁 See letter</button>' : '') + (o && o.status === 'Draft' ? '<button class="btn sm" id="osend">📨 Share offer</button>' : '') + (p.status !== 'Accepted' ? '<button class="btn sec sm" id="om">' + (o ? 'Change offer' : '📄 Make offer letter') + '</button>' : '') + '<button class="btn ok sm" id="jn">🎉 Joined</button></div></div>' : '') +
        thumbs(x.types, x.docs) + hist(x.ev);
      docWire(p, x.types, x.docs, again);
      $$('[data-st]').forEach(function (b) { b.onclick = function () { var s = b.getAttribute('data-st'); A.busy(b, A.rpc('set_status', { ids: [id], new_status: s })).then(function () { A.toast('✔ ' + s); again(); }, function () { }); }; });
      if ($('#ky')) $('#ky').onclick = function () { kyc(p, again); };
      $('#ed').onclick = function () { var at = p.interview_at ? new Date(new Date(p.interview_at).getTime() + 330 * 60000).toISOString().slice(0, 16) : ''; A.ask('Edit ' + p.name, [{ k: 'name', l: 'Full name', req: 1, v: p.name }, { k: 'phone', l: 'Mobile', req: 1, v: p.phone }, { k: 'email', l: 'E-mail (gets the login code)', type: 'email', req: A.mode === 'email', v: p.email, ph: 'name@gmail.com' }, { k: 'company', l: 'Company', type: 'select', v: p.company, opts: C.comps.map(function (c) { return [c.code, c.name]; }) }, { k: 'unit', l: 'Unit', v: p.unit }, { k: 'post', l: 'Post', v: p.post }, { k: 'at', l: 'Interview date & time', type: 'datetime-local', v: at }, { k: 'emp_type', l: 'Works for', type: 'select', opts: [['Contract', 'Client (contract)'], ['JVG staff', 'JVG office staff']], v: p.emp_type }, { k: 'notes', l: 'Notes', v: p.notes, full: 1 }], 'Save', function (v) { v.interview_at = iso(v.at); delete v.at; v.email = v.email || null; return A.run(A.sb.from('people').update(v).eq('id', id).select()).then(function (z) { if (!z.length) throw new Error('This person cannot be changed here.'); }); }).then(again); };
      if ($('#os')) $('#os').onclick = function () { A.showLetter({ letter: o.letter, calc: o.calc, accepted: A.acceptedOf(o, p.name) }, o.title + ' – ' + p.name, o.status === 'Draft' ? '<button class="btn" id="osx">📨 Share offer</button>' : '').then(function () { if ($('#osx')) $('#osx').onclick = function () { shareOffers([o], [p], this, again); }; }); };
      if ($('#osend')) $('#osend').onclick = function () { shareOffers([o], [p], this, again); };
      if ($('#om')) $('#om').onclick = function () { offerForm(p, o, again); };
      if ($('#jn')) $('#jn').onclick = function () { joinForm(p, o, again); };
    }).catch(function (e) { $('#mbody').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
  }
  function shareOffers(os, ps, b, again) { A.busy(b, A.rpc('offer_send', { ids: os.map(function (o) { return o.id; }) })).then(function () { return A.notify('offer', ps.map(function (p) { return p.id; })); }).then(function (n) { A.modal('<h2>✔ Offer shared</h2><p>' + (n ? 'An SMS alert has been sent.' : 'It is now in the candidate’s app. Send the message:') + '</p>' + ps.map(function (p) { return '<div class="rq"><b>' + esc(p.name) + '</b><div class="row">' + A.sendButtons(p, 'offer') + '</div></div>'; }).join('')); A.refresh(); }).catch(function () { }); }
  function kyc(p, back) {
    A.rpc('kyc_get', { pid: p.id }).then(function (d) {
      $('#mbody').innerHTML = '<h2>🔒 ' + esc(p.name) + ' – KYC details</h2><p class="sub">This view is written in the history with your name.</p>' + (d ? '<table class="kv">' + A.DET.filter(function (x) { return d[x[0]]; }).map(function (x) { return '<tr><td>' + esc(x[1]) + '</td><td class="n">' + esc(x[0] === 'dob' ? A.d(d.dob) : d[x[0]]) + '</td></tr>'; }).join('') + '</table>' : '<p>Not filled yet. The person fills them in JVG Saathi ▸ My details.</p>') + '<button class="btn sec" id="bk2" style="margin-top:12px">← Back</button>'; $('#bk2').onclick = back;
    }).catch(A.err);
  }
  var PAYF = [['basic', 'Basic'], ['vda', 'VDA'], ['hra', 'HRA'], ['washing', 'Washing allowance'], ['special', 'Special allowance']];
  var payFields = function (v) { return PAYF.map(function (f) { return { k: f[0], l: f[1] + ' (₹ / month)', type: 'number', req: f[0] === 'basic', v: v[f[0]] }; }); };
  function liveCalc() { var tm, box = document.createElement('div'); box.className = 'full'; $('#askF .fgrid').appendChild(box); var go = function () { clearTimeout(tm); tm = setTimeout(function () { var i = {}; PAYF.forEach(function (f) { i[f[0]] = $('#f_' + f[0]).value; }); if (!(+i.basic > 0)) { box.innerHTML = ''; return; } A.rpc('ctc_calc', { i: i }).then(function (c) { box.innerHTML = '<div class="note">Bonus ' + A.inr(c.bonus) + ' · <b>Gross ' + A.inr(c.gross) + '</b> · deductions ' + A.inr(c.deductions) + ' · <b>Net ' + A.inr(c.net) + '</b> · <b>CTC ' + A.inr(c.ctc) + '</b></div>'; }).catch(function () { }); }, 300); }; PAYF.forEach(function (f) { $('#f_' + f[0]).oninput = go; }); go(); }
  function offerForm(p, o, again) {
    var f = (o && o.fields) || {};
    A.ask('Offer letter – ' + p.name, [{ k: 'designation', l: 'Designation', req: 1, v: f.designation || p.post }, { k: 'location', l: 'Work location', v: f.location || p.unit }, { k: 'doj', l: 'Joining date', type: 'date', req: 1, v: f.doj }].concat(payFields(f)).concat([{ k: 'report_place', l: 'Report at', v: f.report_place }, { k: 'report_time', l: 'Reporting time', v: f.report_time, ph: '9:00 AM' }, { k: 'shift', l: 'Shift', v: f.shift }, { k: 'bring', l: 'Documents to bring', v: f.bring }]), 'Preview letter', function (v) { return A.rpc('offer_save', { pid: p.id, f: v }); }).then(function (o2) { if (!o2) { return; } A.showLetter({ letter: o2.letter, calc: o2.calc }, o2.title + ' – ' + p.name, '<button class="btn" id="osx">📨 Share offer</button><button class="btn sec" id="obk">← Back to change</button>').then(function () { $('#osx').onclick = function () { shareOffers([o2], [p], this, again); }; $('#obk').onclick = function () { offerForm(p, o2, again); }; }); });
    liveCalc();
  }
  function joinForm(p, o, again) {
    A.run(A.sb.from('shifts').select('*').eq('company', p.company).order('code')).then(function (sh) {
      return A.ask('Mark ' + p.name + ' as Joined', [{ k: 'doj', l: 'Joined on', type: 'date', req: 1, v: p.doj && p.doj <= A.today() ? p.doj : A.today(), max: A.today() }, { k: 'emp_code', l: 'Client E.CODE (if given)', v: p.emp_code, hint: 'Payslips are matched on it' }, { k: 'unit', l: 'Unit', v: p.unit }, { k: 'dept', l: 'Department', v: p.dept }, { k: 'section', l: 'Section', v: p.section }, { k: 'sub_unit', l: 'Sub-unit', v: p.sub_unit }, { k: 'shift_code', l: 'Shift', type: 'select', first: 'Company default', opts: sh.map(function (s) { return [s.code, s.code + ' · ' + s.name]; }), v: p.shift_code }, { k: 'kit', l: 'Uniform / kit issued (recover as per company rule)', type: 'check' }].concat(p.status === 'Accepted' ? [] : [{ k: 'note', l: 'Offer not accepted in the app – why? (e.g. signed on paper)', req: 1, full: 1 }]), 'Joined – give JVG ID', function (v) { return A.rpc('mark_joined', { pid: p.id, f: v }); }, 'The permanent JVG ID is given now and the person’s app changes to the employee view.');
    }).then(function (id) { if (id) { A.toast('🎉 JVG ID ' + id, 6000); C.tab = 'emp'; A.control(); empDetail(p.id); } }).catch(A.err);
  }

  /* ---------- many offers at once from the CTC format or the client's own sheet */
  function bulkOffers() {
    var cols = [['Pass no.', 18], ['Name', 26], ['Mobile', 14], ['Designation', 20], ['Location', 16], ['Joining date (dd-mm-yyyy)', 16], ['Basic', 11], ['VDA', 11], ['HRA', 11], ['Washing allowance', 12], ['Special allowance', 12], ['Reporting place', 18], ['Reporting time', 14], ['Shift', 10]].map(function (c) { return { h: c[0], w: c[1] }; });
    A.modal('<h2>📄 Offers from Excel</h2><p class="sub">1. Download the CTC format with everyone marked <b>Selected</b>.  2. Fill the salary.  3. Upload it – or upload the client’s own sheet; the columns are matched by their headings.</p><div class="row"><button class="btn sec" id="cf1">⬇ CTC format (selected candidates)</button><button class="btn" id="cu">📥 Upload the filled sheet</button></div><div id="or"></div>', true);
    var sel = function () { return A.rpc('people_list', { stage: 'candidates', st: 'Selected', co: C.co, lim: 500 }).then(function (x) { return x.rows; }); };
    $('#cf1').onclick = function () { A.busy(this, sel().then(function (r) { if (!r.length) throw new Error('Nobody is marked Selected' + (C.co ? ' for ' + coName(C.co) : '') + '.'); return A.xlsx('JVG CTC format', [{ name: 'CTC', freeze: 2, cols: cols, rows: r.map(function (p) { return [p.temp_id, p.name, p.phone, p.post, p.unit]; }) }]); })).catch(function () { }); };
    $('#cu').onclick = function () {
      Promise.all([A.pickFile('.xlsx').then(A.readXlsx), sel()]).then(function (z) {
        $('#or').innerHTML = A.spin; var rows = z[0], ppl = z[1], K = ['pass', 'phone', 'name', 'designation', 'location', 'doj', 'basic', 'vda', 'hra', 'washing', 'special', 'report_time', 'report_place', 'shift'], h = mapCols(rows, K), out = [], bad = [];
        if (h.m.basic === undefined) throw new Error('No "Basic" column was found.');
        rows.slice(h.at + 1).forEach(function (r, i) {
          var g = function (k) { return h.m[k] === undefined ? '' : String(r[h.m[k]] == null ? '' : r[h.m[k]]).trim(); }; if (!g('name') && !g('pass') && !g('phone')) return;
          var ph = g('phone').replace(/\D/g, '').slice(-10), nm = g('name').toLowerCase().replace(/\s+/g, ' '), hit = ppl.filter(function (p) { return g('pass') ? p.temp_id === g('pass').toUpperCase() : ph ? p.phone === ph : p.name.toLowerCase() === nm; });
          if (hit.length !== 1) { bad.push('Row ' + (h.at + i + 2) + ' – ' + (g('name') || g('pass')) + ': ' + (hit.length ? 'more than one candidate has this name – add the mobile' : 'not found among Selected candidates')); return; }
          var f = { designation: g('designation'), location: g('location'), doj: A.isoDate(g('doj')), report_place: g('report_place'), report_time: g('report_time'), shift: g('shift') }; PAYF.forEach(function (q) { f[q[0]] = g(q[0]).replace(/,/g, ''); });
          if (!f.doj) { bad.push(hit[0].name + ': joining date missing or not understood (write 25-12-2026)'); return; } if (!(+f.basic > 0)) { bad.push(hit[0].name + ': Basic is missing'); return; } out.push({ p: hit[0], f: f });
        });
        return Promise.all(out.map(function (o) { return A.rpc('ctc_calc', { i: o.f }).then(function (c) { o.c = c; }); })).then(function () {
          $('#or').innerHTML = (bad.length ? '<p class="err"><b>' + bad.length + ' row(s) left out:</b></p><ul class="hist">' + bad.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' : '') + (out.length ? '<div class="scroll"><table><tr><th>Name</th><th>Designation</th><th>Joining</th><th class="n">Gross</th><th class="n">Net</th><th class="n">CTC</th></tr>' + out.map(function (o) { return '<tr><td>' + esc(o.p.name) + '</td><td>' + esc(o.f.designation || o.p.post) + '</td><td>' + esc(A.d(o.f.doj)) + '</td><td class="n">' + A.inr(o.c.gross) + '</td><td class="n">' + A.inr(o.c.net) + '</td><td class="n">' + A.inr(o.c.ctc) + '</td></tr>'; }).join('') + '</table></div><p class="sub">Check the figures. The letters are made and shared only when you press the button.</p><button class="btn" id="og">📨 Make and share ' + out.length + ' offer(s)</button>' : '');
          if (out.length) $('#og').onclick = function () { A.busy(this, out.reduce(function (q, o) { return q.then(function (ids) { return A.rpc('offer_save', { pid: o.p.id, f: o.f }).then(function (x) { ids.push(x); return ids; }); }); }, Promise.resolve([]))).then(function (os) { var b = document.createElement('button'); shareOffers(os, out.map(function (o) { return o.p; }), b); }, function () { }); };
        });
      }).catch(function (e) { $('#or').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
    };
  }

  /* ================================================================== one employee */
  function empDetail(id) {
    var r = A.rank(); A.modal(A.spin, true);
    Promise.all([load(id), r >= 2 ? A.run(A.sb.from('pay').select('*').eq('person_id', id).order('from_date', { ascending: false }).limit(1)) : [], r >= 2 ? A.run(A.sb.from('issued_docs').select('*').eq('person_id', id).order('at', { ascending: false }).limit(60)) : [], r >= 2 ? A.run(A.sb.from('recoveries').select('*').eq('person_id', id).order('at', { ascending: false })) : []]).then(function (z) {
      var x = z[0], p = x.p, pay = z[1][0], docs = z[2], rec = z[3], work = p.status === 'Joined', again = function () { empDetail(id); };
      $('#mbody').innerHTML = head(p) + '<table class="kv small">' + [['Login e-mail', p.email || (A.mode === 'email' ? 'missing – this person cannot sign in yet' : '')], ['Joined', A.d(p.doj)], ['Exit', p.exit_date ? A.d(p.exit_date) + (p.exit_reason ? ' – ' + p.exit_reason : '') : ''], ['Department', p.dept], ['Section', p.section], ['Sub-unit', p.sub_unit], ['Shift', p.shift_code], ['Salary from ' + (pay ? A.d(pay.from_date) : ''), pay ? 'Basic ' + A.inr(pay.basic) + ' · VDA ' + A.inr(pay.vda) + (+pay.hra ? ' · HRA ' + A.inr(pay.hra) : '') + (+pay.washing ? ' · Washing ' + A.inr(pay.washing) : '') + (+pay.special ? ' · Special ' + A.inr(pay.special) : '') : '']].filter(function (q) { return q[1]; }).map(function (q) { return '<tr><td>' + esc(q[0]) + '</td><td class="n">' + esc(q[1]) + '</td></tr>'; }).join('') + '</table>' +
        '<div class="row">' + A.sendButtons(p, 'payslip') + '<button class="btn sec sm" id="mo">📅 Attendance</button>' + (p.jvg_id ? '<button class="btn sec sm" id="ic">🪪 ID card</button>' : '') + '<button class="btn sec sm" id="ky">🔒 KYC details</button>' + (r >= 2 ? '<button class="btn sec sm" id="ed">✏️ Edit</button>' : '') + (r >= 3 ? '<button class="btn sec sm" id="py">₹ Salary</button>' : '') + (r >= 2 ? '<button class="btn sec sm" id="lt">📄 Make a letter</button><button class="btn sec sm" id="ul">📤 Upload payslip / letter</button>' : '') + (r >= 2 && work ? '<button class="btn bad sm" id="lv">👋 Left</button>' : '') + '</div>' +
        (rec.length ? '<h2 class="mt">Advance & recoveries</h2><table><tr><th>What</th><th class="n">Total</th><th>From</th><th class="n">Months</th></tr>' + rec.map(function (q) { return '<tr><td>' + esc(q.kind) + '</td><td class="n">' + A.inr(q.total) + '</td><td>' + esc(A.monthName(q.start_month)) + '</td><td class="n">' + q.months + '</td></tr>'; }).join('') + '</table>' : '') +
        (docs.length ? '<h2 class="mt">Payslips & letters given</h2><div class="scroll"><table>' + docs.map(function (d, i) { return '<tr><td>' + esc(d.title) + (d.month ? ' · ' + esc(A.monthName(d.month)) : '') + '<br><small class="mut">' + esc(A.d(d.at)) + ' · ' + esc(d.by_name || '') + (d.opened_at ? ' · opened by employee' : '') + '</small></td><td>' + (d.status === 'Withdrawn' ? A.chip('Left', 'Withdrawn') : '') + '</td><td class="n"><button class="btn sec sm" data-dv="' + i + '">Open</button> ' + (d.status === 'Published' ? '<button class="btn sec sm" data-dw="' + d.id + '">Withdraw</button>' : '') + '</td></tr>'; }).join('') + '</table></div>' : '') +
        thumbs(x.types, x.docs) + hist(x.ev);
      docWire(p, x.types, x.docs, again); var on = function (i, f) { if ($(i)) $(i).onclick = f; };
      on('#mo', function () { A.personMonth(p, A.month(), again); }); on('#ic', function () { A.idCard(p, ''); }); on('#ky', function () { kyc(p, again); });
      on('#ed', function () { A.run(A.sb.from('shifts').select('*').eq('company', p.company).order('code')).then(function (sh) { return A.ask('Edit ' + p.name, [{ k: 'emp_code', l: 'Client E.CODE', v: p.emp_code }, { k: 'email', l: 'E-mail (gets the login code)', type: 'email', v: p.email, ph: 'name@gmail.com' }, { k: 'post', l: 'Post', v: p.post }, { k: 'unit', l: 'Unit', v: p.unit }, { k: 'dept', l: 'Department', v: p.dept }, { k: 'section', l: 'Section', v: p.section }, { k: 'sub_unit', l: 'Sub-unit', v: p.sub_unit }, { k: 'shift_code', l: 'Shift', type: 'select', first: 'Company default', opts: sh.map(function (s) { return [s.code, s.code + ' · ' + s.name]; }), v: p.shift_code }, { k: 'weekly_off', l: 'Weekly off (rotational companies)', type: 'select', first: '–', opts: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], v: p.weekly_off }], 'Save', function (v) { return A.rpc('edit_employee', { pid: id, f: v }); }); }).then(function (q) { again(); if (q) A.refresh(); }).catch(A.err); });
      on('#py', function () { A.ask('Salary – ' + p.name, [{ k: 'from_date', l: 'From', type: 'date', req: 1, v: pay ? A.today() : p.doj }].concat(payFields(pay || {})), 'Save salary', function (v) { return A.rpc('set_pay', { pid: id, f: v }); }).then(again); liveCalc(); });
      on('#lt', function () { letterForm(p, again); });
      on('#ul', function () { A.ask('Give a payslip or letter', [{ k: 'type', l: 'Type', type: 'select', opts: ['Payslip', 'Relieving letter', 'Experience letter', 'Appointment letter', 'Increment letter', 'Bonus letter', 'Form 16', 'Full & final settlement', 'ID card', 'Other'] }, { k: 'month', l: 'Month (payslip)', type: 'month' }, { k: 'f', l: 'PDF or photo', type: 'file', req: 1, full: 1 }], 'Give to the employee', function (v) { var f = $('#f_f').files[0]; if (v.type === 'Payslip' && !v.month) throw new Error('Pick the month of the payslip.'); return A.putFile(id, v.type.replace(/\W+/g, '-'), f, 'issued').then(function (path) { return A.run(A.sb.from('issued_docs').insert({ person_id: id, type: v.type, month: v.type === 'Payslip' ? v.month : '', title: v.type, path: path, by_name: S.staff.name })); }); }).then(again); });
      on('#lv', function () { A.ask(p.name + ' has left', [{ k: 'd', l: 'Last working day', type: 'date', req: 1, max: A.today(), v: p.exit_date && p.exit_date <= A.today() ? p.exit_date : A.today() }, { k: 'w', l: 'Reason', req: 1, v: p.exit_reason }], 'Mark as Left', function (v) { return A.rpc('mark_left', { pid: id, d: v.d, why: v.w }); }, 'Punching stops at once. The payslips and letters stay available to the person.').then(function (q) { again(); if (q) A.refresh(); }); });
      $$('[data-dv]').forEach(function (b) { b.onclick = function () { var d = docs[+b.getAttribute('data-dv')]; if (d.path) A.openFile(d.path, d.title); else A.showLetter(d, d.title + ' – ' + p.name); }; });
      $$('[data-dw]').forEach(function (b) { b.onclick = function () { A.busy(b, A.run(A.sb.from('issued_docs').update({ status: 'Withdrawn' }).eq('id', b.getAttribute('data-dw')))).then(again, function () { }); }; });
    }).catch(function (e) { $('#mbody').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
  }
  A.empDetail = empDetail;
  function letterForm(p, again) {
    A.run(A.sb.from('letter_templates').select('code,title').neq('code', 'offer').order('sort')).then(function (t) {
      return A.ask('Make a letter – ' + p.name, [{ k: 'c', l: 'Letter', type: 'select', opts: t.map(function (q) { return [q.code, q.title]; }) }, { k: 'd', l: 'Effective date (increment letter)', type: 'date' }], 'Preview', function (v) { var ex = v.d ? { EffectiveDate: v.d.split('-').reverse().join('-') } : {}; if (v.c === 'increment' && !v.d) throw new Error('Pick the effective date.'); return A.rpc('letter_make', { pid: p.id, tcode: v.c, extra: ex }).then(function (l) { return { v: v, ex: ex, l: l }; }); });
    }).then(function (o) { if (!o) { again(); return; } A.showLetter(o.l, o.l.title + ' – ' + p.name, '<button class="btn" id="lg">📨 Give to the employee</button>').then(function () { $('#lg').onclick = function () { A.busy(this, A.rpc('letter_make', { pid: p.id, tcode: o.v.c, extra: o.ex, publish: true })).then(function () { A.toast('✔ It is in the employee’s app'); again(); }, function () { }); }; }); }).catch(A.err);
  }

  /* ================================================================== approvals */
  A.panes.appr = function () {
    return A.rpc('pending_requests').then(function (q) {
      var mine = q.filter(function (x) { return x.mine; }), oth = q.filter(function (x) { return !x.mine; });
      var card = function (x) { return '<div class="rq"><div><b>' + esc(x.name) + '</b> <small class="mut">' + esc([x.jvg_id, coName(x.company), x.unit].filter(Boolean).join(' · ')) + '</small><br><span class="chip vio">' + esc(x.type) + '</span> ' + esc(A.reqLine(x)) + (x.reason ? '<br><small>“' + esc(x.reason) + '”</small>' : '') + (x.decisions || []).map(function (d) { return '<br><small class="mut">✔ ' + esc(d.by) + (d.note ? ': ' + esc(d.note) : '') + '</small>'; }).join('') + '<br><small class="mut">Sent ' + esc(A.dt(x.created_at)) + (x.mine ? '' : ' · waiting for ' + esc(x.waiting_for)) + '</small></div><div class="row end">' + (x.path ? '<button class="btn sec sm" data-pf="' + esc(x.path) + '">📎 Proof</button>' : '') + (x.type !== 'Ask for a document' && x.type !== 'Change my details' ? '<button class="btn sec sm" data-pm="' + x.person_id + '" data-nm="' + esc(x.name) + '">📅</button>' : '') + (x.mine ? '<button class="btn ok sm" data-yes="' + x.id + '">✔ Approve</button><button class="btn bad sm" data-rej="' + x.id + '">✖ Reject</button>' : '') + '</div></div>'; };
      $('#pane').innerHTML = '<div class="card"><h2>Waiting for you (' + mine.length + ')</h2>' + (mine.map(card).join('') || '<p class="sub">Nothing is waiting for you.</p>') + '</div>' + (oth.length ? '<div class="card"><h2>With others (' + oth.length + ')</h2>' + oth.map(card).join('') + '</div>' : '');
      $$('[data-yes]').forEach(function (b) { b.onclick = function () { A.busy(b, A.rpc('request_decide', { rid: b.getAttribute('data-yes'), ok: true })).then(function (r) { A.toast('✔ ' + r); A.control(); }, function () { }); }; });
      $$('[data-rej]').forEach(function (b) { b.onclick = function () { A.ask('Reject the request', [{ k: 'n', l: 'Reason (the employee sees it)', req: 1, type: 'area' }], 'Reject', function (v) { return A.rpc('request_decide', { rid: b.getAttribute('data-rej'), ok: false, note: v.n }); }).then(function (r) { if (r) A.control(); }); }; });
      $$('[data-pf]').forEach(function (b) { b.onclick = function () { A.openFile(b.getAttribute('data-pf'), 'Proof'); }; });
      $$('[data-pm]').forEach(function (b) { b.onclick = function () { A.personMonth({ id: b.getAttribute('data-pm'), name: b.getAttribute('data-nm') }, A.month()); }; });
    });
  };

  /* ================================================================== gate */
  A.panes.gate = function () {
    $('#pane').innerHTML = '<div class="card gate"><h2>📷 Gate scan</h2><p class="sub">Point the camera at the QR code on the interview pass or JVG ID card, or type the number.</p><button class="btn" id="camOn">Start camera</button><video id="vd" playsinline hidden></video><div class="row nowrap" style="max-width:440px;margin:14px auto 0"><input id="code" aria-label="Pass number" placeholder="JVG-T-2612-0001"><button class="btn sec" id="chk" style="flex:0 0 auto;min-width:0">Check</button></div><div id="res" aria-live="assertive"></div></div>';
    var check = function (code) {
      code = String(code).replace(/^JVGPASS:/, '').trim(); if (!code) return;
      A.rpc('gate_scan', { code: code }).then(function (j) {
        $('#res').innerHTML = '<div class="res ' + (j.ok ? 'ok' : 'bad') + '">' + (j.ok ? '✅ ' : '⛔ ') + esc(j.msg) + (j.name ? '<br><span style="font-size:15px;font-weight:600">' + esc([j.name, j.post, j.company].filter(Boolean).join(' · ')) + '</span>' : '') + '</div>'; if (navigator.vibrate) navigator.vibrate(j.ok ? 80 : [80, 60, 80]);
      }).catch(function (e) { $('#res').innerHTML = '<div class="res bad">' + esc(A.msg(e)) + '</div>'; });
    };
    $('#chk').onclick = function () { check($('#code').value); }; $('#code').onkeydown = function (e) { if (e.key === 'Enter') check(this.value); };
    $('#camOn').onclick = function () { var b = this; A.startCam($('#vd'), check).then(function () { b.hidden = true; }).catch(function () { A.toast('Camera not allowed – type the pass number instead.', 5000); }); };
    return Promise.resolve();
  };
})(window.SA);
