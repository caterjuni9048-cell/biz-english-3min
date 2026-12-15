// 가상폰: 마이크(말하기 녹음)를 쓴 뒤 소리 모드가 '통화'에서 '일반'으로 돌아오는지, 폰 읽어 주기(Speak)가 도는지 확인
// 통화 모드로 남아 있으면 차량 블루투스·안드로이드 오토에서 앱 소리가 안 나온다
const { execSync } = require('child_process');
const sh = c => { try { return execSync(c).toString(); } catch (e) { return 'ERR ' + e.message; } };
const shot = n => sh('adb exec-out screencap -p > shots/' + n + '.png');
const wait = ms => new Promise(r => setTimeout(r, ms));
const dmode = () => sh('adb shell dumpsys audio | grep -iE "mode" | grep -iE "MODE_|IN_COMM|NORMAL" | head -2').replace(/\s+/g, ' ').slice(0, 160);
(async () => {
  const list = await (await fetch('http://localhost:9222/json')).json();
  const pg = list.find(x => x.type === 'page') || list[0];
  const ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const pend = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  const ev = (expr, aw) => new Promise(r => { const i = ++id; pend[i] = d => r(d.result && d.result.result && d.result.result.value); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: !!aw, userGesture: true } })); setTimeout(() => r('timeout'), 15000); });
  const mode = async () => JSON.stringify(await ev(`window.Capacitor.Plugins.AudioRoute.mode()`, true));
  console.log('A plugins', await ev(`JSON.stringify(Object.keys(window.Capacitor.Plugins).filter(k=>/Audio|Speak|Updater/.test(k)))`));
  console.log('A mode start', await mode(), '|', dmode());
  console.log('A speak1', JSON.stringify(await ev(`window.Capacitor.Plugins.Speak.speak({text:'hello'})`, true)));
  await wait(3000);
  console.log('A speak2', JSON.stringify(await ev(`window.Capacitor.Plugins.Speak.speak({text:'predecessor'})`, true)));
  // 1판 첫 문장에서 '따라 말하기(녹음)' → 마이크 켜짐
  sh('adb shell pm grant com.bizeng3min.app android.permission.RECORD_AUDIO');
  console.log('A start', await ev(`(function(){var b=document.querySelector('[data-act="start"][data-n="0"]');if(b)b.click();return !!b})()`));
  await wait(2000);
  console.log('A rec', await ev(`(function(){var b=document.querySelector('[data-act="lvrec"]');if(b)b.click();return !!b})()`));
  for (let i = 0; i < 3; i++) { await wait(1500); console.log('A during rec', i, await mode(), '|', dmode()); }
  shot('a1_recording');
  // 녹음이 끝나고(최대 약 10초) 4초 쉬면 마이크를 끄고 일반 모드로
  for (let i = 0; i < 12; i++) { await wait(2000); console.log('A after', (i + 1) * 2, 's', await mode(), '|', dmode()); }
  // 직접 시험: 반향 제거를 켠 마이크 / 끈 마이크를 열었을 때 소리 모드와 실제 녹음 여부
  const recs = () => sh('adb shell dumpsys audio | grep -A6 -i "RecordActivityMonitor" | grep -iE "session|source|silenced|rec" | head -4').replace(/\s+/g, ' ').slice(0, 220);
  for (const ec of [true, false]) {
    console.log('A gum ec=' + ec, await ev(`navigator.mediaDevices.getUserMedia({audio:{echoCancellation:${ec},noiseSuppression:true,autoGainControl:true}}).then(s=>{window.__s=s;return 'open '+s.getAudioTracks()[0].readyState}).catch(e=>'ERR '+e.name)`, true));
    await wait(1500); console.log('A   open mode', await mode(), '|', dmode(), '| rec:', recs());
    await ev(`window.__s&&window.__s.getTracks().forEach(t=>t.stop())`); await wait(1500);
    console.log('A   closed mode', await mode(), '|', dmode(), '| rec:', recs());
  }
  await ev(`location.reload()`); await wait(6000);
  ws.close();
})().catch(e => console.log('A ERR', e.message)).finally(() => process.exit(0));
