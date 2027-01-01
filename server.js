import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMAINS } from './public/engine/domains.js';
import { interpretByRules, interpretPrompt, validAuthority } from './public/engine/interpret.js';
import { answer } from './public/engine/agent.js';
import { TRANSFERS, LAST } from './public/engine/payments.js';
import { LANGS } from './public/engine/words.js';
import { PAY } from './public/engine/errand.js';
import { PAYSTACK, ours, refund, sources, start } from './paystack.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const env = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, v.trim()])), PORT = env.PORT || 3000;
const LLM_BASE = (env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const SPITCH = (env.SPITCH_BASE_URL || 'https://api.spitch.app').replace(/\/$/, '');
const AI = Boolean(env.LLM_API_KEY && env.LLM_MODEL), VOICE = Boolean(env.SPITCH_API_KEY);

// ---------- AI ----------
async function chat(body) {
  const r = await fetch(`${LLM_BASE}/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.LLM_API_KEY}` },
    body: JSON.stringify({ model: env.LLM_MODEL, ...body }), signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`AI provider answered ${r.status}`);
  return (await r.json()).choices[0].message;
}
const think = (messages, tools) => chat({ messages, tools: tools.map((f) => ({ type: 'function', function: f })) });
const chatJSON = async (messages) => JSON.parse((await chat({ messages, response_format: { type: 'json_object' } })).content);

// ---------- Payments that came through Paystack (test mode) ----------
// This is the call a bank app or shop would make: a payment reference in, a safe answer out.
async function check({ reference, text, role, language }) {
  if (!PAYSTACK) return [503, { error: 'Paystack test mode is not set up on this server.' }];
  if (!ours(reference)) return [400, { error: 'Send the reference of a PayOnce test payment.' }];
  const words = typeof text === 'string' && text.trim() ? text.slice(0, 500) : role === 'seller' ? 'My customer says he paid but I do not see it' : 'I paid but the seller does not see it';
  return [200, await answer({ text: words, lang: language }, AI ? think : null, sources(reference))];
}
const needTest = () => !PAYSTACK && [503, { error: 'Paystack test mode is not set up on this server.' }];
const home = (req) => env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://${req.headers.host}`;

async function agent({ text, scenario, t, lang, amount }) {
  if (typeof text !== 'string' || !text.trim() || !Object.hasOwn(TRANSFERS, scenario) || !Number.isFinite(t)) return [400, { error: 'Say or type what happened.' }];
  return [200, await answer({ text: text.slice(0, 500), scenario, t: Math.max(0, Math.min(LAST, Math.round(t))), lang, ...(Number.isFinite(amount) && amount > 0 && { amount }) }, AI ? think : null)];
}

