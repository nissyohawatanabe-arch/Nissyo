/* 走行スケジュール・点呼（ドライバー画面）。index.html＝本番、test.html＝テスト で共通 */
(function () {
  var S = SCHED, LIVE = !!window.SCHED_LIVE, D = S.onlyOpen(LIVE ? S.live() : S.loadPub()), esc = S.esc; /* テスト画面：この端末の管理者テスト画面で反映した内容。本番：サイトに載せた内容（data.js）だけ */
  /* 車両のある場所は、離籍・非表示の人の走行も含めて先に判定しておく */
  var CARAT = S.carPlaces(D), UPM = S.updMap(D);
  /* 管理者画面で「非表示」にしたドライバーと離籍の人は、ドライバー画面には一切出さない */
  Object.keys(D.bases || {}).forEach(function (b) {
    var bb = D.bases[b];
    /* 非表示は月ごと。非表示の月の予定だけを外し、出す月が1つもない人は名前ごと外す */
    bb.members = bb.members.filter(function (m) {
      var out = S.gone(m.name) || S.hiddenAll(m, bb);
      Object.keys(bb.days || {}).forEach(function (d) { if (out || S.hidden(m, d)) delete bb.days[d][m.id]; });
      return !out;
    });
  });
  var PRE = LIVE ? 'schedapp_' : 'schedtest_';
  var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(PRE + k) || ''; if (v === null) localStorage.removeItem(PRE + k); else localStorage.setItem(PRE + k, v); } catch (e) { return ''; } };
  var TODAY = S.iso(new Date());
  var st = { base: LS('base'), name: '', ym: TODAY.slice(0, 7), sel: TODAY, view: 'month', range: 'month', sh: '' };
  if (st.base && !D.bases[st.base]) st.base = '';
  st.pin = st.base;
  var app = document.getElementById('app');

  /* 表の表示は管理者画面と共通（view.js） */
  var V = S.views({ st: st, today: TODAY }); V.set(D, CARAT, UPM);
  var tagOf = V.tagOf, dayPanel = V.dayPanel, real = V.real, wdCls = V.wdCls, monthDays = V.monthDays, weekDays = V.weekDays, navHtml = V.navHtml, away = V.away, desk = V.desk, HOME = V.home, LO = V.LO, gridHtml = V.gridHtml, longHtml = V.longHtml, carHtml = V.carHtml, itemHtml = V.itemHtml, innerW = V.innerW, pointTo = S.pointTo;
  /* 個人の予定：全拠点から集めて1日分にまとめる
     ・「愛知」とだけ書かれた行は、愛知側に本人の予定があればそちらを使う
     ・両方の拠点に同じ内容（同じ号車）があれば1つにまとめる */
  function mineOn(iso) {
    var raw = [], known = false, out = [];
    S.ORDER.forEach(function (b) {
      var B = D.bases[b]; if (!B) return; var row = B.days[iso] || {};
      B.members.forEach(function (m) {
        if (real(m.name) !== st.name) return;
        if ((!m.until || iso <= m.until) && (!m.since || iso >= m.since) && Object.keys(row).some(function (k) { return row[k]; })) known = true;
        var v = row[m.id]; if (v === undefined || v === '') return;
        raw.push({ b: b, m: m, v: S.bare(v), sh: S.shiftOf(b, m, v), car: S.carOf(b, m, v, iso), kind: S.kind(v), pt: pointTo(v), off: S.isOff(v) });
      });
    });
    raw.forEach(function (x) {
      /* 1月からは、行き先の拠点に号車の割り当てがなければ休み */
      if (x.pt && x.pt !== x.b && iso >= '2027-01-01' && !raw.some(function (y) { return !y.pt && y.b === x.pt; })) return;
      if (x.pt) { if (raw.some(function (y) { return y !== x && !y.pt && y.b === x.pt; })) return; x.b = x.pt; }
      var same = out.filter(function (y) { return y.sh === x.sh && (x.car ? y.car === x.car : (!y.car && y.v === x.v)); })[0];
      if (same) { if (same.bs.indexOf(x.b) < 0) same.bs.push(x.b); if (x.v.length > same.v.length) same.v = x.v; return; }
      x.bs = [x.b]; out.push(x);
    });
    /* 両方の拠点に同じ内容がある日は、その日いる拠点だけにする。移動日は「愛知→東京」と出す */
    var hm = HOME(st.name, iso);
    /* 拠点によって AM／PM がちがう人の「移動」など：同じ内容なら、その日いる拠点（移動日は出発の拠点）の1件にまとめる */
    if (hm) out = out.filter(function (x) { var hb = hm.from || hm.b; if (x.car || x.b === hb) return true; var y = out.filter(function (z) { return z !== x && !z.car && z.v === x.v && z.b === hb; })[0]; if (!y) return true; if (y.bs.indexOf(x.b) < 0) y.bs.push(x.b); return false; });
    out.forEach(function (x) { if (x.bs.length < 2 || !hm) return; if (hm.from) { if (x.bs.indexOf(hm.from) >= 0 && x.bs.indexOf(hm.to) >= 0) { x.bs = [hm.from, hm.to]; x.b = hm.from; x.mv = 1; } } else if (x.bs.indexOf(hm.b) >= 0) { x.bs = [hm.b]; x.b = hm.b; } });
    /* 移動日以外は、その日いる拠点の予定だけを出す */
    if (hm && hm.b && out.some(function (x) { return x.b === hm.b && !x.off; })) out = out.filter(function (x) { return x.b === hm.b; });
    var work = out.filter(function (x) { return !x.off; });
    if (work.length) out = work;
    out.sort(function (a, b) { return a.sh < b.sh ? -1 : a.sh > b.sh ? 1 : 0; });
    return { list: out, known: known };
  }
  function mineItem(x, iso) {
    var ap = desk(x.v) ? '' : S.SH(x.sh), rest = x.v.replace(/\n/g, ' ');
    if (x.off) return '<div class="me1"><span class="cr1 k-' + esc(x.kind) + '">' + esc(x.kind) + '</span></div>';
    var main = x.car ? x.car + '号車' : x.pt ? '号車未記入' : S.label(x.b, x.m, x.v, iso).replace(/\n/g, ' ');
    if (x.car) rest = rest.replace(/^(朝|夜)\s*/, '').replace(new RegExp('^' + x.car + '(号車)?\\s*'), '').replace(new RegExp('\\s' + x.car + '$'), '').replace(/^(朝|夜)\s*/, '').trim(); else rest = '';
    if (x.pt) rest = x.v !== x.pt ? x.v : '';
    /* 机上の日と、号車の指定がない移動・健康診断の日は点呼なし */
    var t = desk(x.v) || (!x.car && /移動|→|健康診断/.test(x.v)) ? null : S.tenko(D, x.b, iso)[x.sh];
    return '<div class="me1"><span class="ap1' + (ap === 'PM' ? ' pm' : ap === 'AM' ? '' : ' no') + '">' + esc(ap) + '</span><span class="bs">' + esc(x.bs.join(x.mv ? '→' : '・')) + '</span><span class="cr1 k-' + esc(x.kind) + '">' + esc(main) + '</span>' +
      (rest ? '<span class="dt1">' + esc(rest) + '</span>' : '') + (t && (t.start || t.mid) ? '<span class="tk1">点呼　始業 ' + esc(t.start || '―') + '／中間 ' + esc(t.mid || '―') + '</span>' : '') + '</div>';
  }
  function endedMe(iso) { return S.ORDER.some(function (b) { return D.bases[b].members.some(function (m) { return real(m.name) === st.name && S.ended(m, iso); }); }); }
  function mineBody(iso) { var r = mineOn(iso); if (!r.list.length && endedMe(iso)) return '―'; if (S.longOff(iso) && !r.list.some(function (x) { return !x.off; })) return LO; return r.list.length ? r.list.map(function (x) { return mineItem(x, iso); }).join('') : r.known ? '休み' : '<span class="none">予定未登録</span>'; }
  function mineHtml() {
    var wk = st.range === 'week', ds = wk ? weekDays() : monthDays();
    return '<section class="card"><h2>' + esc(st.name) + ' さんの予定' + myUpd(ds) + '</h2><div class="now1"><span class="l">本日 ' + S.md(TODAY) + '</span><div class="mb">' + mineBody(TODAY) + '</div></div>' +
      '<div class="seg"><button class="chip' + (wk ? '' : ' on') + '" data-r="month">月</button><button class="chip' + (wk ? ' on' : '') + '" data-r="week">週</button></div>' + navHtml(wk) + (S.closed(ds[0]) ? '<p class="meta" style="font-size:14px">この期間の予定は、まだ公開していません。</p>' : '') +
      ds.map(function (iso) {
        var r = mineOn(iso), d = S.parse(iso);
        return '<div class="mr' + wdCls(iso) + (iso === TODAY ? ' now' : '') + (r.list.some(function (x) { return !x.off; }) ? '' : ' off') + '"><div class="md">' + (wk ? (d.getMonth() + 1) + '/' : '') + d.getDate() + '<small>' + S.WD[d.getDay()] + '</small></div><div class="mb">' + mineBody(iso) + '</div>' + myUpd([iso], 1) + '</div>';
      }).join('') + '</section>';
  }
  /* 自分の予定が更新された日（全拠点のうち、いちばん新しいもの） */
  /* 自分の予定のうち、更新のある日すべて（月に関係なく、いちばん新しい更新日を名前の横に出す） */
  function updAll() { var r = []; S.ORDER.forEach(function (b) { r = r.concat(Object.keys(V.updDays(b, st.name))); }); return r; }
  function myUpd(ds, one) { var u = ''; S.ORDER.forEach(function (b) { var x = V.updOf(b, st.name, ds); if (x > u) u = x; }); if (!u || (one && !V.fresh(u))) return ''; var d = S.parse(u); return ' <span class="up1' + (V.fresh(u) ? '' : ' old') + '">' + (d.getMonth() + 1) + '/' + d.getDate() + '更新</span>'; }
  function popup(title, body) {
    var w = document.createElement('div'); w.className = 'popbg';
    w.innerHTML = '<div class="pop"><div class="poph"><b>' + esc(title) + '</b><button class="px" aria-label="閉じる">×</button></div>' + body + '</div>';
    document.body.appendChild(w);
    w.onclick = function (e) { if (e.target === w) w.remove(); };
    w.querySelector('.px').onclick = function () { w.remove(); };
    return w;
  }
  function cellPop(key) {
    var a = key.split('|'), m = D.bases[st.base].members[+a[1]], v = D.bases[st.base].days[a[0]][m.id], ap = desk(v) ? '' : S.SH(S.shiftOf(st.base, m, v)), aw = away(m, a[0]);
    popup(m.name, '<p class="meta" style="font-size:14px">' + S.md(a[0]) + '　' + esc(st.base) + (ap === 'AM' || ap === 'PM' ? '　' + ap : '') + '</p><div class="dtl">' + esc(S.label(st.base, m, v, a[0])) + '</div>' + (aw ? '<p class="meta" style="font-size:14px">この日は<b>' + esc(aw) + '拠点</b>の勤務です。</p>' : ''));
  }
  function namePop() {
    var order = S.ORDER.slice(); if (st.base) order.sort(function (a, b) { return (b === st.base) - (a === st.base); });
    var w = popup('自分の名前を選ぶ', '<input type="text" class="nsr" placeholder="名前で探す（例：佐々木）"><div class="nl"></div>');
    var inp = w.querySelector('input'), box = w.querySelector('.nl');
    function list() {
      var q = inp.value.replace(/\s/g, '');
      box.innerHTML = order.map(function (b) {
        var ns = S.people(D, b).filter(function (n) { return !S.gone(n); }).map(real).filter(function (n, i, a) { return a.indexOf(n) === i && n.indexOf(q) >= 0; });
        return ns.length ? '<h4>' + b + '</h4><div class="chips">' + ns.map(function (n) { return '<button class="chip' + (n === st.name ? ' on' : '') + '" data-n="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>' : '';
      }).join('') || '<p class="none">見つかりません。</p>';
      box.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { setName(b.dataset.n); st.tab = 'me'; goDuty(); w.remove(); draw(); }; });
    }
    inp.oninput = list; list();
  }
  /* 各拠点の最終更新日（管理者が反映したとき、その拠点に変更があれば更新）。1週間以内は赤で強調 */
  var UPD = S.baseUpd(D);
  /* 選んだ拠点の最終更新。押すと更新内容をポップアップで表示 */
  function updHtml() {
    var b = st.base, r = S.isRecent(UPD[b]);
    return '<button class="updbtn' + (r ? ' new' : '') + '" id="updb"><span class="l">' + esc(b) + 'の最終更新</span><b>' + S.updLabel(UPD[b]) + '</b>' + (r ? '<span class="newtag">更新あり</span>' : '') + '<span class="go">更新内容を見る ›</span></button>';
  }
  function updPop() {
    var b = st.base, log = ((D.changeLog || {})[b] || []), h = '';
    log.forEach(function (e) {
      var items = e.items.filter(function (x) { return !x.hid; }); if (!items.length) return;
      items.sort(function (a, c) { return (a.d || '') < (c.d || '') ? -1 : (a.d || '') > (c.d || '') ? 1 : 0; });
      h += '<div class="lg' + (S.isRecent(e.at) ? ' new' : '') + '"><h4>' + S.updLabel(e.at) + ' の更新<span>' + items.length + '件</span></h4><ul>' + items.map(itemHtml).join('') + '</ul>' + (e.more ? '<p class="meta">ほか ' + e.more + '件</p>' : '') + '</div>';
    });
    h += '<p class="meta" style="font-size:14px;white-space:pre-line">' + esc((window.SCHED_SEED || {}).changeLogDefault || 'まだ更新はありません。') + '</p>';
    var w = document.createElement('div'); w.className = 'popbg'; w.id = 'updpop';
    w.innerHTML = '<div class="pop"><div class="poph"><b>' + esc(b) + 'の更新内容</b><button class="px" id="updx">×</button></div><p class="meta" style="margin:0 0 8px">管理者がスケジュール・点呼を更新した内容です（最近30日分、新しい順）。</p>' + h + '</div>';
    document.body.appendChild(w);
    function close() { w.remove(); }
    w.onclick = function (e) { if (e.target === w) close(); };
    document.getElementById('updx').onclick = close;
  }
  /* 名前を選んだ人の勤務拠点：今日が勤務ならその拠点、休みなら次の勤務の拠点。先の予定がなければ最後の勤務の拠点
     「移動 愛知→福岡」の日は行き先。行き先の書いていない「移動」や、2拠点に同じ内容がある日は、次にはっきりする日で決める */
  function baseOn(iso) {
    var l = mineOn(iso).list.filter(function (x) { return !x.off; }); if (!l.length) return null;
    var x = l[l.length - 1], to = x.v.match(/→\s*([^\s→]+)\s*$/), t = to && S.ORDER.indexOf(to[1]) >= 0 && D.bases[to[1]].members.some(function (m) { return real(m.name) === st.name; }) ? to[1] : '';
    if (t && (x.kind === '移動' || x.bs.indexOf(t) >= 0)) return { base: t, d: iso, sure: true };
    return { base: x.bs[0], d: iso, sure: x.kind !== '移動' && x.bs.length === 1 };
  }
  function dutyOf() {
    if (st.duty && st.duty.n === st.name) return st.duty.r;
    var i, r, first = null, out = null;
    for (i = 0; i <= 45 && !out; i++) { r = baseOn(S.add(TODAY, i)); if (r) { if (!first) first = r; if (r.sure) out = { base: r.base, d: first.d }; } }
    out = out || first;
    for (i = 1; i <= 90 && !out; i++) out = baseOn(S.add(TODAY, -i));
    st.duty = { n: st.name, r: out }; return out;
  }
  function goDuty() { var r = dutyOf(); if (r) st.base = r.base; }
  function allNames() { var o = {}; S.ORDER.forEach(function (b) { S.people(D, b).forEach(function (n) { if (!S.gone(n)) o[real(n)] = 1; }); }); return o; }
  function draw() {
    if (st.name && !allNames()[st.name]) st.name = '';
    var linked = st.name && st.name === st.pvt;
    if (!st.tab) st.tab = st.name ? 'me' : 'base';
    var pinned = st.base && st.pin === st.base, duty = st.name ? dutyOf() : null;
    var h = '<section class="card"><p class="fl">拠点</p><div class="chips">' + S.ORDER.map(function (b) { return '<button class="chip' + (b === st.base ? ' on' : '') + (duty ? (b === duty.base ? ' duty' : '') : b === st.pin ? ' pin' : '') + '" data-b="' + b + '">' + b + '</button>'; }).join('') + '</div>' +
      (duty ? '<p class="meta">' + (duty.d === TODAY ? '今日' : duty.d > TODAY ? '次の勤務 ' + S.md(duty.d) : '最後の勤務 ' + S.md(duty.d)) + 'の拠点（' + esc(duty.base) + '）が最初に開きます。ほかの拠点もボタンで見られます。</p>' : st.base ? '<div class="pinrow"><button class="btn sub small" id="pin">' + (pinned ? '固定を解除する' : esc(st.base) + 'を固定する') + '</button><span class="meta">固定した拠点は、次に開いたときに最初から表示されます。</span></div>' : '') +
      '<div class="namebox"><span class="fl" style="margin:0">自分の名前</span>' + (st.name ? '<b>' + esc(st.name) + '</b>' + myUpd(updAll()) + '<button class="btn sub small" id="nb">変更</button>' + (linked ? '' : '<button class="btn sub small" id="nx">解除</button>') + (st.pvt && !linked ? '<button class="btn sub small" id="np">' + esc(st.pvt) + ' さんに戻す</button>' : '') + (linked ? '<span class="meta">体温・PVT結果報告で固定した名前です。</span>' : '') : '<button class="btn small" id="nb">名前を選ぶ</button><span class="meta">選ぶと、どの拠点の勤務でも自分の予定をまとめて見られます。</span>' + (st.pvt ? '<button class="btn sub small" id="np">' + esc(st.pvt) + ' さんに戻す</button>' : '') + (st.pvtNg ? '<span class="meta">体温・PVT結果報告で固定した「' + esc(st.pvtNg) + '」さんは、走行スケジュールに見つかりませんでした。</span>' : '')) + '</div></section>' +
      '<div class="tabs"><button data-t="me" class="' + (st.tab === 'me' ? 'on' : '') + '">自分の予定</button><button data-t="base" class="' + (st.tab === 'base' ? 'on' : '') + '">拠点の予定</button></div>';
    if (st.tab === 'me') h += st.name ? mineHtml() : '<section class="card"><p>「名前を選ぶ」から自分の名前を選んでください。</p></section>';
    else if (!st.base) h += '<section class="card"><p>上のボタンから拠点を選んでください。</p></section>';
    else h += '<section class="card" style="padding-top:4px">' + updHtml() + '</section><section class="card today">' + dayPanel(TODAY, '本日 ' + S.md(TODAY) + ' の勤務') + '</section>' +
      '<section class="card"><h2>' + esc(st.base) + '拠点のスケジュール</h2><div class="seg">' + [['month', '月の一覧'], ['long', '1日ずつ'], ['car', '号車ごと']].map(function (v) { return '<button class="chip' + (st.view === v[0] ? ' on' : '') + '" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '</div>' +
      (st.view === 'long' ? longHtml() : st.view === 'car' ? carHtml() : gridHtml(st.view === 'week')) + '</section>';
    app.innerHTML = h;
    var $ = function (id) { return document.getElementById(id); };
    var on = function (id, f) { if ($(id)) $(id).onclick = f; };
    var each = function (a, f) { app.querySelectorAll('[data-' + a + ']').forEach(function (b) { b.onclick = function () { f(b.dataset[a]); }; }); };
    each('b', function (b) { st.base = b; st.tab = 'base'; st.car = ''; draw(); });
    on('pin', function () { st.pin = pinned ? '' : st.base; LS('base', st.pin || null); draw(); });
    on('nb', namePop); on('np', function () { setName(st.pvt); st.tab = 'me'; goDuty(); draw(); });
    on('nx', function () { setName(''); if (st.pin) st.base = st.pin; draw(); });
    each('t', function (t) { st.tab = t; draw(); });
    each('r', function (r) { st.range = r; draw(); });
    each('sh', function (s) { st.sh = s; draw(); });
    each('c', cellPop);
    each('car', function (c) { st.car = c; draw(); });
    each('v', function (v) { st.view = v; draw(); if (v === 'long') { var t = $('ld-' + TODAY); if (t) t.scrollIntoView({ block: 'center' }); } });
    on('updb', updPop);
    var mv = function (k) { var p = st.ym.split('-').map(Number); st.ym = S.iso(new Date(p[0], p[1] - 1 + k, 1)).slice(0, 7); draw(); };
    on('pm', function () { mv(-1); }); on('nm', function () { mv(1); });
    on('pw', function () { st.sel = S.add(st.sel, -7); draw(); }); on('nw', function () { st.sel = S.add(st.sel, 7); draw(); });
  }
  /* 名前：体温・PVT結果報告で固定した名前（pvt_fixed_name）を引き継ぐ。この画面で変更・解除しても、PVT側の固定は変えない。
     PVT側の固定が別の名前に変わったら、そちらに合わせる */
  function pvtName() { try { return (localStorage.getItem('pvt_fixed_name') || '').trim(); } catch (e) { return ''; } }
  function findName(n) { var k = S.nameKey(S.fullName(n)), a = Object.keys(allNames()); return n ? a.filter(function (x) { return S.nameKey(x) === k; })[0] || '' : ''; }
  function initName() {
    var raw = pvtName(), own = LS('name'); st.pvt = findName(raw); st.pvtNg = raw && !st.pvt ? raw : '';
    if (raw && LS('from') !== raw) { LS('name', null); LS('from', null); own = ''; }
    st.name = own === '-' ? '' : own ? findName(own) : st.pvt;
  }
  /* この画面だけの名前。PVTと同じ名前を選んだときは、引き継ぎに戻す */
  function setName(n) { var raw = pvtName(); if (n && n === st.pvt) { LS('name', null); LS('from', null); } else { LS('name', n || (raw ? '-' : null)); LS('from', raw || null); } st.name = n; }
  initName();
  if (st.name) goDuty();
  S.syncRoster(function () { location.reload(); });
  /* 管理者が反映した最新の内容を受け取る。変わっていたら開き直す（詳しい内容を見ている間は、閉じるまで待つ） */
  function fresh() { if (document.querySelector('.popbg')) { setTimeout(fresh, 1500); return; } if (S.stored()) { location.reload(); return; } if (!window.SCHED_AGAIN) { window.SCHED_AGAIN = 1; var j = document.createElement('script'); j.src = 'driver.js?v=2&m=1'; document.body.appendChild(j); } }
  if (!window.SCHED_AGAIN) S.syncDoc().then(function (n) { if (n) fresh(); }).catch(function () {});
  var lastW = innerW(); window.addEventListener('resize', function () { var w = innerW(); if (Math.abs(w - lastW) < 8 || document.querySelector('.popbg')) return; lastW = w; draw(); });
  draw();
})();
