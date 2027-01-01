// Talking to the server, speaking and listening.
// The copy on GitHub Pages has no server of its own, so it uses the live one.
const HOME = location.hostname.endsWith('github.io') ? 'https://payonce-kb4c.onrender.com/' : import.meta.url;
export const api = (path) => new URL(`api/${path}`, HOME);
export const post = (path, body) => fetch(api(path), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
let voiced = false, ears = false;
export const has = { paystack: false, ai: false, voice: false };
export const meter = { on: () => {} }; // how loud the person is, 0 to 1
export const ready = fetch(api('health')).then((r) => r.json()).then((h) => { voiced = h.voice || ''; has.voice = !!h.voice; has.ai = !!h.ai; ears = !!h.ears; has.paystack = h.paystack === true && HOME === import.meta.url; }).catch(() => {});

export async function talkTo(body) {
  try { const r = await post('talk', body); return r.ok ? await r.json() : null; } catch { return null; }
}
const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext; let ctx;
const sound = () => { try { ctx ||= new Ctx(); ctx.resume(); return ctx; } catch { return null; } };

// ---------- Speaking ----------
const player = new Audio(), made = new Map(); let turn = 0, done = () => {};
export function hush() { turn++; player.pause(); globalThis.speechSynthesis?.cancel(); done('cut'); }
// Phones only allow sound that starts from a tap, so wake everything on the first one.
addEventListener('pointerdown', () => { sound(); player.muted = true; player.play().catch(() => {}).finally(() => { player.muted = false; }); }, { once: true });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// Gets a sentence ready early, so it can start the moment it is needed.
const fast = () => voiced === 'yarngpt';
export function prepare(text, lang) {
  const key = `${lang}|${text}`; if (!voiced || made.has(key)) return made.get(key);
  const p = (async () => {
    const r = await post(fast() ? 'voice' : 'speak', { text, lang }); if (!r.ok) throw 0;
    return fast() ? api(`sound/${(await r.json()).sound}`).href : URL.createObjectURL(await r.blob());
  })(); made.set(key, p); p.catch(() => made.delete(key)); return p;
}
export const gotSound = (text, lang, id) => id && made.set(`${lang}|${text}`, Promise.resolve(api(`sound/${id}`).href));
// Settles when the sentence is over: 'ended', 'cut' (something else took over) or 'silent' (no voice; shown long enough to read).
// begun() runs at the first sound, so the words on screen keep time with the voice.
export async function say(text, lang, begun = () => {}) {
  hush(); const mine = turn, phone = globalThis.speechSynthesis && lang !== 'yo', over = () => mine !== turn;
  const play = (start) => new Promise((ok) => { done = ok; setTimeout(() => ok('ended'), 6000 + text.length * 140); start(ok); });
  if (voiced) try {
    const late = pause(phone ? 5000 : 15000).then(() => { throw 0; }), src = await Promise.race([prepare(text, lang), late]); if (over()) return 'cut';
    const end = play((ok) => { player.onended = () => ok('ended'); player.onerror = () => ok('ended'); });
    player.src = src; await Promise.race([player.play(), late]); if (over()) return 'cut';
    begun(); return await end;
  } catch { if (over()) return 'cut'; player.pause(); made.delete(`${lang}|${text}`); }
  // The phone's own voice reads English and roughly manages Pidgin. It would mangle Yoruba.
  if (phone) {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-NG'; u.rate = 1;
    const r = await play((ok) => { u.onstart = begun; u.onend = () => ok('ended'); u.onerror = () => ok('silent'); speechSynthesis.speak(u); });
    if (r !== 'silent' || over()) return over() ? 'cut' : r;
  }
  begun(); await pause(Math.min(8000, 1200 + text.length * 45));
  return over() ? 'cut' : 'silent';
}

// ---------- Ringing ----------
let bell = null;
export function ring() {
  quiet(); const beat = () => {
    navigator.vibrate?.([400, 200, 400]); const c = sound(); if (!c) return;
    for (const [at, f] of [[0, 660], [.18, 880], [.36, 660], [.54, 880]]) { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .17); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .18); }
  };
  beat(); bell = setInterval(beat, 2000);
}
export function quiet() { clearInterval(bell); bell = null; navigator.vibrate?.(0); }

