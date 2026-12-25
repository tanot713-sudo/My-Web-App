// usage: node cad-prof.js <port> <label>  : เวลาแต่ละขั้นของเทสต์กู้สองแบบ (แก้ต่อ)
const { chromium } = require('@playwright/test'); const fs=require('fs');
const src=fs.readFileSync(__dirname+'/../cad-pro.spec.js','utf8');
const sd=src.match(/(?:function sampleDxf|const sampleDxf)[\s\S]*?\n\}\)?;?\n/)[0]; const te=(src.match(/(?:const|function) thaiEsc[^\n]*\n/)||[''])[0];const sampleDxf=new Function('Buffer',te+sd+';return sampleDxf')(Buffer);
const L=process.argv[3]||''; const T0=Date.now(); const log=(...a)=>console.log(L,((Date.now()-T0)/1000).toFixed(1),...a);
const tm=async(n,f)=>{const t=Date.now();const r=await f();const d=Date.now()-t;if(d>300)log(n,d+'ms');return r};
(async()=>{const b=await chromium.launch({channel:'chromium',executablePath:process.env.CHROME||undefined});const c=await b.newContext({serviceWorkers:'block',locale:'en-US',viewport:{width:1280,height:800}});const p=await c.newPage();
await c.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='localhost'||/data:|blob:/.test(u.protocol)?r.continue():r.abort()});
p.on('dialog',d=>d.accept().catch(()=>{}));const base='http://localhost:'+process.argv[2];
const ready=async()=>{await p.goto(base+'/cad-pro.html');await p.waitForFunction(()=>window.__craftApp&&window.__craftApp.isReady(),null,{timeout:150000});log('ready');return p.frames().find(f=>/craft-frame\.html\?id=cadcraft/.test(f.url()))};
let app=await ready();const doc=()=>tm('docInspect',()=>app.evaluate(()=>window.cadcraft.docInspect().catch(()=>null)));
const rows=()=>tm('rows',()=>p.evaluate(()=>window.__craftApp.autosavedRows().then(l=>l.map(r=>r.name).sort())));
const until=async(n,f)=>{const t=Date.now();let k=0;for(;;){k++;if(await f())break;if(Date.now()-t>60000)throw Error(n);await p.waitForTimeout(100)}log(n,Date.now()-t+'ms','polls',k)};
const line=(x)=>tm('line',()=>app.evaluate(x=>window.cadcraft.execute('line',{points:[[0,0],[x,10]]}),x));
const save=async()=>{const dl=p.waitForEvent('download');await tm('click',()=>p.locator('#craFrame').click({position:{x:600,y:330}}));await p.keyboard.press('Control+s');await tm('download',()=>dl)};
for(const n of['a.dxf','b.dxf']){await p.locator('#craFile').setInputFiles({name:n,mimeType:'image/vnd.dxf',buffer:sampleDxf()});await until('open '+n,async()=>(await doc())?.title===n);await line(10);await until('autosave '+n,async()=>{await tm('autosaveNow',()=>p.evaluate(()=>window.__craftApp.autosaveNow()));return(await rows()).includes(n)})}
app=await ready();await p.locator('#craRestoreYes').click();await until('restore',async()=>{const d=await doc();return d&&d.title==='a.dxf'&&d.entityCount===6});
await line(20);await until('dirty',async()=>(await doc()).dirty);
await save();log('saved a');await until('LINE564',async()=>{const d=await doc(),r=await rows();return d.dirty===false&&r.join()==='b.dxf'});
await tm('next',()=>app.evaluate(()=>window.cadcraft.execute('document.next')));await until('title b',async()=>(await doc()).title==='b.dxf');await save();log('saved b');
await until('LAST',async()=>!(await p.evaluate(()=>window.__craftApp.isDirty()))&&!(await rows()).length);
await b.close()})().catch(e=>{log('FAIL',e.message);process.exit(1)});
