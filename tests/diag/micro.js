// แยกเวลาของ segment(): จอง / คัดลอก / อ่านตรงโดยไม่คัดลอก — เปิดเบราว์เซอร์ใหม่ทุกครั้ง (ผลสองแบบขึ้นกับโปรเซส)
const { chromium } = require('@playwright/test');
(async()=>{for(let k=0;k<14;k++){const b=await chromium.launch({channel:'chromium',executablePath:process.env.CHROME||undefined});const p=await b.newPage();await p.goto('http://localhost:8123/404.html');
const r=await p.evaluate(async()=>{const n=8000*360,ab=new ArrayBuffer(44+n*2),d=new DataView(ab);const w=(o,s)=>[...s].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));
w(0,'RIFF');d.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*2,true);
for(let i=0;i<n;i++)d.setInt16(44+i*2,9000*Math.sin(i/7),true);
const a=await new OfflineAudioContext(1,1,16000).decodeAudioData(ab);const N=320,st=Math.floor(a.length/N),T=()=>performance.now();const o={};let t;
let sink=0;const R=(f)=>{t=T();f();return Math.round(T()-t)};
o.view=R(()=>{for(let i=0;i<N;i++){const v=a.getChannelData(0).subarray(i*st,(i+1)*st);let m=0;for(let j=0;j<v.length;j+=4)if(v[j]>m)m=v[j];sink+=m}});
o.gcd=R(()=>{for(let i=0;i<N;i++)sink+=a.getChannelData(0).length});
let bufs=[];o.alloc=R(()=>{for(let i=0;i<N;i++)bufs.push(new Float32Array(st))});
o.setFresh=R(()=>{for(let i=0;i<N;i++)bufs[i].set(a.getChannelData(0).subarray(i*st,(i+1)*st))});
o.setAgain=R(()=>{for(let i=0;i<N;i++)bufs[i].set(a.getChannelData(0).subarray(i*st,(i+1)*st))});
o.fillAgain=R(()=>{for(let i=0;i<N;i++)bufs[i].fill(0.5)});
o.loop=R(()=>{const s=a.getChannelData(0);for(let i=0;i<N;i++){const q=bufs[i],z=i*st;for(let j=0;j<st;j++)q[j]=s[z+j]}});
o.slice=R(()=>{for(let i=0;i<N;i++)sink+=a.getChannelData(0).slice(i*st,(i+1)*st)[5]});
o.jsSrc=(()=>{const s=Float32Array.from(a.getChannelData(0));return R(()=>{for(let i=0;i<N;i++)bufs[i].set(s.subarray(i*st,(i+1)*st))})})();
return o});console.log('micro',k,JSON.stringify(r));await b.close()}})();