export function chime(good = true) {
  const c = sound(); if (!c) return;
  (good ? [660, 990] : [330, 262]).forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .13; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.14, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .36); });
}

// ---------- Listening ----------
let stopRec = null;
export function unlisten() { const s = stopRec; stopRec = null; s?.(); }
// Listens for one thing said, and stops by itself when the person goes quiet.
// Settles with { text } or { fail: 'missed' | 'blocked' | 'cut' }.
export function listen(lang) {
  unlisten();
  const Native = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!ears) return Native ? native(Native) : Promise.resolve({ fail: 'blocked' });
  return navigator.mediaDevices && globalThis.MediaRecorder ? record(lang) : Promise.resolve({ fail: 'blocked' });
}
const native = (Native) => new Promise((ok) => {
  const r = new Native(); let out = { fail: 'missed' }; r.lang = 'en-NG';
  const mine = stopRec = () => { ok({ fail: 'cut' }); r.abort(); };
  r.onresult = (e) => { out = { text: e.results[0][0].transcript }; };
  r.onerror = (e) => { if (/not-allowed|service|audio-capture/.test(e.error)) out = { fail: 'blocked' }; };
  r.onend = () => { if (stopRec === mine) stopRec = null; ok(out); };
  try { r.start(); } catch { ok({ fail: 'blocked' }); }
});
async function record(lang) {
  let cut = false; const mine = stopRec = () => { cut = true; rec?.state === 'recording' && rec.stop(); }; let rec, stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { return { fail: cut ? 'cut' : 'blocked' }; }
  const end = () => stream.getTracks().forEach((t) => t.stop());
  if (cut) { end(); return { fail: 'cut' }; }
  const bits = []; let spoke = false; rec = new MediaRecorder(stream); rec.ondataavailable = (e) => bits.push(e.data);
  const c = sound(), a = c?.createAnalyser(), src = c?.createMediaStreamSource(stream), began = Date.now(); let last = began, floor = 1; src?.connect(a);
  const buf = a && new Float32Array(a.fftSize);
  const watch = setInterval(() => {
    const at = Date.now(); let v = 1;
    if (a) { a.getFloatTimeDomainData(buf); v = Math.sqrt(buf.reduce((n, x) => n + x * x, 0) / buf.length); }
    floor = Math.min(floor, Math.max(v, .002)); meter.on(a ? Math.min(1, v * 9) : .3); if (v > Math.max(.012, floor * 3)) { spoke = true; last = at; }
    if ((spoke && at - last > 850) || (!spoke && at - began > 7000) || at - began > 20000) rec.state === 'recording' && rec.stop();
  }, 100);
  await new Promise((ok) => { rec.onstop = ok; rec.start(); });
  clearInterval(watch); meter.on(0); src?.disconnect(); end(); if (stopRec === mine) stopRec = null;
  if (cut) return { fail: 'cut' }; if (!spoke) return { fail: 'missed' };
  try { const wav = await toWav(new Blob(bits, { type: rec.mimeType })); const r = await fetch(`${api('listen')}?lang=${lang || ''}`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: wav }); const j = await r.json(); return r.ok && j.text ? { text: j.text } : { fail: 'missed' }; } catch { return { fail: 'missed' }; }
}
// Every phone records differently. A small mono WAV is understood everywhere.
async function toWav(blob) {
  const a = await sound().decodeAudioData(await blob.arrayBuffer()), rate = 16000, o = new OfflineAudioContext(1, Math.ceil(a.duration * rate), rate), s = o.createBufferSource();
  s.buffer = a; s.connect(o.destination); s.start(); const d = (await o.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), w = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, d.length * 2, true);
  d.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true)); return new Blob([v], { type: 'audio/wav' });
}
