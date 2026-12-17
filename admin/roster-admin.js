/* 管理者サイト「在籍者」タブ（12/17）
   PVT報告の「名簿」シートを全アプリ共通の在籍者リストとして管理する。退職日を過ぎた人・離籍の人は、各アプリの名前の候補から消える（過去の記録は残す） */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function normD(s) { var m = String(s || '').match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  function md(s) { var p = normD(s).split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) : ''; }
  var ST = { active: '在籍', leaving: '退職予定', gone: '離籍', fresh: '新規（未確認）' };
  function statusOf(r, today) {
    var rt = normD(r.retire);
    if (!r.active) return 'gone';
    if (rt && rt < today) return 'gone';
    if (rt) return 'leaving';
    if (!r.confirmed && /アプリから新規登録/.test(r.src || '')) return 'fresh';
    return 'active';
  }
  var CSS = '#rsApp .rs-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#rsApp .rs-sum{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#rsApp .rs-sum button{font:inherit;font-size:13px;font-weight:800;border:2px solid #d9dfea;background:#fff;border-radius:99px;padding:3px 12px;cursor:pointer}#rsApp .rs-sum button.on{background:#002c83;border-color:#002c83;color:#fff}' +
    '#rsApp .rs-sum .fresh{border-color:#e0a800;color:#7a5200}#rsApp .rs-sum .fresh.on{background:#e0a800;color:#fff}' +
    '#rsApp .rs-flt{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:6px 0}#rsApp .rs-flt label{font-size:12px;font-weight:800;color:#5f6878}#rsApp .rs-flt select,#rsApp .rs-flt input{display:block;font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-tbl{width:100%;border-collapse:collapse;font-size:14px}#rsApp .rs-tbl th{background:#e8ecf5;color:#002c83;text-align:left;padding:6px;position:sticky;top:0;font-size:12px;white-space:nowrap}#rsApp .rs-tbl td{border-bottom:1px solid #e6eaf2;padding:5px 6px;vertical-align:middle}' +
    '#rsApp .rs-tbl tr.gone td{background:#f4f5f8;color:#8a93a3}#rsApp .rs-tbl tr.fresh td{background:#fff8e1}#rsApp .rs-tbl tr.leaving td{background:#fdf0f2}' +
    '#rsApp .rs-b{font-size:12px;font-weight:900;border-radius:99px;padding:1px 9px;white-space:nowrap}#rsApp .rs-b.active{background:#e3f3ea;color:#1d7a46}#rsApp .rs-b.leaving{background:#fde8eb;color:#c8102e}#rsApp .rs-b.gone{background:#e6e9ef;color:#5f6878}#rsApp .rs-b.fresh{background:#ffe9a8;color:#7a5200}' +
    '#rsApp .rs-tbl input,#rsApp .rs-tbl select{font:inherit;font-size:14px;padding:3px 6px;border:1px solid #c9d1df;border-radius:6px;max-width:100%}#rsApp .rs-tbl input.nm{font-weight:800;width:9em}#rsApp .rs-tbl input.yo{width:8em}#rsApp .rs-tbl input[type=date]{width:9.5em}' +
    '#rsApp .rs-btn{font:inherit;font-size:12px;font-weight:800;border:1px solid #c9d1df;background:#fff;border-radius:7px;padding:3px 9px;cursor:pointer;white-space:nowrap}#rsApp .rs-btn.main{background:#b48044;border-color:#b48044;color:#fff}#rsApp .rs-btn.red{color:#c8102e;border-color:#f0a3b0}' +
    '#rsApp .rs-last{font-size:12px;color:#5f6878;white-space:nowrap}#rsApp .rs-msg{font-weight:800;font-size:13px;margin:6px 0}#rsApp .rs-msg.ok{color:#1d7a46}#rsApp .rs-msg.ng{color:#c8102e}' +
    '#rsApp .rs-add{border:2px dashed #c9d1df;border-radius:12px;padding:10px;margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:end}#rsApp .rs-add label{font-size:12px;font-weight:800;color:#5f6878}#rsApp .rs-add input,#rsApp .rs-add select{display:block;font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-by{font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;width:8em}';
  window.rosterAdmin = function (D, root) {
    var st = { data: null, f: 'now', base: '', q: '', msg: '', err: '' };
    try { var s0 = JSON.parse(sessionStorage.getItem('rsState') || '{}'); if (s0.f) st.f = s0.f; st.base = s0.base || ''; } catch (e) {}
    function keep() { try { sessionStorage.setItem('rsState', JSON.stringify({ f: st.f, base: st.base })); } catch (e) {} }
    function by() { try { return localStorage.getItem('mzBy') || ''; } catch (e) { return ''; } }
    function api(fn, args) { return window.__api({ api: fn, args: [D.token].concat(args || []) }).then(function (r) { if (r && r.ok) return r.result; throw new Error((r && r.error) || '通信に失敗しました'); }); }
    function busy(on) { var b = document.getElementById('adbusy'); if (b) b.hidden = !on; }
    function load() { busy(true); api('rosterApiData', []).then(function (d) { busy(false); st.data = d; draw(); }, function (e) { busy(false); st.err = e.message; draw(); }); }
    function save(op, p, ok) {
      var name = (document.getElementById('rsBy') || {}).value || by();
      if (!String(name).trim()) { st.err = '上の「編集者名」に名前を入れてください'; st.msg = ''; draw(); return Promise.reject(new Error('no by')); }
      try { localStorage.setItem('mzBy', name.trim()); } catch (e) {}
      busy(true); st.err = ''; st.msg = '';
      return api('rosterApiSave', [op, p, name.trim()]).then(function (d) { busy(false); st.data = d; st.msg = ok; draw(); }, function (e) { busy(false); st.err = e.message; draw(); throw e; });
    }
    function draw() {
      var d = st.data, today = d ? d.today : iso(new Date());
      var h = '<style>' + CSS + '</style><section class="card"><h2>在籍者</h2>' +
        '<p class="meta">PVT報告・アンケートなど、名前を入れるアプリ共通の在籍者リストです。<b>退職日を入れておくと、その日を過ぎた時点で自動で「離籍」になり</b>、各アプリの名前の候補から消えます（過去の報告・記録は残ります）。ドライバーが新しい名前で報告すると「新規（未確認）」として自動で追加されるので、拠点を確認して「確認済み」にしてください。</p>' +
        '<div class="rs-top"><label style="font-size:13px;font-weight:800">編集者名 <input class="rs-by" id="rsBy" value="' + esc(by()) + '" placeholder="例：渡辺"></label><button class="btn sub small" type="button" id="rsRe">↻ 最新にする</button>' + (d && d.url ? '<a class="btn sub small" href="' + esc(d.url) + '" target="_blank" rel="noopener">シートを開く</a>' : '') + '</div>' +
        (st.msg ? '<p class="rs-msg ok">' + esc(st.msg) + '</p>' : '') + (st.err ? '<p class="rs-msg ng">' + esc(st.err) + '</p>' : '');
      if (!d) { root.innerHTML = h + '<p class="meta">' + (st.err ? '' : '読み込んでいます…') + '</p></section>'; bindTop(); return; }
      var rows = d.rows.map(function (r) { r.st = statusOf(r, today); return r; });
      var cnt = { now: 0, active: 0, fresh: 0, leaving: 0, gone: 0, all: rows.length };
      rows.forEach(function (r) { cnt[r.st]++; if (r.st !== 'gone') cnt.now++; });
      var F = [['now', '在籍中（全員）'], ['fresh', '新規（未確認）'], ['leaving', '退職予定'], ['gone', '離籍'], ['all', 'すべて']];
      h += '<div class="rs-sum">' + F.map(function (f) { return '<button type="button" class="' + (f[0] === 'fresh' ? 'fresh ' : '') + (st.f === f[0] ? 'on' : '') + '" data-f="' + f[0] + '">' + f[1] + ' ' + cnt[f[0]] + '人</button>'; }).join('') + '</div>';
      h += '<div class="rs-flt"><label>拠点<select id="rsBase"><option value="">すべて</option>' + d.bases.concat(['未設定']).map(function (b) { return '<option' + (b === st.base ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select></label>' +
        '<label>名前で探す<input type="search" id="rsQ" value="' + esc(st.q) + '" placeholder="名前・よみ"></label></div>';
      var q = st.q.replace(/\s+/g, '').toLowerCase();
      var list = rows.filter(function (r) {
        if (st.f === 'now' && r.st === 'gone') return false;
        if (st.f !== 'now' && st.f !== 'all' && r.st !== st.f) return false;
        var b = r.base || (r.last && r.last.base) || '';
        if (st.base && (st.base === '未設定' ? !!r.base : r.base !== st.base && !(!r.base && b === st.base))) return false;
        if (q && (r.name + (r.yomi || '')).replace(/\s+/g, '').toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var ord = { fresh: 0, leaving: 1, active: 2, gone: 3 };
      list.sort(function (a, b) { return (ord[a.st] - ord[b.st]) || String(a.base || 'ん').localeCompare(String(b.base || 'ん')) || a.name.localeCompare(b.name, 'ja'); });
      h += '<p class="meta">' + list.length + '人表示。名前・よみ・拠点・退職日を直したら「保存」を押してください。拠点が空欄の人は、最近の報告の拠点を薄く表示しています。</p>';
      h += '<div style="overflow-x:auto"><table class="rs-tbl"><tr><th>状態</th><th>氏名</th><th>よみ（検索用）</th><th>拠点</th><th>退職日</th><th>最近の報告</th><th></th></tr>' + list.map(function (r) {
        var lb = r.last && r.last.base;
        return '<tr class="' + r.st + '" data-row="' + r.row + '"><td><span class="rs-b ' + r.st + '">' + ST[r.st] + '</span>' + (r.st === 'fresh' ? '<div class="rs-last">' + esc(String(r.src || '').replace('アプリから新規登録', '登録')) + '</div>' : '') + '</td>' +
          '<td><input class="nm" value="' + esc(r.name) + '"></td><td><input class="yo" value="' + esc(r.yomi || '') + '" placeholder="例：やまだ"></td>' +
          '<td><select class="bs"><option value="">' + (lb && !r.base ? '（' + esc(lb) + '?）' : '未設定') + '</option>' + d.bases.map(function (b) { return '<option' + (b === r.base ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select></td>' +
          '<td><input type="date" class="rt" value="' + normD(r.retire) + '"></td>' +
          '<td class="rs-last">' + (r.last ? esc(md(r.last.date)) + ' ' + esc(r.last.base || '') + ' ' + esc(r.last.car || '') : '―') + '</td>' +
          '<td style="white-space:nowrap"><button class="rs-btn main" data-act="save">保存</button> ' +
          (r.st === 'fresh' ? '<button class="rs-btn" data-act="ok">確認済みにする</button> ' : '') +
          (r.st === 'gone' ? '<button class="rs-btn" data-act="back">在籍に戻す</button>' : '<button class="rs-btn red" data-act="gone">今すぐ離籍</button>') + '</td></tr>';
      }).join('') + '</table></div>';
      h += '<div class="rs-add"><b style="width:100%;color:#002c83">＋ 新しい人を追加（入社予定の人など）</b><label>氏名<input id="rsAN" placeholder="例：山田 太郎"></label><label>よみ（任意）<input id="rsAY" placeholder="やまだたろう"></label><label>拠点<select id="rsAB"><option value="">未設定</option>' + d.bases.map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('') + '</select></label><button class="btn" type="button" id="rsAdd">追加する</button></div>';
      root.innerHTML = h + '</section>';
      bindTop(); bind();
    }
    function bindTop() {
      var r = document.getElementById('rsRe'); if (r) r.onclick = function () { st.msg = ''; load(); };
      var b = document.getElementById('rsBy'); if (b) b.onchange = function () { try { localStorage.setItem('mzBy', b.value.trim()); } catch (e) {} };
    }
    function bind() {
      root.querySelectorAll('[data-f]').forEach(function (x) { x.onclick = function () { st.f = x.dataset.f; keep(); draw(); }; });
      document.getElementById('rsBase').onchange = function () { st.base = this.value; keep(); draw(); };
      var qt = 0, qi = document.getElementById('rsQ');
      qi.oninput = function () { clearTimeout(qt); qt = setTimeout(function () { var p = qi.selectionStart; st.q = qi.value; draw(); var n = document.getElementById('rsQ'); n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} }, 250); };
      root.querySelectorAll('[data-act]').forEach(function (x) {
        x.onclick = function () {
          var tr = x.closest('tr'), row = Number(tr.dataset.row), r = st.data.rows.filter(function (y) { return y.row === row; })[0]; if (!r) return;
          var v = { name: tr.querySelector('.nm').value.trim(), yomi: tr.querySelector('.yo').value.trim(), base: tr.querySelector('.bs').value, retire: tr.querySelector('.rt').value };
          var p = { row: row, expect: r.name };
          var a = x.dataset.act;
          if (a === 'save') { if (!v.name) { st.err = '氏名を入れてください'; draw(); return; } save('update', Object.assign(p, v), r.name + ' さんを保存しました' + (v.retire ? '（退職日 ' + md(v.retire) + '：この日を過ぎると候補から消えます）' : '') + '。').catch(function () {}); }
          if (a === 'ok') save('update', Object.assign(p, v, { confirm: true }), r.name + ' さんを確認済みにしました。').catch(function () {});
          if (a === 'gone') { if (!confirm(r.name + ' さんを今すぐ離籍にしますか？\n各アプリの名前の候補から消えます（過去の記録は残ります）。')) return; save('update', Object.assign(p, v, { active: false }), r.name + ' さんを離籍にしました。').catch(function () {}); }
          if (a === 'back') save('update', Object.assign(p, v, { active: true, retire: '' }), r.name + ' さんを在籍に戻しました。').catch(function () {});
        };
      });
      document.getElementById('rsAdd').onclick = function () {
        var n = document.getElementById('rsAN').value.trim(); if (!n) { st.err = '氏名を入れてください'; draw(); return; }
        save('add', { name: n, yomi: document.getElementById('rsAY').value.trim(), base: document.getElementById('rsAB').value }, n + ' さんを追加しました。').catch(function () {});
      };
    }
    draw(); load();
  };
})();
