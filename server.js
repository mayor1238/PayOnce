import http from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMAINS } from './public/engine/domains.js';
import { interpretByRules, interpretPrompt, validAuthority } from './public/engine/interpret.js';
import { answer } from './public/engine/agent.js';
import { TRANSFERS, LAST } from './public/engine/payments.js';
import { LANGS } from './public/engine/words.js';
import { PAY } from './public/engine/errand.js';
import { replay } from './public/engine/talk.js';
import { converse, conversePrint, okLang } from './brain.js';
import * as P from './public/engine/printjob.js';
import { live } from './live.js';
import { PAYSTACK, ours, refund, sources, start } from './paystack.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const env = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, v.trim()])), PORT = env.PORT || 3000;
const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta', YARN = (env.YARNGPT_BASE_URL || 'https://api.yarngpt.ai').replace(/\/$/, '');
// Brains, in the order they are tried. If one is busy or out of credit, the next answers.
const BRAINS = [
  env.GEMINI_API_KEY && { name: 'gemini', google: true, base: (env.GEMINI_BASE_URL || GOOGLE).replace(/\/$/, ''), key: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || 'gemini-3.8-flash', hears: true },
  env.LLM_API_KEY && env.LLM_MODEL && { name: env.LLM_MODEL, base: (env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''), key: env.LLM_API_KEY, model: env.LLM_MODEL, hears: false },
  env.MISTRAL_API_KEY && { name: 'mistral', base: 'https://api.mistral.ai/v1', key: env.MISTRAL_API_KEY, model: env.MISTRAL_MODEL || 'mistral-small-latest' },
].filter(Boolean);
const SPITCH = (env.SPITCH_BASE_URL || 'https://api.spitch.app').replace(/\/$/, '');
const AI = BRAINS.length > 0, VOICE = env.YARNGPT_API_KEY ? 'yarngpt' : env.SPITCH_API_KEY ? 'spitch' : '';
const EAR = BRAINS.find((b) => b.hears), EARS = EAR ? 'gemini' : env.SPITCH_API_KEY ? 'spitch' : env.YARNGPT_API_KEY ? 'yarngpt' : '';

