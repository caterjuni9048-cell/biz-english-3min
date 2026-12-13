// 가상폰: '앱 업데이트' 버튼 → 새 버전 받기 → 설치 허용 화면 → (허용 후 돌아오면) 설치 화면 이 뜨는지 확인
const { execSync } = require('child_process');
const sh = c => { try { return execSync(c).toString(); } catch (e) { return 'ERR ' + e.message; } };
const shot = n => sh('adb exec-out screencap -p > shots/' + n + '.png');
const wait = ms => new Promise(r => setTimeout(r, ms));
// 가상폰이 느려서 뜨는 '앱이 응답하지 않음' 창이 있으면 '기다리기'를 눌러 닫는다(시험 화면을 가리지 않게)
const dismissAnr = () => { for (let k = 0; k < 3; k++) { const f = sh('adb shell dumpsys window | grep -i mCurrentFocus'); if (!/Not Responding/i.test(f)) return; const x = sh('adb shell uiautomator dump /sdcard/u.xml >/dev/null && adb shell cat /sdcard/u.xml'); const m = /text="(Wait|기다리기)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(x); if (m) sh(`adb shell input tap ${(+m[2] + +m[4]) >> 1} ${(+m[3] + +m[5]) >> 1}`); else sh('adb shell input keyevent KEYCODE_ENTER'); execSync('sleep 2'); } };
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
  console.log('api', JSON.stringify(await ev(`fetch('https://api.github.com/repos/caterjuni9048-cell/biz-english-3min/releases/latest',{cache:'no-store'}).then(r=>({st:r.status,left:r.headers.get('x-ratelimit-remaining')})).catch(e=>'ERR '+e.message)`, true)));
  // 새 화면(엘리베이터): 8층 설정으로 이동한 뒤 맨 아래로
  console.log('floor', await ev(`(function(){var b=document.querySelector('[data-act="floor"][data-f="settings"]');if(b)b.click();return !!b})()`));
  await wait(1500);
  await ev(`window.scrollTo(0,document.body.scrollHeight)`); await wait(500);
  console.log('click', await ev(`(function(){var b=document.querySelector('[data-act="appupd"]');if(b)b.click();return !!b})()`));
  for (let i = 0; i < 40; i++) { await wait(3000); const m = await ev(`(document.getElementById('updmsg')||{}).textContent`); console.log('msg', i, m); if (m === 'timeout' || /허용|설치 화면|못했|최신/.test(m || '')) break; }
  await wait(3000); dismissAnr(); shot('u1_after_download');
  console.log('cache1', sh('adb shell run-as com.bizeng3min.app ls -l cache/'));
  console.log('focus1', sh('adb shell dumpsys window | grep -i mCurrentFocus'));
  sh('adb shell appops set com.bizeng3min.app REQUEST_INSTALL_PACKAGES allow');
  dismissAnr(); sh('adb shell input keyevent KEYCODE_BACK'); await wait(5000);
  dismissAnr(); shot('u2_after_allow');
  console.log('focus2', sh('adb shell dumpsys window | grep -i mCurrentFocus'));
  // 설치 화면을 닫고 앱으로 돌아와 한 번 더 누르면: 받아 둔 파일을 지문으로 확인하고 다시 받지 않아야 한다
  sh('adb shell input keyevent KEYCODE_BACK'); await wait(3000);
  sh('adb shell am start -n com.bizeng3min.app/.MainActivity'); await wait(3000);
  const t0 = Date.now();
  console.log('click2', await ev(`(function(){var b=document.querySelector('[data-act="appupd"]');if(b)b.click();return !!b})()`));
  for (let i = 0; i < 20; i++) { await wait(1000); const m = await ev(`(document.getElementById('updmsg')||{}).textContent`); console.log('msg2', i, m); if (m === 'timeout' || /허용|설치 화면|못했|최신|원본/.test(m || '')) break; }
  console.log('second press seconds', Math.round((Date.now() - t0) / 1000));
  await wait(3000); dismissAnr();
  console.log('focus3', sh('adb shell dumpsys window | grep -i mCurrentFocus'));
  shot('u3_second_press');
  // 정리 시험 ①: 아직 설치 안 된 새 버전 파일(update.apk)은 앱을 다시 켜도 남아 있어야 한다
  const A = 'com.bizeng3min.app', ls = () => sh(`adb shell run-as ${A} ls -l cache/`);
  sh(`adb shell am force-stop ${A}`); sh(`adb shell am start -n ${A}/.MainActivity`); await wait(10000);
  console.log('cleanup1 (new apk should stay)', ls());
  // 정리 시험 ②: 지금 앱과 같은(=이미 설치된) 버전 파일과 받다 만 파일(update.part)은 앱을 켜면 지워져야 한다
  sh(`adb shell am force-stop ${A}`);
  sh('adb push app/android/app/build/outputs/apk/debug/app-debug.apk /data/local/tmp/old.apk');
  sh(`adb shell "cat /data/local/tmp/old.apk | run-as ${A} sh -c 'cat > cache/update.apk'"`);
  sh(`adb shell "echo x | run-as ${A} sh -c 'cat > cache/update.part'"`);
  console.log('cleanup2 before', ls());
  sh(`adb shell am start -n ${A}/.MainActivity`); await wait(10000);
  console.log('cleanup2 after (both should be gone)', ls());
  ws.close();
})().catch(e => console.log('ERR', e.message)).finally(() => process.exit(0));
