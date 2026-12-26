/* ウーブン走行業務：ポータルの月替わりパスワード（12/26）
   ・2027/1/5 15:00 から、Apps Script のデータを読むときに「通行証」が必要になる
   ・パスワードは毎月5日 15:00 に切り替え。LINEで連絡されたパスワードを1回入れると、
     その端末・ブラウザでは次の切り替えまで入力不要（通行証をこの端末に保存）
   ・パスワードの確認は管理者サイトの Apps Script が行う。ここにはパスワードは書かない
   ・各ページの <head> のいちばん最初で読み込む */
(function () {
  if (window.NISSYO_PK) return;
  var START = Date.UTC(2027, 0, 5, 6, 0, 0); // 2027/1/5 15:00（日本時間）
  var ADMIN_EXEC = 'https://script.google.com/macros/s/AKfycbzE9qosfI_6OT6eABD0iLxylt4DtDdi31rPvgLJAOsmIwypcffbBbf6w53fw4ajN7ik/exec';
  var K = 'nissyo_pk', GAS = /^https:\/\/script\.google\.com\/macros\/s\//;
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  var test = ls('nissyo_pk_test') === '1'; // 試験用：この端末だけ、開始前でもパスワードを求める
  var isAdmin = /\/Nissyo\/admin\//.test(location.pathname);
  function get() { try { var o = JSON.parse(ls(K) || 'null'); if (o && o.tok && Number(o.exp) > Date.now()) return o; } catch (e) {} return null; }
  function save(tok, exp) { ls(K, JSON.stringify({ tok: String(tok), exp: Number(exp) })); }
  function needed() { return test || Date.now() >= START; }
  function q(u) {
    var o = get(), s = [];
    if (o) s.push('__pk=' + encodeURIComponent(o.tok));
    if (test) s.push('__pkt=1');
    if (!s.length) return u;
    return u + (u.indexOf('?') < 0 ? '?' : '&') + s.join('&');
  }
  var of = window.fetch;
  if (of) window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : '';
    var gas = GAS.test(url);
    if (gas) {
      try {
        var m = String((init && init.method) || 'GET').toUpperCase();
        if (m === 'POST' && init && typeof init.body === 'string' && /^\s*\{/.test(init.body)) {
          var b = JSON.parse(init.body), o = get();
          if (o) b.__pk = o.tok;
          if (test) b.__pkt = 1;
          var ni = {}; for (var k in init) ni[k] = init[k]; ni.body = JSON.stringify(b); init = ni;
        } else if (m === 'GET') input = q(input);
      } catch (e) {}
    }
    var p = of.call(this, input, init);
    if (gas) p.then(function (r) { try { r.clone().json().then(function (j) { if (j && j.needPass) show(true); }, function () {}); } catch (e) {} }, function () {});
    return p;
  };

  /* ---- 入力画面 ---- */
  function clearCaches() {
    try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (/^shellc:/.test(k)) localStorage.removeItem(k); } } catch (e) {}
  }
  function show(force) {
    if (!force && get()) return;
    if (document.getElementById('__pkGate')) return;
    if (!document.documentElement) { setTimeout(function () { show(force); }, 50); return; }
    if (!get()) clearCaches();
    var d = document.createElement('div');
    d.id = '__pkGate';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:#f2f4f8;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font:16px/1.7 "Zen Kaku Gothic New",system-ui,sans-serif;color:#1f2633;overflow:auto');
    d.innerHTML = '<form style="width:min(100%,420px);background:#fff;border-radius:18px;padding:24px;border-top:6px solid #002c83;box-shadow:0 6px 24px rgba(0,44,131,.14);box-sizing:border-box">' +
      '<div style="font-size:13px;font-weight:700;color:#5f6878">株式会社日商　ウーブン走行業務</div>' +
      '<h1 style="margin:2px 0 8px;font-size:21px;color:#002c83">ポータルのパスワード</h1>' +
      '<p style="margin:0 0 14px;color:#5f6878;font-size:14px">パスワードは毎月5日 15:00 に変わります。LINEで連絡しているパスワードを入力してください。一度入れると、この端末では次の切り替えまで入力は不要です。</p>' +
      '<input id="__pkIn" type="password" inputmode="numeric" autocomplete="off" placeholder="パスワード" style="width:100%;box-sizing:border-box;font:inherit;font-size:22px;letter-spacing:.2em;padding:12px 14px;border:2px solid #c9d3ea;border-radius:12px">' +
      '<label style="display:flex;align-items:center;gap:6px;margin:8px 0 0;font-size:13px;color:#5f6878"><input type="checkbox" id="__pkSee"> 入力した文字を表示する</label>' +
      '<p id="__pkMsg" style="min-height:1.6em;margin:8px 0;color:#c8102e;font-weight:700;font-size:14px"></p>' +
      '<button id="__pkBtn" type="submit" style="width:100%;font:inherit;font-size:18px;font-weight:900;padding:14px;border:0;border-radius:12px;background:#002c83;color:#fff;cursor:pointer">開く</button>' +
      '</form>';
    document.documentElement.appendChild(d);
    var f = d.querySelector('form'), inp = d.querySelector('#__pkIn'), msg = d.querySelector('#__pkMsg'), btn = d.querySelector('#__pkBtn');
    d.querySelector('#__pkSee').onchange = function () { inp.type = this.checked ? 'text' : 'password'; };
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 100);
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var pw = inp.value.trim();
      if (!pw) { msg.textContent = 'パスワードを入力してください'; return; }
      btn.disabled = true; btn.textContent = '確認中…'; msg.textContent = '';
      of.call(window, ADMIN_EXEC, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: 'portalPassCheck', args: [pw] }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (r && r.ok && r.result && r.result.ok) { save(r.result.tok, r.result.exp); clearCaches(); location.reload(); return; }
          btn.disabled = false; btn.textContent = '開く';
          msg.textContent = (r && !r.ok && r.error) ? r.error : 'パスワードが違います。LINEで連絡している最新のパスワードを入力してください。';
          inp.select();
        }, function () { btn.disabled = false; btn.textContent = '開く'; msg.textContent = '通信できませんでした。電波の良い所でもう一度押してください。'; });
    };
  }

  window.NISSYO_PK = { q: q, get: get, save: save, show: show, needed: needed };
  /* 開いたとき：開始後で通行証がなければ入力画面（管理者サイトは管理者ログインで自動的に受け取るので出さない） */
  if (!isAdmin && needed() && !get()) show(false);
  /* ?pw=1 で開くと、通行証があっても入れ直せる */
  if (/(^|[?&])pw=1(&|$)/.test(location.search) && !isAdmin) show(true);
})();
