/* ドライブ（またはExcel）の走行スケジュール・点呼先を、今の内容と比べて取り込む。
   前に取り込んだときの内容（src）と比べ、Excelで変わったところだけを入れる。ポータルで直した内容は、Excelが変わっていないかぎり残る。
   判断がいるところは「確認事項」（qs）として返し、答え（ans）を入れて計算し直す */
(function () {
  var S = window.SCHED, KS = ['1直', '2直'];
  var cp = function (x) { return JSON.parse(JSON.stringify(x)); };
  var one = function (v) { return String(v || '').replace(/\n/g, ' '); };
  /* その日のその人の内容（AM/PM＋内容）。同乗の付け足しは除いて比べる */
  function eff(b, days, d, ids, mem) { return ids.filter(function (i) { return (days[d] || {})[i]; }).map(function (i) { var v = days[d][i]; return S.shiftOf(b, mem(i), v) + S.bare(v); }).sort().join('/'); }
  function nr(e) { return e.replace(/[ 　]?同乗/g, '').replace(/[ 　]+/g, ' '); }
  function sur(n) { return S.nameKey(n); }
  /* 点呼の名前（「鈴木(弥)」「髙井」など）が、その人かどうか */
  function isWho(t, n) { var m = S.nameKey(String(t).normalize('NFKC').replace(/[()]/g, '|')).split('|').filter(Boolean), k = sur(n); return m.length && k.indexOf(m[0]) === 0 && (!m[1] || k.slice(m[0].length).indexOf(m[1]) === 0); }
  S.isWho = isWho;

  /* P＝{sheets, tenko:[シート], from:この日以降（空＝全部）}、src＝{s:{拠点:{日付:{id:値}}}, t:{点呼}} */
  S.drivePlan = function (D0, P, src, ans, today) {
    var D = cp(D0), qs = [], over = {}, nd = {}, xans; ans = ans || {}; src = cp(src || {}); xans = src.x = src.x || {}; src.s = src.s || {}; src.t = src.t || {};
    Object.keys(xans).forEach(function (k) { over[k] = xans[k]; });
    Object.keys(ans).forEach(function (k) { if (k.indexOf('n|') === 0) { var v = ans[k], raw = k.slice(2); if (v === '__keep') { over[raw] = raw; } else if (v === '__no') over[raw] = ''; else if (v) over[raw] = v; } });
    var X = P.sheets && P.sheets.length ? S.parseSched(P.sheets, D, today, over) : { bases: {}, notes: { names: {}, over: {}, skip: [], sk: [], sheets: [], other: [] } }, N = X.notes, rode = [], touched = {}, chN = {};
    var ask = function (q) { q.a = ans[q.k]; if (q.a === undefined && q.def !== undefined) q.a = q.def; q.done = q.a !== undefined && q.a !== ''; qs.push(q); return q.a; };
    S.ORDER.forEach(function (b) {
      var A = X.bases[b], B = D.bases[b]; if (!A) return; var O = src.s[b] = src.s[b] || {}, idn = {}, xm = {};
      B.members.forEach(function (m) { idn[m.id] = m; }); A.members.forEach(function (m) { xm[m.id] = m; if (!idn[m.id]) idn[m.id] = { id: m.id, name: m.name, shift: m.shift, car: m.car }; });
      var mem = function (i) { return idn[i] || { id: i, name: i.split('|')[0], shift: i.split('|')[1] || '' }; };
      var ds = Object.keys(A.days).filter(function (d) { return !P.from || d >= P.from; }).sort(), fresh = ds.filter(function (d) { return !O[d]; }), old = Object.keys(O).sort().pop() || '';
      /* 新しい期間（前に取り込んだ日より後）をまとめて載せるとき */
      var nw = fresh.filter(function (d) { return d > old && !Object.keys(B.days[d] || {}).length; }); if (nw.length) nd[b] = [nw[0], nw[nw.length - 1]];
      ds.forEach(function (d) {
        var E = A.days[d], o = O[d] || {}, c = B.days[d] || {}, names = {}, ch = false, before = cp(c);
        [E, o, c].forEach(function (x) { Object.keys(x).forEach(function (i) { (names[mem(i).name] = names[mem(i).name] || {})[i] = 1; }); });
        Object.keys(names).forEach(function (n) {
          var ids = Object.keys(names[n]), pack = function (x) { var y = {}; y[d] = x; return y; };
          var e = eff(b, pack(E), d, ids, mem), p = eff(b, pack(o), d, ids, mem), u = eff(b, pack(c), d, ids, mem), take = false;
          if (e === p && O[d]) return;
          if (e === u || nr(u) === nr(p) || !O[d] && !u) take = true;
          else if (nr(e) === nr(u)) return;
          else {
            var txt = function (x) { return ids.filter(function (i) { return x[i]; }).map(function (i) { return (b === '北海道' ? '' : S.SH(S.shiftOf(b, mem(i), x[i])) + ' ') + one(S.bare(x[i])); }).join('／') || '予定なし'; };
            var a = ask({ k: 'c|' + b + '|' + d + '|' + n, g: '内容がちがう予定', t: b + '　' + n + 'さん　' + S.md(d), x: 'ポータルで直した内容と、Excelの新しい内容がちがいます。どちらにしますか？', o: [['x', 'Excel：' + txt(E)], ['p', '今のまま：' + txt(c)]], must: 1 });
            if (a !== 'x') return; take = true;
          }
          if (take) { if (cn(ids, c) === cn(ids, E)) return; ids.forEach(function (i) { delete c[i]; if (E[i]) c[i] = E[i]; }); if (e !== u || nr(e) !== nr(u)) { chN[n] = 1; } ch = true; }
        });
        function cn(ids, x) { return ids.map(function (i) { return x[i] || ''; }).join('\u0001'); }
        O[d] = cp(E); if (!ch) return; B.days[d] = c; touched[b + '|' + d] = 1;
        /* 新しい人を足す */
        Object.keys(c).forEach(function (i) { if (B.members.some(function (m) { return m.id === i; })) return; var x = xm[i] || mem(i); B.members.push({ id: i, name: x.name, shift: x.shift, role: x.role || '', car: x.car || '', note: x.note || '', since: d.slice(0, 7) + '-01' }); });
        B.members.forEach(function (m) { if (m.until && m.until < d && c[m.id]) delete m.until; });
        /* 号車の重なり → 同乗 */
        var pre = cp(c); S.rideDay(D, b, d, before);
        var g = {}; Object.keys(c).forEach(function (i) { if (c[i] !== pre[i]) { var m = mem(i), car = S.carOf(b, m, pre[i], d), k = S.shiftOf(b, m, pre[i]) + '|' + car; (g[k] = g[k] || []).push(i); } });
        Object.keys(g).forEach(function (k) {
          var sh = k.split('|')[0], car = k.split('|')[1], all = Object.keys(c).filter(function (i) { return pre[i] && !S.gone(mem(i).name) && S.shiftOf(b, mem(i), pre[i]) === sh && S.carOf(b, mem(i), pre[i], d) === car && S.kind(pre[i]) === '走行'; });
          /* 決まり：表で右側の人を同乗にする。3人以上のときは運転する人を選ぶ */
          var pos = function (i) { var n = A.members.map(function (m) { return m.id; }).indexOf(i); return n < 0 ? 999 : n; }; all.sort(function (x, y) { return pos(x) - pos(y); });
          var put = function (i) { c[i] = pre[i] + (b === '北海道' ? ' ' : '') + '同乗'; }, who = all.map(function (i) { return mem(i).name + 'さん'; }).join('・'), hd = { k: 'd|' + b + '|' + d + '|' + k, g: '号車の重なり', t: b + '　' + S.md(d) + '　' + S.SH(sh) + '　' + car + '号車' }, a;
          if (all.length === 2) { hd.x = who + 'が同じ号車です。同乗にする人を選んでください。'; hd.o = all.map(function (i) { return [i, mem(i).name + 'さんを同乗']; }).concat([['none', '同乗にしない（このまま）']]); hd.def = all[1]; a = ask(hd); all.forEach(function (i) { c[i] = pre[i]; if (i === a) put(i); }); }
          else if (all.length > 2) { hd.x = who + 'が同じ号車です。運転する人を選んでください（ほかの人は同乗になります）。'; hd.o = all.map(function (i) { return [i, mem(i).name + 'さんが運転']; }).concat([['none', '同乗にしない（このまま）']]); hd.def = all[0]; a = ask(hd); all.forEach(function (i) { c[i] = pre[i]; if (a !== 'none' && i !== a) put(i); }); }
        });
        /* 「〇〇OJT」のAM/PMが、教える人とちがう */
        Object.keys(c).forEach(function (i) {
          var m = mem(i), v = S.bare(c[i]), z = v.match(/^([^\s0-9]{1,5}?)(さん)?\s*OJT/); if (!z || c[i] === before[i]) return;
          var tr = B.members.filter(function (q) { return q.name !== m.name && isWho(z[1], q.name) && c[q.id] && !S.isOff(c[q.id]); }), sh = S.shiftOf(b, m, c[i]); if (!tr.length || KS.indexOf(sh) < 0 || tr.some(function (q) { return S.shiftOf(b, q, c[q.id]) === sh; })) return;
          var ts = S.shiftOf(b, tr[0], c[tr[0].id]); if (KS.indexOf(ts) < 0) return;
          var a = ask({ k: 'o|' + b + '|' + d + '|' + i, g: 'OJTの時間帯', t: b + '　' + m.name + 'さん　' + S.md(d) + '　「' + one(v) + '」', x: 'Excelでは' + S.SH(sh) + 'ですが、' + tr[0].name + 'さんは' + S.SH(ts) + 'の予定です。', o: [['y', S.SH(ts) + 'に直す'], ['n', S.SH(sh) + 'のまま']], must: 1 });
          if (a === 'y') c[i] = b === '北海道' ? (ts === '1直' ? '朝 ' : '夜 ') + v.replace(/^(朝|夜)\s*/, '') : (ts === m.shift ? '' : S.SH(ts) + ' ') + v;
        });
      });
      /* 列だけ移った人の、空になった元の列を片付ける */
      if (b !== '北海道') B.members = B.members.filter(function (m) {
        if (!xm[m.id] && B.members.some(function (q) { return q !== m && q.name === m.name && xm[q.id]; }) && !Object.keys(B.days).some(function (d) { return B.days[d][m.id]; })) { if ((D.mord || {})[b]) D.mord[b].ids = D.mord[b].ids.map(function (i) { return i === m.id ? A.members.filter(function (q) { return q.name === m.name; })[0].id : i; }); return false; }
        return true;
      });
      /* 新しい期間：並び順・役割、予定のない人 */
      if (nd[b] && old) {
        var f = nd[b][0].slice(0, 7) + '-01' > old ? nd[b][0].slice(0, 7) + '-01' : nd[b][0], used = {}; nw.forEach(function (d) { Object.keys(B.days[d] || {}).forEach(function (i) { used[i] = 1; }); });
        var ord = A.members.filter(function (m) { return used[m.id]; }).map(function (m) { return m.id; });
        (D.mord = D.mord || {})[b] = { from: f, ids: ord, prev: D.mord[b] };
        A.members.forEach(function (x) { var m = B.members.filter(function (y) { return y.id === x.id; })[0]; if (!m || !used[x.id] || x.at < nd[b][0]) return; if (x.role && S.role(m, f) !== x.role) m.roles = (m.roles || []).filter(function (r) { return r.d < f; }).concat([{ d: f, role: x.role }]); if (b === '北海道' && x.car && S.mcar(m, f) !== x.car) m.carLog = (m.carLog || []).filter(function (r) { return r.d < f; }).concat([{ d: f, car: x.car }]); });
        B.members.forEach(function (m) {
          if (used[m.id] || m.until || m.end || S.gone(m.name) || !Object.keys(O).some(function (d) { return d < f && d >= S.add(f, -45) && (B.days[d] || {})[m.id]; })) { if (!used[m.id] && !m.until) m.until = S.add(f, -1); return; }
          m.until = S.add(f, -1); m._chk = f;
        });
      }
    });
    /* 新しい期間に、どの拠点にも名前がない人 */
    var chk = {}; S.ORDER.forEach(function (b) { D.bases[b].members.forEach(function (m) { if (m._chk) { chk[m.name] = { b: b, f: m._chk }; delete m._chk; } }); });
    Object.keys(chk).forEach(function (n) {
      var f = chk[n].f; if (/^TS/.test(n) || S.ORDER.some(function (b) { return D.bases[b].members.some(function (m) { return m.name === n && Object.keys(D.bases[b].days).some(function (d) { return d >= f && D.bases[b].days[d][m.id]; }); }); })) return;
      var a = ask({ k: 'g|' + n + '|' + f, g: '予定がない人', t: chk[n].b + '　' + n + 'さん', x: S.md(f) + 'からの予定がExcelにありません。', o: [['no', '予定なしのまま（在籍）'], ['end', S.md(S.add(f, -1)) + 'で離籍']], must: 1 });
      if (a === 'end') S.ORDER.forEach(function (b) { D.bases[b].members.forEach(function (m) { if (m.name === n) m.end = S.add(f, -1); }); });
    });
    /* 名前：在籍者リストにいない／書き方がちがう */
    var raws = {}; S.ORDER.forEach(function (b) { (X.bases[b] || { members: [] }).members.forEach(function (m) { if (m.raw) (raws[m.raw] = raws[m.raw] || { n: m.name, b: b }); }); });
    /* 在籍者リストをまだ受け取れていないときは、今の表にいない名前を「知らない名前」とする */
    var kn0 = {}; S.ORDER.forEach(function (b) { D0.bases[b].members.forEach(function (m) { kn0[S.nameKey(m.name)] = 1; }); });
    var unk = function (n) { return S.gone(n) || (!S.rosterReady() && !kn0[S.nameKey(n)]); };
    var nq = []; Object.keys(raws).forEach(function (r) {
      var n = raws[r].n, k = 'n|' + r, known = r in xans; if (known || /^TS/.test(n)) return;
      if (ans[k] === undefined && !chN[n]) return;
      if (unk(n) && S.nameKey(n) === S.nameKey(r) || ans[k] === '__keep' || ans[k] === '__no' && !N.names[r]) nq.push({ k: k, g: '名前の確認', t: raws[r].b + '　「' + r + '」さん', x: '在籍者リストにいない名前です。どなたの予定ですか？', o: [['__keep', 'この名前のまま載せる'], ['__no', '載せない']], pick: 1, must: 1 });
      else if (N.names[r] && S.nameKey(r) !== S.nameKey(N.names[r])) nq.push({ k: k, g: '名前の確認', t: raws[r].b + '　「' + r + '」→ ' + n + 'さん', x: 'Excelの名前を、在籍している方の名前に読み替えました。ちがうときは選び直してください。', o: [[n, n + 'さんでよい'], ['__no', '載せない']], pick: 1, def: n });
      else if (ans[k] !== undefined) nq.push({ k: k, g: '名前の確認', t: raws[r].b + '　「' + r + '」さん', x: '選んだ方の予定として取り込みます。', o: [['__keep', 'この名前のまま載せる'], ['__no', '載せない']], pick: 1, must: 1 });
    });
    Object.keys(ans).forEach(function (k) { if (k.indexOf('n|') === 0 && ans[k] === '__no' && !nq.some(function (q) { return q.k === k; })) nq.push({ k: k, g: '名前の確認', t: '「' + k.slice(2) + '」さん', x: '載せない、を選びました。', o: [['__keep', 'この名前のまま載せる'], ['__no', '載せない']], pick: 1, must: 1 }); });
    nq.forEach(function (q) { ask(q); var r = q.k.slice(2); if (q.a === undefined) return; xans[r] = q.a === '__no' ? '' : q.a === '__keep' ? r : q.a; if (q.a === '__keep') (D.keep = D.keep || {})[S.nameKey(r)] = 1; });
    /* 読み取れなかったマス（新しく出てきたものだけ） */
    var seen = src.k = src.k || {}; N.sk.forEach(function (x) {
      if (P.from && x.d < P.from) return; var k = 'k|' + x.b + '|' + x.d + '|' + x.id + '|' + x.v; if (seen[k]) return;
      if (!x.id) { ask({ k: k, g: '読み取れなかったマス', t: x.b + '　' + S.md(x.d) + '　「' + one(x.v) + '」', x: x.name === 'TS' ? 'TSの方の欄ですが、朝・夜がわからないため取り込みません。必要なら「スケジュール」で入力してください。' : '名前のない列に書かれているため取り込みません。', o: [['ok', '確認しました']], def: 'ok' }); }
      else { var a = ask({ k: k, g: '読み取れなかったマス', t: x.b + '　' + x.name + 'さん　' + S.md(x.d) + '　「' + one(x.v) + '」', x: '別の日付のメモのようなので、取り込んでいません。', o: [['no', '取り込まない'], ['y', 'この日の予定として取り込む']], def: 'no' }); if (a === 'y') { (D.bases[x.b].days[x.d] = D.bases[x.b].days[x.d] || {})[x.id] = x.v; touched[x.b + '|' + x.d] = 1; } }
      seen[k] = 1;
    });
    /* ---------- 点呼 ---------- */
    var T = P.tenko && P.tenko.length ? S.parseTenko(P.tenko, today) : {}, lo = P.from || today.slice(0, 7) + '-01', tch = {}, H;
    Object.keys(T).sort().forEach(function (d) {
      if (d < lo) return;
      S.ORDER.forEach(function (b) { KS.forEach(function (s) { ['start', 'mid'].forEach(function (f) {
        var e = ((T[d][b] || {})[s] || {})[f] || '', o = (((src.t[d] || {})[b] || {})[s] || {})[f], ds = D.tenko = D.tenko || {}, c = (((ds[d] || {})[b] || {})[s] || {})[f] || '', nm = { start: '始業', mid: '中間' }[f];
        if (o === undefined && !src.t[d]) o = c ? undefined : ''; if (e === o || e === c) return;
        if (c && c !== o) { var a = ask({ k: 't|' + d + '|' + b + '|' + s + '|' + f, g: '点呼の内容', t: b + '　' + S.md(d) + '　' + S.SH(s) + '　' + nm, x: 'ポータルで直した内容と、点呼先の表がちがいます。', o: [['x', '点呼先の表：' + (e || '空欄')], ['p', '今のまま：' + c]], must: 1 }); if (a !== 'x') return; }
        var z = ds[d] = ds[d] || {}; z = z[b] = z[b] || {}; z = z[s] = z[s] || { start: '', mid: '' }; z[f] = e; tch[d + '|' + b + '|' + s] = 1;
      }); }); });
      src.t[d] = T[d];
    });
    /* 点呼者がその日その時間帯にいるか（変わったところだけ） */
    var cks = {}; Object.keys(tch).forEach(function (k) { cks[k] = 1; }); Object.keys(touched).forEach(function (k) { var p = k.split('|'); KS.forEach(function (s) { cks[p[1] + '|' + p[0] + '|' + s] = 1; }); });
    var gq = {}, gk = [];
    Object.keys(cks).sort().forEach(function (k) {
      var p = k.split('|'), d = p[0], b = p[1], s = p[2], t = S.tenko(D, b, d)[s]; if (!t || d < today) return; H = H || S.homes(D);
      var on = function (bb) { return S.dayList(D, bb, d)[s].filter(function (x) { return !S.away(H, D, bb, x.m.name, d) && !S.gone(x.m.name); }); }, all = function () { return S.ORDER.reduce(function (a, bb) { return a.concat(on(bb)); }, []); };
      if (!S.ORDER.some(function (bb) { return Object.keys(D.bases[bb].days[d] || {}).length; })) return; /* その日のスケジュールがまだないときは確かめない */
      ['start', 'mid'].forEach(function (f) {
        var v = t[f]; if (!v || /営業所|相互|\//.test(v)) return; var bad = '', w = on(b), car = /^\d{3}$/.test(v);
        if (car) { if (!all().some(function (x) { return x.car === v; })) bad = v + '号車は、この日の' + S.SH(s) + 'に走行の予定がありません。'; }
        else {
          var kn = false; S.ORDER.forEach(function (bb) { D.bases[bb].members.forEach(function (m) { if (isWho(v, m.name) && S.active(D.bases[bb], m, d, d)) kn = true; }); }); if (!kn) return; /* 管理者など、スケジュールにいない人 */
          if (!(f === 'start' ? w : all()).some(function (x) { return isWho(v, x.m.name); })) bad = v + 'さんは、この日の' + S.SH(s) + 'に' + (f === 'start' ? b + 'での' : '') + '勤務の予定がありません。';
        }
        if (!bad) return; var one = f === 'mid' || car, gi = [d, s, one ? '' : b, one && !car ? f : car ? 'car' : f, v].join('|'), l = [];
        if (!gq[gi]) { gk.push(gi); w.forEach(function (x) { var n = x.m.name.replace(/（\d）$/, ''); if (x.car && l.indexOf(n) < 0) l.push(n); }); gq[gi] = { d: d, s: s, v: v, bad: bad, l: f === 'start' && !car ? l : [], at: [] }; }
        gq[gi].at.push([b, f, t]);
      });
    });
    /* 同じ人・同じ号車を何拠点もで使っているときは、1つの質問にまとめる */
    gk.forEach(function (gi) {
      var q = gq[gi], bs = [], fs = []; q.at.forEach(function (x) { if (bs.indexOf(x[0]) < 0) bs.push(x[0]); var n = { start: '始業', mid: '中間' }[x[1]]; if (fs.indexOf(n) < 0) fs.push(n); });
      var a = ask({ k: 'e|' + gi, g: '点呼者の勤務', t: S.md(q.d) + '　' + S.SH(q.s) + '　' + fs.join('・') + '「' + q.v + '」（' + bs.join('・') + '）', x: q.bad, o: [['=', 'このまま「' + q.v + '」']].concat(q.l.slice(0, 6).map(function (n) { return ['v:' + n, n + 'さんに変更']; })), free: 1, must: 1 });
      if (a && a.indexOf('v:') === 0) q.at.forEach(function (x) { x[2][x[1]] = a.slice(2).trim(); });
    });
    return { D: D, src: src, qs: qs, nd: nd, X: X, T: T, notes: N };
  };
})();
