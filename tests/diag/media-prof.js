// usage: node media-prof.js <port> <n> <throttle>
const { chromium } = require('@playwright/test'); const fs=require('fs');
const src=fs.readFileSync(__dirname+'/../media.spec.js','utf8').split("test.describe(")[0].replace(/const \{ test, expect \}.*\n/,'');
const {setup,wav,speech}=new Function(src+';return {setup,wav,speech}')();
(async()=>{ const [,,port,n,thr]=process.argv; const b=await chromium.launch({channel:'chromium',executablePath:process.env.CHROME||undefined});
const buf=wav({rate:8000,seconds:360,chFn:speech});
for(let k=0;k<+n;k++){ const c=await b.newContext({serviceWorkers:'block',locale:'en-US'}); const p=await c.newPage();
 await setup(c,p,{cfg:{asr:{loadMs:200,busyMs:150}},engine:'local'});
 await p.goto(`http://localhost:${port}/text-to-speech.html`); await p.click('#asrSetBox > summary');
 await p.setInputFiles('#asrFile',{name:'meeting.wav',mimeType:'audio/wav',buffer:buf}); await p.selectOption('#asrModel','Xenova/whisper-base');
 const s=await c.newCDPSession(p); if(+thr>1) await s.send('Emulation.setCPUThrottlingRate',{rate:+thr});
 const ev=[]; s.on('Tracing.dataCollected',e=>ev.push(...e.value));
 await s.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['devtools.timeline','v8.execute','blink.user_timing','disabled-by-default-v8.gc','v8','blink','disabled-by-default-v8.cpu_profiler','toplevel']}});
 const t0=await p.evaluate(()=>{performance.mark('T0');return performance.now()}); await p.click('#asrGoBtn');
 await p.locator('#asrStatus.ok').waitFor({timeout:55000});
 const lt=await p.evaluate(t=>window.__longtasks.filter(l=>l.start>=t).map(l=>({at:Math.round(l.start-t),dur:l.dur})),t0);
 const done=new Promise(r=>s.once('Tracing.tracingComplete',r)); await s.send('Tracing.end'); await done;
 console.log('run',k,'longtasks',JSON.stringify(lt)); const f=`${__dirname}/trace-${k}.json`; 
 const mk=ev.find(e=>e.name==='T0'); 
 const big=ev.filter(e=>e.pid===mk.pid&&e.tid===mk.tid&&e.ph==='X'&&e.dur>40000&&e.ts>=mk.ts).sort((a,b)=>a.ts-b.ts);
 for(const e of big) console.log('  ',Math.round((e.ts-mk.ts)/1000),'+'+Math.round(e.dur/1000),'cpu',Math.round((e.tdur||0)/1000),e.name,JSON.stringify(e.args.data||e.args||{}).slice(0,140));
 
 // self time ต่อฟังก์ชันในงานที่ยาวที่สุด
 const L=big.filter(e=>/RunTask/.test(e.name)).sort((a,b)=>b.dur-a.dur)[0];
 if(L){const nodes={},self={};let ts=0;const pr=ev.find(e=>e.name==='Profile'&&e.pid===mk.pid&&e.tid===mk.tid);if(pr)ts=pr.args.data.startTime;
  for(const e of ev.filter(e=>e.name==='ProfileChunk'&&pr&&e.id===pr.id&&e.pid===mk.pid)){const d=e.args.data,cp=d.cpuProfile||{};(cp.nodes||[]).forEach(n=>nodes[n.id]=n.callFrame);(cp.samples||[]).forEach((id,i)=>{const dt=d.timeDeltas[i];ts+=dt;if(ts>=L.ts&&ts<=L.ts+L.dur){const f=nodes[id]||{};const k=(f.functionName||'?')+':'+(f.url||'').split('/').pop()+':'+(f.lineNumber+1);self[k]=(self[k]||0)+dt}})}
  console.log('  self',Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([k,v])=>k+'='+Math.round(v/1000)).join(' | '));
  const gc=ev.filter(e=>e.pid===mk.pid&&e.tid===mk.tid&&/GC|Scaveng/i.test(e.name)&&e.ph==='X'&&e.ts>=L.ts&&e.ts<=L.ts+L.dur&&e.dur>1000);console.log('  gc',gc.length,gc.slice(0,6).map(e=>e.name+'='+Math.round(e.dur/1000)).join(' '));}
 await c.close(); }
await b.close(); })();
