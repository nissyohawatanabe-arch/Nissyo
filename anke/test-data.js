/* アンケート・申込 テスト用の共通データ（この端末のブラウザの中だけに保存。どこにも送られません） */
(function () {
  var KEY = 'anke_test_v4';
  var NAMES = ['日商 太郎', '日商 花子', '岩倉 一郎', '北島 次郎', '東京 三郎', '神奈川 四郎', '静岡 五郎', '愛知 六子', '大阪 七海', '福岡 八雲', '北海 九郎', '名古屋 十子'];
  function pad(n) { return ('0' + n).slice(-2); }
  function seed() {
    var items = [], W = '日月火水木金土';
    for (var i = 0; i < 6; i++) {
      var d = new Date(2026, 11, 15 + i);
      items.push({ id: 'i' + i + '0', label: (d.getMonth() + 1) + '/' + d.getDate() + '（' + W.charAt(d.getDay()) + '）15:00〜16:00',
        at: '2026-12-' + pad(15 + i) + 'T15:00', cap: '' });
    }
    return {
      surveys: [
        { id: 's1', title: 'ポータル説明会 参加申込', desc: 'ポータルの使い方の説明会です（毎日 15:00〜16:00）。参加したい日を選んでください（複数可）。',
          start: '2026-12-14T00:00', end: '2026-12-20T15:00', mode: 'multi', cut: 30, cancel: true, status: '公開', items: items,
          url: 'https://teams.microsoft.com/l/meetup-join/（テスト用のダミー）', urlNote: '開始10分前から入れます。マイクはミュートで参加してください。',
          answers: [{ name: '岩倉 一郎', items: ['i00'], t: '12/14 15:02' }, { name: '北島 次郎', items: ['i00', 'i20'], t: '12/14 15:10' }, { name: '大阪 七海', items: ['i10'], t: '12/14 16:40' }] },
        { id: 's2', title: '防寒着のサイズ確認', desc: '配布する防寒着のサイズを1つ選んでください。',
          start: '2026-12-14T00:00', end: '2026-12-21T23:59', mode: 'single', cut: 0, cancel: true, status: '公開',
          items: [{ id: 'a', label: 'S', at: '', cap: '' }, { id: 'b', label: 'M', at: '', cap: '' }, { id: 'c', label: 'L', at: '', cap: '' }, { id: 'd', label: 'XL', at: '', cap: '' }],
          cm: '任意', cmLabel: 'ひとこと（任意）', answers: [{ name: '東京 三郎', items: ['c'], t: '12/14 14:20', note: '厚着するので大きめ希望' }] },
        { id: 's3', title: 'ポータルの使いやすさ（匿名）', desc: 'ポータルの使いやすさを教えてください。名前は記録されません。',
          start: '2026-12-14T00:00', end: '2026-12-21T23:59', mode: 'single', cut: 0, cancel: true, status: '公開', anon: true, cm: '必須', cmLabel: 'そう思う理由・ご意見',
          items: [{ id: 'v5', label: '5：とても使いやすい', at: '', cap: '' }, { id: 'v4', label: '4：使いやすい', at: '', cap: '' }, { id: 'v3', label: '3：ふつう', at: '', cap: '' }, { id: 'v2', label: '2：使いにくい', at: '', cap: '' }, { id: 'v1', label: '1：とても使いにくい', at: '', cap: '' }],
          answers: [{ name: 'dev:x1', anon: true, items: ['v4'], t: '12/14 14:30', note: 'LINEより報告が楽になった' }, { name: 'dev:x2', anon: true, items: ['v2'], t: '12/14 14:41', note: 'PVTの画像を付けるのが分かりにくい' }] }
      ]
    };
  }
  window.ANKE = {
    NAMES: NAMES,
    load: function () { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.surveys) return o; } catch (e) {} var s = seed(); this.save(s); return s; },
    save: function (o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} return this.load(); },
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); },
    dt: function (s) { if (!s) return null; var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null; },
    fmt: function (s) { var d = this.dt(s); if (!d) return ''; return (d.getMonth() + 1) + '/' + d.getDate() + '（' + '日月火水木金土'.charAt(d.getDay()) + '）' + d.getHours() + ':' + pad(d.getMinutes()); },
    /* 受付状態：before / open / after / stop */
    state: function (sv) {
      if (sv.status !== '公開') return 'stop';
      var n = Date.now(), a = this.dt(sv.start), b = this.dt(sv.end);
      if (a && n < a.getTime()) return 'before';
      if (b && n >= b.getTime()) return 'after';
      return 'open';
    },
    /* 項目ごとの締め切り（日時がある項目だけ。開始の cut 分前） */
    itemClose: function (sv, it) { var d = this.dt(it.at); return d && sv.cut ? new Date(d.getTime() - sv.cut * 60000) : (d || null); },
    itemClosed: function (sv, it) { var c = this.itemClose(sv, it); return !!c && Date.now() >= c.getTime(); },
    count: function (sv, id) { return sv.answers.filter(function (a) { return a.items.indexOf(id) >= 0; }).length; },
    now: function () { var d = new Date(); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + pad(d.getMinutes()); }
  };
})();
