/* 管理者サイト「在籍者」タブ（12/17）
   PVT報告の「名簿」シートを全アプリ共通の在籍者リストとして管理する。退職日を過ぎた人・離籍の人は、各アプリの名前の候補から消える（過去の記録は残す） */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function normD(s) { var m = String(s || '').match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  function md(s) { var p = normD(s).split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) : ''; }
  function kata(s) { return String(s || '').replace(/[\u3041-\u3096]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }).replace(/[\s\u3000]+/g, ' ').trim(); }
  function fname(n, y) { return String(n || '').replace(/[\s\u3000]+/g, ' ').trim() + ' ' + (kata(y) || 'フリガナ'); }
  function qkey(s) { return String(s || '').normalize('NFKC').replace(/[\u3041-\u3096]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 0x60); }).replace(/[\s\u3000]+/g, '').toLowerCase(); }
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
  /* 添乗記録：記録があれば回数、なければ「記録なし」（要対応） */
  function tenjoOf(r) {
    if (!r.tenjo) return { need: true, html: '<span style="color:#c8102e;font-weight:800">記録なし</span>' };
    var n = +r.tenjo.times || 0, pd = +r.tenjo.pending || 0;
    return { need: false, html: '<b style="color:#1d7a46">' + (n ? n + '回' : '記録あり') + '</b>' + (pd ? '<span style="color:#8a6d00;font-size:12px;font-weight:700">（未実施' + pd + '）</span>' : '') };
  }
  var CSS = '#rsApp .rs-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '#rsApp .rs-sum{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#rsApp .rs-sum button{font:inherit;font-size:13px;font-weight:800;border:2px solid #d9dfea;background:#fff;border-radius:99px;padding:3px 12px;cursor:pointer}#rsApp .rs-sum button.on{background:#002c83;border-color:#002c83;color:#fff}' +
    '#rsApp .rs-sum .fresh{border-color:#e0a800;color:#7a5200}#rsApp .rs-sum .fresh.on{background:#e0a800;color:#fff}' +
    '#rsApp .rs-flt{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:6px 0}#rsApp .rs-flt label{font-size:12px;font-weight:800;color:#5f6878}#rsApp .rs-flt select,#rsApp .rs-flt input{display:block;font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-tbl{width:100%;border-collapse:collapse;font-size:14px}#rsApp .rs-tbl th{background:#e8ecf5;color:#002c83;text-align:left;padding:6px;position:sticky;top:0;font-size:12px;white-space:nowrap}#rsApp .rs-tbl td{border-bottom:1px solid #e6eaf2;padding:4px 4px;vertical-align:middle;white-space:nowrap}#rsApp .rs-tbl th{padding:6px 4px !important}#rsApp .rs-tbl .rs-btn{padding:2px 7px;font-size:12px}' +
    '#rsApp .rs-tbl tr.gone td{background:#f4f5f8;color:#8a93a3}#rsApp .rs-tbl tr.fresh td{background:#fff8e1}#rsApp .rs-tbl tr.leaving td{background:#fdf0f2}' +
    '#rsApp .rs-b{font-size:12px;font-weight:900;border-radius:99px;padding:1px 9px;white-space:nowrap}#rsApp .rs-b.active{background:#e3f3ea;color:#1d7a46}#rsApp .rs-b.leaving{background:#fde8eb;color:#c8102e}#rsApp .rs-b.gone{background:#e6e9ef;color:#5f6878}#rsApp .rs-b.fresh{background:#ffe9a8;color:#7a5200}#rsApp .rs-b.coming{background:#e0ecff;color:#1c5fa8}#rsApp .rs-tbl tr.coming td{background:#f2f7ff}' +
    '@media(max-width:760px){#rsApp .rs-cand table,#rsApp .rs-cand tbody{display:block}#rsApp .rs-cand tr{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:8px 0;border-top:1px solid #dbe5f5}#rsApp .rs-cand td{display:block;border:0 !important;padding:0 !important}#rsApp .rs-cand td:nth-child(1),#rsApp .rs-cand td:nth-child(2){flex:1 1 45%}#rsApp .rs-cand input.cn,#rsApp .rs-cand input.ck{width:100% !important;font-size:16px}#rsApp .rs-cand input.cj{width:10.5em;font-size:16px}#rsApp .rs-cand td.nt{flex:1 1 auto}#rsApp .rs-tbl,#rsApp .rs-tbl tbody{display:block}#rsApp .rs-tbl tr:first-child{display:none}#rsApp .rs-tbl tr[data-row]{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:8px 2px;border-bottom:1px solid #e6eaf2}#rsApp .rs-tbl tr[data-row][style*=none]{display:none}#rsApp .rs-tbl td{display:block;border:0 !important;padding:0 !important;white-space:normal}#rsApp .rs-tbl td:nth-child(3){flex:1 1 9em}#rsApp .rs-tbl input.nm{width:100% !important;font-size:16px !important}#rsApp .rs-tbl td:nth-child(n+4):nth-child(-n+7){font-size:12px;color:#5f6878}#rsApp .rs-tbl td:nth-child(4)::before{content:"退職日 "}#rsApp .rs-tbl td:nth-child(5)::before{content:"DMS "}#rsApp .rs-tbl td:nth-child(6)::before{content:"添乗 "}#rsApp .rs-tbl td:nth-child(7)::before{content:"報告 "}#rsApp .rs-tbl td:last-child{flex:1 1 100%;text-align:right}}' +
    '#rsApp .rs-cand{border:2px solid #1c5fa8;border-radius:12px;padding:10px;margin:10px 0;background:#f6f9ff}#rsApp .rs-cand h3{margin:0 0 4px;color:#1c5fa8;font-size:15px}#rsApp .rs-cand table{border-collapse:collapse;font-size:14px;width:100%}#rsApp .rs-cand td{padding:4px 6px;border-top:1px solid #dbe5f5}#rsApp .rs-cand input{font:inherit;font-size:14px;padding:3px 6px;border:1px solid #c9d1df;border-radius:6px;box-sizing:border-box}#rsApp .rs-cand input.cj{width:10.5em;display:inline-block}#rsApp .rs-cand td.nt{white-space:nowrap;padding-left:12px}' +
    '#rsApp .rs-tbl input,#rsApp .rs-tbl select{font:inherit;font-size:13px !important;padding:2px 4px !important;min-height:0 !important;height:auto !important;border:1px solid #c9d1df;border-radius:6px;max-width:100%;box-sizing:border-box}#rsApp .rs-tbl input.nm{font-weight:800;width:7.5em !important}#rsApp .rs-tbl input[type=date]{width:8.6em !important}#rsApp .rs-tbl input[type=checkbox]{width:16px !important;height:16px !important;margin:0}' +
    '#rsApp .rs-btn{font:inherit;font-size:12px;font-weight:800;border:1px solid #c9d1df;background:#fff;border-radius:7px;padding:3px 9px;cursor:pointer;white-space:nowrap}#rsApp .rs-btn.main{background:#b48044;border-color:#b48044;color:#fff}#rsApp .rs-btn.red{color:#c8102e;border-color:#f0a3b0}' +
    '#rsApp .rs-last{font-size:12px;color:#5f6878;white-space:nowrap}#rsApp .rs-msg{font-weight:800;font-size:13px;margin:6px 0}#rsApp .rs-msg.ok{color:#1d7a46}#rsApp .rs-msg.ng{color:#c8102e}' +
    '#rsApp .rs-add{border:2px dashed #c9d1df;border-radius:12px;padding:10px;margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:end}#rsApp .rs-add label{font-size:12px;font-weight:800;color:#5f6878}#rsApp .rs-add input,#rsApp .rs-add select{display:block;font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-ov{position:fixed;inset:0;background:rgba(10,20,40,.45);z-index:40;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 10px}#rsApp .rs-md{background:#fff;border-radius:16px;max-width:860px;width:100%;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3)}' +
    '#rsApp .rs-md h3{margin:0;color:#002c83;font-size:20px}#rsApp .rs-dg{display:grid;grid-template-columns:260px 1fr;gap:16px;margin-top:10px}@media(max-width:700px){#rsApp .rs-dg{grid-template-columns:1fr}}' +
    '#rsApp .rs-ph{width:100%;max-width:240px;margin:0 auto;aspect-ratio:3/4;background:#eef1f6;border-radius:12px;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#8a93a3;font-weight:800}#rsApp .rs-ph img{width:100%;height:100%;object-fit:cover}' +
    '#rsApp .rs-thumbs{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}#rsApp .rs-thumbs a{font-size:12px}#rsApp .rs-fm label{display:block;font-size:12px;font-weight:800;color:#5f6878;margin:0 0 8px}#rsApp .rs-fm input,#rsApp .rs-fm textarea{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:6px 8px;border:2px solid #d9dfea;border-radius:8px;margin-top:2px}' +
    '#rsApp .rs-kv{font-size:13px;color:#3b4456;line-height:1.7}#rsApp .rs-kv b{color:#5f6878;display:inline-block;min-width:6.5em}#rsApp .rs-nmb{font:inherit;font-weight:800;color:#002c83;background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;font-size:12px}' +
    '#rsApp .rs-by{font:inherit;font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px;width:8em}';
  window.rosterAdmin = function (D, root) {
    var st = { sort: (function () { try { return localStorage.getItem('rsSort') || 'kana'; } catch (e) { return 'kana'; } })(), chk: {}, data: null, f: 'now', q: '', msg: '', err: '', sel: 0, person: null, pload: false, tjv: {} };
    try { var s0 = JSON.parse(sessionStorage.getItem('rsState') || '{}'); if (s0.f) st.f = s0.f;  } catch (e) {}
    function keep() { try { sessionStorage.setItem('rsState', JSON.stringify({ f: st.f })); } catch (e) {} }
    function by() { try { return localStorage.getItem('mzBy') || ''; } catch (e) { return ''; } }
    function api(fn, args) { return window.__api({ api: fn, args: [D.token].concat(args || []) }).then(function (r) { if (r && r.ok) return r.result; throw new Error((r && r.error) || '通信に失敗しました'); }); }
    function busy(on) { var b = document.getElementById('adbusy'); if (b) b.hidden = !on; }
    function load() { busy(true); api('rosterApiData', []).then(function (d) { busy(false); st.data = d; try { window.RS_NAMES = d.rows.filter(function (r) { return r.active; }).map(function (r) { return r.name; }); } catch (x) {} draw(); }, function (e) { busy(false); st.err = e.message; draw(); }); }
    function save(op, p, ok) {
      var name = (document.getElementById('rsBy') || {}).value || by();
      if (!String(name).trim()) {
        st.err = '先に、いちばん上の「編集者名」にあなたの名前を入れてください（だれが直したかを残すためです）'; st.msg = ''; draw();
        var bi = document.getElementById('rsBy'); if (bi) { bi.style.borderColor = '#c8102e'; bi.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(function () { bi.focus(); }, 300); }
        return Promise.reject(new Error('no by'));
      }
      try { localStorage.setItem('mzBy', name.trim()); } catch (e) {}
      busy(true); st.err = ''; st.msg = '';
      return api('rosterApiSave', [op, p, name.trim()]).then(function (d) { busy(false); st.data = d; st.msg = ok; if (d && d.warn) st.err = d.warn; draw(); }, function (e) { busy(false); st.err = e.message; draw(); throw e; });
    }
    function draw() {
      var d = st.data, today = d ? d.today : iso(new Date());
      var h = '<style>' + CSS + '</style><section class="card"><h2>在籍者</h2>' +
        '<p class="meta">PVT報告・アンケートなど、名前を入れるアプリ共通の在籍者リストです。<b>退職日を入れておくと、その日を過ぎた時点で自動で「離籍」になり</b>、各アプリの名前の候補から消えます（過去の報告・記録は残ります）。添乗記録は「添乗記録 確認リスト」から自動で出します（記録があれば〇、記録がない人は「添乗 要対応」）。ドライバーが新しい名前で報告すると「新規（未確認）」として自動で追加されるので、名前とフリガナを確認して「確認済み」にしてください（DMSの提出者リストにも追加されます）。</p>' +
        '<div class="rs-top"><label style="font-size:13px;font-weight:800">編集者名 <input class="rs-by" id="rsBy" value="' + esc(by()) + '" placeholder="例：渡辺"></label><button class="btn sub small" type="button" id="rsRe">↻ 最新にする</button>' + (d && d.url ? '<a class="btn sub small" href="' + esc(d.url) + '" target="_blank" rel="noopener">シートを開く</a>' : '') + '</div>' +
        (st.msg ? '<p class="rs-msg ok">' + esc(st.msg) + '</p>' : '') + (st.err ? '<p class="rs-msg ng">' + esc(st.err) + '</p>' : '');
      if (!d) { root.innerHTML = h + '<p class="meta">' + (st.err ? '' : '読み込んでいます…') + '</p></section>'; bindTop(); return; }
      var rows = d.rows.map(function (r) { r.st = statusOf(r, today); return r; });
      var cnt = { now: 0, active: 0, fresh: 0, leaving: 0, gone: 0, coming: 0, tenjo: 0, all: rows.length };
      rows.forEach(function (r) { r.tj = tenjoOf(r, today); cnt[r.st]++; if (r.st !== 'gone') { cnt.now++; if (r.tj.need) cnt.tenjo++; } });
      var F = [['now', '在籍中（全員）'], ['fresh', '新規（未確認）'], ['coming', '入社予定'], ['leaving', '退職予定'], ['gone', '離籍'], ['tenjo', '添乗記録なし'], ['all', 'すべて']];
      h += '<div class="rs-sum">' + F.map(function (f) { return '<button type="button" class="' + (f[0] === 'fresh' ? 'fresh ' : '') + (st.f === f[0] ? 'on' : '') + '" data-f="' + f[0] + '">' + f[1] + ' ' + cnt[f[0]] + '人</button>'; }).join('') + '</div>';
      var cand = d.cands || [];
      if (cand.length) {
        h += '<div class="rs-cand"><h3>採用リストから追加（' + cand.length + '人）</h3><p class="meta" style="margin:0 0 6px">「求人応募者 対応状況」の対応中リストで「採否：採用」になっていて、まだ在籍者にいない人です。名前・フリガナを確認し、<b>入社日</b>を入れて「追加」を押してください。入社日までは「入社予定」で、入社日から各アプリの名前の候補に出ます。</p><table>' +
          cand.map(function (c, i) { return '<tr data-ci="' + i + '"><td><input class="cn" value="' + esc(c.name) + '" style="width:9em;font-weight:800"></td><td><input class="ck" value="' + esc(c.kana || '') + '" placeholder="フリガナ（カタカナ）" style="width:11em"></td><td style="white-space:nowrap"><label style="font-size:12px;font-weight:800;color:#5f6878">入社日 <input type="date" class="cj"></label></td><td class="rs-last nt">' + esc(c.note || '') + '</td><td><button class="rs-btn main" data-cadd="' + i + '">追加</button></td></tr>'; }).join('') + '</table></div>';
      }
      h += '<div class="rs-flt"><label>名前・フリガナで探す<input type="search" id="rsQ" value="' + esc(st.q) + '" placeholder="名前・よみ（例：ヤマダ）" autocomplete="off"></label> <button class="btn sub small" type="button" id="rsQC">クリア</button> <label style="margin-left:8px">並び順 <select id="rsSort" style="font-size:15px;padding:5px 8px;border:2px solid #d9dfea;border-radius:8px"><option value="kana"' + (st.sort === 'kana' ? ' selected' : '') + '>フリガナ順</option><option value="jnew"' + (st.sort === 'jnew' ? ' selected' : '') + '>入社日が新しい順</option><option value="jold"' + (st.sort === 'jold' ? ' selected' : '') + '>入社日が古い順</option></select></label></div>';
      var q = qkey(st.q);
      var list = rows.filter(function (r) {
        if (st.f === 'now' && r.st === 'gone') return false;
        if (st.f === 'tenjo') { if (r.st === 'gone' || !r.tj.need) return false; }
        else if (st.f !== 'now' && st.f !== 'all' && r.st !== st.f) return false;
        return true;
      });
      var ord = { fresh: 0, coming: 1, leaving: 2, active: 3, gone: 4 };
      var kana = function (a, b) { return String(a.yomi || 'ン').localeCompare(String(b.yomi || 'ン'), 'ja') || a.name.localeCompare(b.name, 'ja'); };
      if (st.sort === 'jnew' || st.sort === 'jold') {
        var dir = st.sort === 'jnew' ? -1 : 1; // 入社日なしは最後
        list.sort(function (a, b) { var x = normD(a.join), y = normD(b.join); if (x !== y) { if (!x) return 1; if (!y) return -1; return (x < y ? -1 : 1) * dir; } return kana(a, b); });
      } else list.sort(function (a, b) { return (ord[a.st] - ord[b.st]) || kana(a, b); });
      h += '<p class="meta"><b id="rsCnt">' + list.filter(function (r) { return !q || qkey(r.name + (r.yomi || '')).indexOf(q) >= 0; }).length + '</b>人表示（' + ({ kana: 'フリガナ順', jnew: '入社日が新しい順', jold: '入社日が古い順' }[st.sort] || 'フリガナ順') + '）。名前を直したら「保存」を押してください（入社日・退職日・フリガナ・メモ・顔写真は「詳細」から）。左のチェックで選んで、まとめて離籍にもできます。フリガナと在籍状況は「DMS登録用 顔写真 提出者リスト」と同じ内容で、保存すると両方に反映されます。</p>';
      var nChk = Object.keys(st.chk).filter(function (k) { return st.chk[k]; }).length;
      h += '<div id="rsBulk" style="position:sticky;top:0;z-index:5;margin:6px 0;padding:8px 10px;border-radius:10px;background:#fdf0f2;border:2px solid #f0a3b0;display:' + (nChk ? 'flex' : 'none') + ';gap:10px;align-items:center;flex-wrap:wrap"><b style="color:#c8102e">' + nChk + '人を選択中</b><button class="rs-btn red" type="button" id="rsBG">選んだ人をまとめて離籍にする</button><button class="rs-btn" type="button" id="rsBC">選択を解除</button></div>';
      h += '<div style="overflow-x:auto"><table class="rs-tbl"><tr><th><input type="checkbox" id="rsAll" title="表示中の人をすべて選ぶ"></th><th>状態</th><th>氏名</th><th>退職日</th><th>DMS顔写真</th><th style="text-align:center">添乗記録</th><th>最近の報告</th><th></th></tr>' + list.map(function (r) {
        return '<tr class="' + r.st + '" data-row="' + r.row + '" data-k="' + esc(qkey(r.name + ' ' + (r.yomi || ''))) + '"' + (q && qkey(r.name + (r.yomi || '')).indexOf(q) < 0 ? ' style="display:none"' : '') + '><td>' + (r.st === 'gone' ? '' : '<input type="checkbox" class="rsC" data-c="' + r.row + '"' + (st.chk[r.row] ? ' checked' : '') + '>') + '</td><td style="white-space:nowrap"><span class="rs-b ' + r.st + '">' + ST[r.st] + '</span> <button class="rs-btn" data-open="' + r.row + '">詳細</button>' + (st.sort !== 'kana' ? '<div class="rs-last">入社 ' + (r.join ? esc(normD(r.join).slice(0, 7).replace('-', '/')) : '―') + '</div>' : '') + (r.st === 'fresh' ? '<div class="rs-last">' + esc(String(r.src || '').replace('アプリから新規登録', '登録')) + '</div>' : '') + '</td>' +
          '<td><input class="nm" value="' + esc(r.name) + '"></td>' +
          '<td class="rs-last">' + (r.retire ? '<span style="font-weight:800;color:' + (r.st === 'gone' ? '#8a93a3' : '#c8102e') + '">' + esc(md(r.retire)) + '</span>' : '―') + '</td>' +
          '<td class="rs-last">' + (r.dms ? (r.dms.stored ? '格納 ' + esc(md(r.dms.stored)) : '<span style="color:#c8102e">未提出</span>') + (r.dms.status && r.dms.status !== '在籍' ? '（' + esc(r.dms.status) + '）' : '') : '<span style="color:#9aa3b2">リストになし</span>') + '</td>' +
          '<td class="rs-last" style="text-align:center">' + r.tj.html + '</td>' +
          '<td class="rs-last">' + (r.last ? esc(md(r.last.date)) + ' ' + esc(r.last.base || '') + ' ' + esc(r.last.car || '') : '―') + '</td>' +
          '<td style="white-space:nowrap"><button class="rs-btn main" data-act="save">保存</button> ' +
          (r.st === 'fresh' ? '<button class="rs-btn" data-act="ok">確認済に</button> ' : '') +
          (r.st === 'gone' ? '<button class="rs-btn" data-act="back">在籍に戻す</button>' : '<button class="rs-btn red" data-act="gone">離籍</button>') + '</td></tr>';
      }).join('') + '</table></div>';
      h += '<div class="rs-add"><b style="width:100%;color:#002c83">＋ 新しい人を追加（入社予定の人など）</b><label>氏名<input id="rsAN" placeholder="例：山田 太郎"></label><label>フリガナ<input id="rsAY" placeholder="ヤマダ タロウ"></label><label>入社日<input type="date" id="rsAJ"></label><button class="btn" type="button" id="rsAdd">追加する</button></div>';
      if (st.sel) h += modal(rows.filter(function (y) { return y.row === st.sel; })[0], today);
      root.innerHTML = h + '</section>' + (st.msg || st.err ? '<div id="rsToast" style="position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:50;max-width:92vw;padding:10px 16px;border-radius:12px;font-weight:800;font-size:14px;box-shadow:0 4px 16px rgba(0,0,0,.2);color:#fff;background:' + (st.err ? '#c8102e' : '#1d7a46') + '">' + esc(st.err || st.msg) + '</div>' : '');
      var tt = document.getElementById('rsToast'); if (tt) setTimeout(function () { if (tt.parentNode) tt.parentNode.removeChild(tt); }, 6000);
      bindTop(); bind(); bindModal();
    }
    function modal(r, today) {
      if (!r) { st.sel = 0; return ''; }
      var P = st.person && st.person.row === r.row ? st.person : null, pi = P ? Math.min(st.pi || 0, Math.max(0, P.photos.length - 1)) : 0, ph = P && P.photos[pi];
      var h = '<div class="rs-ov" id="rsOv"><div class="rs-md"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3>' + esc(r.name) + ' <span class="rs-b ' + r.st + '" style="font-size:13px;vertical-align:middle">' + ST[r.st] + '</span></h3><button class="btn sub small" type="button" id="rsCl">✕ 閉じる</button></div>';
      h += '<div class="rs-dg"><div>';
      h += '<div class="rs-ph">' + (st.pload ? '読み込み中…' : ph && ph.img ? '<a href="' + esc(ph.url) + '" target="_blank" rel="noopener"><img src="' + ph.img + '" alt="顔写真"></a>' : ph ? '<a href="' + esc(ph.url) + '" target="_blank" rel="noopener">写真を開く</a>' : '顔写真なし') + '</div>';
      if (P && P.photos.length > 1) h += '<div style="display:flex;gap:6px;justify-content:center;margin-top:6px">' + P.photos.map(function (x, i) { return '<button type="button" class="rs-btn' + (i === pi ? ' main' : '') + '" data-pi="' + i + '" style="min-width:2.4em;font-size:14px">' + (i + 1) + '</button>'; }).join('') + '</div>';
      if (ph) h += '<div style="text-align:center;margin-top:6px">' + delBtn('ph:' + pi, 'この写真を削除') + '</div>';
      if (ph) h += '<div class="rs-last" style="white-space:normal;text-align:center;margin-top:4px">' + esc(ph.name) + '（' + esc(ph.date) + '）<br>' + esc(ph.folder) + (P.count > P.photos.length ? '／ほか ' + (P.count - P.photos.length) + '枚' : '') + '</div>';
      h += '<div style="margin-top:10px;border:2px dashed #c9d1df;border-radius:10px;padding:8px"><b style="font-size:13px;color:#002c83">顔写真をアップロード</b><p class="rs-last" style="white-space:normal;margin:4px 0">DMS登録用 顔写真のフォルダに「<b>' + esc(fname(r.name, r.yomi)) + '</b>」の名前で保存します（2枚以上は後ろに番号）。姓と名の間はスペースで区切ってください（例：城石 光英 シロイシ ミツヒデ）。DMS提出者リストの格納日も入ります。</p><input type="file" id="rsPf" accept="image/*" multiple style="font-size:13px;max-width:100%"><button class="rs-btn main" type="button" id="rsPu" style="margin-top:6px">アップロード</button>' + (P ? ' <a class="rs-last" href="' + esc(P.folderUrl) + '" target="_blank" rel="noopener">フォルダを開く</a>' : '') + '</div>';
      h += '</div><div class="rs-fm">';
      h += '<label>氏名<input id="rsDN" value="' + esc(r.name) + '"></label><label>フリガナ<input id="rsDY" value="' + esc(r.yomi || '') + '" placeholder="例：ヤマダ タロウ"></label>' +
        '<div style="display:flex;gap:8px"><label style="flex:1">入社日<input type="date" id="rsDJ" value="' + normD(r.join) + '"></label><label style="flex:1">退職日<input type="date" id="rsDR" value="' + normD(r.retire) + '"></label></div>' +
        '<label>メモ（連絡事項・経歴など）<textarea id="rsDM" rows="4">' + esc(r.memo || '') + '</textarea></label>' +
        '<button class="btn" type="button" id="rsDS">保存する</button>';
      h += '<div class="rs-kv" style="margin-top:12px"><div><b>DMS顔写真</b>' + (r.dms ? (r.dms.stored ? '格納 ' + esc(md(r.dms.stored)) : '未提出') + '（' + esc(r.dms.status || '') + '）' : 'リストになし') + '</div>' +
        '<div><b>添乗記録</b>' + (r.tenjo ? (r.tenjo.times ? r.tenjo.times + '回' : '記録あり') + (r.tenjo.last ? '（最終 ' + esc(md(r.tenjo.last)) + '）' : '') : '記録なし') + '</div>' +
        '<div><b>最近の報告</b>' + (r.last ? esc(md(r.last.date)) + ' ' + esc(r.last.car || '') : '―') + '</div>' +
        '<div><b>登録元</b>' + esc(r.src || '―') + '</div><div><b>最終更新</b>' + esc(r.upd || '―') + '</div></div>';
      return h + '</div></div>' + tjHtml(r) + '</div></div>';
    }
    var PC = {}; // 一度読んだ人の写真は覚えておく（開き直しが速い）
    function fetchPerson(row) { if (!PC[row]) PC[row] = api('rosterApiPerson', [row]).then(function (p) { return p; }, function (e) { delete PC[row]; throw e; }); return PC[row]; }
    /* 添乗記録（確認リスト）をこの画面で確認・訂正する（12/18） */
    function tjHtml(r) {
      var T = st.tj && st.tj.who === r.name ? st.tj : null;
      var h = '<div style="margin-top:14px;border-top:2px solid #e6eaf2;padding-top:10px"><b style="color:#002c83;font-size:16px">添乗記録</b> <span class="rs-last">（「添乗記録 確認リスト」と同じ内容です。ここで直すと確認リストも変わります）</span>';
      if (!T) return h + '<p class="rs-last">' + (st.tjLoad ? '読み込み中…' : '') + '</p></div>';
      var opt = function (list, v) { return list.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); };
      if (!T.mine.length) h += '<p style="color:#c8102e;font-weight:800;margin:6px 0">記録なし</p>';
      T.mine.forEach(function (x, i) {
        var X = st.tjx && st.tjx[x.row];
        h += '<div class="rs-fm" data-tj="' + i + '" style="border:1px solid #d9dfea;border-radius:10px;padding:8px 10px;margin:8px 0;background:#fafbfd">' +
          '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:6px"><b>' + esc(x.kai ? x.kai + '回目' : '') + '</b><span class="rs-last">' + esc(x.form || '') + '</span>' +
          (x.file ? '<a href="' + esc(x.file) + '" target="_blank" rel="noopener">記録（Excel）</a>' : '') +
          (x.pdf ? '<button class="rs-btn" type="button" data-tjpdf="' + i + '">原本（PDF）を見る</button>' : '<span class="rs-last">原本なし</span>') +
          (x.file && x.pdf ? '<button class="rs-btn" type="button" data-tjedit="' + i + '">評価（○×・①〜⑤）を直す</button>' : '') + '</div>';
        if (!x.file) h += '<p class="rs-last">記録（Excel）がつながっていないため、ここでは直せません。</p>';
        else if (!X || X.loading) h += '<p class="rs-last">記録の中身を読み込み中…</p>';
        else if (X.err) h += '<p style="color:#c8102e">' + esc(X.err) + '</p>';
        else {
          var cur = Math.min(st.tjv[x.row] || 0, X.visits.length - 1), kais = String(x.kai || '').split(/[・,、／]/);
          if (X.visits.length > 1) h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 6px">' + X.visits.map(function (v, k) { var lb = (kais.length === X.visits.length && kais[k] ? kais[k] : k + 1) + '回目'; return '<button type="button" class="rs-btn' + (k === cur ? ' main' : '') + '" data-tjv="' + x.row + ':' + k + '">' + esc(lb) + '<span style="font-weight:600;font-size:12px">（' + esc(v.date ? v.date.replace(/-/g, '/') : '日付なし') + '・' + (v.kind === 'five' ? '5段階' : '×/△/○') + '）</span></button>'; }).join('') + '</div>';
          X.visits.forEach(function (v, k) {
          var f = function (cls, val, ph, type, w) { return '<input class="' + cls + '" data-k="' + k + '"' + (type ? ' type="' + type + '"' : '') + ' value="' + esc(val || '') + '"' + (ph ? ' placeholder="' + ph + '"' : '') + (w ? ' style="width:' + w + '"' : '') + '>'; };
          h += '<div class="tjvis" data-tjr="' + x.row + '" data-k="' + k + '" style="border-top:1px dashed #d9dfea;padding-top:6px;margin-top:4px' + (k === cur ? '' : ';display:none') + '">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><label style="flex:1 1 9em">使用車種' + f('vcar', v.car) + '</label><label style="flex:1 1 9em">添乗指導者' + f('vsup', v.sup) + '</label></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label style="flex:1 1 10em">添乗指導日' + f('vdate', v.date, '', 'date') + '</label>' +
            '<label style="flex:2 1 14em">時間<span style="display:flex;gap:4px;align-items:center">' + f('vst', v.st, '', 'time') + '〜' + f('ven', v.en, '', 'time') + '</span></label></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end"><label style="flex:0 1 auto">正味指導時間<span style="display:flex;gap:4px;align-items:center">' + f('vnh', v.nh, '', 'number', '5em') + '時間' + f('vnm', v.nm, '', 'number', '5em') + '分</span></label>' +
            (v.kind === 'x3' ? '<label style="flex:0 1 auto">累計<span style="display:flex;gap:4px;align-items:center">' + f('vth', v.th, '', 'number', '5em') + '時間' + f('vtm', v.tm, '', 'number', '5em') + '分</span></label>' : '') + '</div>' +
            '<label>運転者コメント<textarea class="vdc" data-k="' + k + '" rows="2">' + esc(v.dc || '') + '</textarea></label>' +
            '<label>添乗指導者コメント<textarea class="vic" data-k="' + k + '" rows="2">' + esc(v.ic || '') + '</textarea></label></div>';
          });
        }
        h += '<div style="margin-top:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' + delBtn('tj:' + i, 'この記録を削除') + '<button class="rs-btn main" type="button" data-tjsave="' + i + '"' + (X && X.visits ? '' : ' disabled') + '>この記録を保存</button></div></div>';
        if (x.file && !X) setTimeout(function () { loadTjx(x); }, 0);
      });
      h += '<div style="margin:8px 0"><button class="rs-btn" type="button" id="rsTjAdd">＋ 原本（PDF・画像）から添乗記録を追加</button> <span class="rs-last">（スキャンしたPDFを選ぶと、記録のExcel・原本・確認リストを作ります）</span></div>';
      if (T.loose.length) h += '<div style="margin-top:6px;font-size:13px"><b>名前がちがう記録をつなぐ</b> <span class="rs-last">（確認リストの名前が名字だけ・別の書き方になっている記録）</span><div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><select id="rsTjL" style="flex:1 1 14em;font-size:15px;padding:5px;border:2px solid #d9dfea;border-radius:8px"><option value="">選んでください</option>' + T.loose.map(function (l, i) { return '<option value="' + i + '">' + esc(l.name) + '（' + esc(l.date || '') + '）</option>'; }).join('') + '</select><button class="rs-btn" type="button" id="rsTjLink">' + esc(r.name) + ' さんの記録にする</button></div></div>';
      return h + '</div>';
    }
    var LIBS2 = ['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'];
    function libs() { return Promise.all(LIBS2.map(function (u) { return (u.indexOf('xlsx') >= 0 ? window.XLSX : window.JSZip) ? 0 : new Promise(function (ok, ng) { var sc = document.createElement('script'); sc.src = u; sc.onload = ok; sc.onerror = function () { ng(new Error('部品を読み込めませんでした')); }; document.head.appendChild(sc); }); })); }
    function u8(b) { var s2 = atob(b), a = new Uint8Array(s2.length); for (var k = 0; k < s2.length; k++) a[k] = s2.charCodeAt(k); return a; }
    function b64u(a) { var s2 = '', C = 0x8000; for (var k = 0; k < a.length; k += C) s2 += String.fromCharCode.apply(null, a.subarray(k, k + C)); return btoa(s2); }
    var p2 = function (n) { return ('0' + n).slice(-2); };
    function hhmm(t) { var m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? p2(m[1]) + ':' + m[2] : ''; }
    /* 記録（Excel）の中身を読んで、直せる欄に入れる（12/18） */
    function loadTjx(x) {
      st.tjx = st.tjx || {}; if (st.tjx[x.row]) return; st.tjx[x.row] = { loading: true };
      if (!window.TJX) { st.tjx[x.row] = { err: '画面が古いままです。ページを再読み込み（Ctrl+Shift+R、スマホはタブを閉じて開き直し）してください' }; setTimeout(draw, 0); return; }
      Promise.all([libs(), api('rosterApiTenjoXlsx', [x.row, x.name])]).then(function (r) {
        var buf = u8(r[1].b64), o = { buf: buf, fileName: r[1].name, visits: [] };
        /* 12/18：シートごとに様式を見分ける（5段階と×/△/○が1つのファイルに混ざっていても、1枚ずつ直せる） */
        var wb = XLSX.read(buf, { type: 'array' });
        wb.SheetNames.forEach(function (n, si) {
          var ws = wb.Sheets[n] || {}, g = function (a) { var c = ws[a]; return (c && c.v !== undefined && c.v !== null) ? String(c.w !== undefined && typeof c.v !== 'string' ? c.w : c.v) : ''; };
          if (g('B7').indexOf('×：不適切') >= 0) {
            o.visits.push({ kind: 'x3', si: si, sheet: n, car: g('Q2'), sup: g('AA2'), date: g('E5') && g('I5') && g('K5') ? g('E5') + '-' + p2(g('I5')) + '-' + p2(g('K5')) : '', st: hhmm(g('M5')), en: hhmm(g('P5')), nh: g('V5'), nm: g('Y5'), th: g('AC5'), tm: g('AG5'), dc: g('B53'), ic: g('O53') });
            return;
          }
          var five = false; for (var rr = 6; rr <= 60 && !five; rr++) if (/^[①❶]$/.test(g('J' + rr))) five = true;
          if (!five) return;
          var dm = g('B3').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/), tm = g('H3').match(/(\d{1,2}:\d{2})?\s*[〜～~-]?\s*(\d{1,2}:\d{2})?\s*(?:[(（]\s*(\d+)\s*分)?/), mins = tm && tm[3] ? Number(tm[3]) : null;
          o.visits.push({ kind: 'five', si: si, sheet: n, car: g('H2'), sup: g('K2'), date: dm ? dm[1] + '-' + p2(dm[2]) + '-' + p2(dm[3]) : '', st: tm ? hhmm(tm[1]) : '', en: tm ? hhmm(tm[2]) : '', nh: mins != null ? String(Math.floor(mins / 60)) : '', nm: mins != null ? String(mins % 60) : '', dc: g('A57'), ic: g('G57') });
        });
        if (!o.visits.length) throw new Error('記録の様式が読み取れませんでした');
        o.visits.forEach(fillTimes);
        st.tjx[x.row] = o; draw();
      }).catch(function (e) { st.tjx[x.row] = { err: '記録を読めませんでした：' + e.message }; draw(); });
    }
    function toMin(t) { var m = String(t || '').match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
    function tmSync(el, root) {
      var c = el && el.className, k = el && el.dataset && el.dataset.k; if (k == null || !/^(vst|ven|vnh|vnm)$/.test(c)) return;
      var g = function (n) { return root.querySelector('.' + n + '[data-k="' + k + '"]'); };
      var a = toMin(g('vst').value), b = toMin(g('ven').value);
      if ((c === 'vst' || c === 'ven') && a != null && b != null) { var d = b - a; if (d < 0) d += 1440; g('vnh').value = Math.floor(d / 60); g('vnm').value = d % 60; }
      else if ((c === 'vnh' || c === 'vnm') && a != null) { var n = (Number(g('vnh').value) || 0) * 60 + (Number(g('vnm').value) || 0); if (n > 0) { var e2 = (a + n) % 1440; g('ven').value = p2(Math.floor(e2 / 60)) + ':' + p2(e2 % 60); } }
      else if (c === 'vst' && a != null && b == null) { var n2 = (Number(g('vnh').value) || 0) * 60 + (Number(g('vnm').value) || 0); if (n2 > 0) { var e3 = (a + n2) % 1440; g('ven').value = p2(Math.floor(e3 / 60)) + ':' + p2(e3 % 60); } }
    }
    function fillTimes(v) { /* 読み込んだときも、片方だけ入っていればもう片方を入れる */
      var a = toMin(v.st), b = toMin(v.en), n = (v.nh !== '' && v.nh != null) || (v.nm !== '' && v.nm != null) ? (Number(v.nh) || 0) * 60 + (Number(v.nm) || 0) : null;
      if (a != null && b != null && n == null) { var d = b - a; if (d < 0) d += 1440; v.nh = String(Math.floor(d / 60)); v.nm = String(d % 60); }
      else if (a != null && b == null && n) { var e = (a + n) % 1440; v.en = p2(Math.floor(e / 60)) + ':' + p2(e % 60); }
      return v;
    }
    var TPL3 = null;
    function tpl3() { return TPL3 ? Promise.resolve(TPL3) : api('tenjoApiInit', []).then(function (r) { TPL3 = u8(r.tpl); return TPL3; }); }
    function saveTjx(i, card) {
      var x = st.tj.mine[i], X = st.tjx[x.row], by = ((document.getElementById('rsBy') || {}).value || '').trim();
      if (!by) { save('x', {}, '').catch(function () {}); return; }
      var V = X.visits.map(function (v, k) { var g = function (c) { var el = card.querySelector('.' + c + '[data-k="' + k + '"]'); return el ? el.value.trim() : ''; }; return { car: g('vcar'), sup: g('vsup'), date: g('vdate'), st: g('vst'), en: g('ven'), nh: g('vnh'), nm: g('vnm'), th: g('vth'), tm: g('vtm'), dc: g('vdc'), ic: g('vic') }; });
      if (!window.TJX || !window.TJX.patch) { st.err = '画面が古いままです。ページを再読み込み（Ctrl+Shift+R）してください'; draw(); return; }
      busy(true); st.err = ''; st.msg = '';
      /* 12/18：シートごとに、直した欄だけ書き換える（○×・①〜⑤はそのまま） */
      var hm = function (t) { if (!t) return ''; var q = t.split(':'); return Number(q[0]) + ':' + q[1]; };
      var edits = X.visits.map(function (o, k) {
        var v = V[k], dd = v.date ? v.date.split('-') : null;
        if (o.kind === 'five') { var mins = (Number(v.nh) || 0) * 60 + (Number(v.nm) || 0); return { sheet: o.si, cells: { H2: v.car, K2: v.sup, B3: dd ? dd[0] + '年' + Number(dd[1]) + '月' + Number(dd[2]) + '日' : '', H3: v.st ? v.st + '〜' + (v.en || '') + (mins ? '(' + mins + '分)' : '') : '', A57: v.dc, G57: v.ic } }; }
        return { sheet: o.si, cells: { Q2: v.car, AA2: v.sup, E5: dd ? dd[0] : '', I5: dd ? String(Number(dd[1])) : '', K5: dd ? String(Number(dd[2])) : '', M5: hm(v.st), P5: hm(v.en), V5: v.nh, Y5: v.nm, AC5: v.th, AG5: v.tm, B53: v.dc, O53: v.ic } };
      });
      var job = window.TJX.patch(JSZip, X.buf, edits);
      job.then(function (bytes) {
        return api('rosterApiTenjoXlsxSave', [{ row: x.row, expect: x.name, b64: b64u(bytes), fileName: X.fileName, date: V.map(function (v) { return v.date || '日付不明'; }).join('／'), sup: V.map(function (v) { return v.sup; }).join('／'), fix: x.fix || '', note: x.note || '', who: st.tj.who }, by]);
      }).then(function (t) { busy(false); t.who = st.tj.who; st.tj = t; delete st.tjx[x.row]; st.msg = '添乗記録を保存しました（記録のExcelも書き換えました）。'; load(); }, function (e) { busy(false); st.err = '保存できませんでした：' + e.message; draw(); });
    }
    function loadTj(name) {
      st.tjLoad = true;
      api('rosterApiTenjo', [name]).then(function (t) { st.tjLoad = false; t.who = name; st.tj = t; draw(); }, function (e) { st.tjLoad = false; st.err = e.message; draw(); });
    }
    function tjSave(op, p, ok, name) {
      var by = ((document.getElementById('rsBy') || {}).value || '').trim();
      if (!by) { save('x', {}, '').catch(function () {}); return; }
      busy(true); st.err = ''; st.msg = '';
      api('rosterApiTenjoSave', [op, p, by]).then(function (t) { busy(false); t.who = name; st.tj = t; st.msg = ok; load(); }, function (e) { busy(false); st.err = e.message; draw(); });
    }
    function openPerson(row) {
      st.sel = row; st.pi = 0; st.pload = true; st.person = null; st.tj = null; st.tjx = {}; draw();
      var rr = st.data.rows.filter(function (y) { return y.row === row; })[0]; if (rr) loadTj(rr.name);
      fetchPerson(row).then(function (p) { st.pload = false; if (st.sel === row) { st.person = p; draw(); } }, function (e) { st.pload = false; st.err = e.message; draw(); });
    }
    function readImg(f) {
      return new Promise(function (ok, ng) {
        var fr = new FileReader();
        fr.onerror = function () { ng(new Error('写真を読み込めませんでした')); };
        fr.onload = function () {
          var url = fr.result;
          if (f.size <= 8 * 1024 * 1024) return ok({ name: f.name, mime: f.type || 'image/jpeg', b64: String(url).split(',')[1] });
          var im = new Image(); im.onload = function () { var k = Math.min(1, 2400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok({ name: f.name.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', 0.9).split(',')[1] }); };
          im.onerror = function () { ng(new Error('写真を読み込めませんでした（HEICの場合はJPEGにしてください）')); }; im.src = url;
        };
        fr.readAsDataURL(f);
      });
    }
    /* 削除ボタン：押すと「本当に削除しますか？」が出て、「削除する」でだけ消す（12/18） */
    function delBtn(key, label) { return '<button class="rs-btn" type="button" data-del="' + key + '" style="color:#c8102e;border-color:#e8a0a8">🗑 ' + label + '</button>'; }
    function doDel(key) {
      var by = ((document.getElementById('rsBy') || {}).value || '').trim();
      if (!by) { save('x', {}, '').catch(function () {}); return; }
      var k = key.split(':'), i = Number(k[1]), r = st.data.rows.filter(function (y) { return y.row === st.sel; })[0];
      busy(true); st.err = ''; st.msg = '';
      if (k[0] === 'tj') {
        var x = st.tj.mine[i];
        api('rosterApiTenjoDelete', [{ row: x.row, expect: x.name, who: st.tj.who }, by]).then(function (t) { busy(false); t.who = st.tj.who; st.tj = t; st.tjx = {}; st.msg = '添乗記録を1件削除しました（Excelと原本は「_置き換え前」フォルダに移しました）。'; load(); }, function (e) { busy(false); st.err = '削除できませんでした：' + e.message; draw(); });
      } else {
        var ph = st.person.photos[i];
        api('rosterApiPhotoDelete', [r.row, r.name, ph.id, by]).then(function (p) { busy(false); st.person = p; PC[r.row] = Promise.resolve(p); st.pi = 0; st.msg = '顔写真を削除しました（ドライブのゴミ箱に移しました。30日間は戻せます）。'; load(); }, function (e) { busy(false); st.err = '削除できませんでした：' + e.message; draw(); });
      }
    }
    function bindModal() {
      var ov = document.getElementById('rsOv'); if (!ov) return;
      ov.querySelectorAll('[data-tjv]').forEach(function (b) { b.onclick = function () {
        var q = b.dataset.tjv.split(':'), row = q[0], k = Number(q[1]); st.tjv[row] = k;
        ov.querySelectorAll('[data-tjv^="' + row + ':"]').forEach(function (x) { x.classList.toggle('main', x === b); });
        ov.querySelectorAll('.tjvis[data-tjr="' + row + '"]').forEach(function (d) { d.style.display = Number(d.dataset.k) === k ? '' : 'none'; });
      }; });
      ov.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () {
        var key = b.dataset.del, sp = document.createElement('span');
        sp.style.cssText = 'display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;background:#fdecee;border:1px solid #f0b4bb;border-radius:8px;padding:4px 8px';
        sp.innerHTML = '<b style="color:#c8102e;font-size:13px">本当に削除しますか？' + (key.indexOf('tj') === 0 ? '（確認リストの行と記録のExcelを消します）' : '') + '</b><button class="rs-btn" type="button" data-cfok="1" style="background:#c8102e;color:#fff;border-color:#c8102e">削除する</button><button class="rs-btn" type="button" data-cfno="1">やめる</button>';
        b.parentNode.replaceChild(sp, b);
        sp.querySelector('[data-cfno]').onclick = function () { sp.parentNode.replaceChild(b, sp); };
        sp.querySelector('[data-cfok]').onclick = function () { doDel(key); };
      }; });
      /* 時間（開始〜終了）と正味指導時間を自動でそろえる（12/18） */
      ov.addEventListener('change', function (ev) { tmSync(ev.target, ov); });
      ov.querySelectorAll('[data-tjsave]').forEach(function (b) { b.onclick = function () { var i = Number(b.dataset.tjsave); saveTjx(i, ov.querySelector('[data-tj="' + i + '"]')); }; });
      ov.querySelectorAll('[data-tjedit]').forEach(function (b) { b.onclick = function () {
        var x = st.tj.mine[Number(b.dataset.tjedit)];
        if (!window.tjOpenEdit) { st.err = '編集画面を開けませんでした。ページを開き直してください'; draw(); return; }
        st.sel = 0; st.person = null; draw();
        window.tjOpenEdit(x.name, st.tj.who);
      }; });
      ov.querySelectorAll('[data-tjpdf]').forEach(function (b) { b.onclick = function () {
        var x = st.tj.mine[Number(b.dataset.tjpdf)], w = window.open('', '_blank');
        if (w) w.document.write('<p style="font:16px sans-serif;padding:20px">原本を読み込んでいます…</p>');
        b.disabled = true; b.textContent = '読み込み中…';
        api('rosterApiTenjoPdf', [x.row, x.name]).then(function (f) {
          var bin = atob(f.b64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
          var url = URL.createObjectURL(new Blob([u8], { type: f.mime }));
          if (w) w.location.href = url; else location.href = url;
          b.disabled = false; b.textContent = '原本（PDF）を見る';
        }, function (e) { if (w) w.close(); b.disabled = false; b.textContent = '原本（PDF）を見る'; st.err = e.message; draw(); });
      }; });
      var ad = document.getElementById('rsTjAdd'); if (ad) ad.onclick = function () {
        if (!window.tjAddFor) { st.err = '追加の画面を開けませんでした。ページを開き直してください'; draw(); return; }
        var who = st.tj.who; st.sel = 0; st.person = null; draw(); window.tjAddFor(who);
      };
      var lk = document.getElementById('rsTjLink'); if (lk) lk.onclick = function () {
        var sel = document.getElementById('rsTjL').value; if (sel === '') { st.err = 'つなぐ記録を選んでください'; draw(); return; }
        var l = st.tj.loose[Number(sel)];
        if (!confirm('確認リストの「' + l.name + '」の記録を、' + st.tj.who + ' さんの記録にしますか？\n（確認リストの名前が「' + st.tj.who + '」に変わります）')) return;
        tjSave('link', { row: l.row, expect: l.name, to: st.tj.who }, '「' + l.name + '」の記録を ' + st.tj.who + ' さんにつなぎました。', st.tj.who);
      };
      ov.querySelectorAll('[data-pi]').forEach(function (x) { x.onclick = function () { st.pi = Number(x.dataset.pi); draw(); }; });
      document.getElementById('rsCl').onclick = function () { st.sel = 0; st.person = null; draw(); };
      ov.onclick = function (e) { if (e.target === ov) { st.sel = 0; st.person = null; draw(); } };
      var r = st.data.rows.filter(function (y) { return y.row === st.sel; })[0];
      document.getElementById('rsDS').onclick = function () {
        var v = { name: document.getElementById('rsDN').value.trim(), yomi: document.getElementById('rsDY').value.trim(), join: document.getElementById('rsDJ').value, retire: document.getElementById('rsDR').value, memo: document.getElementById('rsDM').value };
        if (!v.name) { st.err = '氏名を入れてください'; draw(); return; }
        save('update', Object.assign({ row: r.row, expect: r.name }, v), v.name + ' さんを保存しました。').catch(function () {});
      };
      document.getElementById('rsPu').onclick = function () {
        var fs = Array.prototype.slice.call(document.getElementById('rsPf').files || []);
        if (!fs.length) { st.err = '写真を選んでください'; draw(); return; }
        var name = (document.getElementById('rsBy') || {}).value || by();
        if (!String(name).trim()) { save('x', {}, '').catch(function () {}); return; }
        if (!r.yomi) { st.err = '先にフリガナを入れて「保存する」を押してください（ファイル名に使います）'; draw(); return; }
        busy(true); st.err = ''; st.msg = '';
        Promise.all(fs.slice(0, 5).map(readImg)).then(function (files) {
          return api('rosterApiPhoto', [r.row, r.name, files, name.trim()]);
        }).then(function (p) { busy(false); st.person = p; PC[r.row] = Promise.resolve(p); st.msg = (p.saved || []).join('、') + ' を保存しました。'; load(); }, function (e) { busy(false); st.err = e.message; draw(); });
      };
    }
    function bindTop() {
      var r = document.getElementById('rsRe'); if (r) r.onclick = function () { st.msg = ''; load(); };
      var b = document.getElementById('rsBy'); if (b) b.onchange = function () { try { localStorage.setItem('mzBy', b.value.trim()); } catch (e) {} };
    }
    function bind() {
      root.querySelectorAll('input.yo,input.ck,#rsAY,#rsDY').forEach(function (x) { x.addEventListener('change', function () { x.value = kata(x.value); }); });
      root.querySelectorAll('.rsC').forEach(function (x) { x.onchange = function () { if (x.checked) st.chk[x.dataset.c] = true; else delete st.chk[x.dataset.c]; draw(); }; });
      var all = document.getElementById('rsAll');
      if (all) { var cs = Array.prototype.filter.call(root.querySelectorAll('.rsC'), function (x) { return x.closest('tr').style.display !== 'none'; }); all.checked = cs.length > 0 && cs.every(function (x) { return x.checked; }); all.onchange = function () { cs = Array.prototype.filter.call(root.querySelectorAll('.rsC'), function (x) { return x.closest('tr').style.display !== 'none'; }); cs.forEach(function (x) { if (all.checked) st.chk[x.dataset.c] = true; else delete st.chk[x.dataset.c]; }); draw(); }; }
      var bc = document.getElementById('rsBC'); if (bc) bc.onclick = function () { st.chk = {}; draw(); };
      var bg = document.getElementById('rsBG'); if (bg) bg.onclick = function () {
        var sel = st.data.rows.filter(function (r) { return st.chk[r.row]; });
        if (!sel.length) return;
        if (!confirm(sel.length + '人をまとめて離籍にしますか？\n\n' + sel.map(function (r) { return r.name; }).join('、') + '\n\n各アプリの名前の候補から消え、DMS提出者リストも「離籍」になります（過去の記録は残ります）。')) return;
        save('bulkGone', { rows: sel.map(function (r) { return { row: r.row, expect: r.name }; }) }, sel.length + '人を離籍にしました。').then(function () { st.chk = {}; draw(); }, function () {});
      };
      root.querySelectorAll('[data-open]').forEach(function (x) { x.onclick = function () { openPerson(Number(x.dataset.open)); }; x.onmouseenter = function () { fetchPerson(Number(x.dataset.open)).catch(function () {}); }; });
      root.querySelectorAll('[data-f]').forEach(function (x) { x.onclick = function () { st.f = x.dataset.f; keep(); draw(); }; });
      /* 検索：画面を描き直さず、その場で行を絞る（日本語入力の途中は待つ） */
      var qi = document.getElementById('rsQ'), comp = false;
      function applyQ() {
        st.q = qi.value; var q = qkey(st.q), n = 0;
        root.querySelectorAll('.rs-tbl tr[data-k]').forEach(function (tr) { var hit = !q || tr.dataset.k.indexOf(q) >= 0; tr.style.display = hit ? '' : 'none'; if (hit) n++; });
        var c = document.getElementById('rsCnt'); if (c) c.textContent = n;
      }
      qi.addEventListener('compositionstart', function () { comp = true; });
      qi.addEventListener('compositionend', function () { comp = false; applyQ(); });
      qi.addEventListener('input', function () { if (!comp) applyQ(); });
      document.getElementById('rsSort').onchange = function () { st.sort = this.value; try { localStorage.setItem('rsSort', st.sort); } catch (e) {} draw(); };
      document.getElementById('rsQC').onclick = function () { qi.value = ''; applyQ(); qi.focus(); };
      root.querySelectorAll('[data-act]').forEach(function (x) {
        x.onclick = function () {
          var tr = x.closest('tr'), row = Number(tr.dataset.row), r = st.data.rows.filter(function (y) { return y.row === row; })[0]; if (!r) return;
          var v = { name: tr.querySelector('.nm').value.trim(), yomi: r.yomi || '', join: normD(r.join), retire: normD(r.retire) };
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
