/* 走行スケジュール・点呼表：共通処理
   反映済みの内容は Apps Script（管理者サイト）に保存し、全員が同じものを読む。まだ1回も反映していないときは data.js の内容を使う */
(function () {
  /* テスト画面（?test=1・test.html）は、保存先も端末の下書きも本番と分ける */
  var TEST = !!window.SCHED_TEST || /[?&]test=1/.test(location.search || ''), TS = TEST ? '_t' : '';
  var KEY = 'schedadm_v2' + TS, SRV = 'sched_srv' + TS;
  var ADMIN_API = 'https://script.google.com/macros/s/AKfycbzE9qosfI_6OT6eABD0iLxylt4DtDdi31rPvgLJAOsmIwypcffbBbf6w53fw4ajN7ik/exec';
  var S = window.SCHED = {}; S.TEST = TEST; S.TS = TS;
  S.ORDER = ['北海道', '東京', '神奈川', '静岡', '愛知', '大阪', '福岡'];
  S.WD = ['日', '月', '火', '水', '木', '金', '土'];
  /* 表示は AM／PM（データの中は 1直／2直 のまま） */
  S.SH = function (k) { return k === '1直' ? 'AM' : k === '2直' ? 'PM' : (k || ''); };
  /* 下書き（管理者が入力中の内容・この端末だけ）＝KEY、反映済みの内容（全員共通）＝SRV。
     管理者が「保存してドライバーに反映」を押したときだけ、共通の内容を更新する。 */
  function seedCopy() { return JSON.parse(JSON.stringify(window.SCHED_SEED)); }
  var ALIAS = { '松田': '松田靖之', '米田さん': '米田健康', '小野さん': '小野拓巳', '宮下圭祐': '宮下佳祐', '籔本純平': '藪本純平', '潤': '長濵潤' }; /* 正しい表記は在籍者リスト（12/23）による */
  S.fullName = function (n) { return ALIAS[n] || n; };
  /* 追加の月（SCHED_SEED.add）を取り込む。from 以降の予定だけ入れ替え、それより前の予定・端末での入力は残す。
     メンバーは since（いつから）・until（いつまで）で月ごとに出し分け、役割・北海道の号車は日付つきで記録する */
  /* Excelの最新版で差し替え（1回だけ）：pt＝{ver, at, bases:{拠点:{days, add:[追加の人]}}}。変わったマスを更新内容・更新日として残す */
  function applyPatch(o, pt) {
    if (!pt || (o.patchVer || '') >= pt.ver) return; /* ver は文字の順で新しくなるように付ける */ var old = JSON.parse(JSON.stringify(o));
    Object.keys(pt.bases).forEach(function (b) {
      var B = o.bases[b], P = pt.bases[b]; (P.add || []).forEach(function (m) { if (!B.members.some(function (x) { return x.id === m.id; })) B.members.push(JSON.parse(JSON.stringify(m))); });
      B.members.forEach(function (m) { if ((P.show || []).indexOf(m.id) >= 0) { delete m.hidden; delete m.hidM; } }); /* 非表示をやめて表示に戻す */
      Object.keys(P.days || {}).forEach(function (d) { B.days[d] = JSON.parse(JSON.stringify(P.days[d])); });
      Object.keys(P.cells || {}).forEach(function (d) { var q = B.days[d] = B.days[d] || {}; Object.keys(P.cells[d]).forEach(function (id) { if (P.cells[d][id]) q[id] = P.cells[d][id]; else delete q[id]; }); }); /* マス単位の変更（空＝消す） */
      /* 役割・並び順の変更：roles＝{from, set:{id:役割}}、ord＝並び順の id */
      if (P.roles) B.members.forEach(function (m) { var r = P.roles.set[m.id], f = P.roles.from; if (r && S.role(m, f) !== r) m.roles = (m.roles || []).filter(function (x) { return x.d < f; }).concat([{ d: f, role: r }]); });
      if (P.ord && (o.mord || {})[b]) o.mord[b].ids = P.ord.concat(o.mord[b].ids.filter(function (i) { return P.ord.indexOf(i) < 0; }));
      var it = S.diffBase(old, o, b); if (!it.length) return;
      o.changeLog = o.changeLog || {}; o.changeLog[b] = [{ at: pt.at, items: it }].concat(o.changeLog[b] || []); o.baseUpd = o.baseUpd || {}; if ((o.baseUpd[b] || '') < pt.at) o.baseUpd[b] = pt.at;
    });
    var uc = S.updCalc(o, old, pt.at.slice(0, 10)); o.updP = uc.u; o.updO = uc.o; o.patchVer = pt.ver;
    /* 更新の印・更新内容を、比べ直した結果に置きかえる */
    Object.keys(pt.upd || {}).forEach(function (b) { o.updP[b] = JSON.parse(JSON.stringify(pt.upd[b].u)); o.updO[b] = JSON.parse(JSON.stringify(pt.upd[b].o)); o.changeLog = o.changeLog || {}; o.changeLog[b] = [{ at: pt.upd[b].at, items: JSON.parse(JSON.stringify(pt.upd[b].items)) }]; });
  }
  function mergeAdd(o, ad) {
    if (!ad || o.addVer === ad.ver) return;
    var last = S.add(ad.from, -1);
    Object.keys(ad.bases).forEach(function (b) {
      var B = o.bases[b], A = ad.bases[b], by = {}, inA = {}, seq = B.members.slice(), ids = [];
      Object.keys(B.days).forEach(function (d) { if (d >= ad.from) delete B.days[d]; });
      Object.keys(A.days).forEach(function (d) { B.days[d] = JSON.parse(JSON.stringify(A.days[d])); });
      B.members.forEach(function (m) { by[m.id] = m; });
      A.members.forEach(function (a) {
        var m = by[a.id]; inA[a.id] = 1;
        if (!m) { m = JSON.parse(JSON.stringify(a)); m.since = ad.from; }
        else {
          delete m.until;
          m.roles = (m.roles || []).filter(function (x) { return x.d < ad.from; }); if (S.role(m, last) !== a.role) m.roles.push({ d: ad.from, role: a.role }); if (!m.roles.length) delete m.roles;
          m.carLog = (m.carLog || []).filter(function (x) { return x.d < ad.from; }); if (S.mcar(m, last) !== (a.car || '')) m.carLog.push({ d: ad.from, car: a.car }); if (!m.carLog.length) delete m.carLog;
        }
        ids.push(m.id); if (!by[a.id]) seq.push(m);
      });
      B.members.forEach(function (m) { if (!inA[m.id] && !m.until) m.until = last; });
      B.members = seq; (o.mord = o.mord || {})[b] = { from: ad.from, ids: ids }; /* 1月からの並び順。12月までの並びは変えない */
    });
    o.addVer = ad.ver;
  }
  /* その月の並び順のメンバー */
  S.mlist = function (D, b, d) {
    var M = D.bases[b].members, q = (D.mord || {})[b]; while (q && d < q.from) q = q.prev; if (!q) return M;
    var at = function (m) { var i = q.ids.indexOf(m.id); return i < 0 ? 999 : i; };
    return M.map(function (m, i) { return [at(m), i, m]; }).sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).map(function (x) { return x[2]; });
  };
  var KEEP = {}; /* 在籍者リストにいなくても「このまま載せる」とした名前 */
  /* ドライバー画面での非表示は月ごと：m.hidM＝{'2026-12':1（非表示）／0（表示）}。決めていない月は、前からの全期間の非表示（m.hidden）に従う */
  S.hidden = function (m, d) { var k = String(d || '').slice(0, 7), h = (m.hidM || {})[k]; return h === undefined ? !!m.hidden : !!h; };
  /* 予定のある月がすべて非表示か（追加・削除のお知らせを出すかどうか） */
  S.hiddenAll = function (m, B) { var k = {}; Object.keys(B.days || {}).forEach(function (d) { if (B.days[d][m.id]) k[d.slice(0, 7)] = 1; }); k = Object.keys(k); return k.length ? k.every(function (x) { return S.hidden(m, x); }) : !!m.hidden; };
  S.ended = function (m, d) { return !!(m.end && d > m.end); };
  S.role = function (m, d) { var r = m.role || ''; (m.roles || []).forEach(function (x) { if (!d || x.d <= d) r = x.role; }); return r; };
  /* その期間のメンバーか（期間中に予定が入っていれば出す） */
  S.active = function (B, m, a, z) { if (!((m.until && m.until < a) || (m.since && m.since > z))) return true; return Object.keys(B.days).some(function (d) { return d >= a && d <= z && B.days[d][m.id]; }); };
  function fix(o, key) {
    var sd = window.SCHED_SEED || {}; KEEP = o.keep || {};
    /* 点呼先を取り込み直したとき（tenkoVer が変わったとき）は、その日以降の点呼だけ新しいデータに差し替える（ほかの入力は残す） */
    if (sd.tenkoVer && o.tenkoVer !== sd.tenkoVer) {
      o.tenko = o.tenko || {};
      Object.keys(sd.tenko || {}).forEach(function (d) { if (d >= (sd.tenkoFrom || '')) o.tenko[d] = JSON.parse(JSON.stringify(sd.tenko[d])); });
      o.tenkoVer = sd.tenkoVer; try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) {}
    }
    /* 点呼の「相互」は使わない（12/21） */
    Object.keys(o.tenko || {}).forEach(function (d) { Object.keys(o.tenko[d]).forEach(function (b) { Object.keys(o.tenko[d][b]).forEach(function (s) { var v = o.tenko[d][b][s]; Object.keys(v || {}).forEach(function (k) { if (/相互/.test(v[k])) v[k] = ''; }); }); }); });
    /* 表記ちがいの同じ人を正式な氏名にそろえる（12/24）。同じ拠点・同じ直に両方の行があれば1行にまとめる */
    Object.keys(o.bases || {}).forEach(function (b) {
      var B = o.bases[b];
      B.members.slice().forEach(function (m) {
        var second = /（\d）$/.test(m.name), full = ALIAS[m.name] || (second ? m.name.replace(/（\d）$/, '') : ''); if (!full) return; /* 「中澤里美（2）」の行は同じ人。内容がちがう日は2行目が正しい（12/24確認） */
        var old = m.id, nid = m.id.replace(m.name, full), ex = B.members.filter(function (x) { return x !== m && x.id === nid; })[0];
        Object.keys(B.days || {}).forEach(function (d) { var r = B.days[d]; if (r[old] === undefined) return; if (!r[nid] || second) r[nid] = r[old]; delete r[old]; });
        var mq = (o.mord || {})[b]; if (mq) mq.ids = mq.ids.map(function (i) { return i === old ? nid : i; });
        if (ex) B.members.splice(B.members.indexOf(m), 1); else { m.name = full; m.id = nid; }
      });
    });
    /* 藪本さんの12/31は、Excelのメモ（12/12の健康診断）が入ったものなので消す（12/24確認） */
    var kn = ((o.bases || {})['神奈川'] || {}).days || {}, k31 = kn['2026-12-31'] || {};
    Object.keys(k31).forEach(function (id) { if (/^[藪籔]本純平/.test(id) && k31[id] === '12/12 健康診断') delete k31[id]; });
    /* 表示の最終日。この月の一覧ではいちばん右に並べる（色は変えない） */
    var END = { '日比野覚嗣': '2026-12-26', '川内春香': '2026-12-31', '上杉祐司': '2026-12-31', '永田肇': '2026-12-31', '藪本純平': '2026-12-31', '米田健康': '2026-12-31' };
    mergeAdd(o, sd.add);
    /* 北海道の予定を白紙にする（12/24の依頼）。端末に残っている分も1回だけ消し、その後の入力は残す。メンバー・点呼は残す */
    if (o.blankHk !== '2026-12-24' && (o.bases || {})['北海道']) { var hd = o.bases['北海道'].days; Object.keys(hd).forEach(function (d) { if (d < '2027-01-01') delete hd[d]; }); if (o.updP) delete o.updP['北海道']; o.blankHk = '2026-12-24'; }
    [sd.patch].concat(sd.patches || []).forEach(function (pt) { applyPatch(o, pt); });
    /* 点呼先の変更を「更新内容」にも載せる（1回だけ） */
    var tl = sd.tenkoLog; if (tl && o.tenkoLogVer !== tl.ver) { o.changeLog = o.changeLog || {}; o.baseUpd = o.baseUpd || {}; Object.keys(tl.items).forEach(function (b) { o.changeLog[b] = [{ at: tl.at, items: JSON.parse(JSON.stringify(tl.items[b])) }].concat(o.changeLog[b] || []); if ((o.baseUpd[b] || '') < tl.at) o.baseUpd[b] = tl.at; }); o.tenkoLogVer = tl.ver; }
    /* 翌月分を載せたことなど、全拠点へのお知らせ（1回だけ） */
    var nw = sd.news; if (nw && o.newsVer !== nw.ver) { o.changeLog = o.changeLog || {}; o.baseUpd = o.baseUpd || {}; S.ORDER.forEach(function (b) { o.changeLog[b] = [{ at: nw.at, items: [{ t: 'note', text: nw.text }] }].concat(o.changeLog[b] || []); if ((o.baseUpd[b] || '') < nw.at) o.baseUpd[b] = nw.at; }); o.newsVer = nw.ver; }
    Object.keys(o.changeLog || {}).forEach(function (b) { o.changeLog[b].sort(function (x, y) { return Date.parse(y.at) - Date.parse(x.at); }); }); /* 新しい順 */
    Object.keys(o.bases || {}).forEach(function (b) { o.bases[b].members.forEach(function (m) { if (END[m.name]) m.end = END[m.name]; }); });
    return o;
  }
  function loadKey(key) {
    /* Excelを取り込み直したとき（ver が変わったとき）は、端末に残っている古い内容を捨てて新しいデータを使う */
    try { var t = localStorage.getItem(key); if (t) { var o = JSON.parse(t); if (o && o.ver === (window.SCHED_SEED || {}).ver) return fix(o, key); localStorage.removeItem(key); } } catch (e) {}
    return null;
  }
  /* ---------- 全員共通の内容（Apps Script に保存） ---------- */
  var MEM = null, SR = undefined;
  function srv() {
    if (MEM) return MEM; if (SR !== undefined) return SR; SR = null;
    try { var x = JSON.parse(localStorage.getItem(SRV) || 'null'); if (x && x.rev && x.doc && JSON.parse(x.doc).ver === (window.SCHED_SEED || {}).ver) SR = x; } catch (e) {} return SR;
  }
  function setSrv(x) { SR = x; try { localStorage.setItem(SRV, JSON.stringify(x)); MEM = null; } catch (e) { MEM = x; } }
  S.rev = function () { var x = srv(); return x ? x.rev : ''; };
  S.srvInfo = function () { var x = srv(); return x ? { rev: x.rev, at: x.at, by: x.by } : null; };
  S.stored = function () { return !MEM; };
  S.api = function (fn, args) {
    return fetch(ADMIN_API, { method: 'POST', body: JSON.stringify({ api: fn, args: args || [] }) }).then(function (r) { return r.json(); }).then(function (r) { if (r && r.ok) return r.result; throw new Error((r && r.error) || '通信に失敗しました'); });
  };
  /* 反映済みの最新の内容を受け取る。変わっていたら true */
  S.syncDoc = function () {
    return S.api('schedApiGet', [S.rev(), TEST ? 't' : '']).then(function (x) {
      if (!x || !x.rev || x.same || !x.doc || JSON.parse(x.doc).ver !== (window.SCHED_SEED || {}).ver) return false;
      setSrv({ rev: x.rev, at: x.at, by: x.by, doc: x.doc }); return true;
    });
  };
  S.live = function () { var x = srv(); return fix(x ? JSON.parse(x.doc) : seedCopy(), 'sched_live_tmp'); };
  S.seed = function () { return fix(seedCopy(), KEY); };
  S.loadPub = S.live;
  /* 管理者用：下書き。ほかの人が先に反映していたら、その内容に自分の下書きの変更を重ねる */
  S.load = function () {
    var d = null, bs = null, rv = ''; try { rv = localStorage.getItem(KEY + '_rev') || ''; d = loadKey(KEY); bs = JSON.parse(localStorage.getItem(KEY + '_base') || 'null'); } catch (e) {}
    var pub = S.live();
    if (!d) { S.rebase(); return pub; }
    if (rv === S.rev()) return d;
    var o = bs ? S.merge3(fix(bs, 'sched_live_tmp'), d, pub) : pub; S.rebase(); S.save(o); return o;
  };
  /* 下書きの「もと」を、今の反映済みの内容にする */
  S.rebase = function () { try { localStorage.setItem(KEY + '_base', JSON.stringify(S.live())); localStorage.setItem(KEY + '_rev', S.rev()); } catch (e) {} };
  /* もと(a)から自分(m)が変えたところだけを、相手(t)に重ねる。予定・点呼は1マスずつ比べる */
  function cn(x) { if (x === undefined) return 'u'; if (x === null || typeof x !== 'object') return JSON.stringify(x); if (Array.isArray(x)) return '[' + x.map(cn).join(',') + ']'; return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + cn(x[k]); }).join(',') + '}'; }
  S.canon = cn;
  S.merge3 = function mg(a, m, t) {
    var cm = cn(m), ca = cn(a); if (cm === ca) return t; if (cn(t) === ca || cm === cn(t)) return m;
    var isO = function (x) { return x && typeof x === 'object' && !Array.isArray(x); }, isL = function (x) { return Array.isArray(x) && x.every(function (y) { return y && y.id; }); };
    if (isL(m) && isL(t) && isL(a || [])) {
      var by = function (l) { var o = {}; (l || []).forEach(function (x) { o[x.id] = x; }); return o; }, A = by(a), M = by(m), T = by(t), sq = function (l) { return cn(l.map(function (x) { return x.id; })); };
      var ids = (sq(m) !== sq(a || []) ? m.concat(t) : t.concat(m)).map(function (x) { return x.id; }).filter(function (x, i, l) { return l.indexOf(x) === i; });
      return ids.map(function (i) { return mg(A[i], M[i], T[i]); }).filter(Boolean);
    }
    if (isO(m) && isO(t)) { var o = {}; Object.keys(t).concat(Object.keys(m)).forEach(function (k) { if (k in o) return; var v = mg(isO(a) ? a[k] : undefined, m[k], t[k]); if (v !== undefined) o[k] = v; }); return o; }
    return m;
  };
  S.save = function (d) { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e) { return false; } };
  /* 拠点ごとの中身（メンバー・予定・点呼）。反映のときに前回と比べて、変わった拠点だけ最終更新日を新しくする */
  function baseSig(o, b) {
    var bb = (o.bases || {})[b] || {}, tk = {};
    Object.keys(o.tenko || {}).forEach(function (d) { if (o.tenko[d][b]) tk[d] = o.tenko[d][b]; });
    return JSON.stringify([bb.members || [], bb.days || {}, tk]);
  }
  S.baseUpd = function (o) { var u = (o && o.baseUpd) || {}, def = (window.SCHED_SEED || {}).baseUpdDefault || ''; var r = {}; S.ORDER.forEach(function (b) { r[b] = (u[b] || '') > def ? u[b] : def; }); return r; };
  S.changedBases = function (d) { var p = S.loadPub(); return S.ORDER.filter(function (b) { return baseSig(p, b) !== baseSig(d, b); }); };
  /* 拠点ごとの変更点（ドライバーに見せる更新内容）。非表示の人に関する変更は hid を付けて、ドライバー側では出さない */
  S.diffBase = function (p, n, b) {
    var items = [], pb = (p.bases || {})[b] || { members: [], days: {} }, nb = (n.bases || {})[b] || { members: [], days: {} };
    function key(m) { return m.name + '|' + (m.shift || m.car || ''); }
    function lab(m) { return b === '北海道' ? (m.car ? m.car + '号車' : '') : S.SH(m.shift); }
    /* 名前・AM/PM・内容が同じなら、表のどちらの列にあっても変更としない（AMの列へ移しただけのときなど） */
    function eff(bb, d) { var o = {}, w = (bb.days || {})[d] || {}; bb.members.forEach(function (m) { var v = w[m.id]; if (v) (o[m.name] = o[m.name] || []).push(S.shiftOf(b, m, v) + S.bare(v)); }); Object.keys(o).forEach(function (k) { o[k] = o[k].sort().join('/'); }); return o; }
    var pn = {}, nn = {}; pb.members.forEach(function (m) { pn[m.name] = 1; }); nb.members.forEach(function (m) { nn[m.name] = 1; });
    var pm = {}, nm = {}; pb.members.forEach(function (m) { pm[key(m)] = m; }); nb.members.forEach(function (m) { nm[key(m)] = m; });
    Object.keys(nm).forEach(function (k) { var m = nm[k]; if (!pm[k] && !(b !== '北海道' && pn[m.name])) items.push({ t: 'add', name: m.name, sh: lab(m), hid: S.hiddenAll(m, nb) }); });
    Object.keys(pm).forEach(function (k) { var m = pm[k]; if (!nm[k] && !(b !== '北海道' && nn[m.name])) items.push({ t: 'del', name: m.name, sh: lab(m), hid: S.hiddenAll(m, pb) }); });
    /* 北海道の号車変更（同じ班は1行にまとめる） */
    var cs = {};
    Object.keys(nm).forEach(function (k) {
      var o = pm[k], m = nm[k]; if (!o || !(m.carLog || o.carLog)) return;
      (m.carLog || []).concat(o.carLog || []).forEach(function (x) {
        var a = S.mcar(o, x.d), z = S.mcar(m, x.d); if (a === z) return;
        var q = x.d + a + z; if (cs[q]) { if (!S.hidden(m, x.d)) { cs[q].hid = false; cs[q].name += '、' + m.name; } return; }
        items.push(cs[q] = { t: 'car', d: x.d, name: m.name, from: a, to: z, hid: S.hidden(m, x.d) });
      });
    });
    var ds = {}; Object.keys(pb.days || {}).concat(Object.keys(nb.days || {})).forEach(function (d) { ds[d] = 1; });
    var all = {}; Object.keys(pm).forEach(function (k) { all[k] = pm[k]; }); Object.keys(nm).forEach(function (k) { all[k] = nm[k]; });
    Object.keys(ds).sort().forEach(function (d) {
      var ep = eff(pb, d), en = eff(nb, d);
      Object.keys(all).forEach(function (k) {
        if (!nm[k] && !nn[all[k].name]) return; if ((ep[all[k].name] || '') === (en[all[k].name] || '')) return; /* 削除した人の予定は「削除」の1行だけにする */
        var a = pm[k] ? ((pb.days[d] || {})[pm[k].id] || '') : '', z = nm[k] ? ((nb.days[d] || {})[nm[k].id] || '') : '';
        if (a !== z) items.push({ t: 'day', d: d, name: all[k].name, sh: lab(all[k]), from: a, to: z, hid: S.hidden(nm[k] || pm[k], d) });
      });
      ['1直', '2直'].forEach(function (sh) {
        var a = ((p.tenko || {})[d] || {})[b] || {}, z = ((n.tenko || {})[d] || {})[b] || {};
        a = a[sh] || {}; z = z[sh] || {};
        [['start', '始業'], ['mid', '中間']].forEach(function (f) { if ((a[f[0]] || '') !== (z[f[0]] || '')) items.push({ t: 'tenko', d: d, sh: S.SH(sh), f: f[1], from: a[f[0]] || '', to: z[f[0]] || '' }); });
      });
    });
    return items;
  };
  /* 新しく載せた期間の予定・はじめて入った日の点呼は、1マスずつではなく1行にまとめる */
  S.fold = function (prev, b, items, w) {
    var a = [], t = [], o = items.filter(function (x) {
      if (w && x.t === 'day' && x.d >= w[0] && x.d <= w[1]) { a.push(x); return false; }
      if (x.t === 'tenko' && !x.from && !((prev.tenko || {})[x.d] || {})[b]) { t.push(x.d); return false; } return true;
    });
    t.sort(); if (t.length) o.unshift({ t: 'note', text: S.md(t[0]) + (t[0] === t[t.length - 1] ? '' : '〜' + S.md(t[t.length - 1])) + ' の点呼先を掲載しました' });
    if (a.length) o.unshift({ t: 'note', text: S.md(w[0]) + '〜' + S.md(w[1]) + ' の予定を掲載しました' }); return o;
  };
  /* 反映する内容を作る（更新内容・更新の印を付ける）。nd＝{拠点:[初日,最終日]} は新しく載せた期間：1マスずつではなく「〇月分を掲載」とする */
  S.prepare = function (d, nd) {
    var prev = S.loadPub(), now = new Date().toISOString(), upd = S.baseUpd(prev), log = JSON.parse(JSON.stringify(prev.changeLog || {})), lim = Date.now() - 30 * 86400000; nd = nd || {};
    S.ORDER.forEach(function (b) {
      if (baseSig(prev, b) === baseSig(d, b)) return;
      var items = S.fold(prev, b, S.diffBase(prev, d, b), nd[b]);
      var vis = items.filter(function (x) { return !x.hid && !(x.d && S.closed(x.d)); });
      if (vis.length) upd[b] = now; /* 非表示の人だけの変更なら、ドライバー側の最終更新は変えない */
      if (items.length) log[b] = [{ at: now, items: items.slice(0, 300), more: Math.max(0, items.length - 300) }].concat(log[b] || []).filter(function (e) { return new Date(e.at).getTime() > lim; }).slice(0, 20);
    });
    var uc = S.updCalc(d, prev), o = JSON.parse(JSON.stringify(d));
    Object.keys(nd).forEach(function (b) { [uc.u, uc.o].forEach(function (z) { Object.keys(z[b] || {}).forEach(function (n) { Object.keys(z[b][n]).forEach(function (x) { if (x >= nd[b][0] && x <= nd[b][1]) delete z[b][n][x]; }); }); }); });
    o.updP = uc.u; o.updO = uc.o; o.baseUpd = upd; o.changeLog = log; o.pubAt = now; return o;
  };
  /* 全員に反映する。src＝取り込んだExcelの控え（次に取り込むときに比べるもと） */
  S.publish = function (d, tok, by, nd, src) {
    var o = S.prepare(d, nd), t = JSON.stringify(o);
    return S.api('schedApiSave', [tok, S.rev(), t, src ? JSON.stringify(src) : '', by || '', TEST ? 't' : '']).then(function (x) { setSrv({ rev: x.rev, at: x.at, by: x.by, doc: t }); S.save(o); S.rebase(); return o; });
  };
  /* だれの・どの日の予定が・いつ更新されたか：{拠点:{名前:{予定の日:更新した日}}}
     反映済みの更新（d.updP）に、まだ反映していない変更（反映済みの内容 pub とのちがい）を今日の日付で重ねる */
  S.updMap = function (d, pub, day) { return S.updCalc(d, pub, day).u; };
  /* u＝更新日、o＝その更新の前の内容。いったん変えても元の内容に戻ったら、更新の印を外す（白紙にして同じ予定を入れ直したときなど） */
  S.updCalc = function (d, pub, day) {
    var u = JSON.parse(JSON.stringify((pub || d).updP || {})); var o = JSON.parse(JSON.stringify((pub || d).updO || {})); if (!pub) return { u: u, o: o }; day = day || S.iso(new Date());
    var row = function (o, b, iso) { var r = {}, B = o.bases[b] || { members: [], days: {} }, x = B.days[iso] || {}; B.members.forEach(function (m) { if (x[m.id] && !(S.pointTo(x[m.id]) && S.pointTo(x[m.id]) !== b)) r[m.name] = (r[m.name] || '') + '/' + (b === '北海道' ? '' : S.shiftOf(b, m, x[m.id])) + S.bare(x[m.id]); }); return r; };
    S.ORDER.forEach(function (b) {
      var ds = {}; [d, pub].forEach(function (o) { Object.keys((o.bases[b] || {}).days || {}).forEach(function (k) { ds[k] = 1; }); });
      Object.keys(ds).forEach(function (iso) {
        if (JSON.stringify(d.bases[b].days[iso] || {}) === JSON.stringify((pub.bases[b].days || {})[iso] || {}) && d.bases[b].members.length === pub.bases[b].members.length) return;
        var a = row(d, b, iso), z = row(pub, b, iso);
        Object.keys(Object.assign({}, a, z)).forEach(function (n) { 
          if (a[n] === z[n]) return; var x = u[b] = u[b] || {}, y = o[b] = o[b] || {}; x[n] = x[n] || {}; y[n] = y[n] || {};
          var was = x[n][iso] && x[n][iso] > S.add(day, -7) && y[n][iso] !== undefined ? y[n][iso] : (z[n] || '');
          if (was === (a[n] || '')) { delete x[n][iso]; delete y[n][iso]; } else { x[n][iso] = day; y[n][iso] = was; }
        });
      });
    });
    return { u: u, o: o };
  };
  /* 最終更新の表示（M/D H:MM）と、1週間以内か */
  S.updLabel = function (iso) { if (!iso) return '―'; var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + (iso.length > 10 ? ' ' + d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2) : ''); };
  S.isRecent = function (iso, days) { if (!iso) return false; return (Date.now() - new Date(iso).getTime()) < (days || 7) * 86400000; };
  /* 反映済みと比べて、まだドライバーに出していない変更があるか */
  S.dirty = function (d) { var p = S.loadPub(); function strip(x) { x = JSON.parse(JSON.stringify(x)); delete x.pubAt; delete x.tenkoVer; delete x.tenkoLogVer; delete x.newsVer; delete x.mord; delete x.addVer; delete x.baseUpd; delete x.changeLog; delete x.updP; delete x.updO; delete x.blankHk; delete x.patchVer; return cn(x); } return strip(p) !== strip(d); };
  S.pubAt = function () { var x = srv(); return x ? x.at || '' : ''; };
  S.reset = function () { try { localStorage.removeItem(KEY); } catch (e) {} };
  S.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  S.iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  S.parse = function (s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  S.add = function (s, n) { var d = S.parse(s); d.setDate(d.getDate() + n); return S.iso(d); };
  S.md = function (s) { var d = S.parse(s); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + S.WD[d.getDay()] + '）'; };
  /* 勤務日の判定 */
  S.isOff = function (v) { v = String(v || '').trim(); return !v || /^(欠勤|有休|有給|公休|休み?|休日|ー|－|-|×)$/.test(v); };
  /* マスの先頭の「AM 」「PM 」は、その日だけふだんと時間帯がちがう印（例：「PM 821」「AM 移動」） */
  S.apOf = function (v) { var x = String(v || '').match(/^(AM|PM)(?=\s)/); return x ? (x[1] === 'AM' ? '1直' : '2直') : ''; };
  S.bare = function (v) { return String(v || '').replace(/^(AM|PM)\s+/, ''); };
  S.kind = function (v) {
    v = S.bare(v);
    if (S.isOff(v)) return /欠勤/.test(v) ? '欠勤' : /有休|有給/.test(v) ? '有休' : '休み';
    if (/同乗/.test(v)) return '同乗';
    if (/研修|トレ|教育|OJT|健康診断|入社|説明/.test(v)) return '研修等';
    if (/移動/.test(v)) return '移動';
    if (/机上|事務/.test(v)) return '事務';
    if (/\d{3}/.test(v) || /^(朝|夜)/.test(v) || v === '〇' || v === '走行' || v === '勤務') return '走行';
    if (/→/.test(v)) return '移動';
    return 'その他';
  };
  /* 北海道は「朝／夜」で直が決まる（号車はメンバーの所属号車） */
  S.shiftOf = function (base, m, v) {
    if (S.apOf(v)) return S.apOf(v);
    if (base === '北海道') { v = String(v || ''); return /^朝/.test(v) ? '1直' : /^夜/.test(v) ? '2直' : (m.shift || '―'); }
    return m.shift;
  };
  /* 北海道の所属号車は日付つきで変えられる：m.carLog＝[{d:'2026-12-20', car:'821'}]（その日から有効）。d を省くと最後の号車 */
  S.mcar = function (m, d) { var c = m.car || ''; (m.carLog || []).forEach(function (x) { if (!d || x.d <= d) c = x.car; }); return c; };
  /* 期間中の号車の並び：[{car, from}]（from は期間の途中で変わった日。最初の号車は空） */
  S.carsIn = function (m, a, z) { var o = [{ car: S.mcar(m, a), from: '' }]; (m.carLog || []).forEach(function (x) { if (x.d > a && x.d <= z && x.car !== o[o.length - 1].car) o.push({ car: x.car, from: x.d }); }); return o; };
  /* 北海道の号車の色番号（管理者・ドライバーで同じ色になるよう、号車の順で決める） */
  S.carNo = function (members, car) { var o = []; members.forEach(function (m) { [m.car].concat((m.carLog || []).map(function (x) { return x.car; })).forEach(function (c) { if (c && o.indexOf(c) < 0) o.push(c); }); }); return Math.max(0, o.sort().indexOf(car)) % 6; };
  S.carOf = function (base, m, v, d) {
    var x = String(v || '').match(/\d{3}/);
    if (x) return x[0];
    if (base === '北海道' && /^(朝|夜)/.test(String(v || ''))) return S.mcar(m, d);
    return '';
  };
  S.label = function (base, m, v, d) {
    v = S.bare(v);
    if (v === '〇' && base === '北海道') return '拠点管理';
    if (v === '〇' || v === '勤務') return '勤務（号車未定）';
    if (base === '北海道' && /^(朝|夜)/.test(v)) { var rest = v.replace(/^(朝|夜)\s*/, ''); var c = S.mcar(m, d); if (/^\d{3}/.test(rest)) return rest; return (c ? c + '号車' : '') + (rest ? ' ' + rest : ''); }
    return v;
  };
  /* その日の勤務者（直ごと） */
  S.dayList = function (D, base, iso) {
    var B = D.bases[base], row = (B.days[iso] || {}), out = { '1直': [], '2直': [], 'その他': [] };
    B.members.forEach(function (m) {
      var v = row[m.id]; if (S.isOff(v)) return;
      var sh = S.shiftOf(base, m, v); (out[sh] || out['その他']).push({ m: m, v: v, car: S.carOf(base, m, v, iso), label: S.label(base, m, v, iso), kind: S.kind(v) });
    });
    ['1直', '2直', 'その他'].forEach(function (k) { out[k].sort(function (a, b) { return (a.car || '999').localeCompare(b.car || '999') || (a.kind === '同乗') - (b.kind === '同乗'); }); });
    return out;
  };
  /* ドライバー画面に出す最後の日。これより後の予定は、管理者画面にだけ出す（空＝全部出す。1月分は 12/25 に展開） */
  S.OPEN_TO = '';
  S.closed = function (d) { return !!(S.OPEN_TO && d > S.OPEN_TO); };
  /* ドライバー用：公開前の予定・点呼・更新内容・公開後に加わる人を取り除く */
  S.onlyOpen = function (D) {
    if (!S.OPEN_TO) return D;
    S.ORDER.forEach(function (b) { var B = D.bases[b]; Object.keys(B.days).forEach(function (d) { if (S.closed(d)) delete B.days[d]; }); B.members = B.members.filter(function (m) { return !(m.since && S.closed(m.since)); }); });
    Object.keys(D.tenko || {}).forEach(function (d) { if (S.closed(d)) delete D.tenko[d]; });
    Object.keys(D.changeLog || {}).forEach(function (b) { D.changeLog[b].forEach(function (e) { e.items = e.items.filter(function (x) { return !(x.d && S.closed(x.d)); }); }); });
    Object.keys(D.updP || {}).forEach(function (b) { Object.keys(D.updP[b]).forEach(function (n) { Object.keys(D.updP[b][n]).forEach(function (d) { if (S.closed(d)) delete D.updP[b][n][d]; }); }); });
    return D;
  };
  /* 長期休暇（全拠点）。期間中でも「移動」などの予定が入っている人は、その予定を優先して出す */
  S.LONG_OFF = [{ from: '2026-12-27', to: '2027-01-04' }];
  S.longOff = function (d) { return S.LONG_OFF.some(function (x) { return d >= x.from && d <= x.to; }); };
  /* 予定が「愛知」「静岡勤務？」のように拠点名だけのとき、その拠点を返す */
  S.pointTo = function (v) { var t = S.bare(v).replace(/勤務|[？?\s]/g, ''); return S.ORDER.indexOf(t) >= 0 ? t : ''; };
  /* 2拠点以上に名前がある人が、その日どの拠点にいるかを返す関数を作る。戻り値：{b:拠点} または 移動日 {from,to}、わからなければ null
     ・「神奈川→愛知」の日は移動日（両方の拠点の勤務として扱う）。その前は出発の拠点、後は到着の拠点
     ・片方だけに内容がある日、片方が「愛知」とだけ書かれた日は、その拠点
     ・両方に同じ内容がある日や休みの日は、次にはっきりする日で決める（なければ前の日） */
  S.homes = function (D) {
    var rows = {}, memo = {};
    S.ORDER.forEach(function (b) { var B = D.bases[b]; if (B) B.members.forEach(function (m) { var n = m.name.replace(/（\d+）$/, ''); (rows[n] = rows[n] || []).push([b, m.id]); }); });
    function marks(n) {
      if (memo[n]) return memo[n];
      var R = rows[n] || [], bs = {}, ds = {}, out = [];
      R.forEach(function (r) { bs[r[0]] = 1; Object.keys(D.bases[r[0]].days).forEach(function (d) { var v = D.bases[r[0]].days[d][r[1]]; if (v) { ds[d] = 1; if (S.pointTo(v)) bs[S.pointTo(v)] = 1; } }); });
      if (Object.keys(bs).length < 2) return (memo[n] = null);
      Object.keys(ds).sort().forEach(function (d) {
        var c = {}, p = {}, mv = null;
        R.forEach(function (r) {
          var v = (D.bases[r[0]].days[d] || {})[r[1]]; if (!v || S.isOff(v)) return;
          var t = S.pointTo(v); if (t) { p[t] = 1; return; }
          c[r[0]] = 1;
          String(v).split(/\n/).forEach(function (l) { var x = l.match(/([^\s→]+)→([^\s→]+)/); if (x && x[1] !== x[2] && bs[x[1]] && bs[x[2]]) mv = { d: d, from: x[1], to: x[2] }; });
        });
        if (mv) { out.push(mv); return; }
        var k = Object.keys(c), q = Object.keys(p);
        if (k.length === 1) out.push({ d: d, b: k[0] }); else if (!k.length && q.length === 1) out.push({ d: d, b: q[0] });
      });
      return (memo[n] = out);
    }
    return function (name, d) {
      var M = marks(String(name).replace(/（\d+）$/, '')); if (!M || !M.length) return null;
      for (var i = 0; i < M.length; i++) { if (M[i].d === d) return M[i]; if (M[i].d > d) { var nx = M[i].b || M[i].from, q = M[i - 1], m = d.slice(0, 7); /* 月をまたぐ異動は、月末まで前の拠点とする */ return { b: q && q.d.slice(0, 7) === m && M[i].d.slice(0, 7) !== m ? q.b || q.to : nx }; } }
      var z = M[M.length - 1]; return { b: z.b || z.to };
    };
  };
  /* その日、base にいないとき、いる拠点の名前を返す（いるとき・わからないときは空） */
  S.away = function (H, D, base, name, d) {
    if (!Object.keys(D.bases[base].days[d] || {}).length) return '';
    var h = H(name, d); if (!h) return ''; if (h.from) return h.from === base || h.to === base ? '' : h.to; return h.b === base ? '' : h.b;
  };
  /* 拠点の異動をまとめて入れる。o＝{ b:元の拠点, id:元の行, d:異動日, tb:移動先, ts:移動先の直（北海道は空）, tcar:北海道の班の号車, car:移動先で乗る号車（空＝未定）,
     mv:移動する直（空＝移動の記載なし）, mcar:移動に使う号車, wk:異動日に移動先で走る直（空＝なし）, carry:元の拠点の先の予定を移す, ret:戻る日 }
     元の拠点の異動日より前・戻る日より後の予定は変えない */
  S.moveBase = function (D, o) {
    var F = D.bases[o.b], T = D.bases[o.tb], m = F.members.filter(function (x) { return x.id === o.id; })[0], hk = o.tb === '北海道', tid = hk ? m.name : m.name + '|' + o.ts, cut = S.add(o.d, -1);
    var t = T.members.filter(function (x) { return x.id === tid; })[0];
    if (!t) { t = { id: tid, name: m.name, shift: hk ? '' : o.ts, role: '', car: hk ? o.tcar : '', note: '', since: o.d }; if (m.hidden) t.hidden = true; if (m.hidM) t.hidM = JSON.parse(JSON.stringify(m.hidM)); if (m.end) t.end = m.end; T.members.push(t); }
    else { if (t.until && t.until >= o.d || t.until && t.until < o.d) delete t.until; if (t.since && t.since > o.d) t.since = o.d; if (hk && S.mcar(t, o.d) !== o.tcar) t.carLog = (t.carLog || []).filter(function (x) { return x.d < o.d; }).concat([{ d: o.d, car: o.tcar }]); }
    if (o.ret) delete m.until; else m.until = o.d;
    var put = function (B, id, d, v) { var r = B.days[d] = B.days[d] || {}; if (v) r[id] = v; else delete r[id]; };
    var pre = function (sh, own) { return sh === own ? '' : (sh === '1直' ? 'AM ' : 'PM '); };
    var work = function (sh) { return hk ? (sh === '2直' ? '夜' : '朝') + (o.car && o.car !== o.tcar ? ' ' + o.car : '') : pre(sh, o.ts) + (o.car || '勤務'); };
    /* 異動日 */
    put(F, m.id, o.d, o.mv ? pre(o.mv, m.shift) + (o.mcar || '移動') + '\n' + o.b + '→' + o.tb : '');
    put(T, tid, o.d, o.wk ? work(o.wk) : '');
    /* 異動日より後：元の拠点からは外し、必要なら移動先へ */
    Object.keys(F.days).sort().forEach(function (d) {
      if (d <= o.d || (o.ret && d > o.ret)) return; var v = F.days[d][m.id]; if (!v) return; delete F.days[d][m.id];
      if (!o.carry || d === o.ret || S.pointTo(v) || v.indexOf(o.b + '→' + o.tb) >= 0 || (T.days[d] || {})[tid]) return;
      var k = S.kind(v); put(T, tid, d, k === '走行' || k === '同乗' ? work(hk ? S.shiftOf(o.b, m, v) : o.ts) : hk ? v : S.bare(v));
    });
    if (o.ret) put(T, tid, o.ret, pre('1直', hk ? '' : o.ts) + '移動\n' + o.tb + '→' + o.b);
    return D;
  };
  S.place = function (b) { b = String(b || '').trim(); if (/今里|裾野/.test(b) || b === 'FTT') return 'FTT裾野'; if (/沼津/.test(b)) return 'FTT沼津'; return b; };
  /* 号車がその日どこにあるかを調べる関数を作る。
     走行・同乗・トレーニングで使った日と「820 福岡→福山」「816 引渡 静岡→今里」などの移動の記載、管理者が登録した移動予定から判定する */
  S.carPlaces = function (D) {
    var H = S.homes(D), days = {}, memo = {};
    function put(c, d, k, v) { var x = days[c] = days[c] || {}; x = x[d] = x[d] || { run: {}, mv: [] }; if (k === 'run') x.run[v] = 1; else if (!x.mv.some(function (m) { return m[0] === v[0] && m[1] === v[1]; })) x.mv.push(v); }
    S.ORDER.forEach(function (b) {
      var B = D.bases[b]; if (!B) return;
      Object.keys(B.days).forEach(function (d) {
        B.members.forEach(function (m) {
          var v = B.days[d][m.id]; if (!v || S.isOff(v)) return;
          var car = '', word = '', moved = {};
          String(v).split(/\n/).forEach(function (l) {
            var c = l.match(/(?:^|\D)([78]\d\d)(?!\d)/); if (c) { car = c[1]; word = ''; } word += l;
            var a = l.match(/([^\s→]+)\s*→\s*([^\s→]+)/); if (!a || !car) return;
            var f = S.place(a[1]), t = S.place(a[2]);
            if (/受け?取/.test(word) && /^FTT/.test(t)) { var w = f; f = t; t = w; } /* 「810 受取 愛知→沼津」は沼津から受け取ってくる意味 */
            moved[car] = 1; put(car, d, 'mv', [f, t]);
          });
          var cr = S.carOf(b, m, v, d);
          if (cr && !moved[cr] && !S.away(H, D, b, m.name, d)) put(cr, d, 'run', b);
        });
      });
    });
    (D.moves || []).forEach(function (m) { if (m.car && m.date) put(m.car, m.date, 'mv', [S.place(m.from), S.place(m.to)]); });
    Object.keys(D.carDays || {}).forEach(function (d) { Object.keys(D.carDays[d]).forEach(function (c) { var b = D.carDays[d][c].base; if (b) put(c, d, 'run', S.place(b)); }); });
    function marks(c) {
      if (memo[c]) return memo[c];
      return (memo[c] = Object.keys(days[c] || {}).sort().map(function (d) {
        var x = days[c][d], at = {}, r = Object.keys(x.run), fs = x.mv.map(function (m) { return m[0]; }), ts = x.mv.map(function (m) { return m[1]; });
        r.concat(fs, ts).forEach(function (b) { at[b] = 1; });
        var s = fs.filter(function (b) { return ts.indexOf(b) < 0; })[0] || fs[0] || r[0], e = ts.filter(function (b) { return fs.indexOf(b) < 0; })[0] || ts[ts.length - 1] || r[r.length - 1];
        return { d: d, at: at, s: s, e: e };
      }));
    }
    /* base にあるときは空。ないときは、ある場所の名前（わからなければ '―'） */
    return function (c, base, d) {
      var M = marks(c), p = null, n = null;
      for (var i = 0; i < M.length; i++) { if (M[i].d === d) return M[i].at[base] ? '' : M[i].e; if (M[i].d < d) p = M[i]; else { n = M[i]; break; } }
      if (!p && !n) return '';
      if (!p) return n.s === base ? '' : n.s;
      if (p.e !== base) return p.e;
      if (!n || n.s === base) return '';
      return p.d.slice(0, 7) === d.slice(0, 7) && n.d.slice(0, 7) !== d.slice(0, 7) ? '' : '―';
    };
  };
  S.tenko = function (D, base, iso) { return ((D.tenko || {})[iso] || {})[base] || {}; };
  /* 在籍者（管理者サイトの在籍者リストと連動）。リストにない人＝離籍として、ドライバー画面には出さない。管理者画面では、勤務していた月の表にグレーで残す。
     名前だけを読み取り専用で受け取り、端末に覚えておく。読み取れないときは前回の内容、初めてなら下の離籍者だけを外す */
  var ROSTER_API = 'https://script.google.com/macros/s/AKfycbzoUhQfwGo8v8QM7oVWficCq2-1CXUxWokMhDOcc7RnNC3PrIss9Wfe0Tl8giIaNrpXkA/exec';
  var GONE0 = ['鈴木辰也', '長武諭', '前田浩延', '小倉宏明', '松田靖之', '近藤想空', '木村岳久', '石山隼野'], ros = null;
  /* 離籍の連絡があった人（12/31付け）。在籍者リストに退職日が入っていなくても、翌日から離籍として扱う */
  var LEFT = { '上杉祐司': '2026-12-31', '永田肇': '2026-12-31', '藪本純平': '2026-12-31', '米田健康': '2026-12-31' };
  /* 入社予定の人。在籍者リストは入社日まで名前を返さないので、この日までは在籍扱いにして予定を出す */
  var COMING = { '岡本幸治': '2027-01-14' };
  function hit(list, name) { return list.map(nk).indexOf(nk(name)) >= 0; }
  function nk(n) { n = String(n || '').normalize('NFKC').replace(/\s+/g, '').replace(/\(\d+\)$/, ''); return S.fullName(n).replace(/髙/g, '高').replace(/﨑/g, '崎').replace(/[邉邊]/g, '辺').replace(/靍/g, '鶴').replace(/籔/g, '藪').replace(/[濱濵]/g, '浜'); }
  function readRos() { try { var x = JSON.parse(localStorage.getItem('sched_roster') || 'null'); return x && x.length >= 20 ? x : null; } catch (e) { return null; } }
  S.gone = function (name) {
    if (/^TS/.test(name)) return false; /* TSの方は在籍者リストの対象外 */
    if (KEEP[nk(name)]) return false;
    if (hit(Object.keys(LEFT).filter(function (n) { return S.iso(new Date()) > LEFT[n]; }), name)) return true;
    if (hit(Object.keys(COMING).filter(function (n) { return S.iso(new Date()) <= COMING[n]; }), name)) return false;
    if (!ros) { var l = readRos(); ros = {}; if (l) { ros.list = {}; l.forEach(function (n) { ros.list[nk(n)] = 1; }); } }
    return ros.list ? !ros.list[nk(name)] : GONE0.map(nk).indexOf(nk(name)) >= 0;
  };
  /* 在籍者リストにその名前があるか（リストを読み取れていないときは false） */
  S.inRoster = function (name) { return S.rosterReady() && !/^TS/.test(name) && !S.gone(name); };
  S.nameKey = nk;
  S.rosterReady = function () { return !!readRos(); };
  /* 最新の在籍者を読み取り、変わっていたら cb を呼ぶ */
  S.syncRoster = function (cb) {
    if (typeof fetch !== 'function' || !/^https/.test(location.protocol)) return;
    fetch(ROSTER_API, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: 'ankeDriverList', args: [{ name: '', dev: '', withRoster: true }] }) }).then(function (x) { return x.json(); }).then(function (x) {
      var l = x && x.ok && x.result && x.result.roster; if (!l || l.length < 20) return;
      l = l.map(function (n) { return String(n && n.name || n); }).sort(); var a = JSON.stringify(l);
      if (a === localStorage.getItem('sched_roster')) return;
      localStorage.setItem('sched_roster', a); ros = null; cb();
    }).catch(function () {});
  };
  S.people = function (D, base) { var seen = {}, out = []; D.bases[base].members.forEach(function (m) { if (!seen[m.name]) { seen[m.name] = 1; out.push(m.name); } }); return out; };
  S.CSS = ':root{--bg:#f2f4f8;--ink:#333;--card:#fff;--line:#d9dfea;--sub:#5f6878;--navy:#002c83;--navysoft:#e8ecf5;--acc:#b48044;--accsoft:#f7efe4;--red:#c8102e;--redsoft:#fde8eb;--ok:#1d7a46;--oksoft:#e3f3ea}' +
    '*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 "Hiragino Kaku Gothic ProN","Noto Sans JP",system-ui,sans-serif}' +
    '.hero{background:var(--navy);color:#fff}.hero .in,.wrap{max-width:1100px;margin:0 auto;padding:12px max(3vw,12px)}.brand{margin:0;font-size:12px;color:#c9d3ea;font-weight:700}h1{margin:2px 0 0;font-size:22px;font-weight:900}' +
    '.test{display:inline-block;background:#ffd34d;color:#5a4300;font-size:12px;font-weight:900;border-radius:99px;padding:1px 10px;margin-left:8px;vertical-align:middle}' +
    '.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-top:12px}h2{margin:0 0 8px;font-size:17px;color:var(--navy)}h3{margin:10px 0 4px;font-size:14px;color:var(--navy)}' +
    '.meta{font-size:12px;color:var(--sub);margin:4px 0}.chips{display:flex;flex-wrap:wrap;gap:6px}' +
    '.chip{font:inherit;font-size:14px;font-weight:800;border:2px solid var(--line);background:#fff;color:var(--ink);border-radius:99px;padding:5px 14px;cursor:pointer}.chip.on{background:var(--navy);border-color:var(--navy);color:#fff}' +
    'select,input[type=text],input[type=date]{font:inherit;font-size:16px;padding:7px 10px;border:2px solid var(--line);border-radius:10px;background:#fff}' +
    '.btn{font:inherit;font-weight:900;border:0;border-radius:10px;background:var(--acc);color:#fff;padding:8px 16px;cursor:pointer}.btn.sub{background:#fff;color:var(--navy);border:2px solid var(--navy)}.btn.small{padding:4px 10px;font-size:13px}' +
    '.cg0{background:#1f6fb5!important;color:#fff!important}.ct0{background:#eaf3fb!important}.cg1{background:#1d7a46!important;color:#fff!important}.ct1{background:#e9f5ee!important}.cg2{background:#7b3fa0!important;color:#fff!important}.ct2{background:#f4ecf9!important}.cg3{background:#b3472e!important;color:#fff!important}.ct3{background:#fbeeea!important}.cg4{background:#0f7c86!important;color:#fff!important}.ct4{background:#e6f4f5!important}.cg5{background:#6a6f2a!important;color:#fff!important}.ct5{background:#f3f4e6!important}' +
    '.k-走行{background:#e8ecf5;color:#002c83}.k-同乗{background:#eef6ff;color:#1c5fa8}.k-事務{background:#f1ecfa;color:#5b3c99}.k-移動{background:#fff3df;color:#8a5300}.k-研修等{background:#e3f3ea;color:#1d7a46}.k-その他{background:#f3f4f6;color:#444}.k-欠勤,.k-有休,.k-休み{background:#fde8eb;color:#c8102e}';
})();
