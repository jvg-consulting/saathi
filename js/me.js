/* JVG Saathi – the person's own pages: candidate (documents, pass, offer) and employee (punch, attendance, requests, payslips) */
(function (A) {
  'use strict';
  var $ = A.$, $$ = A.$$, esc = A.esc, t = A.t, S = A.S;
  var te = function (s) { return esc(t(s)); };
  var STEPS = ['Lined up', 'Documents', 'Interview', 'Result', 'Offer', 'Joined'];
  var STEP_OF = { 'Lined up': 0, 'Documents pending': 1, 'Documents complete': 2, 'Attended': 3, 'Selected': 3, 'On hold': 3, 'Not selected': 3, 'Offer sent': 4, 'Accepted': 4, 'Joined': 5, 'Left': 5 };
  var MSG = { 'Lined up': 'Please upload your documents below. As soon as the required ones are in, you get your interview pass.', 'Documents pending': 'Some required documents are still missing or need to be uploaded again.', 'Documents complete': 'All set! Show your interview pass at the gate on the interview day.', 'Attended': 'Thank you for attending. We will update your result here.', 'Selected': 'Congratulations – you are selected! Your offer letter will appear here.', 'On hold': 'Your result is on hold. We will update you soon.', 'Not selected': 'Thank you for your time. You were not selected this time – we will contact you for other openings.', 'Offer sent': 'Your offer letter is ready. Please read it and accept.', 'Accepted': 'Offer accepted – see you on your joining day!' };
  A.me = function () {
    A.app.innerHTML = A.spin;
    A.run(A.sb.from('people').select('*').eq('phone', S.me).maybeSingle()).then(function (p) { S.person = p; if (p.status === 'Joined' || p.status === 'Left') employee(); else candidate(); }).catch(function (e) { A.app.innerHTML = '<div class="card err">' + esc(A.msg(e)) + '</div>'; });
  };

  /* ================================================================== documents list (candidate and employee) */
  function docsHtml(types, docs) {
    return types.map(function (x) {
      var d = docs[x.code], st = d ? d.status : 'Missing', cls = { Approved: 'ok', Rejected: 'bad', Uploaded: 'up' }[st] || '', ic = { Approved: '✅', Rejected: '⚠️', Uploaded: '📤' }[st] || '📄';
      return '<div class="doc"><div class="ic ' + cls + '">' + ic + '</div><div class="t"><b>' + te(x.label) + (x.required ? '' : ' <span class="chip">' + te('optional') + '</span>') + '</b><small>' + (st === 'Missing' ? te('Not uploaded yet') : st === 'Uploaded' ? te('Uploaded – being checked') : st === 'Approved' ? te('Checked') + ' ✔' : te('Please upload again:') + ' ' + esc(d.reason || '')) + '</small></div>' +
        (st === 'Approved' ? '' : '<label class="btn sm up ' + (st === 'Uploaded' ? 'sec' : '') + '"><span>' + (st === 'Missing' ? '📷 ' + te('Upload') : te('Replace')) + '</span><input type="file" accept="image/*,application/pdf" data-up="' + esc(x.code) + '"></label>') + '</div>';
    }).join('');
  }
  function docsWire(after) {
    $$('[data-up]').forEach(function (i) {
      i.onchange = function () {
        if (!i.files[0]) return; var sp = $('span', i.parentNode), old = sp.textContent; sp.textContent = t('Uploading…'); i.disabled = true;
        var type = i.getAttribute('data-up');
        A.putFile(S.person.id, type, i.files[0]).then(function (path) { return A.run(A.sb.from('documents').upsert({ person_id: S.person.id, type: type, path: path, status: 'Uploaded' }, { onConflict: 'person_id,type' })); })
          .then(function () { A.toast('✔ ' + t('Uploaded')); after(); }).catch(function (e) { sp.textContent = old; i.disabled = false; i.value = ''; A.err(e); });
      };
    });
  }
  function loadDocs() { return Promise.all([A.run(A.sb.from('doc_types').select('*').order('sort')), A.run(A.sb.from('documents').select('*').eq('person_id', S.person.id))]).then(function (r) { var d = {}; r[1].forEach(function (x) { d[x.type] = x; }); return { types: r[0], docs: d }; }); }

  /* ================================================================== candidate */
  function candidate() {
    A.topNav(); var p = S.person;
    Promise.all([loadDocs(), A.run(A.sb.from('offers').select('*').order('created_at', { ascending: false }).limit(1)), A.run(A.sb.from('person_details').select('*').maybeSingle())]).then(function (r) {
      var D = r[0], of = r[1][0], det = r[2], req = D.types.filter(function (x) { return x.required; }), have = req.filter(function (x) { return D.docs[x.code] && D.docs[x.code].status !== 'Rejected'; }).length;
      var step = STEP_OF[p.status] || 0, pass = ['Documents complete', 'Attended'].indexOf(p.status) >= 0;
      A.app.innerHTML = '<div class="card"><div class="row nowrap top0"><div><h1>' + te('Hello') + ', ' + esc(p.name.split(' ')[0]) + '</h1><p class="sub" style="margin:0">' + esc([p.post, p.company].filter(Boolean).join(' · ')) + (p.interview_at ? '<br>' + te('Interview') + ' ' + esc(A.dt(p.interview_at)) : '') + '</p></div><div class="rt">' + A.chip(p.status) + '<br><small class="mut">' + esc(p.temp_id || '') + '</small></div></div>' +
        '<div class="steps">' + STEPS.map(function (s, i) { return '<div class="' + (i <= step ? 'on' : '') + '"><i></i>' + te(s) + '</div>'; }).join('') + '</div><p style="margin:10px 0 0">' + te(MSG[p.status] || '') + '</p></div>' +
        (of && p.status !== 'Not selected' ? '<div class="card hi"><h2>📄 ' + te('Your offer letter') + ' ' + A.chip(of.status) + '</h2><p class="sub">' + esc(of.fields.designation || p.post || '') + ' · ' + te('Gross salary') + ' <b>' + A.inr(of.calc.gross) + '</b> ' + te('per month') + ' · ' + te('Joining') + ' <b>' + esc(A.d(of.doj)) + '</b></p>' +
          (of.status === 'Accepted' ? '<div class="note"><b>' + te('On your joining day') + '</b><br>' + [[t('Report at'), of.fields.report_place], [t('Time'), of.fields.report_time], [t('Shift'), of.fields.shift], [t('Bring'), of.fields.bring || t('Original Aadhaar, PAN, bank passbook, certificates and 4 photos')]].filter(function (x) { return x[1]; }).map(function (x) { return esc(x[0]) + ': <b>' + esc(x[1]) + '</b>'; }).join('<br>') + '</div>' : '') +
          '<button class="btn wide" id="ofr">' + te(of.status === 'Sent' ? 'Read and accept' : 'Open the letter') + '</button></div>' : '') +
        (pass ? '<div class="card ctr"><h2>🎫 ' + te('Your interview pass') + '</h2><p class="sub">' + te('Show it on your phone at the gate, or print it.') + '</p><button class="btn" id="showPass">' + te('Open my pass') + '</button></div>' : '') +
        '<div class="card"><h2>📎 ' + te('My documents') + '</h2><p class="sub">' + have + ' / ' + req.length + ' ' + te('required documents uploaded') + '</p><div class="bar"><i style="width:' + Math.round(have / Math.max(1, req.length) * 100) + '%"></i></div><div style="margin-top:12px">' + docsHtml(D.types, D.docs) + '</div></div>' +
        '<div class="card"><h2>📝 ' + te('My details') + '</h2><p class="sub">' + te(det ? 'Filled. You can still correct them until you join.' : 'Father’s name, address, bank account – needed for your offer letter and salary.') + '</p><button class="btn ' + (det ? 'sec' : '') + '" id="det">' + te(det ? 'See / correct' : 'Fill my details') + '</button></div>' + A.langPick();
      docsWire(candidateAgain); A.langWire(candidate);
      if ($('#showPass')) $('#showPass').onclick = function () { A.showPass(p); };
      if ($('#ofr')) $('#ofr').onclick = function () { openOffer(of); };
      $('#det').onclick = function () { details(det || {}).then(function (x) { if (x) candidateAgain(); }); };
    }).catch(function (e) { A.app.innerHTML = '<div class="card err">' + esc(A.msg(e)) + '</div>'; });
  }
  function candidateAgain() { A.me(); }
  var DET = [['father', "Father's / husband's name", 1], ['gender', 'Gender', 1, ['Male', 'Female', 'Other']], ['dob', 'Date of birth', 1, 'date'], ['marital', 'Marital status', 0, ['Single', 'Married', 'Other']], ['blood', 'Blood group', 0, ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']], ['qualification', 'Qualification', 0], ['trade', 'Trade / specialisation', 0],
    ['paddr', 'Permanent address', 1, 'area'], ['caddr', 'Present address', 0, 'area'], ['mail', 'E-mail', 0], ['emergency', 'Emergency contact (name and mobile)', 1], ['aadhaar', 'Aadhaar number', 1], ['aname', 'Name as on Aadhaar', 1], ['pan', 'PAN number', 0], ['bank', 'Bank name', 1], ['branch', 'Branch', 0], ['acct', 'Bank account number', 1], ['ifsc', 'IFSC code', 1], ['uan', 'UAN (old PF number, if any)', 0], ['esic', 'ESIC number (if any)', 0]];
  A.DET = DET;
  function details(v) {
    return A.ask(t('My details'), DET.map(function (d) { return { k: d[0], l: t(d[1]), req: !!d[2], v: v[d[0]], type: Array.isArray(d[3]) ? 'select' : d[3], opts: Array.isArray(d[3]) ? d[3].map(function (x) { return [x, t(x)]; }) : null, first: Array.isArray(d[3]) ? '' : undefined, rows: 2 }; }), t('Save'),
      function (x) { return A.rpc('save_my_details', { d: x }).then(function () { A.toast('✔ ' + t('Saved')); }); }, te('Only JVG’s authorised staff can see this.'));
  }
  A.acceptedOf = function (o, name) { return o.status === 'Accepted' ? { at: o.answered_at, phone: o.answer_phone, name: name, email: o.answer_email, hash: o.answer_hash } : null; };
  function openOffer(o) {
    var p = S.person, L = { letter: o.letter, calc: o.calc, accepted: A.acceptedOf(o, p.name) };
    A.showLetter(L, o.title, o.status === 'Sent' ? '<button class="btn ok" id="acc">✔ ' + te('I accept this offer') + '</button><button class="btn sec" id="dec">' + te('Decline') + '</button>' : '').then(function () {
      if (!$('#acc')) return;
      $('#dec').onclick = function () { A.ask(t('Decline the offer?'), [{ k: 'n', l: t('Reason'), type: 'area', req: true }], t('Decline'), function (v) { return A.rpc('offer_answer', { oid: o.id, accept: false, note: v.n }); }).then(function (x) { if (x) A.me(); }); };
      $('#acc').onclick = function () {
        A.busy(this, A.sendCode(S.login)).then(function () {
          return A.ask(t('Confirm with one-time code'), [{ k: 'c', l: t('6-digit code'), req: true, ph: '••••••' }], t('Accept the offer'), function (v) {
            return A.checkCode(S.login, v.c.replace(/\D/g, '')).catch(function (e) { throw /expired|invalid/i.test(A.msg(e)) ? new Error(t('Wrong or expired code – try again or send a new one.')) : e; }).then(function () { return A.rpc('offer_answer', { oid: o.id, accept: true, device: navigator.userAgent }); });
          }, te('Code sent') + ' ' + esc(A.sentTo(S.login)));
        }).then(function (x) { if (x) { A.toast('🎉 ' + t('Offer accepted'), 5000); A.me(); } }).catch(function () { });
      };
    });
  }
  A.showPass = function (p) {
    A.modal(A.spin);
    A.signed(p.photo_path).then(function (ph) {
      var h = '<div class="pass"><div class="ph"><img src="jvg-logo.png" alt="JVG"><div><b>JVG CONSULTING · INTERVIEW PASS</b><small>JVG Management Consulting Pvt Ltd</small></div></div><div class="pb">' + (ph ? '<img class="photo" src="' + esc(ph) + '" alt="">' : '<div class="photo"></div>') + '<div class="who"><b>' + esc(p.name) + '</b>' + (p.post ? 'Post: ' + esc(p.post) + '<br>' : '') + (p.company ? 'Company: ' + esc(p.company) + (p.unit ? ', ' + esc(p.unit) : '') + '<br>' : '') + (p.interview_at ? esc(A.dt(p.interview_at)) + '<br>' : '') + 'Mobile: ' + esc(p.phone.slice(0, 2) + '••••••' + p.phone.slice(-2)) + '</div></div>' +
        '<div class="pf"><div><small class="mut">Pass number</small><div class="serial">' + esc(p.temp_id) + '</div>' + A.seal + '</div><div class="qr">' + A.qr('JVGPASS:' + p.temp_id) + '</div></div></div>';
      $('#mbody').innerHTML = h + '<div class="row" style="margin-top:14px"><button class="btn" id="pp">🖨 ' + te('Print / save as PDF') + '</button></div><p class="sub">' + te('Valid only with original Aadhaar at the gate.') + '</p>';
      $('#pp').onclick = function () { A.printSheet(h); };
    });
  };

  /* ================================================================== employee */
  var E = { tab: 'home', mon: null };
  // signs of the functions – every function keeps one colour everywhere (colours are in app.css)
  var SIGN = { home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', att: 'M12 3a9 9 0 100 18 9 9 0 000-18M8 12l3 3 5-6', leave: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', pay: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7', let: 'M3 6h18v13H3zM3 7l9 7 9-7', adv: 'M7 5h10M7 9h10M9 5c6 0 6 8 0 8H7l7 7', id: 'M3 5h18v14H3zM8.500 9a1.800 1.800 0 100 3.600 1.800 1.800 0 000-3.600M6 16c.5-2 4.500-2 5 0M14 10h4M14 14h4', fix: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', duty: 'M4 6h16v10H4zM4 11h16M8 16v3M16 16v3', late: 'M12 4a8 8 0 100 16 8 8 0 000-16M12 8v4l3 2', doc: 'M6 3h9l4 4v14H6zM12.500 10v6M9.500 13h6', exit: 'M10 4H5v16h5M14 8l5 4-5 4M19 12H9', req: 'M4 5h16v11H9l-5 4z', me: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c0-8 16-8 16 0' };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SIGN[k] + '"/></svg>'; }, fi = function (k, c) { return '<span class="fi c-' + (c || k) + '">' + svg(k) + '</span>'; };
  function employee() {
    A.topNav(); document.body.classList.add('hasbar'); var left = S.person.status === 'Left'; if (left && (E.tab === 'home' || E.tab === 'att')) E.tab = 'pay';
    var tabs = [['home', 'home', 'Home'], ['att', 'att', 'Attendance'], ['req', 'leave', 'Requests'], ['pay', 'pay', 'Payslips'], ['me', 'id', 'Me']].filter(function (x) { return !left || ['req', 'pay', 'me'].indexOf(x[0]) >= 0; });
    A.app.innerHTML = '<div id="ep"></div><div class="tabbar">' + tabs.map(function (x) { return '<button data-et="' + x[0] + '" class="c-' + x[1] + (E.tab === x[0] ? ' on' : '') + '"' + (E.tab === x[0] ? ' aria-current="page"' : '') + '><i>' + svg(x[0]) + '</i>' + te(x[2]) + '</button>'; }).join('') + '</div>';
    $$('[data-et]').forEach(function (b) { b.onclick = function () { A.stopCam(); E.tab = b.getAttribute('data-et'); employee(); window.scrollTo(0, 0); }; });
    $('#ep').innerHTML = A.spin;
    ({ home: home, att: attendance, req: requests, pay: payDocs, me: mePage })[E.tab]().catch(function (e) { $('#ep').innerHTML = '<div class="card"><p class="err">' + esc(A.msg(e)) + '</p><button class="btn" id="rt">' + te('Try again') + '</button></div>'; $('#rt').onclick = employee; });
  }
  var monthOf = function (m) { return A.rpc('person_month', { pid: S.person.id, mon: m }); };
  function home() {
    return monthOf(A.month()).then(function (m) {
      var p = S.person, pl = (m.plan || [])[0] || {}, L = m.last, isIn = L && L.kind === 'in' && Date.now() - new Date(L.at) < 20 * 3600e3, r = m.rules, td = (m.summary.days || {})[+A.today().slice(8)], noP = r.punch_method === 'No punch', s = m.summary;
      $('#ep').innerHTML = '<div class="hero2"><h1>' + te('Hello') + ', ' + esc(p.name.split(' ')[0]) + '</h1><p>' + esc([p.jvg_id || p.emp_code, p.post, p.company, p.unit].filter(Boolean).join(' · ')) + '</p></div>' +
        '<div class="card punch ' + (isIn ? 'in' : '') + '"><div class="clock" id="clk"></div><p>' + (pl.kind === 'work' ? te('Today’s shift') + ' <b>' + esc(pl.shift_code) + '</b> · ' + esc(A.tm(pl.s_start) + ' – ' + A.tm(pl.s_end)) : te(pl.kind === 'PH' ? 'Today is a holiday' : 'Today is your weekly off')) + '</p>' +
        (noP ? '<p class="sub">' + te('Your attendance is marked at the factory.') + '</p>' : '<button class="pbtn" id="pun">' + te(isIn ? 'Punch OUT' : 'Punch IN') + '</button><p class="sub">' + (isIn ? te('In since') + ' <b>' + esc(A.tm(L.at)) + '</b>' : td && td.i ? te('In') + ' <b>' + esc(td.i) + '</b> · ' + te('Out') + ' <b>' + esc(td.u || '–') + '</b>' : te('You are not in yet.')) + '</p>') + '<video id="pv" playsinline hidden></video></div>' +
        '<div class="fgridx">' + [['att', 'Attendance'], ['leave', 'Leave'], ['pay', 'Payslips'], ['let', 'Letters'], r.advance === 'Allowed' ? ['adv', 'Advance'] : ['fix', 'Correct attendance'], ['id', 'ID card']].map(function (x) { return '<button class="fx1" data-go="' + x[0] + '">' + fi(x[0]) + te(x[1]) + '</button>'; }).join('') + '</div>' +
        '<div class="kpis k3"><div class="kpi"><small>' + te('Days to pay') + '</small><b>' + s.payable + '</b></div><div class="kpi"><small>' + te('Late') + '</small><b>' + s.lates + '</b></div><div class="kpi"><small>' + te('OT hours') + '</small><b>' + s.ot_hours + '</b></div><div class="kpi"><small>' + te('Leave left') + '</small><b>' + m.leave.left + '</b></div>' + '</div>' +
        '<div class="card"><h2>' + te('Next 7 days') + '</h2><div class="wk">' + (m.plan || []).map(function (d) { return '<div class="' + d.kind + '"><small>' + esc(new Date(d.day + 'T12:00:00Z').toLocaleDateString(A.lang() === 'en' ? 'en-IN' : A.lang() + '-IN', { weekday: 'short' })) + '</small><b>' + d.day.slice(8) + '</b><span>' + esc(d.kind === 'work' ? d.shift_code : d.kind) + '</span></div>'; }).join('') + '</div></div>';
      var tick = function () { var c = $('#clk'); if (!c) return; c.textContent = A.tm(new Date()); setTimeout(tick, 5000); }; tick();
      $$('[data-go]').forEach(function (b) { b.onclick = function () { var g = b.getAttribute('data-go'), rq = { leave: 'Leave', adv: 'Advance', fix: 'Correct attendance' }[g]; if (rq) return ask(rq); E.go = g; E.tab = { att: 'att', pay: 'pay', let: 'pay', id: 'me' }[g]; A.stopCam(); employee(); window.scrollTo(0, 0); }; });
      if ($('#pun')) $('#pun').onclick = function () { punch(isIn ? 'out' : 'in', r.punch_method, this); };
    });
  }
  function punch(kind, method, b) {
    var old = b.textContent; b.disabled = true; b.textContent = t('Please wait…');
    var qr = method === 'GPS' ? Promise.resolve(null) : new Promise(function (ok, no) { b.textContent = t('Scan the factory QR'); A.startCam($('#pv'), function (q) { if (/^JVGSITE:/.test(q)) { A.stopCam(); $('#pv').hidden = true; ok(q); } }).catch(function () { no(new Error(t('Camera is not allowed. Allow the camera for JVG Saathi.'))); }); });
    qr.then(function (q) { b.textContent = t('Finding your location…'); return (method === 'Factory QR' ? Promise.resolve({}) : A.gps()).then(function (c) { return A.rpc('punch', { kind_: kind, lat_: c.latitude, lng_: c.longitude, acc_: c.accuracy, qr: q }); }); })
      .then(function (r) { if (navigator.vibrate) navigator.vibrate(80); A.toast('✔ ' + t(kind === 'in' ? 'Punched IN' : 'Punched OUT') + ' ' + A.tm(r.at) + (r.site ? ' · ' + r.site : ''), 5000); employee(); })
      .catch(function (e) { b.disabled = false; b.textContent = old; A.stopCam(); A.ask(t('Not recorded'), [], 'OK', null, esc(A.msg(e))); });
  }
  A.DAY = { P: 'Present', HD: 'Half day', A: 'Absent', WO: 'Weekly off', PH: 'Holiday', PL: 'Paid leave', LOP: 'Leave without pay', OD: 'On duty', MP: 'Out punch missing' };
  A.calendar = function (mon, days) {
    var y = +mon.slice(0, 4), m = +mon.slice(5), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), f = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), h = '';
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(function (d) { h += '<div class="dh">' + te(d) + '</div>'; }); for (var i = 0; i < f; i++) h += '<div></div>';
    for (var d = 1; d <= n; d++) { var x = (days || {})[d]; h += '<button class="dd ' + (x ? 's' + x.s : '') + '" data-day="' + mon + '-' + ('0' + d).slice(-2) + '"><b>' + d + '</b><span>' + (x ? x.s + (x.l ? '<em>L</em>' : '') : '') + '</span></button>'; }
    return '<div class="cal">' + h + '</div>';
  };
  A.dayInfo = function (x) { return x ? '<p><b>' + te(A.DAY[x.s]) + '</b>' + (x.i ? '<br>' + te('In') + ' ' + esc(x.i) + ' · ' + te('Out') + ' ' + esc(x.u || '–') : '') + (x.l ? '<br>⏰ ' + te('Late') : '') + (x.o ? '<br>OT ' + (x.o / 60).toFixed(1) + ' h' : '') + (x.n ? '<br><span class="mut">' + esc(x.n) + '</span>' : '') + '</p>' : '<p class="sub">' + te('Nothing recorded for this day.') + '</p>'; };
  A.sumTable = function (s) { return '<table class="kv">' + [['Present', s.present], ['Half day', s.half], ['On duty', s.od], ['Paid leave', s.pl], ['Weekly off', s.wo], ['Holiday', s.ph], ['Leave without pay', s.lop], ['Absent', s.absent], ['Out punch missing', s.missing], ['Late days', s.lates], ['Cut for late coming (days)', s.late_cut], ['Extra cut for absence (days)', s.penalty], ['OT hours', s.ot_hours]].filter(function (x) { return +x[1] || x[0] === 'Present' || x[0] === 'Absent'; }).map(function (x) { return '<tr><td>' + te(x[0]) + '</td><td class="n">' + x[1] + '</td></tr>'; }).join('') + '<tr class="b"><td>' + te('Days to pay') + '</td><td class="n">' + s.payable + ' / ' + s.basis + '</td></tr></table>'; };
  function attendance() {
    E.mon = E.mon || A.month();
    return monthOf(E.mon).then(function (m) {
      var e = m.estimate;
      $('#ep').innerHTML = '<div class="card"><div class="row nowrap top0"><h2>' + fi('att') + te('My attendance') + '</h2><select id="mon" aria-label="Month" style="max-width:180px">' + A.monthOpts(6, E.mon) + '</select></div>' + A.calendar(E.mon, m.summary.days) + '<p class="sub">' + te('Tap a day to see the times or to ask for a correction.') + '</p>' + A.sumTable(m.summary) + '</div>' +
        '<div class="card"><h2>' + fi('leave') + te('Leave') + '</h2><p>' + te('Credited') + ' <b>' + m.leave.credited + '</b> · ' + te('Used') + ' <b>' + m.leave.used + '</b> · ' + te('Left') + ' <b>' + m.leave.left + '</b></p></div>' +
        (e ? '<div class="card"><h2>₹ ' + te('Salary so far (estimate)') + '</h2><table class="kv"><tr><td>' + te('Earned gross') + '</td><td class="n">' + A.inr(e.earned) + '</td></tr>' + [['OT', e.ot, 1], ['PF', e.pf, -1], ['ESI', e.esi, -1], [t('Professional tax'), e.pt, -1], [t('Advance / uniform'), e.recovery, -1]].filter(function (x) { return +x[1]; }).map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td class="n">' + (x[2] < 0 ? '– ' : '') + A.inr(x[1]) + '</td></tr>'; }).join('') + '<tr class="b"><td>' + te('Estimated in hand') + '</td><td class="n">' + A.inr(e.net) + '</td></tr></table><p class="sub">' + te('Only an estimate from the days recorded till now. The payslip is final.') + '</p></div>' : '');
      $('#mon').onchange = function () { E.mon = this.value; $('#ep').innerHTML = A.spin; attendance().catch(A.err); };
      $$('[data-day]').forEach(function (b) { b.onclick = function () { var d = b.getAttribute('data-day'), x = (m.summary.days || {})[+d.slice(8)]; A.modal('<h2>' + esc(A.d(d)) + '</h2>' + A.dayInfo(x) + (d <= A.today() ? '<button class="btn" id="cor">' + te('Correct attendance') + '</button>' : '')); if ($('#cor')) $('#cor').onclick = function () { ask('Correct attendance', d, x); }; }; });
    });
  }

  /* ---------- requests */
  var reqTypes = function (r) { return [['Leave', 'leave', 'leave'], ['Correct attendance', 'fix', 'fix'], ['On duty', 'duty', 'att'], ['Late permission', 'late', 'doc']].concat(r && r.advance === 'Allowed' ? [['Advance', 'adv', 'adv']] : []).concat([['Ask for a document', 'doc', 'let'], ['Change my details', 'me', 'id'], ['Resignation', 'exit', 'exit']]); };
  var rqWire = function () { $$('[data-rq]').forEach(function (b) { b.onclick = function () { ask(b.getAttribute('data-rq')); }; }); };
  var FLD = [['phone', 'Mobile number'], ['email', 'E-mail for login'], ['bank', 'Bank name'], ['branch', 'Branch'], ['acct', 'Bank account number'], ['ifsc', 'IFSC code'], ['paddr', 'Permanent address'], ['caddr', 'Present address'], ['mail', 'E-mail'], ['uan', 'UAN'], ['esic', 'ESIC number'], ['marital', 'Marital status'], ['emergency', 'Emergency contact (name and mobile)']];
  A.fieldName = function (k) { return (FLD.filter(function (f) { return f[0] === k; })[0] || [k, k])[1]; };
  function ask(type, day, x) {
    var why = { k: 'reason', l: t('Reason'), type: 'area', req: true }, T = A.today(), f = {
      'Leave': [{ k: 'from', l: t('From'), type: 'date', req: 1, v: day || T }, { k: 'to', l: t('To'), type: 'date', req: 1, v: day || T }, why], 'On duty': [{ k: 'from', l: t('From'), type: 'date', req: 1, v: day || T }, { k: 'to', l: t('To'), type: 'date', req: 1, v: day || T }, why],
      'Correct attendance': [{ k: 'from', l: t('Date'), type: 'date', req: 1, v: day || T, max: T }, { k: 'in', l: t('In time'), type: 'time', req: 1, v: x && x.i }, { k: 'out', l: t('Out time'), type: 'time', req: 1, v: x && x.u }, why], 'Late permission': [{ k: 'from', l: t('Date'), type: 'date', req: 1, v: day || T }, why],
      'Advance': [{ k: 'amount', l: t('Amount (₹)'), type: 'number', req: 1 }, { k: 'months', l: t('Pay back in (months)'), type: 'select', opts: [1, 2, 3, 4, 5, 6], v: 1 }, why], 'Ask for a document': [{ k: 'doc', l: t('Which document?'), type: 'select', opts: ['Payslip', 'Experience Certificate', 'Employment Confirmation Letter', 'Relieving Letter', 'Form 16', 'Other'].map(function (d) { return [d, t(d)]; }) }, { k: 'reason', l: t('Details'), type: 'area' }],
      'Change my details': [{ k: 'field', l: t('What has changed?'), type: 'select', opts: FLD.map(function (d) { return [d[0], t(d[1])]; }) }, { k: 'value', l: t('New value'), req: 1 }, { k: 'reason', l: t('Reason'), type: 'area' }], 'Resignation': [{ k: 'from', l: t('Last working day'), type: 'date', req: 1, min: T }, why]
    }[type], proof = ['Leave', 'Change my details', 'Correct attendance'].indexOf(type) >= 0;
    if (proof) f.push({ k: '_f', l: t('Photo / proof (optional)'), type: 'file', full: true });
    A.ask(t(type), f, t('Send'), function (v) {
      var fl = proof && $('#f__f').files[0]; delete v._f;
      return (fl ? A.putFile(S.person.id, 'proof', fl) : Promise.resolve(null)).then(function (path) { if (path) v.path = path; return A.rpc('request_add', { t: type, f: v }); });
    }, type === 'Resignation' ? te('Your supervisor and HR will speak to you before it is approved.') : '').then(function (r) { if (r) { A.toast('✔ ' + t('Sent')); E.tab = 'req'; employee(); } });
  }
  A.reqLine = function (q) {
    var d = q.data || {}; return [q.from_day ? A.d(q.from_day) + (q.to_day && q.to_day !== q.from_day ? ' → ' + A.d(q.to_day) : '') : '', d['in'] ? d['in'].slice(0, 5) + ' – ' + d.out.slice(0, 5) : '', q.amount ? A.inr(q.amount) + (d.months ? ' · ' + d.months + ' month(s)' : '') : '', d.field ? A.fieldName(d.field) + ' → ' + d.value : '', d.doc || ''].filter(Boolean).join(' · ');
  };
  function requests() {
    return Promise.all([A.run(A.sb.from('requests').select('*').eq('person_id', S.person.id).order('created_at', { ascending: false }).limit(50)), S.person.status === 'Left' ? null : monthOf(A.month())]).then(function (r) {
      var tp = r[1] ? reqTypes(r[1].rules) : [['Ask for a document', 'doc', 'let']];
      $('#ep').innerHTML = '<div class="card"><h2>' + te('New request') + '</h2><div class="fgridx">' + tp.map(function (x) { return '<button class="fx1" data-rq="' + x[0] + '">' + fi(x[1], x[2]) + te(x[0]) + '</button>'; }).join('') + '</div></div><div class="card"><h2>' + te('My requests') + '</h2>' + (r[0].length ? r[0].map(function (q) {
        return '<div class="rq"><div><b>' + te(q.type) + '</b> ' + A.chip(q.status) + '<br><small>' + esc(A.reqLine(q)) + '</small>' + (q.reason ? '<br><small class="mut">' + esc(q.reason) + '</small>' : '') + (q.decisions || []).map(function (d) { return '<br><small>' + (d.ok ? '✔ ' : '✖ ') + esc(d.by) + (d.note ? ': ' + esc(d.note) : '') + '</small>'; }).join('') + (q.status === 'Pending' ? '<br><small class="mut">' + te('Waiting for') + ': ' + te(q.chain[q.step]) + '</small>' : '') + '</div>' + (q.status === 'Pending' ? '<button class="btn sec sm" data-can="' + q.id + '">' + te('Cancel') + '</button>' : '') + '</div>';
      }).join('') : '<p class="sub">' + te('Nothing sent yet.') + '</p>') + '</div>';
      rqWire(); $$('[data-can]').forEach(function (b) { b.onclick = function () { A.busy(b, A.rpc('request_cancel', { rid: b.getAttribute('data-can') })).then(employee, function () { }); }; });
    });
  }
  /* ---------- payslips & letters */
  function payDocs() {
    return Promise.all([A.run(A.sb.from('issued_docs').select('*').eq('person_id', S.person.id).order('month', { ascending: false }).order('at', { ascending: false }).limit(200)), A.run(A.sb.from('offers').select('*').eq('status', 'Accepted').limit(5))]).then(function (r) {
      var all = r[0], ps = all.filter(function (d) { return d.type === 'Payslip'; }), ot = all.filter(function (d) { return d.type !== 'Payslip'; });
      var line = function (d, i) { return '<div class="doc">' + fi(d.type === 'Payslip' ? 'pay' : 'let') + '<div class="t"><b>' + esc(d.month ? A.monthName(d.month) : d.title) + '</b><small>' + esc(d.month ? d.title : A.d(d.at)) + '</small></div><button class="btn sm" data-od="' + i + '">' + te('Open') + '</button></div>'; };
      $('#ep').innerHTML = '<div class="card"><h2>' + fi('pay') + te('Payslips') + '</h2>' + (ps.length ? ps.map(function (d) { return line(d, all.indexOf(d)); }).join('') : '<p class="sub">' + te('Your payslips will appear here every month.') + '</p>') + '</div><div class="card" id="lets"><h2>' + fi('let') + te('Letters') + '</h2>' + (ot.length || r[1].length ? ot.map(function (d) { return line(d, all.indexOf(d)); }).join('') + r[1].map(function (o, i) { return '<div class="doc">' + fi('let') + '<div class="t"><b>' + esc(o.title) + '</b><small>' + te('Accepted') + ' ' + esc(A.d(o.answered_at)) + '</small></div><button class="btn sm" data-of="' + i + '">' + te('Open') + '</button></div>'; }).join('') : '<p class="sub">' + te('No letters yet.') + '</p>') + '</div>';
      if (E.go === 'let') $('#lets').scrollIntoView({ block: 'center' }); E.go = '';
      $$('[data-od]').forEach(function (b) { b.onclick = function () { var d = all[+b.getAttribute('data-od')]; A.sb.rpc('doc_opened', { did: d.id }).then(function () { }); if (d.path) A.openFile(d.path, d.title); else A.showLetter(d, d.title); }; });
      $$('[data-of]').forEach(function (b) { b.onclick = function () { var o = r[1][+b.getAttribute('data-of')]; A.showLetter({ letter: o.letter, calc: o.calc, accepted: A.acceptedOf(o, S.person.name) }, o.title); }; });
    });
  }
  function mePage() {
    return Promise.all([loadDocs(), A.run(A.sb.from('person_details').select('*').maybeSingle()), A.company()]).then(function (r) {
      var p = S.person, d = r[1], mask = function (v) { return v ? '••••' + String(v).slice(-4) : '–'; }, co = r[2];
      $('#ep').innerHTML = '<div class="card"><h2>' + esc(p.name) + '</h2><table class="kv">' + [['JVG ID', p.jvg_id], ['E.Code', p.emp_code], [t('Company'), p.company], [t('Unit'), p.unit], [t('Post'), p.post], [t('Joined'), A.d(p.doj)], [t('Mobile'), '+91 ' + p.phone], [t('E-mail'), p.email]].concat(d ? [['Aadhaar', mask(d.aadhaar)], [t('Bank account number'), mask(d.acct)], ['UAN', d.uan], ['ESIC', d.esic]] : []).filter(function (x) { return x[1]; }).map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td class="n">' + esc(x[1]) + '</td></tr>'; }).join('') + '</table>' +
        '<div class="row" style="margin-top:12px">' + (p.jvg_id && p.status === 'Joined' ? '<button class="btn" id="idc">🪪 ' + te('My ID card') + '</button>' : '') + (d ? '<button class="btn sec" id="chg">' + te('Change my details') + '</button>' : '<button class="btn sec" id="fil">' + te('Fill my details') + '</button>') + '</div></div>' +
        '<div class="card"><h2>📎 ' + te('My documents') + '</h2>' + docsHtml(r[0].types, r[0].docs) + '</div>' + (co.support_phone || co.support_mail ? '<div class="card"><h2>' + te('Help') + '</h2><p>' + (co.support_phone ? '<a href="tel:' + esc(co.support_phone) + '">' + esc(co.support_phone) + '</a> ' : '') + (co.support_mail ? '<a href="mailto:' + esc(co.support_mail) + '">' + esc(co.support_mail) + '</a>' : '') + '</p></div>' : '') + A.langPick();
      docsWire(employee); A.langWire(employee);
      if ($('#idc')) $('#idc').onclick = function () { A.idCard(p, d && d.emergency); };
      if (E.go === 'id' && $('#idc')) $('#idc').click(); E.go = '';
      if ($('#chg')) $('#chg').onclick = function () { ask('Change my details'); }; if ($('#fil')) $('#fil').onclick = function () { details({}).then(function (x) { if (x) employee(); }); };
    });
  }
})(window.SA);
