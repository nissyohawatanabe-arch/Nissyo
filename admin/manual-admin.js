/* 管理者サイト「マニュアル編集」タブ（12/17）
   マニュアル管理シート「本文」を、項目ごとに見ながら直す・足す・並べ替える・非表示にする。保存するとポータルのマニュアルにすぐ反映。 */
(function () {
  var TYPES = ['文章', '注意', '補足', '手順', '箇条書き', '表', '画像'];
  var HELP = {
    '文章': 'ふつうの文章です。**太字** のように「**」ではさむと太字になります。',
    '注意': '赤い枠で目立たせる注意書きです。',
    '補足': '灰色の枠の補足です。',
    '手順': '1行に1つの手順を書きます（番号は自動で付きます）。',
    '箇条書き': '1行に1つ書きます（先頭に「・」が付きます）。',
    '表': '1行目が見出し。列は「 | 」で区切ります。例：拠点 | 号車',
    '画像': '画像を選ぶとドライブに保存されます。内容には画像の説明（キャプション）を書きます。'
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bold(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function lines(s) { return String(s || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function driveId(u) { var m = String(u || '').match(/\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/); return m ? (m[1] || m[2]) : ''; }
  function today() { var d = new Date(); return d.getFullYear() + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + ('0' + d.getDate()).slice(-2); }
  /* ポータルのマニュアルと同じような見た目で表示 */
  function preview(b) {
    var t = b.type, c = b.text;
    if (t === '注意') return '<div class="mz-warn">' + bold(c).replace(/\n/g, '<br>') + '</div>';
    if (t === '補足') return '<div class="mz-note">' + bold(c).replace(/\n/g, '<br>') + '</div>';
    if (t === '手順') return '<ol class="mz-steps">' + lines(c).map(function (x) { return '<li>' + bold(x) + '</li>'; }).join('') + '</ol>';
    if (t === '箇条書き') return '<ul class="mz-ul">' + lines(c).map(function (x) { return '<li>' + bold(x) + '</li>'; }).join('') + '</ul>';
    if (t === '表') { var L = lines(c); return '<div style="overflow-x:auto"><table class="mz-tbl">' + L.map(function (x, i) { var cs = x.split('|'); return '<tr>' + cs.map(function (y) { return (i ? '<td>' : '<th>') + bold(y.trim()) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '</table></div>'; }
    if (t === '画像') { var id = driveId(b.img); return '<figure class="mz-fig">' + (id ? '<img src="https://drive.google.com/thumbnail?id=' + id + '&sz=w800" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<div class="mz-noimg">画像なし</div>') + '<figcaption>' + esc(c) + '</figcaption></figure>'; }
    return '<p class="mz-p">' + bold(c).replace(/\n/g, '<br>') + '</p>';
  }
  var CSS = '#mzApp .mz-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#mzApp .mz-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}' +
    '#mzApp .mz-chip{font:inherit;font-size:14px;font-weight:800;border:2px solid #d9dfea;background:#fff;border-radius:99px;padding:4px 12px;cursor:pointer}#mzApp .mz-chip.on{background:#002c83;border-color:#002c83;color:#fff}' +
    '#mzApp .mz-item{border:1px solid #d9dfea;border-radius:12px;margin-top:10px;background:#fff}#mzApp .mz-item.hid{opacity:.6;background:#f4f5f8}' +
    '#mzApp .mz-ih{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px;cursor:pointer}#mzApp .mz-ih b{flex:1;min-width:180px;color:#002c83;font-size:15px}' +
    '#mzApp .mz-ib{padding:4px 10px 10px;border-top:1px solid #e6eaf2}' +
    '#mzApp .mz-blk{border:1px dashed #d0d7e2;border-radius:10px;padding:6px 8px;margin-top:8px;position:relative}#mzApp .mz-blk.hid{background:#f4f5f8;opacity:.65}' +
    '#mzApp .mz-bt{display:flex;gap:4px;align-items:center;flex-wrap:wrap;font-size:12px;color:#5f6878;margin-bottom:2px}' +
    '#mzApp .mz-tp{font-weight:900;border-radius:6px;padding:0 6px;background:#e8ecf5;color:#002c83}' +
    '#mzApp .mz-b{font:inherit;font-size:12px;font-weight:800;border:1px solid #c9d1df;background:#fff;border-radius:7px;padding:2px 8px;cursor:pointer}#mzApp .mz-b:hover{background:#f4f8fd}#mzApp .mz-b.red{color:#c8102e;border-color:#f0a3b0}#mzApp .mz-b.main{background:#b48044;border-color:#b48044;color:#fff}' +
    '#mzApp .mz-new{font-size:11px;font-weight:900;color:#fff;background:#c8102e;border-radius:99px;padding:0 6px}' +
    '#mzApp .mz-p{margin:4px 0}#mzApp .mz-warn{background:#fde8eb;border-left:4px solid #c8102e;border-radius:6px;padding:6px 10px;margin:4px 0}#mzApp .mz-note{background:#f3f4f6;border-left:4px solid #9aa3b2;border-radius:6px;padding:6px 10px;margin:4px 0;font-size:14px}' +
    '#mzApp .mz-steps,#mzApp .mz-ul{margin:4px 0;padding-left:1.5em}#mzApp .mz-tbl{border-collapse:collapse;font-size:13px;margin:4px 0}#mzApp .mz-tbl th,#mzApp .mz-tbl td{border:1px solid #d9dfea;padding:3px 6px;text-align:left;vertical-align:top}#mzApp .mz-tbl th{background:#e8ecf5}' +
    '#mzApp .mz-fig{margin:4px 0}#mzApp .mz-fig img{max-width:min(100%,420px);border-radius:8px;border:1px solid #d9dfea}#mzApp .mz-fig figcaption{font-size:12px;color:#5f6878}#mzApp .mz-noimg{width:200px;height:90px;border:1px dashed #c9d1df;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#9aa3b2;font-size:12px}' +
    '#mzApp .mz-form{border:2px solid #002c83;border-radius:12px;padding:10px;margin-top:8px;background:#f8faff}#mzApp .mz-form label{display:block;font-size:12px;font-weight:800;color:#5f6878;margin-top:6px}' +
    '#mzApp .mz-form select,#mzApp .mz-form input[type=text],#mzApp .mz-form textarea{display:block;width:100%;font:inherit;font-size:15px;padding:6px 8px;border:2px solid #d9dfea;border-radius:8px;background:#fff;margin-top:2px}#mzApp .mz-form textarea{min-height:110px;resize:vertical}' +
    '#mzApp .mz-help{font-size:12px;color:#5f6878;margin-top:2px}#mzApp .mz-pv{border:1px solid #d9dfea;border-radius:8px;background:#fff;padding:6px 8px;margin-top:6px}' +
    '#mzApp .mz-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}#mzApp .mz-err{color:#c8102e;font-weight:800;font-size:13px}#mzApp .mz-ok{color:#1d7a46;font-weight:800;font-size:13px}' +
    '#mzApp .mz-mlist{border:1px solid #d9dfea;border-radius:12px;overflow:hidden}#mzApp .mz-mrow{display:flex;align-items:center;gap:6px;padding:6px 10px;border-top:1px solid #e6eaf2;background:#fff}#mzApp .mz-mrow:first-child{border-top:0}#mzApp .mz-mrow.on{background:#eef2fb;box-shadow:inset 4px 0 0 #002c83}' +
    '#mzApp .mz-mi{width:1.6em;text-align:center;font-weight:900;color:#5f6878}#mzApp .mz-mname{flex:1;text-align:left;font:inherit;font-weight:900;font-size:15px;color:#002c83;background:none;border:0;cursor:pointer;padding:4px 0}#mzApp .mz-mname small{margin-left:8px;font-size:12px;color:#5f6878;font-weight:700}#mzApp .mz-sp{display:inline-block;width:26px}' +
    '#mzApp .mz-by{font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;width:9em}';
  window.manualAdmin = function (D, root) {
    var st = { data: null, m: '', open: {}, edit: null, medit: null, msg: '', err: '', showHidden: true };
    try { var s0 = JSON.parse(sessionStorage.getItem('mzState') || '{}'); st.m = s0.m || ''; st.open = s0.open || {}; } catch (e) {}
    function keep() { try { sessionStorage.setItem('mzState', JSON.stringify({ m: st.m, open: st.open })); } catch (e) {} }
    function by() { try { return localStorage.getItem('mzBy') || ''; } catch (e) { return ''; } }
    function api(fn, args) {
      return window.__api({ api: fn, args: [D.token].concat(args || []) }).then(function (r) {
        if (r && r.ok) return r.result; throw new Error((r && r.error) || '通信に失敗しました');
      });
    }
    function busy(on) { var b = document.getElementById('adbusy'); if (b) b.hidden = !on; }
    function load() {
      busy(true); st.err = '';
      return api('manualApiData', []).then(function (d) { busy(false); st.data = d; if (!st.m && d.manuals.length) st.m = d.manuals[0][0]; draw(); }, function (e) { busy(false); st.err = e.message; draw(); });
    }
    function save(op, p, okMsg) {
      var name = (document.getElementById('mzBy') || {}).value || by();
      if (!String(name).trim()) { st.err = '上の「編集者名」に名前を入れてください'; draw(); return Promise.reject(); }
      busy(true); st.err = ''; st.msg = '';
      return api('manualApiSave', [op, p, name.trim()]).then(function (d) { busy(false); st.data = d; st.edit = null; if (!/^(addManual|updateManual)$/.test(op)) st.medit = null; st.msg = okMsg || '保存しました。ポータルのマニュアルに反映されています。'; draw(); }, function (e) { busy(false); st.err = e.message; draw(); throw e; });
    }
    function items() {
      var order = [], by = {};
      (st.data.body || []).forEach(function (b) { if (b.m !== st.m) return; if (!by[b.item]) { by[b.item] = []; order.push(b.item); } by[b.item].push(b); });
      return order.map(function (k) { return { item: k, blocks: by[k] }; });
    }
    function ex(b) { return { m: b.m, item: b.item, text: b.text }; }
    function formHtml(f) {
      return '<div class="mz-form" id="mzForm">' +
        (f.mode === 'newItem' ? '<label>項目名（例：〇〇のとき／〇〇の手順）<input type="text" id="mzItem" value="' + esc(f.item || '') + '"></label>' : '') +
        '<label>種類<select id="mzType">' + TYPES.map(function (t) { return '<option' + (t === f.type ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label><div class="mz-help" id="mzHelp">' + esc(HELP[f.type] || '') + '</div>' +
        '<div id="mzImgBox"' + (f.type === '画像' ? '' : ' hidden') + '><label>画像<input type="file" id="mzFile" accept="image/*" style="display:block;margin-top:4px"></label><div class="mz-help">または、ドライブの画像リンクを貼り付け</div><input type="text" id="mzImg" value="' + esc(f.img || '') + '" placeholder="https://drive.google.com/file/d/…/view"></div>' +
        '<label>' + (f.type === '画像' ? '画像の説明' : '内容') + '<textarea id="mzText">' + esc(f.text || '') + '</textarea></label>' +
        '<div class="mz-help">プレビュー（保存するとこの見た目でマニュアルに出ます）</div><div class="mz-pv" id="mzPv"></div>' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:14px;color:#333"><input type="checkbox" id="mzStamp"' + (f.mode === 'update' ? '' : ' checked disabled') + '>追記日を今日（' + today() + '）にする（マニュアルに「NEW」が付きます）</label>' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:14px;color:#333"><input type="checkbox" id="mzNotice">マニュアルの「お知らせ（更新情報）」にも載せる</label>' +
        '<div id="mzNoticeBox" hidden><label>お知らせのタイトル<input type="text" id="mzNTitle" placeholder="例：ワイパー設定の固定を追加"></label><label>お知らせの内容（短く）<input type="text" id="mzNText" placeholder="例：走行前点検でAUTO・感度3/4を確認してください。"></label></div>' +
        '<div class="mz-row"><button class="mz-b main" id="mzSave" style="font-size:14px;padding:6px 16px">保存する</button><button class="mz-b" id="mzCancel" style="font-size:14px;padding:6px 14px">やめる</button><span class="mz-err" id="mzFErr"></span></div></div>';
    }
    var ICONS = [['doc', '書類'], ['book', '本'], ['shield', '安全'], ['alert', '注意'], ['car', '車'], ['tool', '工具'], ['ssd', 'SSD']];
    function mformHtml(f) {
      return '<div class="mz-form" id="mzMForm">' + '<label>マニュアル名<input type="text" id="mzMName" value="' + esc(f.d[0] || '') + '"></label>' +
        '<label>アイコン<select id="mzMIcon">' + ICONS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === (f.d[1] || 'doc') ? ' selected' : '') + '>' + x[1] + '（' + x[0] + '）</option>'; }).join('') + '</select></label>' +
        '<label>説明（一覧に出る1〜2行）<input type="text" id="mzMLead" value="' + esc(f.d[2] || '') + '"></label>' +
        '<label>元資料の名前（任意）<input type="text" id="mzMSrc" value="' + esc(f.d[3] || '') + '"></label>' +
        '<label>元資料のリンク（任意・PDFやドライブ）<input type="text" id="mzMLink" value="' + esc(f.d[4] || '') + '"></label>' +
        (f.mode === 'edit' ? '<div class="mz-help">マニュアル名を変えると、中の項目・お知らせの名前もまとめて変わります。</div>' : '<div class="mz-help">追加すると一覧の一番下に入ります。そのあと「② 項目を編集する」で中身を追加してください。</div>') +
        '<div class="mz-row"><button class="mz-b main" id="mzMSave" style="font-size:14px;padding:6px 16px">保存する</button><button class="mz-b" id="mzMCancel" style="font-size:14px;padding:6px 14px">やめる</button><span class="mz-err" id="mzMErr"></span></div></div>';
    }
    function blockHtml(b, i, n) {
      var isNew = b.date && b.date >= (function () { var d = new Date(Date.now() - 7 * 864e5); return d.getFullYear() + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + ('0' + d.getDate()).slice(-2); })();
      var editing = st.edit && st.edit.row === b.row && st.edit.mode === 'update';
      return '<div class="mz-blk' + (b.hidden ? ' hid' : '') + '"><div class="mz-bt"><span class="mz-tp">' + esc(b.type) + '</span>' + (b.hidden ? '<span class="mz-tp" style="background:#fde8eb;color:#c8102e">非表示</span>' : '') + (isNew ? '<span class="mz-new">NEW</span>' : '') +
        '<span>' + esc(b.date ? '追記 ' + b.date : '') + (b.upd ? '　更新 ' + esc(b.upd) : '') + '</span><span style="flex:1"></span>' +
        '<button class="mz-b" data-act="edit" data-row="' + b.row + '">✎ 直す</button>' +
        (i > 0 ? '<button class="mz-b" data-act="up" data-row="' + b.row + '" title="上へ">↑</button>' : '') + (i < n - 1 ? '<button class="mz-b" data-act="down" data-row="' + b.row + '" title="下へ">↓</button>' : '') +
        '<button class="mz-b" data-act="add" data-row="' + b.row + '">＋ この下に追加</button>' +
        '<button class="mz-b" data-act="hide" data-row="' + b.row + '">' + (b.hidden ? '表示に戻す' : '非表示') + '</button>' +
        '<button class="mz-b red" data-act="del" data-row="' + b.row + '">削除</button></div>' +
        (editing ? formHtml(st.edit) : preview(b)) +
        (st.edit && st.edit.mode === 'insert' && st.edit.after === b.row ? formHtml(st.edit) : '') + '</div>';
    }
    function draw() {
      var d = st.data;
      var h = '<style>' + CSS + '</style><section class="card"><h2>マニュアル編集</h2>' +
        '<p class="meta">ポータルの「マニュアル・資料」の中身を直せます。保存するとすぐにマニュアルに反映されます（ドライバーは開き直すと最新になります）。直した人と日時はシートに記録されます。</p>' +
        '<div class="mz-top"><label style="font-size:13px;font-weight:800">編集者名 <input class="mz-by" id="mzBy" value="' + esc(by()) + '" placeholder="例：渡辺"></label>' +
        '<button class="btn sub small" type="button" id="mzRe">↻ 最新にする</button>' + (d ? '<a class="btn sub small" href="' + esc(d.url) + '" target="_blank" rel="noopener">シートを開く</a><a class="btn sub small" href="../manual/" target="_blank" rel="noopener">マニュアルを見る</a>' : '') +
        '<label style="font-size:13px;display:flex;align-items:center;gap:4px"><input type="checkbox" id="mzHid"' + (st.showHidden ? ' checked' : '') + '>非表示の内容も出す</label></div>' +
        (st.msg ? '<p class="mz-ok">' + esc(st.msg) + '</p>' : '') + (st.err ? '<p class="mz-err">' + esc(st.err) + '</p>' : '');
      if (!d) { root.innerHTML = h + '<p class="meta">' + (st.err ? '' : '読み込んでいます…') + '</p></section>'; bindTop(); return; }
      h += '<h3 style="margin:12px 0 4px;color:#002c83">① マニュアルを選ぶ・並べ替える</h3><p class="meta">マニュアル・資料のページに出る順番です。名前を押すと、下にそのマニュアルの項目が出て編集できます。</p><div class="mz-mlist">' +
        d.manuals.map(function (m, i) {
          var n = d.body.filter(function (b) { return b.m === m[0]; }), its = {}; n.forEach(function (b) { its[b.item] = 1; });
          var ed = st.medit && st.medit.name === m[0];
          return '<div class="mz-mrow' + (m[0] === st.m ? ' on' : '') + '"><span class="mz-mi">' + (i + 1) + '</span><button class="mz-mname" data-m="' + esc(m[0]) + '">' + esc(m[0]) + '<small>項目 ' + Object.keys(its).length + '</small></button>' +
            (i > 0 ? '<button class="mz-b" data-mact="up" data-mn="' + esc(m[0]) + '" title="上へ">↑</button>' : '<span class="mz-sp"></span>') + (i < d.manuals.length - 1 ? '<button class="mz-b" data-mact="down" data-mn="' + esc(m[0]) + '" title="下へ">↓</button>' : '<span class="mz-sp"></span>') +
            '<button class="mz-b" data-mact="info" data-mn="' + esc(m[0]) + '">説明などを直す</button></div>' + (ed ? mformHtml(st.medit) : '');
        }).join('') + '</div>' + (st.medit && st.medit.mode === 'add' ? mformHtml(st.medit) : '<div class="mz-row"><button class="btn sub small" type="button" id="mzAddM">＋ 新しいマニュアルを追加</button></div>') +
        '<h3 style="margin:16px 0 4px;color:#002c83">② 「' + esc(st.m) + '」の項目を編集する</h3>';
      var its = items();
      h += '<p class="meta">項目 ' + its.length + '件（見出しを押すと開きます）</p>';
      its.forEach(function (it, ii) {
        var allHid = it.blocks.every(function (b) { return b.hidden; });
        if (!st.showHidden && allHid) return;
        var key = st.m + '|' + it.item, op = !!st.open[key];
        var newest = it.blocks.map(function (b) { return b.date || ''; }).sort().pop();
        h += '<div class="mz-item' + (allHid ? ' hid' : '') + '"><div class="mz-ih" data-tog="' + esc(key) + '"><span>' + (op ? '▼' : '▶') + '</span><b>' + esc(it.item) + '</b>' +
          '<span class="meta">' + it.blocks.length + 'ブロック' + (newest ? '・最終追記 ' + esc(newest) : '') + (allHid ? '・非表示' : '') + '</span>' +
          (ii > 0 ? '<button class="mz-b" data-iact="up" data-item="' + esc(it.item) + '" title="項目を上へ">↑</button>' : '') + (ii < its.length - 1 ? '<button class="mz-b" data-iact="down" data-item="' + esc(it.item) + '" title="項目を下へ">↓</button>' : '') +
          '<button class="mz-b" data-iact="rename" data-item="' + esc(it.item) + '">名前を変える</button><button class="mz-b" data-iact="hide" data-item="' + esc(it.item) + '" data-h="' + (allHid ? '0' : '1') + '">' + (allHid ? '項目を表示に戻す' : '項目を非表示') + '</button></div>';
        if (op) {
          var bl = it.blocks.filter(function (b) { return st.showHidden || !b.hidden; });
          h += '<div class="mz-ib">' + bl.map(function (b, i) { return blockHtml(b, i, bl.length); }).join('') + '</div>';
        }
        h += '</div>';
      });
      h += (st.edit && st.edit.mode === 'newItem' ? formHtml(st.edit) : '<div class="mz-row"><button class="btn" type="button" id="mzNewItem">＋ 「' + esc(st.m) + '」に新しい項目を追加</button></div>');
      root.innerHTML = h + '</section>';
      bindTop(); bind();
    }
    function bindTop() {
      var r = document.getElementById('mzRe'); if (r) r.onclick = function () { st.msg = ''; st.edit = null; load(); };
      var b = document.getElementById('mzBy'); if (b) b.onchange = function () { try { localStorage.setItem('mzBy', b.value.trim()); } catch (e) {} };
      var hd = document.getElementById('mzHid'); if (hd) hd.onchange = function () { st.showHidden = hd.checked; draw(); };
    }
    function find(row) { row = Number(row); return st.data.body.filter(function (b) { return b.row === row; })[0]; }
    function bind() {
      root.querySelectorAll('[data-m]').forEach(function (x) { x.onclick = function () { st.m = x.dataset.m; st.edit = null; st.medit = null; st.msg = ''; keep(); draw(); var t = root.querySelector('.mz-item'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }; });
      root.querySelectorAll('[data-tog]').forEach(function (x) { x.onclick = function (e) { if (e.target.closest('button')) return; var k = x.dataset.tog; if (st.open[k]) delete st.open[k]; else st.open[k] = 1; keep(); draw(); }; });
      root.querySelectorAll('[data-act]').forEach(function (x) {
        x.onclick = function () {
          var b = find(x.dataset.row); if (!b) return; var a = x.dataset.act; st.msg = '';
          if (a === 'edit') { st.edit = { mode: 'update', row: b.row, type: b.type, text: b.text, img: b.img, item: b.item }; draw(); return; }
          if (a === 'add') { st.edit = { mode: 'insert', after: b.row, type: '文章', text: '', img: '', item: b.item }; draw(); return; }
          if (a === 'up' || a === 'down') { save('move', { row: b.row, dir: a === 'up' ? -1 : 1, expect: ex(b) }, '並べ替えました。'); return; }
          if (a === 'hide') { save('hide', { row: b.row, hidden: !b.hidden, expect: ex(b) }, b.hidden ? '表示に戻しました。' : '非表示にしました（マニュアルには出ません。シートには残っています）。'); return; }
          if (a === 'del') { if (!confirm('このブロックを削除しますか？（シートの行が消えます。残しておきたいときは「非表示」を使ってください）\n\n' + b.type + '：' + String(b.text).slice(0, 60))) return; save('delete', { row: b.row, expect: ex(b) }, '削除しました。'); }
        };
      });
      root.querySelectorAll('[data-iact]').forEach(function (x) {
        x.onclick = function (e) {
          e.stopPropagation(); var it = x.dataset.item, a = x.dataset.iact; st.msg = '';
          if (a === 'up' || a === 'down') save('moveItem', { m: st.m, item: it, dir: a === 'up' ? -1 : 1 }, '項目を並べ替えました。');
          if (a === 'hide') save('hideItem', { m: st.m, item: it, hidden: x.dataset.h === '1' }, x.dataset.h === '1' ? '項目を非表示にしました。' : '項目を表示に戻しました。');
          if (a === 'rename') { var nn = prompt('新しい項目名', it); if (nn && nn.trim() && nn.trim() !== it) save('renameItem', { m: st.m, item: it, to: nn.trim() }, '項目名を変えました。').then(function () { st.open[st.m + '|' + nn.trim()] = 1; keep(); draw(); }, function () {}); }
        };
      });
      root.querySelectorAll('[data-mact]').forEach(function (x) {
        x.onclick = function () {
          var nm = x.dataset.mn, a = x.dataset.mact; st.msg = '';
          if (a === 'up' || a === 'down') { save('moveManual', { name: nm, dir: a === 'up' ? -1 : 1 }, 'マニュアルの順番を変えました。'); return; }
          if (a === 'info') { var row = st.data.manuals.filter(function (m) { return m[0] === nm; })[0]; st.medit = { mode: 'edit', name: nm, d: row.slice() }; draw(); }
        };
      });
      var am = document.getElementById('mzAddM'); if (am) am.onclick = function () { st.medit = { mode: 'add', d: ['', 'doc', '', '', ''] }; draw(); var f = document.getElementById('mzMName'); if (f) f.focus(); };
      var mf = document.getElementById('mzMForm');
      if (mf) {
        mf.scrollIntoView({ block: 'nearest' });
        document.getElementById('mzMCancel').onclick = function () { st.medit = null; draw(); };
        document.getElementById('mzMSave').onclick = function () {
          var g = function (id) { return document.getElementById(id).value.trim(); };
          var row = [g('mzMName'), g('mzMIcon'), g('mzMLead'), g('mzMSrc'), g('mzMLink')];
          if (!row[0]) { document.getElementById('mzMErr').textContent = 'マニュアル名を入れてください'; return; }
          var E = st.medit;
          save(E.mode === 'add' ? 'addManual' : 'updateManual', { name: E.name || '', row: row }, E.mode === 'add' ? 'マニュアルを追加しました。続けて項目を追加してください。' : 'マニュアルの説明などを保存しました。').then(function () { st.medit = null; st.m = row[0]; keep(); draw(); }, function () {});
        };
      }
      var ni = document.getElementById('mzNewItem'); if (ni) ni.onclick = function () { st.edit = { mode: 'newItem', type: '文章', text: '', img: '', item: '' }; draw(); var f = document.getElementById('mzItem'); if (f) f.focus(); };
      bindForm();
    }
    function bindForm() {
      var f = document.getElementById('mzForm'); if (!f) return;
      var E = st.edit, $ = function (id) { return document.getElementById(id); };
      f.scrollIntoView({ block: 'nearest' });
      var pv = function () { $('mzPv').innerHTML = preview({ type: $('mzType').value, text: $('mzText').value, img: $('mzImg').value }); };
      $('mzType').onchange = function () { var t = $('mzType').value; $('mzHelp').textContent = HELP[t] || ''; $('mzImgBox').hidden = t !== '画像'; pv(); };
      $('mzText').oninput = pv; $('mzImg').oninput = pv; pv();
      $('mzNotice').onchange = function () { $('mzNoticeBox').hidden = !$('mzNotice').checked; };
      $('mzFile').onchange = function () {
        var file = $('mzFile').files[0]; if (!file) return;
        $('mzFErr').textContent = '画像を保存しています…';
        shrink(file).then(function (o) { return api('manualApiImage', [o.name, o.mime, o.b64]); }).then(function (r) { $('mzImg').value = r.url; $('mzFErr').textContent = ''; pv(); }, function (e) { $('mzFErr').textContent = '画像を保存できませんでした：' + e.message; });
      };
      $('mzCancel').onclick = function () { st.edit = null; draw(); };
      $('mzSave').onclick = function () {
        var p = { type: $('mzType').value, text: $('mzText').value.replace(/\s+$/, ''), img: $('mzImg').value.trim() };
        var item = E.mode === 'newItem' ? $('mzItem').value.trim() : E.item;
        if (E.mode === 'newItem' && !item) { $('mzFErr').textContent = '項目名を入れてください'; return; }
        if (p.type === '画像' && !p.img) { $('mzFErr').textContent = '画像を選んでください'; return; }
        if (p.type !== '画像' && !p.text.trim()) { $('mzFErr').textContent = '内容を入れてください'; return; }
        var notice = $('mzNotice').checked ? { m: st.m, item: item, title: $('mzNTitle').value.trim(), text: $('mzNText').value.trim() } : null;
        if (notice && !notice.title) { $('mzFErr').textContent = 'お知らせのタイトルを入れてください'; return; }
        var pr;
        if (E.mode === 'update') { var b = find(E.row); pr = save('update', { row: E.row, expect: ex(b), type: p.type, text: p.text, img: p.img, stampDate: $('mzStamp').checked }); }
        else if (E.mode === 'insert') { var a = find(E.after); pr = save('insert', { after: E.after, expect: ex(a), m: st.m, item: item, type: p.type, text: p.text, img: p.img }); }
        else { pr = save('insert', { after: 0, m: st.m, item: item, type: p.type, text: p.text, img: p.img }); st.open[st.m + '|' + item] = 1; keep(); }
        if (notice) pr.then(function () { return save('notice', notice, '保存して、お知らせにも載せました。'); }, function () {});
      };
    }
    /* 画像は長い辺1600pxまで縮めてから送る */
    function shrink(file) {
      return new Promise(function (ok, ng) {
        var rd = new FileReader();
        rd.onload = function () {
          var img = new Image();
          img.onload = function () {
            var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
            c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            var u = c.toDataURL('image/jpeg', 0.85);
            ok({ name: (file.name || 'manual').replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', b64: u.split(',')[1] });
          };
          img.onerror = function () { ng(new Error('画像を読み込めませんでした')); };
          img.src = rd.result;
        };
        rd.onerror = function () { ng(new Error('ファイルを読み込めませんでした')); };
        rd.readAsDataURL(file);
      });
    }
    draw(); load();
  };
})();
