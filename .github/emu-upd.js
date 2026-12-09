// 가상폰: '앱 업데이트' 버튼 → 새 버전 받기 → 설치 허용 화면 → (허용 후 돌아오면) 설치 화면 이 뜨는지 확인
const { execSync } = require('child_process');
const sh = c => { try { return execSync(c).toString(); } catch (e) { return 'ERR ' + e.message; } };
const shot = n => sh('adb exec-out screencap -p > shots/' + n + '.png');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const list = await (await fetch('http://localhost:9222/json')).json();
  const pg = list.find(x => x.type === 'page') || list[0];
  const ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const pend = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  const ev = (expr, aw) => new Promise(r => { const i = ++id; pend[i] = d => r(d.result && d.result.result && d.result.result.value); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: !!aw } })); setTimeout(() => r('timeout'), 15000); });
  console.log('ver', await ev(`(document.querySelector('.ver')||{}).textContent`));
  console.log('info', JSON.stringify(await ev(`window.Capacitor.Plugins.AppUpdater.info()`, true)));
  await ev(`window.scrollTo(0,document.body.scrollHeight)`); await wait(500);
  console.log('click', await ev(`(function(){var b=document.querySelector('[data-act="appupd"]');if(b)b.click();return !!b})()`));
  for (let i = 0; i < 40; i++) { await wait(3000); const m = await ev(`(document.getElementById('updmsg')||{}).textContent`); console.log('msg', i, m); if (m === 'timeout' || /허용|설치 화면|못했|최신/.test(m || '')) break; }
  await wait(3000); shot('u1_after_download');
  console.log('focus1', sh('adb shell dumpsys window | grep -i mCurrentFocus'));
  sh('adb shell appops set com.bizeng3min.app REQUEST_INSTALL_PACKAGES allow');
  sh('adb shell input keyevent KEYCODE_BACK'); await wait(5000);
  shot('u2_after_allow');
  console.log('focus2', sh('adb shell dumpsys window | grep -i mCurrentFocus'));
  ws.close();
})().catch(e => console.log('ERR', e.message)).finally(() => process.exit(0));
