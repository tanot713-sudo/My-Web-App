// ภาพนิ่งของไข่เจียว: ฉากเดียวกับโหมดเล่น (CkScene) แต่สลับภาพ egg/plate/sheet/mortar เป็นชุดของไข่เจียว (paint_omelet.py + ลงสี)
// ใช้: node stills_omelet.js <โฟลเดอร์ภาพ om> <โฟลเดอร์ผล>  (เปิด http.server ที่พอร์ต 8912 จาก root ก่อน)
const {chromium}=require('playwright'),fs=require('fs');const [,,OM,OUT]=process.argv;
(async()=>{const b=await chromium.launch();
const run=async(map,jobs)=>{const p=await b.newPage({viewport:{width:900,height:800},deviceScaleFactor:1.6});p.on('pageerror',e=>console.log(e.message));
for(const k in map)await p.route(`**/assets/cooking/${k}.webp`,r=>r.fulfill({path:`${OM}/${map[k]}.png`,contentType:'image/png'}));
await p.goto('http://localhost:8912/cooking.html');const out=await p.evaluate(async jobs=>{await CkScene.load();const O={};
for(const [n,o,drop,t] of jobs){const c=document.createElement('canvas');c.style.cssText='position:fixed;left:0;top:0;width:'+(o.w||500)+'px;height:'+(o.h||400)+'px';document.body.append(c);const s=CkScene.make(c);Object.assign(s,{vessel:'pan',bg:'stove',shot:7.1,cy:.5},o);s.size();
if(drop){s.drop('garlic',7,1.0,1.25,1,0);s.F.forEach((f,i)=>{f.c=drop;f.s=.75+.1*(i%3)})}
for(let i=0;i<(t||2.5)*60;i++)s.step(1/60);s.draw();O[n]=c.toDataURL('image/webp',.86);c.remove()}return O},jobs);
for(const k in out)fs.writeFileSync(`${OUT}/${k}.webp`,Buffer.from(out[k].split(',')[1],'base64'));await p.close()};
const V={vessel:'mortar',bg:'board'};
await Promise.all([
 run({egg:'omelet',sheet:'sheet',plate:'oplate'},[['o2-ok',{heat:2,oil:1},1],['o2-bad',{heat:3,oil:1,burn:1,over:1},1.95,3.2],['o3-ok',{heat:2,oil:1,eggC:0}],['o3-bad',{heat:.45,oil:1,eggC:2.999}],['o4-ok',{heat:2,oil:1,eggC:1}],['o4-bad',{heat:3,oil:1,eggC:2,burn:.8}],['hero-omelet',{w:750,h:560,vessel:'plate',bg:'board',shot:9.6,cx:.37,cy:.55},0,3]]),
 run({mortar:'bowl-ok'},[['o1-ok',{...V,shot:6.5,cy:.5}]]),run({mortar:'bowl-bad'},[['o1-bad',{...V,shot:6.5,cy:.5}]]),
 run({mortar:'rest-ok'},[['o5-ok',{...V,shot:4.9,cy:.53}]]),run({mortar:'rest-bad'},[['o5-bad',{...V,shot:4.9,cy:.53}]])]);
await b.close()})()
