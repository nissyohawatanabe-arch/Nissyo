/* ウーブン走行業務：Apps Script の画面を GitHub から表示する共通の入れ物
   ・画面のHTMLは Apps Script（?__shell=1）から受け取り、このページに書き出す
   ・google.script.run とフォーム送信は、Apps Script へ fetch(POST) で送る
   ・こうすると Apps Script の「案内バー」が出ない */
(function () {
  var SITE = 'https://nissyohawatanabe-arch.github.io/Nissyo/';
  var GAS = 'https://script.google.com/macros/s/';
  /* 古いURL → 新しいURL（画面の中のリンクを書き換える） */
  var MAP = [
    [GAS + 'AKfycbzE9qosfI_6OT6eABD0iLxylt4DtDdi31rPvgLJAOsmIwypcffbBbf6w53fw4ajN7ik/exec?app=seibi', SITE + 'seibi/'],
    [GAS + 'AKfycbzE9qosfI_6OT6eABD0iLxylt4DtDdi31rPvgLJAOsmIwypcffbBbf6w53fw4ajN7ik/exec', SITE + 'admin/'],
    [GAS + 'AKfycby7hHcFOXprRGcUlCSr93VFfMyAmm0-36gNcKRJNw5Bn0Ea9_wLwflHGyLiQqdvLvz1bQ/exec', SITE],
    [GAS + 'AKfycbytHFNg8rCdxk-gSJiKplvhJGFHV4TYowDt1Xt3NXfBi3yAuo-DISEqDBXCBCGmHPdQ/exec', SITE + 'route/'],
    [GAS + 'AKfycbzKlSaCzBkrcNqHnR5Dpp7owit7uCZXqA8_ZSMj9v1eaH3OXO0zdDRHotsMyiRD3GJaHw/exec', SITE + 'kizu/'],
    [GAS + 'AKfycbynyvd1gpKTo7ShPZQsdlyIBiQ1VbbZSyumRCmfw8R5QwsffMCSoCab7K9Ab8RvEhZ0/exec', SITE + 'tire/'],
    [GAS + 'AKfycbzoUhQfwGo8v8QM7oVWficCq2-1CXUxWokMhDOcc7RnNC3PrIss9Wfe0Tl8giIaNrpXkA/exec', SITE + 'pvt/'],
    [GAS + 'AKfycbwr4Lv8XIeNJpu6C8wc5cLviBPQQjOkI22voVL9xakikiqyOIToajYGXfpEsXBcIxNR0w/exec', SITE + 'manual/'],
    [GAS + 'AKfycbwlbhtLUiE0SBOumA8ZQnxl2_82Wbhd2hRqcRbF_1tcNu-DjDnD1MqXXDXAJ3-Nm1DX/exec', SITE + 'ssd/']
  ];
  var cfg = window.SHELL || {};
  var EXEC = cfg.exec, BASE = location.origin + location.pathname, KEY = 'shell:' + location.pathname;

  /* 表示する画面の中で動く部分（google.script.run・フォーム送信の受け口） */
  function SHIM(c) {
    var api = function (body) {
      return fetch(c.exec, { method: 'POST', body: JSON.stringify(body) }).then(function (r) { return r.json(); });
    };
    var formObj = function (form) {
      var o = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.disabled || el.type === 'file' || el.type === 'submit' || el.tagName === 'BUTTON') return;
        if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
        if (el.tagName === 'SELECT' && el.multiple) { o[el.name] = Array.prototype.map.call(el.selectedOptions, function (x) { return x.value; }); return; }
        if (o[el.name] === undefined) o[el.name] = el.value; else o[el.name] = [].concat(o[el.name], el.value);
      });
      return o;
    };
    var runner = function (ok, ng, uo) {
      var base = {
        withSuccessHandler: function (f) { return runner(f, ng, uo); },
        withFailureHandler: function (f) { return runner(ok, f, uo); },
        withUserObject: function (u) { return runner(ok, ng, u); }
      };
      return new Proxy(base, { get: function (t, k) {
        if (k in t) return t[k];
        if (typeof k !== 'string') return undefined;
        return function () {
          var args = Array.prototype.map.call(arguments, function (a) { return (typeof HTMLFormElement !== 'undefined' && a instanceof HTMLFormElement) ? formObj(a) : a; });
          var fail = function (e) { if (ng) ng(e, uo); else console.error(e); };
          api({ __shell: 'api', fn: k, args: args }).then(function (r) {
            if (r && r.ok) { if (ok) ok(r.result, uo); }
            else fail(new Error((r && r.error) || '通信に失敗しました'));
          }, function () { fail(new Error('通信に失敗しました。電波の良い所でもう一度お試しください。')); });
        };
      } });
    };
    window.google = window.google || {};
    window.google.script = {
      run: runner(null, null, undefined),
      host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, editor: { focus: function () {} } },
      url: { getLocation: function (cb) {
        var q = new URLSearchParams(location.search), p = {}, ps = {};
        q.forEach(function (v, k) { if (!(k in p)) p[k] = v; (ps[k] = ps[k] || []).push(v); });
        cb({ parameter: p, parameters: ps, hash: location.hash.replace(/^#/, '') });
      } }
    };
    var post = function (form) {
      var f = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.disabled || el.type === 'file') return;
        if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
        if ((el.type === 'submit' || el.tagName === 'BUTTON') && el !== post.submitter) return;
        if (el.tagName === 'SELECT' && el.multiple) { Array.prototype.forEach.call(el.selectedOptions, function (x) { (f[el.name] = f[el.name] || []).push(x.value); }); return; }
        (f[el.name] = f[el.name] || []).push(el.value);
      });
      document.documentElement.style.cursor = 'progress';
      api({ __shell: 'post', fields: f }).then(function (r) {
        try { sessionStorage.setItem(c.key, JSON.stringify(r)); } catch (e) {}
        location.replace(c.base);
      }, function () { document.documentElement.style.cursor = ''; var d = document.createElement('div'); d.textContent = '送信できませんでした。電波の良い所でもう一度押してください。'; d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;background:#c8102e;color:#fff;font:700 15px/1.5 system-ui,sans-serif;padding:12px 14px;border-radius:10px'; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 5000); });
    };
    var mine = function (form) {
      var a = form.getAttribute('action') || '';
      var m = String(form.getAttribute('method') || form.method || 'get').toLowerCase();
      return m === 'post' && (a === '' || a.indexOf(c.base) === 0 || a.indexOf(c.exec) === 0);
    };
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button,input[type=submit]'); if (b && b.form) post.submitter = b; }, true);
    window.addEventListener('submit', function (e) {
      if (e.defaultPrevented || !mine(e.target)) return;
      e.preventDefault(); post(e.target);
    });
    var nat = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () { if (mine(this)) post(this); else nat.call(this); };
  }

  function fix(html) {
    MAP.forEach(function (m) { html = html.split(m[0]).join(m[1]); });
    return html;
  }
  function show(res) {
    if (!res || typeof res.html !== 'string') { fail(res && res.error); return; }
    var c = { exec: EXEC, base: BASE, key: KEY };
    var inj = '<meta name="viewport" content="width=device-width,initial-scale=1"><script>(' + SHIM.toString() + ')(' + JSON.stringify(c) + ');<\/script>';
    var html = fix(res.html);
    if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, function (m) { return m + inj; });
    else html = inj + html;
    document.open(); document.write(html); document.close();
    if (res.title) document.title = res.title;
  }
  function fail(msg) {
    document.body.innerHTML = '<div style="font:16px/1.7 system-ui,sans-serif;padding:24px;max-width:520px;margin:auto">' +
      '<p style="color:#c8102e;font-weight:700">読み込めませんでした。</p><p>電波の良い所で、もう一度開いてください。</p>' +
      '<button onclick="location.reload()" style="font:inherit;font-weight:700;padding:12px 18px;border-radius:10px;border:0;background:#002c83;color:#fff">再読み込み</button>' +
      (msg ? '<p style="color:#888;font-size:12px">' + String(msg).replace(/[<>&]/g, '') + '</p>' : '') + '</div>';
  }
  var saved = null;
  try { saved = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  if (saved) { try { show(JSON.parse(saved)); return; } catch (e) {} }
  var q = location.search.replace(/^\?/, '');
  fetch(EXEC + '?' + (q ? q + '&' : '') + '__shell=1' + (cfg.extra ? '&' + cfg.extra : ''))
    .then(function (r) { return r.json(); })
    .then(show, function (e) { fail(e && e.message); });
})();
