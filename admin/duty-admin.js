/* 管理者サイト：走行スケジュールとの連動（12/24）
   ・dutyAdmin ＝「体温・PVT」タブの一番上に、本日の勤務状況（予定と、体温・PVTの報告状況）を出す
   ・schedAdmin＝「走行スケジュール」タブ（管理者用の画面 sched/admin-test.html を中に表示） */
(function () {
  var EXEC = 'https://script.google.com/macros/s/AKfycbzoUhQfwGo8v8QM7oVWficCq2-1CXUxWokMhDOcc7RnNC3PrIss9Wfe0Tl8giIaNrpXkA/exec';
  var FILES = ['../sched/data.js?v=20261226a', '../sched/next.js?v=4', '../sched/core.js?v=41'];
  var TYPES = ['業務開始', '60分休憩後', '10分休憩', '業務終了'], HEAD = ['業務開始', '60分休憩後', '10分休憩', '業務終了'];
  var CSS = '.dty .top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}.dty .top h2{margin:0}.dty .sg{display:flex;gap:6px}.dty .sg button{font:inherit;font-weight:900;border:2px solid var(--line);background:#fff;color:var(--navy);border-radius:10px;padding:6px 16px;cursor:pointer}.dty .sg button.on{background:var(--navy);border-color:var(--navy);color:#fff}' +
    '.dty .sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:0 0 10px}.dty .sum div{border:1px solid var(--line);border-radius:12px;padding:6px 12px;font-size:12px;font-weight:700;color:var(--sub)}.dty .sum b{display:block;font-size:24px;line-height:1.2;color:var(--navy)}.dty .sum .bad{border-color:#f0a3b0;background:#fff7f8}.dty .sum .bad b{color:var(--red)}' +
    '.dty table{width:100%;border-collapse:collapse;font-size:14px}.dty th{font-size:12px;color:var(--sub);text-align:left;padding:4px 6px;border-bottom:2px solid var(--line);white-space:nowrap}.dty td{padding:6px;border-bottom:1px solid #eef0f4;vertical-align:middle}.dty tr.bs td{background:var(--navysoft);color:var(--navy);font-weight:900;padding:4px 8px}.dty tr.late td{background:#fff3f5}' +
    '.dty .cn{font-weight:900;white-space:nowrap}.dty .nm{font-weight:800}.dty .z{display:inline-block;border-radius:6px;padding:1px 7px;font-size:12px;font-weight:900;white-space:nowrap}.dty .ok{background:var(--oksoft);color:var(--ok)}.dty .ng{background:var(--red);color:#fff}.dty .td{background:#fff3df;color:#8a5300}.dty .rs{background:#eceff1;color:#455a64}.dty .no{color:#a3abb8;font-weight:700}.dty .off{margin:10px 0 0;font-size:14px}' +
    '' +
    '.dty button.z{border:0;font-family:inherit;cursor:pointer;padding:4px 9px;text-decoration:underline;text-underline-offset:2px}.dty .off button{font:inherit;font-size:12px;font-weight:900;border:1.5px solid var(--line);background:#fff;color:var(--navy);border-radius:8px;padding:2px 8px;margin-left:4px;cursor:pointer}.dty .msg{border-radius:10px;padding:8px 12px;margin:0 0 10px;font-weight:800;background:var(--oksoft);color:var(--ok)}.dty .msg.ngm{background:#fff3f5;color:var(--red)}' +
    '.dtybg{position:fixed;inset:0;background:rgba(10,20,40,.45);z-index:100;display:flex;align-items:center;justify-content:center;padding:16px}.dtybg>div{background:#fff;border-radius:16px;padding:18px;max-width:420px;width:100%}.dtybg h3{margin:0 0 4px;font-size:18px;color:var(--navy)}.dtybg p{margin:0 0 12px;font-size:14px;line-height:1.6}.dtybg button{display:block;width:100%;font:inherit;font-weight:900;min-height:46px;border-radius:12px;border:2px solid var(--navy);background:var(--navy);color:#fff;margin-top:8px;cursor:pointer}.dtybg button.s{background:#fff;color:var(--navy);border-color:var(--line)}' +
    '.dty .n{display:none}@media (max-width:600px){.dty .w{display:none}.dty .n{display:inline}.dty .cn{white-space:normal;max-width:84px;line-height:1.3}.dty .nm{white-space:nowrap}.dty .z{text-align:center;line-height:1.25}.dty td,.dty th{padding:5px 3px}.dty table{font-size:13px}.dty .z{font-size:11px;padding:1px 4px}.dty .tw{overflow-x:auto}}';
  /* TSの方：スケジュールの表記 → 体温・PVTの名簿の氏名（12/24 報告の記録と勤務日で確認） */
  var TS = { 'TS渡邊': '渡邉　和樹', 'TS渡邉': '渡邉　和樹', 'TS三橋': '三橋　真也', 'TS安田': '安田　雄春', 'TS池田': '池田　浩' };
  function load(cb, ng) { var i = 0; (function nx() { if (i >= FILES.length) { cb(); return; } var s = document.createElement('script'); s.src = FILES[i++]; s.onload = nx; s.onerror = ng; document.head.appendChild(s); })(); }

  window.dutyAdmin = function (el) {
    if (!el) return;
    var css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
    el.innerHTML = '<section class="card dty"><h2>本日の勤務状況</h2><p class="meta">読み込み中…</p></section>';
    load(function () {
      /* 12/25：スケジュール・在籍者リストの受け取りを待たずにすぐ表示する（受け取ったら表示を作り直す） */
      var S = window.SCHED, app = start(S, el);
      S.syncRoster(function () { app.redraw(); });
      S.syncDoc().then(function (n) { if (n) app.redraw(); }).catch(function () {});
    }, function () { el.innerHTML = '<section class="card dty"><h2>本日の勤務状況</h2><div class="err">スケジュールを読み込めませんでした。「再読み込み」を押してください。</div></section>'; });
  };

  function start(S, el) {
    var esc = S.esc, D = S.live(), H = S.homes(D), CK = 'duty_status_cache';
    var j = new Date(Date.now() + 9 * 3600000), hr = j.getUTCHours(), day = new Date(j.getTime() - (hr < 4 ? 86400000 : 0)).toISOString().slice(0, 10);
    var h = hr < 4 ? hr + 24 : hr, sh = h < 15 ? 'AM' : 'PM', stat = {}, seq = 0, at = '';
    var full = {};
    function setRoster() { var ros = []; try { ros = JSON.parse(localStorage.getItem('sched_roster') || '[]'); } catch (e) {} full = {}; ros.forEach(function (n) { full[S.nameKey(n)] = n; }); }
    setRoster();
    var real = function (n) { return String(n || '').replace(/（\d+）$/, ''); };
    function people(s) {
      var k0 = s === 'AM' ? '1直' : '2直', seen = {}, out = [];
      S.ORDER.forEach(function (b) {
        S.dayList(D, b, day)[k0].forEach(function (x) {
          var n = real(x.m.name), k = S.nameKey(n); if (S.gone(n) || S.hidden(x.m, day) || S.away(H, D, b, x.m.name, day)) return;
          /* 12/26：号車のない移動の日は、本日の勤務状況に出さない */
          if (x.kind === '移動' && !x.car) return;
          if (seen[k]) { if (!seen[k].x.car && x.car) { seen[k].x = x; seen[k].b = b; } return; }
          seen[k] = { b: b, n: n, q: TS[n] || full[k] || n, k: k, x: x }; out.push(seen[k]);
        });
      });
      out.forEach(function (p) { p.no = /^TS/.test(p.n) && !TS[p.n]; p.need = !p.no && (/拠点待機/.test(p.x.v) || (!!p.x.car && (p.x.kind === '走行' || p.x.kind === '同乗'))); });
      return out;
    }
    /* 欠勤・有休にする前の予定（更新の記録から探す）。記録がなければ null */
    function before(b, m, v) {
      var l = (D.changeLog || {})[b] || [];
      for (var i = 0; i < l.length; i++) for (var k = 0; k < l[i].items.length; k++) { var x = l[i].items[k]; if (x.t === 'day' && x.d === day && x.name === m.name && x.to === v) return x.from || null; }
      return null;
    }
    /* 12/26：この表から、本日の予定を欠勤・有休に変える（戻す）。最新の内容を受け取ってから1マスだけ変えて、全員に反映する */
    var busy = false, msg = null;
    function put(b, id, n, was, v) {
      if (busy) return;
      var tk = ''; try { tk = sessionStorage.getItem('admTok') || ''; } catch (e) {}
      if (!tk) { msg = ['ログインが切れています。管理者サイトを開き直してから、もう一度押してください。', 1]; draw(); return; }
      busy = true; msg = [n + ' さんの予定を反映しています…（10秒ほどかかることがあります）']; draw();
      var ks = ['schedadm_v2', 'schedadm_v2_base', 'schedadm_v2_rev'], by = ''; try { by = localStorage.getItem('mzBy') || ''; } catch (e) {}
      function go(again) {
        return S.syncDoc().then(function () {
          var o = S.live(), r = o.bases[b].days[day] || {};
          if ((r[id] || '') !== was) throw new Error('ほかの管理者がこの方の予定を変えていたため、反映していません。最新の内容に直したので、確認してください。');
          r[id] = v;
          /* 「走行スケジュール」タブで入力中の下書きは、そのまま残す */
          var keep = ks.map(function (k) { return localStorage.getItem(k); });
          return S.publish(o, tk, by).then(function () { if (keep[0] !== null) ks.forEach(function (k, i) { if (keep[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, keep[i]); }); });
        }).catch(function (e) { if (!again && /CONFLICT/.test(String(e && e.message))) return go(1); throw e; });
      }
      go().then(function () { msg = [n + ' さんを「' + String(v).replace(/\n/g, ' ') + '」にして、ドライバー画面にも反映しました。']; }, function (e) {
        var m = String(e && e.message || e); msg = [/ログイン/.test(m) ? 'ログインが切れています。管理者サイトを開き直してから、もう一度押してください。' : /[ぁ-ん]/.test(m) ? m : '反映できませんでした。電波の状態を確認して、もう一度押してください。', 1];
      }).then(function () { busy = false; D = S.live(); H = S.homes(D); if (RES) apply(RES); draw(); if (RES && miss && !fetching) fetchAll(); });
    }
    function pop(t, p, btns) {
      var w = document.createElement('div'); w.className = 'dtybg';
      w.innerHTML = '<div role="dialog" aria-modal="true"><h3>' + esc(t) + '</h3><p>' + esc(p) + '</p>' + btns.map(function (x, i) { return '<button type="button" data-i="' + i + '">' + esc(x[0]) + '</button>'; }).join('') + '<button type="button" class="s">やめる</button></div>';
      document.body.appendChild(w);
      w.onclick = function (e) { if (e.target === w || e.target.className === 's') w.remove(); else if (e.target.dataset.i) { w.remove(); btns[e.target.dataset.i][1](); } };
    }
    function offs() {
      var seen = {}, out = [];
      S.ORDER.forEach(function (b) { var B = D.bases[b], r = B.days[day] || {}; B.members.forEach(function (m) { var k = S.kind(r[m.id]); if ((k === '欠勤' || k === '有休') && !S.gone(m.name) && !S.away(H, D, b, m.name, day) && !seen[real(m.name)]) { seen[real(m.name)] = 1; out.push({ t: b + ' ' + real(m.name) + '（' + k + '）', b: b, id: m.id, n: real(m.name), v: r[m.id], from: before(b, m, r[m.id]) }); } }); });
      return out;
    }
    function get(q, s) { return fetch(EXEC, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: 'getShiftStatus', args: [q, s, day] }) }).then(function (r) { return r.json(); }).then(function (r) { return r && r.ok && r.result ? r.result : { err: 1 }; }); }
    function ask(p, s, my, done) {
      var o = s === 'AM' ? 'PM' : 'AM';
      get(p.q, s).then(function (r) {
        /* 予定の時間帯に報告がなく、もう一方の時間帯で業務開始を報告しているとき（予定とちがう時間帯で勤務） */
        if (r.err || (r.done && r.done['業務開始']) || people(o).some(function (x) { return x.k === p.k; })) return r;
        return get(p.q, o).then(function (z) { if (z.done && z.done['業務開始']) r.alt = o; return r; });
      }).then(function (r) { if (my === seq) stat[s + p.k] = r; }, function () { if (my === seq) stat[s + p.k] = { err: 1 }; }).then(function () { if (my === seq) done(); });
    }
    /* 1人ずつ問い合わせる（まとめて取れなかったときの予備） */
    function fetchEach() {
      var my = ++seq, s = sh, q = people(s).filter(function (p) { return !p.no; }), run = 0;
      q.forEach(function (p) { delete stat[s + p.k]; });
      (function nx() { while (run < 5 && q.length) { run++; ask(q.shift(), s, my, function () { run--; if (!q.length && !run) at = new Date().toTimeString().slice(0, 5); draw(); nx(); }); } })();
      draw();
    }
    /* 12/25：AM・PMの全員分を1回でまとめて受け取る（getShiftStatusMany） */
    var RES = null, old = false, miss = 0;
    function apply(res) {
      RES = res; miss = 0;
      var idx = {}; Object.keys(res).forEach(function (n) { idx[S.nameKey(n)] = res[n]; });
      ['AM', 'PM'].forEach(function (s) {
        var o = s === 'AM' ? 'PM' : 'AM', oth = {};
        people(o).forEach(function (x) { oth[x.k] = 1; });
        people(s).forEach(function (p) {
          if (p.no) return;
          var a = res[p.q] || idx[S.nameKey(p.q)] || idx[p.k]; if (!a) { delete stat[s + p.k]; miss++; return; }
          var r = { done: a[s].done, times: a[s].times };
          /* 予定の時間帯に報告がなく、もう一方の時間帯で業務開始を報告しているとき（予定とちがう時間帯で勤務） */
          if (!r.done['業務開始'] && !oth[p.k] && a[o].done['業務開始']) r.alt = o;
          stat[s + p.k] = r;
        });
      });
    }
    function names() { var m = {}; ['AM', 'PM'].forEach(function (s) { people(s).forEach(function (p) { if (!p.no) m[p.q] = 1; }); }); return Object.keys(m); }
    function fetchAll() {
      var my = ++seq;
      fetching = true; draw();
      fetch(EXEC, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: 'getShiftStatusMany', args: [names(), day] }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (my !== seq) return;
          if (!(r && r.ok && r.result)) throw new Error('ng');
          at = new Date().toTimeString().slice(0, 5); old = false; fetching = false;
          apply(r.result);
          try { localStorage.setItem(CK, JSON.stringify({ day: day, at: at, res: r.result })); } catch (e) {}
          draw();
        })
        .catch(function () { if (my !== seq) return; fetching = false; old = false; fetchEach(); });
    }
    var fetching = false;
    /* 状態：ok 報告済み／ng 再実施／rs 理由あり／late 未報告（時間を過ぎている）／wait まだ */
    function cell(p, i) {
      var z = stat[sh + p.k], t = TYPES[i]; if (!z) return ['load', '…']; if (z.err) return ['err', '取得できず'];
      if (z.alt) return i ? ['wait', '―'] : ['alt', z.alt + 'で報告あり'];
      var v = z.done && z.done[t], tm = (z.times && z.times[t]) || '';
      if (v) { v = String(v); if (v === '理由あり') return ['rs', '理由あり']; return v.indexOf('再実施') >= 0 ? ['ng', '再実施 ' + tm] : ['ok', '済 ' + tm]; }
      if (!p.need) return ['wait', '―'];
      var from = sh === 'AM' ? 5 : 15; if (i === 0 ? h >= from + 1 : h >= from + 10) return [i ? 'td' : 'late', '未報告'];
      return ['wait', '―'];
    }
    function draw() {
      var L = people(sh), need = L.filter(function (p) { return p.need; }), cs = L.map(function (p) { return TYPES.map(function (t, i) { return cell(p, i); }); });
      var cnt = function (i, k) { return L.filter(function (p, n) { return p.need && k.indexOf(cs[n][i][0]) >= 0; }).length; };
      var CL = { ok: 'ok', ng: 'ng', rs: 'rs', late: 'ng', td: 'td', alt: 'td' }, late = cnt(0, ['late']), last = '', wait = L.some(function (p, n) { return cs[n][0][0] === 'load' && !p.no; }), O = offs();
      el.innerHTML = '<section class="card dty"><div class="top"><h2>本日の勤務状況　' + S.md(day) + '</h2><div class="sg">' + ['AM', 'PM'].map(function (x) { return '<button type="button" data-s="' + x + '" class="' + (x === sh ? 'on' : '') + '">' + x + '</button>'; }).join('') + '</div><button type="button" class="btn sub small" id="dtyR">↻ 報告状況を更新</button><span class="meta">' + (wait ? '報告状況を確認中…' : at ? at + ' 時点' + (fetching ? '（最新の状況を確認中…）' : '') : '') + '</span></div>' +
        (msg ? '<p class="msg' + (msg[1] ? ' ngm' : '') + '">' + esc(msg[0]) + '</p>' : '') +
        '<div class="sum"><div>勤務予定<b>' + L.length + '人</b></div><div>うち走行・同乗・拠点待機<b>' + need.length + '人</b></div><div>業務開始 報告済み<b>' + cnt(0, ['ok', 'ng', 'rs']) + '人</b></div><div class="' + (late ? 'bad' : '') + '">業務開始 未報告<b>' + (wait ? '…' : late + '人') + '</b></div><div>業務終了 報告済み<b>' + cnt(3, ['ok', 'ng', 'rs']) + '人</b></div></div>' +
        (L.length ? '<div class="tw"><table><tr><th>予定</th><th>名前</th>' + HEAD.map(function (t, i) { return '<th><span class="w">' + t + '</span><span class="n">' + ['開始', '60分', '10分', '終了'][i] + '</span></th>'; }).join('') + '</tr>' + L.map(function (p, n) {
          var hd = p.b !== last ? '<tr class="bs"><td colspan="6">' + p.b + '拠点</td></tr>' : ''; last = p.b;
          var lab = String(p.x.label).replace(/\n/g, ' '); if (p.x.car && (p.x.kind === '走行' || p.x.kind === '同乗')) lab = p.x.car + '号車' + (p.x.kind === '同乗' ? ' 同乗' : '');
          return hd + '<tr' + (cs[n][0][0] === 'late' ? ' class="late"' : '') + '><td class="cn">' + esc(lab) + '</td><td class="nm">' + esc(p.n) + (TS[p.n] ? '<small class="no">　' + esc(p.q) + '</small>' : '') + '</td>' + (p.no ? '<td colspan="4"><span class="no">名簿の氏名がわからないため、照合していません</span></td>' : cs[n].map(function (c) { var tap = (c[0] === 'late' || c[0] === 'td') && (cs[n][0][0] === 'late'), tg = tap ? 'button' : 'span'; return '<td><' + tg + (tap ? ' type="button" data-ab="' + n + '"' : '') + ' class="' + (CL[c[0]] ? 'z ' + CL[c[0]] : 'no') + '">' + esc(c[1].trim()).replace(/^済 /, '<span class="w">済 </span>').replace(/^再実施 /, '再実施<span class="w"> </span><br class="n">') + '</' + tg + '></td>'; }).join('')) + '</tr>';
        }).join('') + '</table></div>' : '<p class="meta">この時間帯の勤務予定はありません。</p>') +
        (O.length ? '<p class="off"><b>欠勤・有休：</b>' + O.map(function (o, i) { return esc(o.t) + (o.from ? '<button type="button" data-bk="' + i + '">元に戻す</button>' : ''); }).join('、') + '</p>' : '') +
        '<p class="meta" style="margin:8px 0 0">走行スケジュールの予定と、体温・PVTの報告を名前で照らし合わせています。走行・同乗・拠点待機の方で、業務開始の報告が始業から1時間を過ぎても出ていないと「未報告」が赤くなります。その行の「未報告」を押すと、欠勤・有休に変更できます（ドライバー画面にも出ます）。机上・研修などの方は赤くしません（号車のない移動の日の方は表示しません）。「AMで報告あり」「PMで報告あり」は、予定とちがう時間帯で報告している方です。</p></section>';
      el.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { if (sh === b.dataset.s) return; sh = b.dataset.s; if (RES) draw(); else { at = ''; fetchAll(); } }; });
      document.getElementById('dtyR').onclick = fetchAll;
      el.querySelectorAll('[data-ab]').forEach(function (b) { b.onclick = function () {
        if (busy) return; var p = L[b.dataset.ab], was = (D.bases[p.b].days[day] || {})[p.x.m.id] || '', f = function (v) { return function () { put(p.b, p.x.m.id, p.n, was, v); }; };
        pop(p.n + ' さん', S.md(day) + '　' + p.b + '　' + sh + '　予定：' + String(p.x.label).replace(/\n/g, ' ') + '　押すとすぐに、全員のドライバー画面にも反映されます。', [['欠勤にする', f('欠勤')], ['有休にする', f('有休')]]);
      }; });
      el.querySelectorAll('[data-bk]').forEach(function (b) { b.onclick = function () { if (busy) return; var o = O[b.dataset.bk]; pop(o.n + ' さん', S.md(day) + '　' + o.b + '　「' + o.v + '」を、前の予定「' + o.from.replace(/\n/g, ' ') + '」に戻しますか？　ドライバー画面にも反映されます。', [['元に戻す', function () { put(o.b, o.id, o.n, o.v, o.from); }]]); }; });
    }
    /* 前回の結果（同じ日のもの）があれば、まずそれを出してから最新に入れ替える */
    try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.day === day && c.res) { at = c.at; old = true; apply(c.res); } } catch (e) {}
    fetchAll();
    return { redraw: function () { setRoster(); D = S.live(); H = S.homes(D); if (RES) apply(RES); draw(); if (RES && miss && !fetching) fetchAll(); } };
  }

  window.schedAdmin = function (el) {
    if (!el) return;
    document.getElementById('app').style.maxWidth = '1400px';
    el.innerHTML = '<iframe src="../sched/admin-test.html?emb=1&v=' + Date.now() + '" title="走行スケジュール・点呼表（管理者用）" style="display:block;width:100%;border:1px solid var(--line);border-radius:14px;margin-top:14px;background:var(--bg)"></iframe>';
    /* 編集の小窓が画面の中央に出るよう、高さは画面に合わせて中でスクロールさせる */
    var f = el.querySelector('iframe'), fit = function () { f.style.height = Math.max(560, window.innerHeight - 24) + 'px'; };
    fit(); window.addEventListener('resize', fit);
  };
})();
