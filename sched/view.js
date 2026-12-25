/* 走行スケジュール：表の表示（ドライバー画面・管理者画面で共通）。
   c＝{ st:画面の状態, D:データ, today, edit:管理者の編集モード（空きマスも押せる・全員を出す）, mem:編集モードで出すメンバー, maxW:表の最大幅 } */
SCHED.views = function (c) {
  var S = SCHED, esc = S.esc, st = c.st, TODAY = c.today, D, HOME, CARAT, UPM;
  /* データが変わったときに呼ぶ。carAt・upd は計算済みのものを渡せる */
  function set(d, carAt, upd) { D = d; HOME = S.homes(D); CARAT = carAt || S.carPlaces(D); UPM = upd || S.updMap(D); }
  var LO = '<span class="lo1">長期休暇</span>';
  function tagOf(x) { return '<span class="tag k-' + esc(x.kind) + '">' + esc(x.label) + '</span>'; }
  function tenkoHtml(iso, sh) {
    var t = S.tenko(D, st.base, iso)[sh];
    if (!t || (!t.start && !t.mid)) return '<div class="tk">点呼：未定</div>';
    return '<div class="tk">点呼　<b>始業</b> ' + esc(t.start || '―') + '　<b>中間</b> ' + esc(t.mid || '―') + '</div>';
  }
  function dayPanel(iso, title) {
    var L = dayList(iso), lo = S.longOff(iso);
    if (lo && !L['1直'].length && !L['2直'].length && !L['その他'].length) return '<div class="tday"><b>' + esc(title) + '</b><span class="meta">' + esc(st.base) + '拠点</span></div>' + LO;
    var shifts = [['1直', '朝 5:00〜15:00'], ['2直', '夜 15:00〜25:00']];
    if (L['その他'].length) shifts.push(['その他', '']);
    return '<div class="tday"><b>' + esc(title) + '</b><span class="meta">' + esc(st.base) + '拠点</span>' + (lo ? LO : '') + '</div><div class="shw">' + shifts.map(function (s) {
      var list = L[s[0]];
      return '<div class="sh"><h3>' + S.SH(s[0]) + '<small>' + s[1] + (list.length ? '　' + list.length + '人' : '') + '</small></h3>' + (s[0] === 'その他' ? '' : tenkoHtml(iso, s[0])) +
        (list.length ? '<ul class="pl">' + list.map(function (x) { return '<li class="' + (real(x.m.name) === st.name ? 'me' : '') + '"><span>' + esc(x.m.name) + (S.role(x.m, iso) ? ' <span class="meta">' + esc(S.role(x.m, iso)) + '</span>' : '') + '</span>' + tagOf(x) + '</li>'; }).join('') + '</ul>' : '<p class="none">' + '勤務者なし' + '</p>') + '</div>';
    }).join('') + '</div>';
  }
  /* 「中澤里美（2）」のような2行目の人は同じ人として扱う */
  function real(n) { return String(n || '').replace(/（\d+）$/, ''); }
  function wdCls(iso) { var w = S.parse(iso).getDay(); return w === 0 ? ' sun' : w === 6 ? ' sat' : ''; }
  function monthDays() { var p = st.ym.split('-').map(Number), n = new Date(p[0], p[1], 0).getDate(), a = []; for (var d = 1; d <= n; d++) a.push(S.iso(new Date(p[0], p[1] - 1, d))); return a; }
  function weekDays() { var s = S.add(st.sel, -S.parse(st.sel).getDay()), a = []; for (var i = 0; i < 7; i++) a.push(S.add(s, i)); return a; }
  function navHtml(week) {
    if (week) { var w = weekDays(); return '<div class="mh"><button id="pw" aria-label="前の週">‹</button><b>' + S.md(w[0]) + ' 〜 ' + S.md(w[6]) + '</b><button id="nw" aria-label="次の週">›</button></div>'; }
    var p = st.ym.split('-').map(Number); return '<div class="mh"><button id="pm" aria-label="前の月">‹</button><b>' + p[0] + '年' + p[1] + '月</b><button id="nm" aria-label="次の月">›</button></div>';
  }
  var pointTo = S.pointTo;
  function away(m, iso) { return S.away(HOME, D, st.base, m.name, iso); }
  /* 机上の日は AM／PM の区別をしない */
  function desk(v) { return /机上|自宅待機/.test(v); }
  /* その日の勤務者：ほかの拠点にいる人は入れない。机上は「その他」に入れる */
  function dayList(iso) { var L = S.dayList(D, st.base, iso); Object.keys(L).forEach(function (k) { L[k] = L[k].filter(function (x) { return !away(x.m, iso); }); }); ['1直', '2直'].forEach(function (k) { L['その他'] = L['その他'].concat(L[k].filter(function (x) { return desk(x.v); })); L[k] = L[k].filter(function (x) { return !desk(x.v); }); }); return L; }
  /* 一覧のマスに入れる短い表示。t＝文字、s＝下の小さい文字 */
  function short(m, v) {
    /* その日だけ時間帯がちがうときは、小さく AM／PM を付ける */
    var ap = S.apOf(v); if (ap) { var y = short(m, S.bare(v)); if (ap !== m.shift && st.base !== '北海道') y.s = S.SH(ap) + (y.s && y.s.length < 3 ? y.s : ''); return y; }
    var k = S.kind(v), c = String(v).match(/\d{3}/), pt = pointTo(v);
    if (S.isOff(v)) return { t: k === '休み' ? '－' : k, w: 1 };
    if (pt) return { t: pt.slice(0, 2), w: 1 };
    if (k === '研修等') { var tr = String(v).match(/トレ(?:ーニング)?([①②])?/); return { t: /OJT/.test(v) ? 'OJT' : /健康/.test(v) ? '健診' : tr ? 'トレ' + (tr[1] || '') : /教育/.test(v) ? '教育' : /入社/.test(v) ? '入社' : '研修', s: c ? c[0] : '', w: 1 }; }
    if (c) return { t: c[0], s: k === '同乗' ? '同乗' : k === '移動' || /→|配送|受渡|受け?取|引渡/.test(v) ? '移動' : '' };
    if (v === '〇' || v === '勤務') return { t: '勤務', w: 1 };
    if (/拠点待機/.test(v)) return { t: '待機', w: 1 };
    if (/ルートチェック/.test(v)) return { t: 'ルート', s: '確認', w: 1 };
    if (k === '同乗') return { t: '同乗', w: 1 };
    if (k === '移動') return { t: '移動', w: 1 };
    if (k === '事務') return { t: /机上/.test(v) ? '机上' : '事務', w: 1 };
    return { t: String(v).replace(/\s/g, '').slice(0, 2), w: 1 };
  }
  /* 自分の列・（管理者画面だけ）非表示の人・離籍した人の列の目印 */
  function ext(m) { return (real(m.name) === st.name ? ' me' : '') + (c.edit ? (S.hidden(m, st.ym) ? ' hidm' : '') + (S.gone(m.name) ? ' gn' : '') : ''); }
  /* 編集モード：空いているマス・名前も押せるようにする */
  function ek(iso, m) { return c.edit ? ' data-c="' + iso + '|' + D.bases[st.base].members.indexOf(m) + '"' : ''; }
  function nid(m) { return c.edit ? ' data-nm="' + D.bases[st.base].members.indexOf(m) + '"' : ''; }
  /* 全員が長期休暇の日は1行にまとめる */
  function loRow(iso, n) { var d = S.parse(iso); return '<tr class="' + wdCls(iso) + (iso === TODAY ? ' now' : '') + '"><td class="d">' + d.getDate() + '<small>' + S.WD[d.getDay()] + '</small></td><td class="lo lor" colspan="' + n + '">長期休暇</td></tr>'; }
  /* 異動者（期間中にほかの拠点にいる日がある人）は右に寄せ、最終日を迎える人はさらにその右に置く */
  function moversLast(list, ds) { var a = [], b = [], e = [], g = [], z = ds[ds.length - 1]; list.forEach(function (m) { (c.edit && S.gone(m.name) ? g : m.end && m.end <= z ? e : ds.some(function (d) { return away(m, d); }) ? b : a).push(m); }); return a.concat(b, e, g); }
  /* 北海道：AM／PM が日によって変わるので1つの表にまとめ、マスに AM・PM を出す。号車ごとに見出しの色を分ける */
  function hkHtml(week) {
    var ds = week ? weekDays() : monthDays(), a = ds[0], z = ds[ds.length - 1], B = D.bases[st.base], gs = [], by = {};
    var val = function (iso, m) { return (B.days[iso] || {})[m.id] || ''; };
    S.mlist(D, st.base, ds[0]).forEach(function (m) {
      if (c.edit ? c.mem().indexOf(m) < 0 : !ds.some(function (iso) { return !S.isOff(val(iso, m)) && !away(m, iso); })) return;
      var cs = S.carsIn(m, a, z), k = JSON.stringify(cs); if (!by[k]) { by[k] = { c: cs, list: [] }; gs.push(by[k]); } by[k].list.push(m);
    });
    gs.sort(function (x, y) { return (x.c[0].car || '999').localeCompare(y.c[0].car || '999'); });
    var note = '<p class="meta">AM＝朝 5:00〜15:00、PM＝夜 15:00〜25:00。号車は表の上に出ています（小さい数字がある日は、その号車です）。「管理」は拠点管理の日です。' + (c.edit ? 'マスを押すと変更できます。' : 'マスを押すと詳しい内容が出ます。') + '</p><div class="legend">' + ['AM', 'PM', '事務', '移動', '研修等', '休み'].map(function (k) { return '<span class="k-' + k + '">' + k + '</span>'; }).join('') + '<span class="lol">長期休暇</span><span class="chl">1週間以内に更新</span></div>';
    if (!gs.length) return navHtml(week) + '<p class="none">この期間の予定はまだ登録されていません。</p>';
    var no = function (g) { return S.carNo(B.members, g.c[0].car); };
    gs.forEach(function (g) { g.list = moversLast(g.list, ds); });
    var thin = (innerW() - 38) / gs.reduce(function (a, g) { return a + g.list.length; }, 0) < 30;
    var each = function (f) { return gs.map(function (g) { return g.list.map(function (m, i) { return f(m, (i ? '' : ' fs') + ext(m), no(g), g); }).join(''); }).join(''); };
    return navHtml(week) + '<table class="g hk' + (week ? ' wkv' : '') + '"><colgroup><col class="dc">' + each(function (m, q) { return '<col' + (q.indexOf(' me') >= 0 && thin ? ' class="mec"' : '') + '>'; }) + '</colgroup><thead><tr><th class="dc">号車</th>' + gs.map(function (g) {
      return '<th class="cg fs cg' + no(g) + '" colspan="' + g.list.length + '">' + g.c.map(function (x) { return x.from ? '<small>' + S.parse(x.from).getDate() + '日〜 ' + esc(x.car) + '</small>' : esc(x.car || '管理'); }).join('') + '</th>';
    }).join('') + '</tr><tr><th class="dc"></th>' + each(function (m, q, gi) { return '<th class="vn ct' + gi + q + '"' + nid(m) + '>' + updTag(st.base, m.name, ds) + '<span>' + esc(m.name) + '</span></th>'; }) + '</tr></thead><tbody>' +
      ds.map(function (iso) {
        var d = S.parse(iso);
        var lo = S.longOff(iso) ? ' lo' : '';
        if (lo && !c.edit && !gs.some(function (g) { return g.list.some(function (m) { return val(iso, m); }); })) return loRow(iso, gs.reduce(function (a, g) { return a + g.list.length; }, 0));
        return '<tr class="' + wdCls(iso) + (iso === TODAY ? ' now' : '') + '"><td class="d">' + d.getDate() + '<small>' + S.WD[d.getDay()] + '</small></td>' + each(function (m, q, gi, g) {
          var v = val(iso, m), aw = away(m, iso) ? ' aw' : ''; q += chg(m.name, iso); if (!v) return '<td class="e ct' + gi + q + (lo || aw) + '"' + ek(iso, m) + '></td>';
          var k = S.kind(v), ap = S.apOf(v) || /^(朝|夜)/.test(v) || k === '走行' || k === '同乗' ? S.SH(S.shiftOf(st.base, m, v)).replace('―', '') : '', x, car = S.carOf(st.base, m, v, iso);
          if (ap && (k === '走行' || k === '同乗')) x = { t: ap, s: k === '同乗' ? (/\d{3}/.test(v) && car && car !== g.c[0].car ? car : '') + '同乗' : v === '〇' ? '管理' : car && car !== g.c[0].car ? car : '' };
          else { x = short(m, v); x.w = 1; if (ap) x.s = ap; }
          return '<td class="k-' + esc(ap && (k === '走行' || k === '同乗') ? ap : k) + (x.w ? ' t' : '') + q + aw + '" data-c="' + iso + '|' + B.members.indexOf(m) + '">' + esc(x.t) + (x.s ? '<small class="s">' + esc(x.s) + '</small>' : '') + '</td>';
        }) + '</tr>';
      }).join('') + '</tbody></table>' + note;
  }
  /* 月・週の一覧：縦＝日付、横＝名前。AM と PM は別の表。期間中に予定のない人は列を出さない */
  function gridHtml(week) {
    if (st.base === '北海道') return hkHtml(week);
    var ds = week ? weekDays() : monthDays(), B = D.bases[st.base];
    var val = function (iso, m) { return (B.days[iso] || {})[m.id] || ''; };
    var inT = function (m) { var s = m.shift; return s === '1直' || s === '2直' ? s : 'その他'; };
    var tbl = {};
    ['1直', '2直', 'その他'].forEach(function (k) { tbl[k] = c.edit ? c.mem().filter(function (m) { return inT(m, '') === k; }) : S.mlist(D, st.base, ds[0]).filter(function (m) { return ds.some(function (iso) { var v = val(iso, m); return !S.isOff(v) && inT(m, v) === k && !away(m, iso); }); }); });
    Object.keys(tbl).forEach(function (k) { tbl[k] = moversLast(tbl[k], ds); });
    /* ks の表を1つにまとめて出す（日付の列は1つ、AM・PM は見出しで分ける） */
    var one = function (ks) {
      ks = ks.filter(function (k) { return tbl[k].length; }); if (!ks.length) return '';
      var multi = ks.length > 1, tm = function (k) { return k === '1直' ? '朝 5:00〜15:00' : k === '2直' ? '夜 15:00〜25:00' : ''; };
      /* 自分の列を広げるのは、1列が30pxより細いときだけ */
      var thin = (innerW() - 38) / ks.reduce(function (a, k) { return a + tbl[k].length; }, 0) < 30;
      var me = ext, each = function (f) { return ks.map(function (k) { return tbl[k].map(function (m, i) { return f(m, k, multi && !i ? ' fs' : ''); }).join(''); }).join(''); };
      return '<div class="gt">' + (multi ? '' : '<h3>' + S.SH(ks[0]) + '<small>' + tm(ks[0]) + '</small></h3>') + '<table class="g' + (week ? ' wkv' : '') + '"><colgroup><col class="dc">' + each(function (m) { return '<col' + (me(m).indexOf(' me') >= 0 && thin ? ' class="mec"' : '') + '>'; }) + '</colgroup><thead>' +
        (multi ? '<tr><th class="dc"></th>' + ks.map(function (k) { return '<th class="gp fs gp-' + (S.SH(k) === 'その他' ? 'X' : S.SH(k)) + '" colspan="' + tbl[k].length + '">' + S.SH(k) + '</th>'; }).join('') + '</tr>' : '') +
        '<tr><th class="dc"></th>' + each(function (m, k, q) { return '<th class="vn' + q + me(m) + '"' + nid(m) + '>' + updTag(st.base, m.name, ds) + '<span>' + esc(m.name) + '</span></th>'; }) + '</tr></thead><tbody>' +
        ds.map(function (iso) {
          var d = S.parse(iso);
          var lo = S.longOff(iso) ? ' lo' : '';
          if (lo && !c.edit && !ks.some(function (k) { return tbl[k].some(function (m) { return val(iso, m); }); })) return loRow(iso, ks.reduce(function (a, k) { return a + tbl[k].length; }, 0));
          return '<tr class="' + wdCls(iso) + (iso === TODAY ? ' now' : '') + '"><td class="d">' + d.getDate() + '<small>' + S.WD[d.getDay()] + '</small></td>' + each(function (m, k, q) {
            var v = val(iso, m), s = v && inT(m, v), aw = away(m, iso) ? ' aw' : ''; q += chg(m.name, iso);
            if (!v || s !== k) return '<td class="e' + q + me(m) + (lo || aw) + '"' + ek(iso, m) + '></td>';
            var x = short(m, v);
            return '<td class="k-' + esc(S.kind(v)) + (x.w ? ' t' : '') + (x.t.length > 2 && x.w ? ' t3' : '') + q + me(m) + aw + '" data-c="' + iso + '|' + B.members.indexOf(m) + '">' + esc(x.t) + (x.s ? '<small class="s">' + esc(x.s) + '</small>' : '') + '</td>';
          }) + '</tr>';
        }).join('') + '</tbody></table></div>';
    };
    /* 画面の幅に AM・PM（とその他）が全員分入るなら、横に並べて1段で出す */
    var W = innerW(), n = tbl['1直'].length + tbl['2直'].length + tbl['その他'].length, fit = W >= 38 + n * (week ? 30 : 25) + (st.name ? 12 : 0);
    var sh = st.sh || (fit ? 'both' : shNow()), body, none;
    if (sh === 'both' && fit) { body = one(['1直', '2直', 'その他']); none = !body; }
    else { body = sh === 'both' ? one(['1直']) + one(['2直']) : one([sh]); none = !body; body += one(['その他']); }
    return navHtml(week) + '<div class="seg" style="margin-top:0">' + [['1直', 'AM'], ['2直', 'PM'], ['both', 'AM・PM両方']].map(function (a) { return '<button class="chip' + (sh === a[0] ? ' on' : '') + '" data-sh="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      (none ? '<p class="none">この期間の予定はまだ登録されていません。</p>' : '') + '<div class="gx">' + body + '</div>' +
      '<p class="meta">数字は号車です（「勤務」は号車がまだ決まっていない日）。' + (c.edit ? 'マスを押すと変更できます。' : 'マスを押すと詳しい内容が出ます。期間中に予定のない人は表示していません。') + '</p>' +
      '<div class="legend">' + ['走行', '同乗', '事務', '移動', '研修等', 'その他', '休み'].map(function (k) { return '<span class="k-' + k + '">' + k + '</span>'; }).join('') + '<span class="awl">ほかの拠点の期間</span><span class="lol">長期休暇</span><span class="chl">1週間以内に更新</span></div>';
  }
  /* 1段に入らないとき：自分の直（わからなければ AM）を出す */
  function shNow() {
    var m = st.name && D.bases[st.base].members.filter(function (x) { return real(x.name) === st.name; })[0];
    return m && m.shift === '2直' ? '2直' : '1直';
  }
  /* 表に使える横幅 */
  function innerW() { var w = document.documentElement.clientWidth, sm = w <= 520; return Math.min(w, c.maxW || 1100) - 2 * (sm ? 8 : Math.max(w * .03, 12)) - (sm ? 18 : 30); }
  function longHtml() {
    var p = st.ym.split('-').map(Number), n = new Date(p[0], p[1], 0).getDate(), h = '<div class="mh"><button id="pm">‹</button><b>' + p[0] + '年' + p[1] + '月</b><button id="nm">›</button></div>';
    for (var d = 1; d <= n; d++) {
      var iso = S.iso(new Date(p[0], p[1] - 1, d)), wd = S.parse(iso).getDay(), L = dayList(iso);
      var col = function (k) {
        var list = L[k];
        var t = S.tenko(D, st.base, iso)[k];
        /* 全員表示：号車ごとに1行（運転＋同乗）、号車のない予定（研修・移動など）は下にまとめる */
        var cars = {}, order = [], other = [];
        list.forEach(function (x) {
          if (x.car && (x.kind === '走行' || x.kind === '同乗')) { if (!cars[x.car]) { cars[x.car] = { d: [], r: [] }; order.push(x.car); } (x.kind === '同乗' ? cars[x.car].r : cars[x.car].d).push(x); }
          else other.push(x);
        });
        order.sort();
        var nm = function (x) { return '<span class="' + (real(x.m.name) === st.name ? 'me' : '') + '">' + esc(x.m.name) + '</span>'; };
        var rest = function (x) { var r = x.label.replace(new RegExp('^' + x.car + '(号車)?\\s*'), '').replace(/同乗/, '').trim(); return r ? '<small class="nt">' + esc(r) + '</small>' : ''; };
        return '<div class="lcol"><div class="lh"><b>' + S.SH(k) + '</b>' + (t && (t.start || t.mid) ? '<span class="lt">点呼 始業 ' + esc(t.start || '―') + '／中間 ' + esc(t.mid || '―') + '</span>' : '') + '</div>' +
          (order.length || other.length ? '' : '<div class="none">勤務者なし</div>') +
          order.map(function (c) { var g = cars[c]; return '<div class="cr"><span class="cn">' + c + '</span><span class="cw">' + g.d.map(function (x) { return nm(x) + rest(x); }).join('・') + (g.r.length ? '<span class="rd">同乗 ' + g.r.map(nm).join('・') + '</span>' : '') + '</span></div>'; }).join('') +
          (other.length ? '<div class="ot">' + other.map(function (x) { return '<span class="tag k-' + esc(x.kind) + '">' + esc(x.label) + '</span> ' + nm(x); }).join('<br>') + '</div>' : '') + '</div>';
      };
      var body = col('1直') + col('2直') + (L['その他'].length ? col('その他') : '');
      if (S.longOff(iso)) body = L['1直'].length || L['2直'].length || L['その他'].length ? '<div style="margin-bottom:4px">' + LO + '</div><div class="lgrid">' + body + '</div>' : LO;
      else body = '<div class="lgrid">' + body + '</div>';
      h += '<div class="ld' + (iso === TODAY ? ' tdy' : '') + '" id="ld-' + iso + '"><div class="ldd" style="color:' + (wd === 0 ? 'var(--red)' : wd === 6 ? '#1c5fa8' : 'var(--navy)') + '">' + d + '<small>' + S.WD[wd] + '</small></div><div class="ldb">' + body + '</div></div>';
    }
    return h;
  }
  /* 号車ごと：縦＝日付、横＝号車（AM／PM） */
  function carHtml() {
    var p = st.ym.split('-').map(Number), n = new Date(p[0], p[1], 0).getDate(), ds = [];
    for (var d = 1; d <= n; d++) ds.push(S.iso(new Date(p[0], p[1] - 1, d)));
    var cars = {};
    ds.forEach(function (iso) { var L = dayList(iso); ['1直', '2直'].forEach(function (k) { L[k].forEach(function (x) { if (x.car && (x.kind === '走行' || x.kind === '同乗')) cars[x.car] = 1; }); }); });
    /* 本日その拠点にある号車と、拠点外の号車に分ける */
    var out = {}, all = Object.keys(cars).sort(); all.forEach(function (c) { var o = CARAT(c, st.base, TODAY); if (o) out[c] = o; });
    var inn = all.filter(function (c) { return !out[c]; }), ext = all.filter(function (c) { return out[c]; }); all = inn.concat(ext);
    var show = st.car && cars[st.car] ? [st.car] : all;
    var h = '<div class="mh"><button id="pm">‹</button><b>' + p[0] + '年' + p[1] + '月</b><button id="nm">›</button></div>' +
      '<div class="chips" style="margin-bottom:6px"><button class="chip' + (!st.car ? ' on' : '') + '" data-car="">全号車</button>' + inn.map(function (c) { return '<button class="chip' + (st.car === c ? ' on' : '') + '" data-car="' + c + '">' + c + '</button>'; }).join('') + '</div>' +
      (ext.length ? '<div class="chips extc"><span class="extl">拠点外<small>（本日時点）</small></span>' + ext.map(function (c) { return '<button class="chip out' + (st.car === c ? ' on' : '') + '" data-car="' + c + '">' + c + (out[c] === '―' ? '' : '<small>' + esc(out[c]) + '</small>') + '</button>'; }).join('') + '</div>' : '');
    if (!all.length) return h + '<p class="none">この月の号車の割り当てはありません。</p>';
    h += '<div class="wk cw2"><table><tr><th rowspan="2" class="dc">日付</th>' + show.map(function (c) { return '<th colspan="2"' + (out[c] ? ' class="outh"' : '') + '>' + c + '号車</th>'; }).join('') + '</tr><tr>' + show.map(function () { return '<th class="ap">AM</th><th class="ap">PM</th>'; }).join('') + '</tr>' +
      ds.map(function (iso) {
        var L = dayList(iso), wd = S.parse(iso).getDay();
        var cell = function (c, k) {
          var a = L[k].filter(function (x) { return x.car === c && (x.kind === '走行' || x.kind === '同乗'); });
          var dv = a.filter(function (x) { return x.kind !== '同乗'; }), rd = a.filter(function (x) { return x.kind === '同乗'; });
          var nm = function (x) { return '<span class="' + (real(x.m.name) === st.name ? 'me' : '') + '">' + esc(x.m.name) + '</span>'; };
          return '<td class="cc">' + dv.map(nm).join('<br>') + (rd.length ? '<span class="rd">同乗 ' + rd.map(nm).join('・') + '</span>' : '') + '</td>';
        };
        return '<tr' + (iso === TODAY ? ' class="td"' : '') + '><td class="nm" style="color:' + (wd === 0 ? 'var(--red)' : wd === 6 ? '#1c5fa8' : 'inherit') + '">' + S.md(iso) + '</td>' + (S.longOff(iso) && !['1直', '2直'].some(function (k) { return L[k].some(function (x) { return show.indexOf(x.car) >= 0; }); }) ? '<td class="cc lor" colspan="' + show.length * 2 + '">長期休暇</td>' : show.map(function (c) { var o = CARAT(c, st.base, iso); return o ? '<td class="cc noc" colspan="2">' + (o === '―' ? '' : esc(o)) + '</td>' : cell(c, '1直') + cell(c, '2直'); }).join('')) + '</tr>';
      }).join('') + '</table></div><p class="meta">空欄はその直に割り当てなし（走行しない）です。グレーは車両がこの拠点にない期間で、文字は車両のある場所です。</p>';
    return h;
  }
  function itemHtml(x) {
    function v(t) { return t ? esc(String(t).replace(/\n/g, ' ')) : '<span class="none">なし</span>'; }
    if (x.t === 'note') return '<li>' + esc(x.text) + '</li>';
    if (x.t === 'add') return '<li><span class="tg add">追加</span>' + esc(x.name) + (x.sh ? '（' + esc(x.sh) + '）' : '') + '</li>';
    if (x.t === 'del') return '<li><span class="tg del">削除</span>' + esc(x.name) + (x.sh ? '（' + esc(x.sh) + '）' : '') + '</li>';
    if (x.t === 'car') return '<li><span class="dt">' + S.md(x.d) + '〜</span><span class="tg tk">号車変更</span>' + v(x.from) + ' → <b>' + v(x.to) + '</b><small>（' + esc(x.name || '') + '）</small></li>';
    if (x.t === 'tenko') return '<li><span class="dt">' + S.md(x.d) + '</span><span class="tg tk">点呼</span>' + esc(x.sh) + ' ' + esc(x.f) + '：' + v(x.from) + ' → <b>' + v(x.to) + '</b></li>';
    return '<li><span class="dt">' + S.md(x.d) + '</span>' + esc(x.name) + (x.sh ? '<small>（' + esc(x.sh) + '）</small>' : '') + '：' + v(x.from) + ' → <b>' + v(x.to) + '</b></li>';
  }
  /* 更新のしるし：名前ごとに、期間中のマスが最後に変わった日 */
  function updDays(base, name) { return (UPM[base] || {})[real(name)] || {}; }
  function updOf(base, name, ds) { var u = updDays(base, name), r = ''; ds.forEach(function (d) { if (u[d] && u[d] > r) r = u[d]; }); return r; }
  function updTag(base, name, ds) { var u = updOf(base, name, ds), d; if (!u) return ''; d = S.parse(u); return '<em class="up' + (fresh(u) ? ' new' : '') + '">' + (d.getMonth() + 1) + '/' + d.getDate() + '<br>更新</em>'; }
  function fresh(u) { return u > S.add(TODAY, -7); }
  function chg(name, iso) { var u = updDays(st.base, name)[iso]; return u && fresh(u) ? ' chg' : ''; }
  return { set: set, LO: LO, tagOf: tagOf, dayPanel: dayPanel, real: real, wdCls: wdCls, monthDays: monthDays, weekDays: weekDays, navHtml: navHtml, away: away, desk: desk, home: function (n, d) { return HOME(n, d); }, carAt: function (a, b, d) { return CARAT(a, b, d); },
    gridHtml: gridHtml, longHtml: longHtml, carHtml: carHtml, itemHtml: itemHtml, innerW: innerW, updDays: updDays, updOf: updOf, updTag: updTag, fresh: fresh };
};
