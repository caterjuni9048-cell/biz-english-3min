// 가상폰 안의 앱 화면(WebView)을 원격 조종: 스크롤·화면 이동 후 adb 로 실제 화면 캡처
const { chromium } = require('playwright-core');
const { execSync } = require('child_process');
const shot = n => execSync('adb exec-out screencap -p > shots/' + n + '.png');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9222');
  const ctx = b.contexts()[0]; const p = ctx.pages()[0];
  console.log('url', p.url());
  console.log('info', JSON.stringify(await p.evaluate(() => ({
    ver: (document.querySelector('.ver') || {}).textContent,
    vp: (document.querySelector('meta[name=viewport]') || {}).content,
    iw: innerWidth, ih: innerHeight, sat: getComputedStyle(document.documentElement).paddingTop,
    ua: navigator.userAgent
  }))));
  await p.evaluate(() => window.scrollTo(0, 400)); await wait(800); shot('2_home_scrolled');
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await wait(800); shot('3_home_bottom');
  // 오늘 3판 시작
  await p.evaluate(() => { const x = document.querySelector('[data-act="start"],[data-act="go"],.cta'); x && x.click(); window.scrollTo(0, 0); }); await wait(1500); shot('4_card_top');
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await wait(800); shot('5_card_bottom');
  await p.evaluate(() => window.scrollTo(0, 300)); await wait(800); shot('6_card_mid');
  await b.close();
})().catch(e => console.log('ERR', e.message));
