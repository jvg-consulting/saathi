/* JVG Saathi – letters (screen + PDF), ID card, QR posters, Excel files */
(function (A) {
  'use strict';
  var esc = A.esc, n2 = function (n) { return Math.round(+n || 0).toLocaleString('en-IN'); };
  A.salaryRows = function (c) {   // [label, amount, kind]   zero rows are hidden, as in the Premier letter
    var r = [['BASIC', c.basic], ['VDA', c.vda], ['HRA', c.hra], ['Washing Allowance', c.washing], ['Special Allowance', c.special], ['Statutory Bonus', c.bonus], ['Total Gross', c.gross, 'b'], ['Deductions', null, 'h'], ['Professional Tax', c.pt], ['ESI – Employee', c.esi_ee], ['PF – Employee', c.pf_ee], ['Total Deductions', c.deductions, 'b'], ['Net Pay', c.net, 'b'], ['Employer contributions', null, 'h'], ['PF – Employer', c.pf_er], ['ESI – Employer', c.esi_er], ['Gratuity', c.gratuity], ['Total CTC', c.ctc, 'b']];
    return r.filter(function (x) { return x[2] || +x[1] > 0; });
  };
  A.salaryTable = function (c) { return '<table class="sal"><tr><th>Salary per month</th><th class="n">₹</th></tr>' + A.salaryRows(c).map(function (r) { return '<tr class="' + (r[2] || '') + '"><td>' + r[0] + '</td><td class="n">' + (r[1] == null ? '' : n2(r[1])) + '</td></tr>'; }).join('') + '</table>'; };
  var blocks = function (t) {
    return String(t || '').split('\n').map(function (l) {
      l = l.trim(); var m;
      if (!l) return { t: 'gap' }; if (l === '[salary]') return { t: 'salary' }; if (l === '[sign]') return { t: 'sign' };
      if (/^# /.test(l)) return { t: 'h', x: l.slice(2) }; if ((m = l.match(/^(\d+)\.\s+(.*)$/))) return { t: 'li', n: m[1], x: m[2] };
      return { t: 'p', x: l };
    });
  };
  var company = null;
  A.company = function () { return company ? Promise.resolve(company) : A.run(A.sb.from('settings').select('value').eq('key', 'company').single()).then(function (r) { return (company = r.value); }); };
  A.companyReset = function () { company = null; };
  A.letterHtml = function (L, co) {   // L = {letter, calc, accepted:{at, phone, name, hash}}
    return '<div class="letter"><div class="lh"><img src="jvg-logo.png" alt="JVG"><div><b>' + esc(co.name) + '</b><small>' + esc(co.address || '') + '</small></div></div>' + blocks(L.letter).map(function (b) {
      return b.t === 'gap' ? '<div class="g"></div>' : b.t === 'h' ? '<h3>' + esc(b.x) + '</h3>' : b.t === 'li' ? '<div class="li"><span>' + b.n + '.</span><p>' + esc(b.x) + '</p></div>' : b.t === 'salary' ? (L.calc ? A.salaryTable(L.calc) : '') :
        b.t === 'sign' ? '<div class="sg"><p>For <b>' + esc(co.name) + '</b></p><p class="ln">' + esc(co.signatory || 'Authorised Signatory') + '</p></div>' + (L.accepted ? stamp(L.accepted) : '') : '<p>' + esc(b.x) + '</p>';
    }).join('') + '</div>';
  };
  var stamp = function (a) { return '<div class="acc"><b>✔ Accepted by the candidate in JVG Saathi</b><br>' + esc(a.name) + ' · +91 ' + esc(a.phone) + (a.email ? ' · ' + esc(a.email) : '') + ' · ' + esc(A.dt(a.at)) + ' · confirmed with one-time code<br><small>Letter fingerprint: ' + esc(String(a.hash || '').slice(0, 32)) + '</small></div>'; };
  var logo = null;
  var getLogo = function () { return logo ? Promise.resolve(logo) : fetch('jvg-logo.png').then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(logo = f.result); }; f.readAsDataURL(b); }); }); };
  /* the same letter as a real A4 PDF with letterhead and page numbers */
  A.letterPdf = function (L, name) {
    return Promise.all([A.lib('jspdf.umd.min.js'), A.company(), getLogo()]).then(function (r) {
      var co = r[1], d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), X = 20, W = 170, y = 0, BOT = 276;
      var cl = function (s) { return String(s).replace(/₹\s?/g, 'Rs. ').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/·/g, '|').replace(/✔ /g, ''); };
      var head = function () { d.addImage(r[2], 'PNG', X, 10, 26, 20); d.setFont('helvetica', 'bold'); d.setFontSize(13.5); d.setTextColor(30, 27, 75); d.text(cl(co.name), X + 32, 18); d.setFont('helvetica', 'normal'); d.setFontSize(9); d.setTextColor(80); d.text(cl(co.address || ''), X + 32, 23.5); d.setDrawColor(49, 46, 129); d.setLineWidth(.6); d.line(X, 33, X + W, 33); d.setTextColor(20); y = 42; };
      var need = function (h) { if (y + h > BOT) { d.addPage(); head(); } };
      var para = function (t, x, w, o) { o = o || {}; d.setFont('helvetica', o.b ? 'bold' : 'normal'); d.setFontSize(o.s || 10.5); var ls = d.splitTextToSize(cl(t), w); ls.forEach(function (l, i) { need(5); d.setFont('helvetica', o.b ? 'bold' : 'normal'); d.setFontSize(o.s || 10.5); d.text(l, o.c ? X + W / 2 : x, y, o.c ? { align: 'center' } : i < ls.length - 1 && !o.nj ? { align: 'justify', maxWidth: w } : undefined); y += 5; }); };
      head();
      blocks(L.letter).forEach(function (b) {
        if (b.t === 'gap') y += 2.5; else if (b.t === 'h') { y += 1; para(b.x, X, W, { b: 1, s: 13, c: 1 }); y += 2; }
        else if (b.t === 'li') { var h = d.setFontSize(10.5).splitTextToSize(cl(b.x), W - 9).length; need(Math.min(h, 3) * 5); d.setFont('helvetica', 'normal'); d.text(b.n + '.', X, y); para(b.x, X + 9, W - 9); y += 1.6; }
        else if (b.t === 'p') { para(b.x, X, W, { nj: b.x.length < 90 }); y += .8; }
        else if (b.t === 'salary' && L.calc) {
          var rows = A.salaryRows(L.calc), rh = 6; need((rows.length + 1) * rh + 4); y -= 2;
          [['Salary per month', 'Rs.', 'h']].concat(rows).forEach(function (q) { var k = q[2]; if (k === 'h') { d.setFillColor(238, 242, 255); d.rect(X + 15, y, 140, rh, 'F'); } d.setDrawColor(190); d.setLineWidth(.2); d.rect(X + 15, y, 140, rh); d.setFont('helvetica', k ? 'bold' : 'normal'); d.setFontSize(10); d.text(cl(q[0]), X + 18, y + 4.2); if (q[1] != null) d.text(typeof q[1] === 'string' ? q[1] : n2(q[1]), X + 152, y + 4.2, { align: 'right' }); y += rh; }); y += 7;
        } else if (b.t === 'sign') {
          need(34); y += 3; var y0 = y; para('For ' + co.name, X, W, { b: 1, nj: 1 }); y += 16; para(co.signatory || 'Authorised Signatory', X, W, { nj: 1 });
          if (L.accepted) { var bx = X + 84, bw = W - 84; d.setDrawColor(22, 163, 74); d.setFillColor(240, 253, 244); d.roundedRect(bx, y0 - 5, bw, 27, 2, 2, 'FD'); d.setFont('helvetica', 'bold'); d.setFontSize(9.5); d.text('Accepted by the candidate in JVG Saathi', bx + 4, y0 + .5); d.setFont('helvetica', 'normal'); d.setFontSize(8.5); d.text(cl(L.accepted.name + ' | +91 ' + L.accepted.phone), bx + 4, y0 + 5.5); d.text(cl(A.dt(L.accepted.at) + ' | one-time code by ' + (L.accepted.email ? 'e-mail' : 'SMS')), bx + 4, y0 + 10); d.setFontSize(6); if (L.accepted.email) { d.setFontSize(7.5); d.text(L.accepted.email, bx + 4, y0 + 20.5); } d.setFontSize(6); d.text('Letter fingerprint: ' + String(L.accepted.hash || '').slice(0, 32), bx + 4, y0 + 14.5); d.text(String(L.accepted.hash || '').slice(32), bx + 4, y0 + 17.5); }
        }
      });
      var n = d.getNumberOfPages(); for (var i = 1; i <= n; i++) { d.setPage(i); d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(110); d.text('Page ' + i + ' of ' + n, X + W, 288, { align: 'right' }); }
      var blob = d.output('blob'); if (name) A.save(blob, name + '.pdf'); return blob;
    });
  };
  A.showLetter = function (L, title, buttons) {   // buttons: html placed under the letter
    A.modal(A.spin, true);
    return A.company().then(function (co) {
      A.$('#mbody').innerHTML = '<h2>' + esc(title) + '</h2>' + A.letterHtml(L, co) + '<div class="row noprint" style="margin-top:14px"><button class="btn sec" id="lpdf">⬇ ' + A.t('Download PDF') + '</button>' + (buttons || '') + '</div>';
      A.$('#lpdf').onclick = function () { A.busy(this, A.letterPdf(L, title)).catch(function () { }); };
    }).catch(function (e) { A.$('#mbody').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
  };

  var printSheet = function (html) { var o = A.$('#print') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'print' })); o.innerHTML = html; document.body.classList.add('printing'); var im = A.$$('img', o), left = im.filter(function (i) { return !i.complete; }).length, go = function () { setTimeout(function () { window.print(); document.body.classList.remove('printing'); }, 80); }; if (!left) go(); else im.forEach(function (i) { if (!i.complete) i.onload = i.onerror = function () { if (!--left) go(); }; }); };
  A.printSheet = printSheet;
  // approved seal: put a file called seal.png next to index.html; until then the plain round text seal is shown
  A.seal = '<div class="seal"><span>JVG<br>CONSULTING<br>✦ VERIFIED ✦</span><img src="seal.png" alt="" onload="this.parentNode.classList.add(\'img\')" onerror="this.remove()"></div>';
  A.idCard = function (p, emergency) {
    A.modal(A.spin);
    Promise.all([A.signed(p.photo_path), A.company(), A.run(A.sb.from('companies').select('name').eq('code', p.company || '').maybeSingle())]).then(function (r) {
      var co = r[1], h = '<div class="idw"><div class="idc"><div class="it"><img src="jvg-logo.png" alt="JVG"><b>' + esc(co.name) + '</b></div>' + (r[0] ? '<img class="ip" src="' + esc(r[0]) + '" alt="">' : '<div class="ip"></div>') + '<div class="in">' + esc(p.name) + '</div><div class="ir">' + esc(p.post || '') + '</div><div class="ii">' + esc(p.jvg_id || '') + '</div><div class="ic2">' + esc((r[2] || {}).name || p.company || '') + (p.unit ? ' · ' + esc(p.unit) : '') + '</div></div>' +
        '<div class="idc bk"><div class="iq">' + A.qr('JVGPASS:' + (p.jvg_id || p.temp_id)) + '</div><table><tr><td>JVG ID</td><td><b>' + esc(p.jvg_id || '') + '</b></td></tr>' + (p.emp_code ? '<tr><td>E.Code</td><td><b>' + esc(p.emp_code) + '</b></td></tr>' : '') + '<tr><td>Joined</td><td>' + esc(A.d(p.doj)) + '</td></tr><tr><td>Emergency</td><td>' + esc(emergency || '–') + '</td></tr></table><small>If found, please return to ' + esc(co.name) + ', ' + esc(co.address || '') + (co.support_phone ? ' · ' + esc(co.support_phone) : '') + '</small></div></div>';
      A.$('#mbody').innerHTML = '<h2>🪪 ' + A.t('JVG ID card') + '</h2>' + h + '<div class="row" style="margin-top:14px"><button class="btn" id="idp">🖨 ' + A.t('Print / save as PDF') + '</button></div>';
      A.$('#idp').onclick = function () { printSheet(h); };
    }).catch(function (e) { A.$('#mbody').innerHTML = '<p class="err">' + esc(A.msg(e)) + '</p>'; });
  };
  A.poster = function (o) { printSheet('<div class="poster"><img src="icon-512.png" alt=""><h1>' + esc(o.title) + '</h1><p>' + esc(o.sub) + '</p><div class="pq">' + A.qr(o.qr) + '</div><p><b>' + esc(o.foot) + '</b></p>' + (o.lines || []).map(function (l) { return '<p class="l">' + esc(l) + '</p>'; }).join('') + '<img class="pl" src="jvg-logo.png" alt=""></div>'); };

  /* ---------- Excel */
  A.xlsx = function (name, sheets) {   // sheets: [{name, cols:[{h, w, f}], rows:[[…]], note}]
    return A.lib('exceljs.min.js').then(function () {
      var wb = new ExcelJS.Workbook(); sheets.forEach(function (s) {
        var ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1, xSplit: s.freeze || 0 }] });
        ws.columns = s.cols.map(function (c) { return { width: c.w || 14, style: c.f ? { numFmt: c.f } : {} }; });
        var h = ws.getRow(1); s.cols.forEach(function (c, i) { h.getCell(i + 1).value = c.h; }); h.eachCell(function (c) { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF312E81' } }; c.numFmt = 'General'; c.alignment = { wrapText: true, vertical: 'middle' }; });
        s.rows.forEach(function (r) { ws.addRow(r); }); if (s.lists) s.lists.forEach(function (l) { l.cells.forEach(function (a) { ws.getCell(a).dataValidation = { type: 'list', allowBlank: true, formulae: ['"' + l.v.join(',') + '"'] }; }); });
      });
      return wb.xlsx.writeBuffer();
    }).then(function (b) { A.save(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name + '.xlsx'); });
  };
  var cell = function (v) { if (v == null) return ''; if (v instanceof Date) return v.toISOString().slice(0, 10); if (typeof v === 'object') { if (v.result !== undefined) return cell(v.result); if (v.richText) return v.richText.map(function (x) { return x.text; }).join(''); if (v.text) return cell(v.text); return ''; } return v; };
  A.readXlsx = function (file) {   // → first sheet as rows of plain values
    if (!/\.xlsx$/i.test(file.name)) return Promise.reject(new Error('Please choose an Excel .xlsx file (in Excel: Save as ▸ Excel Workbook).'));
    return A.lib('exceljs.min.js').then(function () { return file.arrayBuffer(); }).then(function (b) { return new ExcelJS.Workbook().xlsx.load(b); }).then(function (wb) { var out = []; wb.worksheets[0].eachRow({ includeEmpty: true }, function (r) { var a = []; for (var i = 1; i <= r.cellCount; i++) a.push(cell(r.getCell(i).value)); out.push(a); }); return out; });
  };
  A.pickFile = function (accept) { return new Promise(function (ok) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = function () { if (i.files[0]) ok(i.files[0]); }; i.click(); }); };
  // dates typed as 25-12-2026, 25/12/2026, 2026-12-25 → 2026-12-25
  A.isoDate = function (v) { v = String(v || '').trim(); var m; if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[0].slice(0, 10); if ((m = v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/)) && +m[2] <= 12 && +m[1] <= 31) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); return ''; };
})(window.SA);
