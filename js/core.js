/* JVG Saathi – core: helpers, languages, sign-in, start.  Security is enforced by the database rules, not by these pages. */
window.SA = (function () {
  'use strict';
  var A = {}, CFG = window.SAATHI || {}, app = document.getElementById('app'), nav = document.getElementById('nav');
  var $ = A.$ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = A.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = A.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  A.app = app; A.CFG = CFG;

  /* ---------- languages (worker screens) */
  var LANG = 'en'; try { LANG = localStorage.getItem('saathi_lang') || 'en'; } catch (e) { }
  A.t = function (s) { var d = (window.SA_TEXT || {})[s]; return LANG === 'en' || !d ? s : (d[LANG === 'hi' ? 0 : 1] || s); };
  A.lang = function () { return LANG; };
  A.langPick = function (redraw) {
    return '<div class="lang">' + [['en', 'English'], ['hi', 'हिन्दी'], ['te', 'తెలుగు']].map(function (l) { return '<button data-lang="' + l[0] + '" class="' + (LANG === l[0] ? 'on' : '') + '">' + l[1] + '</button>'; }).join('') + '</div>';
  };
  A.langWire = function (redraw) { $$('[data-lang]').forEach(function (b) { b.onclick = function () { LANG = b.getAttribute('data-lang'); try { localStorage.setItem('saathi_lang', LANG); } catch (e) { } document.documentElement.lang = LANG; redraw(); }; }); };

  /* ---------- small tools */
  A.toast = function (t, ms) { var el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('on'); }, ms || 3200); };
  A.msg = function (e) { var m = (e && (e.message || e.error_description)) || String(e); return /Failed to fetch|NetworkError|Load failed/i.test(m) ? A.t('No internet connection. Please try again.') : m; };
  A.err = function (e) { A.toast('⚠ ' + A.msg(e), 7000); };
  var onClose = null;
  A.modal = function (html, wide) { $('#mbody').innerHTML = html; $('#modal').hidden = false; $('.mbox').classList.toggle('wide', !!wide); $('#modal').scrollTop = 0; document.body.style.overflow = 'hidden'; };
  A.closeModal = function () { $('#modal').hidden = true; $('#mbody').innerHTML = ''; document.body.style.overflow = ''; var f = onClose; onClose = null; if (f) f(); };
  $('#mx').onclick = A.closeModal;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) A.closeModal(); });
  A.spin = '<div class="loading"><div class="spin"></div></div>';
  var TZ = 'Asia/Kolkata';
  A.d = function (v) { if (!v) return ''; var d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00Z') : new Date(v); return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ }); };
  A.tm = function (v) { return v ? new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ }) : ''; };
  A.dt = function (v) { return v ? A.d(v) + ' · ' + A.tm(v) : ''; };
  A.today = function () { return new Date().toLocaleDateString('en-CA', { timeZone: TZ }); };
  A.addDays = function (d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  A.month = function (n) { var p = A.today().split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1 + (n || 0), 15)); return d.toISOString().slice(0, 7); };
  A.monthName = function (m) { return new Date(m + '-15T12:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); };
  A.monthOpts = function (n, sel) { var o = ''; for (var i = 0; i < n; i++) { var m = A.month(-i); o += '<option value="' + m + '"' + (m === sel ? ' selected' : '') + '>' + A.monthName(m) + '</option>'; } return o; };
  A.inr = function (n) { return n == null || n === '' ? '–' : '₹' + Math.round(+n).toLocaleString('en-IN'); };
  A.short = function (n) { n = +n || 0; var a = Math.abs(n); return a >= 1e7 ? '₹' + (n / 1e7).toFixed(2) + ' Cr' : a >= 1e5 ? '₹' + (n / 1e5).toFixed(1) + ' L' : A.inr(n); };
  A.opts = function (list, sel, first) { return (first !== undefined ? '<option value="">' + esc(first) + '</option>' : '') + list.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(sel == null ? '' : sel) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join(''); };
  var CHIP = { 'Documents complete': 'ok', 'Attended': 'vio', 'Selected': 'ok', 'Joined': 'ok', 'Accepted': 'ok', 'Approved': 'ok', 'Not selected': 'bad', 'Rejected': 'bad', 'Left': 'bad', 'Declined': 'bad', 'On hold': 'amb', 'Documents pending': 'amb', 'Pending': 'amb', 'Offer sent': 'vio', 'Sent': 'vio', 'Uploaded': 'vio' };
  A.chip = function (s, label) { return '<span class="chip ' + (CHIP[s] || '') + '">' + esc(label || A.t(s)) + '</span>'; };
  A.run = function (p) { return p.then(function (r) { if (r && r.error) throw r.error; return r ? r.data : null; }); };
  A.rpc = function (f, a) { return A.run(A.sb.rpc(f, a || {})); };
  A.lib = function (file) { A._l = A._l || {}; return A._l[file] || (A._l[file] = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'lib/' + file; s.onload = ok; s.onerror = function () { A._l[file] = null; no(new Error(A.t('No internet connection. Please try again.'))); }; document.head.appendChild(s); })); };
  A.busy = function (b, p) { var t = b.innerHTML; b.disabled = true; return p.then(function (x) { b.disabled = false; b.innerHTML = t; return x; }, function (e) { b.disabled = false; b.innerHTML = t; A.err(e); throw e; }); };
  A.save = function (blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name.replace(/[^\w .()\-]+/g, '-'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); };

  /* A.ask('Title', [{k,l,type,opts,v,req,ph,full,hint}], 'Save') → Promise(values) ; the pop-up stays open until `go` succeeds */
  A.ask = function (title, fields, okText, go, note) {
    return new Promise(function (done) {
      var fin = false; onClose = null;
      A.modal('<h2>' + esc(title) + '</h2>' + (note ? '<p class="sub">' + note + '</p>' : '') + '<form id="askF"><div class="fgrid">' + fields.map(function (f) {
        var id = 'f_' + f.k, a = ' id="' + id + '" name="' + f.k + '"' + (f.req ? ' required' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.max ? ' max="' + f.max + '"' : '') + (f.min ? ' min="' + f.min + '"' : '');
        var v = f.v == null ? '' : f.v, h;
        if (f.type === 'select') h = '<select' + a + '>' + A.opts(f.opts, v, f.first) + '</select>';
        else if (f.type === 'area') h = '<textarea rows="' + (f.rows || 3) + '"' + a + '>' + esc(v) + '</textarea>';
        else if (f.type === 'check') return '<label class="chk full" for="' + id + '"><input type="checkbox" id="' + id + '" name="' + f.k + '"' + (v ? ' checked' : '') + '> ' + esc(f.l) + '</label>';
        else h = '<input type="' + (f.type || 'text') + '"' + (f.type === 'number' ? ' step="any" min="0" inputmode="decimal"' : '') + a + ' value="' + esc(v) + '">';
        return '<div class="' + (f.full || f.type === 'area' ? 'full' : '') + '"><label for="' + id + '">' + esc(f.l) + (f.req ? ' *' : '') + '</label>' + h + (f.hint ? '<small class="mut">' + esc(f.hint) + '</small>' : '') + '</div>';
      }).join('') + '</div><div class="err" id="askE" role="alert"></div><div class="row end"><button type="button" class="btn sec" id="askX">' + esc(A.t('Cancel')) + '</button><button class="btn" id="askO">' + esc(okText || A.t('Save')) + '</button></div></form>');
      onClose = function () { if (!fin) done(null); };
      $('#askX').onclick = A.closeModal;
      $('#askF').onsubmit = function (e) {
        e.preventDefault(); var v = {}, fm = e.target; fields.forEach(function (f) { var el = fm.elements[f.k]; v[f.k] = f.type === 'check' ? el.checked : el.value.trim(); });
        var b = $('#askO'); b.disabled = true; $('#askE').textContent = '';
        Promise.resolve(go ? go(v) : v).then(function (r) { fin = true; A.closeModal(); done(r == null ? v : r); }).catch(function (x) { b.disabled = false; $('#askE').textContent = A.msg(x); });
      };
      var fi = $('#askF input:not([type=checkbox]),#askF select,#askF textarea'); if (fi && window.innerWidth > 700) fi.focus();
    });
  };
  A.sure = function (text, okText, go) { return A.ask(text, [], okText, go); };

  /* photos are made small (max 1600 px, JPEG) so the store holds thousands of documents */
  A.shrink = function (file) {
    return new Promise(function (ok) {
      if (!/^image\//.test(file.type)) { ok(file); return; }
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { URL.revokeObjectURL(u); ok(b || file); }, 'image/jpeg', 0.72);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); }; img.src = u;
    });
  };
  A.putFile = function (pid, name, file, sub) {
    if (file.size > 12 * 1048576) return Promise.reject(new Error(A.t('This file is too big.')));
    return A.shrink(file).then(function (b) {
      if (!/^(image\/(jpeg|png)|application\/pdf)$/.test(b.type)) throw new Error(A.t('Only photos and PDF files can be uploaded.'));
      if (b.size > 4 * 1048576) throw new Error(A.t('This file is too big.') + ' (4 MB)');
      var path = pid + '/' + (sub ? sub + '/' : '') + name + '-' + Date.now() + (b.type === 'application/pdf' ? '.pdf' : b.type === 'image/png' ? '.png' : '.jpg');
      return A.run(A.sb.storage.from('docs').upload(path, b, { contentType: b.type, upsert: false })).then(function () { return path; });
    });
  };
  A.signed = function (path) { return path ? A.sb.storage.from('docs').createSignedUrl(path, 600).then(function (r) { return r.data ? r.data.signedUrl : ''; }) : Promise.resolve(''); };
  A.openFile = function (path, title) {
    A.modal('<h2>' + esc(title || '') + '</h2>' + A.spin, true);
    A.signed(path).then(function (u) {
      if (!u) throw new Error(A.t('The file could not be opened.'));
      $('#mbody').innerHTML = '<h2>' + esc(title || '') + '</h2>' + (/\.pdf$/i.test(path) ? '<p class="sub">' + esc(A.t('PDF file')) + '</p>' : '<img src="' + esc(u) + '" alt="' + esc(title || '') + '" style="width:100%;border-radius:12px">') +
        '<div class="row" style="margin-top:12px"><a class="btn" target="_blank" rel="noopener" href="' + esc(u) + '">' + esc(A.t('Open / download')) + '</a></div>';
    }).catch(function (e) { $('#mbody').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
  };
  A.qr = function (text) { var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); };

  /* camera QR reader: one at a time */
  var cam = null;
  A.stopCam = function () { if (cam) { cam.getTracks().forEach(function (t) { t.stop(); }); cam = null; } };
  A.startCam = function (video, got) {
    return A.lib('jsQR.js').then(function () { return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); }).then(function (s) {
      A.stopCam(); cam = s; var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), last = '', at = 0; video.hidden = false; video.srcObject = s; video.play();
      (function tick() {
        if (cam !== s) return; if (!document.body.contains(video)) { A.stopCam(); return; }
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          c.width = video.videoWidth; c.height = video.videoHeight; x.drawImage(video, 0, 0);
          var q = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
          if (q && q.data && (q.data !== last || Date.now() - at > 5000)) { last = q.data; at = Date.now(); got(q.data); }
        }
        requestAnimationFrame(tick);
      })();
    });
  };
  A.gps = function () {
    return new Promise(function (ok, no) {
      if (!navigator.geolocation) { no(new Error(A.t('This phone gives no location.'))); return; }
      navigator.geolocation.getCurrentPosition(function (p) { ok(p.coords); }, function (e) { no(new Error(e.code === 1 ? A.t('Location is blocked. Allow location for JVG Saathi in the phone settings.') : A.t('Location not found. Switch on GPS and stand in the open.'))); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    });
  };

  /* ---------- state + sign-in */
  var S = A.S = { me: null, staff: null, person: null, as: '' };
  // the code goes to a mobile (SMS) or an e-mail address, as set in config.js ▸ login
  var MODE = A.mode = ['sms', 'both'].indexOf(CFG.login) >= 0 ? CFG.login : 'email';
  A.isMail = function (x) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); };
  A.sendCode = function (x) { return A.run(A.sb.auth.signInWithOtp(A.isMail(x) ? { email: x } : { phone: '+91' + x })); };
  A.checkCode = function (x, code) { return A.run(A.sb.auth.verifyOtp(A.isMail(x) ? { email: x, token: code, type: 'email' } : { phone: '+91' + x, token: code, type: 'sms' })); };
  A.sentTo = function (x) { return A.isMail(x) ? x + ' – ' + A.t('look in Spam too') : '+91 ' + x; };
  function login() {
    nav.innerHTML = '';
    app.innerHTML = '<div class="login card"><div class="hero"><img src="icon-192.png" alt=""><h1 style="margin-top:12px">' + A.t('Welcome to JVG Saathi') + '</h1><p class="sub">' + A.t(MODE === 'sms' ? 'Sign in with your mobile number – we send a 6-digit code by SMS.' : MODE === 'email' ? 'Sign in with your e-mail – we send a 6-digit code to it.' : 'Sign in with your mobile number or e-mail – we send a 6-digit code.') + '</p></div>' + A.langPick() +
      (MODE === 'sms' ? '<label for="ph">' + A.t('Mobile number') + '</label><div class="row nowrap"><input value="+91" disabled aria-label="Country code" style="flex:0 0 70px;min-width:0;text-align:center"><input id="ph" inputmode="numeric" maxlength="10" placeholder="' + A.t('10-digit mobile') + '" autocomplete="tel-national"></div>' :
        '<label for="ph">' + A.t(MODE === 'email' ? 'E-mail' : 'Mobile number or e-mail') + '</label><input id="ph" type="' + (MODE === 'email' ? 'email' : 'text') + '" autocapitalize="none" spellcheck="false" placeholder="name@gmail.com" autocomplete="email">') +
      '<button class="btn wide" id="send" style="margin-top:14px">' + A.t('Send code') + '</button><div class="err" id="e1" role="alert"></div>' +
      '<div id="step2" hidden><label for="otp">' + A.t('6-digit code') + '</label><input id="otp" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••">' +
      '<button class="btn wide" id="ver" style="margin-top:14px">' + A.t('Sign in') + '</button><div class="err" id="e2" role="alert"></div><p class="sub" style="text-align:center"><button class="link" id="again">' + A.t('Send the code again') + '</button></p></div></div>';
    A.langWire(login);
    var phone = function () { var v = $('#ph').value.trim().toLowerCase(); return MODE === 'email' || v.indexOf('@') >= 0 ? v : v.replace(/\D/g, '').slice(-10); }, sentAt = 0, going = false;
    var send = function () {
      var p = phone(); $('#e1').textContent = '';
      if (!(MODE !== 'sms' && A.isMail(p)) && !(MODE !== 'email' && /^[6-9]\d{9}$/.test(p))) { $('#e1').textContent = A.t(MODE === 'sms' ? 'Enter a valid 10-digit mobile number.' : MODE === 'email' ? 'Enter a valid e-mail address.' : 'Enter a valid mobile number or e-mail.'); return; }
      if (Date.now() - sentAt < 60000) { A.toast(A.t('Please wait one minute before asking again.')); return; }
      var b = $('#send'); b.disabled = true; b.textContent = A.t('Sending…');
      A.rpc('login_allowed', { p: p }).then(function (ok) {
        if (!ok) throw new Error(A.t(A.isMail(p) ? 'This e-mail is not registered with JVG yet. Please ask your JVG recruiter to add it.' : 'This number is not registered with JVG yet. Please ask your JVG recruiter to add you.'));
        return A.sendCode(p);
      }).then(function () { sentAt = Date.now(); $('#step2').hidden = false; b.disabled = false; b.textContent = A.t('Code sent') + ' ✔'; $('#otp').focus(); A.toast(A.t('Code sent') + ' ' + A.sentTo(p), 6000); })
        .catch(function (e) { b.disabled = false; b.textContent = A.t('Send code'); $('#e1').textContent = A.msg(e); });
    };
    $('#send').onclick = send; $('#ph').onkeydown = function (e) { if (e.key === 'Enter') send(); }; $('#again').onclick = send;
    var verify = function () {
      var c = $('#otp').value.replace(/\D/g, ''); $('#e2').textContent = ''; if (going) return;
      if (c.length !== 6) { $('#e2').textContent = A.t('Enter the 6-digit code.'); return; }
      going = true; var b = $('#ver'); b.disabled = true;
      A.checkCode(phone(), c).then(start).catch(function (e) { going = false; b.disabled = false; $('#e2').textContent = /expired|invalid/i.test(A.msg(e)) ? A.t('Wrong or expired code – try again or send a new one.') : A.msg(e); });
    };
    $('#ver').onclick = verify; $('#otp').oninput = function () { if (this.value.replace(/\D/g, '').length === 6) verify(); };
  }
  A.logout = function () { A.stopCam(); A.sb.auth.signOut().then(function () { S.me = S.staff = S.person = null; S.as = ''; login(); }); };
  A.topNav = function (extra) { nav.innerHTML = (extra || '') + (S.staff && S.person ? '<button class="btn sec sm" id="sw">' + (S.as === 'me' ? 'Saathi Control' : 'My page') + '</button>' : '') + '<button class="btn sec sm" id="lo">' + A.t('Sign out') + '</button>'; $('#lo').onclick = A.logout; if ($('#sw')) $('#sw').onclick = function () { A.stopCam(); S.as = S.as === 'me' ? '' : 'me'; A.open(); }; };
  A.open = function () { document.body.classList.remove('hasbar'); if (S.staff && S.as !== 'me') A.control(); else A.me(); };
  function start() {
    app.innerHTML = A.spin;
    return A.sb.auth.getSession().then(function (r) {
      var s = r.data.session; if (!s) { login(); return; }
      S.login = s.user.phone ? String(s.user.phone).replace(/\D/g, '').slice(-10) : String(s.user.email || '').toLowerCase();
      return A.rpc('my_phone').then(function (ph) { S.me = ph || '-'; return Promise.all([A.run(A.sb.from('staff').select('*').eq('phone', S.me).eq('active', true).maybeSingle()), A.run(A.sb.from('people').select('*').eq('phone', S.me).maybeSingle())]).then(function (x) {
        S.staff = x[0]; S.person = x[1];
        if (!S.staff && !S.person) { A.topNav(); app.innerHTML = '<div class="card"><h2>' + A.t('No record found') + '</h2><p>' + A.t('You are not registered with JVG yet. Please ask your JVG recruiter to add you.') + '</p></div>'; return; }
        A.open();
      }); });
    }).catch(function (e) { app.innerHTML = '<div class="card"><h2>' + A.t('Could not load') + '</h2><p class="err">' + esc(A.msg(e)) + '</p><button class="btn" onclick="location.reload()">' + A.t('Try again') + '</button></div>'; });
  }
  A.boot = function () {
    if (!CFG.url || /PASTE/.test(CFG.url + CFG.key)) { app.innerHTML = '<div class="card"><h2>Not connected yet</h2><p>Open <b>config.js</b> and paste the Supabase Project URL and the anon / publishable key (setup guide, step 5).</p></div>'; return; }
    A.sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true } });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
    A.sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && S.me) { S.me = null; login(); } });
    document.documentElement.lang = LANG; start();
  };
  return A;
})();
