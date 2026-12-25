/* 走行スケジュールのExcel（.xlsx）をブラウザの中だけで読み取る（外部には送らない） */
(function () {
  var S = window.SCHED;
  /* ---------- xlsx（zip）を読む ---------- */
  function unzip(buf) {
    var dv = new DataView(buf), n = buf.byteLength, e = -1, i;
    for (i = n - 22; i >= 0 && i > n - 66000; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Excelファイル（.xlsx）として読み取れませんでした。パスワード付きのファイルや古い形式（.xls）は、.xlsx で保存し直してください。');
    var cnt = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), out = {}, td = new TextDecoder();
    for (i = 0; i < cnt; i++) {
      var nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      out[td.decode(new Uint8Array(buf, p + 46, nl))] = { m: dv.getUint16(p + 10, true), s: dv.getUint32(p + 20, true), o: dv.getUint32(p + 42, true) }; p += 46 + nl + xl + cl;
    }
    return function (name) {
      var f = out[name]; if (!f) return Promise.resolve('');
      var st = f.o + 30 + dv.getUint16(f.o + 26, true) + dv.getUint16(f.o + 28, true), b = new Uint8Array(buf, st, f.s);
      if (!f.m) return Promise.resolve(td.decode(b));
      return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
  }
  function xml(t) { return new DOMParser().parseFromString(t, 'application/xml'); }
  function tags(n, t) { return [].slice.call(n.getElementsByTagNameNS('*', t)); }
  /* ふりがな（rPh）を除いた文字 */
  function text(n) { return tags(n, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); }
  function colNo(r) { var c = 0; for (var i = 0; i < r.length; i++) { var x = r.charCodeAt(i); if (x < 65) break; c = c * 26 + x - 64; } return c; }
  /* 戻り値：[{name, rows:{行:{列:値}}, hid:{非表示の行:1}}] */
  S.readXlsx = function (buf) {
    return Promise.resolve().then(function () {
      var get = unzip(buf);
      return Promise.all([get('xl/workbook.xml'), get('xl/_rels/workbook.xml.rels'), get('xl/sharedStrings.xml')]).then(function (t) {
        if (!t[0]) throw new Error('Excelファイル（.xlsx）ではないようです。');
        var rel = {}, ss = t[2] ? tags(xml(t[2]), 'si').map(text) : [];
        tags(xml(t[1]), 'Relationship').forEach(function (r) { rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/xl\/|^\//, ''); });
        return Promise.all(tags(xml(t[0]), 'sheet').filter(function (s) { return !/hidden/i.test(s.getAttribute('state') || ''); }).map(function (s) {
          var id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
          return get('xl/' + rel[id]).then(function (x) {
            var o = { name: s.getAttribute('name'), rows: {}, hid: {} };
            tags(xml(x), 'row').forEach(function (r) {
              var no = +r.getAttribute('r'), row = {}; if (/^(1|true)$/.test(r.getAttribute('hidden') || '')) o.hid[no] = 1;
              tags(r, 'c').forEach(function (c) {
                var ty = c.getAttribute('t'), v = tags(c, 'v')[0], w = ty === 'inlineStr' ? text(c) : v ? v.textContent : ''; if (ty === 's' && w !== '') w = ss[+w]; if (ty === 'e') w = '';
                w = clean(w); if (w) row[colNo(c.getAttribute('r'))] = w;
              });
              o.rows[no] = row;
            });
            return o;
          });
        }));
      });
    });
  };
  function clean(v) { v = String(v == null ? '' : v).replace(/\r/g, '').replace(/[ 　]+\n|\n[ 　]+/g, '\n').trim(); return /^\d+\.0+$/.test(v) ? v.replace(/\.0+$/, '') : v; }
  /* ---------- 走行スケジュールの表として読む ---------- */
  function fw(s) { return String(s).normalize('NFKC'); }
  /* 日付のマスなら [月,日,年]（Excelの日付か「1/5」の形） */
  function dateOf(v) {
    v = fw(v || ''); var m;
    if (/^\d{5}(\.\d+)?$/.test(v) && +v > 36000 && +v < 73000) { var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5); return [d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCFullYear()]; }
    if ((m = v.match(/^(?:\d{4}[\/年-])?(\d{1,2})[\/月-](\d{1,2})日?\s*(?:[(].[)])?$/)) && +m[1] <= 12 && +m[2] <= 31) return [+m[1], +m[2]];
    return null;
  }
  var p2 = function (n) { return ('0' + n).slice(-2); };
  /* 年はExcelの中の年が古いままのことがあるので、今日にいちばん近い年にする */
  function isoOf(md, today) { var y = +today.slice(0, 4), best = '', t = S.parse(today); [y - 1, y, y + 1].forEach(function (q) { var s = q + '-' + p2(md[0]) + '-' + p2(md[1]); if (!best || Math.abs(S.parse(s) - t) < Math.abs(S.parse(best) - t)) best = s; }); return best; }
  /* シート名の「12.1～10」「12.10～」「1.5~」から期間（月日）を読む */
  function rangeOf(name) { var m = fw(name).match(/(\d{1,2})\.(\d{1,2})\s*[~〜～\-]\s*(?:(\d{1,2})\.)?(\d{1,2})?/); return m ? { f: [+m[1], +m[2]], t: m[4] ? [+(m[3] || m[1]), +m[4]] : null } : null; }
  var NAMES = { '鈴木弥佐子': '鈴木弥左子', '松田': '松田靖之' };
  /* 名前のそろえ方：同じ名前 → 在籍者にいる名前 → 1文字ちがい → 姓だけ。読み替えたものは notes に残す */
  function namer(D, base, notes, over) {
    var here = {}, all = {}; S.ORDER.forEach(function (b) { D.bases[b].members.forEach(function (m) { all[S.nameKey(m.name)] = m.name; if (b === base) here[S.nameKey(m.name)] = m.name; }); });
    return function (raw) {
      var ls = raw.split('\n').map(function (x) { return fw(x).replace(/\s/g, '') && x.replace(/[\s　]/g, ''); }).filter(Boolean), one = ls.join(''), k = function (n) { return here[S.nameKey(n)] || all[S.nameKey(n)]; };
      if (over && over[ls[0]] !== undefined) { notes.over[ls[0]] = 1; return over[ls[0]] ? { name: over[ls[0]], note: '', raw: ls[0] } : null; } /* 確認画面で決めた読み方（空＝載せない） */
      var n = k(one) ? one : ls[0], note = k(one) ? '' : ls.slice(1).join(' '), base0 = n.replace(/[（(].*$/, '').replace(/さん$/, '') || n;
      var hit = k(n) || k(base0) || k(NAMES[base0] || ''); if (hit) { if (S.nameKey(hit) !== S.nameKey(n)) notes.names[n] = hit; return { name: hit, note: note, raw: ls[0] }; }
      n = S.fullName(base0); if (S.inRoster(n) || /^TS/.test(n)) return { name: n, note: note, raw: ls[0] };
      var c = Object.keys(all).filter(function (q) { var z = S.nameKey(n), d = 0; if (q.length !== z.length || z.length < 4) return false; for (var i = 0; i < z.length; i++) if (z[i] !== q[i]) d++; return d === 1; });
      if (c.length !== 1) { var a = Object.keys(here).filter(function (q) { return q.indexOf(S.nameKey(n)) === 0; }); c = a.length === 1 && n.length >= 2 ? a : []; }
      if (c.length === 1) { notes.names[n] = all[c[0]]; return { name: all[c[0]], note: note, raw: ls[0] }; }
      return { name: n, note: note, raw: ls[0] };
    };
  }
  function parseSheet(sh, base, D, today, notes, over) {
    var rs = Object.keys(sh.rows).map(Number).sort(function (a, b) { return a - b; }), hit = [];
    /* 日付の列：左から3列目までに、日付がいちばん多く並んでいる列 */
    var dc = 0, top = 0; [1, 2, 3].forEach(function (c) { var n = rs.filter(function (r) { return dateOf(sh.rows[r][c]); }).length; if (n > top) { top = n; dc = c; } });
    if (top < 3) return null;
    hit = rs.filter(function (r) { return dateOf(sh.rows[r][dc]); }); var r0 = hit[0], hr = r0 - 1, H = sh.rows[hr] || {}, R = sh.rows[hr - 1] || {}, rg = rangeOf(sh.name);
    var f = rg && isoOf(rg.f, today), t = rg && rg.t && isoOf(rg.t, today), cols = [], find = namer(D, base, notes, over), maxc = 0;
    Object.keys(H).forEach(function (c) { maxc = Math.max(maxc, +c); });
    var dcs = {}; for (var c = 1; c <= maxc + 3; c++) if (hit.slice(0, 5).some(function (r) { return dateOf(sh.rows[r][c]); })) dcs[c] = 1;
    var dl = Object.keys(dcs).map(Number), c2 = 0, car = '', ts = 0;
    if (base === '北海道') {
      var cr = {}; rs.filter(function (r) { return r < hr; }).forEach(function (r) { var q = Object.keys(sh.rows[r]).filter(function (c) { return /^[78]\d\d$/.test(sh.rows[r][c]); }); if (q.length > Object.keys(cr).length) { cr = {}; q.forEach(function (c) { cr[c] = sh.rows[r][c]; }); } });
      for (c = 1; c <= maxc; c++) {
        if (cr[c]) car = cr[c]; var n = H[c]; if (!n || dcs[c] || c <= dc) continue;
        var w = /渡[邊邉辺]/.test(n), mi = /三橋/.test(n);
        if (w && mi) { ts = c; continue; }
        if (w && /朝|TS/.test(n) || mi && /夜|TS/.test(n)) cols.push({ c: c, id: w ? 'TS渡邊' : 'TS三橋', name: w ? 'TS渡邊' : 'TS三橋', shift: w ? '1直' : '2直', role: '拠点管理', car: car, note: '' });
        else { var x = find(n); if (!x) { dcs[c] = 1; continue; } cols.push({ c: c, raw: x.raw, id: x.name, name: x.name, shift: '', role: R[c] || '', car: car, note: x.note }); }
      }
    } else {
      rs.filter(function (r) { return r < r0; }).forEach(function (r) { Object.keys(sh.rows[r]).forEach(function (q) { if (/2\s*直/.test(fw(sh.rows[r][q])) && +q > 2) c2 = c2 || +q; }); });
      if (!c2) c2 = dl[1] || 999; var c3 = dl.filter(function (q) { return q > c2; })[0] || 999;
      for (c = dc + 1; c <= maxc; c++) { if (!H[c] || dcs[c]) continue; var y = find(H[c]); if (!y) { dcs[c] = 1; continue; } var s = c > c3 ? 'その他' : c < c2 ? '1直' : '2直'; if (c > c3) { var ex = D.bases[base].members.filter(function (m) { return m.name === y.name; }); if (ex.length === 1) s = ex[0].shift; } /* 表の右外にいる人は、今の登録に合わせる */ cols.push({ c: c, raw: y.raw, id: y.name + '|' + s, name: y.name, shift: s, role: R[c] || '', car: '', note: y.note }); }
    }
    var o = { base: base, sheet: sh.name, days: {}, cols: cols, from: '', to: '' };
    hit.forEach(function (r) {
      var row = sh.rows[r], d = isoOf(dateOf(row[dc]), today); /* 非表示の行も、シート名の期間に入っていれば読む（過ぎた日を隠しているだけのことが多い） */
      if ((sh.hid[r] && !f) || (f && d < f) || (t && d > t)) return;
      var q = o.days[d] = o.days[d] || {}; if (!o.from || d < o.from) o.from = d; if (d > o.to) o.to = d;
      cols.forEach(function (m) {
        var v = row[m.c]; if (!v) return;
        if (base === '北海道') v = v.replace(/^(朝|夜)[\s　]*(TS)?(渡[邊邉辺]|三橋)$/, '$1').replace(/^(朝|夜)[\s　]+/, '$1 ');
        var md = fw(v).match(/^(\d{1,2})\/(\d{1,2})\s*\D/); if (md && isoOf([+md[1], +md[2]], today) !== d) { notes.skip.push(S.md(d) + ' ' + m.name + '「' + v.replace(/\n/g, ' ') + '」'); notes.sk.push({ b: base, d: d, id: m.id, name: m.name, v: v }); return; }
        q[m.id] = v;
      });
      var z = ts && row[ts]; if (z) { var a = /^朝/.test(z) ? 'TS渡邊' : /^夜/.test(z) ? 'TS三橋' : ''; if (a) q[a] = z.charAt(0); else if (!S.isOff(z)) { notes.skip.push(S.md(d) + ' TS「' + z + '」'); notes.sk.push({ b: base, d: d, id: '', name: 'TS', v: z }); } }
      /* 名前のない列に入っている内容は、読み取れなかったマスとして知らせる */
      Object.keys(row).forEach(function (k) { if (+k > dc && !dcs[k] && +k !== ts && !cols.some(function (m) { return m.c === +k; }) && !/^[月火水木金土日]$/.test(row[k]) && +k <= maxc) { notes.skip.push(S.md(d) + ' 名前のない列「' + row[k].replace(/\n/g, ' ') + '」'); notes.sk.push({ b: base, d: d, id: '', name: '', v: row[k] }); } });
    });
    return o.from ? o : null;
  }
  /* 全シートを拠点ごとにまとめる。同じ日が複数のシートにあるときは、開始日が後のシートを使う */
  S.parseSched = function (sheets, D, today, over) {
    var notes = { names: {}, over: {}, skip: [], sk: [], sheets: [], other: [] }, out = {}, ps = [];
    sheets.forEach(function (sh) { var b = S.ORDER.filter(function (x) { return sh.name.indexOf(x) >= 0; })[0], p = b && parseSheet(sh, b, D, today, notes, over); if (p) { ps.push(p); notes.sheets.push(sh.name); } else notes.other.push(sh.name); });
    ps.sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; });
    ps.forEach(function (p) {
      var o = out[p.base] = out[p.base] || { members: [], days: {}, from: p.from, to: p.to, src: {} };
      if (p.from < o.from) o.from = p.from; if (p.to > o.to) o.to = p.to;
      p.cols.forEach(function (m) { var x = o.members.filter(function (y) { return y.id === m.id; })[0], q = { id: m.id, name: m.name, shift: m.shift, role: m.role, car: m.car, note: m.note, raw: m.raw, at: p.from }; if (!x) o.members.push(q); else if (p.from > x.at) o.members[o.members.indexOf(x)] = q; });
      Object.keys(p.days).forEach(function (d) { o.days[d] = p.days[d]; });
    });
    return { bases: out, notes: notes };
  };
  /* 点呼先の表を読む。日付の行 →「始業／中間」の行 → 拠点ごとに1直・2直。戻り値：{日付:{拠点:{'1直':{start,mid}}}} */
  S.parseTenko = function (sheets, today) {
    var out = {}, fx = function (v) { v = String(v || '').trim(); return /相互/.test(v) ? '' : v; };
    sheets.forEach(function (sh) {
      var rs = Object.keys(sh.rows).map(Number).sort(function (a, b) { return a - b; }), ds = null, base = '';
      rs.forEach(function (r) {
        var row = sh.rows[r], q = Object.keys(row).filter(function (c) { return dateOf(row[c]); });
        if (q.length >= 2 && Object.keys(sh.rows[r + 1] || {}).some(function (c) { return sh.rows[r + 1][c] === '始業'; })) { ds = {}; q.forEach(function (c) { ds[c] = isoOf(dateOf(row[c]), today); }); base = ''; return; }
        if (!ds) return; var b = S.ORDER.indexOf(String(row[1] || '').trim()) >= 0 ? row[1].trim() : ''; if (b) base = b;
        var sf = fw(row[2] || '').match(/^\s*([12])\s*直/); if (!base || !sf) return;
        Object.keys(ds).forEach(function (c) { var o = out[ds[c]] = out[ds[c]] || {}; o = o[base] = o[base] || {}; o[sf[1] + '直'] = { start: fx(row[c]), mid: fx(row[+c + 1]) }; });
      });
    });
    /* まだ何も入っていない日は、未記入として読まない */
    Object.keys(out).forEach(function (d) { if (!Object.keys(out[d]).some(function (b) { return ['1直', '2直'].some(function (s) { var t = out[d][b][s]; return t && (t.start || t.mid); }); })) delete out[d]; });
    return out;
  };
  /* 号車の重なりは同乗にする（12/24の決まり）。前に決めた同乗（SCHED_SEED.rides）はそのまま使い、新しい重なりは、取り込む前に同乗だった人か、表で右側の人を同乗にする */
  function ride(D, b, d, old) {
    var r = D.bases[b].days[d], fix = (((window.SCHED_SEED || {}).rides || {})[b] || {})[d] || {}, g = {}, plain = /^(\d{3}|(朝|夜)( \d{3})?)$/;
    Object.keys(fix).forEach(function (id) { if (r[id] === fix[id][0]) r[id] = fix[id][1]; });
    D.bases[b].members.forEach(function (m) { var v = r[m.id]; if (!v || S.gone(m.name) || S.kind(v) !== '走行') return; var c = S.carOf(b, m, v, d); if (c) { var k = S.shiftOf(b, m, v) + c; (g[k] = g[k] || []).push(m.id); } });
    Object.keys(g).forEach(function (k) {
      var l = g[k]; if (l.length < 2) return; var was = function (id) { return /同乗/.test(old[id] || ''); };
      var dr = l.filter(function (id) { return !plain.test(r[id]); })[0] || l.filter(function (id) { return !was(id); })[0] || l[0];
      l.forEach(function (id) { if (id !== dr && plain.test(r[id])) r[id] += (b === '北海道' ? ' ' : '') + '同乗'; });
    });
  }
  S.rideDay = ride; S.dateOf = dateOf;
  /* 読み取った内容を下書き D に入れる。opt={bases:[入れる拠点], from:この日以降だけ}。期間の外の予定・点呼・号車配置は変えない */
  S.applySched = function (D, X, opt) {
    opt.bases.forEach(function (b) {
      var A = X.bases[b], B = D.bases[b]; if (!A) return;
      var ds = Object.keys(A.days).filter(function (d) { return !opt.from || d >= opt.from; }).sort(); if (!ds.length) return;
      var a = ds[0], used = {}; ds.forEach(function (d) { Object.keys(A.days[d]).forEach(function (id) { used[id] = 1; }); });
      A.members.forEach(function (x) {
        var m = B.members.filter(function (y) { return y.id === x.id; })[0];
        if (!m) { if (!used[x.id]) return; m = { id: x.id, name: x.name, shift: x.shift, role: x.role, car: x.car, note: x.note, since: a }; B.members.push(m); return; }
        if (!used[x.id]) return;
        if (m.until && m.until >= '' && m.until < ds[ds.length - 1]) delete m.until;
        if (x.role && S.role(m, a) !== x.role) { m.roles = (m.roles || []).filter(function (r) { return r.d < a; }).concat([{ d: a, role: x.role }]); }
        if (b === '北海道' && x.car && x.at <= a && S.mcar(m, a) !== x.car) m.carLog = (m.carLog || []).filter(function (r) { return r.d < a; }).concat([{ d: a, car: x.car }]);
      });
      ds.forEach(function (d) { var old = B.days[d] || {}; B.days[d] = JSON.parse(JSON.stringify(A.days[d])); ride(D, b, d, old); });
    });
    return D;
  };
})();
