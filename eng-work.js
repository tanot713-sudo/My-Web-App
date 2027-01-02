/* โจทย์คำนวณของห้องเรียนวิศวกรรม ใช้คู่กับ eng-sims.js
   W[แบบจำลอง][ผลลัพธ์] = ขั้นคิดมือ คั่นด้วย ; ตัวสุดท้ายคือคำตอบ · ตัวแปรคือคีย์ใน in ของแบบจำลอง หรือชื่อที่ตั้งในขั้นก่อน (ห้ามซ้ำกับคีย์ใน in)
   sin/cos/tan รับองศา acos คืนองศา log = ฐานสิบ · ใช้ทั้งแสดงวิธีแทนค่าและตรวจกับสูตรใน eng-sims.js (tools/eng-content/check-sims.mjs)
   แบบจำลองที่ต้องวนคำนวณหรือใช้ค่าคงที่ที่ผู้เรียนไม่เห็น ไม่อยู่ในนี้ */
(function (root) {
'use strict';
const SIM = typeof require == 'function' && typeof module == 'object' ? require('./eng-sims.js') : root.ENG_SIMS;
const AREA = 'A=pi*(D/1000)^2/4; v=Q/3600/A', RLC = 'ω=2*pi*f; XL=ω*L/1000; XC=10^6/(ω*C); Z=sqrt(R^2+(XL-XC)^2)', FSPL = 'FSPL=32.44+20*log(d)+20*log(f)', PUMP = 'a=H/q^2; Q=sqrt((H-s)/(a+k/1000))', EV = 'u=v/3.6; F=m*9.81*r/1000+0.5*1.2*a*u^2; P=F*u/0.9/1000+x', MAN = 'A=b*y; R=A/(b+2*y); v=R^(2/3)*sqrt(s/100)/n', RO = 'ρ=1.225*(1-2.25577*10^(-5)*h)^4.2559', UY = 'uy=u*sin(a)';
const AP = 'a=L*x/100', SIN = 'sinφ=sqrt(1-p^2)', DIF = 'D=2.3*10^(-5)*10^12*exp(-Q*1000/(8.314*(T+273.15)))', STK = 'u=(r-1000)*9.81*(d*10^(-6))^2/(18*0.001)', CAST = 'Vc=a*b*h/1000; As=2*(a*b+a*h+b*h)/100';
const BQ = 'V=pi*(D/1000)^2/4*(H-T)', PK = 'k=((w+b)/w)^2';
const last = s => s.split(';').pop().trim(), end = (s, k) => s + '; ' + k; // end(ขั้นก่อน, นิพจน์คำตอบ)
const W = {
  riemann: { e: 'b^3/3' },
  projectile: { H: end(UY, 'h+uy^2/(2*9.81)'), T: end(UY, '(uy+sqrt(uy^2+2*9.81*h))/9.81'), R: end(UY + '; T=(uy+sqrt(uy^2+2*9.81*h))/9.81', 'u*cos(a)*T') },
  'weak-acid': { pH: 'Ka=10^(-p); H=(-Ka+sqrt(Ka^2+4*Ka*c))/2; -log(H)' },
  fit: { mx: 'ES-ei', mn: 'EI-es' },
  'big-o': { ta: 'N=n^2; N/(r*10^6)*1000', tb: 'N=n*log2(n); N/(r*10^6)*1000' },
  'noise-dose': { T: '8/2^((L-85)/3)', D: 'T=8/2^((L-85)/3); t/T*100' },
  gradient: { g: 'gx=2*a*x; gy=2*b*y; sqrt(gx^2+gy^2)', d: 'gx=2*a*x; gy=2*b*y; gx*cos(q)+gy*sin(q)' },
  'wire-field': { B: '4*pi*10^(-7)*I/(2*pi*r)*10^6' },
  matrix: { D: 'a*d-b*c', l1: 't=a+d; D=a*d-b*c; t/2+sqrt(t^2/4-D)' },
  'beam-moment': { A: end(AP, 'P*(L-a)/L'), B: end(AP, 'P*a/L'), M: end(AP + '; RA=P*(L-a)/L', 'RA*a') },
  tensile: { s: 'A=pi*d^2/4; F*1000/A', e: 'A=pi*d^2/4; σ=F*1000/A; σ/(E*1000)*100' },
  normal: { c: 'min(b-u,u-a)/(3*s)' },
  cooling: { T: 'b+(a-b)*exp(-k*t)' },
  rlc: { Z: RLC.replace('Z=', ''), I: end(RLC, 'V/Z'), p: end(RLC, 'R/Z'), r: '1/(2*pi*sqrt(L/1000*C/10^6))' },
  'train-brake': { b: 'u=v/3.6; e=a+9.81*g/1000; u^2/(2*e)', s: 'u=v/3.6; e=a+9.81*g/1000; u*t+u^2/(2*e)' },
  'beam-deflect': { d: 'P*1000*L^3/(48*E*10^9*I*10^(-8))*1000', s: 'M=P*1000*L/4; M*c/1000/(I*10^(-8))/10^6' },
  compressor: { t2: 'T*r^((n-1)/n)', w: 'T2=T*r^((n-1)/n); n/(n-1)*0.287*(T2-T)', P: 'T2=T*r^((n-1)/n); w=n/(n-1)*0.287*(T2-T); w*m' },
  npv: { N: 'r=i/100; F=(1-(1+r)^(-n))/r; A*F-P', b: 'P/A' },
  'pipe-loss': { v: 'A=pi*(D/1000)^2/4; Q/3600/A', R: end(AREA, 'v*D/1000/(1.004*10^(-6))'), h: end(AREA + '; Re=v*D/1000/(1.004*10^(-6)); f=0.25/(log(e/(3.7*D)+5.74/Re^0.9))^2', 'f*L/(D/1000)*v^2/(2*9.81)') },
  insulation: { U: '1/(1/8+a/1000/k+b/1000/j+1/25)', q: 'U=1/(1/8+a/1000/k+b/1000/j+1/25); U*d' },
  'second-order': { o: 'exp(-pi*z/sqrt(1-z^2))*100', p: 'pi/(w*sqrt(1-z^2))', s: '4/(z*w)' },
  'rc-beam': { a: 'A*y/(0.85*c*b)', M: 'a=A*y/(0.85*c*b); 0.9*A*y*(d-a/2)/10^6' },
  'voltage-drop': { d: end(SIN, 'sqrt(3)*I*L/1000*(r*p+x*sinφ)'), q: end(SIN + '; ΔV=sqrt(3)*I*L/1000*(r*p+x*sinφ)', 'ΔV/V*100') },
  'short-circuit': { n: 'S*1000/(sqrt(3)*V)', a: 'In=S*1000/(sqrt(3)*V); In/(Z/100)/1000', b: 'In=S*1000/(sqrt(3)*V); In/(Z/100+S/1000/q)/1000' },
  idmt: { T: v => 'M=I/s; ' + ['t*0.14/(M^0.02-1)', 't*13.5/(M-1)', 't*80/(M^2-1)'][v.c - 1] },
  'power-factor': { q: 'φ1=acos(a); φ2=acos(b); P*(tan(φ1)-tan(φ2))', s: 'P/b' },
  'earth-rod': { R: 'p/(2*pi*L)*(ln(8*L/(d/1000))-1)' },
  'link-budget': { L: last(FSPL).slice(5), r: end(FSPL, 'P+g-FSPL'), m: end(FSPL + '; Pr=P+g-FSPL', 'Pr-s') },
  'fibre-budget': { l: 'a*L+0.1*n+0.5*c', m: 'Loss=a*L+0.1*n+0.5*c; P-Loss-s' },
  cache: { t: 'h+m/100*p', x: 't=h+m/100*p; t/h' },
  queue: { L: 'a/(b-a)', W: '1/(b-a)' },
  availability: { d: 'U=r/(f+r); U^n*8760' },
  password: { e: 'n*log2(c)' },
  'pump-system': { Q: PUMP.replace('Q=', ''), h: end(PUMP, 'H-a*Q^2'), P: end(PUMP + '; h=H-a*Q^2', '1000*9.81*Q/3600*h/(e/100)/1000') },
  vibration: { w: 'ω=sqrt(k*1000/m); ω/(2*pi)', z: 'c/(2*sqrt(k*1000*m))', x: 'ω=sqrt(k*1000/m); r=2*pi*n/60/ω; ζ=c/(2*sqrt(k*1000*m)); 1/sqrt((1-r^2)^2+(2*ζ*r)^2)' },
  'ev-range': { P: EV.replace('P=', ''), e: end(EV, 'P/v*1000'), d: end(EV, 'b/P*v') },
  lift: { r: last(RO).slice(2), L: end(RO, '0.5*ρ*v^2*S*c/1000') },
  orbit: { v: 'r=6371+h; sqrt(398600/r)', T: 'r=6371+h; 2*pi*sqrt(r^3/398600)/60' },
  'ship-gm': { m: 'B^2/(12*T)', g: 'KB=T/2; BM=B^2/(12*T); KB+BM-K' },
  'traction-drop': { d: v => end(AP, v.n == 1 ? 'I*r/1000*a' : 'I*r/1000*a*(L-a)/L'), u: v => end(AP + '; ΔV=' + (v.n == 1 ? 'I*r/1000*a' : 'I*r/1000*a*(L-a)/L'), 'V-ΔV') },
  'psd-door': { v: 's/(t*(1-a/100))', E: 'v=s/(t*(1-a/100)); 0.5*m*v^2', F: 'v=s/(t*(1-a/100)); c=v/(t*a/100); m*c' },
  eoq: { Q: 'sqrt(2*D*S/H)', c: 'Q=sqrt(2*D*S/H); D/Q*S+Q/2*H', n: 'D/q*S+q/2*H' },
  cutting: { V: 'pi*D*N/1000', q: 'V=pi*D*N/1000; V*f*d', T: 'V=pi*D*N/1000; (C/V)^(1/n)' },
  'lever-rule': { p: v => v.C <= 0.76 ? '(C-0.022)/(0.76-0.022)*100' : '(6.7-C)/(6.7-0.76)*100' },
  fracture: { k: '1.12*s*sqrt(pi*a/1000)', c: '(K/(1.12*s))^2/pi*1000', n: 'k=1.12*s*sqrt(pi*a/1000); K/k' },
  reactors: { c: 'τ=V/Q; X=k*τ; X/(1+X)*100', p: 'τ=V/Q; X=k*τ; (1-exp(-X))*100' },
  'well-flow': { q: '0.00708*k*h*d/(u*B*(ln(4000)+s))' },
  'pv-output': { t: 'a+(n-20)*g/800', p: 'Tc=a+(n-20)*g/800; P*g/1000*(1+c/100*(Tc-25))' },
  wind: { w: 'A=pi*D^2/4; 0.5*1.225*A*v^3/1000', P: 'A=pi*D^2/4; 0.5*1.225*A*v^3*c/1000' },
  'decay-shield': { a: '2^(-t/h)*100', s: 'A=2^(-t/h)*100; A*2^(-x/H)/r^2' },
  'thermal-kill': { F: 't*10^((T-121.1)/z)', n: 'F=t*10^((T-121.1)/z); F/D' },
  irrigation: { v: 'ETc=k*e; (ETc-r)/1000*A*1600/(n/100)', h: 'ETc=k*e; V=(ETc-r)/1000*A*1600/(n/100); V/q' },
  manning: { v: MAN.replace('v=', ''), Q: end(MAN, 'v*A'), F: end(MAN, 'v/sqrt(9.81*y)') },
  rational: { Q: 'C*i*A/360' },
  forearm: { F: '(m*9.81*L+w*9.81*3/7*L)/a', J: 'F=(m*9.81*L+w*9.81*3/7*L)/a; F-(m+w)*9.81' },
  chiller: { Q: '4.186*q*(a-b)', P: 'Q=4.186*q*(a-b); Q/c', y: 'Q=4.186*q*(a-b); P=Q/c; P*h*r' },
  'fire-growth': { Q: 'a/1000*t^2', L: 'Q=a/1000*t^2; 0.235*Q^0.4-1.02*D' },
  reverb: { A: '(S-n)*a+n*b', T: 'A=(S-n)*a+n*b; 0.161*V/A' },
  lighting: { E: 'n*l*u*m/A', k: 'E1=l*u*m/A; ceil(t/E1)' },
  evm: { c: 'EV=B*e/100; EV/a', f: 'EV=B*e/100; CPI=EV/a; B/CPI' },
  traverse: { E: 'd*sin(z)', N: 'd*cos(z)', s: 'd*1000*a/206265' },
  'mine-vent': { p: 'R*Q^2', P: 'p=R*Q^2; p*Q/(e/100)/1000' },
  'slope-fs': { F: 'γ=g-w/100*9.81; (c+γ*z*cos(b)^2*tan(p))/(g*z*sin(b)*cos(b))' },
  'thin-lens': { i: 'f*o/(o-f)', m: 'i=f*o/(o-f); -i/o', H: 'i=f*o/(o-f); -i/o*h' },
  'insulation-ir': { r: 'a*2^((t-40)/10)', p: 'b/a' },
  'thermo-load': { D: 'd*(j/i)^n' },
  battery: { E: 'V*C/1000*(d/100)*(e/100)*(h/100)', t: 'E=V*C/1000*(d/100)*(e/100)*(h/100); E/P' },
  evaporator: { P: 'F*a/b', W: 'P=F*a/b; F-P', Q: 'P=F*a/b; W=F-P; W*2257/3600' },
  vle: { y: 'X=x/100; a*X/(1+(a-1)*X)*100', N: 'ln((0.95/0.05)^2)/ln(a)' },
  diffusion: { D: last(DIF).slice(2), x: end(DIF, 'sqrt(D*t*3600)/1000') },
  bragg: { d: 'l/(2*sin(q/2))', a: 'd=l/(2*sin(q/2)); d*sqrt(2)' },
  'double-slit': { y: 'l*10^(-9)*L/(d/1000)*1000' },
  photodiode: { E: '1239.84/l', I: 'e/100*l*P/1239.84' },
  'laser-beam': { R: 'pi*(w/1000)^2/(l*10^(-9))', r: 'zR=pi*(w/1000)^2/(l*10^(-9)); w*sqrt(1+(z/zR)^2)', I: 'zR=pi*(w/1000)^2/(l*10^(-9)); r=w*sqrt(1+(z/zR)^2); 2*P/(pi*(r/10)^2)' },
  solidify: { m: end(CAST, 'Vc/As'), t: end(CAST + '; M=Vc/As', 'B*M^2') },
  electrolysis: { m: 'Q=I*t*3600; Q*M*(e/100)/(n*96485)/1000' },
  hull: { D: '1.025*L*B*T*C', F: 'u=v*0.5144; u/sqrt(9.81*L)' },
  'mud-window': { P: 'r*9.81*z/10^6' },
  archie: { S: 'sqrt(w/((f/100)^2*t))*100' },
  ooip: { N: 'A*h*(f/100)*(1-S/100)/B' },
  'gas-volume': { B: '0.101325/288.15*z*(T+273.15)/p*1000', E: 'B=0.101325/288.15*z*(T+273.15)/p; 1/B' },
  'chain-reaction': { N: '1000*k^n', r: '(k-1)/k*10^5' },
  conveyor: { Q: '3.6*A*v*r', P: 'M=A*v*r; M*9.81*H/1000' },
  growth: { N: 'K/(1+(K/a-1)*exp(-r*t))', d: 'ln(2)/r' },
  'soil-water': { T: '(c-w)/100*D*10', L: '(n-w)/100*D*10', d: 'L=(n-w)/100*D*10; L/e' },
  tide: { a: '2*(m+s)', b: '2*(m-s)' },
  settling: { v: end(STK, 'u*1000'), t: end(STK, 'H/u/60') },
  armour: { W: 'r*H^3/(K*(r/1.025-1)^3*s)', D: 'W=r*H^3/(K*(r/1.025-1)^3*s); (W/r)^(1/3)' },
  heart: { Q: 'h*s/1000', P: 'Q=h*s/1000; Q*r' },
  shock: { I: 'V/(R+S)*1000' },
  arrester: { V: 'U+2*S*L/300', m: 'V=U+2*S*L/300; (B/V-1)*100' },
  'ore-block': { T: 'V=A*t; V*d', M: 'V=A*t; W=V*d; W*g/1000' },
  cutoff: { k: 'u=p*r/100; c/u', R: 'p*r/100*g', m: 'R=p*r/100*g; R-c' },
  blast: { Q: BQ + '; V*e', P: BQ + '; Q=V*e; Q/(B*S*H)', z: BQ + '; Q=V*e; R/sqrt(Q)' },
  'strip-ratio': { s: 'h/(m*d)', b: '(p-c)/w', x: 'b=(p-c)/w; b*m*d' },
  pillar: { p: PK + '; g*H/1000*k', c: 'S*(0.64+0.36*w/h)', F: PK + '; σ=g*H/1000*k; C=S*(0.64+0.36*w/h); C/σ', e: PK + '; (1-1/k)*100' },
  'gas-dilute': { q: 'g=G/60; g*(100-c)/(c-a)', x: 'g=G/60; (a*Q+100*g)/(Q+g)' },
  'truck-shovel': { m: 'l=k*u/60; N*l/(l+t)', P: 'l=k*u/60; m=N*l/(l+t); min(1,m)*60/l*C*e/100' },
  bond: { E: '10*W*(1/sqrt(p)-1/sqrt(F))', P: 'E=10*W*(1/sqrt(p)-1/sqrt(F)); E*Q' },
  flotation: { R: 'y=(f-t)/(c-t); y*c/f*100', C: 'y=(f-t)/(c-t); y*Q', L: 'y=(f-t)/(c-t); (1-y)*Q*t/100' },
  'haul-brake': { d: 'U=v/3.6; R=U*t; A=a-9.81*s/100; R+U^2/(2*A)', r: 'U=v/3.6; U*t', b: 'U=v/3.6; A=a-9.81*s/100; U^2/(2*A)' },
  'injury-rate': { E: 'w*h', I: 'E=w*h; n*200000/E', M: 'E=w*h; d*200000/E' },
  'fleet-hours': { h: 'H*a/100*u/100', T: 'h=H*a/100*u/100; h*r', k: 'h=H*a/100*u/100; T=h*r; F*1000000/T+c' },
  idw: { w: 'A=1/d^p; B=1/D^p; A/(A+B)*100', z: 'A=1/d^p; B=1/D^p; (A*g+B*G)/(A+B)' },
  'pit-cone': { w: 'n^2-1', P: 'W=n^2-1; V-c*W' },
  'cu-assay': { w: '(V-B)*M*63.546', g: 'w=(V-B)*M*63.546; w/(m*10)' },
  regrade: { r: '1/tan(b)', e: 'k=1/tan(b)-1/tan(a); H*k/2', V: 'k=1/tan(b)-1/tan(a); H^2*k/8*L' },
  'soil-loss': { F: 'x=s/sqrt(s^2+100^2); sqrt(L/22.13)*(65.41*x^2+4.56*x+0.065)', A: 'x=s/sqrt(s^2+100^2); LS=sqrt(L/22.13)*(65.41*x^2+4.56*x+0.065); R*K*LS*C' },
  'q-span': { Q: 'R/n*r/a*w/s', D: 'Q=R/n*r/a*w/s; 2*E*Q^0.4' },
  'rock-bolt': { W: 'b*h*g/2', n: 'W=b*h*g/2; F*W/T', s: 'W=b*h*g/2; N=F*W/T; sqrt(b/N)' },
  variogram: { y: 'x=min(h/a,1); n+c*(1.5*x-0.5*x^3)', r: 'x=min(h/a,1); γ=n+c*(1.5*x-0.5*x^3); (1-γ/(n+c))*100' },
  krige: { w: 'x=min(d/a,1); y=min(D/a,1); z=min((d+D)/a,1); A=n+c*(1.5*x-0.5*x^3); B=n+c*(1.5*y-0.5*y^3); K=n+c*(1.5*z-0.5*z^3); (0.5+(B-A)/(2*K))*100' },
  'acid-rock': { a: '31.25*s', r: 'a=31.25*s; n/a', L: 'a=31.25*s; (a-n)*M' },
};
// โจทย์ต้องเป็นสภาพที่สมเหตุผล และไม่อยู่ตรงที่ปัดเลขนิดเดียวแล้วคำตอบเปลี่ยนมาก: (ค่าที่ให้, ผล) → ใช้ได้
const OK = {
  fit: v => v.EI < v.ES && v.ei < v.es, tensile: (v, o) => o.s <= v.Y, 'beam-deflect': (v, o) => o.r > 150 && o.s < 400, npv: (v, o) => Math.abs(o.N) > 0.3 * v.P, 'pipe-loss': (v, o) => o.v > 0.4 && o.v < 5 && o.R > 4000,
  'second-order': (v, o) => v.z < 0.9 && o.o > 1, 'voltage-drop': (v, o) => o.q < 15, idmt: (v, o) => o.m >= 2 && o.m <= 20, 'power-factor': v => v.b - v.a > 0.08, 'link-budget': (v, o) => Math.abs(o.r) > 5 && Math.abs(o.m) > 5,
  'fibre-budget': (v, o) => Math.abs(o.m) > 3, vibration: v => { const r = (v.n * Math.PI / 30) ** 2 * v.m / v.k / 1e3; return r < 0.6 || r > 1.6; }, 'ship-gm': (v, o) => Math.abs(o.g) > 0.4, 'traction-drop': (v, o) => o.d < v.V * 0.4, cutting: (v, o) => o.T > 1 && o.T < 600,
  'fire-growth': (v, o) => o.L > 0.8, 'thin-lens': v => Math.abs(v.o - v.f) > 0.2 * v.f, arrester: (v, o) => Math.abs(o.m) > 15, traverse: (v, o) => Math.min(Math.abs(o.E), Math.abs(o.N)) > 0.1 * v.d, 'chain-reaction': v => Math.abs(v.k - 1) > 0.002,
  gradient: (v, o) => Math.abs(o.d) > 0.2 * o.g, matrix: (v, o) => Math.abs(o.D) > 0.5 && !(Math.abs(o.l1) < 0.3), 'pump-system': (v, o) => o.h > 0.15 * v.H, 'train-brake': (v, o) => o.e > 0.2, 'rc-beam': (v, o) => typeof o.M == 'number', rlc: (v, o) => o.p > 0.05, heart: (v, o) => o.P > 40 && o.P < 160,
  irrigation: v => v.k * v.e - v.r > 0.5, 'soil-water': v => v.n - v.w > 2 && v.c > v.n, 'slope-fs': (v, o) => o.F > 0.2 && o.F < 6, chiller: v => v.a - v.b >= 2, evm: (v, o) => o.c > 0.4 && o.c < 2, reactors: (v, o) => o.c > 3 && o.p < 99, 'weak-acid': v => v.p > 2.5,
  'q-span': (v, o) => o.Q > 0.05 && o.D < 25, variogram: v => v.h < v.a * 0.95, 'cu-assay': (v, o) => v.V > 4 && o.g < 30, krige: v => Math.abs(v.d - v.D) > 10 && Math.min(v.d, v.D) < v.a,
  'injury-rate': v => v.n > 0 && v.d > 0, 'pit-cone': (v, o) => v.n > 1 && Math.abs(o.P) > 0.05 * v.V, idw: v => Math.abs(v.g - v.G) > 0.3,
  blast: (v, o) => v.S >= v.B && v.S <= 1.5 * v.B && v.T >= 0.7 * v.B && o.P > 0.15 && o.P < 1.2, 'strip-ratio': (v, o) => v.p > 1.2 * v.c, pillar: (v, o) => o.F > 0.5 && o.F < 8 && v.w / v.h < 10, 'gas-dilute': (v, o) => o.q < 150 && o.x < 15 && v.c - v.a > 0.2, cutoff: (v, o) => o.k < 8 && Math.abs(o.m) > 0.25 * v.c,
  'truck-shovel': (v, o) => o.m > 0.3 && o.m < 1.8, bond: v => v.F > 20 * v.p, flotation: v => v.f > 3 * v.t, 'acid-rock': (v, o) => Math.abs(o.a - v.n) > 0.15 * o.a,
};
const D2 = Math.PI / 180, FN = { sqrt: Math.sqrt, ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, sin: x => Math.sin(x * D2), cos: x => Math.cos(x * D2), tan: x => Math.tan(x * D2), acos: x => Math.acos(x) / D2, min: Math.min, ceil: Math.ceil };
const NAME = { sqrt: '√', log2: 'log<sub>2</sub>', acos: 'cos<sup>−1</sup>', ceil: 'ปัดขึ้น' };
const sci = x => { const [m, e] = x.toExponential(3).split('e'); return +m + ' × 10<sup>' + (+e < 0 ? '−' : '') + Math.abs(e) + '</sup>'; };
// เลข 4 หลักนัยสำคัญสำหรับแสดงขั้นคิด · exact = ค่าที่โจทย์ให้ ไม่ปัด
const num = (x, exact) => { const a = Math.abs(x); return (a && !exact && (a >= 1e7 || a < 1e-3) ? sci(x) : x.toLocaleString('en-US', exact ? { maximumFractionDigits: 6 } : a >= 1e4 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 4 })).replace(/^-/, '−'); };
// อ่านนิพจน์ → [ค่า, HTML ที่แทนตัวเลขแล้ว]
function read(src, vars) {
  const T = src.match(/\d+(?:\.\d+)?|[\p{L}][\p{L}\d]*|[^\s]/gu); let i = 0;
  const need = c => { if (T[i++] !== c) throw new Error('นิพจน์ผิดที่ ' + src); };
  const atom = () => {
    const t = T[i++];
    if (t == '(') { const [v, h] = sum(); need(')'); return [v, '(' + h + ')', h]; }
    if (/^\d/.test(t)) return [+t, t];
    if (T[i] == '(' && FN[t]) { i++; const a = [sum()]; while (T[i] == ',') { i++; a.push(sum()); } need(')'); const v = FN[t](...a.map(x => x[0])), h = a.map(x => x[1]).join(', '); return [v, t == 'exp' ? `e<sup>${h}</sup>` : (NAME[t] || t) + '(' + h + (/^(sin|cos|tan)$/.test(t) ? '°' : '') + ')']; }
    if (t == 'pi') return [Math.PI, 'π'];
    if (!Object.hasOwn(vars, t)) throw new Error('ไม่รู้จัก ' + t + ' ใน ' + src);
    const [x, h] = vars[t]; return [x, x < 0 ? '(' + h + ')' : / × /.test(h) ? '(' + h + ')' : h];
  };
  const pow = () => { const a = atom(); if (T[i] != '^') return a; i++; const e = un(); return [a[0] ** e[0], a[1] + '<sup>' + (e[2] || e[1]) + '</sup>']; };
  const un = () => { if (T[i] != '-') return pow(); i++; const a = pow(); return [-a[0], '−' + a[1]]; };
  const mul = () => { let a = un(); while (T[i] == '*' || T[i] == '/') { const o = T[i++], b = un(); a = [o == '*' ? a[0] * b[0] : a[0] / b[0], a[1] + (o == '*' ? ' × ' : ' / ') + b[1]]; } return a; };
  const sum = () => { let a = mul(); while (T[i] == '+' || T[i] == '-') { const o = T[i++], b = mul(); a = [o == '+' ? a[0] + b[0] : a[0] - b[0], a[1] + (o == '+' ? ' + ' : ' − ') + b[1]]; } return a; };
  const r = sum(); if (i != T.length) throw new Error('นิพจน์ผิดที่ ' + src); return r;
}
/** ขั้นคิดของโจทย์ → {x: คำตอบ, steps: [[ชื่อหรือ '', HTML แทนค่า, ค่า]]} · round = ปัดค่าระหว่างทางเหลือ n หลัก (ใช้ในตัวตรวจ) */
function work(id, k, v, round) {
  let w = W[id][k]; if (typeof w == 'function') w = w(v);
  const vars = Object.fromEntries(Object.entries(v).map(([n, x]) => [n, [x, num(x, true)]])), steps = [];
  for (const p of w.split(';')) { const m = p.trim().match(/^([\p{L}][\p{L}\d]*)=(.+)$/u), [x, h] = read(m ? m[2] : p.trim(), vars); steps.push([m ? m[1] : '', h, x]); if (m) { if (Object.hasOwn(v, m[1])) throw new Error(`${id} ชื่อ ${m[1]} ซ้ำกับค่าที่ให้`); vars[m[1]] = [round ? +x.toPrecision(round) : x, num(x)]; } }
  return { x: steps[steps.length - 1][2], steps };
}
const can = s => !!(s && W[s.id]);
/** สุ่มโจทย์: {v: ค่าที่ให้, k: ผลที่ถาม, x: คำตอบ, tol} หรือ null */
function problem(s, rnd = Math.random) {
  if (!can(s)) return null; const keys = Object.keys(W[s.id]);
  for (let n = 0; n < 600; n++) {
    const v = {}; for (const [k, , , lo, hi, st] of s.in) v[k] = +(lo + Math.round((hi - lo) * (0.04 + 0.92 * rnd()) / st) * st).toFixed(8);
    const o = s.f(v), k = keys[Math.floor(rnd() * keys.length)], x = o[k], d = s.out.find(q => q[0] == k);
    if (typeof x != 'number' || !isFinite(x) || Math.abs(x) < 3 * 10 ** -d[3] || OK[s.id] && !OK[s.id](v, o)) continue;
    const w = work(s.id, k, v).x; if (!(Math.abs(w - x) <= Math.abs(x) * 0.005)) continue; // สูตรชนเพดาน/พื้นของแบบจำลอง
    return { v, k, x, tol: Math.max(Math.abs(x) * 0.03, 0.6 * 10 ** -d[3], /^dB/.test(d[2]) ? 0.5 : 0) };
  }
  return null;
}
const parse = t => { const s = String(t).trim().replace(/[,\s]/g, '').replace(/^[−–]/, '-'); return /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(s) ? +s : null; };
/** เทียบคำตอบ: 'ok' | 'sign' | ['unit', เท่า] | ['hi'|'lo', ร้อยละ] */
function judge(p, a) {
  if (Math.abs(a - p.x) <= p.tol) return 'ok';
  if (a && Math.abs(-a - p.x) <= p.tol) return 'sign';
  const r = Math.abs(a / p.x), e = Math.round(Math.log10(r)); if (a && e && Math.abs(r / 10 ** e - 1) <= 0.03) return ['unit', 10 ** Math.abs(e)];
  return [a > p.x ? 'hi' : 'lo', Math.abs((a - p.x) / p.x) * 100];
}
const TXT = { find: 'หา{o}', check: 'ตรวจคำตอบ', formula: 'ดูสูตร', solve: 'ดูวิธีคิด', again: 'โจทย์ใหม่', right: 'ถูกต้อง', real: 'คำตอบ {x}', need: 'ใส่ตัวเลข', hi: 'มากไป {n}%', lo: 'น้อยไป {n}%', sign: 'ตัวเลขตรง แต่เครื่องหมายกลับกัน', unit: 'ต่างกัน {n} เท่า ตรวจการแปลงหน่วย', far: 'ยังห่างจากคำตอบมาก' };
/** วางโจทย์หนึ่งข้อ · o.one = ตอบได้ครั้งเดียว (สอบ) · o.onStart(p) ตอนได้โจทย์ · o.onEnd(ถูก, p) ตอนเฉลย */
function mount(el, s, label, o = {}) {
  const L = { ...TXT, ...label }, uid = 'calc-' + s.id, btn = (k, t, c = '') => `<button type="button" class="btn${c}" data-calc="${k}"><span>${t}</span></button>`; let p;
  const q = c => el.querySelector(c), fmt = SIM.fmt;
  const fresh = focus => {
    p = problem(s, o.rnd); if (!p) return; const r = s.out.find(x => x[0] == p.k);
    el.innerHTML = `<div class="calc"><dl class="calc-in">${s.in.map(i => `<div><dt>${i[1]}</dt><dd>${num(p.v[i[0]], true)}${i[2] ? ` <small>${i[2]}</small>` : ''}</dd></div>`).join('')}</dl>
<form novalidate><label for="${uid}">${L.find.replace('{o}', r[1])}</label><div class="calc-row"><span class="calc-a"><input class="input" id="${uid}" type="text" inputmode="${p.x < 0 ? 'text' : 'decimal'}" autocomplete="off" enterkeyhint="done" aria-describedby="${uid}-fb">${r[2] ? `<span>${r[2]}</span>` : ''}</span><button class="btn primary" data-calc="check"><span>${L.check}</span></button></div></form>
<p class="calc-fb" id="${uid}-fb" role="status"></p><div class="calc-acts">${o.one ? '' : btn('formula', L.formula) + btn('solve', L.solve)}</div><div class="calc-f" hidden>${s.formula.map(f => `<p><code>${f}</code></p>`).join('')}<p>${s.valid}</p></div></div>`;
    if (o.onStart) o.onStart(p); if (focus) q('input').focus();
  };
  const finish = (ok, msg) => {
    const r = s.out.find(x => x[0] == p.k), val = fmt(p.x, r[3]) + (r[2] ? ' ' + r[2] : ''), st = work(s.id, p.k, p.v).steps;
    q('input').disabled = true; q('[data-calc=check]').remove(); q('.calc-f').remove();
    q('.calc').classList.add(ok ? 'ok' : 'no'); q('.calc-fb').innerHTML = `${msg ? msg + ' ' : ''}${L.real.replace('{x}', `<b>${val}</b>`)}`;
    q('.calc-acts').innerHTML = o.one ? '' : btn('again', L.again); q('.calc-acts').insertAdjacentHTML('beforebegin', `<ol class="calc-s">${st.map(([n, h, x], i) => `<li><span>${n || r[1]}</span> = ${h} = <b>${i == st.length - 1 ? val : num(x)}</b></li>`).join('')}</ol>`);
    if (o.onEnd) o.onEnd(ok, p); const n = q('[data-calc=again]'); if (n) n.focus({ preventScroll: true });
  };
  el.onsubmit = e => {
    e.preventDefault(); if (q('input').disabled) return; const a = parse(q('input').value), fb = q('.calc-fb'); if (a == null) { fb.textContent = L.need; q('input').focus(); return; }
    const j = judge(p, a); if (j == 'ok') return finish(true, L.right);
    const msg = j == 'sign' ? L.sign : j[0] == 'unit' ? L.unit.replace('{n}', j[1].toLocaleString('en-US')) : j[1] > 300 ? L.far : L[j[0]].replace('{n}', Math.max(1, Math.round(j[1])));
    if (o.one) return finish(false, msg); fb.textContent = msg; q('input').select();
  };
  el.onclick = e => { const n = e.target.closest('[data-calc]'); if (!n) return; const k = n.dataset.calc; if (k == 'again') fresh(true); else if (k == 'solve') finish(false, ''); else if (k == 'formula') { const f = q('.calc-f'); f.hidden = !f.hidden; n.setAttribute('aria-expanded', !f.hidden); } };
  fresh();
}
const api = { W, can, problem, work, judge, parse, mount };
if (typeof module == 'object' && module.exports) module.exports = api; else root.ENG_WORK = api;
})(typeof window == 'object' ? window : globalThis);
