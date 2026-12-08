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


  /* ===== 見た目をタイヤ溝報告と同じ形にそろえる（上の紺色の帯・ポータルへ戻る・会社名・題名） ===== */
  var THEMES = {
    kizu: { w: 1000, pad: '12px', title: '#title', hide: ['header.app', 'a.portal'], move: ['#backBtn'],
      /* 未対応一覧(?list=)・判定ページ(?id=)は管理者用なので、管理者サイトへ戻す */
      back: function () { return /(^|&)(list|id)=/.test(location.search.slice(1)) ? { href: SITE + 'admin/', label: '管理者サイトへ戻る' } : null; },
      css: ':root{--bg:#f2f4f8;--accent:#002c83;--line:#d9dfea;--ink:#333}' +
        '.card{border-radius:16px!important}.card h2{font-size:18px!important;color:#002c83!important;font-weight:900!important}.vbtn{border-radius:14px!important;border-width:2px!important}.vbtn b{color:#002c83}' },
    pvt: { w: 560, pad: '14px', title: 'header h1', hide: ['body > header:not(.nsh-hero)'],
      css: ':root{--main:#002c83;--bg:#f2f4f8;--line:#d9dfea}' +
        '.card{border-radius:16px!important}.step{font-size:18px!important;font-weight:900!important;color:#002c83!important;margin-bottom:10px!important}' },
    route: { w: 880, pad: 'max(16px,env(safe-area-inset-left,0px))', title: '.wrap > header h1', lead: '.wrap > header .sub', hide: ['.wrap > header .back', '.wrap > header h1', '.wrap > header .sub', 'a.back'],
      skip: function () { return /(^|&)page=admin/.test(location.search.slice(1)); },
      css: ':root,:root:not([data-theme="light"]),:root[data-theme="dark"]{--bg:#f2f4f8!important;--card:#fff!important;--fg:#333!important;--mute:#5f6878!important;--line:#d9dfea!important;--acc:#002c83!important;--accsoft:#e8ecf5!important;--accfg:#fff!important;--has:#eef1f8!important;--link:#002c83!important;color-scheme:light!important}' +
        'body{padding:0 0 48px!important}.wrap{padding:16px max(16px,env(safe-area-inset-left,0px)) 0}.wrap > header:empty{display:none}' +
        'section{border-radius:16px!important}h2{font-size:18px!important;letter-spacing:0!important;text-transform:none!important;color:#002c83!important;font-weight:900!important}' }
  };
  var THEME_CSS = 'body{background:#f2f4f8!important;font-family:"Hiragino Kaku Gothic ProN","Noto Sans JP",system-ui,sans-serif!important}' +
    '.nsh-hero{background:#002c83;color:#fff}' +
    '.nsh-hero .nsh-in{margin:0 auto;padding:14px max(4vw,14px) 18px;position:relative}' +
    '.nsh-back{display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:0 18px 0 12px;border-radius:12px;background:#fff;color:#002c83!important;font-weight:900;font-size:16px;text-decoration:none!important}' +
    '.nsh-back b{font-size:24px;line-height:1;color:#b48044}' +
    '.nsh-rl{position:absolute;right:max(4vw,14px);top:22px;display:inline-flex;align-items:center;height:34px;padding:0 14px;border-radius:99px;border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff!important;font-size:13px;font-weight:700;text-decoration:none!important;cursor:pointer;font-family:inherit}' +
    '.nsh-brand{margin:12px 0 2px;font-size:13px;color:#c9d3ea;font-weight:700}' +
    '.nsh-hero h1,.nsh-hero .nsh-h1{display:block;margin:0;padding:0;font-size:clamp(26px,6vw,34px);line-height:1.25;font-weight:900;letter-spacing:.02em;color:#fff;flex:none;background:none}' +
    '.nsh-lead{margin:4px 0 0;color:#dfe6f5;font-size:14px}' +
    '.nsh-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.nsh-acts:empty{display:none}' +
    '.nsh-acts>*{display:inline-flex;align-items:center;min-height:42px;padding:0 16px;border-radius:12px;border:1px solid rgba(255,255,255,.55)!important;background:rgba(255,255,255,.12)!important;color:#fff!important;font:inherit;font-size:15px;font-weight:900;text-decoration:none;cursor:pointer}' +
    'a[href][target="_top"][style*="z-index:9999"],#gasReload{display:none!important}';
  function theme() {
    var name = (location.pathname.match(/\/Nissyo\/([^\/]+)\//) || [])[1];
    var t = THEMES[name];
    if (!t || (t.skip && t.skip())) return;
    var q = function (s) { return document.querySelector(s); };
    var st = document.createElement('style');
    st.textContent = THEME_CSS + (t.css || '') + (t.hide || []).map(function (s) { return s + '{display:none!important}'; }).join('');
    document.head.appendChild(st);
    var bk = (t.back && t.back()) || { href: SITE, label: 'ポータルへ戻る' };
    var hero = document.createElement('header');
    hero.className = 'nsh-hero';
    hero.innerHTML = '<div class="nsh-in" style="max-width:' + (t.w || 760) + 'px' + (t.pad ? ';padding-left:' + t.pad + ';padding-right:' + t.pad : '') + '">' +
      '<a class="nsh-back" target="_top" href="' + bk.href + '"><b>‹</b>' + bk.label + '</a>' +
      '<button type="button" class="nsh-rl" onclick="location.reload()"' + (t.pad ? ' style="right:' + t.pad + '"' : '') + '>↻ 再読み込み</button>' +
      '<p class="nsh-brand">株式会社日商　ウーブン走行業務</p><h1 class="nsh-h1"></h1><p class="nsh-lead" hidden></p><div class="nsh-acts"></div></div>';
    var tEl = t.title && q(t.title);
    var h1 = hero.querySelector('.nsh-h1');
    if (tEl && t.title.charAt(0) === '#') { tEl.classList.add('nsh-h1'); h1.replaceWith(tEl); }
    else h1.textContent = tEl ? tEl.textContent.trim() : (document.title || '').split('｜')[0];
    var lEl = t.lead && q(t.lead), lead = hero.querySelector('.nsh-lead');
    if (lEl && lEl.textContent.trim()) { lead.textContent = lEl.textContent.trim(); lead.hidden = false; }
    var acts = hero.querySelector('.nsh-acts');
    (t.move || []).forEach(function (s) { var el = q(s); if (el) acts.appendChild(el); });
    document.body.insertBefore(hero, document.body.firstChild);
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
    if (/<head(\s[^>]*)?>/i.test(html)) html = html.replace(/<head(\s[^>]*)?>/i, function (m) { return m + inj; });
    else html = inj + html;
    document.open(); document.write(html); document.close();
    if (res.title) document.title = res.title;
    try { theme(); } catch (e) { console.error(e); }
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
