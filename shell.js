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
      /* 12/26：管理者ツール(?page=admin)は管理者サイトへ戻す */
      back: function () { return /(^|&)page=admin/.test(location.search.slice(1)) ? { href: SITE + 'admin/', label: '管理者サイトへ戻る' } : null; },
      css: ':root{--main:#002c83;--bg:#f2f4f8;--line:#d9dfea}' +
        '.card{border-radius:16px!important}.step{font-size:18px!important;font-weight:900!important;color:#002c83!important;margin-bottom:10px!important}' },
    route: { w: 880, pad: 'max(16px,env(safe-area-inset-left,0px))', title: '.wrap > header h1', lead: '.wrap > header .sub', hide: ['.wrap > header .back', '.wrap > header h1', '.wrap > header .sub', 'a.back'],
      skip: function () { return /(^|&)page=admin/.test(location.search.slice(1)); },
      css: ':root,:root:not([data-theme="light"]),:root[data-theme="dark"]{--bg:#f2f4f8!important;--card:#fff!important;--fg:#333!important;--mute:#5f6878!important;--line:#d9dfea!important;--acc:#002c83!important;--accsoft:#e8ecf5!important;--accfg:#fff!important;--has:#eef1f8!important;--link:#002c83!important;color-scheme:light!important}' +
        'body{padding:0 0 48px!important}.wrap{padding:16px max(16px,env(safe-area-inset-left,0px)) 0}.wrap > header:empty{display:none}' +
        'section{border-radius:16px!important}h2{font-size:18px!important;letter-spacing:0!important;text-transform:none!important;color:#002c83!important;font-weight:900!important}' }
  };
  /* SSD管理：上にポータルへ戻るボタン */
  THEMES.ssd = { w: 1100, pad: '12px', title: '#ttl', keepBg: true, css: 'body{border-top:0!important}.nsh-hero #ttl{color:#fff!important;font-size:clamp(26px,6vw,34px)!important;margin:0!important}' };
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
    if (t.plain) {
      /* 見た目は元のまま、題名の上に「ポータルへ戻る」だけ置く */
      var box = q('.wrap') || document.body;
      if (q('.nsh-pback')) return;
      var a = document.createElement('a');
      a.className = 'nsh-pback'; a.target = '_top'; a.href = SITE;
      a.innerHTML = '<b style="font-size:22px;line-height:1;color:#b48044">‹</b>ポータルへ戻る';
      a.style.cssText = 'display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:0 0 12px;align-self:flex-start;width:auto;padding:0 16px 0 12px;border-radius:12px;background:#fff;border:2px solid #002c83;color:#002c83;font-weight:900;font-size:15px;text-decoration:none';
      box.insertBefore(a, box.firstChild);
      return;
    }
    var st = document.createElement('style');
    st.textContent = (t.keepBg ? THEME_CSS.replace(/^body\{background:#f2f4f8!important;/, 'body{') : THEME_CSS) + (t.css || '') + (t.hide || []).map(function (s) { return s + '{display:none!important}'; }).join('');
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


  /* ===== ルート展開：SBR／KPI／指定ルートの「走行開始・走行終了」記録欄（ルート訂正欄の上） =====
     画面側の変数（st・D・RAW）を使うため、画面の中で動く <script> として差し込む */
  function RUNBOX() {
    var Q = function (id) { return document.getElementById(id); };
    var fx = Array.prototype.filter.call(document.querySelectorAll('h2'), function (h) { return h.textContent.indexOf('訂正を依頼') >= 0; })[0];
    var anchor = fx && fx.closest('section');
    if (!anchor || Q('runsec')) return;
    var css = document.createElement('style');
    css.textContent = '#runsec .runinfo{margin:0 0 10px;font-size:14px;line-height:1.7;color:#333}#runsec .runinfo b{color:#002c83}' +
      '#runsec .shrow{display:flex;gap:8px;margin:0 0 10px}#runsec .shb{flex:1;min-height:48px;border-radius:12px;border:2px solid #c9d1e3;background:#fff;color:#5f6878;font:inherit;font-size:15px;font-weight:900;cursor:pointer;line-height:1.25}' +
      '#runsec .shb small{display:block;font-size:12px;font-weight:400}#runsec .shb.on{border-color:#002c83;background:#e8ecf5;color:#002c83}' +
      '#runsec .runf{display:flex;align-items:center;gap:6px 14px;margin:0 0 10px;flex-wrap:wrap;font-size:13px}#runsec .runf label{font-weight:700;color:#002c83;display:inline-flex;align-items:center;gap:6px}' +
      '#runsec input[type=text]{font:inherit;font-size:14px;padding:6px 8px;border:1px solid #d9dfea;border-radius:8px;background:#fff;width:11em;max-width:100%}#runsec select{font:inherit;font-size:14px;padding:5px 8px;border:1px solid #d9dfea;border-radius:8px;background:#fff;max-width:100%}' +
      '#runsec .runsum{margin:8px 0 4px;font-size:13px;color:#5f6878;display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center}#runsec .runsum span{padding:3px 10px;border-radius:99px;background:#f2f4f8}#runsec .runsum span.on{background:#002c83;color:#fff;font-weight:700}#runsec .runcnt{margin:4px 0 12px;padding:10px 12px;border-radius:12px;background:#eef1f8;font-size:14px;color:#002c83;display:flex;gap:18px;flex-wrap:wrap}#runsec .runcnt b{font-size:20px}' +
      '#runsec .runbtns{display:flex;gap:10px}#runsec .runbtns button{flex:1;min-height:56px;border-radius:14px;border:2px solid #002c83;background:#fff;color:#002c83;font:inherit;font-size:17px;font-weight:900;cursor:pointer;line-height:1.3}' +
      '#runsec .runbtns button.go{background:#002c83;color:#fff}#runsec .runbtns button:disabled{opacity:.35;cursor:default}' +
      '#runsec ul{list-style:none;margin:12px 0 0;padding:0;font-size:15px}#runsec li{padding:10px 0;border-top:1px solid #eef1f8}' +
      '#runsec .lirow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#runsec .lirow .tx{flex:1;min-width:10em}' +
      '#runsec .gt{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:14px;color:#333}#runsec .gt .n{width:64px;height:40px;box-sizing:border-box;text-align:center;font:inherit;font-size:20px;font-weight:900;color:#002c83;border:1.5px solid #002c83;border-radius:10px;background:#fff;padding:0}' +
      '#runsec .gt button{width:44px;height:40px;border-radius:10px;border:1px solid #002c83;background:#fff;color:#002c83;font:inherit;font-size:22px;font-weight:900;cursor:pointer;line-height:1}' +
      '#runsec .cx{min-height:38px;padding:0 12px;border-radius:10px;border:1px solid #c8102e;background:#fff;color:#c8102e;font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
      '#runsec .cx.yes{background:#c8102e;color:#fff}#runsec .cx.no{border-color:#9aa3b5;color:#5f6878}' +
      '#runsec .ask{margin-top:8px;padding:10px 12px;border-radius:10px;background:#fdecee;color:#8a0d20;font-weight:700}#runsec .ask .cx{margin:8px 8px 0 0}' +
      '#runsec .ed{margin-top:8px;padding:10px 12px;border-radius:10px;background:#eef1f8;font-size:14px}#runsec .ed label{display:inline-flex;align-items:center;gap:6px;margin:0 14px 8px 0;font-weight:700;color:#002c83}' +
      '#runsec .ed input[type=time]{font:inherit;font-size:17px;padding:6px 8px;border:1px solid #9aa3b5;border-radius:8px;background:#fff}#runsec .ed .bt{display:flex;gap:8px;flex-wrap:wrap}' +
      '#runsec .ok2{min-height:40px;padding:0 16px;border-radius:10px;border:0;background:#002c83;color:#fff;font:inherit;font-size:15px;font-weight:900;cursor:pointer}' +
      '#runsec .fx2{min-height:38px;padding:0 12px;border-radius:10px;border:1px solid #002c83;background:#fff;color:#002c83;font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
      '#runsec .runbtns button.warn{border-color:#c8102e;color:#c8102e}#runsec .runbtns button.warn small{display:block;font-size:12px;font-weight:400}#runsec .runbtns button.warn:disabled{opacity:.35}' +
      '#runsec .pn{margin-top:10px;padding:12px;border-radius:12px;background:#fff1f2;border:1px solid #f0a3b0}#runsec .pn h3{margin:0 0 8px;font-size:15px;color:#8a0d20}#runsec .pn label{display:block;margin:0 0 8px;font-weight:700;font-size:13px;color:#333}#runsec .pn select,#runsec .pn input[type=text]{width:100%;box-sizing:border-box}#runsec .pn .bt{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}#runsec .stpx{color:#c8102e;font-weight:700}' +
      '#runsec .runmsg{margin:10px 0 0;font-size:13px;color:#5f6878;min-height:1.2em}#runsec .runmsg.err{color:#c8102e;font-weight:700}#runsec .runmsg.ok{color:#0a7a3d;font-weight:700}';
    document.head.appendChild(css);
    var sec = document.createElement('section');
    sec.id = 'runsec'; sec.hidden = true;
    sec.innerHTML = '<h2>走行の開始・終了を記録する<br><span style="font-size:14px;font-weight:700">（SBR・KPIルート・指定ルート）</span></h2><p class="runinfo" style="background:#fff6ea;border-radius:10px;padding:8px 12px"><b>記録の対象は、SBRルート・KPIルート・指定ルートを走行するときだけです。</b>それ以外のルートでは記録不要です。<br>KPIルートは、1周ごとに開始と終了を押してください（「○周目」と数えます。取得回数の入力は不要です）。<br>押し忘れ・押し間違いで時刻がずれたときは、記録の「時刻を訂正」で直せます。</p><p class="runinfo" id="runinfo"></p>' +
      '<div class="shrow"><button type="button" class="shb" data-sh="1直">1直<small>5:00〜15:00</small></button><button type="button" class="shb" data-sh="2直">2直<small>15:00〜25:00</small></button></div>' +
      '<div id="runbody"><div class="runf"><label>ルート<select id="runsel"></select></label><label>対象シナリオ<select id="runsc"></select></label></div>' +
      '<div class="runf" id="runoth" hidden><label>走行するルートID<input id="runoid" type="text" placeholder="例：TO_335" autocapitalize="characters" autocomplete="off"></label><label>対象シナリオ<input id="runosc" type="text" placeholder="例：SBR4-1／KPI_22／指定ルート" autocomplete="off"></label></div>' +
      '<div class="runsum" id="runsum"></div><div class="runcnt" id="runcnt"></div>' +
      '<div class="runbtns"><button type="button" class="go" id="runs">走行開始</button><button type="button" id="rune">走行終了</button></div>' +
      '<div class="runbtns" style="margin-top:8px"><button type="button" class="warn" id="runx">走行停止<small>途中で終了（最後まで走れないとき）</small></button></div>' +
      '<button type="button" class="fx2" id="runun" style="margin-top:10px">このルートを走行できない（走行不可を報告）</button>' +
      '<div class="pn" id="runpn" hidden><h3 id="runpnh"></h3><label>理由<select id="runpr"></select></label><label id="runplw">停止した場所（わかれば）<input type="text" id="runpl" placeholder="例：〇〇交差点付近" autocomplete="off"></label><label>詳しい内容（任意）<input type="text" id="runpt" placeholder="例：エラー表示が出て走行データが取れない" autocomplete="off"></label><div class="bt"><button type="button" class="ok2" id="runpok">報告する</button><button type="button" class="cx no" id="runpno">やめる</button></div></div>' +
      '<div class="pn" id="runcf" hidden><h3>走行を完走できましたか？</h3><div class="bt"><button type="button" class="ok2" id="runcfy">はい、完走した（終了する）</button><button type="button" class="fx2" id="runcfn">いいえ、途中で終わった</button><button type="button" class="cx no" id="runcfb">戻る（走行中のまま）</button></div></div>' +
            '<ul id="runlist"></ul><ul id="rununl"></ul></div><p class="runmsg" id="runmsg"></p>';
    anchor.parentNode.insertBefore(sec, anchor);

    var QK = 'woven_run_q', askId = null, editId = null, manual = null;
    function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
    function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function msg(t, c) { var m = Q('runmsg'); m.textContent = t || ''; m.className = 'runmsg' + (c ? ' ' + c : ''); }
    function hm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function uid() { return Date.now() + '-' + Math.floor(Math.random() * 1e6); }
    /* 1直：5:00〜15:00　2直：15:00〜25:00（翌1:00まで。0:00〜4:59 も2直） */
    function autoShift() { var h = new Date().getHours(); return (h >= 5 && h < 15) ? '1直' : '2直'; }
    function shift() { return manual || autoShift(); }

    function segsFor(sh) {
      var segs = (st.v && st.d && D[st.v] && D[st.v][st.d]) || [];
      return segs.filter(function (s) { var l = String(s.l || ''); return /1・2直/.test(l) || l.indexOf(sh) >= 0 || !/[12]直/.test(l); });
    }
    function scenariosOf(segs) {
      var out = [];
      segs.forEach(function (s) {
        var t = String(s.t || '');
        (t.match(/SBR\s?\d+-\d+/gi) || []).forEach(function (x) { x = x.replace(/\s/g, '').toUpperCase(); if (out.indexOf(x) < 0) out.push(x); });
        (t.match(/KPI[_\s-]?\d+/gi) || []).forEach(function (x) { x = 'KPI_' + x.replace(/\D/g, ''); if (out.indexOf(x) < 0) out.push(x); });
        if (/指定ルート|wu_request/.test(t) && out.indexOf('指定ルート') < 0) out.push('指定ルート');
      });
      return out;
    }
    function routesFor(sh) {
      /* 全号車ページは plan[号車][日付]、号車別ページは plan[日付] の形で入っている */
      var pl = RAW.plan || {}, day = (pl[st.v] || {})[st.d] || pl[st.d] || {}, r = [];
      ((day[sh === '1直' ? 'am' : 'pm'] || {}).ids || []).forEach(function (id) { if (r.indexOf(id) < 0) r.push(id); });
      /* 雨天ルートなど、案内文に書かれている他のルートも選べるようにする */
      segsFor(sh).forEach(function (sg) { (String(sg.t || '').replace(/【周回用ルート】[\s\S]*?(?:\n\n|$)/g, '').match(/\b(?:AI|TO|KA|OS|FU|SH|HO)_\d{3}\b/g) || []).forEach(function (id) { if (r.indexOf(id) < 0) r.push(id); }); });
      /* 往復で1周のルート（2つのルートを走って戻ったら1周）は、1つにまとめて数える */
      PAIRS.forEach(function (pr) {
        if (r.indexOf(pr[0]) >= 0 && r.indexOf(pr[1]) >= 0) {
          r = r.filter(function (x) { return x !== pr[0] && x !== pr[1]; });
          r.unshift(pr[0] + '+' + pr[1]);
        }
      });
      return r;
    }
    var PAIRS = [['KA_114', 'KA_113']];
    /* 12/12 追加：東京のTO_446・TO_448もKPIと同じ扱い（走行数＝周回数だけ把握。取得回数は入れない） */
    var COUNT_ONLY = /^TO_44[68]$/;
    var OTHER = '__other';
    function curR() { return Q('runsel').value === OTHER ? String(Q('runoid').value || '').replace(/\s/g, '').toUpperCase() : Q('runsel').value; }
    function curS() { return Q('runsc').value === OTHER ? String(Q('runosc').value || '').replace(/\s/g, '').toUpperCase() : Q('runsc').value; }
    function sbrOf(id) { var r = (RAW.routes || {})[id], v = r && String(r.sbr || '').trim(); return /^\d+-\d+$/.test(v || '') ? 'SBR' + v : ''; }
    /* 12/15 追加：ルートの「シナリオ」欄が KPI_29 のようなKPIルートなら、そのルートを選んだときにシナリオも自動でKPIにする（周回数で数える。大阪OS_186など） */
    function scOf(id) { var s = sbrOf(id); if (s) return s; var r = (RAW.routes || {})[id], m = r && String(r.sbr || '').match(/^KPI[_\s-]?(\d+)/i); return m ? 'KPI_' + m[1] : ''; }
    function skey() { return 'woven_run:' + st.v + '|' + st.d + '|' + shift() + '|' + curR(); }

    function flush() {
      var q = jget(QK, []);
      if (!q.length || typeof google === 'undefined' || !google.script) return;
      var p = q[0];
      google.script.run.withSuccessHandler(function () {
        var cur = jget(QK, []).filter(function (x) { return x.id !== p.id; });
        jset(QK, cur); if (cur.length) flush(); else msg('記録しました。', 'ok');
      }).withFailureHandler(function (e) {
        msg('記録は端末に保存しました。通信できたら自動で送信します。' + ((e && e.message) ? '（' + e.message + '）' : ''), 'err');
      }).recordRun(p);
    }
    function push(o) { var q = jget(QK, []); q.push(o); jset(QK, q); flush(); }
    function base(act, rid) {
      return { id: uid(), act: act, rid: rid, car: st.v, date: st.d, shift: shift(), route: curR(), scenario: curS(), time: hm(), now: new Date().toISOString() };
    }

    /* 12/11 追加：画面を開き直したとき、この端末に残っている走行中（なければ直近）の記録の「直・ルート・シナリオ」を選び直す
       （昼休憩のあとなどに開き直すと、直やルートが初期値に戻って記録が消えたように見えるのを防ぐ） */
    var restored = false, want = null;
    function restore() {
      try {
        var pre = 'woven_run:' + st.v + '|' + st.d + '|', best = null;
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i); if (!k || k.indexOf(pre) !== 0) continue;
          var runs = jget(k, []); if (!runs.length) continue;
          var last = runs[runs.length - 1], open = !last.e, t = parseInt(String(last.sid || '0'), 10) || 0, rest = k.slice(pre.length), j = rest.indexOf('|');
          var cand = { sh: rest.slice(0, j), r: rest.slice(j + 1), sc: last.sc || '', open: open, t: t };
          if (!best || (cand.open && !best.open) || (cand.open === best.open && cand.t > best.t)) best = cand;
        }
        return best;
      } catch (e) { return null; }
    }
    function draw() {
      if (!restored && st.v && st.d) { restored = true; want = restore(); if (want && !manual && want.sh && want.sh !== autoShift()) manual = want.sh; }
      var sh = shift(), segsAll = (st.v && st.d && D[st.v] && D[st.v][st.d]) || [];
      var any = scenariosOf(segsAll).length && (routesFor('1直').length || routesFor('2直').length);
      sec.hidden = !(st.v && st.d && any);
      if (sec.hidden) return;
      Array.prototype.forEach.call(sec.querySelectorAll('.shb'), function (b) { b.classList.toggle('on', b.getAttribute('data-sh') === sh); });
      var rs = routesFor(sh), sc = scenariosOf(segsFor(sh)), has = rs.length && sc.length;
      Q('runbody').hidden = !has;
      var hasPair = rs.some(function (x) { return x.indexOf('+') > 0; });
      Q('runinfo').innerHTML = st.v + '号車　' + sh + '（時刻で自動選択。違うときはボタンで切り替え）' + (has ? '' : '<br><b>この直には、SBR／KPI／指定ルートの展開がありません。</b>') +
        (hasPair ? '<br><b>KA_114（1回目走行）とKA_113（2回目走行）を走って戻ったら「1周」です。2ルートまとめて、開始・終了を1回ずつ押してください（2ルートで1周と数えます）。神奈川のKPIルートは5〜6周走行します。1周ごとに開始・終了を押してください。</b>' : '');
      if (!has) return;
      var oR = Q('runsel').value, oS = Q('runsc').value;
      if (want && want.sh === sh) { oR = want.r; oS = want.sc; }
      Q('runsel').innerHTML = rs.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '<option value="' + OTHER + '">別のルートを走行（雨天など・入力）</option>';
      if (want && want.sh === sh && oR && rs.indexOf(oR) < 0) { oR = OTHER; Q('runoid').value = want.r; }
      if (rs.indexOf(oR) >= 0 || oR === OTHER) Q('runsel').value = oR;
      var sc2 = sc.slice(), sb = scOf(Q('runsel').value); if (sb && sc2.indexOf(sb) < 0) sc2.push(sb);
      Q('runsc').innerHTML = sc2.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '<option value="' + OTHER + '">その他（入力）</option>';
      if (want && want.sh === sh && oS && sc2.indexOf(oS) < 0) { oS = OTHER; Q('runosc').value = want.sc; }
      if (sc2.indexOf(oS) >= 0 || oS === OTHER) Q('runsc').value = oS; else if (sb) Q('runsc').value = sb;
      if (want && want.sh === sh) want = null;
      Q('runoth').hidden = !(Q('runsel').value === OTHER || Q('runsc').value === OTHER);
      Q('runoid').parentNode.style.display = Q('runsel').value === OTHER ? '' : 'none';
      Q('runosc').parentNode.style.display = Q('runsc').value === OTHER ? '' : 'none';
      var runs = jget(skey(), []), n = runs.length, open = n && !runs[n - 1].e, tot = 0;
      runs.forEach(function (r) { tot += r.n || 0; });
      /* KPIルートは「何周したか」だけ（取得回数は入れない）。SBR・指定ルートは今まで通り */
      var kpi = /^KPI_/.test(curS()) || COUNT_ONLY.test(curR()), U = kpi ? '周' : '回';
      /* この直で記録できるルートすべての記録数を並べる（2つ以上のルートを走るとき、どこまで記録したか一目で分かるように） */
      Q('runsum').innerHTML = rs.length > 1 ? '<b>この直の記録</b>' + rs.map(function (x) {
        var c = jget('woven_run:' + st.v + '|' + st.d + '|' + sh + '|' + x, []).length, u = (COUNT_ONLY.test(x) || (x === curR() && /^KPI_/.test(curS()))) ? '周' : '回';
        return '<span' + (x === curR() ? ' class="on"' : '') + '>' + esc(x) + '：' + c + u + '</span>';
      }).join('') : '';
      Q('runcnt').innerHTML = kpi ? '<span>周回数：<b>' + n + '</b> 周</span>' : '<span>走行回数：<b>' + n + '</b> 回</span><span>取得回数（合計）：<b>' + tot + '</b> 回</span>';
      Q('runs').disabled = !!open; Q('rune').disabled = !open; Q('runx').disabled = !open;
      Q('runs').textContent = open ? n + U + '目 走行中' : (n ? (n + 1) + U + '目を開始' : '走行開始');
      Q('rune').textContent = open ? n + U + '目を終了' : '走行終了';
      Q('runsc').disabled = !!open; Q('runsel').disabled = !!open; Q('runoid').disabled = !!open; Q('runosc').disabled = !!open;
      Q('runlist').innerHTML = runs.map(function (r, i) {
        var ask = askId === r.sid;
        return '<li><div class="lirow"><span class="tx">' + (i + 1) + U + '目の走行　開始 <b>' + r.s + '</b>　終了 <b>' + (r.e || '—') + '</b>' + (r.x ? '　<span class="stpx">走行停止：' + esc(r.x) + '</span>' : '') + '</span>' +
          (ask || editId === r.sid ? '' : '<button type="button" class="fx2" data-f="' + esc(r.sid) + '">時刻を訂正</button>' + (r.x ? '<button type="button" class="fx2" data-u="' + esc(r.sid) + '">停止を取り消す</button>' : '') + '<button type="button" class="cx" data-c="' + esc(r.sid) + '">取り消し</button>') + '</div>' +
          (editId === r.sid ? '<div class="ed"><label>開始<input type="time" id="eds" value="' + esc(pad(r.s)) + '"></label>' + (r.e ? '<label>終了<input type="time" id="ede" value="' + esc(pad(r.e)) + '"></label>' : '<span style="color:#5f6878">（終了は、走行終了を押したあとに訂正できます）</span>') +
            '<div class="bt"><button type="button" class="ok2" data-sv="' + esc(r.sid) + '">訂正する</button><button type="button" class="cx no" data-en="1">やめる</button></div></div>' : '') +
          (kpi || /^KPI_/.test(r.sc || '') || COUNT_ONLY.test(curR()) ? '' : '<div class="gt"><span>この走行の取得回数</span><button type="button" data-m="' + esc(r.sid) + '" aria-label="減らす">−</button><input type="text" class="n" inputmode="numeric" pattern="[0-9]*" maxlength="2" data-i="' + esc(r.sid) + '" value="' + (r.n || 0) + '" aria-label="取得回数"><button type="button" data-p="' + esc(r.sid) + '" aria-label="増やす">＋</button></div>') +
          (ask ? '<div class="ask">本当に取り消しますか？（' + (i + 1) + U + '目の記録を削除します）<br><button type="button" class="cx yes" data-y="' + esc(r.sid) + '">取り消す</button><button type="button" class="cx no" data-n="1">やめる</button></div>' : '') + '</li>';
      }).join('');
      var ul = jget(ukey(), []);
      Q('rununl').innerHTML = ul.map(function (u) {
        var a = askId === 'u:' + u.id;
        return '<li><div class="lirow"><span class="tx"><span class="stpx">走行不可の報告　' + esc(u.t) + '　' + esc(u.r) + '</span></span>' + (a ? '' : '<button type="button" class="cx" data-uc="' + esc(u.id) + '">取り消し</button>') + '</div>' +
          (a ? '<div class="ask">この走行不可の報告を取り消しますか？<br><button type="button" class="cx yes" data-uy="' + esc(u.id) + '">取り消す</button><button type="button" class="cx no" data-n="1">やめる</button></div>' : '') + '</li>';
      }).join('');
      var U2 = Q('rununl');
      U2.querySelectorAll('[data-uc]').forEach(function (b) { b.onclick = function () { askId = 'u:' + b.getAttribute('data-uc'); editId = null; draw(); }; });
      U2.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { askId = null; draw(); }; });
      U2.querySelectorAll('[data-uy]').forEach(function (b) { b.onclick = function () { cancelUnable(b.getAttribute('data-uy')); }; });
      var L = Q('runlist');
      L.querySelectorAll('[data-u]').forEach(function (b) { b.onclick = function () { unstop(b.getAttribute('data-u')); }; });
      L.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { askId = b.getAttribute('data-c'); editId = null; draw(); }; });
      L.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { editId = b.getAttribute('data-f'); askId = null; draw(); }; });
      L.querySelectorAll('[data-en]').forEach(function (b) { b.onclick = function () { editId = null; draw(); }; });
      L.querySelectorAll('[data-sv]').forEach(function (b) { b.onclick = function () { saveEdit(b.getAttribute('data-sv')); }; });
      L.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { askId = null; draw(); }; });
      L.querySelectorAll('[data-y]').forEach(function (b) { b.onclick = function () { cancelRun(b.getAttribute('data-y')); }; });
      L.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { bump(b.getAttribute('data-m'), -1); }; });
      L.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { bump(b.getAttribute('data-p'), 1); }; });
      /* 取得回数は数字を直接入力できる（0〜99）。入力後に確定（欄を離れる／Enter） */
      L.querySelectorAll('[data-i]').forEach(function (inp) {
        inp.onfocus = function () { try { inp.select(); } catch (e) {} };
        inp.oninput = function () { var v = inp.value.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/\D/g, '').slice(0, 2); if (v !== inp.value) inp.value = v; };
        inp.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } };
        inp.onchange = function () { setCount(inp.getAttribute('data-i'), inp.value === '' ? null : parseInt(inp.value, 10)); };
      });
    }
    function pad(t) { var m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
    /* 12/10 追加：開始・終了時刻の訂正 */
    function saveEdit(sid) {
      var runs = jget(skey(), []), r = runs.filter(function (x) { return x.sid === sid; })[0];
      if (!r) { editId = null; draw(); return; }
      var s = pad(Q('eds') && Q('eds').value), e = r.e ? pad(Q('ede') && Q('ede').value) : '';
      if (!s || (r.e && !e)) { msg('時刻を入れてください（例：09:30）。', 'err'); return; }
      if (s === pad(r.s) && e === pad(r.e)) { editId = null; draw(); return; }
      r.s = s; if (r.e) r.e = e; jset(skey(), runs);
      var o = base('edit', sid); o.s = s; o.e = e; o.scenario = r.sc;
      var q = jget(QK, []).filter(function (x) { return !(x.act === 'edit' && x.rid === sid); }); /* 未送信の古い訂正は置き換える */
      q.push(o); jset(QK, q); editId = null; flush(); draw();
      msg('時刻を訂正しました。', 'ok');
    }
    function bump(sid, d) {
      var runs = jget(skey(), []), r = runs.filter(function (x) { return x.sid === sid; })[0];
      if (!r) return;
      setCount(sid, (r.n || 0) + d);
    }
    function setCount(sid, v) {
      var runs = jget(skey(), []), r = runs.filter(function (x) { return x.sid === sid; })[0];
      if (!r) return;
      if (v === null || isNaN(v)) { draw(); return; } /* 空欄は元の値に戻す */
      var n = Math.min(99, Math.max(0, v)); if (n === (r.n || 0)) { draw(); return; }
      r.n = n; jset(skey(), runs);
      var o = base('count', sid); o.n = n; o.scenario = r.sc;
      var q = jget(QK, []).filter(function (x) { return !(x.act === 'count' && x.rid === sid); }); /* 未送信の古い値は置き換える */
      q.push(o); jset(QK, q); flush(); draw();
    }
    function cancelRun(sid) {
      var runs = jget(skey(), []).filter(function (r) { return r.sid !== sid; });
      jset(skey(), runs); askId = null;
      var q = jget(QK, []), pending = q.some(function (x) { return x.act === 'start' && x.id === sid; });
      if (pending) { jset(QK, q.filter(function (x) { return !(x.id === sid || x.rid === sid); })); msg('取り消しました。', 'ok'); }
      else { jset(QK, q.filter(function (x) { return x.rid !== sid; })); push(base('cancel', sid)); }
      draw();
    }
    Array.prototype.forEach.call(sec.querySelectorAll('.shb'), function (b) { b.onclick = function () { manual = b.getAttribute('data-sh'); askId = null; editId = null; draw(); }; });
    /* ルートを切り替えたら、そのルートのSBR番号が分かる場合はシナリオも合わせる */
    Q('runsel').onchange = function () { askId = null; var sb = scOf(Q('runsel').value); Q('runsc').innerHTML = '<option>' + esc(sb || '') + '</option>'; if (sb) Q('runsc').value = sb; draw(); };
    Q('runsc').onchange = function () { askId = null; draw(); };
    Q('runoid').oninput = Q('runosc').oninput = function () { askId = null; draw(); };
    Q('runs').onclick = function () {
      if (!curR() || !curS()) { msg('ルートIDと対象シナリオを入れてから、走行開始を押してください。', 'err'); return; }
      var runs = jget(skey(), []); if (runs.length && !runs[runs.length - 1].e) return;
      var o = base('start'); o.rid = o.id;
      runs.push({ sid: o.id, s: o.time, e: '', sc: o.scenario, n: 0 }); jset(skey(), runs); push(o); draw();
    };
    /* 12/22 追加：「走行終了」を押したら、まず「完走できましたか？」と確認する */
    Q('rune').onclick = function () {
      var runs = jget(skey(), []); if (!runs.length || runs[runs.length - 1].e) return;
      closePn(); Q('runcf').hidden = false; msg('');
    };
    Q('runcfb').onclick = function () { Q('runcf').hidden = true; };
    Q('runcfn').onclick = function () { Q('runcf').hidden = true; Q('runx').onclick(); };
    Q('runcfy').onclick = function () { Q('runcf').hidden = true; doEnd(); };
    function doEnd() {
      var runs = jget(skey(), []); if (!runs.length || runs[runs.length - 1].e) return;
      var last = runs[runs.length - 1], o = base('end', last.sid); o.scenario = last.sc;
      last.e = o.time; jset(skey(), runs); push(o); draw();
    }
    /* 12/22 追加：走行停止（途中で終了）と走行不可の報告 */
    var STOP_R = ['エラー・不具合（システム）', '車両の不具合・故障', '体調不良', '天候・路面状況', '通行止め・交通状況', '時間切れ（直の終了）', 'その他'];
    var UNABLE_R = ['通行止め・道路規制', '工事', '天候（雪・雨など）', 'ルートの誤り・指示が不明', '車両・機材の都合', 'その他'];
    var pnKind = null;
    function ukey() { return skey().replace(/^woven_(run|test):/, 'woven_$1un:'); }
    /* 12/22 追加：誤って押した「走行停止」「走行不可」の取り消し */
    function unstop(sid) {
      var runs = jget(skey(), []), r = runs.filter(function (x) { return x.sid === sid; })[0];
      if (!r || !r.x) return;
      r.e = ''; delete r.x; jset(skey(), runs);
      var q = jget(QK, []), pending = q.some(function (x) { return x.act === 'stop' && x.rid === sid; });
      if (pending) jset(QK, q.filter(function (x) { return !(x.act === 'stop' && x.rid === sid); }));
      else { var o = base('unstop', sid); o.scenario = r.sc; push(o); }
      msg('走行停止を取り消しました。走行中に戻しました。', 'ok'); draw();
    }
    function cancelUnable(id) {
      jset(ukey(), jget(ukey(), []).filter(function (u) { return u.id !== id; })); askId = null;
      var q = jget(QK, []), pending = q.some(function (x) { return x.act === 'unable' && x.id === id; });
      if (pending) { jset(QK, q.filter(function (x) { return x.id !== id && x.rid !== id; })); msg('走行不可の報告を取り消しました。', 'ok'); }
      else push(base('cancel', id));
      draw();
    }
    function openPn(kind) {
      Q('runcf').hidden = true; pnKind = kind;
      var R = kind === 'stop' ? STOP_R : UNABLE_R;
      Q('runpnh').textContent = kind === 'stop' ? '走行停止の報告（途中で終了）' : '走行不可の報告（このルートを走行できない）';
      Q('runpr').innerHTML = '<option value="">選んでください</option>' + R.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
      Q('runplw').style.display = kind === 'stop' ? '' : 'none';
      Q('runpl').value = ''; Q('runpt').value = ''; Q('runpn').hidden = false; msg('');
    }
    function closePn() { pnKind = null; Q('runpn').hidden = true; }
    Q('runx').onclick = function () { var runs = jget(skey(), []); if (!runs.length || runs[runs.length - 1].e) return; openPn('stop'); };
    Q('runun').onclick = function () { openPn('unable'); };
    Q('runpno').onclick = closePn;
    Q('runpok').onclick = function () {
      var rs = Q('runpr').value;
      if (!rs) { msg('理由を選んでください。', 'err'); return; }
      var note = String(Q('runpt').value || '').trim(), place = String(Q('runpl').value || '').trim();
      if (rs.indexOf('その他') === 0 && !note) { msg('「その他」のときは、詳しい内容を入れてください。', 'err'); return; }
      if (pnKind === 'stop') {
        var runs = jget(skey(), []); if (!runs.length || runs[runs.length - 1].e) { closePn(); draw(); return; }
        var last = runs[runs.length - 1], o = base('stop', last.sid); o.scenario = last.sc; o.reason = rs; o.place = place; o.note = note;
        last.e = o.time; last.x = rs; jset(skey(), runs); closePn(); push(o); draw();
        msg('走行停止を報告しました（' + rs + '）。', 'ok');
      } else {
        var o2 = base('unable'); o2.rid = o2.id; o2.reason = rs; o2.note = note; o2.area = '';
        closePn(); push(o2); var ul2 = jget(ukey(), []); ul2.push({ id: o2.id, t: o2.time, r: rs }); jset(ukey(), ul2); draw(); msg('走行不可を報告しました（' + rs + '）。管理者に届きます。', 'ok');
      }
    };
    var prev = window.fxRefresh;
    window.fxRefresh = function () { if (prev) prev.apply(this, arguments); askId = null; editId = null; draw(); };
    draw(); flush();
  }

  function fix(html) {
    MAP.forEach(function (m) { html = html.split(m[0]).join(m[1]); });
    return html;
  }
  /* 12/11 追加：マニュアル・資料の検索（マニュアル一覧の上に検索欄を出す。データは画面に入っている RAW から読む） */
  function MANSEARCH() {
    var raw = null;
    try {
      var src = Array.prototype.map.call(document.scripts, function (x) { return x.textContent; }).join('\n');
      var m = src.match(/const RAW = (\{[\s\S]*?\});\s*\nconst normDate/);
      if (m) raw = JSON.parse(m[1]);
    } catch (e) { raw = null; }
    if (!raw || !raw.body) return;
    var norm = function (t) {
      t = String(t || '');
      try { t = t.normalize('NFKC'); } catch (e) {}
      return t.toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    };
    var clean = function (v) { return String(v == null ? '' : v).trim(); };
    var plain = function (t) { return String(t || '').replace(/\*\*/g, '').replace(/\s*\|\s*/g, '／'); };
    var manuals = (raw.manuals || []).map(function (r, i) { return { id: 'm' + i, title: clean(r[0]) }; }).filter(function (x) { return x.title; });
    var byName = {}; manuals.forEach(function (x) { byName[x.title] = x; });
    var secs = [], key = {};
    (raw.body || []).forEach(function (r) {
      var mm = byName[clean(r[0])], st = clean(r[1]);
      if (!mm || !st) return;
      var k = mm.id + '|' + st;
      if (!key[k]) { key[k] = { m: mm, title: st, text: '' }; secs.push(key[k]); }
      key[k].text += '\n' + plain(r[3]);
    });
    secs.forEach(function (x) { x.n = norm(x.m.title + ' ' + x.title + ' ' + x.text); x.nt = norm(x.title); });
    var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var q = '';
    var st = document.createElement('style');
    st.textContent = '#msq{background:var(--card,#fff);border:2px solid var(--line,#d9dfea);border-radius:18px;padding:14px clamp(14px,2.5vw,22px)}' +
      '#msq .in{display:flex;gap:8px;align-items:center}#msq input{flex:1;min-width:0;font:inherit;font-size:17px;padding:12px 14px;border:2px solid var(--line,#d9dfea);border-radius:12px;background:#fff;color:#333}' +
      '#msq input:focus{outline:none;border-color:var(--navy,#002c83)}#msq .clr{min-height:46px;padding:0 14px;border-radius:12px;border:2px solid var(--line,#d9dfea);background:#fff;color:var(--navy,#002c83);font:inherit;font-weight:700;cursor:pointer}' +
      '#msq .cnt{margin:10px 2px 4px;font-size:14px;color:#5f6878}#msq ul{list-style:none;margin:0;padding:0}' +
      '#msq li button{display:block;width:100%;text-align:left;border:0;border-top:1px solid var(--line,#d9dfea);background:none;padding:10px 4px;font:inherit;cursor:pointer;color:#333}' +
      '#msq .rm{font-size:12px;font-weight:700;color:var(--acc,#b48044)}#msq .rt{display:block;font-weight:900;color:var(--navy,#002c83);margin:2px 0}#msq .rs{display:block;font-size:14px;color:#5f6878;line-height:1.6}' +
      '#msq mark{background:#fff1b8;color:inherit;padding:0 1px;border-radius:3px}';
    document.head.appendChild(st);
    var hl = function (text, words) {
      var t = esc(text);
      words.forEach(function (w) {
        if (!w) return;
        var src = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        try { t = t.replace(new RegExp(src, 'gi'), function (x) { return '<mark>' + x + '</mark>'; }); } catch (e) {}
      });
      return t;
    };
    var snippet = function (x, words) {
      var lines = x.text.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l; });
      for (var i = 0; i < lines.length; i++) {
        var nl = norm(lines[i]);
        if (words.some(function (w) { return nl.indexOf(w) >= 0; })) {
          var l = lines[i], w0 = words.filter(function (w) { return nl.indexOf(w) >= 0; })[0], p = nl.indexOf(w0);
          var a = Math.max(0, p - 24), b = Math.min(l.length, p + w0.length + 40);
          return (a ? '…' : '') + l.slice(a, b) + (b < l.length ? '…' : '');
        }
      }
      return lines[0] ? lines[0].slice(0, 60) + (lines[0].length > 60 ? '…' : '') : '';
    };
    var run = function () {
      var box = document.getElementById('msqr'); if (!box) return;
      var words = norm(q).split(/[\s　]+/).filter(function (w) { return w; });
      if (!words.length) { box.innerHTML = ''; return; }
      var hits = secs.filter(function (x) { return words.every(function (w) { return x.n.indexOf(w) >= 0; }); });
      hits.sort(function (a, b) { var sa = words.some(function (w) { return a.nt.indexOf(w) >= 0; }) ? 0 : 1, sb = words.some(function (w) { return b.nt.indexOf(w) >= 0; }) ? 0 : 1; return sa - sb; });
      var rawWords = q.split(/[\s　]+/).filter(function (w) { return w; });
      box.innerHTML = '<p class="cnt">' + (hits.length ? hits.length + '件見つかりました' + (hits.length > 40 ? '（上から40件）' : '') : '見つかりませんでした。別の言葉で探してください。') + '</p><ul>' +
        hits.slice(0, 40).map(function (x) {
          return '<li><button type="button" data-qm="' + esc(x.m.id) + '" data-qs="' + esc(x.title) + '"><span class="rm">' + esc(x.m.title) + '</span>' +
            '<span class="rt">' + hl(x.title, rawWords) + '</span><span class="rs">' + hl(snippet(x, words), rawWords) + '</span></button></li>';
        }).join('') + '</ul>';
    };
    var openSec = function (mid, title) {
      var card = document.querySelector('.mcard[data-m="' + mid + '"]');
      if (!card) return;
      card.click();
      setTimeout(function () {
        var ds = document.querySelectorAll('details.sec');
        for (var i = 0; i < ds.length; i++) {
          var t = ds[i].querySelector('.st');
          var name = t ? t.childNodes[0] && t.childNodes[0].nodeValue || t.textContent : '';
          if (String(name).trim() === title) {
            ds[i].open = true; ds[i].classList.add('flash');
            document.documentElement.style.scrollPaddingTop = '90px';
            ds[i].scrollIntoView({ block: 'start' });
            (function (d) { setTimeout(function () { d.classList.remove('flash'); }, 2400); })(ds[i]);
            return;
          }
        }
      }, 30);
    };
    var mount = function () {
      var app = document.getElementById('app'); if (!app) return;
      var grid = app.querySelector('.mgrid');
      if (!grid || document.getElementById('msq')) return;
      var main = grid.closest('main') || grid.parentNode;
      var sec = document.createElement('section');
      sec.className = 'band'; sec.style.paddingBottom = '0';
      sec.innerHTML = '<div id="msq"><h2 style="margin:0 0 10px">マニュアルを検索</h2><div class="in"><input type="search" id="msqi" placeholder="キーワードを入力（例：SSD、PVT、事故、タイヤ）" enterkeyhint="search" autocomplete="off"><button type="button" class="clr" id="msqc">クリア</button></div><div id="msqr"></div></div>';
      main.parentNode.insertBefore(sec, main);
      var inp = document.getElementById('msqi'); inp.value = q;
      var tm = null;
      inp.addEventListener('input', function () { q = inp.value; clearTimeout(tm); tm = setTimeout(run, 150); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { inp.blur(); run(); } });
      document.getElementById('msqc').addEventListener('click', function () { q = ''; inp.value = ''; run(); inp.focus(); });
      document.getElementById('msqr').addEventListener('click', function (e) {
        var b = e.target.closest('[data-qm]'); if (!b) return;
        openSec(b.getAttribute('data-qm'), b.getAttribute('data-qs'));
      });
      if (q) run();
    };
    /* 12/11 追加：お知らせ・更新をすっきり表示（新しい3件だけ出し、残りは「ほか○件」で開く。説明文は1行に） */
    var NSHOW = 3, nOpen = false;
    st.textContent += '.notice .nm{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}' +
      '.notice .nrow{min-height:44px;padding:8px 2px}.notice .ngd{padding:8px 2px 0}' +
      '.ntog{display:block;width:100%;min-height:44px;border:0;border-top:1px dashed var(--line,#d9dfea);background:none;color:var(--navy,#002c83);font:inherit;font-weight:900;cursor:pointer}';
    var tidy = function () {
      var nl = document.querySelector('.notice .nlist');
      if (!nl || nl.getAttribute('data-tidy')) return;
      nl.setAttribute('data-tidy', '1');
      var rows = nl.querySelectorAll('.nsub > li');
      var more = document.querySelector('.notice #more');
      if (rows.length <= NSHOW) return;
      if (!nOpen) {
        for (var i = NSHOW; i < rows.length; i++) rows[i].style.display = 'none';
        Array.prototype.forEach.call(nl.querySelectorAll('.ngrp'), function (g) {
          var vis = Array.prototype.some.call(g.querySelectorAll('.nsub > li'), function (x) { return x.style.display !== 'none'; });
          if (!vis) g.style.display = 'none';
        });
        if (more) more.style.display = 'none';
      }
      var t = document.createElement('button');
      t.type = 'button'; t.className = 'ntog';
      t.textContent = nOpen ? '▲ 閉じる（新しい' + NSHOW + '件だけ表示）' : '▼ ほか' + (rows.length - NSHOW) + '件の更新を見る';
      t.addEventListener('click', function () {
        nOpen = !nOpen;
        nl.removeAttribute('data-tidy');
        var old = document.querySelector('.notice .ntog'); if (old) old.remove();
        Array.prototype.forEach.call(nl.querySelectorAll('.nsub > li, .ngrp'), function (x) { x.style.display = ''; });
        if (more) more.style.display = '';
        tidy();
        if (!nOpen) document.querySelector('.notice').scrollIntoView({ block: 'start' });
      });
      nl.parentNode.insertBefore(t, more || null);
    };
    var app = document.getElementById('app'); if (!app) return;
    new MutationObserver(function () { mount(); tidy(); }).observe(app, { childList: true });
    mount(); tidy();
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
    try {
      if (/\/Nissyo\/manual\/$/.test(location.pathname)) {
        var ms = document.createElement('script');
        ms.textContent = '(' + MANSEARCH.toString() + ')();';
        document.body.appendChild(ms);
      }
      if (/\/Nissyo\/route\/$/.test(location.pathname) && !/(^|&)page=admin/.test(location.search.slice(1))) {
        var sc = document.createElement('script');
        sc.textContent = '(' + RUNBOX.toString() + ')();';
        document.body.appendChild(sc);
      }
    } catch (e) { console.error(e); }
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
  /* 12/10 軽量化（cfg.swr のページだけ）：前回の画面をすぐ出し、裏で最新を取ってから差し替える。
     ただし、画面を触り始めていたら差し替えない（入力中の内容を消さないため） */
  var LKEY = 'shellc:' + location.pathname + '?' + q, cached = null, touched = false;
  function watch() {
    ['pointerdown', 'keydown', 'input', 'touchstart'].forEach(function (t) {
      document.addEventListener(t, function () { touched = true; }, { capture: true, passive: true });
    });
    var b = document.createElement('div');
    b.id = '__shellBusy';
    b.textContent = '最新の状態を確認中…';
    b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;background:rgba(0,44,131,.85);color:#fff;font:700 11px/1 system-ui,sans-serif;padding:6px 10px;border-radius:99px;pointer-events:none';
    document.body.appendChild(b);
  }
  if (cfg.swr) {
    try { cached = JSON.parse(localStorage.getItem(LKEY) || 'null'); } catch (e) { cached = null; }
    if (cached && cached.html && Date.now() - (cached.t || 0) < 7 * 86400000) {
      try { show(cached); watch(); } catch (e) { cached = null; }
    } else cached = null;
  }
  fetch(EXEC + '?' + (q ? q + '&' : '') + '__shell=1' + (cfg.extra ? '&' + cfg.extra : ''))
    .then(function (r) { return r.json(); })
    .then(function (res) {
      if (cfg.swr && res && typeof res.html === 'string') {
        try { localStorage.setItem(LKEY, JSON.stringify({ html: res.html, title: res.title, t: Date.now() })); } catch (e) {}
      }
      if (!cached) { show(res); return; }
      if (!touched && res && res.html !== cached.html) { show(res); return; }
      var b = document.getElementById('__shellBusy'); if (b) b.remove();
    }, function (e) {
      if (!cached) { fail(e && e.message); return; }
      var b = document.getElementById('__shellBusy'); if (b) b.textContent = '電波が弱いため、前回の内容を表示しています';
    });
})();

