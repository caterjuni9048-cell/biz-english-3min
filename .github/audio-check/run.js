const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage();
p.on('console',m=>console.log('CONSOLE',m.text().slice(0,200)));
await p.goto('http://localhost:8000/page.html');
await p.waitForFunction(()=>window.RESULT,null,{timeout:90000});
const r=await p.evaluate(()=>window.RESULT);console.log(JSON.stringify(r));require('fs').writeFileSync('result.json',JSON.stringify(r,null,1));await b.close();})();