// ---------- AI ----------
// Google's own API. Its newer keys (they start with AQ.) are refused on the OpenAI-style address.
async function askGoogle(b, { messages, response_format }, ms) {
  const parts = (c) => (Array.isArray(c) ? c.map((p) => (p.input_audio ? { inlineData: { mimeType: 'audio/wav', data: p.input_audio.data } } : { text: p.text })) : [{ text: String(c) }]);
  const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n'), contents = messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: parts(m.content) }));
  if (contents[0]?.role === 'model') contents.unshift({ role: 'user', parts: [{ text: '(Tola picks up the call)' }] });
  const ask = (model, think) => fetch(`${b.base}/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': b.key }, signal: AbortSignal.timeout(ms),
    body: JSON.stringify({ contents, ...(sys && { systemInstruction: { parts: [{ text: sys }] } }), generationConfig: { ...(response_format && { responseMimeType: 'application/json' }), ...(think && { thinkingConfig: { thinkingLevel: 'low' } }) } }),
  });
  // Free models get busy or slow. If one fails, or has not answered in 2.5 seconds, the next starts too, and the first answer wins.
  const list = [...new Set([b.good, b.model, 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'].filter(Boolean))];
  const r = await new Promise((ok, no) => {
    let next = 0, open = 0, why = '', won = false, timer; const end = setTimeout(() => { won = true; clearTimeout(timer); no(new Error(why || 'gemini took too long')); }, ms);
    const go = async () => {
      clearTimeout(timer); if (won || next >= list.length) return; const model = list[next++]; open++; timer = setTimeout(go, 2500);
      try {
        let q = await ask(model, true); if (q.status === 400) q = await ask(model, false); // a model without thinking levels
        if (won) return; if (q.ok) { won = true; clearTimeout(timer); clearTimeout(end); b.good = model; return ok(q); }
        why = `gemini answered ${q.status}`; console.warn(model, q.status); if (q.status === 401 || q.status === 403) next = list.length;
      } catch { why ||= 'gemini took too long'; }
      open--; if (won) return; if (next < list.length) go(); else if (!open) { won = true; clearTimeout(timer); clearTimeout(end); no(new Error(why)); }
    }; go();
  });
  const text = ((await r.json()).candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  if (!text) throw new Error('gemini answered 200 with no words'); return { role: 'assistant', content: text };
}
async function askOne(b, body, ms) {
  if (b.google) return askGoogle(b, body, ms);
  const r = await fetch(`${b.base}/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${b.key}` },
    body: JSON.stringify({ model: b.model, ...b.more, ...body }), signal: AbortSignal.timeout(ms),
  });
  if (!r.ok) throw new Error(`${b.name} answered ${r.status}`);
  return (await r.json()).choices[0].message;
}
async function chat(body, ms = 12000) {
  let why; for (const b of BRAINS.filter((k) => !(k.google && body.tools))) try { return await askOne(b, body, ms); } catch (e) { why = e; console.warn('AI:', e.message); }
  throw why || new Error('no AI key');
}
const think = (messages, tools) => chat({ messages, tools: tools.map((f) => ({ type: 'function', function: f })) });
const asJSON = (s) => JSON.parse(String(s).replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
const chatJSON = async (messages) => asJSON((await chat({ messages, response_format: { type: 'json_object' } })).content);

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

// The built-in demo keeps its own transfer, so it sends what was said and when, and the server works it out again.
const GOOD = ['switch', 'keep', 'stop', 'reverse', 'yes'];
async function talkPrint({ text, lang, history, model, price, t, told, first, case: c }) {
  if (typeof text !== 'string' || !text.trim() || !Object.hasOwn(P.PRINTS, c) || !Number.isFinite(t) || !(price > 0)) return [400, { error: 'Bad request.' }];
  const upTo = (n) => Math.max(0, Math.min(600, Math.round(Number(n) || 0)));
  const x = P.replay({ model: String(model || 'part').replace(/[<>\n\r"]/g, ' ').slice(0, 40), price, case: c, start: 50700, t: upTo(t), told: (Array.isArray(told) ? told : []).slice(-20).filter((m) => GOOD.includes(m?.wants)).map((m) => ({ t: Math.min(upTo(m.t), upTo(t)), wants: m.wants, askFirst: m.askFirst === true })) });
  const hue = { first: first === 'red' ? 'red' : 'white' }, heard = (Array.isArray(history) ? history : []).slice(-10).map((m) => ({ who: m?.who, text: P.flip(hue, String(m?.text || '')) }));
  const out = await conversePrint(x, { text: P.flip(hue, text.slice(0, 400)), lang: okLang(lang), history: heard }, AI ? chatJSON : null); out.reply = P.flip(hue, out.reply);
  return [200, { ...out, ...(out.reply && VOICE === 'yarngpt' && { sound: startSound(out.reply) }) }];
}
async function talkTo({ text, lang, history, to, amount, scenario, t, told }) {
  if (typeof text !== 'string' || !text.trim() || !Object.hasOwn(TRANSFERS, scenario) || !Number.isFinite(t) || !(amount > 0) || !to?.name || !to.bank || !to.short) return [400, { error: 'Bad request.' }];
  const cap = (s) => String(s).replace(/[<>\n\r]/g, ' ').slice(0, 60), upTo = (n) => Math.max(0, Math.min(LAST, Math.round(Number(n) || 0)));
  const x = replay({ to: { name: cap(to.name), short: cap(to.short), bank: cap(to.bank) }, amount, scenario, start: 50700, t: upTo(t), told: (Array.isArray(told) ? told : []).slice(-20).filter((m) => GOOD.includes(m?.wants)).map((m) => ({ t: upTo(m.t), wants: m.wants, askFirst: m.askFirst === true })) });
  const out = await converse(x, { text: text.slice(0, 400), lang: okLang(lang), history: Array.isArray(history) ? history : [] }, AI ? chatJSON : null);
  return [200, { ...out, ...(out.reply && VOICE === 'yarngpt' && { sound: startSound(out.reply) }) }];
}
async function agent({ text, scenario, t, lang, amount }) {
  if (typeof text !== 'string' || !text.trim() || !Object.hasOwn(TRANSFERS, scenario) || !Number.isFinite(t)) return [400, { error: 'Say or type what happened.' }];
  return [200, await answer({ text: text.slice(0, 500), scenario, t: Math.max(0, Math.min(LAST, Math.round(t))), lang, ...(Number.isFinite(amount) && amount > 0 && { amount }) }, AI ? think : null)];
}

// ---------- Voice (Spitch) ----------
async function listen(buf, type, lang) {
  if (!EARS) return [503, { error: 'Listening is not set up on this server. Type instead.' }];
  if (buf.length < 800) return [400, { error: 'That was too short. Hold on a little longer.' }];
  const wav = buf.subarray(0, 4).toString('latin1') === 'RIFF';
  if (EAR && wav) try {
    const m = await askOne(EAR, { messages: [{ role: 'user', content: [
      { type: 'text', text: `Write down exactly what this person says. They are Nigerian, on a call about a bank transfer, and may speak Nigerian English, Pidgin, Yorùbá, Igbo or Hausa, or mix them${LANGS[lang] ? `. Most likely ${LANGS[lang]}` : ''}. Likely words: NIBSS, OPay, GTBank, naira, alert, debit, reverse. Reply with their words only, no translation. If nobody speaks, reply [none].` },
      { type: 'input_audio', input_audio: { data: buf.toString('base64'), format: 'wav' } }] }] }, 15000);
    const text = String(m.content || '').trim().replace(/^["“]|["”]$/g, '');
    return text && !/\[none\]/i.test(text) ? [200, { text: text.slice(0, 400) }] : [422, { error: 'I did not hear anything.' }];
  } catch (e) { console.warn('Listening:', e.message); }
  if (!env.SPITCH_API_KEY) return env.YARNGPT_API_KEY ? yarnListen(buf, type) : [502, { error: 'I could not hear that. Try again or type it.' }];
  const ext = /mp4|m4a|aac/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : /wav/.test(type) ? 'wav' : 'webm';
  const form = new FormData();
  form.set('content', new Blob([buf], { type: type.split(';')[0] || 'audio/webm' }), `speech.${ext}`);
  if (lang === 'en' || lang === 'yo') form.set('language', lang); // for Pidgin, let the service work it out
  form.set('special_words', 'NIBSS, naira, debit, alert, transfer');
  const r = await fetch(`${SPITCH}/v1/transcriptions`, { method: 'POST', headers: { authorization: `Bearer ${env.SPITCH_API_KEY}` }, body: form, signal: AbortSignal.timeout(30000) });
  if (!r.ok) { console.warn('Spitch transcription answered', r.status); return [502, { error: 'I could not hear that. Try again or type it.' }]; }
  return [200, { text: String((await r.json()).text || '').trim() }];
}
async function yarnListen(buf, type) {
  const auth = { authorization: `Bearer ${env.YARNGPT_API_KEY}` }, form = new FormData(), sorry = [502, { error: 'I could not hear that. Try again or type it.' }];
  form.set('file', new Blob([buf], { type: type.split(';')[0] || 'audio/webm' }), `speech.${/wav/.test(type) ? 'wav' : /mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm'}`);
  const r = await fetch(`${YARN}/api/v1/asr`, { method: 'POST', headers: { ...auth, 'idempotency-key': randomUUID() }, body: form, signal: AbortSignal.timeout(20000) });
  if (!r.ok) { console.warn('YarnGPT listening answered', r.status); return sorry; }
  const { job_id } = await r.json();
  for (let i = 0; i < 20; i++) {
    await new Promise((k) => setTimeout(k, 700));
    const j = await fetch(`${YARN}/api/v1/asr/${encodeURIComponent(job_id)}`, { headers: auth, signal: AbortSignal.timeout(8000) }).then((q) => q.json()).catch(() => ({}));
    if (j.status === 'failed') return sorry;
    if (j.status === 'completed') { const t = j.transcript?.text ?? j.transcript ?? j.text; return typeof t === 'string' && t.trim() ? [200, { text: t.trim().slice(0, 400) }] : [422, { error: 'I did not hear anything.' }]; }
  }
  return sorry;
}
let voiceName = env.YARNGPT_VOICE || '';
async function pickVoice() { // YarnGPT wants a voice by name, and its list can change
  if (voiceName) return voiceName;
  const j = await fetch(`${YARN}/api/v1/voices`, { headers: { authorization: `Bearer ${env.YARNGPT_API_KEY}` }, signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
  const list = [j, j?.voices, j?.data, j?.items, j?.data?.voices].find(Array.isArray) || [], name = (v) => (typeof v === 'string' ? v : v?.name || v?.id);
  return (voiceName = name(list.find((v) => v?.default) || list[0]) || 'idera');
}
// A sentence starts playing while the rest is still being made, and the same sentence is paid for once.
const sounds = new Map(), aloud = (t) => t.trim().replace(/₦\s?([\d,]+)/g, '$1 naira');
function startSound(words) {
  const text = aloud(words), id = createHash('sha1').update(text).digest('hex').slice(0, 24);
  if (sounds.has(id)) return id;
  const s = { bits: [], over: false, bad: null, began: Date.now(), first: 0, tell: new Set() }, shout = () => { for (const f of s.tell) f(); };
  if (sounds.size > 200) sounds.delete(sounds.keys().next().value); sounds.set(id, s);
  (async () => {
    const r = await fetch(`${YARN}/api/v1/streaming/conversation`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.YARNGPT_API_KEY}`, 'idempotency-key': randomUUID() }, body: JSON.stringify({ text, voice: await pickVoice(), output_format: 'mp3' }), signal: AbortSignal.timeout(40000) });
    if (!r.ok) { const e = (await r.json().catch(() => ({}))).error || {}; throw new Error(`YarnGPT answered ${r.status} ${[e.code, e.message].filter(Boolean).join(' ').slice(0, 300)}`); }
    for await (const c of r.body) { s.first ||= Date.now() - s.began; s.bits.push(Buffer.from(c)); shout(); }
  })().catch((e) => { s.bad = e; sounds.delete(id); console.warn(e.message); }).finally(() => { s.over = true; shout(); });
  return id;
}
async function playSound(res, id) {
  const s = sounds.get(id); if (!s) return [404, { error: 'No such sound.' }];
  const more = (n) => new Promise((ok) => { const f = () => { if (s.bits.length > n || s.over) { s.tell.delete(f); ok(); } }; s.tell.add(f); f(); });
  await more(0); if (!s.bits.length) return [502, { error: 'No voice right now.' }];
  res.writeHead(200, { 'content-type': 'audio/mpeg', 'cache-control': 'no-store', ...(s.over && !s.bad && { 'content-length': s.bits.reduce((n, b) => n + b.length, 0) }) });
  for (let n = 0; !res.destroyed; ) { while (n < s.bits.length) res.write(s.bits[n++]); if (s.over) break; await more(n); }
  res.end();
}
async function yarnSpeak(text) {
  const s = sounds.get(startSound(text)); await new Promise((ok) => { const f = () => s.over && ok(); s.tell.add(f); f(); });
  if (s.bad) throw s.bad; return Buffer.concat(s.bits);
}
async function speak(res, { text, lang }) {
  const send = (a) => { res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': a.length, 'cache-control': 'no-store' }); res.end(a); };
  if (env.YARNGPT_API_KEY && typeof text === 'string' && text.trim() && text.length <= 500) try { return send(await yarnSpeak(text)); } catch (e) { console.warn(e.message); if (!env.SPITCH_API_KEY) return [502, { error: 'No voice right now.' }]; }
  if (!VOICE) return [503, { error: 'Voice is not set up.' }];
  if (typeof text !== 'string' || !text.trim() || text.length > 500 || !LANGS[lang]) return [400, { error: 'Bad request.' }];
  const call = (language) => fetch(`${SPITCH}/v1/speech`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.SPITCH_API_KEY}` }, body: JSON.stringify({ text, voice: env.SPITCH_VOICE || 'ngozi', format: 'mp3', ...(language && { language }) }), signal: AbortSignal.timeout(30000) });
  let r = await call(lang);
  if (r.status === 400 || r.status === 422) r = await call(null);
  if (!r.ok) { console.warn('Spitch speech answered', r.status); return [502, { error: 'No voice right now.' }]; }
  send(Buffer.from(await r.arrayBuffer()));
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

// Are the keys really working? Open /api/check in a browser. Checked at most once a minute.
let checked = { at: 0 };
async function checkKeys() {
  if (Date.now() - checked.at < 60000) return [200, checked.result];
  checked = { at: Date.now(), result: { note: 'Still checking. Refresh in a few seconds.' } };
  const tryIt = async (fn) => { try { return await fn(); } catch (e) { const code = (e.message.match(/answered (\d+)/) || [])[1]; return `NOT working: ${code ? e.message : 'no answer'}. ${{ 400: 'Key or model name not accepted.', 401: 'Key not accepted. Copy it again, or make a new one.', 402: 'No credit left.', 403: 'This key is not allowed to do this.', 429: 'Too many requests or free limit reached. Wait, or use another key.', 503: 'Too busy right now. Your key is fine. Try again in a minute.' }[code] || ''}`; } }, out = {};
  for (const b of BRAINS) out[`AI, ${b.name}`] = await tryIt(async () => { const t = Date.now(), m = await askOne(b, { messages: [{ role: 'user', content: 'Greet Tola in Nigerian Pidgin in five words.' }] }, 15000); return `working in ${Date.now() - t} ms${b.good ? ` with ${b.good}` : ''}. It said: ${String(m.content).slice(0, 120)}`; });
  if (!AI) out.AI = 'no key yet. Add GEMINI_API_KEY.';
  out.Voice = env.YARNGPT_API_KEY ? await tryIt(async () => { const w = 'How far Tola, na PayOnce dey call you.'; await yarnSpeak(w); const q = sounds.get(startSound(w)); return `working, YarnGPT, voice ${voiceName}. First sound after ${q.first} ms`; }) : VOICE ? 'Spitch key is set' : 'no key yet. Add YARNGPT_API_KEY. Until then the phone’s own voice speaks.';
  out.Listening = EARS || 'the browser’s own listening'; out.Paystack = PAYSTACK ? 'test key is set' : 'no key yet. Add PAYSTACK_SECRET_KEY.';
  checked.result = out; return [200, out];
}

// ---------- HTTP ----------
const hits = new Map(); // keeps a public demo from running up the bill
function limited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), now = Date.now();
  if (hits.size > 5000) hits.clear();
  const h = (hits.get(ip) || []).filter((x) => now - x < 60000); h.push(now); hits.set(ip, h);
  return h.length > 120;
}
async function read(req, max) {
  const parts = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > max) throw new Error('too big'); parts.push(c); }
  return Buffer.concat(parts);
}
export const server = http.createServer(async (req, res) => {
  const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  let path, url;
  // Open to other front ends. There are no cookies or accounts here to protect.
  res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', 'content-type'); res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-max-age': '86400' }); return res.end(); }
  try { url = new URL(req.url, 'http://x'); path = decodeURIComponent(url.pathname); } catch { return json(400, { error: 'Bad address' }); }
  if (path === '/api/health') return json(200, { ok: true, ai: AI, voice: VOICE, ears: EARS, paystack: PAYSTACK, version: 4 });
  if (path.startsWith('/api/')) {
    if (path === '/api/check') return limited(req) ? json(429, { error: 'Wait a minute.' }) : json(...(await checkKeys()));
    if (path.startsWith('/api/sound/') && req.method === 'GET') { const out = await playSound(res, path.slice(11)); return out && json(...out); }
    if (path.startsWith('/api/transfers')) {
      if (req.method === 'POST' && limited(req)) return json(429, { error: 'Too many requests. Wait a minute.' });
      try { const b = req.method === 'POST' ? JSON.parse(await read(req, 20000)) : {}; return json(...(await live(req.method, path, b || {}, url.searchParams, AI ? chatJSON : null))); } catch (e) { console.error(path, e.message); return json(400, { error: 'Bad request.' }); }
    }
    if (req.method !== 'POST') return json(405, { error: 'Use POST' });
    if (limited(req)) return json(429, { error: 'Too many requests. Wait a minute.' });
    try {
      if (path === '/api/listen') return json(...(await listen(await read(req, 4e6), String(req.headers['content-type'] || ''), url.searchParams.get('lang'))));
      const fn = { '/api/agent': agent, '/api/talk': (b) => (b.print ? talkPrint(b) : talkTo(b)), '/api/voice': async ({ text }) => (VOICE !== 'yarngpt' ? [503, { error: 'Voice is not set up.' }] : typeof text !== 'string' || !text.trim() || text.length > 500 ? [400, { error: 'Bad request.' }] : [200, { sound: startSound(text) }]), '/api/interpret': interpret, '/api/chat-only': chatOnly, '/api/speak': (b) => speak(res, b), '/api/v1/check': check,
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
