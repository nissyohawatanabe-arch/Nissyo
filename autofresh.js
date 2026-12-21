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
