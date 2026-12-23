// functions/api/_middleware.js ตัวจริงใน Node: คำขอเขียนจากเว็บอื่น (Origin ไม่ตรง) ถูกปฏิเสธที่ด่านกลางทุก endpoint แม้มี JWT ที่ถูกต้อง
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const SITE = 'https://site.example';
const env = { ACCESS_AUD: 'aud-test', TEAM_DOMAIN: 'team.example', OWNER_EMAIL: 'owner@example.com' };
const b64 = (x) => Buffer.from(x).toString('base64url');

/* ตัด export ออกแล้วรัน (ตัวโหลดของ Playwright อ่าน .js ใต้ repo เป็น CommonJS — เหมือน hf.spec.js) · fetch = ใบรับรองของ Access ตัวหลอก */
async function setup() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'functions/api/_middleware.js'), 'utf8');
  expect(src).toContain('export async function onRequest(');
  const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const pair = await crypto.subtle.generateKey({ ...alg, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' };
  const body = b64(JSON.stringify({ alg: 'RS256', kid: 'k1' })) + '.' + b64(JSON.stringify({
    aud: [env.ACCESS_AUD], iss: 'https://' + env.TEAM_DOMAIN, email: env.OWNER_EMAIL, exp: Math.floor(Date.now() / 1000) + 600,
  }));
  const jwt = body + '.' + b64(await crypto.subtle.sign(alg.name, pair.privateKey, Buffer.from(body)));
  const onRequest = new Function('fetch', src.replace(/^export /gm, '') + '\nreturn onRequest;')(async () => Response.json({ keys: [jwk] }));
  return async (method, origin, signedIn = true) => {
    const headers = {};
    if (origin) headers.Origin = origin;
    if (signedIn) headers.Cookie = 'CF_Authorization=' + jwt;
    let reached = false;
    const res = await onRequest({
      request: new Request(SITE + '/api/sync', { method, headers }), env, data: {},
      next: async () => { reached = true; return new Response('ok'); },
    });
    return [res.status, reached];
  };
}

test('คำขอเขียนจากเว็บอื่นถูกปฏิเสธก่อนถึง endpoint · จากหน้าเราเองและ GET ผ่านตามเดิม', async () => {
  const call = await setup();
  for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const o of ['https://evil.example', 'http://site.example', 'https://site.example.evil.example', 'null']) {
      expect(await call(m, o), m + ' ' + o).toEqual([403, false]);
    }
    expect(await call(m, SITE), m).toEqual([200, true]);
    expect(await call(m, null), m + ' ไม่มี Origin').toEqual([200, true]);
    expect(await call(m, null, false), m + ' ไม่มี JWT').toEqual([401, false]);
  }
  expect(await call('GET', null)).toEqual([200, true]);
});