/* 12/21：スマホでホーム画面などから開き直したとき、前に開いた古い画面のままになるのを防ぐ。
   画面を離れて30分以上たってから戻ってきたら、自動で読み込み直す（入力の途中なら読み込み直さない） */
(function () {
  if (window.__autoFresh) return; window.__autoFresh = 1;
  var LIMIT = 30 * 60 * 1000, last = Date.now();
  function editing() {
    var els = document.querySelectorAll('input,textarea,select');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], t = (el.type || '').toLowerCase();
      if (t === 'file' && el.files && el.files.length) return true;
      if (t === 'hidden' || t === 'button' || t === 'submit' || t === 'search') continue;
      if ((t === 'checkbox' || t === 'radio') && el.checked !== el.defaultChecked) return true;
      if (el.tagName === 'SELECT') { for (var j = 0; j < el.options.length; j++) if (el.options[j].selected !== el.options[j].defaultSelected) return true; continue; }
      if (t !== 'checkbox' && t !== 'radio' && el.value !== el.defaultValue) return true;
    }
    return false;
  }
  var hiddenAt = 0;
  function check() {
    var now = Date.now(), gap = now - last; last = now;
    if (document.visibilityState === 'hidden') { if (!hiddenAt) hiddenAt = now; return; }
    var away = Math.max(gap, hiddenAt ? now - hiddenAt : 0); hiddenAt = 0;
    if (away > LIMIT && !editing()) location.reload();
  }
  /* スマホは裏に回ると時計が止まるので、止まっていた時間（＝離れていた時間）で判断する */
  setInterval(check, 15000);
  window.addEventListener('pageshow', function (e) { if (e.persisted) check(); });
  document.addEventListener('visibilitychange', check);
})();