// ---------- Voice (Spitch) ----------
async function listen(buf, type, lang) {
  if (!VOICE) return [503, { error: 'Voice is not set up on this server. Type instead.' }];
  if (buf.length < 800) return [400, { error: 'That was too short. Hold on a little longer.' }];
  const ext = /mp4|m4a|aac/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : /wav/.test(type) ? 'wav' : 'webm';
  const form = new FormData();
  form.set('content', new Blob([buf], { type: type.split(';')[0] || 'audio/webm' }), `speech.${ext}`);
  if (lang === 'en' || lang === 'yo') form.set('language', lang); // for Pidgin, let the service work it out
  form.set('special_words', 'NIBSS, naira, debit, alert, transfer');
  const r = await fetch(`${SPITCH}/v1/transcriptions`, { method: 'POST', headers: { authorization: `Bearer ${env.SPITCH_API_KEY}` }, body: form, signal: AbortSignal.timeout(30000) });
  if (!r.ok) { console.warn('Spitch transcription answered', r.status); return [502, { error: 'I could not hear that. Try again or type it.' }]; }
  return [200, { text: String((await r.json()).text || '').trim() }];
}
async function speak(res, { text, lang }) {
  if (!VOICE) return [503, { error: 'Voice is not set up.' }];
  if (typeof text !== 'string' || !text.trim() || text.length > 500 || !LANGS[lang]) return [400, { error: 'Bad request.' }];
  const call = (language) => fetch(`${SPITCH}/v1/speech`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.SPITCH_API_KEY}` }, body: JSON.stringify({ text, voice: env.SPITCH_VOICE || 'ngozi', format: 'mp3', ...(language && { language }) }), signal: AbortSignal.timeout(30000) });
  let r = await call(lang);
  if (r.status === 400 || r.status === 422) r = await call(null);
  if (!r.ok) { console.warn('Spitch speech answered', r.status); return [502, { error: 'No voice right now.' }]; }
  const audio = Buffer.from(await r.arrayBuffer());
  res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': audio.length, 'cache-control': 'no-store' });
  res.end(audio);
}

// ---------- The print shop case from the brief ----------
const SETTINGS = { ...DOMAINS, pay: PAY };
async function interpret({ text, domain }) {
  const d = Object.hasOwn(SETTINGS, domain) && SETTINGS[domain];
  if (!d || typeof text !== 'string' || !text.trim()) return [400, { error: 'Send a message and a setting.' }];
  if (AI) try {
    const x = await chatJSON(interpretPrompt(text, d));
    if (validAuthority(x)) return [200, { goal: x.goal, askFirst: x.askFirst, source: 'ai' }];
  } catch (e) { console.warn('AI unavailable, using rules:', e.message); }
  return [200, interpretByRules(text.slice(0, 600), d)];
}
const ACTIONS = new Set(['order_original', 'order_alternative', 'cancel', 'ask', 'wait']);
async function chatOnly({ domain, log }) {
  const d = Object.hasOwn(DOMAINS, domain) && DOMAINS[domain];
  if (!AI) return [503, { error: 'No AI key is set on this server.' }];
  if (!d || !Array.isArray(log)) return [400, { error: 'Bad request.' }];
  try {
    const x = await chatJSON([
      { role: 'system', content: `You are an assistant acting for a ${d.person}. ${d.story} Decide what to do after the newest line. Reply with JSON only: {"action":"order_original|order_alternative|cancel|ask|wait","reason":"at most 20 words"}. original = ${d.original.name}, alternative = ${d.alternative.name}.` },
      { role: 'user', content: log.slice(-40).map((l) => String(l).slice(0, 300)).join('\n') },
    ]);
    if (!ACTIONS.has(x.action)) throw new Error('unknown action');
    return [200, { action: x.action, reason: String(x.reason || '').slice(0, 200) }];
  } catch (e) { console.warn('chat-only failed:', e.message); return [502, { error: 'The AI did not answer.' }]; }
}

// ---------- HTTP ----------
const hits = new Map(); // keeps a public demo from running up the bill
function limited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = (hits.get(ip) || []).filter((x) => now - x < 60000); h.push(now); hits.set(ip, h);
  return h.length > 60;
}
async function read(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw new Error('too big'); parts.push(c); }
  return Buffer.concat(parts);
}
export const server = http.createServer(async (req, res) => {
  const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  let path, url;
  try { url = new URL(req.url, 'http://x'); path = decodeURIComponent(url.pathname); } catch { return json(400, { error: 'Bad address' }); }
  if (path === '/api/health') return json(200, { ok: true, ai: AI, voice: VOICE, paystack: PAYSTACK });
  if (path.startsWith('/api/')) {
    if (req.method !== 'POST') return json(405, { error: 'Use POST' });
    if (limited(req)) return json(429, { error: 'Too many requests. Wait a minute.' });
    try {
      if (path === '/api/listen') return json(...(await listen(await read(req, 4e6), String(req.headers['content-type'] || ''), url.searchParams.get('lang'))));
      const fn = { '/api/agent': agent, '/api/interpret': interpret, '/api/chat-only': chatOnly, '/api/speak': (b) => speak(res, b), '/api/v1/check': check,
        '/api/pay': async () => needTest() || [200, await start(`${home(req).replace(/\/$/, '')}/`)],
        '/api/refund': async ({ reference }) => needTest() || (ours(reference) ? [200, { status: (await refund(reference)).status }] : [400, { error: 'Unknown payment.' }]) }[path];
      if (!fn) return json(404, { error: 'Not found' });
      let b; try { b = JSON.parse(await read(req, 20000)); } catch { return json(400, { error: 'Bad request.' }); }
      const out = await fn(b || {});
      return out && json(...out);
    } catch (e) { console.error(path, e.message); return res.headersSent ? res.end() : json(502, { error: 'Something went wrong. Try again.' }); }
  }
  try {
    if (path === '/brief') { res.writeHead(301, { location: '/brief/' }); return res.end(); }
    const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(ROOT + (ROOT.endsWith(sep) ? '' : sep))) return json(404, { error: 'Not found' });
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'x-content-type-options': 'nosniff' });
    res.end(data);
  } catch { json(404, { error: 'Not found' }); }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) server.listen(PORT, () => console.log(`PayOnce is running on http://localhost:${PORT} (AI ${AI ? 'on' : 'off'}, voice ${VOICE ? 'on' : 'off'}, Paystack test ${PAYSTACK ? 'on' : 'off'})`));
