// 가상폰 안의 앱 화면(WebView)을 원격 조종(CDP): 스크롤·화면 이동 후 adb 로 실제 화면 캡처
const { execSync } = require('child_process');
const shot = n => execSync('adb exec-out screencap -p > shots/' + n + '.png');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const list = await (await fetch('http://localhost:9222/json')).json();
  const pg = list.find(x => x.type === 'page') || list[0];
  console.log('page', pg && pg.url);
  const ws = new WebSocket(pg.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const pend = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  const ev = expr => new Promise(r => { const i = ++id; pend[i] = d => r(d.result && d.result.result && d.result.result.value); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } })); setTimeout(() => r('timeout'), 8000); });
  console.log('info', JSON.stringify(await ev(`({ver:(document.querySelector('.ver')||{}).textContent,vp:(document.querySelector('meta[name=viewport]')||{}).content,iw:innerWidth,ih:innerHeight,pt:getComputedStyle(document.documentElement).paddingTop,pb:getComputedStyle(document.documentElement).paddingBottom,ua:navigator.userAgent})`)));
  await ev('window.scrollTo(0,400)'); await wait(800); shot('2_home_scrolled');
  await ev('window.scrollTo(0,document.body.scrollHeight)'); await wait(800); shot('3_home_bottom');
  await ev(`(function(){var x=document.querySelector('[data-act="start"]');x&&x.click();window.scrollTo(0,0);return !!x})()`); await wait(2000); shot('4_card_top');
  await ev('window.scrollTo(0,300)'); await wait(800); shot('5_card_mid');
  await ev('window.scrollTo(0,document.body.scrollHeight)'); await wait(800); shot('6_card_bottom');
  ws.close();
})().catch(e => console.log('ERR', e.message)).finally(() => process.exit(0));
