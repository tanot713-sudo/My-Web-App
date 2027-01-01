/* rpg-skin.js — ชุดหน้าตากลางของเกม Himavanta: สี กรอบไม้ลายกนก ปุ่ม แถบ เหรียญ ช่องไอเทม ป้ายชื่อ และไอคอน
   ทุกหน้าต่าง/HUD ใช้ชุดนี้ชุดเดียว ภาพอยู่ใน assets/rpg/ui/ · ไม่รู้กติกาเกมและไม่ยุ่งกับ Phaser */
(function (root) {
  "use strict";
  const DIR = "assets/rpg/ui/", url = (n) => `url(${DIR}${n}.webp)`;
  // ปุ่มทุกชนิดหน้าตาเดียวกัน — แยกเป็นรายการ (ไม่ใช้ :is) เพื่อไม่ให้ id ดันน้ำหนักของกฎทั้งชุด
  const BTN = (x) => [".rk-btn", ".hw-btn", "body.rpg-playing dialog.dialog button", "body.rpg-playing #rpg-exit.btn"].map((b) => b + (x || "")).join(",");
  // ฟอนต์หัว Chonburi (SIL OFL จาก Google Fonts) เก็บในชุดภาพของเกม จึงใช้ได้ตอนออฟไลน์
  const face = (f, range) => `@font-face{font-family:Chonburi;font-weight:400;font-display:swap;src:url(${DIR}chonburi-${f}.woff2) format("woff2");unicode-range:${range}}`;
  const CSS = `
  ${face("th", "U+0E01-0E5B,U+200C-200D,U+25CC")}
  ${face("la", "U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2122,U+2212")}
  :root{--rk-gold:#e3b565;--rk-hi:#ffe9b0;--rk-dim:#c9a97c;--rk-ink:#f3e3c3;--rk-blk:#120b07;--rk-line:#8a5c2d;--rk-bad:#ff9a86;--rk-good:#9fe07a;--rk-blue:#a9d6ff;
    --rk-font:'IBM Plex Sans Thai','Noto Sans Thai',system-ui,sans-serif;--rk-disp:Chonburi,'IBM Plex Sans Thai','Noto Sans Thai',system-ui,sans-serif}
  .rk-wood{background:${url("wood")} center/330px}
  .rk-thin{box-shadow:0 0 0 1px #7d5227,0 0 0 2px #120a05;border-radius:2px}
  .rk-disp{font-family:var(--rk-disp);font-weight:400}
  /* แถบเลือด/พลัง/XP */
  .rk-bar{position:relative;display:block;background:#0d0705;overflow:hidden;clip-path:polygon(0 0,calc(100% - 7px) 0,100% 50%,calc(100% - 7px) 100%,0 100%)}
  .rk-bar.flat{clip-path:none;box-shadow:0 0 0 1px var(--rk-line)}
  .rk-bar i{position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(var(--f,0));box-shadow:inset 0 4px 0 #ffffff30,inset 0 -3px 0 #0005}
  .rk-bar b{position:absolute;inset:0;display:grid;place-items:center;color:#fff;text-shadow:0 1px 2px #000,0 0 3px #000;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
  .rk-hp{background:linear-gradient(#e8402f,#94140f)}.rk-mp{background:linear-gradient(#3d9bf0,#144b9c)}.rk-xp{background:linear-gradient(#ffd77a,#c27a1f)}.rk-st{background:linear-gradient(#7fd65a,#2f7d28)}.rk-es{background:linear-gradient(#a5e3ff,#2b83b8)}
  /* ปุ่ม: แผ่นไม้ขอบทอง · เลือกอยู่ = ทอง · ปุ่มหลัก = แดงชาด */
  ${BTN()}{position:relative;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:40px;padding:5px 16px;border:0;border-radius:0;background:none;box-shadow:none;
    font:700 14px/1.3 var(--rk-font);color:var(--rk-ink);text-shadow:0 1px 2px #000,0 0 3px #000;cursor:pointer;touch-action:manipulation}
  ${BTN("::before")}{content:"";position:absolute;inset:-1px;z-index:-1;border-style:solid;border-width:10px 27px;border-image:${url("btn")} 25 70 fill/10px 27px stretch}
  :is(.rk-btn,.hw-btn).pri::before{border-image-source:${url("btn_pri")};border-image-slice:38 62 fill}
  :is(.rk-btn,.hw-btn).pri{color:#fff0cd}
  :is(.rk-btn,.hw-btn)[aria-pressed=true]{color:#2d1606;text-shadow:none}
  :is(.rk-btn,.hw-btn)[aria-pressed=true]::before{border-image-source:${url("btn_on")}}
  :is(.rk-btn,.hw-btn):is([aria-disabled=true],:disabled){opacity:.45}
  @media(hover:hover) and (pointer:fine){:is(.rk-btn,.hw-btn,#rpg-exit.btn):not([aria-disabled=true],:disabled):hover::before{filter:brightness(1.18)}}
  :is(.rk-btn,.hw-btn,#rpg-exit.btn):not([aria-disabled=true],:disabled):active{transform:translateY(1px)}
  /* เหรียญกลม: ภาพใน + วงทอง */
  .rk-med{position:relative;display:block;flex:none;width:var(--d,52px);height:var(--d,52px);border-radius:50%;box-shadow:0 4px 7px #000a}
  .rk-med>i{position:absolute;inset:3px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background-position:center;background-size:var(--z,106%);background-color:#120b07;color:#ffe9b8;font-size:calc(var(--d,52px)*.5)}
  .rk-med::after{content:"";position:absolute;inset:-5%;background:${url("ring")} center/100% 100%;pointer-events:none}
  .rk-med.big::after{background-image:${url("ringbig")}}
  .rk-red>i{background:radial-gradient(circle at 50% 32%,#8f2416,#2d0905 82%)}.rk-teal>i{background:radial-gradient(circle at 50% 32%,#17635f,#061f22 82%)}.rk-ind>i{background:radial-gradient(circle at 50% 32%,#3b3f86,#0e1030 82%)}
  .rk-gl{display:block;width:1em;height:1em}
  .rk-badge{min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#d8321f;box-shadow:0 0 0 1.5px #ffe9b0;color:#fff;font:700 12px/20px var(--rk-font);text-align:center;font-variant-numeric:tabular-nums;pointer-events:none}
  .rk-badge[hidden]{display:none}
  .rk-key{min-width:18px;padding:0 4px;text-align:center;background:var(--rk-blk);box-shadow:0 0 0 1px #b07a3c;border-radius:2px;font:700 11px/15px var(--rk-font);color:var(--rk-hi)}
  .rk-ic.rk-ghost{opacity:.2;filter:grayscale(1)}
  .rk-ic{display:block;flex:none;object-fit:contain;filter:drop-shadow(0 2px 2px #000a)}
  /* อีโมจิในข้อความ → ไอคอนของเกม (ตัวหนังสือเดิมยังอยู่ใน DOM) */
  .rk-e{position:relative;display:inline-block;width:1.35em;height:1.35em;margin:0 .15em;vertical-align:-.32em;background:center/contain no-repeat}
  .rk-nb{white-space:nowrap}.rk-e>span,.rk-x{font-size:0}.rk-e>span{position:absolute}.rk-e>svg{width:100%;height:100%;padding:12%}
  /* ช่องไอเทม */
  .rk-slot{position:relative;display:grid;place-items:center;border:0;border-radius:3px;background:radial-gradient(circle at 50% 40%,var(--rc,#2a1a10),#0e0805 85%),#0e0805;box-shadow:0 0 0 1.5px var(--rb,#5f4022),0 0 0 2.5px #120a05,inset 0 0 6px #000b}
  .rk-well{background:linear-gradient(#1f130c,#120b07);box-shadow:0 0 0 1px var(--rk-line),inset 0 0 12px #000c;border-radius:3px}
  /* โครงหน้าต่าง: .rk-win เต็มจอ (ฉากมืด) > .rk-f กรอบไม้ > หัว + เนื้อหาเลื่อนได้ · จอคอมขยายทั้งกรอบด้วย zoom */
  .rk-win{position:fixed;inset:0;margin:0;color:var(--rk-ink);background:#0b0604b8;pointer-events:auto;font:600 14px/1.5 var(--rk-font);-webkit-tap-highlight-color:transparent}
  .rk-f{position:absolute;inset:34px 0 40px;margin:auto;display:flex;flex-direction:column;width:min(812px,calc(100% - 48px));height:min(430px,100%);padding:13px 14px 14px;isolation:isolate}
  .rk-f::before{content:"";position:absolute;z-index:-1;inset:0;border:36px solid transparent;border-image:${url("frame")} 112/36px/5px stretch;background:${url("wood")} center/330px border-box;filter:drop-shadow(0 5px 9px #000a);pointer-events:none}
  .narrow>.rk-f{width:min(640px,calc(100% - 48px))}
  body.rpg-touch .rk-f{inset:calc(30px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px),env(safe-area-inset-left,0px)) max(9px,calc(env(safe-area-inset-bottom,0px) - 8px));width:auto;height:auto}
  @media(min-width:1090px) and (min-height:620px){.rk-f{zoom:1.29}}
  .rk-h{flex:none;display:flex;justify-content:flex-end;min-height:8px;padding-right:38px}
  .rk-title{position:absolute;z-index:4;left:50%;top:-31px;transform:translateX(-50%);min-width:230px;height:44px;padding:0 62px;background:${url("plaque")} center/100% 100%;text-align:center;white-space:nowrap;font:400 18px/49px var(--rk-disp);color:var(--rk-hi);text-shadow:0 2px 0 #2d0905,0 0 4px #2d0905;pointer-events:none}
  .rk-close{position:absolute;z-index:5;top:-26px;right:-13px;width:46px;height:46px;min-width:46px;padding:0;border:0;background:${url("close")} center/100% 100%;color:var(--rk-hi);font-size:16px;display:grid;place-items:center;cursor:pointer;touch-action:manipulation}
  .rk-close:active{transform:scale(.94)}
  .rk-side{font-size:15px;line-height:22px;padding-bottom:6px;color:#fff3cf;font-variant-numeric:tabular-nums}.rk-side:empty{display:none}
  .rk-note{position:absolute;z-index:6;left:50%;bottom:-7px;transform:translateX(-50%);max-width:min(560px,86%);width:max-content;padding:5px 16px;background:#120b07f2;box-shadow:0 0 0 1px #c98f45,0 3px 8px #000a;border-radius:3px;color:var(--rk-hi);text-align:center;pointer-events:none}.rk-note:empty{display:none}
  .rk-body{flex:1;min-height:0;padding:2px}
  .rk-scroll{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#8a5c2d #0000}
  .rk-rule{height:1px;margin:3px 0 8px;background:linear-gradient(90deg,#0000,#c88f4c,#0000)}
  /* ปุ่มออก ตัวหมุนตอนโหลด และกล่องยืนยันระหว่างเล่น */
  body.rpg-playing #rpg-stage{background:#150d05}
  body.rpg-playing #rpg-exit.btn{left:calc(env(safe-area-inset-left,0px) + 16px);top:calc(env(safe-area-inset-top,0px) + 16px)}
  body.rpg-playing #rpg-exit.btn,body.rpg-playing #rpg-exit.btn:hover{position:absolute;background:none;color:var(--rk-ink)}
  body.rpg-playing #rpg-loading .spinner{width:44px;height:44px;border:4px solid #5a4326;border-top-color:#ffe9a8}
  body.rpg-playing dialog.dialog{color:var(--rk-ink);border:22px solid transparent;border-image:${url("frame")} 112/34px/4px stretch;background:${url("wood")} center/330px border-box;border-radius:0;box-shadow:none;font-family:var(--rk-font)}
  body.rpg-playing dialog.dialog :is(.dialog-body,.dialog-foot,.dialog-head){background:transparent;border-color:#8a5c2d66}
  body.rpg-playing dialog.dialog::backdrop{background:#0b0604b8}
  body.rpg-playing dialog.dialog button{min-height:44px}
  :is(.rk-win,#rpg-hud) button:focus-visible,:is(.rk-btn,#rpg-exit):focus-visible{outline:2px solid #fff;outline-offset:2px}
  @media(prefers-reduced-motion:reduce){.rk-win *{transition:none!important;animation:none!important}}`;
  document.head.appendChild(Object.assign(document.createElement("style"), { textContent: CSS }));
  if (document.fonts && document.fonts.load) document.fonts.load("16px Chonburi", "กA").catch(() => {}); // ข้อความบนแคนวาส (ชื่อท่า ชื่อเขต) ไม่ทำให้เบราว์เซอร์โหลดฟอนต์เอง

  const L = (d, w) => `<g fill="none" stroke="currentColor" stroke-width="${w || 1.9}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
  const GLYPH = {
 quest:'<path fill-rule="evenodd" d="M12 1 3 5.500h2V19h2v3h2v-3h6v3h2v-3h2V5.500h2zM8 8h8v1.800H8zm0 3.500h8v1.800H8zm0 3.500h5v1.800H8z"/>',
 view:'<path fill-rule="evenodd" d="M12 5c5 0 8.500 3.300 10.500 7-2 3.700-5.500 7-10.500 7S3.500 15.700 1.500 12C3.500 8.300 7 5 12 5zm0 2.700a4.300 4.300 0 1 0 0 8.600 4.300 4.300 0 0 0 0-8.600z"/><circle cx="12" cy="12" r="2"/>',
 music:'<path d="M8 4.500 20 2v14.200a3.300 3.300 0 1 1-2.300-3.100V7L10.300 8.500v10.200A3.300 3.300 0 1 1 8 15.600z"/>',
 sfx:'<path d="M2 8.500h4.500L12.500 3.500v17L6.500 15.500H2z"/>'+L('<path d="M15.500 8.500c1.600 2 1.600 5 0 7M18.500 5.500c3.200 3.600 3.200 9.400 0 13"/>',2),
 shake:'<path d="M8 3h8v18H8z"/>'+L('<path d="M4.500 7v10M1.700 9.500v5M19.500 7v10M22.300 9.500v5"/>',2),
 exit:'<path fill-rule="evenodd" d="M3 22V8c0-3.500 3-6 7-6s7 2.500 7 6v2.500h-2.500V8c0-2-1.800-3.500-4.500-3.500S5.500 6 5.500 8v11.500h9V17H17v5z"/><path d="m18.500 9.500 5 4.200-5 4.200v-3H10v-2.400h8.500z"/>',
 lock:'<path d="M7 10V7.500a5 5 0 0 1 10 0V10h1.500v11h-13V10zm2.300 0h5.400V7.500a2.700 2.700 0 0 0-5.400 0z"/>',
 sun:'<circle cx="12" cy="12" r="5"/>'+L('<path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300 19 19M19 5l-1.700 1.700M6.700 17.300 5 19"/>',2.200),
 x:L('<path d="M5 5l14 14M19 5 5 19"/>',4),
 more:'<circle cx="5" cy="12" r="2.400"/><circle cx="12" cy="12" r="2.400"/><circle cx="19" cy="12" r="2.400"/>',
 menu:L('<path d="M3 6h18M3 12h18M3 18h18"/>',2.800),
 plus:L('<path d="M12 4v16M4 12h16"/>',3.200),
 minus:L('<path d="M4 12h16"/>',3.200),
 medal:'<path d="M7 1h4l1 4 1-4h4l-3 8.300a7 7 0 1 1-4 0z"/><path fill="#5a100a" d="m12 11.500 1.300 2.800 3 .3-2.200 2 .6 3-2.700-1.500-2.700 1.500.6-3-2.200-2 3-.3z"/>',
 talk:'<path d="M3 4h18v12h-9l-5 5v-5H3z"/>',
 star:'<path d="m12 1.800 3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z"/>',
 spark:'<path d="M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11 7-1 10-4 11-11z"/>',
 reset:L('<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400"/><path d="M20 2.500v5h-5"/>',2.800),
 check:'<path d="m3.500 12.500 6 6L21 6l-2.600-2.400-9 9.800-3.500-3.500z"/>',
 warn:'<path fill-rule="evenodd" d="M12 2 23 21H1zm-1.300 6.500.4 6h1.800l.4-6zM12 16a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800z"/>',
  };
  // ธาตุ: [สี, รูปทรงทึบ] อ่านออกที่ 15px
  const ELEM = {
   earth:["#d9a05b",'<path d="M8.300 5 1 20h5.200L10 5zM11.400 5 8.700 20h6.600L12.600 5zM14 5l3.800 15H23L15.700 5z"/>'],
   water:["#5cc8ff",'<path d="M12 1.500c4 5.200 7.500 8.800 7.500 13.200a7.500 7.500 0 0 1-15 0C4.500 10.300 8 6.700 12 1.500z"/>'],
   wind:["#a5ecd0",L('<path d="M2 8.500h12.500a3.200 3.200 0 1 0-3.200-3.200M2 13h17a2.800 2.800 0 1 1-2.800 2.800M2 17.500h8a2.300 2.300 0 1 1-2.300 2.300"/>',2.600)],
   fire:["#ff8a4c",'<path fill-rule="evenodd" d="M13 1c1 5 8 7.500 8 14 0 5-4 8-9 8s-9-3-9-8c0-3 1.500-5 3.500-7 0 2 .5 3.500 2 4.500C8 8 11 5.500 13 1zm-.5 12c-1.500 2-3 2.800-3 4.800A2.600 2.600 0 0 0 12 20.500a2.600 2.600 0 0 0 2.700-2.700c0-2-1.200-3-2.200-4.800z"/>'],
   lightning:["#ffe14d",'<path d="M14.500 1 4 14h6.500L8 23 20 9.500h-7z"/>'],
   rock:["#cdbba6",'<path d="M8 3h7l1.500 5.500L8 11zM6.500 4 1.500 13l5-1.500zM17 4l5.500 9-4.500-4zM7.500 13l9.500-3 5 5.500-3.500 5.500H11zM6 13.500l-4 1.700L5 21h4z"/>'],
   dark:["#b794ff",'<path d="M15.500 1.800A10.300 10.300 0 1 0 22.200 16 8.700 8.700 0 0 1 15.500 1.800z"/>'],
   light:["#fff1a8",'<path d="M12 .5 14.300 9.700 23.500 12l-9.200 2.300L12 23.500l-2.300-9.200L.5 12l9.200-2.300z"/><path d="m4 4 4.500 3L7 8.500zM20 4l-3 4.500L15.500 7zM4 20l3-4.500L8.500 17zM20 20l-4.500-3 1.500-1.500z"/>'],
   machine:["#a9c2d6",L('<circle cx="12" cy="12" r="5.600"/>',3.600)+L('<path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M19.400 4.600l-2.100 2.100M6.700 17.300l-2.100 2.100"/>',3.600)],
   wood:["#86db72",'<path d="M21.500 2.500C10 2 3 7 3 14.500c0 1.500.3 2.800.9 4L13 9.500 5.300 20.200C15 23 22.500 15 21.500 2.500z"/><path d="M5.500 18 3 23H.8L4 17z"/>'],
  };
  const elem = (e) => { const s = document.createElement("span"), [color, d] = ELEM[e]; s.innerHTML = `<svg viewBox="0 0 24 24" class="rk-gl" fill="currentColor">${d}</svg>`; s.firstChild.style.color = color; s.firstChild.dataset.elem = e; return s.firstChild; };
  const glyph = (k) => `<svg viewBox="0 0 24 24" class="rk-gl" fill="currentColor" aria-hidden="true">${GLYPH[k] || ""}</svg>`;

  // อีโมจิในข้อความของเกม → ภาพในชุดนี้
  const EMOJI = { "💰": "g-u_gold", "🔒": "g-u_lock", "👑": "g-u_boss", "🎁": "g-u_chest", "📜": "g-u_quest", "📋": "g-u_quest", "☀": "g-u_sun", "🌙": "g-u_moon", "🌧": "g-u_rain", "⛈": "g-u_rain", "🔄": "@reset", "🛏": "g-u_moon", "🔱": "n-school", "🔨": "n-forge", "🔥": "ye-fire", "❄": "ye-cold", "🧊": "ye-cold", "⚡": "ye-light", "☠": "i-r_poison",
    "🧪": "i-hpp", "❤": "i-hpp", "💙": "i-mpp", "🎒": "n-bag", "🌟": "n-skills", "🌳": "n-path", "💎": "n-yant", "🗺": "n-scroll", "🧭": "n-map", "🧺": "n-items", "🛒": "n-shop", "⚒": "n-forge", "🎭": "n-char", "⚔": "i-atk",
    "💧": "g-mt_naga", "🦷": "g-mt_kumbhan", "🦴": "g-mt_pret", "🕸": "g-mt_hera", "🐾": "g-mt_kochasi", "💀": "g-mt_soul", "💠": "g-mt_crystal", "🔮": "g-mt_core", "⭐": "@star", "⚠": "@warn", "✅": "@check", "💚": "i-lotus", "💪": "i-lion", "🌪": "ye-wind", "💨": "i-roll", "👥": "n-char", "🏆": "@medal", "🎯": "i-a_focus", "🛡": "sc-wall", "💬": "@talk", "🏅": "@medal" };
  const PICT = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\uFE0F\u200D\p{Extended_Pictographic}\p{Emoji_Modifier}]*/gu, KEEP = /^[▫▪◆◇★☆✦✧●○©®™↔↕▶◀✓]/u;
  // ภาพของกลุ่มอีโมจิ (ตัวท้ายที่มีภาพ) · ไม่มีภาพ = อีโมจิเดิม
  const pic = (t) => { const l = (String(t).match(PICT) || []).filter((x) => !KEEP.test(x)); return l.map((x) => EMOJI[x.replace(/\uFE0F/g, "")]).filter(Boolean).pop() || l[0] || null; };
  const plain = (t) => String(t).replace(/^[^\p{L}\p{N}]+/u, ""); // ตัดไอคอนหน้าข้อความ
  function rich(text, map) {
    const f = document.createDocumentFragment(); let at = 0; text = String(text);
    for (const m of text.matchAll(PICT)) {
      if (KEEP.test(m[0])) continue;
      if (m.index > at) f.append(text.slice(at, m.index));
      at = m.index + m[0].length;
      const key = m[0].replace(/\uFE0F/g, ""), pic = (map && map[key]) || EMOJI[key], s = document.createElement("span"); s.className = pic ? "rk-e" : "rk-x"; s.setAttribute("aria-hidden", "true");
      if (pic && pic[0] === "@") { s.innerHTML = glyph(pic.slice(1)); s.appendChild(document.createElement("span")).textContent = m[0]; } else if (pic) { s.style.backgroundImage = url(pic); s.appendChild(document.createElement("span")).textContent = m[0]; } else s.textContent = m[0];
      const num = /^\s?[\d,.]+/.exec(text.slice(at)); // เลขที่ตามไอคอน (ราคา) ไม่ตกคนละบรรทัด
      if (num) { at += num[0].length; const w = document.createElement("span"); w.className = "rk-nb"; w.append(s, num[0]); f.append(w); } else f.append(s);
    }
    f.append(text.slice(at)); return f;
  }
  const el = (tag, cls, kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (kids != null) e.append(...[].concat(kids)); return e; };
  const img = (name, size, cls) => { const i = new Image(); i.src = DIR + name + ".webp"; i.alt = ""; i.draggable = false; i.className = "rk-ic " + (cls || ""); if (size) i.style.width = i.style.height = size + "px"; return i; };
  const svg = (k) => { const s = el("span"); s.innerHTML = glyph(k); return s.firstChild; };
  // เหรียญ: art = ชื่อภาพ (i-*, n-*, sc-*) หรือ "@ชื่อเส้น" · tone = red|teal|ind (พื้นของไอคอนเส้น)
  function med(art, tone, size, zoom) {
    const i = el("i"), m = el("span", "rk-med " + (tone ? "rk-" + tone : ""), i); m.setAttribute("aria-hidden", "true");
    if (size) { m.style.setProperty("--d", size + "px"); if (size > 90) m.classList.add("big"); }
    if (zoom) m.style.setProperty("--z", zoom + "%");
    setArt(m, art); return m;
  }
  function setArt(m, art) { const i = m.firstChild; if (art[0] === "@") { i.style.backgroundImage = ""; i.innerHTML = glyph(art.slice(1)); } else { i.textContent = ""; i.style.backgroundImage = url(art); } }
  // ภาพหน้า/ครึ่งตัวตามอาชีพ (face_*, bust_*)
  const look = (cls) => (cls === "mage" ? "es" : cls === "knight" || !cls ? "ar" : "ev");
  // หน้าต่าง: คืนชิ้นส่วนให้ผู้เรียกเติมเอง · setTitle ตัดอีโมจินำหน้าออก
  function frame(cls, title, closeLabel, onClose) {
    const win = el("div", "rk-win " + cls), name = el("strong", "rk-title"), side = el("span", "rk-side"), note = el("span", "rk-note"), body = el("div", "rk-body rk-scroll"), close = closeBtn(closeLabel, onClose);
    note.setAttribute("aria-live", "polite"); win.setAttribute("role", "dialog"); body.dataset.s = "body";
    win.append(el("div", "rk-f", [el("header", "rk-h", [name, side, note, close]), body]));
    const setTitle = (t) => { name.textContent = plain(t); win.setAttribute("aria-label", plain(t)); }; setTitle(title);
    return { win, side, note, body, close, setTitle };
  }
  // วาดเนื้อหาใหม่โดยไม่เสียตำแหน่งเลื่อนของทุกช่องที่มี data-s
  function keepScroll(root_, redraw) {
    const at = {}; root_.querySelectorAll("[data-s]").forEach((e) => { at[e.dataset.s] = e.scrollTop; });
    redraw(); root_.querySelectorAll("[data-s]").forEach((e) => { e.scrollTop = at[e.dataset.s] || 0; });
  }
  function closeBtn(label, run) { const b = el("button", "rk-close", svg("x")); b.type = "button"; b.setAttribute("aria-label", label); b.onclick = run; return b; }

  root.RpgSkin = { url, glyph, svg, elem, plain, pic, rich, el, img, med, setArt, look, closeBtn, frame, keepScroll };
})(window);
