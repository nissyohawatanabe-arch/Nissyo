/* 管理者サイト「SSD管理」タブ：FAX未対応の一覧＋SSD管理画面（ドライバー側と同じ画面）を埋め込み */
(function () {
  var EXEC = 'https://script.google.com/macros/s/AKfycbwlbhtLUiE0SBOumA8ZQnxl2_82Wbhd2hRqcRbF_1tcNu-DjDnD1MqXXDXAJ3-Nm1DX/exec';
  var SSD_URL = '../ssd/';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(fn, args) {
    return fetch(EXEC, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: fn, args: args || [] }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || '通信できませんでした'); var o = JSON.parse(r.result); if (o.error) throw new Error(o.error); return o; });
  }
  var cache = null;
  function state(fresh) { if (!cache || fresh) cache = api('apiState'); return cache; }
  function unList(o) { return (o.contacts || []).filter(function (x) { return x.ct === 'FAX未対応'; }); }

  // どのタブでも：タブ名にFAX未対応の件数を出す
  window.ssdFaxBadge = function () {
    state().then(function (o) {
      var n = unList(o).length;
      document.querySelectorAll('#tabs input[name=tab][value=ssd]').forEach(function (i) {
        var b = i.form && i.form.querySelector('button'); if (!b) return;
        b.innerHTML = 'SSD管理' + (n ? ' <span style="display:inline-block;background:#c8102e;color:#fff;border-radius:99px;padding:0 8px;font-size:12px;line-height:20px;margin-left:4px">FAX未対応 ' + n + '</span>' : '');
      });
      var bs = document.getElementById('ssdFaxNote');
      if (bs) bs.innerHTML = n ? '<span style="color:#c8102e;font-weight:900">FAX未対応が ' + n + ' 件あります。</span>' : 'FAX未対応はありません。';
    }).catch(function () {});
  };

  window.ssdAdmin = function (D, root) {
    var arm = 0;
    root.innerHTML =
      '<section class="card"><h2 id="sfTtl">出庫のFAX対応依頼（未対応）</h2><p class="meta">ドライバーが「FAX対応依頼」で出庫を記録し、まだ「対応済」になっていないものです。「PDF」でFAX用紙を確認・保存できます。FAXを送ったら「対応済にする」を押してください（2回押しで確定）。</p><div id="sfList"><p class="meta">読み込んでいます…</p></div>' +
      '<div class="links" style="margin-top:10px"><button class="btn sub small" type="button" id="sfRe">↻ 最新にする</button><a class="btn sub small" href="' + SSD_URL + '" target="_blank" rel="noopener">SSD管理を別の画面で開く</a></div></section>' +
      '<section class="card"><h2>SSD管理（入出庫の画面）</h2><p class="meta">ドライバー側と同じ画面です。ここから入出庫の記録・在庫の確認・FAX用紙のPDFもできます。</p>' +
      '<iframe id="sfFrame" src="' + SSD_URL + '" title="SSD管理" style="width:100%;height:85vh;min-height:600px;border:1px solid #d9dfea;border-radius:12px;background:#f2f4f8"></iframe></section>';
    var list = root.querySelector('#sfList');
    function draw(o) {
      var un = unList(o);
      var ttl = root.querySelector('#sfTtl');
      ttl.textContent = '出庫のFAX対応依頼（' + (un.length ? '未対応 ' + un.length + '件' : '未対応なし') + '）';
      ttl.style.color = un.length ? '#c8102e' : '';
      if (!un.length) { list.innerHTML = '<p class="meta">FAX未対応の出庫はありません。（最新：' + esc(o.now) + '）</p>'; return; }
      list.innerHTML = '<div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr style="background:#e8ecf5"><th style="padding:6px;text-align:left">出庫日</th><th style="padding:6px;text-align:left">拠点</th><th style="padding:6px;text-align:left">本数・内訳</th><th style="padding:6px;text-align:left">発送先</th><th style="padding:6px;text-align:left">記入者</th><th style="padding:6px"></th></tr></thead><tbody>' +
        un.map(function (x) {
          return '<tr style="border-top:1px solid #d9dfea"><td style="padding:6px;white-space:nowrap">' + esc(x.d) + '</td><td style="padding:6px;white-space:nowrap"><b>' + esc(x.loc) + '</b></td><td style="padding:6px">' + esc(x.a) + '本' + (x.det ? '<br><small>' + esc(x.det) + (x.st ? '（' + esc(x.st) + '）' : '') + '</small>' : '') + '</td><td style="padding:6px">' + esc(x.p) + (x.pd ? '<br><small>' + esc(x.pd) + '</small>' : '') + '</td><td style="padding:6px">' + esc(x.s || '―') + '</td>' +
            '<td style="padding:6px;white-space:nowrap"><button class="btn sub small" type="button" data-pdf="' + x.row + '" style="margin-right:6px">PDF</button><button class="btn small" type="button" data-row="' + x.row + '">' + (arm === x.row ? '本当に対応済にする' : '対応済にする') + '</button></td></tr>';
        }).join('') + '</tbody></table></div><p class="meta">最新：' + esc(o.now) + '</p>';
      list.querySelectorAll('button[data-pdf]').forEach(function (b) {
        b.onclick = function () {
          var row = +b.dataset.pdf, x = un.filter(function (y) { return y.row === row; })[0]; if (!x) return;
          b.disabled = true; b.textContent = '作成中…';
          api('apiFaxPdf', [JSON.stringify({ row: x.row, rows: x.rows })])
            .then(function (p) { b.disabled = false; b.textContent = 'PDF'; showPdf(x, p); })
            .catch(function (e) { b.disabled = false; b.textContent = 'PDF'; alert('FAX用紙を作れませんでした：' + e.message); });
        };
      });
      list.querySelectorAll('button[data-row]').forEach(function (b) {
        b.onclick = function () {
          var row = +b.dataset.row, x = un.filter(function (y) { return y.row === row; })[0]; if (!x) return;
          if (arm !== row) { arm = row; draw(o); return; }
          arm = 0; b.disabled = true; b.textContent = '保存しています…';
          api('apiContact', [JSON.stringify({ row: x.row, rows: x.rows, status: 'FAX対応済' })])
            .then(function (n) { cache = Promise.resolve(n); draw(n); window.ssdFaxBadge(); })
            .catch(function (e) { b.disabled = false; b.textContent = '対応済にする'; alert('保存できませんでした：' + e.message); });
        };
      });
    }
    // FAX用紙をSSD管理と同じように画面の上に表示（PDFを保存・閉じる）
    function showPdf(x, p) {
      var bin = atob(p.b64), u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' }));
      var ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
      ov.innerHTML = '<div style="background:#fff;border-radius:12px;width:min(900px,100%);height:min(92vh,1200px);display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid #d9dfea"><b style="flex:1;min-width:160px">FAX用紙（' + esc(x.loc) + '　' + esc(String(x.d).slice(5)) + ' 持ち込み）</b>' +
        '<a class="btn small" id="pvSave" target="_blank" rel="noopener">PDFを保存</a><button class="btn sub small" type="button" id="pvClose">閉じる</button></div>' +
        '<iframe title="FAX用紙" style="flex:1;width:100%;border:0;background:#f2f4f8"></iframe></div>';
      var a = ov.querySelector('#pvSave'); a.href = url; a.download = p.name || 'FAX用紙.pdf';
      ov.querySelector('iframe').srcdoc = p.html || '';
      function close() { URL.revokeObjectURL(url); ov.remove(); }
      ov.querySelector('#pvClose').onclick = close;
      ov.onclick = function (e) { if (e.target === ov) close(); };
      document.body.appendChild(ov);
    }
    function load(fresh) {
      list.innerHTML = '<p class="meta">読み込んでいます…</p>';
      state(fresh).then(draw).catch(function (e) { list.innerHTML = '<div class="err">SSDのデータを読めませんでした：' + esc(e.message) + '</div>'; });
    }
    root.querySelector('#sfRe').onclick = function () { load(true); window.ssdFaxBadge(); };
    load(false);
  };
})();
