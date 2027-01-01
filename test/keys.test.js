import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
// Stand-ins for Google's Gemini and YarnGPT.
let seen = [], geminiDown = false, busy = '', say = { wants: 'reverse', askFirst: false, reply: 'No wahala Tola. I don tell your bank make dem return am.' };
const fake = http.createServer((q, s) => { const p = []; q.on('data', (c) => p.push(c)); q.on('end', () => {
  const body = Buffer.concat(p).toString('latin1'); seen.push({ url: q.url, h: q.headers, body });
  if (q.url === '/api/v1/streaming/conversation') { s.setHeader('content-type', 'audio/mpeg'); return s.end('YARN'); }
  s.setHeader('content-type', 'application/json');
  if (q.url === '/api/v1/voices') return s.end('{"voices":[{"name":"umar"},{"name":"idera","default":true}]}');
  if (busy && q.url.includes(busy)) { s.statusCode = 503; return s.end('{}'); }
  if (q.url === '/api/v1/asr') return s.end('{"job_id":"j1","status":"queued"}');
  if (q.url === '/api/v1/asr/j1') return s.end('{"status":"completed","transcript":"abeg reverse am"}');
  if (q.url.startsWith('/g/')) {
    if (geminiDown) { s.statusCode = 429; return s.end('{}'); }
    const b = JSON.parse(Buffer.concat(p).toString()), wav = b.contents[0].parts.some((x) => x.inlineData);
    return s.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: wav ? 'I want to reverse it' : JSON.stringify(say) }] } }] }));
  }
  const b = JSON.parse(Buffer.concat(p).toString()), audio = Array.isArray(b.messages[0].content);
  s.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content: audio ? 'I want to reverse it' : '```json\n' + JSON.stringify(say) + '\n```' } }] }));
}); });
await new Promise((r) => fake.listen(0, r)); const f = `http://127.0.0.1:${fake.address().port}`;
Object.assign(process.env, { GEMINI_API_KEY: 'g1', GEMINI_BASE_URL: `${f}/g`, YARNGPT_API_KEY: 'y1', YARNGPT_BASE_URL: f, LLM_API_KEY: 'b1', LLM_MODEL: 'backup', LLM_BASE_URL: `${f}/b`, SPITCH_API_KEY: '', PAYSTACK_SECRET_KEY: '' });
const { server } = await import('../server.js'); await new Promise((r) => server.listen(0, r)); const base = `http://127.0.0.1:${server.address().port}`;
const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
test.after(() => { server.close(); fake.close(); });
const body = { name: 'Iya Bose Stores', bank: 'GTBank', account: '0123456789', amount: 15000, scenario: 'stuck' };

test('another website can use the API', async () => {
  const r = await fetch(`${base}/api/transfers`, { method: 'OPTIONS' }); assert.equal(r.status, 204); assert.equal(r.headers.get('access-control-allow-origin'), '*'); assert.match(r.headers.get('access-control-allow-headers'), /content-type/);
  const h = await (await fetch(`${base}/api/health`)).json(); assert.deepEqual([h.ai, h.voice, h.ears], [true, 'yarngpt', 'gemini']);
});
test('a whole talk: Gemini understands, and a second brain steps in', async () => {
  const v = await (await post('/api/transfers', body)).json(); let r = await (await post(`/api/transfers/${v.id}/say`, { text: 'Abeg reverse am', lang: 'pcm' })).json();
  assert.equal(r.understood, 'reverse'); assert.equal(r.by, 'ai'); assert.equal(r.reply, say.reply); assert.equal(seen.at(-1).h['x-goog-api-key'], 'g1'); assert.equal(seen.at(-1).h.authorization, undefined); assert.match(seen.at(-1).url, /gemini-3\.8-flash:generateContent$/); assert.equal(JSON.parse(seen.at(-1).body).contents[0].role, 'user');
  geminiDown = true; r = await (await post(`/api/transfers/${v.id}/say`, { text: 'hello', lang: 'pcm' })).json(); assert.equal(r.by, 'ai'); assert.equal(seen.at(-1).h.authorization, 'Bearer b1'); geminiDown = false;
});
test('when one Gemini model is busy, the next one answers', async () => {
  busy = 'gemini-3.8-flash'; const v = await (await post('/api/transfers', body)).json(), r = await (await post(`/api/transfers/${v.id}/say`, { text: 'Abeg reverse am', lang: 'pcm' })).json(); busy = '';
  assert.equal(r.by, 'ai'); assert.match(seen.at(-1).url, /gemini-3\.5-flash-lite/);
});
test('the built-in demo talks through the same brain', async () => {
  const r = await (await post('/api/talk', { text: 'reverse it', lang: 'en', to: { name: 'Iya Bose Stores', short: 'Iya Bose', bank: 'GTBank' }, amount: 15000, scenario: 'stuck', t: 60, told: [], history: [] })).json(); assert.equal(r.reply, say.reply); assert.match(r.sound, /^[a-f0-9]{24}$/);
});
test('the print order talks through the same brain, in the customer\'s colours', async () => {
  const keep = say, ask = { print: true, text: 'make it white if you can', lang: 'en', model: 'box', price: 3400, case: 'queued', first: 'red', t: 20, told: [], history: [] };
  say = { wants: 'switch', askFirst: false, reply: 'Okay Tola. I will change it to red only if white has not started.' }; let r = await (await post('/api/talk', ask)).json(); assert.equal(r.reply, 'Okay Tola. I will change it to white only if red has not started.'); assert.equal(r.wants, 'switch');
  say = { wants: 'switch', askFirst: false, reply: 'Done, I have ordered red for you.' }; r = await (await post('/api/talk', ask)).json(); assert.equal(r.source, 'guard'); assert.match(r.reply, /only if red has not started/); say = keep;
});
test('YarnGPT speaks, and the same sentence is bought once', async () => {
  seen = []; for (let i = 0; i < 2; i++) { const r = await post('/api/speak', { text: 'Your ₦15,000 dey road', lang: 'pcm' }); assert.equal(await r.text(), 'YARN'); }
  seen = seen.filter((x) => x.url.endsWith('/conversation') && x.body.includes('dey road')); assert.equal(seen.length, 1); assert.equal(JSON.parse(seen[0].body).voice, 'idera'); assert.equal(JSON.parse(Buffer.from(seen[0].body, 'latin1')).text, 'Your 15,000 naira dey road');
});
test('a sentence can be played while it is being made', async () => {
  const { sound } = await (await post('/api/voice', { text: 'How far Tola, na PayOnce be this.' })).json(); const r = await fetch(`${base}/api/sound/${sound}`); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.equal(await r.text(), 'YARN');
  assert.equal((await fetch(`${base}/api/sound/nope`)).status, 404);
});
test('listening works with a WAV, and falls back for other recordings', async () => {
  const send = (b, t) => fetch(`${base}/api/listen?lang=en`, { method: 'POST', headers: { 'content-type': t }, body: b }).then((r) => r.json());
  assert.deepEqual(await send(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(2000, 1)]), 'audio/wav'), { text: 'I want to reverse it' });
  assert.deepEqual(await send(Buffer.alloc(2000, 1), 'audio/webm'), { text: 'abeg reverse am' });
});
test('the key check page reports each key', async () => { const c = await (await fetch(`${base}/api/check`)).json(); assert.match(c['AI, gemini'], /^working/); assert.match(c.Voice, /^working, YarnGPT/); assert.match(c.Paystack, /no key/); });
