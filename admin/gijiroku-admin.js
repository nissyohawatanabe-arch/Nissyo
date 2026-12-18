/* 12/17 追加：管理者サイト「議事録・TODO」タブ
   データは「議事録・TODO 管理表」スプレッドシート（議事録・会議内容編集／TODO シート）。
   サーバー側（管理者サイトの Apps Script）に gijiApi 関数（議事録.gs）が必要。
   ・会議を選ぶ → 会議の詳細と課題（要確認・終わっていないTODO）を表示
   ・TODO 一覧 → 状況で絞り込み、状況をその場で変更
   ・会議を追加 → ボイスメモ（録音・音声ファイル）か文字起こしから、AIで下書き → 確認して保存 */
window.gijiAdmin = function (D, root) {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var busyEl = document.getElementById('adbusy');
  var S = { view: 'meet', meet: '', type: '', fStat: 'open', fTanto: '', fText: '', q: '' };
  try { var sv = JSON.parse(sessionStorage.getItem('gjState') || 'null'); if (sv) Object.keys(S).forEach(function (k) { if (sv[k] != null) S[k] = sv[k]; }); } catch (e) {}
  function keep() { try { sessionStorage.setItem('gjState', JSON.stringify(S)); } catch (e) {} }
  var DATA = null, DRAFT = null, REC = null, META = null;
  var OPEN = { '未完了': 1, '対応中': 1, '完了かと思われる': 1 };

  function run(action, payload, quiet) {
    if (busyEl && !quiet) busyEl.hidden = false;
    return window.__api({ api: 'gijiApi', args: [D.token, action, JSON.stringify(payload || {})] }).then(function (r) {
      if (busyEl) busyEl.hidden = true;
      if (!(r && r.ok)) throw new Error((r && r.error) || '通信に失敗しました');
      var o = typeof r.result === 'string' ? JSON.parse(r.result) : r.result;
      if (o && o.error) throw new Error(o.error);
      return o;
    }, function () { if (busyEl) busyEl.hidden = true; throw new Error('通信に失敗しました。もう一度押してください。'); });
  }

  var CSS = '<style>' +
    '.gj-sub{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.gj-sub button{min-height:42px;padding:0 16px;border-radius:999px;border:2px solid var(--line);background:#fff;color:var(--navy);font:inherit;font-weight:900;cursor:pointer}.gj-sub button.on{background:var(--navy);border-color:var(--navy);color:#fff}' +
    '.gj-sub .n{display:inline-block;margin-left:6px;background:var(--red);color:#fff;border-radius:99px;padding:0 7px;font-size:12px;line-height:19px}' +
    '.gj-bar{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:end}.gj-bar label{margin-top:0}.gj-bar select,.gj-bar input{margin-top:2px}' +
    '.gj-ml{display:flex;flex-direction:column;gap:6px;max-height:360px;overflow:auto;margin-top:10px}' +
    '.gj-m{display:flex;gap:10px;align-items:center;text-align:left;border:1px solid var(--line);border-radius:10px;background:#fff;padding:8px 12px;font:inherit;cursor:pointer;color:var(--ink)}.gj-m.on{border:2px solid var(--navy);background:var(--navysoft)}' +
    '.gj-m b{white-space:nowrap;color:var(--navy)}.gj-m .k{margin-left:auto;font-size:12px;white-space:nowrap}' +
    '.gj-kind{display:inline-block;padding:1px 8px;border-radius:99px;font-size:12px;font-weight:900;background:var(--accsoft);color:var(--acc);white-space:nowrap}' +
    '.gj-it{border-top:1px solid var(--line);padding:10px 0}.gj-it h3{margin:0 0 4px}.gj-it .b{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}' +
    '.gj-it.kakunin{background:#fff8e6;border-radius:8px;padding:10px 12px;border:1px solid #f0d9a8}' +
    '.gj-kd{border:2px solid var(--red);border-radius:12px;padding:12px 14px;margin-top:12px;background:#fff}.gj-kd h3{color:var(--red);margin-top:0}' +
    '.gj-t{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;border-top:1px solid var(--line);padding:8px 0;align-items:center}' +
    '.gj-t .tx{overflow-wrap:anywhere}.gj-t .mt{font-size:12px;color:var(--sub)}.gj-t .mt b{color:var(--ink)}.gj-t .late{color:var(--red);font-weight:900}' +
    '.gj-t select{width:auto;margin:0;font-size:14px;padding:6px 8px;font-weight:700}' +
    '.gj-s-未完了{border-color:#e8a0aa!important;background:var(--redsoft)!important;color:var(--red)}.gj-s-対応中{border-color:#e3c398!important;background:var(--accsoft)!important;color:var(--acc)}.gj-s-完了{border-color:#9fcfb1!important;background:var(--oksoft)!important;color:var(--ok)}.gj-s-日商対応外,.gj-s-完了かと思われる{background:#eceef1!important;color:#555}' +
    '.gj-t.done .tx{color:#888;text-decoration:line-through}' +
    '.gj-rp{border:1px solid var(--line);background:var(--navysoft);border-radius:10px;padding:10px 12px;margin:8px 0 10px}.gj-rp .meta{font-size:12px}.gj-rpr{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px}.gj-rpr input{width:12em;margin:0;padding:6px 8px;font-size:14px}.gj-rpr .btn{margin:0}' +
    '.gj-q{display:flex;gap:6px;margin:0 0 12px}.gj-q input{flex:1;margin:0;font-size:16px;padding:10px 12px}.gj-q button{border:1px solid var(--line);background:#fff;border-radius:8px;font:inherit;font-size:13px;padding:0 12px;cursor:pointer;white-space:nowrap}' +
    '.gj-sr{border-top:1px solid var(--line);padding:10px 0}.gj-sri{margin:6px 0 0 10px;padding-left:10px;border-left:3px solid var(--line)}.gj-sri .t{font-weight:900;font-size:14px}.gj-sri .b{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;color:#333}' +
    'mark{background:#ffe58a;color:inherit;padding:0 1px;border-radius:2px}' +
    '.gj-tn{border:1px dashed var(--line);background:#fff;border-radius:6px;padding:1px 8px;font:inherit;font-size:12px;font-weight:900;color:var(--ink);cursor:pointer}.gj-tn:hover{border-color:var(--navy);color:var(--navy)}' +
    '.gj-te{display:inline-flex;gap:4px;align-items:center;flex-wrap:wrap}.gj-te input{width:9em;margin:0;padding:3px 6px;font-size:14px;border-width:1px}.gj-te button{min-height:30px;padding:0 10px;border-radius:6px;border:1px solid var(--line);background:#fff;font:inherit;font-size:12px;font-weight:700;cursor:pointer}.gj-te button.ok{background:var(--navy);border-color:var(--navy);color:#fff}' +
    '.gj-cnt{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 4px}.gj-cnt span{padding:3px 10px;border-radius:99px;font-size:13px;font-weight:900}' +
    '.gj-rec{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.gj-dot{width:14px;height:14px;border-radius:50%;background:var(--red);animation:gjb 1s infinite}@keyframes gjb{50%{opacity:.25}}' +
    '.gj-ed{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-top:8px;background:#fafbfd}.gj-ed .row{grid-template-columns:8em minmax(0,1fr) auto;align-items:end}' +
    '.gj-ed textarea{min-height:110px;font-size:14px}.gj-x{min-height:36px;border:1px solid var(--line);background:#fff;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;margin-top:4px}' +
    '.gj-td{display:grid;grid-template-columns:minmax(0,1fr) 8em 7em 8em auto;gap:6px;align-items:end;border-top:1px dashed var(--line);padding-top:6px;margin-top:6px}' +
    '@media(max-width:700px){.gj-td{grid-template-columns:1fr 1fr}.gj-td label:first-child{grid-column:1/-1}.gj-ed .row{grid-template-columns:1fr}}' +
    '</style>';

  /* 期限「12/18」「今週中」など → 過ぎているか */
  function late(k) {
    var m = String(k || '').match(/^(\d{1,2})\/(\d{1,2})$/); if (!m) return false;
    var now = new Date(), y = now.getFullYear(), mo = +m[1];
    if (mo >= 10 && now.getMonth() + 1 <= 3) y--; else if (mo <= 3 && now.getMonth() + 1 >= 10) y++;
    var d = new Date(y, mo - 1, +m[2], 23, 59);
    return d < now;
  }
  function stSel(t) {
    var list = (DATA.statuses || []).slice(); if (list.indexOf(t.status) < 0 && t.status) list.unshift(t.status);
    return '<select class="gj-s-' + esc(t.status) + '" data-row="' + t.row + '">' + list.map(function (s) { return '<option' + (s === t.status ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>';
  }
  function todoRow(t, withMeet) {
    var dn = !OPEN[t.status];
    return '<div class="gj-t' + (dn ? ' done' : '') + '"><div><div class="tx">' + esc(t.todo) + '</div><div class="mt">担当：<button type="button" class="gj-tn" data-tanto="' + t.row + '" title="担当を変える">' + esc(t.tanto || '未定') + ' ✎</button>' +
      (t.kigen ? '　期限：<span class="' + (!dn && late(t.kigen) ? 'late' : '') + '">' + esc(t.kigen) + (!dn && late(t.kigen) ? '（過ぎています）' : '') + '</span>' : '') +
      (withMeet ? '　<a href="#" data-meet="' + esc(t.meeting) + '">' + esc(t.meeting) + '</a>' : '') + '</div></div>' + stSel(t) + '</div>';
  }

  function head() {
    var open = DATA ? DATA.todos.filter(function (t) { return OPEN[t.status] && !/様$/.test(t.tanto); }).length : 0;
    return CSS + '<h2>議事録・TODO</h2>' +
      '<div class="gj-sub">' + [['meet', '会議を選ぶ'], ['todo', 'TODO 一覧' + (open ? '<span class="n">' + open + '</span>' : '')], ['add', '＋ 会議を追加']].map(function (b) {
        return '<button type="button" data-v="' + b[0] + '" class="' + (S.view === b[0] ? 'on' : '') + '">' + b[1] + '</button>';
      }).join('') + '<button type="button" id="gj-re" style="margin-left:auto">↻ 最新にする</button></div>' +
      (S.view === 'add' || S.view === 'edit' ? '' : '<div class="gj-q"><input type="search" id="gj-q" value="' + esc(S.q) + '" placeholder="🔍 会議の内容・TODO・担当を検索（例：入館証、佐々木 トレーニング）">' + (S.q ? '<button type="button" id="gj-qx">✕ 検索をやめる</button>' : '') + '</div>');
  }

  /* ---------- 検索（会議の議題・内容・会議名、TODO・担当） ---------- */
  /* 全角・半角の違い（（）と ()、ＡＢＣ と ABC など）や大文字・小文字は区別しない */
  function nz(t) { t = String(t || ''); try { t = t.normalize('NFKC'); } catch (e) {} return t.toLowerCase(); }
  function terms() { return nz(S.q).trim().split(/\s+/).filter(Boolean); }
  function hit(text, ts) { var t = nz(text); return ts.every(function (w) { return t.indexOf(w) >= 0; }); }
  function mark(text, ts) {
    var h = esc(text);
    ts.forEach(function (w) {
      var re = Array.prototype.map.call(esc(w), function (c) {   // 1文字ずつ、半角と全角の両方に合うようにする
        var q = function (x) { return x.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&'); }, k = c.charCodeAt(0);
        return (k > 0x20 && k < 0x7f) ? '(?:' + q(c) + '|' + String.fromCharCode(k + 0xFEE0) + ')' : q(c);
      }).join('');
      h = h.replace(new RegExp(re, 'gi'), function (m) { return '<mark>' + m + '</mark>'; });
    });
    return h;
  }
  function snip(body, ts) {   // 見つかった言葉のまわりだけ表示
    var b = String(body || ''), low = nz(b), i = -1;
    ts.some(function (w) { i = low.indexOf(w); return i >= 0; });
    if (i < 0 || b.length <= 160) return mark(b, ts);
    var st = Math.max(0, i - 60), en = Math.min(b.length, i + 100);
    return (st ? '…' : '') + mark(b.slice(st, en), ts) + (en < b.length ? '…' : '');
  }
  function viewSearch() {
    var ts = terms(), res = [];
    DATA.meetings.forEach(function (m) {
      var its = m.items.filter(function (i) { return hit(m.name + ' ' + m.date + ' ' + m.type + ' ' + i.kubun + ' ' + i.title + ' ' + i.body, ts); });
      if (its.length) res.push({ m: m, its: its });
    });
    var tds = DATA.todos.filter(function (t) { return hit(t.todo + ' ' + t.tanto + ' ' + t.meeting + ' ' + t.status + ' ' + t.kigen, ts); });
    var nIt = res.reduce(function (a, r) { return a + r.its.length; }, 0);
    var h = '<p class="meta">「' + esc(S.q.trim()) + '」の検索結果：会議 ' + res.length + '件（議題 ' + nIt + '件）、TODO ' + tds.length + '件' + (ts.length > 1 ? '　※すべての言葉を含むものを表示' : '') + '</p>';
    if (tds.length) h += '<h3 style="margin-top:12px">TODO（' + tds.length + '件）</h3>' + tds.map(function (t) {
      return todoRow(t, true).replace('<div class="tx">' + esc(t.todo) + '</div>', '<div class="tx">' + mark(t.todo, ts) + '</div>');
    }).join('');
    if (res.length) h += '<h3 style="margin-top:16px">会議の内容（' + res.length + '件）</h3>' + res.map(function (r) {
      return '<div class="gj-sr"><a href="#" data-meet="' + esc(r.m.name) + '"><b>' + esc(r.m.name) + '</b></a> <span class="meta">' + esc(r.m.date) + '</span>' +
        r.its.map(function (i) { return '<div class="gj-sri"><div class="t">' + (i.kubun !== '議事内容' ? '<span class="gj-kind">' + esc(i.kubun) + '</span> ' : '') + mark(i.title, ts) + '</div><div class="b">' + snip(i.body, ts) + '</div></div>'; }).join('') + '</div>';
    }).join('');
    if (!res.length && !tds.length) h += '<p class="meta">見つかりませんでした。言葉を短くするか、別の言い方で探してください。</p>';
    return h;
  }

  /* ---------- 会議を選ぶ ---------- */
  function viewMeet() {
    var types = []; DATA.meetings.forEach(function (m) { if (types.indexOf(m.type) < 0) types.push(m.type); });
    var list = DATA.meetings.filter(function (m) { return !S.type || m.type === S.type; });
    if (!S.meet || !DATA.meetings.some(function (m) { return m.name === S.meet; })) S.meet = list.length ? list[0].name : '';
    var h = '<div class="gj-bar"><label>会議の種類<select id="gj-type"><option value="">すべて</option>' + types.map(function (t) { return '<option' + (t === S.type ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label style="flex:1;min-width:14em">会議<select id="gj-meet">' + list.map(function (m) { return '<option value="' + esc(m.name) + '"' + (m.name === S.meet ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '</select></label></div>';
    h += '<details style="margin-top:6px"><summary>会議の一覧を表示（' + list.length + '件）</summary><div class="gj-ml">' + list.map(function (m) {
      var ts = DATA.todos.filter(function (t) { return t.meeting === m.name; }), op = ts.filter(function (t) { return OPEN[t.status]; }).length;
      return '<button type="button" class="gj-m' + (m.name === S.meet ? ' on' : '') + '" data-meet="' + esc(m.name) + '"><b>' + esc(m.date) + '</b><span>' + esc(m.type) + '</span>' +
        '<span class="k">' + (ts.length ? (op ? '<span class="st 未対応">TODO 残り' + op + '</span>' : '<span class="st 訂正完了">TODO 完了</span>') : '') + '</span></button>';
    }).join('') + '</div></details>';
    var m = DATA.meetings.filter(function (x) { return x.name === S.meet; })[0];
    if (!m) return h + '<p class="meta">会議がありません。</p>';
    var ts = DATA.todos.filter(function (t) { return t.meeting === m.name; });
    var kak = m.items.filter(function (i) { return i.kubun === '要確認'; });
    var openT = ts.filter(function (t) { return OPEN[t.status]; });
    h += '<div class="card" style="margin-top:12px"><h2 style="margin-bottom:2px">' + esc(m.name) + '</h2><p class="meta" style="margin:0">' + esc(m.date) + '　<span class="gj-kind">' + esc(m.type) + '</span>　<button type="button" class="btn navy small" id="gj-edit" style="margin-left:6px">✎ この会議を編集</button></p>';
    /* 課題（要確認＋まだ終わっていないTODO） */
    if (kak.length || openT.length) {
      h += '<div class="gj-kd"><h3>課題（' + (openT.length + kak.length) + '件）</h3>' +
        (openT.length ? '<p class="meta" style="margin:0">終わっていないTODO</p>' + openT.map(function (t) { return todoRow(t, false); }).join('') : '') +
        kak.map(function (i) { return '<p class="meta" style="margin:10px 0 2px">要確認</p><div class="b" style="white-space:pre-wrap;font-size:14px">' + esc(i.body) + '</div>'; }).join('') + '</div>';
    } else h += '<div class="msg">この会議の課題・TODOはすべて終わっています。</div>';
    h += '<h3 style="margin-top:16px">会議の詳細</h3>' + m.items.filter(function (i) { return i.kubun !== '要確認'; }).map(function (i) {
      return '<div class="gj-it"><h3>' + (i.kubun !== '議事内容' ? '<span class="gj-kind">' + esc(i.kubun) + '</span> ' : '') + esc(i.title) + '</h3><div class="b">' + esc(i.body) + '</div></div>';
    }).join('');
    if (ts.length) h += '<h3 style="margin-top:16px">この会議のTODO（' + ts.length + '件）</h3>' + ts.map(function (t) { return todoRow(t, false); }).join('');
    return h + '</div>';
  }

  /* ---------- TODO 一覧 ---------- */
  function viewTodo() {
    var all = DATA.todos, tantos = [];
    all.forEach(function (t) { if (t.tanto && tantos.indexOf(t.tanto) < 0) tantos.push(t.tanto); });
    var cnt = {}; all.forEach(function (t) { cnt[t.status] = (cnt[t.status] || 0) + 1; });
    var q = S.fText.trim();
    var list = all.filter(function (t) {
      if (S.fStat === 'open' && !OPEN[t.status]) return false;
      if (S.fStat === 'late' && !(OPEN[t.status] && late(t.kigen))) return false;
      if (S.fStat && S.fStat !== 'open' && S.fStat !== 'late' && t.status !== S.fStat) return false;
      if (S.fTanto && t.tanto !== S.fTanto) return false;
      if (q && (t.todo + t.tanto + t.meeting).indexOf(q) < 0) return false;
      return true;
    });
    var nLate = all.filter(function (t) { return OPEN[t.status] && late(t.kigen); }).length;
    var h = '<div class="gj-cnt">' + (DATA.statuses || []).map(function (s) { return cnt[s] ? '<span class="gj-s-' + esc(s) + '" style="border:1px solid">' + esc(s) + ' ' + cnt[s] + '</span>' : ''; }).join('') +
      (nLate ? '<span style="background:var(--red);color:#fff">期限切れ ' + nLate + '</span>' : '') + '</div>';
    h += '<div class="gj-bar"><label>状況<select id="gj-fs"><option value="open"' + (S.fStat === 'open' ? ' selected' : '') + '>終わっていないもの</option><option value="late"' + (S.fStat === 'late' ? ' selected' : '') + '>期限切れ</option><option value=""' + (!S.fStat ? ' selected' : '') + '>すべて</option>' +
      (DATA.statuses || []).map(function (s) { return '<option' + (S.fStat === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label>担当<select id="gj-ft"><option value="">すべて</option>' + tantos.map(function (t) { return '<option' + (t === S.fTanto ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label style="flex:1;min-width:10em">キーワード<input type="text" id="gj-fx" value="' + esc(S.fText) + '" placeholder="例：トレーニング"></label></div>';
    h += '<p class="meta">' + list.length + '件　／　状況は右の▼で変えるとすぐ保存されます。</p>';
    var byMeet = []; list.forEach(function (t) { var g = byMeet[byMeet.length - 1]; if (!g || g.m !== t.meeting) byMeet.push(g = { m: t.meeting, a: [] }); g.a.push(t); });
    h += byMeet.map(function (g) { return '<h3 style="margin-top:14px"><a href="#" data-meet="' + esc(g.m) + '">' + esc(g.m) + '</a></h3>' + g.a.map(function (t) { return todoRow(t, false); }).join(''); }).join('') || '<p class="meta">該当するTODOはありません。</p>';
    return h;
  }

  /* ---------- 会議を追加（ボイスメモ → AI下書き → 確認して保存） ---------- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function viewAdd() {
    var types = DATA.types || [];
    var dr = DRAFT;
    var h = '<p class="meta">ボイスメモの文字起こしを貼り付けると、AIが議事録とTODOの下書きを作ります。下書きを確認・修正してから「保存」すると、スプレッドシート（議事録・会議内容編集／TODO／会議ごとのタブ）に追加されます。</p>' +
      (DATA.ai ? '' : '<div class="err">AIの設定（Gemini の APIキー）がまだです。設定するまでは、下の「手で入力する」で追加できます。</div>') +
      '<div class="row"><label>会議の日付<input type="date" id="gj-d" value="' + esc(dr ? dr.date : META ? META.date : today()) + '"></label>' +
      '<label>会議の種類<select id="gj-k">' + types.map(function (t) { return '<option' + ((dr ? dr.type : META ? META.type : S.addType) === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label></div>';
    if (!dr) {
      h += '<h3>ボイスメモの文字起こしを貼り付ける</h3>' +
        '<p class="meta" style="margin:0 0 4px">ボイスメモの「メモ（文字起こし）」をコピーして、そのまま貼り付けてください。</p>' +
        '<textarea id="gj-tx" style="min-height:200px" placeholder="ここに文字起こしを貼り付け"></textarea>' +
        '<button type="button" class="btn navy" id="gj-txgo"' + (DATA.ai ? '' : ' disabled') + '>AIで議事録とTODOの下書きを作る</button>' +
        '<details style="margin-top:16px"' + (REC ? ' open' : '') + '><summary>音声から作る（この画面で録音／音声ファイル）</summary>' +
        '<h3>この画面で録音する</h3><div class="gj-rec" id="gj-recbox">' + recUi() + '</div>' +
        '<h3>音声ファイルを選ぶ</h3><label class="photoadd" style="margin-top:0">🎙 音声ファイルを選ぶ（m4a・mp3・wav など）<input type="file" accept="audio/*,.m4a,.mp3,.wav,.aac,.ogg,.webm" id="gj-file"></label></details>' +
        '<p class="meta" style="margin-top:16px">AIを使わずに追加する場合：<button type="button" class="btn sub small" id="gj-manual">手で入力する</button></p>';
      return h;
    }
    return h + editorHtml(dr);
  }
  function editorHtml(dr) {
    var h = (dr.edit ? '' : '<h3>下書きを確認・修正してください</h3>') + (dr.note ? '<p class="meta">' + esc(dr.note) + '</p>' : '') +
      '<div class="gj-rp"><b>言葉をまとめて置き換える</b><span class="meta">（名前の間違いなど。この会議の議題・内容・TODO・担当が全部変わります）</span><div class="gj-rpr">' +
      '<input type="text" id="gj-rf" placeholder="直す前（例：西田）"><span>→</span><input type="text" id="gj-rt" placeholder="直した後（例：西山）"><button type="button" class="btn navy small" id="gj-rgo">置き換える</button></div></div>' +
      '<div id="gj-items">' + dr.items.map(function (i, k) {
      return '<div class="gj-ed"><div class="row"><label>区分<select data-f="kubun" data-k="' + k + '">' + ['参加者', '議事内容', '決定事項', '要確認'].map(function (x) { return '<option' + (x === i.kubun ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
        '<label>議題<input type="text" data-f="title" data-k="' + k + '" value="' + esc(i.title) + '"></label><button type="button" class="gj-x" data-delitem="' + k + '">削除</button></div>' +
        '<label>内容<textarea data-f="body" data-k="' + k + '">' + esc(i.body) + '</textarea></label></div>';
    }).join('') + '</div><button type="button" class="btn sub small" id="gj-additem" style="margin-top:8px">＋ 議題を追加</button>';
    h += '<h3 style="margin-top:18px">TODO</h3><div id="gj-todos">' + dr.todos.map(function (t, k) {
      return '<div class="gj-td"><label>TODO<input type="text" data-t="todo" data-k="' + k + '" value="' + esc(t.todo) + '"></label>' +
        '<label>担当<input type="text" data-t="tanto" data-k="' + k + '" value="' + esc(t.tanto) + '"></label>' +
        '<label>期限<input type="text" data-t="kigen" data-k="' + k + '" value="' + esc(t.kigen) + '" placeholder="12/18"></label>' +
        '<label>状況<select data-t="status" data-k="' + k + '">' + (DATA.statuses || []).map(function (s) { return '<option' + (s === t.status ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
        '<button type="button" class="gj-x" data-deltodo="' + k + '">削除</button></div>';
    }).join('') + '</div><button type="button" class="btn sub small" id="gj-addtodo" style="margin-top:8px">＋ TODOを追加</button>';
    h += '<div class="links" style="margin-top:16px"><button type="button" class="btn" id="gj-save">' + (dr.edit ? '直した内容を保存' : '保存（スプレッドシートに追加）') + '</button><button type="button" class="btn sub" id="gj-cancel">やめる</button></div>' +
      '<p class="meta">' + (dr.edit ? '保存すると、スプレッドシートの「議事録・会議内容編集」と「TODO」のこの会議の行が、ここの内容に置き換わります。会議ごとのタブにも反映されます。「NXT定例_議事録」は別に直してください。' : '「NXT定例_議事録」への追記は、これまで通り別に行ってください（日商 MTG は不要）。') + '</p>';
    return h;
  }
  /* ---------- 会議を編集 ---------- */
  function viewEdit() {
    var dr = DRAFT;
    if (!dr || !dr.edit) { S.view = 'meet'; return viewMeet(); }
    return '<div class="card" style="margin-top:0"><h2 style="margin-bottom:2px">✎ ' + esc(dr.edit) + ' を編集</h2><p class="meta" style="margin:0 0 8px">' + esc(dr.dateLabel) + '　<span class="gj-kind">' + esc(dr.type) + '</span></p>' + editorHtml(dr) + '</div>';
  }
  function recUi() {
    if (REC && REC.on) return '<span class="gj-dot"></span><b id="gj-sec">録音中 ' + fmt(REC.sec) + '</b><button type="button" class="btn navy small" id="gj-stop">■ 録音を止めてAIで下書き</button><button type="button" class="btn sub small" id="gj-abort">録音をやめる</button>';
    if (!window.MediaRecorder || !navigator.mediaDevices) return '<span class="meta">このブラウザでは録音できません。②の音声ファイルを使ってください。</span>';
    return '<button type="button" class="btn small" id="gj-start"' + (DATA.ai ? '' : ' disabled') + '>● 録音を始める</button><span class="meta">会議の間、この画面を開いたままにしてください（スマホは画面を消さない）。</span>';
  }
  function fmt(s) { return Math.floor(s / 60) + '分' + ('0' + s % 60).slice(-2) + '秒'; }

  function startRec() {
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }).then(function (st) {
      var mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].filter(function (m) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m); })[0] || '';
      var mr = new MediaRecorder(st, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined), chunks = [];
      REC = { on: true, sec: 0, mr: mr, st: st, abort: false };
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () {
        st.getTracks().forEach(function (t) { t.stop(); }); clearInterval(REC.tm);
        var ab = REC.abort; REC = null;
        if (ab) { draw(); return; }
        var type = (mr.mimeType || mime || 'audio/webm').split(';')[0];
        sendAudio(new Blob(chunks, { type: type }), type);
      };
      mr.start(10000);
      REC.tm = setInterval(function () { REC.sec++; var e = document.getElementById('gj-sec'); if (e) e.textContent = '録音中 ' + fmt(REC.sec); }, 1000);
      try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { REC && (REC.wl = w); }).catch(function () {}); } catch (e) {}
      window.onbeforeunload = function () { return REC ? '録音中です' : undefined; };
      draw();
    }).catch(function (e) { alert('マイクが使えませんでした。ブラウザのマイクの許可を確認してください。（' + (e && e.message || e) + '）'); });
  }
  function stopRec(abort) { if (!REC) return; REC.abort = !!abort; try { REC.wl && REC.wl.release(); } catch (e) {} window.onbeforeunload = null; REC.mr.stop(); }

  function mimeOf(file) {
    var n = (file.name || '').toLowerCase(), t = file.type || '';
    if (/\.m4a$|\.mp4$/.test(n) || /mp4|m4a|x-m4a/.test(t)) return 'audio/mp4';
    if (/\.mp3$/.test(n) || /mpeg|mp3/.test(t)) return 'audio/mp3';
    if (/\.wav$/.test(n) || /wav/.test(t)) return 'audio/wav';
    if (/\.aac$/.test(n)) return 'audio/aac';
    if (/\.ogg$/.test(n) || /ogg/.test(t)) return 'audio/ogg';
    if (/\.webm$/.test(n) || /webm/.test(t)) return 'audio/webm';
    if (/\.flac$/.test(n)) return 'audio/flac';
    return t || 'audio/mp4';
  }
  var MAX = 28 * 1024 * 1024;
  function sendAudio(blob, mime) {
    if (blob.size > MAX) { alert('音声が大きすぎます（' + Math.round(blob.size / 1048576) + 'MB）。28MBまでにしてください（約1時間が目安）。'); draw(); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var b64 = String(rd.result).split(',')[1];
      wait('音声を送って、AIが議事録の下書きを作っています…（1〜3分かかります。画面を閉じないでください）');
      makeDraft({ audio: b64, mime: mime });
    };
    rd.readAsDataURL(blob);
  }
  function grab() { var d = document.getElementById('gj-d'), k = document.getElementById('gj-k'); if (d && k) META = { date: d.value, type: k.value }; }
  function wait(t) { grab(); root.querySelector('#gj-body').innerHTML = '<div class="msg">' + esc(t) + '</div>'; }
  function makeDraft(p) {
    grab(); p.date = META ? META.date : today(); p.type = META ? META.type : (S.addType || ''); S.addType = p.type;
    run('draft', p).then(function (o) { DRAFT = { date: p.date, type: p.type, items: o.items || [], todos: o.todos || [], note: o.note || '' }; draw(); })
      .catch(function (e) { draw(); alert('下書きを作れませんでした：' + e.message); });
  }
  function collect() {
    root.querySelectorAll('#gj-items [data-f]').forEach(function (el) { DRAFT.items[+el.dataset.k][el.dataset.f] = el.value; });
    root.querySelectorAll('#gj-todos [data-t]').forEach(function (el) { DRAFT.todos[+el.dataset.k][el.dataset.t] = el.value; });
    var d = document.getElementById('gj-d'), k = document.getElementById('gj-k'); if (d) DRAFT.date = d.value; if (k) DRAFT.type = k.value;
  }

  /* ---------- 描画・操作 ---------- */
  function draw() {
    keep();
    if (!DATA) { root.innerHTML = CSS + '<h2>議事録・TODO</h2><p class="meta">読み込んでいます…</p>'; return; }
    root.innerHTML = head() + '<div id="gj-body">' + (S.q.trim() && S.view !== 'add' && S.view !== 'edit' ? viewSearch() : S.view === 'todo' ? viewTodo() : S.view === 'add' ? viewAdd() : S.view === 'edit' ? viewEdit() : viewMeet()) + '</div>';
    bind();
  }
  function bind() {
    root.querySelectorAll('.gj-sub button[data-v]').forEach(function (b) { b.onclick = function () { if (REC) return; if (DRAFT && DRAFT.edit) { if (!confirm('編集中の内容を保存せずに閉じますか？')) return; DRAFT = null; } S.view = b.dataset.v; S.q = ''; draw(); window.scrollTo(0, root.offsetTop - 10); }; });
    var q = root.querySelector('#gj-q'); if (q) {
      var qt = 0, run1 = function () { S.q = q.value; draw(); var n = root.querySelector('#gj-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } };
      q.oninput = function () { clearTimeout(qt); qt = setTimeout(run1, 300); };
      q.onkeydown = function (e) { if (e.key === 'Enter') { clearTimeout(qt); run1(); } if (e.key === 'Escape') { q.value = ''; run1(); } };
    }
    var qx = root.querySelector('#gj-qx'); if (qx) qx.onclick = function () { S.q = ''; draw(); };
    var re = root.querySelector('#gj-re'); if (re) re.onclick = function () { if (!REC) load(); };
    root.querySelectorAll('[data-meet]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); S.meet = a.dataset.meet; S.view = 'meet'; S.type = ''; S.q = ''; draw(); window.scrollTo(0, root.offsetTop - 10); }; });
    var ty = root.querySelector('#gj-type'); if (ty) ty.onchange = function () { S.type = ty.value; S.meet = ''; draw(); };
    var me = root.querySelector('#gj-meet'); if (me) me.onchange = function () { S.meet = me.value; draw(); };
    [['#gj-fs', 'fStat'], ['#gj-ft', 'fTanto']].forEach(function (p) { var el = root.querySelector(p[0]); if (el) el.onchange = function () { S[p[1]] = el.value; draw(); }; });
    var fx = root.querySelector('#gj-fx'); if (fx) { var tm = 0; fx.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { S.fText = fx.value; draw(); var n = root.querySelector('#gj-fx'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); }; }
    /* TODOの状況を変える → すぐ保存 */
    root.querySelectorAll('select[data-row]').forEach(function (s) {
      s.onchange = function () {
        var t = DATA.todos.filter(function (x) { return x.row === +s.dataset.row; })[0]; if (!t) return;
        var old = t.status; s.disabled = true;
        run('todoSet', { row: t.row, todo: t.todo, status: s.value }, true).then(function () { t.status = s.value; draw(); }, function (e) { t.status = old; draw(); alert('保存できませんでした：' + e.message); });
      };
    });
    /* TODOの担当を変える → 保存 */
    root.querySelectorAll('button[data-tanto]').forEach(function (b) {
      b.onclick = function () {
        var t = DATA.todos.filter(function (x) { return x.row === +b.dataset.tanto; })[0]; if (!t) return;
        var names = []; DATA.todos.forEach(function (x) { if (x.tanto && names.indexOf(x.tanto) < 0) names.push(x.tanto); });
        var sp = document.createElement('span'); sp.className = 'gj-te';
        sp.innerHTML = '<input type="text" list="gj-tl" value="' + esc(t.tanto) + '" placeholder="例：佐々木"><datalist id="gj-tl">' + names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
          '<button type="button" class="ok">保存</button><button type="button">やめる</button>';
        b.replaceWith(sp);
        var inp = sp.querySelector('input'), bs = sp.querySelectorAll('button');
        inp.focus(); inp.select();
        var save = function () {
          var v = inp.value.trim();
          if (v === t.tanto) { draw(); return; }
          bs[0].disabled = true; bs[0].textContent = '保存中…';
          run('todoSet', { row: t.row, todo: t.todo, tanto: v }, true).then(function () { t.tanto = v; draw(); }, function (e) { draw(); alert('保存できませんでした：' + e.message); });
        };
        bs[0].onclick = save; bs[1].onclick = function () { draw(); };
        inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') draw(); };
      };
    });
    /* 会議を編集 */
    var ed = root.querySelector('#gj-edit'); if (ed) ed.onclick = function () {
      var m = DATA.meetings.filter(function (x) { return x.name === S.meet; })[0]; if (!m) return;
      DRAFT = { edit: m.name, dateLabel: m.date, type: m.type, note: '',
        items: m.items.map(function (i) { return { kubun: i.kubun, title: i.title, body: i.body }; }),
        todos: DATA.todos.filter(function (t) { return t.meeting === m.name; }).map(function (t) { return { todo: t.todo, tanto: t.tanto, kigen: t.kigen, status: t.status }; }) };
      S.view = 'edit'; draw(); window.scrollTo(0, root.offsetTop - 10);
    };
    var rg = root.querySelector('#gj-rgo'); if (rg) rg.onclick = function () {
      var f = root.querySelector('#gj-rf').value, t = root.querySelector('#gj-rt').value;
      if (!f) { alert('「直す前」の言葉を入れてください。'); return; }
      collect();
      var n = 0, rep = function (v) { v = String(v || ''); var c = v.split(f).length - 1; n += c; return c ? v.split(f).join(t) : v; };
      DRAFT.items.forEach(function (i) { i.title = rep(i.title); i.body = rep(i.body); });
      DRAFT.todos.forEach(function (x) { x.todo = rep(x.todo); x.tanto = rep(x.tanto); });
      DRAFT.note = n ? '「' + f + '」を「' + t + '」に ' + n + ' か所置き換えました。まだ保存されていません。下の「' + (DRAFT.edit ? '直した内容を保存' : '保存') + '」を押してください。' : '「' + f + '」は見つかりませんでした。';
      draw();
    };
    /* 会議を追加 */
    var st = root.querySelector('#gj-start'); if (st) st.onclick = function () { grab(); startRec(); };
    var sp = root.querySelector('#gj-stop'); if (sp) sp.onclick = function () { stopRec(false); };
    var ab = root.querySelector('#gj-abort'); if (ab) ab.onclick = function () { if (confirm('録音を消してやめますか？')) stopRec(true); };
    var fi = root.querySelector('#gj-file'); if (fi) fi.onchange = function () { var f = fi.files[0]; if (!f) return; if (!DATA.ai) { alert('AIの設定（Gemini の APIキー）がまだです。'); return; } sendAudio(f, mimeOf(f)); };
    var tg = root.querySelector('#gj-txgo'); if (tg) tg.onclick = function () { var t = root.querySelector('#gj-tx').value.trim(); if (t.length < 30) { alert('文字起こしを貼り付けてください。'); return; } wait('AIが議事録の下書きを作っています…'); makeDraft({ text: t }); };
    var mn = root.querySelector('#gj-manual'); if (mn) mn.onclick = function () {
      var k = document.getElementById('gj-k'), d = document.getElementById('gj-d');
      DRAFT = { date: d.value, type: k.value, items: [{ kubun: '参加者', title: '会議参加者', body: (DATA.members || {})[k.value] || '' }, { kubun: '議事内容', title: '', body: '' }], todos: [], note: '' }; draw();
    };
    var ai = root.querySelector('#gj-additem'); if (ai) ai.onclick = function () { collect(); DRAFT.items.push({ kubun: '議事内容', title: '', body: '' }); draw(); };
    var at = root.querySelector('#gj-addtodo'); if (at) at.onclick = function () { collect(); DRAFT.todos.push({ todo: '', tanto: '', kigen: '', status: '未完了' }); draw(); };
    root.querySelectorAll('[data-delitem]').forEach(function (b) { b.onclick = function () { collect(); DRAFT.items.splice(+b.dataset.delitem, 1); draw(); }; });
    root.querySelectorAll('[data-deltodo]').forEach(function (b) { b.onclick = function () { collect(); DRAFT.todos.splice(+b.dataset.deltodo, 1); draw(); }; });
    var cc = root.querySelector('#gj-cancel'); if (cc) cc.onclick = function () { if (confirm(DRAFT.edit ? '直した内容を保存せずにやめますか？' : '下書きを消してやめますか？')) { if (DRAFT.edit) S.view = 'meet'; DRAFT = null; draw(); } };
    var sv = root.querySelector('#gj-save'); if (sv) sv.onclick = function () {
      collect();
      var items = DRAFT.items.filter(function (i) { return (i.title || '').trim() || (i.body || '').trim(); });
      var todos = DRAFT.todos.filter(function (t) { return (t.todo || '').trim(); });
      if (DRAFT.edit) {
        if (!items.length) { alert('議題が1つもありません。'); return; }
        var nm = DRAFT.edit;
        run('update', { name: nm, items: items, todos: todos }).then(function () {
          DRAFT = null; S.view = 'meet'; S.meet = nm; load();
          setTimeout(function () { alert('「' + nm + '」を直しました。'); }, 300);
        }, function (e) { alert('保存できませんでした：' + e.message); });
        return;
      }
      if (!DRAFT.date || !DRAFT.type || !items.length) { alert('日付・種類・議題を入れてください。'); return; }
      run('save', { date: DRAFT.date, type: DRAFT.type, items: items, todos: todos }).then(function (o) {
        DRAFT = null; S.view = 'meet'; S.type = ''; S.meet = o.name; load();
        setTimeout(function () { alert('「' + o.name + '」を保存しました。'); }, 300);
      }, function (e) { alert('保存できませんでした：' + e.message); });
    };
  }
  function load() {
    DATA = null; draw();
    run('state', {}, true).then(function (o) { DATA = o; if (!S.addType && o.types) S.addType = o.types[0]; draw(); },
      function (e) { root.innerHTML = CSS + '<h2>議事録・TODO</h2><div class="err">' + esc(e.message) + '</div><p class="meta">サーバー側に「議事録.gs」（gijiApi 関数）の追加が必要です。</p>'; });
  }
  load();
};
