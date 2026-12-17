/* 管理者サイト「在籍者」タブ（12/17）
   PVT報告の「名簿」シートを全アプリ共通の在籍者リストとして管理する。退職日を過ぎた人・離籍の人は、各アプリの名前の候補から消える（過去の記録は残す） */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function normD(s) { var m = String(s || '').match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  function md(s) { var p = normD(s).split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) : ''; }
  var ST = { active: '在籍', leaving: '退職予定', gone: '離籍', fresh: '新規（未確認）', coming: '入社予定' };
  function statusOf(r, today) {
    var rt = normD(r.retire);
    if (!r.active) return 'gone';
    if (r.dms && r.dms.status === '離籍') return 'gone';
    if (rt && rt < today) return 'gone';
    if (rt) return 'leaving';
    var jn = normD(r.join);
    if (jn && jn > today) return 'coming';
    if (!r.confirmed && /アプリから新規登録/.test(r.src || '')) return 'fresh';
    return 'active';
  }
  /* 添乗記録：記録なし・次の回が未実施は要対応 */
  function tenjoOf(r, today) {
    var t = r.tenjo;
    if (!t) return { need: true, html: '<span style="color:#c8102e;font-weight:800">記録なし</span>' };
    var base = t.last ? '最終 ' + esc(md(t.last)) + '（' + t.times + '回）' : (t.unknown ? '日付不明（' + t.times + '回）' : '');
    if (t.pending) return { need: true, html: base + '<br><span style="color:#b26a00;font-weight:800">' + (t.times + 1) + '回目 未実施</span>' };
    if (!t.last) return { need: true, html: base };
    return { need: false, html: base };
  }
  var CSS = '#rsApp .rs-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#rsApp .rs-sum{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#rsApp .rs-sum button{font:inherit;font-size:13px;font-weight:800;border:2px solid #d9dfea;background:#fff;border-radius:99px;padding:3px 12px;cursor:pointer}#rsApp .rs-sum button.on{background:#002c83;border-color:#002c83;color:#fff}' +
    '#rsApp .rs-sum .fresh{border-color:#e0a800;color:#7a5200}#rsApp .rs-sum .fresh.on{background:#e0a800;color:#fff}' +
    '#rsApp .rs-flt{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:6px 0}#rsApp .rs-flt label{font-size:12px;font-weight:800;color:#5f6878}#rsApp .rs-flt select,#rsApp .rs-flt input{display:block;font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-tbl{width:100%;border-collapse:collapse;font-size:14px}#rsApp .rs-tbl th{background:#e8ecf5;color:#002c83;text-align:left;padding:6px;position:sticky;top:0;font-size:12px;white-space:nowrap}#rsApp .rs-tbl td{border-bottom:1px solid #e6eaf2;padding:5px 6px;vertical-align:middle}' +
    '#rsApp .rs-tbl tr.gone td{background:#f4f5f8;color:#8a93a3}#rsApp .rs-tbl tr.fresh td{background:#fff8e1}#rsApp .rs-tbl tr.leaving td{background:#fdf0f2}' +
    '#rsApp .rs-b{font-size:12px;font-weight:900;border-radius:99px;padding:1px 9px;white-space:nowrap}#rsApp .rs-b.active{background:#e3f3ea;color:#1d7a46}#rsApp .rs-b.leaving{background:#fde8eb;color:#c8102e}#rsApp .rs-b.gone{background:#e6e9ef;color:#5f6878}#rsApp .rs-b.fresh{background:#ffe9a8;color:#7a5200}#rsApp .rs-b.coming{background:#e0ecff;color:#1c5fa8}#rsApp .rs-tbl tr.coming td{background:#f2f7ff}' +
    '#rsApp .rs-cand{border:2px solid #1c5fa8;border-radius:12px;padding:10px;margin:10px 0;background:#f6f9ff}#rsApp .rs-cand h3{margin:0 0 4px;color:#1c5fa8;font-size:15px}#rsApp .rs-cand table{border-collapse:collapse;font-size:14px;width:100%}#rsApp .rs-cand td{padding:4px 6px;border-top:1px solid #dbe5f5}#rsApp .rs-cand input{font:inherit;font-size:14px;padding:3px 6px;border:1px solid #c9d1df;border-radius:6px}' +
    '#rsApp .rs-tbl input,#rsApp .rs-tbl select{font:inherit;font-size:14px;padding:3px 6px;border:1px solid #c9d1df;border-radius:6px;max-width:100%}#rsApp .rs-tbl input.nm{font-weight:800;width:9em}#rsApp .rs-tbl input.yo{width:8em}#rsApp .rs-tbl input[type=date]{width:9.5em}' +
    '#rsApp .rs-btn{font:inherit;font-size:12px;font-weight:800;border:1px solid #c9d1df;background:#fff;border-radius:7px;padding:3px 9px;cursor:pointer;white-space:nowrap}#rsApp .rs-btn.main{background:#b48044;border-color:#b48044;color:#fff}#rsApp .rs-btn.red{color:#c8102e;border-color:#f0a3b0}' +
    '#rsApp .rs-last{font-size:12px;color:#5f6878;white-space:nowrap}#rsApp .rs-msg{font-weight:800;font-size:13px;margin:6px 0}#rsApp .rs-msg.ok{color:#1d7a46}#rsApp .rs-msg.ng{color:#c8102e}' +
    '#rsApp .rs-add{border:2px dashed #c9d1df;border-radius:12px;padding:10px;margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:end}#rsApp .rs-add label{font-size:12px;font-weight:800;color:#5f6878}#rsApp .rs-add input,#rsApp .rs-add select{display:block;font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-by{font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;width:8em}';
  window.rosterAdmin = function (D, root) {
    var st = { data: null, f: 'now', q: '', msg: '', err: '' };
    try { var s0 = JSON.parse(sessionStorage.getItem('rsState') || '{}'); if (s0.f) st.f = s0.f;  } catch (e) {}
    function keep() { try { sessionStorage.setItem('rsState', JSON.stringify({ f: st.f })); } catch (e) {} }
    function by() { try { return localStorage.getItem('mzBy') || ''; } catch (e) { return ''; } }
    function api(fn, args) { return window.__api({ api: fn, args: [D.token].concat(args || []) }).then(function (r) { if (r && r.ok) return r.result; throw new Error((r && r.error) || '通信に失敗しました'); }); }
    function busy(on) { var b = document.getElementById('adbusy'); if (b) b.hidden = !on; }
    function load() { busy(true); api('rosterApiData', []).then(function (d) { busy(false); st.data = d; draw(); }, function (e) { busy(false); st.err = e.message; draw(); }); }
    function save(op, p, ok) {
      var name = (document.getElementById('rsBy') || {}).value || by();
      if (!String(name).trim()) {
        st.err = '先に、いちばん上の「編集者名」にあなたの名前を入れてください（だれが直したかを残すためです）'; st.msg = ''; draw();
        var bi = document.getElementById('rsBy'); if (bi) { bi.style.borderColor = '#c8102e'; bi.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(function () { bi.focus(); }, 300); }
        return Promise.reject(new Error('no by'));
      }
      try { localStorage.setItem('mzBy', name.trim()); } catch (e) {}
      busy(true); st.err = ''; st.msg = '';
      return api('rosterApiSave', [op, p, name.trim()]).then(function (d) { busy(false); st.data = d; st.msg = ok; draw(); }, function (e) { busy(false); st.err = e.message; draw(); throw e; });
    }
    function draw() {
      var d = st.data, today = d ? d.today : iso(new Date());
      var h = '<style>' + CSS + '</style><section class="card"><h2>在籍者</h2>' +
        '<p class="meta">PVT報告・アンケートなど、名前を入れるアプリ共通の在籍者リストです。<b>退職日を入れておくと、その日を過ぎた時点で自動で「離籍」になり</b>、各アプリの名前の候補から消えます（過去の報告・記録は残ります）。添乗記録は「添乗記録 確認リスト」から自動で出します（記録なし・次の回が未実施は「添乗 要対応」）。ドライバーが新しい名前で報告すると「新規（未確認）」として自動で追加されるので、名前とフリガナを確認して「確認済み」にしてください（DMSの提出者リストにも追加されます）。</p>' +
        '<div class="rs-top"><label style="font-size:13px;font-weight:800">編集者名 <input class="rs-by" id="rsBy" value="' + esc(by()) + '" placeholder="例：渡辺"></label><button class="btn sub small" type="button" id="rsRe">↻ 最新にする</button>' + (d && d.url ? '<a class="btn sub small" href="' + esc(d.url) + '" target="_blank" rel="noopener">シートを開く</a>' : '') + '</div>' +
        (st.msg ? '<p class="rs-msg ok">' + esc(st.msg) + '</p>' : '') + (st.err ? '<p class="rs-msg ng">' + esc(st.err) + '</p>' : '');
      if (!d) { root.innerHTML = h + '<p class="meta">' + (st.err ? '' : '読み込んでいます…') + '</p></section>'; bindTop(); return; }
      var rows = d.rows.map(function (r) { r.st = statusOf(r, today); return r; });
      var cnt = { now: 0, active: 0, fresh: 0, leaving: 0, gone: 0, coming: 0, tenjo: 0, all: rows.length };
      rows.forEach(function (r) { r.tj = tenjoOf(r, today); cnt[r.st]++; if (r.st !== 'gone') { cnt.now++; if (r.tj.need) cnt.tenjo++; } });
      var F = [['now', '在籍中（全員）'], ['fresh', '新規（未確認）'], ['coming', '入社予定'], ['leaving', '退職予定'], ['gone', '離籍'], ['tenjo', '添乗 要対応'], ['all', 'すべて']];
      h += '<div class="rs-sum">' + F.map(function (f) { return '<button type="button" class="' + (f[0] === 'fresh' ? 'fresh ' : '') + (st.f === f[0] ? 'on' : '') + '" data-f="' + f[0] + '">' + f[1] + ' ' + cnt[f[0]] + '人</button>'; }).join('') + '</div>';
      var cand = d.cands || [];
      if (cand.length) {
        h += '<div class="rs-cand"><h3>採用リストから追加（' + cand.length + '人）</h3><p class="meta" style="margin:0 0 6px">「求人応募者 対応状況」の対応中リストで「採否：採用」になっていて、まだ在籍者にいない人です。名前・フリガナを確認し、<b>入社日</b>を入れて「追加」を押してください。入社日までは「入社予定」で、入社日から各アプリの名前の候補に出ます。</p><table>' +
          cand.map(function (c, i) { return '<tr data-ci="' + i + '"><td><input class="cn" value="' + esc(c.name) + '" style="width:9em;font-weight:800"></td><td><input class="ck" value="' + esc(c.kana || '') + '" placeholder="フリガナ" style="width:10em"></td><td style="white-space:nowrap"><label style="font-size:12px;font-weight:800;color:#5f6878">入社日 <input type="date" class="cj"></label></td><td class="rs-last">' + esc(c.note || '') + '</td><td><button class="rs-btn main" data-cadd="' + i + '">追加</button></td></tr>'; }).join('') + '</table></div>';
      }
      h += '<div class="rs-flt"><label>名前・フリガナで探す<input type="search" id="rsQ" value="' + esc(st.q) + '" placeholder="名前・よみ"></label></div>';
      var q = st.q.replace(/\s+/g, '').toLowerCase();
      var list = rows.filter(function (r) {
        if (st.f === 'now' && r.st === 'gone') return false;
        if (st.f === 'tenjo') { if (r.st === 'gone' || !r.tj.need) return false; }
        else if (st.f !== 'now' && st.f !== 'all' && r.st !== st.f) return false;
        if (q && (r.name + (r.yomi || '')).replace(/\s+/g, '').toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var ord = { fresh: 0, coming: 1, leaving: 2, active: 3, gone: 4 };
      list.sort(function (a, b) { return (ord[a.st] - ord[b.st]) || String(a.yomi || 'ン').localeCompare(String(b.yomi || 'ン'), 'ja') || a.name.localeCompare(b.name, 'ja'); });
      h += '<p class="meta">' + list.length + '人表示（フリガナ順）。名前・フリガナ・退職日を直したら「保存」を押してください。フリガナと在籍状況は「DMS登録用 顔写真 提出者リスト」と同じ内容で、保存すると両方に反映されます。</p>';
      h += '<div style="overflow-x:auto"><table class="rs-tbl"><tr><th>状態</th><th>氏名</th><th>フリガナ</th><th>入社日</th><th>退職日</th><th>DMS顔写真</th><th>添乗記録</th><th>最近の報告</th><th></th></tr>' + list.map(function (r) {
        return '<tr class="' + r.st + '" data-row="' + r.row + '"><td><span class="rs-b ' + r.st + '">' + ST[r.st] + '</span>' + (r.st === 'fresh' ? '<div class="rs-last">' + esc(String(r.src || '').replace('アプリから新規登録', '登録')) + '</div>' : '') + '</td>' +
          '<td><input class="nm" value="' + esc(r.name) + '"></td><td><input class="yo" value="' + esc(r.yomi || '') + '" placeholder="例：ヤマダタロウ"></td>' +
          '<td><input type="date" class="jn" value="' + normD(r.join) + '"></td>' +
          '<td><input type="date" class="rt" value="' + normD(r.retire) + '"></td>' +
          '<td class="rs-last">' + (r.dms ? (r.dms.stored ? '格納 ' + esc(md(r.dms.stored)) : '<span style="color:#c8102e">未提出</span>') + (r.dms.status && r.dms.status !== '在籍' ? '（' + esc(r.dms.status) + '）' : '') : '<span style="color:#9aa3b2">リストになし</span>') + '</td>' +
          '<td class="rs-last" style="white-space:normal;min-width:7em">' + r.tj.html + '</td>' +
          '<td class="rs-last">' + (r.last ? esc(md(r.last.date)) + ' ' + esc(r.last.base || '') + ' ' + esc(r.last.car || '') : '―') + '</td>' +
          '<td style="white-space:nowrap"><button class="rs-btn main" data-act="save">保存</button> ' +
          (r.st === 'fresh' ? '<button class="rs-btn" data-act="ok">確認済みにする</button> ' : '') +
          (r.st === 'gone' ? '<button class="rs-btn" data-act="back">在籍に戻す</button>' : '<button class="rs-btn red" data-act="gone">今すぐ離籍</button>') + '</td></tr>';
      }).join('') + '</table></div>';
      h += '<div class="rs-add"><b style="width:100%;color:#002c83">＋ 新しい人を追加（入社予定の人など）</b><label>氏名<input id="rsAN" placeholder="例：山田 太郎"></label><label>フリガナ<input id="rsAY" placeholder="ヤマダタロウ"></label><label>入社日<input type="date" id="rsAJ"></label><button class="btn" type="button" id="rsAdd">追加する</button></div>';
      root.innerHTML = h + '</section>' + (st.msg || st.err ? '<div id="rsToast" style="position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:50;max-width:92vw;padding:10px 16px;border-radius:12px;font-weight:800;font-size:14px;box-shadow:0 4px 16px rgba(0,0,0,.2);color:#fff;background:' + (st.err ? '#c8102e' : '#1d7a46') + '">' + esc(st.err || st.msg) + '</div>' : '');
      var tt = document.getElementById('rsToast'); if (tt) setTimeout(function () { if (tt.parentNode) tt.parentNode.removeChild(tt); }, 6000);
      bindTop(); bind();
    }
    function bindTop() {
      var r = document.getElementById('rsRe'); if (r) r.onclick = function () { st.msg = ''; load(); };
      var b = document.getElementById('rsBy'); if (b) b.onchange = function () { try { localStorage.setItem('mzBy', b.value.trim()); } catch (e) {} };
    }
    function bind() {
      root.querySelectorAll('[data-f]').forEach(function (x) { x.onclick = function () { st.f = x.dataset.f; keep(); draw(); }; });
      var qt = 0, qi = document.getElementById('rsQ');
      qi.oninput = function () { clearTimeout(qt); qt = setTimeout(function () { var p = qi.selectionStart; st.q = qi.value; draw(); var n = document.getElementById('rsQ'); n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} }, 250); };
      root.querySelectorAll('[data-act]').forEach(function (x) {
        x.onclick = function () {
          var tr = x.closest('tr'), row = Number(tr.dataset.row), r = st.data.rows.filter(function (y) { return y.row === row; })[0]; if (!r) return;
          var v = { name: tr.querySelector('.nm').value.trim(), yomi: tr.querySelector('.yo').value.trim(), join: tr.querySelector('.jn').value, retire: tr.querySelector('.rt').value };
          var p = { row: row, expect: r.name };
          var a = x.dataset.act;
          if (a === 'save') { if (!v.name) { st.err = '氏名を入れてください'; draw(); return; } save('update', Object.assign(p, v), r.name + ' さんを保存しました' + (v.retire ? '（退職日 ' + md(v.retire) + '：この日を過ぎると候補から消えます）' : '') + '。').catch(function () {}); }
          if (a === 'ok') save('update', Object.assign(p, v, { confirm: true }), r.name + ' さんを確認済みにしました。').catch(function () {});
          if (a === 'gone') { if (!confirm(r.name + ' さんを今すぐ離籍にしますか？\n各アプリの名前の候補から消えます（過去の記録は残ります）。')) return; save('update', Object.assign(p, v, { active: false }), r.name + ' さんを離籍にしました。').catch(function () {}); }
          if (a === 'back') save('update', Object.assign(p, v, { active: true, retire: '' }), r.name + ' さんを在籍に戻しました。').catch(function () {});
        };
      });
      root.querySelectorAll('[data-cadd]').forEach(function (x) {
        x.onclick = function () {
          var tr = x.closest('tr'), c = st.data.cands[Number(x.dataset.cadd)];
          var n = tr.querySelector('.cn').value.trim(), k = tr.querySelector('.ck').value.trim(), j = tr.querySelector('.cj').value;
          if (!n) { st.err = '氏名を入れてください'; draw(); return; }
          if (!j) { st.err = n + ' さんの入社日を入れてください'; draw(); return; }
          save('add', { name: n, yomi: k, join: j, from: c.src || '採用リスト' }, n + ' さんを追加しました（入社日 ' + md(j) + '）。DMSの提出者リストにも追加しました。').catch(function () {});
        };
      });
      document.getElementById('rsAdd').onclick = function () {
        var n = document.getElementById('rsAN').value.trim(); if (!n) { st.err = '氏名を入れてください'; draw(); return; }
        save('add', { name: n, yomi: document.getElementById('rsAY').value.trim(), join: document.getElementById('rsAJ').value }, n + ' さんを追加しました。').catch(function () {});
      };
    }
    draw(); load();
  };
})();
