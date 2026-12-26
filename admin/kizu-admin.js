/* 管理者サイト「車両傷情報」タブ：未確認の傷報告をこの画面で見て、そのまま判定できるようにする（12/26） */
(function () {
  var EXEC = 'https://script.google.com/macros/s/AKfycbzKlSaCzBkrcNqHnR5Dpp7owit7uCZXqA8_ZSMj9v1eaH3OXO0zdDRHotsMyiRD3GJaHw/exec';
  var KIZU = 'https://nissyohawatanabe-arch.github.io/Nissyo/kizu/';
  var CHOICES = ['問題なし', 'FDR報告が必要', '傷補修依頼', '重複のため削除'];
  function api(fn, args) {
    return fetch(EXEC, { method: 'POST', body: JSON.stringify({ __shell: 'api', fn: fn, args: args || [] }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || '読み込めませんでした'); return r.result; });
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  var CSS = '.kz-list{display:grid;gap:10px;margin-top:12px}' +
    '.kz-item{border:1px solid var(--line,#d9dde3);border-left:6px solid #2e7d32;border-radius:12px;background:#fff;overflow:hidden}' +
    '.kz-item.sev-mid{border-left-color:#c77700}.kz-item.sev-hi{border-left-color:#c62828}.kz-item.rep{border-left-color:#1565c0}' +
    '.kz-head{display:block;width:100%;text-align:left;background:none;border:0;padding:12px 16px;font:inherit;cursor:pointer;color:inherit}' +
    '.kz-head .t{font-weight:900;font-size:17px}.kz-head .sev{font-size:13px;font-weight:900;margin-left:8px}' +
    '.kz-head .at{float:right;font-size:13px;color:#5f6670}.kz-head .p{margin-top:4px}.kz-head .m{font-size:13px;color:#5f6670;margin-top:2px}' +
    '.kz-head .arw{float:right;margin-left:10px;color:#5f6670}' +
    '.kz-body{padding:0 16px 16px;border-top:1px dashed #d7dbe0}' +
    '.kz-tb{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}.kz-tb th{text-align:left;white-space:nowrap;color:#5f6670;padding:4px 10px 4px 0;vertical-align:top;font-weight:700}.kz-tb td{padding:4px 0;white-space:pre-wrap;word-break:break-word}' +
    '.kz-ph{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:8px 0}' +
    '.kz-ph figure{margin:0}.kz-ph img{width:100%;height:auto;min-height:140px;background:#e9ecef;border-radius:8px;display:block;cursor:zoom-in}.kz-ph figcaption{font-size:12px;color:#5f6670;margin-top:2px}' +
    '.kz-btns{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}.kz-btns button{min-height:42px;padding:0 14px;border-radius:10px;border:2px solid #c9d2e3;background:#fff;font:inherit;font-weight:700;cursor:pointer}' +
    '.kz-btns button.on{background:#002c83;color:#fff;border-color:#002c83}' +
    '.kz-lab{display:block;font-weight:900;margin-top:12px}.kz-hint{font-size:13px;color:#5f6670;margin:4px 0}.kz-err{color:#c62828;font-size:14px;margin:6px 0}' +
    '.kz-name{width:100%;max-width:260px;min-height:40px;padding:0 10px;border:1px solid #c9d2e3;border-radius:8px;font:inherit;margin-top:6px}' +
    '.kz-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.kz-chips button{border:1px solid #c9d2e3;background:#f4f6fa;border-radius:99px;padding:4px 12px;font:inherit;font-size:13px;cursor:pointer}' +
    '.kz-save{margin-top:12px;min-height:46px;padding:0 22px;border:0;border-radius:12px;background:#c8102e;color:#fff;font:inherit;font-weight:900;cursor:pointer}' +
    '.kz-save[disabled]{opacity:.6}.kz-done{padding:12px 16px;font-weight:700;color:#2e7d32}' +
    '.kz-sub{display:flex;flex-wrap:wrap;gap:12px;margin-top:10px;font-size:14px}.kz-sub a{color:#002c83;font-weight:700}' +
    '.kz-zoom{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;align-items:center;justify-content:center;cursor:zoom-out}.kz-zoom img{max-width:96%;max-height:96%}';

  function sevCls(s) { s = String(s || ''); return /重|要確認|迷/.test(s) ? (/重/.test(s) ? 'sev-hi' : 'sev-mid') : ''; }
  function sevTxt(s) { s = String(s || ''); var m = s.match(/^[^(（]+/); return m ? m[0] : s; }
  function sevColor(c) { return c === 'sev-hi' ? '#c62828' : c === 'sev-mid' ? '#c77700' : '#2e7d32'; }

  /* 写真は4枚ずつ並行して読む */
  var Q = [], busy = 0;
  function photo(id, cb) { Q.push([id, cb]); pump(); }
  function pump() {
    while (busy < 4 && Q.length) {
      busy++;
      (function (j) {
        api('getPhotos', [[j[0]]]).then(function (m) { j[1](m && m[j[0]]); }, function () { j[1](null); })
          .then(function () { busy--; pump(); });
      })(Q.shift());
    }
  }

  function openBody(it, box, onDone) {
    box.innerHTML = '<p class="kz-hint">読み込み中…</p>';
    api('getJudge', [it.id]).then(function (d) { drawBody(d, box, onDone); }, function (e) { box.innerHTML = '<p class="kz-err">' + esc(e.message) + '</p>'; });
  }

  function drawBody(d, box, onDone) {
    box.innerHTML = '';
    var tb = '<table class="kz-tb">' + (d.fields || []).map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>';
    box.appendChild(el('div', null, tb));
    var ph = el('div', 'kz-ph');
    (d.photos || []).forEach(function (p, i) {
      var f = el('figure'), im = document.createElement('img'); im.alt = p.t || ('写真' + (i + 1));
      f.appendChild(im); f.appendChild(el('figcaption', null, esc(p.t || ('写真' + (i + 1)))));
      ph.appendChild(f);
      if (p.id) photo(p.id, function (s) { if (s) { im.src = s; im.style.minHeight = ''; } });
      im.onclick = function () { if (!im.src) return; var z = el('div', 'kz-zoom'); var bi = document.createElement('img'); bi.src = im.src; z.appendChild(bi); z.onclick = function () { z.remove(); }; document.body.appendChild(z); };
    });
    box.appendChild(d.photos && d.photos.length ? ph : el('p', 'kz-hint', '写真はありません。'));

    var vno = ''; (d.fields || []).forEach(function (r) { if (r[0] === '号車') { var m = String(r[1]).match(/(\d{3})/); if (m) vno = m[1]; } });

    var pick = CHOICES.indexOf(d.fdr) >= 0 ? d.fdr : '';
    box.appendChild(el('span', 'kz-lab', '判定'));
    var bt = el('div', 'kz-btns');
    CHOICES.forEach(function (v) {
      var b = el('button', pick === v ? 'on' : '', esc(v)); b.type = 'button';
      b.onclick = function () { pick = v; bt.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); };
      bt.appendChild(b);
    });
    box.appendChild(bt);

    var treat = null;
    if (d.repair && d.repair.targets && d.repair.targets.length) {
      treat = {}; Object.keys(d.repair.treat || {}).forEach(function (k) { treat[k] = d.repair.treat[k]; });
      box.appendChild(el('span', 'kz-lab', 'レポートの扱い'));
      box.appendChild(el('p', 'kz-hint', '補修した傷ごとに選んでください。写真で傷が残っていれば「傷として残す」を選びます。'));
      d.repair.targets.forEach(function (t) {
        box.appendChild(el('div', null, esc(t.key + ' ' + t.label + (t.isNew ? '(見つけてその場で補修)' : ''))));
        var g = el('div', 'kz-btns');
        ['リペア済みに移す', '傷として残す'].forEach(function (v) {
          var b = el('button', treat[t.key] === v ? 'on' : '', v); b.type = 'button';
          b.onclick = function () { treat[t.key] = v; g.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); };
          g.appendChild(b);
        });
        box.appendChild(g);
      });
    }

    box.appendChild(el('span', 'kz-lab', '判定者'));
    var ch = el('div', 'kz-chips'), nm = document.createElement('input');
    nm.className = 'kz-name'; nm.placeholder = '名前';
    try { nm.value = d.judge || localStorage.getItem('dmg_judge') || ''; } catch (e) { nm.value = d.judge || ''; }
    (d.judges || []).forEach(function (n) { var b = el('button', null, esc(n)); b.type = 'button'; b.onclick = function () { nm.value = n; }; ch.appendChild(b); });
    box.appendChild(ch); box.appendChild(nm);
    var er = el('p', 'kz-err'); box.appendChild(er);
    var sv = el('button', 'kz-save', '判定を保存'); sv.type = 'button'; box.appendChild(sv);
    sv.onclick = function () {
      er.textContent = '';
      if (!pick) { er.textContent = '判定を選んでください'; return; }
      if (!nm.value.trim()) { er.textContent = '判定者を入力してください'; return; }
      if (pick === '重複のため削除' && !confirm('この報告を「重複のため削除」にします。レポートからも外れます。よろしいですか？')) return;
      try { localStorage.setItem('dmg_judge', nm.value.trim()); } catch (e) {}
      sv.disabled = true; sv.textContent = '保存中…';
      api('setJudge', [d.id, pick, nm.value.trim(), treat]).then(function () { onDone(pick, pick === 'FDR報告が必要' ? d.text : pick === '傷補修依頼' ? d.textRepair : ''); },
        function (e) { sv.disabled = false; sv.textContent = '判定を保存'; er.textContent = '保存できませんでした：' + e.message; });
    };

    var sub = el('div', 'kz-sub');
    sub.innerHTML = '<a href="' + KIZU + '?id=' + encodeURIComponent(d.id) + '" target="_blank" rel="noopener">確認ページで開く（FDR・補修依頼の共有文面）</a>' +
      (vno ? '<a href="' + KIZU + '?no=' + vno + '" target="_blank" rel="noopener">📄 ' + vno + '号車のレポートを見る</a>' : '');
    box.appendChild(sub);
  }

  function setBadge(n) {
    document.querySelectorAll('#tabs input[name=tab][value=kizu]').forEach(function (i) {
      if (!i.form || i.form.classList.contains('rlf')) return; var b = i.form.querySelector('button'); if (!b) return;
      b.innerHTML = '車両傷情報' + (n > 0 ? ' <span style="display:inline-block;background:#c8102e;color:#fff;border-radius:99px;padding:0 8px;font-size:12px;line-height:20px;margin-left:4px">未確認 ' + n + '</span>' : '');
    });
    try { var v = JSON.parse(sessionStorage.getItem('admBadge') || '{}'); v.kizu = n; sessionStorage.setItem('admBadge', JSON.stringify(v)); } catch (e) {}
  }

  window.kizuAdmin = function (root) {
    if (!root) return;
    if (!document.getElementById('kzCss')) { var st = document.createElement('style'); st.id = 'kzCss'; st.textContent = CSS; document.head.appendChild(st); }
    root.innerHTML = '<h2 style="margin-top:0">未確認の傷報告 <span id="kzN"></span></h2><p class="meta">押すと報告の内容と写真が開きます。ここで判定を保存できます。</p><div class="kz-list" id="kzList"><p class="kz-hint">読み込み中…</p></div>';
    var list = root.querySelector('#kzList'), nEl = root.querySelector('#kzN');
    api('getPending', []).then(function (r) {
      var items = (r && r.items) || [];
      var left = items.length;
      nEl.textContent = '（' + left + '件）'; setBadge(left);
      list.innerHTML = items.length ? '' : '<p class="kz-hint">未確認の報告はありません。</p>';
      items.forEach(function (it) {
        var rep = /補修|リペア/.test(it.type || ''), sc = rep ? 'rep' : sevCls(it.sev);
        var card = el('div', 'kz-item ' + sc);
        var hd = el('button', 'kz-head');
        hd.type = 'button';
        hd.innerHTML = '<span class="arw">▼</span><span class="at">受付 ' + esc(it.at) + '</span>' +
          '<span class="t">' + esc(it.no) + '</span><span class="sev" style="color:' + (rep ? '#1565c0' : sevColor(sc)) + '">' + esc(rep ? '補修・リペア' : sevTxt(it.sev)) + '</span>' +
          '<div class="p">' + esc([it.kind, it.place].filter(Boolean).join(' / ')) + '</div>' +
          '<div class="m">' + esc([it.timing, it.date ? '発覚 ' + it.date : '', it.reporter ? '報告者 ' + it.reporter : ''].filter(Boolean).join(' / ')) + '</div>';
        var body = el('div', 'kz-body'); body.hidden = true;
        hd.onclick = function () {
          body.hidden = !body.hidden; hd.querySelector('.arw').textContent = body.hidden ? '▼' : '▲';
          if (!body.hidden && !body._ok) { body._ok = 1; openBody(it, body, function (v, txt) {
            card.innerHTML = '<div class="kz-done">✓ ' + esc(it.no) + '：「' + esc(v) + '」で保存しました</div>';
            if (txt) {
              var w = el('div', 'kz-body'); w.style.borderTop = '0';
              w.appendChild(el('p', 'kz-hint', '共有用の文面（写真は確認ページの「写真と文面を共有」から送れます）'));
              var ta = document.createElement('textarea'); ta.value = txt; ta.readOnly = true; ta.style.cssText = 'width:100%;min-height:150px;font:inherit;font-size:14px;border:1px solid #c9d2e3;border-radius:8px;padding:8px;box-sizing:border-box';
              var cp = el('button', 'kz-save', '文面をコピー'); cp.type = 'button'; cp.style.background = '#002c83';
              cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { cp.textContent = 'コピーしました'; }, function () { ta.select(); document.execCommand('copy'); cp.textContent = 'コピーしました'; }); };
              var lk = el('div', 'kz-sub', '<a href="' + KIZU + '?id=' + encodeURIComponent(it.id) + '" target="_blank" rel="noopener">確認ページで開く（写真と文面を共有）</a>');
              w.appendChild(ta); w.appendChild(cp); w.appendChild(lk); card.appendChild(w);
            }
            left--; nEl.textContent = '（' + left + '件）'; setBadge(left);
          }); }
        };
        card.appendChild(hd); card.appendChild(body); list.appendChild(card);
      });
    }, function (e) { list.innerHTML = '<p class="kz-err">読み込めませんでした：' + esc(e.message) + '</p>'; });
  };
})();
