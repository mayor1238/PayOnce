import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// One stand-in for both the AI provider and Spitch.
let ai = [], seen = [];
const fake = http.createServer((q, s) => {
  const parts = []; q.on('data', (c) => parts.push(c)); q.on('end', () => {
    const body = Buffer.concat(parts).toString('latin1'); seen.push({ url: q.url, auth: q.headers.authorization, body });
    if (q.url.endsWith('/speech')) { if (JSON.parse(body).language === 'pcm') { s.statusCode = 400; return s.end('{}'); } s.setHeader('content-type', 'audio/mpeg'); return s.end('MP3'); }
    s.setHeader('content-type', 'application/json');
    if (q.url.endsWith('/transcriptions')) return s.end(JSON.stringify({ request_id: '1', text: ' I don send 15k ' }));
    s.end(JSON.stringify({ choices: [{ message: ai.shift() }] }));
  });
});
await new Promise((r) => fake.listen(0, r));
const fb = `http://127.0.0.1:${fake.address().port}`;
Object.assign(process.env, { LLM_API_KEY: 'k1', LLM_MODEL: 'm', LLM_BASE_URL: fb, SPITCH_API_KEY: 'k2', SPITCH_BASE_URL: fb });
const { server } = await import('../server.js');
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
const post = (p, b) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) });
test.after(() => { server.close(); fake.close(); });

test('agent endpoint runs tool calls through the provider', async () => {
  ai = [{ role: 'assistant', content: null, tool_calls: [{ id: 'a', type: 'function', function: { name: 'understand', arguments: '{"role":"buyer","amount":15000,"language":"yo"}' } }] }, { role: 'assistant', content: 'Ó ti dé.' }];
  const r = await (await post('/api/agent', { text: 'x', scenario: 'late', t: 60 })).json();
  assert.equal(r.verdict, 'received'); assert.equal(r.source, 'ai'); assert.equal(r.who.language, 'yo');
});
test('listening forwards the audio as a file', async () => {
  const r = await fetch(`${base}/api/listen?lang=pcm`, { method: 'POST', headers: { 'content-type': 'audio/webm;codecs=opus' }, body: Buffer.alloc(2000, 1) });
  assert.deepEqual(await r.json(), { text: 'I don send 15k' });
  const sent = seen.at(-1); assert.equal(sent.auth, 'Bearer k2'); assert.match(sent.body, /name="content"; filename="speech.webm"/); assert.doesNotMatch(sent.body, /name="language"/);
});
test('speaking retries without a language the service refuses', async () => {
  const r = await post('/api/speak', { text: 'No send am again.', lang: 'pcm' });
  assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.equal(await r.text(), 'MP3');
});
test('bad input is refused and private files stay private', async () => {
  assert.equal((await post('/api/agent', { text: 'x', scenario: '__proto__', t: 1 })).status, 400);
  assert.equal((await post('/api/agent', { text: '', scenario: 'late', t: 1 })).status, 400);
  for (const p of ['/', '/brief/', '/lab/']) assert.equal((await fetch(base + p)).status, 200);
  for (const p of ['/..%2fserver.js', '/%2e%2e/package.json', '/.env', '/%']) assert.ok((await fetch(base + p)).status >= 400);
});
