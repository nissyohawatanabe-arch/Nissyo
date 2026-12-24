/* 12/16 追加：管理者サイト「車両整備記録」タブ
   日報管理表「各号車情報」シートの内容を、号車ごとの記録と整備履歴の一覧で表示する（読むだけ。編集はシートで行う） */
window.carMaint = function (D, root) {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var busyEl = document.getElementById('adbusy');
  /* 12/24：ナンバー（全車 富士山303 は ＋ 見出しの番号） */
  function plateTxt(p) { p = String(p || '').trim(); return /^\d{2}-\d{2}$/.test(p) ? '富士山303 は ' + p : p; }
  var S = { view: 'car', car: '', fCar: '', fBase: '', fText: '', cBase: '', cSort: 'no', fPlace: '', fMonth: '', fKind: '', sort: 'date', dir: -1 };
  try { var sv = JSON.parse(sessionStorage.getItem('cmState') || 'null'); if (sv) Object.keys(S).forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function keep() { try { sessionStorage.setItem('cmState', JSON.stringify(S)); } catch (e) {} }
  var DATA = null;

  function run(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (busyEl) busyEl.hidden = false;
    return window.__api({ api: fn, args: [D.token].concat(args) }).then(function (r) {
      if (busyEl) busyEl.hidden = true;
      if (r && r.ok) return r.result; throw new Error(r && r.error || '通信に失敗しました');
    }, function () { if (busyEl) busyEl.hidden = true; throw new Error('通信に失敗しました。もう一度押してください。'); });
  }

  /* ---- シートの読み取り ---- */
  // 日付「4月23日」「11/12」「11/30 14:35」→ 並べ替え用の数値と月。4月より前の月は翌年（2027年）とみなす
  function pdate(s) {
    s = String(s || '');
    var m = s.match(/(\d{1,2})月(\d{1,2})日/) || s.match(/(\d{1,2})\/(\d{1,2})/);
    if (!m) return null;
    var mo = +m[1], d = +m[2]; if (mo < 1 || mo > 12) return null;
    var y = mo < 4 ? 2027 : 2026;
    return { key: y * 10000 + mo * 100 + d, ym: y + '-' + ('0' + mo).slice(-2), label: mo + '/' + d };
  }
  // セルの色が凡例の色に近いか（シートの色は少しずつ違うことがあるので、近ければ同じとみなす）
  function hex(c) { var m = String(c || '').match(/^#([0-9a-f]{6})$/i); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function near(a, b) { a = hex(a); b = hex(b); if (!a || !b) return false; return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 24; }
  function parse(rows, bg) {
    bg = bg || [];
    var head = rows[0] || [], cars = [], recs = [];
    // 凡例（A列）：「フィルター交換」の色＝緑。見つからなければ #e2efd9
    var FILTER = '#e2efd9';
    rows.forEach(function (r, i) { if (String((r || [])[0] || '').trim() === 'フィルター交換' && bg[i] && bg[i][0]) FILTER = bg[i][0]; });
    var sec = function (a) { a = String(a || '').trim(); if (a === 'オイル交換') return 'オイル交換'; if (a === 'その他') return 'その他'; if (a === 'タイヤ交換') return 'タイヤ交換'; if (a.indexOf('リペア') === 0) return 'リペア'; return ''; };
    // 号車の列（見出しが「707　(47-13)」の列。3列で1台）
    for (var j = 1; j < head.length; j++) {
      var mm = String(head[j] || '').match(/^\s*(\d{3})\s*(?:[（(]\s*([^)）]+)[)）])?/);
      if (!mm) continue;
      var c = { no: mm[1], plate: mm[2] || '', col: j, odo: (rows[1] || [])[j] || '', base: (rows[2] || [])[j] || '', rec: (rows[3] || [])[j] || '', oil: (rows[4] || [])[j] || '', sec: {} };
      cars.push(c);
    }
    var cur = '';
    for (var i = 5; i < rows.length; i++) {
      var r = rows[i] || [], a = String(r[0] || '').trim(), s = sec(a);
      if (s) cur = s;
      if (!cur) continue;
      if (a === '回数') continue;
      cars.forEach(function (c) {
        var v = [r[c.col], r[c.col + 1], r[c.col + 2]].map(function (x) { return String(x || '').trim(); });
        if (!v[0] && !v[1] && !v[2]) return;
        // 対応場所の欄に走行距離（例：80,000km）が入っている行は、内容の前に回す
        if (cur !== 'オイル交換' && /^\d[\d,]*\s*km$/i.test(v[1])) { v[2] = v[1] + (v[2] ? '　' + v[2] : ''); v[1] = ''; }
        var rec = { car: c.no, kind: cur, label: cur === 'オイル交換' ? a : '', date: v[0], place: v[1], info: v[2] };
        // オイル交換で緑の色が付いている行＝オイルフィルター交換も実施
        if (cur === 'オイル交換') { var b = bg[i] || []; rec.filter = [b[c.col], b[c.col + 1], b[c.col + 2]].some(function (x) { return near(x, FILTER); }); }
        var p = pdate(v[0]); rec.key = p ? p.key : 0; rec.ym = p ? p.ym : ''; rec.d = p ? p.label : v[0];
        (c.sec[cur] = c.sec[cur] || []).push(rec);
        recs.push(rec);
      });
    }
    return { cars: cars, recs: recs };
  }

  /* ---- 見た目 ---- */
  var CSS = '<style>' +
    '#cmApp .cm-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}#cmApp h2{margin:0}' +
    '#cmApp .seg{display:flex;gap:6px;margin:10px 0}#cmApp .seg button{font:inherit;font-weight:900;font-size:14px;border:2px solid #002c83;background:#fff;color:#002c83;border-radius:99px;padding:6px 16px;cursor:pointer}#cmApp .seg button.on{background:#002c83;color:#fff}' +
    '#cmApp .meta2{font-size:12px;color:#5f6878}#cmApp .ab{font:inherit;font-weight:900;border-radius:10px;padding:6px 12px;cursor:pointer;border:2px solid #002c83;background:#fff;color:#002c83;font-size:13px}' +
    '#cmApp .bset{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#cmApp .bset button{font:inherit;min-height:40px;padding:0 14px;border-radius:10px;border:2px solid #d0d7e2;background:#fff;font-weight:900;font-size:15px;color:#002c83;cursor:pointer}#cmApp .bset button.on{background:#002c83;color:#fff;border-color:#002c83}#cmApp .bset button small{font-size:11px;font-weight:700;margin-left:4px;opacity:.8}' +
    '#cmApp .cars{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;margin:8px 0 12px}' +
    '#cmApp .cb{font:inherit;border:2px solid #d0d7e2;background:#fff;border-radius:12px;padding:8px 4px;cursor:pointer;text-align:center;line-height:1.25}#cmApp .cb b{display:block;font-size:18px;color:#002c83}#cmApp .cb small{display:block;font-size:11px;color:#5f6878}' +
    '#cmApp .cb.on{border-color:#002c83;background:#e8eef9;box-shadow:0 0 0 2px #002c83 inset}#cmApp .cb.ftt{background:#dde1e8;border-color:#b8bfcb}' +
    '#cmApp .det{border:2px solid #002c83;border-radius:14px;padding:12px 14px;background:#fff}' +
    '#cmApp .kv{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin:8px 0}#cmApp .kv div{background:#f4f7fc;border-radius:10px;padding:8px 10px}#cmApp .kv span{display:block;font-size:11px;color:#5f6878}#cmApp .kv b{font-size:17px}' +
    '#cmApp h3{font-size:15px;margin:14px 0 4px;color:#002c83;border-left:4px solid #b48044;padding-left:8px}' +
    '#cmApp table{border-collapse:collapse;width:100%;font-size:14px}#cmApp th,#cmApp td{border-bottom:1px solid #e6eaf1;padding:7px 6px;text-align:left;vertical-align:top}#cmApp td{white-space:pre-line}' +
    '#cmApp th{background:#e8eef9;color:#002c83;font-size:13px;white-space:nowrap}#cmApp th.s{cursor:pointer}#cmApp th.s:hover{text-decoration:underline}' +
    '#cmApp .flt{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:end;background:#f7f9fc;border:1px solid #e1e7f0;border-radius:10px;padding:8px 12px;margin:8px 0}#cmApp .flt label{display:block;font-size:12px;color:#5f6878;font-weight:700}#cmApp .flt select{font:inherit;padding:6px 8px;border:1px solid #d0d7e2;border-radius:8px;min-width:110px}' +
    '#cmApp .tag{font-size:11px;font-weight:900;border-radius:99px;padding:1px 8px;white-space:nowrap}#cmApp .k-オイル交換{background:#e3f3e8;color:#1e7b3c}#cmApp .k-タイヤ交換{background:#e8eef9;color:#002c83}#cmApp .k-その他{background:#fff4e0;color:#9a5a00}#cmApp .k-リペア{background:#fde8eb;color:#c8102e}' +
    '#cmApp .cb .oil{display:block;margin-top:4px;padding-top:4px;border-top:1px dashed #d0d7e2;font-size:10px;color:#5f6878}#cmApp .cb .oil b{display:inline;font-size:13px;color:#1e2a44}' +
    '#cmApp .oilY{background:#fff6cc!important;border-color:#e0b400!important}#cmApp .oilY .oil b,#cmApp .kv .oilY b{color:#8a6a00}' +
    '#cmApp .oilR{background:#fde8eb!important;border-color:#e06a7d!important}#cmApp .oilR .oil b,#cmApp .kv .oilR b{color:#c8102e}' +
    '#cmApp .lg{display:flex;flex-wrap:wrap;gap:10px;font-size:12px;color:#5f6878;margin:4px 0}#cmApp .lg i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin-right:4px;border:1px solid #ccc}' +
    '#cmApp .stx{border:1px solid #e1e7f0;border-radius:12px;padding:8px 12px;margin:8px 0 12px;background:#fff}#cmApp .strow{padding:6px 0;border-bottom:1px dashed #e1e7f0}#cmApp .strow:last-of-type{border-bottom:0}' +
    '#cmApp .sth{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}#cmApp .sth b{color:#002c83}#cmApp .stc{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:4px}' +
    '#cmApp .stl{font-size:12px;font-weight:900;border-radius:6px;padding:2px 8px;min-width:6.5em;text-align:center}#cmApp .stl.ok{background:#e3f3ea;color:#1d7a46}#cmApp .stl.ng{background:#fde8eb;color:#c8102e}#cmApp .stl.na{background:#eef1f6;color:#5f6878}' +
    '#cmApp .sc{font:inherit;font-weight:900;font-size:13px;border-radius:8px;padding:2px 9px;cursor:pointer;border:1px solid}#cmApp .sc.ok{background:#e3f3ea;color:#1d7a46;border-color:#9fd3b4}#cmApp .sc.ng{background:#fde8eb;color:#c8102e;border-color:#f0a3b0}#cmApp .sc.na{background:#f4f6fa;color:#8a93a3;border-color:#dde2ea}' +
    '#cmApp .flt-on{background:#e2efd9;color:#2e6b1f;border:1px solid #a9d08e}' +
    '#cmApp .warn{color:#c62828;font-weight:900}#cmApp .tw{overflow-x:auto}' +
    '</style>';
  var KINDS = ['オイル交換', 'タイヤ交換', 'その他', 'リペア'];
  var KLABEL = { 'オイル交換': 'オイル交換', 'タイヤ交換': 'タイヤ交換', 'その他': 'その他（エアーエレメント・ワイパー等）', 'リペア': 'リペア（コンパウンド等）' };
  // オイル交換からの距離：8,000km以上で黄色（そろそろ交換）、10,000km以上で赤（交換時期を超えた）。愛知の車両は5,000kmから黄色
  function yLine(base) { return /愛知/.test(String(base || '')) ? 5000 : 8000; }
  function oilLv(s, base) { var n = km(s); if (n == null || String(s || '').trim() === '') return ''; return n >= 10000 ? 'oilR' : n >= yLine(base) ? 'oilY' : ''; }
  function km(s) { var n = Number(String(s || '').replace(/[^\d.]/g, '')); return isNaN(n) ? null : n; }

  // 実施状況（エアーエレメント・スタッドレス・80,000kmメンテ・ワイパーゴム）
  var CHECKS = [
    { id: 'air', name: 'エアーエレメント交換', test: function (t) { return /エアー\s*エレメント/.test(t); }, line: 40000 }, /* 12/24：40,000km未満の未実施は別枠 */
    { id: 'stud', name: 'スタッドレスタイヤ交換', test: function (t) { return /スタッドレス/.test(t) && !/スタッドレス\s*(タイヤ)?\s*[→⇒]\s*サマー/.test(t); } },
    { id: 'k80', name: '80,000kmメンテ', test: function (t) { return /80[,，]?000\s*km/i.test(t); }, line: 80000 },
    /* 12/21：ワイパーゴム交換。実施した号車は最後に交換した日も出す */
    { id: 'wiper', name: 'ワイパーゴム交換', test: function (t) { return /ワイパー/.test(t); }, date: true }
  ];
  var WIPER = CHECKS[CHECKS.length - 1];
  function wiperTxt(r) { if (!r) return ''; var m = String(r.info || '').match(/[（(]([^）)]+)[）)]/) || String(r.info || '').match(/ワイパーゴム\s*[（(]?([^）)\s交]+)/); return (r.d || r.date || '') + (m ? '（' + m[1].replace(/のみ$/, '') + '）' : ''); }
  function doneOf(chk, carNo) {
    var hit = DATA.recs.filter(function (r) { return r.car === carNo && r.kind !== 'オイル交換' && chk.test([r.place, r.info].join(' ')); });
    hit.sort(function (a, b) { return b.key - a.key; });
    return hit[0] || null;
  }
  function viewStatus(cs) {
    var h = '<div class="stx">';
    CHECKS.forEach(function (chk) {
      var done = [], todo = [], out = [];
      cs.forEach(function (x) {
        var r = doneOf(chk, x.no);
        if (r) done.push([x, r]); else if (chk.line && (km(x.odo) || 0) < chk.line) out.push(x); else todo.push(x);
      });
      var chip = function (x, cls, tip, sub) { return '<button class="sc ' + cls + '" data-car="' + esc(x.no) + '" title="' + esc(tip) + '">' + esc(x.no) + (sub ? '<small style="display:block;font-size:10px;font-weight:700">' + esc(sub) + '</small>' : '') + '</button>'; };
      h += '<div class="strow"><div class="sth"><b>' + esc(chk.name) + '</b><span class="meta2">実施 ' + done.length + '台／' + (chk.line ? '未実施（' + chk.line.toLocaleString() + 'km超え） ' : '未実施 ') + todo.length + '台' + (chk.line ? '／' + chk.line.toLocaleString() + 'km未満 ' + out.length + '台' : '') + '</span></div>' +
        '<div class="stc"><span class="stl ok">実施</span>' + (done.length ? done.map(function (d) { return chip(d[0], 'ok', (d[1].d || '') + ' ' + (d[1].place || '') + ' ' + (d[1].info || ''), chk.date ? (d[1].d || d[1].date || '') : ''); }).join('') : '<span class="meta2">なし</span>') + '</div>' +
        '<div class="stc"><span class="stl ng">未実施</span>' + (todo.length ? todo.map(function (x) { return chip(x, 'ng', (x.base || '') + ' ' + (x.odo || '')); }).join('') : '<span class="meta2">なし</span>') + '</div>' +
        (chk.line && out.length ? '<div class="stc"><span class="stl na">' + chk.line.toLocaleString() + 'km未満</span>' + out.map(function (x) { return chip(x, 'na', (x.base || '') + ' ' + (x.odo || '')); }).join('') + '</div>' : '') + '</div>';
    });
    return h + '<p class="meta2" style="margin:4px 0 0">「その他」「タイヤ交換」欄の記録から判定しています（号車を押すとその号車の記録が開きます）。</p></div>';
  }
  /* 12/24：整備品の在庫（整備品在庫アプリと同じデータ）を号車一覧の下に出す。見るだけ */
  var STOCK = null, STOCK_AT = 0;
  function loadStock() {
    if (STOCK_AT && Date.now() - STOCK_AT < 120000) return;
    STOCK_AT = Date.now();
    fetch('https://script.google.com/macros/s/AKfycbzE9qosfI_6OT6eABD0iLxylt4DtDdi31rPvgLJAOsmIwypcffbBbf6w53fw4ajN7ik/exec', { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: 'seibiGet', args: [] }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (r && r.ok) { STOCK = r.result; if (S.view === 'car' && document.body.contains(root)) draw(); } else STOCK = { err: (r && r.error) || '読み込めませんでした' }; }, function () { STOCK = { err: '通信に失敗しました' }; });
  }
  function stockHtml() {
    loadStock();
    var h = '<div class="sec" style="margin-top:22px"><h3 style="margin:0 0 6px;font-size:17px;color:#002c83">整備品の在庫</h3>';
    if (!STOCK) return h + '<p class="meta2">読み込み中…</p></div>';
    if (STOCK.err) return h + '<p class="warn">' + esc(STOCK.err) + '</p></div>';
    var locs = (STOCK.locs || []).filter(function (l) { return baseIs(l.replace('（保管）', ''), S.cBase); });
    if (!locs.length) return h + '<p class="meta2">この拠点の在庫の記録はありません。</p></div>';
    var get = function (loc, item) { return (STOCK.stock || []).filter(function (s) { return s.loc === loc && s.item === item; })[0]; };
    h += '<p class="meta2">「整備品在庫」アプリの内容です（入庫・出庫・棚卸はそちらで記録します）。<span style="background:#fde2e2;padding:0 6px;border-radius:4px">赤</span>＝発注点以下。</p>' +
      '<div style="overflow-x:auto"><table class="tbl" style="min-width:' + (220 + locs.length * 80) + 'px"><thead><tr><th>品目</th>' + locs.map(function (l) { return '<th style="text-align:center">' + esc(l.replace('（保管）', '')) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (STOCK.items || []).map(function (it) {
        return '<tr><td><b>' + esc(it.name) + '</b>' + (it.pn ? '<span class="meta2" style="display:block;font-size:11px">' + esc(it.pn) + '</span>' : '') + '</td>' + locs.map(function (l) {
          var s = get(l, it.name); if (!s) return '<td style="text-align:center;color:#9aa3b2">―</td>';
          var low = s.min != null && s.qty <= s.min;
          return '<td style="text-align:center;font-weight:900' + (low ? ';background:#fde2e2;color:#c8102e' : '') + '" title="' + esc((s.min != null ? '発注点 ' + s.min + ' ／ ' : '') + '更新 ' + (s.at || '')) + '">' + s.qty + '<small style="font-weight:600;color:#5f6878"> ' + esc(it.unit || '') + '</small></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' + (STOCK.now ? '<p class="meta2" style="margin-top:4px">' + esc(STOCK.now) + ' 時点</p>' : '') + '</div>';
    return h;
  }
  function viewCar() {
    var c = DATA.cars.filter(function (x) { return x.no === S.car; })[0];
    var bn = function (x) { return String(x.base || '').trim(); };
    var bases = sortBases(DATA.cars.map(bn).filter(function (p, i, a) { return p && a.indexOf(p) === i; }));
    var cs = DATA.cars.filter(function (x) { return baseIs(bn(x), S.cBase); });
    var oilN = function (x) { var n = km(x.oil); return String(x.oil || '').trim() === '' || n == null ? -1 : n; };
    var lvN = function (x) { var l = oilLv(x.oil, x.base); return l === 'oilR' ? 2 : l === 'oilY' ? 1 : 0; };
    var SORTS = [['no', '号車順'], ['base', '拠点順'], ['oil', 'オイル交換からの距離が長い順'], ['lv', '交換が近い順（赤→黄）'], ['odo', '走行距離が長い順']];
    var cmpNo = function (a, b) { return a.no < b.no ? -1 : a.no > b.no ? 1 : 0; };
    cs = cs.slice().sort(function (a, b) {
      if (S.cSort === 'base') return (bases.indexOf(bn(a)) - bases.indexOf(bn(b))) || cmpNo(a, b);
      if (S.cSort === 'oil') return (oilN(b) - oilN(a)) || cmpNo(a, b);
      if (S.cSort === 'lv') return (lvN(b) - lvN(a)) || (oilN(b) - oilN(a)) || cmpNo(a, b);
      if (S.cSort === 'odo') return ((km(b.odo) || 0) - (km(a.odo) || 0)) || cmpNo(a, b);
      return cmpNo(a, b);
    });
    var h = '<div class="lg"><span><i style="background:#fff6cc;border-color:#e0b400"></i>オイル交換から8,000km以上（愛知の車両は5,000km以上）＝そろそろ交換</span><span><i style="background:#fde8eb;border-color:#e06a7d"></i>10,000km以上（交換時期を超えた）</span></div>';
    h += baseBtns('cBase', bases, S.cBase, function (b) { return DATA.cars.filter(function (x) { return bn(x) === b; }).length; }, '台');
    h += '<div class="flt">' +
      '<div><label>並び順</label><select id="cm-cSort">' + SORTS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === S.cSort ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="meta2" style="align-self:center">' + cs.length + '台</div></div>';
    h += viewStatus(cs);
    h += '<div class="cars">' + cs.map(function (x) {
      var lv = oilLv(x.oil, x.base);
      return '<button class="cb' + (x.no === S.car ? ' on' : '') + (/FTT/i.test(x.base) ? ' ftt' : '') + (lv ? ' ' + lv : '') + '" data-car="' + esc(x.no) + '"><b>' + esc(x.no) + '</b><small>' + esc(x.base || '―') + '</small><small>' + esc(x.odo) + '</small><span class="oil">オイル交換から<br><b>' + esc(x.oil || '―') + '</b></span><small style="margin-top:2px">ワイパー ' + esc((doneOf(WIPER, x.no) || {}).d || (doneOf(WIPER, x.no) || {}).date || '―') + '</small></button>';
    }).join('') + '</div>';
    if (!c) return h + '<p class="meta2">号車を押すと、その号車の整備記録が出ます。</p>' + stockHtml();
    h += '<div class="det"><div style="font-size:20px;font-weight:900;color:#002c83">' + esc(c.no) + '号車' + (c.plate ? '<span class="meta2" style="font-size:14px;margin-left:8px">（' + esc(plateTxt(c.plate)) + '）</span>' : '') + '</div>' +
      '<div class="kv">' + (c.plate ? '<div><span>ナンバー</span><b>' + esc(plateTxt(c.plate)) + '</b></div>' : '') + '<div><span>拠点</span><b>' + esc(c.base || '―') + '</b></div><div><span>走行距離（ODOメーター）</span><b>' + esc(c.odo || '―') + '</b></div>' +
      '<div><span>ワイパーゴム（最後の交換）</span><b>' + esc(wiperTxt(doneOf(WIPER, c.no)) || '記録なし') + '</b>' + ((doneOf(WIPER, c.no) || {}).place ? '<span class="meta2">' + esc(doneOf(WIPER, c.no).place) + '</span>' : '') + '</div>' +
      '<div><span>録画時間計</span><b>' + esc(c.rec || '―') + '</b></div><div class="' + oilLv(c.oil, c.base) + '"><span>オイル交換からの距離</span><b>' + esc(c.oil || '―') + '</b>' + (oilLv(c.oil, c.base) === 'oilR' ? '<span style="font-weight:900;color:#c8102e">10,000kmを超えています</span>' : oilLv(c.oil, c.base) === 'oilY' ? '<span style="font-weight:900;color:#8a6a00">' + (yLine(c.base) === 5000 ? '5,000kmを超えました（愛知）' : 'まもなく10,000km') + '</span>' : '') + '</div></div>';
    KINDS.forEach(function (k) {
      var L = (c.sec[k] || []);
      h += '<h3>' + esc(KLABEL[k]) + '</h3>';
      if (!L.length) { h += '<p class="meta2">記録はありません</p>'; return; }
      h += '<div class="tw"><table><tr>' + (k === 'オイル交換' ? '<th>回数</th><th>交換日</th><th>対応場所</th><th>走行距離</th><th>作業</th>' : '<th>日付</th><th>対応場所</th><th>内容</th>') + '</tr>' +
        L.map(function (r) { return '<tr>' + (k === 'オイル交換' ? '<td>' + esc(r.label) + '</td>' : '') + '<td>' + esc(r.date) + '</td><td>' + esc(r.place) + '</td><td>' + esc(r.info) + '</td>' + (k === 'オイル交換' ? '<td>' + (r.filter ? '<span class="tag flt-on">オイルフィルター交換</span>' : '<span class="meta2">オイル交換のみ</span>') + '</td>' : '') + '</tr>'; }).join('') + '</table></div>';
    });
    return h + '</div>';
  }

  /* 12/21：拠点は選択式ではなくボタンで選ぶ（タイヤ溝報告と同じ並び・台数つき） */
  var BASE_ORDER = ['愛知', '東京', '神奈川', '静岡', '大阪', '福岡', '北海道', 'FTT'];
  function sortBases(list) { return list.slice().sort(function (a, b) { var x = BASE_ORDER.indexOf(a), y = BASE_ORDER.indexOf(b); x = x < 0 ? 99 : x; y = y < 0 ? 99 : y; return x - y || (a < b ? -1 : a > b ? 1 : 0); }); }
  // 12/24：「FTT以外」ボタン（FTTの車両を除いた全拠点）
  var NOT_FTT = '!FTT';
  function isFtt(b) { return /FTT/i.test(String(b || '')); }
  function baseIs(b, cur) { b = String(b || '').trim(); return !cur || (cur === NOT_FTT ? !isFtt(b) : b === cur); }
  function baseBtns(key, bases, cur, count, unit) {
    var total = 0, nf = 0; bases.forEach(function (b) { var n = count(b); total += n; if (!isFtt(b)) nf += n; });
    return '<div class="bset"><button type="button" data-bset="' + key + '" data-v=""' + (cur ? '' : ' class="on"') + '>すべて<small>' + total + unit + '</small></button>' +
      '<button type="button" data-bset="' + key + '" data-v="' + NOT_FTT + '"' + (cur === NOT_FTT ? ' class="on"' : '') + '>FTT以外<small>' + nf + unit + '</small></button>' + bases.map(function (b) {
      return '<button type="button" data-bset="' + key + '" data-v="' + esc(b) + '"' + (cur === b ? ' class="on"' : '') + '>' + esc(b) + '<small>' + count(b) + unit + '</small></button>';
    }).join('') + '</div>';
  }
  function opts(list, cur, all) { return '<option value="">' + all + '</option>' + list.map(function (v) { return '<option value="' + esc(v[0]) + '"' + (v[0] === cur ? ' selected' : '') + '>' + esc(v[1]) + '</option>'; }).join(''); }
  function viewList() {
    var BASE = {}; DATA.cars.forEach(function (c) { BASE[c.no] = String(c.base || '').trim(); });
    var R = DATA.recs.map(function (r) { r.base = BASE[r.car] || ''; return r; });
    var bases = sortBases(DATA.cars.map(function (c) { return BASE[c.no]; }).filter(function (p, i, a) { return p && a.indexOf(p) === i; }));
    var places = R.map(function (r) { return r.place; }).filter(function (p, i, a) { return p && a.indexOf(p) === i; }).sort();
    var months = R.map(function (r) { return r.ym; }).filter(function (p, i, a) { return p && a.indexOf(p) === i; }).sort().reverse();
    var L = R.filter(function (r) {
      var q = String(S.fText || '').replace(/\s+/g, '').toLowerCase();
      var hay = [r.kind, r.label, r.place, r.info, r.filter ? 'オイルフィルター交換' : ''].join(' ').replace(/\s+/g, '').toLowerCase();
      return (!q || q.split(/[,、，]/).filter(Boolean).every(function (w) { return hay.indexOf(w) >= 0; })) && baseIs(r.base, S.fBase) && (!S.fCar || r.car === S.fCar) && (!S.fPlace || r.place === S.fPlace) && (!S.fMonth || r.ym === S.fMonth) && (!S.fKind || r.kind === S.fKind);
    });
    var key = { date: function (r) { return r.key; }, car: function (r) { return r.car; }, base: function (r) { return (bases.indexOf(r.base) + 1000) + r.car; }, kind: function (r) { return KINDS.indexOf(r.kind); }, place: function (r) { return r.place; }, info: function (r) { return r.info; } }[S.sort] || function (r) { return r.key; };
    L = L.slice().sort(function (a, b) { var x = key(a), y = key(b); if (x < y) return -S.dir; if (x > y) return S.dir; return b.key - a.key || (a.car < b.car ? -1 : 1); });
    var arrow = function (k) { return S.sort === k ? (S.dir > 0 ? ' ▲' : ' ▼') : ''; };
    var hitCars = L.map(function (r) { return r.car; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).sort();
    var h = baseBtns('fBase', bases, S.fBase, function (b) { return R.filter(function (r) { return r.base === b; }).length; }, '件') + '<div class="flt">' +
      '<div style="flex:1 1 260px"><label>内容で検索（例：フロントガラス、エアーエレメント、80,000km）</label><input id="cm-fText" type="search" value="' + esc(S.fText) + '" placeholder="キーワードを入力" style="font:inherit;font-size:15px;width:100%;padding:6px 10px;border:1px solid #d0d7e2;border-radius:8px"></div>' +
      '<div><label>号車</label><select id="cm-fCar">' + opts(DATA.cars.filter(function (c) { return baseIs(BASE[c.no], S.fBase); }).map(function (c) { return [c.no, c.no + '号車']; }), S.fCar, 'すべて') + '</select></div>' +
      '<div><label>整備場所</label><select id="cm-fPlace">' + opts(places.map(function (p) { return [p, p]; }), S.fPlace, 'すべて') + '</select></div>' +
      '<div><label>月</label><select id="cm-fMonth">' + opts(months.map(function (m) { return [m, m.replace(/^(\d{4})-0?(\d+)$/, '$1年$2月')]; }), S.fMonth, 'すべて') + '</select></div>' +
      '<div><label>種類</label><select id="cm-fKind">' + opts(KINDS.map(function (k) { return [k, k]; }), S.fKind, 'すべて') + '</select></div>' +
      '<div><button class="ab" id="cm-clr">条件をクリア</button></div>' +
      '<div class="meta2" style="align-self:center">' + L.length + '件／見出しを押すと並べ替え</div></div>' +
      (S.fText ? '<div class="stc" style="margin:0 0 8px"><span class="stl ok" style="background:#e8ecf5;color:#002c83">該当の号車 ' + hitCars.length + '台</span>' + (hitCars.length ? hitCars.map(function (c) { return '<a href="#" class="sc ok" style="text-decoration:none" data-go="' + esc(c) + '">' + esc(c) + '</a>'; }).join('') : '<span class="meta2">なし</span>') + '</div>' : '');
    h += '<div class="tw"><table><tr><th class="s" data-s="date">日付' + arrow('date') + '</th><th class="s" data-s="car">号車' + arrow('car') + '</th><th class="s" data-s="base">拠点' + arrow('base') + '</th><th class="s" data-s="kind">種類' + arrow('kind') + '</th><th class="s" data-s="place">整備場所' + arrow('place') + '</th><th class="s" data-s="info">内容・走行距離' + arrow('info') + '</th></tr>' +
      (L.length ? L.map(function (r) {
        return '<tr><td>' + esc(r.d) + '</td><td><a href="#" data-go="' + esc(r.car) + '">' + esc(r.car) + '</a></td><td>' + esc(r.base || '―') + '</td><td><span class="tag k-' + esc(r.kind) + '">' + esc(r.kind) + (r.label ? ' ' + esc(r.label) : '') + '</span></td><td>' + esc(r.place || '―') + '</td><td>' + esc(r.info) + (r.filter ? ' <span class="tag flt-on">オイルフィルター交換</span>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="meta2">該当する記録はありません</td></tr>') + '</table></div>';
    h += stockHtml();
    return h;
  }

  /* 12/24：ナンバー一覧（号車・ナンバー・拠点・走行距離。拠点ボタンで絞り込み） */
  function viewPlate() {
    var bn = function (x) { return String(x.base || '').trim(); };
    var bases = sortBases(DATA.cars.map(bn).filter(function (p, i, a) { return p && a.indexOf(p) === i; }));
    var cs = DATA.cars.filter(function (x) { return baseIs(bn(x), S.cBase); });
    var h = baseBtns('cBase', bases, S.cBase, function (b) { return DATA.cars.filter(function (x) { return bn(x) === b; }).length; }, '台');
    h += '<p class="meta2">' + cs.length + '台／号車を押すとその号車の整備記録が開きます</p>';
    h += '<div class="tw"><table><tr><th>号車</th><th>ナンバー</th><th>拠点</th><th>走行距離</th></tr>' + cs.map(function (x) {
      return '<tr><td><a href="#" data-go="' + esc(x.no) + '" style="font-weight:900;font-size:16px">' + esc(x.no) + '</a></td><td style="font-weight:900;font-size:16px;white-space:nowrap">' + esc(plateTxt(x.plate) || '―') + '</td><td>' + esc(x.base || '―') + '</td><td>' + esc(x.odo || '―') + '</td></tr>';
    }).join('') + '</table></div>';
    return h;
  }
  function draw() {
    keep();
    var h = CSS + '<div class="cm-top"><h2>車両情報・車両整備情報</h2><div>' +
      (DATA ? '<span class="meta2" style="margin-right:8px">' + esc(DATA.at) + ' 時点</span>' : '') +
      '<button class="ab" id="cm-reload">最新にする</button> ' + (DATA && DATA.url ? '<a class="ab" style="text-decoration:none;display:inline-block" href="' + esc(DATA.url) + '" target="_blank" rel="noopener">シートを開く ↗</a>' : '') + '</div></div>' +
      '<p class="meta2">日報管理表の「各号車情報」シートの内容です。記録の追加・修正はシートで行ってください。</p>' +
      '<div class="seg"><button data-v="car" class="' + (S.view === 'car' ? 'on' : '') + '">号車ごと</button><button data-v="list" class="' + (S.view === 'list' ? 'on' : '') + '">整備履歴一覧</button><button data-v="plate" class="' + (S.view === 'plate' ? 'on' : '') + '">ナンバー一覧</button></div>';
    if (!DATA) h += '<p class="meta2">読み込み中…</p>';
    else h += S.view === 'list' ? viewList() : S.view === 'plate' ? viewPlate() : viewCar();
    root.innerHTML = h;
    Array.prototype.forEach.call(root.querySelectorAll('[data-bset]'), function (b) { b.onclick = function () { S[b.dataset.bset] = b.dataset.v; if (b.dataset.bset === 'fBase') S.fCar = ''; draw(); }; });
    Array.prototype.forEach.call(root.querySelectorAll('.seg button'), function (b) { b.onclick = function () { S.view = b.dataset.v; draw(); }; });
    Array.prototype.forEach.call(root.querySelectorAll('.cb[data-car],.sc[data-car]'), function (b) { b.onclick = function () { S.car = S.car === b.dataset.car ? '' : b.dataset.car; draw(); }; });
    Array.prototype.forEach.call(root.querySelectorAll('th.s'), function (th) { th.onclick = function () { if (S.sort === th.dataset.s) S.dir = -S.dir; else { S.sort = th.dataset.s; S.dir = th.dataset.s === 'date' ? -1 : 1; } draw(); }; });
    Array.prototype.forEach.call(root.querySelectorAll('a[data-go]'), function (a) { a.onclick = function (e) { e.preventDefault(); S.view = 'car'; S.car = a.dataset.go; draw(); root.scrollIntoView({ behavior: 'smooth' }); }; });
    [['cm-cBase', 'cBase'], ['cm-cSort', 'cSort'], ['cm-fBase', 'fBase'], ['cm-fCar', 'fCar'], ['cm-fPlace', 'fPlace'], ['cm-fMonth', 'fMonth'], ['cm-fKind', 'fKind']].forEach(function (p) { var el = document.getElementById(p[0]); if (el) el.onchange = function () { S[p[1]] = el.value; if (p[1] === 'fBase') S.fCar = ''; draw(); }; });
    var ft = document.getElementById('cm-fText');
    if (ft) {
      var tm = 0;
      ft.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { var pos = ft.selectionStart; S.fText = ft.value; draw(); var n = document.getElementById('cm-fText'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 250); };
    }
    var clr = document.getElementById('cm-clr'); if (clr) clr.onclick = function () { S.fText = ''; S.fBase = S.fCar = S.fPlace = S.fMonth = S.fKind = ''; draw(); };
    var rl = document.getElementById('cm-reload'); if (rl) rl.onclick = function () { STOCK_AT = 0; load(true); };
  }
  function load(fresh) {
    DATA = null; draw();
    run('carMaintApi', !!fresh).then(function (r) { var p = parse(r.rows || [], r.bg || []); DATA = { cars: p.cars, recs: p.recs, at: r.at, url: r.url }; draw(); }, function (e) { root.innerHTML = CSS + '<h2>車両情報・車両整備情報</h2><p class="warn">' + esc(e.message || e) + '</p>'; });
  }
  window.__carMaintParse = parse; // 確認用
  load(false);
  /* 12/21：画面を開いたままでも、5分ごと・画面に戻ってきたときに静かに読み直す（シートが変わっていれば新しい内容になる） */
  function quiet() {
    if (!DATA || !document.body.contains(root) || document.hidden) return;
    var a = document.activeElement; if (a && root.contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
    run('carMaintApi', false).then(function (r) { if (!document.body.contains(root) || r.at === (DATA && DATA.at)) return; var p = parse(r.rows || [], r.bg || []); var y = window.scrollY; DATA = { cars: p.cars, recs: p.recs, at: r.at, url: r.url }; draw(); window.scrollTo(0, y); }, function () {});
  }
  if (!window.__cmQuiet) { window.__cmQuiet = 1; setInterval(function () { if (window.__cmQ) window.__cmQ(); }, 300000); document.addEventListener('visibilitychange', function () { if (!document.hidden && window.__cmQ) window.__cmQ(); }); }
  window.__cmQ = quiet;
};
