/* 体温・PVT結果報告：12/16 追加分の変更（テスト画面で使い、確認後に本番の Driver.html へ同じ内容を反映する）
   [正規表現, 置き換え] の組。置き換えの $1 は見つかった部分そのもの */
window.PVT_PATCH_1216 = [
  // 上部の案内（12/23 0:00 以降は自動で消える）
  [/(<div id="msg"><\/div>)/,
   '$1\n  <div class="card" id="newInfo1216" style="border:2px solid #1f4e79;background:#eef4fb"><div class="step" style="color:#1f4e79">12/16から追加</div><div style="font-size:14px;line-height:1.7">・60分休憩後・10分休憩の備考に、チェックで入れられる項目を追加しました（エラー対応のため走行停止中 など）。60分休憩後で「車両故障のため、業務修了」にチェックすると、10分休憩も同じ内容で自動で報告されます。<br>・業務終了で、アルコール検査に加えて<b>SSD残量・未使用SSDの本数</b>を入力して送信します。未入力の欄があると注意が出ます。LINE用の業務修了報告にも自動で入ります。<br>・車両移動・同乗のときの報告のしかたを、「① 拠点・号車」「③ 名前」の下に追加しました。</div></div>'],
  // ① 号車の下：車両移動のとき
  [/(id="fixCar"[\s\S]*?<\/label><\/div>\s*<\/div>)/,
   '$1\n      <div class="ocr" style="color:#1f4e79;background:#eef4fb;border-radius:8px;padding:6px 10px;margin-top:8px"><b>【車両移動（号車の入れ替え）のとき】</b>号車を変更して、報告は続きから報告してください（業務開始からやり直す必要はありません）。</div>'],
  // ③ 名前の下：同乗のとき
  [/(id="fixName"[\s\S]*?<\/label><\/div>\s*<\/div>)/,
   '$1\n      <div class="ocr" style="color:#1f4e79;background:#eef4fb;border-radius:8px;padding:6px 10px;margin-top:8px"><b>【同乗のとき】</b>同乗者も必ず報告してください。報告は名前で登録されるため、端末を2つ使って、それぞれの名前で報告するほうがスムーズに行えます。</div>'],
  // 業務終了：題名とSSDの入力欄
  [/アルコール検査（業務終了時）/, '業務終了時の確認（アルコール・SSD）'],
  [/(<img id="endPrev" class="hidden"><\/div>\s*<\/div>)/,
   '$1\n      <label for="ssdRemain">使用中SSDの残量</label>\n      <div class="row" style="align-items:center;gap:6px"><span style="font-size:17px">約</span><input type="number" id="ssdRemain" min="0" step="any" inputmode="decimal" placeholder="例：500" style="flex:1"><span style="font-size:17px">Gb</span></div>\n      <label>未使用SSDの本数</label>\n      <div class="row" style="gap:10px"><div style="flex:1"><label for="ssd60" style="margin-top:0">60T（本）</label><input type="number" id="ssd60" min="0" step="1" inputmode="numeric" placeholder="例：2"></div><div style="flex:1"><label for="ssd15" style="margin-top:0">15T（本）</label><input type="number" id="ssd15" min="0" step="1" inputmode="numeric" placeholder="例：1"></div></div>\n      <div class="ocr">0本のときは「0」と入れてください。入力した内容は、送信後のLINE用「業務修了報告」にも自動で入ります。</div>'],
  // 備考のチェック欄
  [/(<div class="card hidden" id="noteCard">)/, '$1\n    <div id="noteChecks"></div>'],
  // ---- ここから画面の動き ----
  [/(function selectType\(t\)\{)/,
   "/* 12/16 追加：備考のチェック項目（チェックすると備考に入る） */\nconst NOTE_CHECKS = { '60分休憩後': ['エラー対応のため、走行停止中。', '車両故障のため、業務修了'], '10分休憩': ['エラー対応のため、走行停止中', '60分休憩後、10分休憩未取得'] };\nfunction renderNoteChecks(t){\n  const a = NOTE_CHECKS[t] || [];\n  $('noteChecks').innerHTML = a.length ? '<div style=\"font-weight:bold;font-size:14px;margin-bottom:6px\">当てはまるものにチェック（備考に入ります）</div>' + a.map((s,i)=>'<label class=\"drw\" style=\"display:flex;gap:8px;align-items:center;margin-bottom:6px;text-align:left\"><input type=\"checkbox\" data-nc=\"'+i+'\" style=\"width:20px;height:20px\"> '+esc(s)+'</label>').join('') + '<div class=\"ocr\" style=\"margin:0 0 8px\">PVTを実施できなかったときは、チェックを入れればPVTの画像なしで送信できます（「理由あり」として記録されます）。</div>' : '';\n  [...$('noteChecks').querySelectorAll('input')].forEach(cb=>cb.onchange=()=>{\n    const s = a[Number(cb.dataset.nc)];\n    const lines = $('note').value.split('\\n').filter(x=>x.trim()!=='' && x.trim()!==s);\n    if (cb.checked) lines.push(s);\n    $('note').value = lines.join('\\n');\n  });\n}\nconst BREAKDOWN = '車両故障のため、業務修了';\nlet autoTen = null;\nfunction breakdownChecked(){ return selType === '60分休憩後' && $('note').value.split('\\n').some(x=>x.trim() === BREAKDOWN); }\n// 60分休憩後で「車両故障のため、業務修了」を送ったら、10分休憩も同じ内容（理由あり）で送る\nfunction sendAutoTen(note){\n  const other = (INIT.skipReasons || []).find(r=>r.indexOf('その他')===0) || 'その他（下に記入）';\n  google.script.run.withSuccessHandler(()=>{\n    $('msg').insertAdjacentHTML('beforeend', '<div class=\"msg ok\">10分休憩も同じ内容（理由あり：'+esc(note)+'）で自動で送信しました。</div>');\n    refreshStatus();\n  }).withFailureHandler(e=>{ $('msg').insertAdjacentHTML('beforeend', '<div class=\"msg ng\">10分休憩の自動送信ができませんでした：'+esc(e.message)+'。「10分休憩」の「できなかった理由を入れる」から送ってください。</div>'); })\n    .submitReason({ shift: selShift, name: currentName(), type: '10分休憩', date: selDate, reason: other, note: note, base: $('base').value, car: currentCar() });\n}\nfunction noteChecked(){ return !!$('noteChecks').querySelector('input:checked'); }\n// 備考のチェックだけで送る（PVTの画像なし）→「理由あり」として記録\nfunction sendNoteReason(){\n  busy = true; $('submit').disabled = true; $('submit').textContent = '送信中…';\n  const type = selType, other = (INIT.skipReasons || []).find(r=>r.indexOf('その他')===0) || 'その他（下に記入）', ten = breakdownChecked() ? $('note').value.trim().replace(/\\n/g,'／') : null;\n  google.script.run.withSuccessHandler(r=>{\n    busy = false; $('submit').disabled = false; $('submit').textContent = '送信する';\n    applyName(r.name); lockFor = '';\n    showMsg('送信しました（'+r.workDate+' '+r.shift+'勤務・'+type+'・理由あり：'+esc($('note').value.trim().replace(/\\n/g,'／'))+'）。','ok');\n    if (ten) sendAutoTen(ten);\n    $('note').value = ''; selType = null; $('noteCard').classList.add('hidden'); $('pvtCard').classList.add('hidden'); $('breakCard').classList.add('hidden'); $('submit').classList.add('hidden');\n    refreshStatus();\n  }).withFailureHandler(e=>{ busy = false; $('submit').disabled = false; $('submit').textContent = '送信する'; failSub('送信できませんでした：'+e.message); })\n    .submitReason({ shift: selShift, name: currentName(), type: type, date: selDate, reason: other, note: $('note').value.trim().replace(/\\n/g,'／'), base: $('base').value, car: currentCar() });\n}\nfunction ssdNote(){ if (selType !== '業務終了') return $('note').value; const s = 'SSD残量：約' + $('ssdRemain').value.trim() + 'Gb／未使用SSD 60T：' + $('ssd60').value + '本・15T：' + $('ssd15').value + '本'; return $('note').value.trim() ? $('note').value.trim() + '\\n' + s : s; }\nfunction ssdv(k){ const s = lastSub && lastSub.ssd; return s && s[k] !== '' && s[k] != null ? s[k] : ''; }\ntry { if (Date.now() >= Date.parse('2026-12-23T00:00:00+09:00')) { const n = $('newInfo1216'); if (n) n.remove(); } } catch(e){}\n$1"],
  [/(\['noteCard','submit'\]\.forEach\(id=>\$\(id\)\.classList\.remove\('hidden'\)\);)/, '$1\n  renderNoteChecks(t);'],
  // 送信：備考チェックだけ（PVTなし）なら理由として送る
  [/(if \(selType==='業務開始' && !selDate && shiftOdd\(selShift\)[^\n]*\n)/,
   "$1  if ((selType==='60分休憩後' || selType==='10分休憩') && !pvtData && noteChecked()) { if (!currentCar()) return failSub('号車を選んでください'); sendNoteReason(); return; }\n"],
  // 業務終了：未入力の欄をまとめて案内
  [/if \(\$\('alc2'\)\.value===''\) return failSub\('アルコール検査の数値を入力してください','ng'\);\s*if \(!endData\) return failSub\('アルコール検知器の写真を添付してください','ng'\);/,
   "const miss = [];\n    if ($('alc2').value==='') miss.push('アルコール検査の数値');\n    if (!endData) miss.push('アルコール検知器の写真');\n    if ($('ssdRemain').value.trim()==='') miss.push('使用中SSDの残量');\n    if ($('ssd60').value==='') miss.push('未使用SSD 60Tの本数');\n    if ($('ssd15').value==='') miss.push('未使用SSD 15Tの本数');\n    if (miss.length) { $('endCard').scrollIntoView({behavior:'smooth', block:'start'}); return failSub('⚠ 未入力の欄があります：' + miss.join('・') + '（0本のときは「0」と入れてください）'); }"],
  [/if \(!pvtData\) return failSub\('PVT結果の画像を添付してください','ng'\);/,
   "if (!pvtData) return failSub('PVT結果の画像を添付してください' + ((selType==='60分休憩後' || selType==='10分休憩') ? '（PVTを実施できなかったときは、備考のチェックを入れるか「できなかった理由を入れる」から送ってください）' : ''),'ng');"],
  // 送る内容：業務終了はSSDを備考に入れる・LINE文にも入れる
  [/note: \$\('note'\)\.value, base:/, 'note: ssdNote(), base:'],
  [/(lastSub = \{ type: selType,[^\n]*?\};)/, "$1 autoTen = breakdownChecked() ? $('note').value.trim().replace(/\\n/g,'／') : null; lastSub.ssd = { r: $('ssdRemain').value.trim(), a: $('ssd60').value, b: $('ssd15').value };"],
  [/＜使用中＞\\nSSD残量：約\\n\\n＜未使用SSD＞\\n60T：\\n15T：'/,
   "＜使用中＞\\nSSD残量：約' + (ssdv('r') !== '' ? ssdv('r') + 'Gb' : '') + '\\n\\n＜未使用SSD＞\\n60T：' + (ssdv('a') !== '' ? ssdv('a') + '本' : '') + '\\n15T：' + (ssdv('b') !== '' ? ssdv('b') + '本' : '')"],
  [/SSD残量・未使用SSDの本数を枠の中で書き足してから「コピーする」を押してください。/, '内容を確認して「コピーする」を押し、号車のLINEグループに送ってください。'],
  // 送信後：60分休憩後で車両故障なら10分休憩も送る
  [/(function done\(r\)\{\n\s*clearTimeout\(sendTimer\);)/, "$1\n  if (autoTen && !r.retry) sendAutoTen(autoTen);\n  autoTen = null;"],
  // 送信後のクリア
  [/\$\('alc2'\)\.value='';/, "$('alc2').value=''; $('ssdRemain').value=''; $('ssd60').value=''; $('ssd15').value='';"],
  [/\$\('note'\)\.value='';\n/, "$('note').value=''; $('noteChecks').querySelectorAll('input').forEach(x=>x.checked=false);\n"]
];
