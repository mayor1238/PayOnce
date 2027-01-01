// Shared by both screens: talking to the server, speaking and listening.
export const api = (path) => new URL(`api/${path}`, import.meta.url);
export const post = (path, body) => fetch(api(path), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
let spitch = false;
export const has = { paystack: false };
export const ready = fetch(api('health')).then((r) => r.json()).then((h) => { spitch = h.voice === true; has.paystack = h.paystack === true; }).catch(() => {});

export async function askServer(body, fallback) {
  try { const r = await post('agent', body); if (!r.ok) throw 0; return await r.json(); } catch { return fallback(body); }
}

// ---------- Speaking ----------
export const voice = { on: () => {} }; // told true while speaking, false when quiet
const player = new Audio(), made = new Map(); let turn = 0;
export function hush() { turn++; player.pause(); globalThis.speechSynthesis?.cancel(); voice.on(false); }
// Phones only allow sound that starts from a tap, so wake the player on the first one.
addEventListener('pointerdown', () => { player.muted = true; player.play().catch(() => {}).finally(() => { player.muted = false; }); }, { once: true });
export async function say(text, lang) {
  hush(); const mine = turn;
  if (spitch) try {
    const key = `${lang}|${text}`;
    if (!made.has(key)) { const r = await post('speak', { text, lang }); if (!r.ok) throw 0; made.set(key, URL.createObjectURL(await r.blob())); }
    if (mine !== turn) return true;
    player.onended = () => voice.on(false); player.src = made.get(key); await player.play(); voice.on(true); return true;
  } catch { if (mine !== turn) return true; }
  // The phone's own voice reads English and roughly manages Pidgin. It would mangle Yoruba.
  if (!globalThis.speechSynthesis || lang === 'yo') return false;
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-NG'; u.rate = .9; u.onstart = () => mine === turn && voice.on(true); u.onend = () => mine === turn && voice.on(false); speechSynthesis.speak(u); return true;
}

// ---------- Listening ----------
let rec = null;
// Calls back with: on(), off(), heard(text), fail(reason) where reason is blocked | missed | none
export async function listen(lang, cb) {
  if (rec) { rec.stop(); return; }
  hush();
  const Native = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!spitch && Native) {
    const r = new Native(); let got = ''; r.lang = 'en-NG'; rec = r;
    let bad = 'missed';
    r.onresult = (e) => { got = e.results[0][0].transcript; };
    r.onerror = (e) => { bad = e.error === 'not-allowed' ? 'blocked' : 'missed'; };
    r.onend = () => { rec = null; cb.off(); got ? cb.heard(got) : cb.fail(bad); };
    try { r.start(); cb.on(); } catch { rec = null; cb.fail('none'); }
    return;
  }
  if (!spitch || !navigator.mediaDevices || !globalThis.MediaRecorder) return cb.fail('none');
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return cb.fail('blocked'); }
  const bits = [], m = rec = new MediaRecorder(stream), stop = setTimeout(() => m.state === 'recording' && m.stop(), 20000);
  m.ondataavailable = (e) => bits.push(e.data);
  m.onstop = async () => {
    clearTimeout(stop); rec = null; stream.getTracks().forEach((t) => t.stop()); cb.off();
    const type = m.mimeType || 'audio/webm';
    try { const r = await fetch(`${api('listen')}?lang=${lang || ''}`, { method: 'POST', headers: { 'content-type': type }, body: new Blob(bits, { type }) }); const j = await r.json(); r.ok && j.text ? cb.heard(j.text) : cb.fail('missed'); } catch { cb.fail('missed'); }
  };
  m.start(); cb.on();
}
