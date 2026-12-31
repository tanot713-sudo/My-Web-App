// ภาพนิ่งของโหมดทำจริง ถ่ายจากฉากเดียวกับโหมดเล่น
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:900,height:800},deviceScaleFactor:1.6});p.on('pageerror',e=>console.log(e.message));await p.goto('http://localhost:8911/');
const out=await p.evaluate(async()=>{await CkScene.load();const O={};
const mk=(n,o,f,t=2.5,late)=>{const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:'+(o.w||500)+'px;height:'+(o.h||400)+'px';document.body.append(c);const s=CkScene.make(c);Object.assign(s,{vessel:'pan',bg:'stove',shot:7.1,cy:.5},o);s.size();f(s);for(let i=0;i<t*60;i++)s.step(1/60);if(late){late(s);for(let i=0;i<30;i++)s.step(1/60)}s.draw();O[n]=c.toDataURL('image/webp',.86);c.remove()};
const J=(a,b)=>a+Math.random()*(b-a),aro=(s,c)=>{s.drop('garlic',60,.42,1.7,1,0);s.drop('chili',26,.6,1.8,1,0);s.F.forEach(f=>f.c=f.t=='garlic'?J(c-.2,c+.2):c>1.4?2:.6)},pork=(s,a,b,g)=>{s.drop('pork',190,.54,1.9,1,0);s.F.forEach(f=>{if(f.t=='pork')f.c=J(a,b);f.g=g});s.sauce=g};
const mort={vessel:'mortar',bg:'board',shot:6.2,cy:.44};
mk('s1-ok',mort,s=>{s.drop('garlic',26,.6,.95,1,0);s.drop('chili',26,.8,1,1,0)});mk('s1-bad',mort,s=>{s.paste=1;s.drop('garlic',34,.2,.9,1,0);s.drop('chili',22,.3,.9,1,0)});
const egg=c=>s=>{s.oil=1;s.eggC=c;s.heat=2};mk('s2-ok',{},egg(2));mk('s2-bad',{},egg(2.95));
mk('s3-ok',{heat:2,oil:1},s=>aro(s,.9));mk('s3-bad',{heat:2,oil:1,burn:1},s=>aro(s,1.9));
mk('s4-ok',{heat:3,oil:.4},s=>{aro(s,1);pork(s,.85,1.1,0)});mk('s4-bad',{heat:3,oil:.6},s=>{aro(s,.9);s.drop('pork',190,.54,1,1,0,{bind:1});s.F.forEach(f=>{if(f.t=='pork')f.c=J(0,.5)})});
mk('s5-ok',{heat:2,oil:.3},s=>{aro(s,1);pork(s,.95,1.1,1)});mk('s5-bad',{heat:2,over:1,oil:.3},s=>{aro(s,1);pork(s,1,1.2,1)});
const lf=c=>s=>{s.drop('leaf',26,1.02,1.8,1.5,0);s.F.forEach(f=>{if(f.t=='leaf')f.c=c})};
mk('s6-ok',{heat:0,oil:.2,steam:1},s=>{aro(s,1);pork(s,.95,1.1,1);lf(.45)(s)});mk('s6-bad',{heat:3,oil:.2,burn:.5},s=>{aro(s,1.2);pork(s,1,1.2,1);lf(1.85)(s)});
mk('hero',{w:750,h:560,vessel:'plate',bg:'board',shot:9.6,cx:.37,cy:.55,steam:1},s=>{s.eggC=2},3);return O});
for(const k in out)fs.writeFileSync(`${__dirname}/ck/img/${k}.webp`,Buffer.from(out[k].split(',')[1],'base64'));await b.close()})()
