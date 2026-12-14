/* 12/14 追加：管理者サイト「アンケート」タブ（作成・編集・公開/停止・削除・結果）
   保存先：体温・PVTの記録ブックのシート「アンケート」「アンケート回答」（管理者サイトのApps Script経由） */
window.ankeAdmin = function (D, root) {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var each = function (q, f) { Array.prototype.forEach.call(root.querySelectorAll(q), f); };
  var busyEl = document.getElementById('adbusy');
  function run(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (busyEl) busyEl.hidden = false;
    return window.__api({ api: fn, args: [D.token].concat(args) }).then(function (r) {
      if (busyEl) busyEl.hidden = true;
      if (r && r.ok) return r.result; throw new Error(r && r.error || '通信に失敗しました');
    }, function (e) { if (busyEl) busyEl.hidden = true; throw new Error('通信に失敗しました。もう一度押してください。'); });
  }
  function err(e) { alert(e.message || e); }
  var L = null, ST = { open: '受付中', before: '受付前', after: '受付終了', stop: '停止中' };
  var CSS = '<style>' +
    '#ankeApp table{border-collapse:collapse;width:100%;font-size:14px}#ankeApp th,#ankeApp td{border-bottom:1px solid #e6eaf1;padding:8px 6px;text-align:left;vertical-align:top}' +
    '#ankeApp th{background:#e8eef9;color:#002c83;font-size:13px}#ankeApp .pill{font-size:11px;font-weight:900;border-radius:99px;padding:2px 9px;white-space:nowrap}' +
    '#ankeApp .p-open{background:#e3f3e8;color:#1e7b3c}#ankeApp .p-before{background:#fff4e0;color:#b26100}#ankeApp .p-after,#ankeApp .p-stop{background:#eceef2;color:#5f6878}' +
    '#ankeApp .ab{font:inherit;font-weight:900;border-radius:10px;padding:6px 12px;cursor:pointer;border:2px solid #002c83;background:#002c83;color:#fff;font-size:13px;margin:2px}' +
    '#ankeApp .ab.sub{background:#fff;color:#002c83}#ankeApp .ab.gold{background:#b48044;border-color:#b48044;font-size:15px;padding:8px 14px}#ankeApp .ab.red{background:#fff;color:#c62828;border-color:#e57373}' +
    '#ankeApp .f{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px 14px}#ankeApp .f label{display:block;font-size:12px;color:#5f6878;font-weight:700}' +
    '#ankeApp .f input,#ankeApp .f select,#ankeApp .f textarea,#ankeApp .it input,#ankeApp .gen input{width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #d0d7e2;border-radius:8px;background:#fff}' +
    '#ankeApp .f .wide{grid-column:1/-1}#ankeApp h3{font-size:15px;margin:16px 0 6px;color:#002c83}' +
    '#ankeApp .help{background:#f7f9fc;border:1px solid #e1e7f0;border-radius:10px;padding:8px 12px;font-size:13px;margin:8px 0}' +
    '#ankeApp .gen{display:flex;flex-wrap:wrap;gap:8px;align-items:end;background:#fffaf2;border:1px solid #f0c27a;border-radius:10px;padding:8px 12px;margin:8px 0}#ankeApp .gen label{font-size:12px;color:#5f6878;font-weight:700}#ankeApp .gen input{width:auto}' +
    '#ankeApp .err{color:#c62828;font-weight:700;font-size:13px}#ankeApp .meta2{font-size:13px;color:#5f6878}' +
    '</style>';
  function dtLabel(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if (!m) return ''; var d = new Date(+m[1], +m[2] - 1, +m[3]); return (+m[2]) + '/' + (+m[3]) + '（' + '日月火水木金土'.charAt(d.getDay()) + '）' + (+m[4]) + ':' + m[5]; }
  function state(sv, now) { if (sv.status !== '公開' && sv.status !== 'テスト') return 'stop'; if (sv.start && now < sv.start) return 'before'; if (sv.end && now >= sv.end) return 'after'; return 'open'; }
  function find(id) { return L.surveys.filter(function (s) { return s.id === id; })[0]; }

  function list() {
    root.innerHTML = CSS + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0">アンケート</h2><button class="ab gold" id="ak-new">＋ 新しいアンケートを作る</button></div>' +
      '<p class="meta2">受付中・受付前のアンケートが、ドライバーのポータルのいちばん上に出ます（2件以上のときはタイトルだけが並びます）。回答は <a href="' + esc(L.sheet) + '" target="_blank" rel="noopener">スプレッドシート「アンケート回答」</a> にも1行ずつ残ります。</p>' +
      (L.surveys.length ? '<table><tr><th>タイトル</th><th>受付期間</th><th>状態</th><th>回答</th><th></th></tr>' + L.surveys.slice().reverse().map(function (sv) {
        var s = state(sv, L.now);
        return '<tr><td><b>' + esc(sv.title) + '</b><div class="meta2">' + (sv.mode === 'multi' ? '複数選択' : '1つ選択') + '・項目 ' + sv.items.length + '件' + (sv.url ? '・会議URLあり' : '') +
          (sv.anon ? '・<b style="color:#8a5a1c">匿名</b>' : '') + (sv.cm && sv.cm !== 'なし' ? '・コメント' + esc(sv.cm) : '') + '</div></td>' +
          '<td>' + esc(dtLabel(sv.start) || '指定なし') + '<br>〜 ' + esc(dtLabel(sv.end) || '指定なし') + '</td>' +
          '<td><span class="pill p-' + s + '">' + ST[s] + '</span>' + (sv.status === 'テスト' ? '<div><span class="pill" style="background:#fff4e0;color:#b26100">テスト（ホームに出さない）</span></div><a class="meta2" href="../anke/?id=' + encodeURIComponent(sv.id) + '&preview=1" target="_blank" rel="noopener">ドライバー画面で試す ›</a>' : '') + '</td><td><b>' + (sv.n || 0) + '</b> 名</td>' +
          '<td style="white-space:nowrap"><button class="ab" data-res="' + esc(sv.id) + '">結果</button><button class="ab sub" data-ed="' + esc(sv.id) + '">編集</button>' +
          '<button class="ab sub" data-tg="' + esc(sv.id) + '">' + (sv.status === '公開' ? '停止する' : '公開する') + '</button><button class="ab red" data-del="' + esc(sv.id) + '">削除</button></td></tr>';
      }).join('') + '</table>' : '<p class="meta2">まだアンケートはありません。「＋ 新しいアンケートを作る」から作ってください。</p>');
    $('ak-new').onclick = function () { edit(null); };
    each('[data-res]', function (b) { b.onclick = function () { result(b.getAttribute('data-res')); }; });
    each('[data-ed]', function (b) { b.onclick = function () { edit(b.getAttribute('data-ed')); }; });
    each('[data-tg]', function (b) { b.onclick = function () { var sv = find(b.getAttribute('data-tg')); run('ankeApiStatus', sv.id, sv.status === '公開' ? '停止' : '公開').then(function (r) { L = r; list(); }, err); }; });
    each('[data-del]', function (b) { b.onclick = function () {
      var sv = find(b.getAttribute('data-del'));
      if (!confirm('「' + sv.title + '」を削除しますか？\nドライバーの画面からも消えます（回答はスプレッドシートに残ります）。')) return;
      run('ankeApiDelete', sv.id).then(function (r) { L = r; list(); }, err);
    }; });
  }

  function edit(id) {
    var sv = id ? JSON.parse(JSON.stringify(find(id))) : { id: '', title: '', desc: '', start: '', end: '', mode: 'single', cut: 0, cancel: true, status: '公開', anon: false, cm: 'なし', cmLabel: '', url: '', urlNote: '',
      items: [{ id: '', label: '', at: '', cap: '' }, { id: '', label: '', at: '', cap: '' }] };
    root.innerHTML = CSS + '<h2>' + (id ? 'アンケートを編集' : '新しいアンケートを作る') + '</h2>' +
      '<h3>① 基本の設定</h3><div class="f">' +
      '<div class="wide"><label>タイトル（ホーム画面にはこれだけが出ます）</label><input id="e-title" value="' + esc(sv.title) + '" placeholder="例：ポータル説明会 参加申込"></div>' +
      '<div class="wide"><label>説明（回答画面のいちばん上に出ます）</label><textarea id="e-desc" rows="2" placeholder="例：参加したい日を選んでください（複数可）">' + esc(sv.desc) + '</textarea></div>' +
      '<div><label>受付開始</label><input type="datetime-local" id="e-start" value="' + esc(sv.start) + '"></div>' +
      '<div><label>受付終了</label><input type="datetime-local" id="e-end" value="' + esc(sv.end) + '"></div>' +
      '<div><label>選び方</label><select id="e-mode"><option value="single"' + (sv.mode !== 'multi' ? ' selected' : '') + '>1つだけ選ぶ</option><option value="multi"' + (sv.mode === 'multi' ? ' selected' : '') + '>複数選べる</option></select></div>' +
      '<div><label>日時のある項目の締め切り</label><select id="e-cut">' + [0, 15, 30, 60, 120].map(function (m) { return '<option value="' + m + '"' + (Number(sv.cut) === m ? ' selected' : '') + '>' + (m ? '開始' + m + '分前まで' : '開始時刻まで') + '</option>'; }).join('') + '</select></div>' +
      '<div><label>取り消し</label><select id="e-cancel"><option value="1"' + (sv.cancel ? ' selected' : '') + '>ドライバーが取り消せる</option><option value="0"' + (!sv.cancel ? ' selected' : '') + '>取り消しできない</option></select></div>' +
      '<div><label>回答者</label><select id="e-anon"><option value="0"' + (!sv.anon ? ' selected' : '') + '>名前あり</option><option value="1"' + (sv.anon ? ' selected' : '') + '>匿名（名前を記録しない）</option></select></div>' +
      '<div><label>理由・コメント欄</label><select id="e-cm">' + ['なし', '任意', '必須'].map(function (x) { return '<option' + ((sv.cm || 'なし') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div><label>コメント欄の見出し</label><input id="e-cmlabel" value="' + esc(sv.cmLabel) + '" placeholder="例：選んだ理由・ご意見"></div>' +
      '<div><label>公開</label><select id="e-status">' + [['公開', '公開（ドライバーのホームに出す）'], ['テスト', 'テスト（URLを知っている人だけ）'], ['停止', '停止']].map(function (x) { return '<option value="' + x[0] + '"' + ((sv.status || '停止') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="wide"><label>会議のURL（任意・回答した人にだけ「会議に参加する」ボタンで表示）</label><input id="e-url" value="' + esc(sv.url) + '" placeholder="例：https://teams.microsoft.com/l/meetup-join/..."></div>' +
      '<div class="wide"><label>URLの補足（任意）</label><input id="e-urlnote" value="' + esc(sv.urlNote) + '" placeholder="例：開始10分前から入れます。マイクはミュートで参加してください。"></div>' +
      '</div>' +
      '<div class="help"><b>公開</b>の「テスト」は、ドライバーのホームには出さず、一覧の「ドライバー画面で試す」から自分で回答を試せます。試した回答は「結果」に残るので、本番前に取り消してください。</div>' +
      '<div class="help">受付期間の外は、ドライバー画面に「受付開始前」と出て回答できません。受付終了を過ぎると、ホーム画面から自動で消えます。<b>匿名</b>にすると名前の欄が出ず、結果にも名前が出ません（同じスマホからの二重回答は防ぎます）。</div>' +
      '<h3>② 選ぶ項目</h3>' +
      '<div class="help">項目は日時でも、日時以外（サイズ・テーマ・拠点など）でもOKです。<b>日時</b>を入れた項目だけ「締め切り」が効きます。<b>定員</b>は空欄なら制限なし（人数だけ数えます）。</div>' +
      '<div class="gen"><b style="width:100%;font-size:13px;color:#8a5a1c">日時の項目をまとめて作る（説明会など）</b>' +
      '<div><label>開始日</label><br><input type="date" id="g-from"></div><div><label>終了日</label><br><input type="date" id="g-to"></div>' +
      '<div><label>時刻（カンマ区切り・「15:00-16:00」も可）</label><br><input id="g-times" value="15:00-16:00" style="width:170px"></div><div><label>定員</label><br><input id="g-cap" type="number" min="0" placeholder="なし" style="width:80px"></div>' +
      '<button class="ab sub" id="g-run">項目を作る</button></div>' +
      '<table class="it"><tr><th style="width:44%">項目名</th><th style="width:28%">日時（任意）</th><th style="width:12%">定員（任意）</th><th></th></tr><tbody id="e-items"></tbody></table>' +
      '<button class="ab sub" id="e-add">＋ 項目を追加</button>' +
      '<div id="e-err" class="err" style="margin-top:8px"></div>' +
      '<div style="margin-top:12px"><button class="ab gold" id="e-save">保存する</button> <button class="ab sub" id="e-back">やめる</button></div>';
    var items = sv.items.slice();
    function drawItems() {
      $('e-items').innerHTML = items.map(function (it, i) {
        return '<tr><td><input data-k="label" data-i="' + i + '" value="' + esc(it.label) + '" placeholder="例：M／12/15（火）15:00〜16:00"></td>' +
          '<td><input type="datetime-local" data-k="at" data-i="' + i + '" value="' + esc(it.at) + '"></td>' +
          '<td><input type="number" min="0" data-k="cap" data-i="' + i + '" value="' + esc(it.cap) + '"></td>' +
          '<td style="white-space:nowrap"><button class="ab sub" data-up="' + i + '">↑</button><button class="ab red" data-rm="' + i + '">削除</button></td></tr>';
      }).join('');
      each('#e-items input', function (inp) { inp.oninput = function () { items[+inp.getAttribute('data-i')][inp.getAttribute('data-k')] = inp.value; }; });
      each('[data-rm]', function (b) { b.onclick = function () { var i = +b.getAttribute('data-rm'); if (id && items[i].id && !confirm('この項目を削除しますか？（すでに回答があれば、その回答は数えられなくなります）')) return; items.splice(i, 1); drawItems(); }; });
      each('[data-up]', function (b) { b.onclick = function () { var i = +b.getAttribute('data-up'); if (i > 0) { var t = items[i - 1]; items[i - 1] = items[i]; items[i] = t; drawItems(); } }; });
    }
    drawItems();
    $('e-add').onclick = function () { items.push({ id: '', label: '', at: '', cap: '' }); drawItems(); };
    $('g-run').onclick = function () {
      var f = $('g-from').value, t = $('g-to').value, ts = $('g-times').value.split(/[,、\s]+/).filter(Boolean), cap = $('g-cap').value;
      if (!f || !t || !ts.length) { $('e-err').textContent = '開始日・終了日・時刻を入れてください'; return; }
      var W = '日月火水木金土', p = f.split('-'), q = t.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), end = new Date(+q[0], +q[1] - 1, +q[2]), add = [];
      for (; d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) ts.forEach(function (tm) {
        var hm = tm.match(/^(\d{1,2}):(\d{2})(?:[-〜~ー](\d{1,2}:\d{2}))?$/); if (!hm) return;
        var iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + 'T' + ('0' + hm[1]).slice(-2) + ':' + hm[2];
        add.push({ id: 'g' + iso.replace(/\D/g, ''), label: (d.getMonth() + 1) + '/' + d.getDate() + '（' + W.charAt(d.getDay()) + '）' + hm[1] + ':' + hm[2] + '〜' + (hm[3] || ''), at: iso, cap: cap });
      });
      items = items.filter(function (it) { return String(it.label).trim() || it.at; }).concat(add); $('e-err').textContent = add.length + '件の項目を作りました。'; drawItems();
    };
    $('e-back').onclick = list;
    $('e-save').onclick = function () {
      var o = { id: sv.id, title: $('e-title').value.trim(), desc: $('e-desc').value.trim(), start: $('e-start').value, end: $('e-end').value, mode: $('e-mode').value, cut: Number($('e-cut').value),
        cancel: $('e-cancel').value === '1', anon: $('e-anon').value === '1', cm: $('e-cm').value, cmLabel: $('e-cmlabel').value.trim(), status: $('e-status').value,
        url: $('e-url').value.trim(), urlNote: $('e-urlnote').value.trim(), items: items.filter(function (it) { return String(it.label).trim(); }) };
      if (!o.title) return ($('e-err').textContent = 'タイトルを入れてください');
      if (!o.items.length) return ($('e-err').textContent = '項目を1つ以上入れてください');
      if (o.start && o.end && o.start >= o.end) return ($('e-err').textContent = '受付終了は受付開始より後にしてください');
      if (o.url && !/^https?:\/\//.test(o.url)) return ($('e-err').textContent = '会議のURLは https:// から始まる形で入れてください');
      if (id && sv.anon !== o.anon && !confirm('「回答者（名前あり／匿名）」を変えます。すでにある回答の見え方も変わります。よろしいですか？')) return;
      run('ankeApiSave', o).then(function (r) { L = r; list(); }, function (e) { $('e-err').textContent = e.message; });
    };
  }

  function result(id) {
    run('ankeApiResult', id).then(function (R) {
      var sv = R.sv, names = {};
      R.answers.forEach(function (a) { names[a.name] = 1; });
      var not = sv.anon ? [] : R.roster.filter(function (m) { return !names[m.n]; });
      var bases = {}; not.forEach(function (m) { var b = m.base || '拠点未入力'; (bases[b] = bases[b] || []).push(m.n); });
      var cm = sv.cm && sv.cm !== 'なし';
      root.innerHTML = CSS + '<button class="ab sub" id="r-back">‹ 一覧へ戻る</button>' +
        '<h2 style="margin-top:10px">' + esc(sv.title) + '</h2><p class="meta2">受付 ' + esc(dtLabel(sv.start) || '指定なし') + ' 〜 ' + esc(dtLabel(sv.end) || '指定なし') + '　／　回答 <b>' + R.answers.length + '</b> 名' + (sv.anon ? '（匿名）' : '') +
        '　／　<a href="' + esc(R.sheet) + '" target="_blank" rel="noopener">スプレッドシートで見る</a></p>' +
        '<h3>項目ごとの人数</h3><table><tr><th>項目</th><th>人数</th>' + (sv.anon ? '' : '<th>回答した人</th>') + '</tr>' +
        sv.items.map(function (it) {
          var who = R.answers.filter(function (a) { return a.items.indexOf(it.id) >= 0; });
          return '<tr><td>' + esc(it.label) + '</td><td><b>' + who.length + '</b>' + (it.cap !== '' && it.cap != null ? ' / ' + esc(it.cap) : '') + '</td>' + (sv.anon ? '' : '<td>' + (who.map(function (a) { return esc(a.name); }).join('、') || '<span class="meta2">—</span>') + '</td>') + '</tr>';
        }).join('') + '</table>' +
        '<h3>回答一覧（新しい順）</h3>' + (R.answers.length ? '<table><tr><th>回答日時</th>' + (sv.anon ? '' : '<th>名前</th>') + '<th>選んだ項目</th>' + (cm ? '<th>' + esc(sv.cmLabel || '理由・コメント') + '</th>' : '') + '</tr>' +
        R.answers.slice().sort(function (a, b) { return a.t < b.t ? 1 : -1; }).map(function (a) {
          return '<tr><td>' + esc(a.t) + '</td>' + (sv.anon ? '' : '<td>' + esc(a.name) + '</td>') + '<td>' + a.items.map(function (x) { var it = sv.items.filter(function (i) { return i.id === x; })[0]; return it ? esc(it.label) : ''; }).filter(Boolean).join('、') + '</td>' + (cm ? '<td>' + esc(a.note) + '</td>' : '') + '</tr>';
        }).join('') + '</table>' : '<p class="meta2">まだ回答はありません。</p>') +
        (sv.anon ? '<h3>まだ回答していない人</h3><p class="meta2">匿名のアンケートのため、誰が回答したか・していないかはわかりません。</p>' :
          '<h3>まだ回答していない人（' + not.length + '名・メンバー表から）</h3>' + (not.length ? Object.keys(bases).sort().map(function (b) { return '<p style="margin:4px 0"><b>' + esc(b) + '</b>：' + bases[b].map(esc).join('、') + '</p>'; }).join('') : '<p>全員回答済みです。</p>'));
      $('r-back').onclick = list;
    }, err);
  }

  root.innerHTML = '<p class="meta2">読み込み中…</p>';
  run('ankeApiList').then(function (r) { L = r; list(); }, function (e) { root.innerHTML = '<p class="err">読み込めませんでした：' + esc(e.message) + '</p>'; });
};
