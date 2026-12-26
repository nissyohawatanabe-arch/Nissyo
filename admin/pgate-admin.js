/* 管理者サイト：ポータルの月替わりパスワード（12/26）
   ・LINE展開日〜切り替え（毎月5日 15:00）までは、どのタブでも上に赤い案内を出す
   ・お知らせタブに「ポータルのパスワード」欄（今月・次のパスワード、LINE展開文のコピー、変更）
   ・パスワードはドライバー側のポータルには一切出さない */
(function () {
  var WD = ['日', '月', '火', '水', '木', '金', '土'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jst(ms) { var d = new Date(Number(ms) + 9 * 3600000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: WD[d.getUTCDay()], h: d.getUTCHours(), mi: d.getUTCMinutes() }; }
  function md(ms) { var t = jst(ms); return t.m + '/' + t.d + '（' + t.w + '）'; }
  function mdh(ms) { var t = jst(ms); return md(ms) + ' ' + t.h + ':' + ('0' + t.mi).slice(-2); }
  function copy(text, btn) {
    var done = function () { var o = btn.textContent; btn.textContent = 'コピーしました'; setTimeout(function () { btn.textContent = o; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fb); else fb();
    function fb() { var t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;top:-1000px'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) {} t.remove(); }
  }
  window.pgateAdmin = function (D) {
    if (!D || !D.token || D.fk || !window.__api) return;
    var app = document.getElementById('app'); if (!app) return;
    window.__api({ api: 'adminPortalPass', args: [D.token] }).then(function (r) {
      if (!r || !r.ok || !r.result) return;
      var x = r.result, nx = x.next, cur = x.cur;
      var old = document.getElementById('pgBanner'); if (old) old.remove();
      var old2 = document.getElementById('pgPanel'); if (old2) old2.remove();
      if (x.banner) {
        var b = document.createElement('div');
        b.id = 'pgBanner';
        b.style.cssText = 'border:2px solid #c8102e;background:#fff1f2;border-radius:12px;padding:12px 14px;margin:14px 0 0';
        b.innerHTML = '<div style="font-weight:900;color:#c8102e">🔑 ポータルのパスワード展開日です（' + esc(md(nx.announce)) + '）</div>' +
          '<div style="margin-top:4px">' + esc(mdh(nx.sw)) + ' から新しいパスワード <b style="font-size:18px;letter-spacing:.1em">' + esc(nx.pw) + '</b> に切り替わります。下のボタンでLINE展開文をコピーして、在籍者のLINEグループに貼ってください。</div>' +
          '<button type="button" class="btn line small" id="pgCopy1" style="margin-top:8px">LINE展開文をコピー</button>';
        app.insertBefore(b, app.firstChild);
        b.querySelector('#pgCopy1').onclick = function () { copy(x.line, this); };
      }
      if (D.tab !== 'notice') return;
      var p = document.createElement('section');
      p.id = 'pgPanel'; p.className = 'card';
      p.innerHTML = '<h2>🔑 ポータルのパスワード（ドライバー用）</h2>' +
        '<p class="meta" style="margin:0 0 8px">毎月5日 15:00 に切り替わります（2027/1/5 15:00 から使用）。パスワードはこの画面だけに表示され、ドライバー側のポータルには出ません。LINEで在籍者だけに展開してください。</p>' +
        '<div style="display:grid;gap:8px">' +
        '<div><b>今のパスワード：</b>' + (cur ? '<b style="font-size:18px;letter-spacing:.1em">' + esc(cur.pw) + '</b>（' + esc(mdh(cur.to)) + ' まで）' : '<span class="meta">まだ使っていません（' + esc(mdh(x.start)) + ' から）</span>') + '</div>' +
        '<div><b>次のパスワード：</b><b style="font-size:18px;letter-spacing:.1em">' + esc(nx.pw) + '</b>（' + esc(mdh(nx.sw)) + ' から　／　LINE展開日：' + esc(md(nx.announce)) + '）</div>' +
        '</div>' +
        '<div style="margin-top:10px"><button type="button" class="btn line small" id="pgCopy2">次のパスワードのLINE展開文をコピー</button></div>' +
        '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700;color:var(--navy)">次のパスワード・切り替え日時を変える</summary>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:8px">' +
        '<label style="display:grid;gap:2px;font-size:13px">パスワード（数字・英字 4〜12文字）<input id="pgPw" value="' + esc(nx.pw) + '" style="font:inherit;font-size:16px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;width:12em"></label>' +
        '<label style="display:grid;gap:2px;font-size:13px">切り替え日時<input id="pgSw" type="datetime-local" value="' + esc(x.nextSwLocal) + '" style="font:inherit;font-size:16px;padding:8px 10px;border:1px solid var(--line);border-radius:8px"></label>' +
        '<button type="button" class="btn navy small" id="pgSave">保存</button>' +
        '<button type="button" class="btn sub small" id="pgGen">新しく作り直す</button></div>' +
        '<p class="meta" id="pgMsg" style="margin:6px 0 0">切り替え日時を空にすると、5日 15:00 に戻ります。すでにLINEで展開したあとに変えた場合は、もう一度展開してください。</p></details>';
      var anchor = app.querySelector('section, .card');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(p, anchor); else app.appendChild(p);
      p.querySelector('#pgCopy2').onclick = function () { copy(x.line, this); };
      var send = function (pw) {
        var m = p.querySelector('#pgMsg'); m.textContent = '保存中…';
        window.__api({ api: 'adminPortalPassSet', args: [D.token, nx.p, pw, p.querySelector('#pgSw').value] }).then(function (r) {
          if (r && r.ok) { window.pgateAdmin(D); } else m.textContent = (r && r.error) || '保存できませんでした';
        }, function () { m.textContent = '通信できませんでした'; });
      };
      p.querySelector('#pgSave').onclick = function () { send(p.querySelector('#pgPw').value.trim()); };
      p.querySelector('#pgGen').onclick = function () { send(''); };
    }, function () {});
  };
})();
