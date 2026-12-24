/* 管理者サイト：タブ名に「対応が必要な件数」を出す（12/17）
   車両傷情報＝未確認の傷報告、ルート訂正＝未対応・対応中、体温・PVT＝未確認の異常値（体温37.0℃以上・見逃し8回以上） */
(function () {
  var KIZU_EXEC = 'https://script.google.com/macros/s/AKfycbzKlSaCzBkrcNqHnR5Dpp7owit7uCZXqA8_ZSMj9v1eaH3OXO0zdDRHotsMyiRD3GJaHw/exec';
  var LABEL = { kizu: ['車両傷情報', '未確認'], fix: ['ルート訂正', '未対応'], pvt: ['体温・PVT', '異常値'], runlog: ['走行記録', '本日の停止・不可'] };
  function put(tab, n) {
    document.querySelectorAll('#tabs input[name=tab][value=' + tab + ']').forEach(function (i) {
      if (!i.form || i.form.classList.contains('rlf')) return; /* 「再読み込み」ボタンの文字は変えない */
      var b = i.form.querySelector('button'); if (!b) return;
      b.innerHTML = LABEL[tab][0] + (n > 0 ? ' <span style="display:inline-block;background:#c8102e;color:#fff;border-radius:99px;padding:0 8px;font-size:12px;line-height:20px;margin-left:4px">' + LABEL[tab][1] + ' ' + n + '</span>' : '');
    });
  }
  function saved(k) { try { var v = JSON.parse(sessionStorage.getItem('admBadge') || '{}'); return k ? v[k] : v; } catch (e) { return k ? undefined : {}; } }
  function keep(k, n) { try { var v = saved(); v[k] = n; sessionStorage.setItem('admBadge', JSON.stringify(v)); } catch (e) {} }
  window.admBadges = function (D) {
    if (!D || !D.token || D.fk) return;
    var s = saved(); Object.keys(LABEL).forEach(function (k) { if (typeof s[k] === 'number') put(k, s[k]); }); // 前回の件数をすぐ出す
    // 開いているタブは画面の内容から数える（いちばん新しい）
    if (D.tab === 'fix' && D.fixes) { var nf = D.fixes.filter(function (f) { return f.status === '未対応' || f.status === '対応中'; }).length; put('fix', nf); keep('fix', nf); }
    if (D.tab === 'pvt' && D.pvt) { put('pvt', D.pvt.length); keep('pvt', D.pvt.length); }
    if (D.tab === 'runlog' && D.runlog && D.runlog.rows) { // 本日の停止・不可のうち、確認済みにしていないもの（画面の赤い欄と同じ）
      var td = new Date(Date.now() + 9 * 3600000), p2 = function (n) { return ('0' + n).slice(-2); }, ts = td.getUTCFullYear() + '/' + p2(td.getUTCMonth() + 1) + '/' + p2(td.getUTCDate());
      var nr = D.runlog.rows.filter(function (x) { return x.date === ts && /^(走行停止|走行不可)/.test(x.note || '') && !x.ok; }).length; put('runlog', nr); keep('runlog', nr); }
    window.__api({ api: 'adminBadges', args: [D.token] }).then(function (r) {
      if (!r || !r.ok) return;
      [['fix','fix'], ['pvt','pvt'], ['run','runlog']].forEach(function (kk) { var k = kk[1], n = r.result[kk[0]]; if (k === 'runlog' && D.tab === 'runlog' && D.runlog) return; if (n >= 0) { put(k, n); keep(k, n); } });
    }, function () {});
    fetch(KIZU_EXEC, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: 'getPending', args: [] }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (r && r.ok && r.result && r.result.items) { var n = r.result.items.length; put('kizu', n); keep('kizu', n); } })
      .catch(function () {});
  };
})();
