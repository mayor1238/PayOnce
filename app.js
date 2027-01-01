// The app people actually use: pictures, big buttons, spoken answers. No typing.
import { AMOUNT, TRANSFERS, LAST, clock, naira } from './engine/payments.js';
import { answer } from './engine/agent.js';
import { Errand, PAY, CLOSES } from './engine/errand.js';
import { interpretByRules } from './engine/interpret.js';
import { LANGS, SAY } from './engine/words.js';
import { askServer, has, hush, listen, post, ready, say } from './voice.js';

const $ = (id) => document.getElementById(id);
const S = { screen: 'lang', lang: 'en', role: 'buyer', scenario: 'stuck', t: 60, run: 0, r: null, watching: false, live: false, ref: null };
const TIME = clock(0).slice(0, 5);

// Needs a check by fluent Yoruba and Pidgin speakers, like engine/words.js.
const T = {
  en: { proof: 'What I checked', payNow: 'Pay now', shop: 'PayOnce test shop', who: 'What happened?', buyer: 'I sent money', seller: 'I’m waiting for money', talk: 'Or just tell me', hearing: 'I’m listening…', which: 'Is it this one?', to: `To Iya Bose Stores, ${TIME}`, from: `From Tunde, ${TIME}`, yes: 'Yes, check it', look: 'Let me check for you', a: 'Buyer’s bank', b: 'In between', c: 'Seller’s bank', watch: 'Tell me when it changes', watching: 'I’m watching it. I’ll tell you.', bank: 'Call my bank', show: 'Start again', missed: 'I didn’t hear you. Tap a picture instead.', blocked: 'I can’t use the microphone. Tap a picture instead.', bankDemo: 'In the real app, this calls your bank.',
    h: { received: ['It has landed', 'Give the goods'], pending: ['Wait. Don’t pay again', 'Wait. Keep the goods'], unknown: ['Don’t pay again', 'Keep the goods'], failed: ['Wait for your refund', 'Don’t give the goods'], reversed: ['You can pay again', 'Ask them to pay again'], declined: ['It was refused', 'Don’t give the goods'], unfinished: ['Finish this payment', 'Keep the goods'], ask: ['Which payment?', 'Which payment?'] } },
  pcm: { proof: 'Wetin I check', payNow: 'Pay now', shop: 'PayOnce test shop', who: 'Wetin happen?', buyer: 'I send money', seller: 'I dey wait for money', talk: 'Or just tell me', hearing: 'I dey hear you…', which: 'Na this one?', to: `To Iya Bose Stores, ${TIME}`, from: `From Tunde, ${TIME}`, yes: 'Yes, check am', look: 'Make I check am for you', a: 'Buyer bank', b: 'For road', c: 'Seller bank', watch: 'Tell me when e change', watching: 'I dey watch am. I go tell you.', bank: 'Call my bank', show: 'Start again', missed: 'I no hear you. Press picture.', blocked: 'I no fit use the microphone. Press picture.', bankDemo: 'For the real app, e go call your bank.',
    h: { received: ['E don enter', 'Give the goods'], pending: ['Wait. No pay again', 'Wait. Hold the goods'], unknown: ['No pay again', 'Hold the goods'], failed: ['Wait for your refund', 'No give the goods'], reversed: ['You fit pay again', 'Make dem pay again'], declined: ['Dem refuse am', 'No give the goods'], unfinished: ['Finish this payment', 'Hold the goods'], ask: ['Which payment?', 'Which payment?'] } },
  yo: { proof: 'Ohun tí mo yẹ̀ wò', payNow: 'San án báyìí', shop: 'PayOnce test shop', who: 'Kí ló ṣẹlẹ̀?', buyer: 'Mo fi owó ránṣẹ́', seller: 'Mo ń retí owó', talk: 'Tàbí kí o sọ fún mi', hearing: 'Mo ń gbọ́ ẹ…', which: 'Ṣé èyí ni?', to: `Sí Iya Bose Stores, ${TIME}`, from: `Láti ọ̀dọ̀ Tunde, ${TIME}`, yes: 'Bẹ́ẹ̀ ni, yẹ̀ ẹ́ wò', look: 'Jẹ́ kí n yẹ̀ ẹ́ wò fún ẹ', a: 'Báńkì oníbàárà', b: 'Lójú ọ̀nà', c: 'Báńkì ọlọ́jà', watch: 'Sọ fún mi tó bá yí padà', watching: 'Mo ń ṣọ́ ọ. Màá sọ fún ẹ.', bank: 'Pe báńkì mi', show: 'Bẹ̀rẹ̀ lẹ́ẹ̀kan sí i', missed: 'Mi ò gbọ́ ẹ. Tẹ àwòrán kan.', blocked: 'Mi ò lè lo gbohùngbohùn. Tẹ àwòrán kan.', bankDemo: 'Nínú áàpù gidi, èyí máa pe báńkì rẹ.',
    h: { received: ['Ó ti wọlé', 'Gbé ọjà fún wọn'], pending: ['Dúró. Má tún san án', 'Dúró. Má gbé ọjà sílẹ̀'], unknown: ['Má tún san án', 'Má gbé ọjà sílẹ̀'], failed: ['Dúró de owó rẹ', 'Má gbé ọjà sílẹ̀'], reversed: ['O lè tún san án', 'Kí wọ́n tún san án'], declined: ['Wọn kò gbà á', 'Má gbé ọjà sílẹ̀'], unfinished: ['Parí sísan owó yìí', 'Má gbé ọjà sílẹ̀'], ask: ['Owó wo ni?', 'Owó wo ni?'] } },
};
const L = () => T[S.lang];

// The change of mind. Same review needed for Pidgin and Yoruba.
const shut = clock(CLOSES).slice(0, 5);
const M = {
  en: { turn: 'I’ve changed my mind', ask: 'What should I do?', sw: 'Send to her OPay instead', keep: 'Leave it', stop: 'Stop everything', once: 'Paid once: ₦15,000', yes: 'Yes, send it', got: 'You said',
    wait: ['Not sent yet', `I’ll send to OPay only if the first money comes back. The shop closes at ${shut}.`], waitKeep: ['Leaving it', 'I’m watching the first payment.'], sending: ['Sending to OPay', 'The first money came back, so this is safe.'], sent: ['Sent to OPay', 'The first money came back first. You paid only once.'], left: ['It landed. I left it', 'The first money reached her, so I sent nothing to OPay.'], stopped: ['Stopped', 'I won’t send anything new. I can’t pull back money already sent.'], tell: ['Your money is back', 'I sent nothing. You can pay again when you want.'], confirm: ['Send to OPay now?', 'Your money is back. You asked me to check with you first.'], closed: ['The shop is closing', 'Nobody can confirm the first payment. I did not send twice. She may not have been paid, so call your bank.'], unclear: ['What should I do?', 'I didn’t understand. I have sent nothing. Tap a picture.'] },
  pcm: { turn: 'I don change my mind', ask: 'Wetin make I do?', sw: 'Send am to her OPay', keep: 'Leave am', stop: 'Stop everything', once: 'You pay once: ₦15,000', yes: 'Yes, send am', got: 'You talk say',
    wait: ['I never send am', `I go send to OPay only if the first money come back. Shop go close by ${shut}.`], waitKeep: ['I leave am', 'I dey watch the first payment.'], sending: ['I dey send to OPay', 'The first money don come back, so e safe.'], sent: ['I don send to OPay', 'The first money come back first. You pay only once.'], left: ['E don enter. I leave am', 'The first money reach her, so I no send anything to OPay.'], stopped: ['I don stop', 'I no go send anything new. I no fit draw back money wey don go.'], tell: ['Your money don come back', 'I no send anything. You fit pay again when you want.'], confirm: ['Make I send to OPay now?', 'Your money don come back. You say make I ask you first.'], closed: ['Shop dey close', 'Nobody fit confirm the first payment. I no send am two times. Maybe she never get the money, so call your bank.'], unclear: ['Wetin make I do?', 'I no understand. I never send anything. Press picture.'] },
  yo: { turn: 'Mo ti yí ọkàn padà', ask: 'Kí ni kí n ṣe?', sw: 'Fi ránṣẹ́ sí OPay rẹ̀', keep: 'Fi sílẹ̀', stop: 'Dá gbogbo rẹ̀ dúró', once: 'O san lẹ́ẹ̀kan: ₦15,000', yes: 'Bẹ́ẹ̀ ni, fi ránṣẹ́', got: 'O ní',
    wait: ['Mi ò tíì fi ránṣẹ́', `Màá fi ránṣẹ́ sí OPay tí owó àkọ́kọ́ bá padà nìkan. Ṣọ́ọ̀bù máa tì ní ${shut}.`], waitKeep: ['Mo fi sílẹ̀', 'Mo ń ṣọ́ owó àkọ́kọ́.'], sending: ['Mo ń fi ránṣẹ́ sí OPay', 'Owó àkọ́kọ́ ti padà, kò séwu.'], sent: ['Mo ti fi ránṣẹ́ sí OPay', 'Owó àkọ́kọ́ ló kọ́kọ́ padà. Ẹ̀ẹ̀kan ṣoṣo lo san.'], left: ['Ó ti wọlé. Mo fi sílẹ̀', 'Owó àkọ́kọ́ ti dé ọ̀dọ̀ rẹ̀, mi ò fi nǹkan kan ránṣẹ́ sí OPay.'], stopped: ['Mo ti dúró', 'Mi ò ní fi nǹkan tuntun ránṣẹ́. Mi ò lè dá owó tó ti lọ padà.'], tell: ['Owó rẹ ti padà', 'Mi ò fi nǹkan kan ránṣẹ́. O lè san án nígbà tó bá wù ẹ́.'], confirm: ['Ṣé kí n fi ránṣẹ́ sí OPay?', 'Owó rẹ ti padà. O ní kí n bi ẹ́ kọ́kọ́.'], closed: ['Ṣọ́ọ̀bù ń tì', 'Kò sí ẹni tó lè fìdí owó àkọ́kọ́ múlẹ̀. Mi ò san án lẹ́ẹ̀mejì. Ó lè má tíì rí owó gbà, pe báńkì rẹ.'], unclear: ['Kí ni kí n ṣe?', 'Kò yé mi. Mi ò fi nǹkan kan ránṣẹ́. Tẹ àwòrán kan.'] },
};
const svg = (d, v = 100) => `<svg viewBox="0 0 ${v} ${v}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  back: svg('<path d="M62 20 32 50l30 30"/>'), hear: svg('<path d="M14 38v24h16l22 18V20L30 38ZM66 36c8 8 8 20 0 28M78 24c15 15 15 37 0 52"/>'),
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11h2a5 5 0 0 0 10 0Z"/></svg>',
  buyer: svg('<rect x="6" y="28" width="56" height="44" rx="6"/><circle cx="34" cy="50" r="9"/><path d="M72 50h22M84 38l12 12-12 12" stroke="#b8200f"/>'),
  seller: svg('<path d="M12 40v46h76V40M6 40 16 14h68l10 26ZM38 86V60h24v26"/><path d="M6 40c0 12 22 12 22 0 0 12 22 12 22 0 0 12 22 12 22 0 0 12 22 12 22 0" stroke="#08734a"/>'),
  // A raised palm: stop, in any language.
  hand: svg('<path d="M30 52V24a6 6 0 0 1 12 0v22V16a6 6 0 0 1 12 0v30V20a6 6 0 0 1 12 0v28V32a6 6 0 0 1 12 0v32c0 16-10 26-25 26-12 0-18-5-24-15L17 58c-4-7 5-12 9-7l6 8" stroke-width="6"/>'),
  tick: svg('<circle cx="50" cy="50" r="42"/><path d="m30 52 14 14 27-31" stroke-width="11"/>'),
  swap: svg('<path d="M14 34h66M62 16l18 18-18 18M86 68H20M38 50 20 68l18 18"/>'),
  refund: svg('<path d="M24 34H64a20 20 0 0 1 0 40H30M24 34l16-16M24 34l16 16"/>'),
};
const PIC = { received: 'tick', reversed: 'tick', pending: 'hand', unknown: 'hand', failed: 'refund', declined: 'refund', unfinished: 'hand', ask: 'hand' };

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const btn = (cls, html, fn) => { const b = el(`<button type="button" class="${cls}">${html}</button>`); b.onclick = fn; return b; };
function show(screen, view, foot = [], tone = '') {
  S.screen = screen; $('app').className = `app ${tone}`; document.documentElement.lang = S.lang === 'yo' ? 'yo' : 'en';
  $('view').replaceChildren(...view); $('foot').replaceChildren(...foot);
  $('back').disabled = screen === 'lang'; $('again').disabled = screen === 'lang' || screen === 'looking';
}
const speak = (text) => { S.said = text; say(text, S.lang); };

// ---------- Screens ----------
function chooseLang() {
  reset();
  show('lang', [el('<h1>Hello. Ẹ n lẹ́. How far?</h1>'), ...Object.entries(LANGS).map(([k, v]) => btn('big', v, () => { S.lang = k; chooseRole(); }))]);
}
function chooseRole(note) {
  reset();
  const talk = talkButton(L().talk, (text) => check(text), (why) => chooseRole(why === 'missed' ? L().missed : L().blocked));
  show('role', [el(`<h1>${L().who}</h1>`), ...['buyer', 'seller'].map((r) => btn('big', `${ICON[r]}<span>${L()[r]}</span>`, () => { S.role = r; choosePayment(); }))], [...(note ? [el(`<p class="note">${note}</p>`)] : []), talk]);
  speak(note || `${L().who} ${L().buyer}? ${L().seller}?`);
}
const OPEN = ['pending', 'unknown', 'failed', 'unfinished'];
const TONE = { declined: 'failed', unfinished: 'pending', ask: '' };
// One question, two possible places to look: Paystack, or the simulated banks.
async function lookup(text) {
  if (!S.live) return askServer({ text: text || LINE[S.role], scenario: S.scenario, t: S.t, lang: S.lang }, answer);
  const res = await post('v1/check', { reference: S.ref, text, role: S.role, language: S.lang }).catch(() => null);
  if (res?.ok) return res.json();
  return { verdict: 'unknown', say: SAY[S.lang].unknown[S.role], trace: [{ where: 'PayOnce', text: 'The server did not answer.' }], who: { role: S.role, language: S.lang } };
}
function payFirst() {
  const b = btn('big pay', `<b>${naira(AMOUNT)}</b><span>${L().shop}</span><em>${L().payNow}</em>`, async () => {
    b.disabled = true;
    const j = await post('pay', {}).then((r) => r.json()).catch(() => ({}));
    if (!/^https:\/\/[a-z.]*paystack\.com\//.test(j.url || '')) { b.disabled = false; $('foot').replaceChildren(el('<p class="note">Paystack did not answer. Try again.</p>')); return; }
    keep({ lang: S.lang, ref: j.reference }); location.href = j.url;
  });
  show('pay', [el(`<h1>${L().payNow}</h1>`), b], [el('<p class="note">Paystack test mode. Use a Paystack test card, never your own. No real money moves.</p>')]);
}
const keep = (o) => { try { sessionStorage.setItem('payonce', JSON.stringify(o)); } catch { /* fine without it */ } };
const kept = () => { try { return JSON.parse(sessionStorage.getItem('payonce')) || {}; } catch { return {}; } };

function choosePayment() {
  if (S.live && !S.ref) return payFirst();
  show('pay', [el(`<h1>${L().which}</h1>`), btn('big pay', `<b>${naira(AMOUNT)}</b><span>${S.live ? L().shop : S.role === 'buyer' ? L().to : L().from}</span><em>${L().yes}</em>`, () => check())]);
  speak(`${L().which} ${naira(AMOUNT).replace('₦', '').replace(',', '')} naira. ${S.live ? L().shop : S.role === 'buyer' ? L().to : L().from}.`);
}
const LINE = { buyer: 'I sent the money and got debited but the seller does not see it', seller: 'I am the seller. My customer says he paid but I do not see it' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function check(text) {
  if (S.live && !S.ref) return payFirst();
  const run = ++S.run;
  const stops = (S.live ? ['Paystack'] : [L().a, L().b, L().c]).map((n) => el(`<div class="stop"><i></i>${n}</div>`));
  show('looking', [el(`<h1>${L().look}</h1>`), el('<div class="looking"></div>')]);
  $('view').lastChild.append(...stops); speak(L().look);
  const got = lookup(text);
  for (const s of stops) { await pause(650); if (run !== S.run) return; s.classList.add('done'); }
  const r = await got; await pause(350); if (run !== S.run) return;
  if (text) S.role = r.who.role;
  result(r); speak(r.say);
}
function result(r) {
  S.r = r; const open = OPEN.includes(r.verdict), i = S.role === 'buyer' ? 0 : 1;
  const foot = [];
  if (r.verdict === 'ask') foot.push(btn('act main', L().yes, () => check()));
  else if (open) foot.push(S.watching ? el(`<div class="watch" role="status"><i></i>${L().watching}</div>`) : btn('act main', L().watch, () => { S.watching = true; result(S.r); speak(L().watching); watch(); }));
  if (!S.live && S.role === 'buyer' && open) foot.push(btn('act turn', M[S.lang].turn, () => changeMind()));
  foot.push(el('<div class="pair"></div>')); foot.at(-1).append(btn('act', L().bank, () => { const p = $('foot').querySelector('.note') || $('foot').appendChild(el('<p class="note"></p>')); p.textContent = L().bankDemo; }), btn('act', L().show, chooseLang));
  show('answer', [el(`<div class="answer">${ICON[PIC[r.verdict]]}<h1>${L().h[r.verdict][i]}</h1><p></p></div>`)], foot, TONE[r.verdict] ?? r.verdict);
  $('view').querySelector('p').textContent = r.say;
  if (r.trace?.length) {
    const d = el(`<details class="proof"><summary>${L().proof}</summary></details>`);
    for (const c of r.trace) { const p = el('<p><b></b><span></span></p>'); p.firstChild.textContent = c.where; p.lastChild.textContent = c.text; d.append(p); }
    $('view').firstChild.append(d);
  }
  controls();
}
// ---------- A new instruction while the first payment is in the air ----------
function talkButton(label, heard, fail) {
  const b = btn('talk', `${ICON.mic}<span>${label}</span>`, () => listen(S.lang, {
    on: () => { b.classList.add('on'); b.lastChild.textContent = L().hearing; },
    off: () => { b.classList.remove('on'); b.lastChild.textContent = label; },
    heard, fail,
  }));
  return b;
}
function changeMind(note) {
  const m = M[S.lang]; S.run++; S.watching = false; S.r = null;
  const pick = (goal, words) => () => errand({ goal, askFirst: false }, words);
  show('mind', [el(`<h1>${m.ask}</h1>`), btn('big', `${ICON.swap}<span>${m.sw}</span>`, pick('switch', m.sw)), btn('big', `${ICON.tick}<span>${m.keep}</span>`, pick('keep', m.keep)), btn('big', `${ICON.hand}<span>${m.stop}</span>`, pick('stop', m.stop))],
    [...(note ? [el(`<p class="note">${note}</p>`)] : []), talkButton(L().talk, understand, (why) => changeMind(why === 'missed' ? L().missed : L().blocked))]);
  speak(note || `${m.ask} ${m.sw}? ${m.keep}? ${m.stop}?`);
}
// AI turns free speech into limits on what PayOnce may do. It cannot widen them past one payment.
async function understand(text) {
  const run = ++S.run; let au;
  try { const r = await post('interpret', { text, domain: 'pay' }); if (!r.ok) throw 0; au = await r.json(); } catch { au = interpretByRules(text, PAY); }
  if (run !== S.run) return;
  if (au.goal === 'unclear') return changeMind(M[S.lang].unclear[1]);
  errand(au, text);
}
const EPIC = { wait: 'hand', sending: 'swap', sent: 'tick', left: 'tick', stopped: 'hand', tell: 'tick', confirm: 'swap', closed: 'hand', unclear: 'hand' };
async function errand(au, words) {
  const run = ++S.run, m = M[S.lang], job = new Errand(TRANSFERS[S.scenario], au); let was = '';
  const draw = () => {
    const [head, body] = m[job.state === 'wait' && au.goal === 'keep' ? 'waitKeep' : job.state];
    const foot = [];
    if (job.state === 'confirm') foot.push(btn('act main', m.yes, () => { job.approved = true; job.step(S.t); was = ''; draw(); }));
    else if (!job.settled) foot.push(el(`<div class="watch" role="status"><i></i>${L().watching}</div>`));
    if (!job.settled && job.state !== 'sending') foot.push(btn('act turn', m.turn, () => changeMind()));
    foot.push(btn('act', L().show, chooseLang));
    show('errand', [el(`<div class="answer">${ICON[EPIC[job.state]]}<h1>${head}</h1><p>${body}</p>${['sent', 'left'].includes(job.state) ? `<div class="once">${m.once}</div>` : ''}<details class="proof"><summary>${L().proof}</summary></details></div>`)], foot, job.state);
    const d = $('view').querySelector('.proof'), line = (b, s) => { const p = el('<p><b></b><span></span></p>'); p.firstChild.textContent = b; p.lastChild.textContent = s; d.append(p); };
    line(m.got, words); for (const x of job.log) line(clock(x.t), x.text); for (const f of job.findings) line(f.where, f.text);
    if (job.state !== was) { if (was) navigator.vibrate?.(300); was = job.state; speak(`${head}. ${body}`); }
  };
  job.step(S.t); draw(); let seen = job.log.length;
  while (!job.settled) {
    await pause(1000); if (run !== S.run) return;
    S.t = Math.min(CLOSES, S.t + (job.state === 'sending' ? 10 : 20)); job.step(S.t);
    if (job.state !== was || job.log.length !== seen) { seen = job.log.length; draw(); }
  }
}

// Keeps checking by itself and speaks up only when the answer changes. The demo clock runs fast.
async function watch() {
  const run = S.run;
  while (S.watching && run === S.run && (S.live || S.t < LAST)) {
    await pause(S.live ? 4000 : 1000); if (run !== S.run || !S.watching) return;
    S.t += 20;
    const r = S.live ? await lookup() : await answer({ text: LINE[S.role], scenario: S.scenario, t: S.t, lang: S.lang });
    if (run !== S.run || !S.watching) return;
    if (r.verdict !== S.r.verdict) { S.watching = OPEN.includes(r.verdict); navigator.vibrate?.(300); result(r); speak(r.say); }
  }
}
function reset() { S.run++; S.watching = false; S.t = 60; S.r = null; hush(); }

$('back').innerHTML = ICON.back; $('back').setAttribute('aria-label', 'Back');
$('again').innerHTML = ICON.hear; $('again').setAttribute('aria-label', 'Hear it again');
$('back').onclick = () => (S.screen === 'role' ? chooseLang() : chooseRole());
$('again').onclick = () => speak(S.r ? S.r.say : S.said);
$('picks').append(...Object.entries(TRANSFERS).map(([k, x]) => { const b = btn('', x.name, () => { S.scenario = k; S.live = false; S.ref = null; controls(); chooseRole(); scrollTo(0, 0); }); b.dataset.k = k; return b; }));
// Demo controls for a real Paystack test payment.
function controls() {
  const box = $('live'); box.replaceChildren();
  for (const p of $('picks').children) p.setAttribute('aria-pressed', !S.live && p.dataset.k === S.scenario);
  $('about').textContent = S.live ? 'Connected to Paystack in test mode. The checks are real. The money is not.' : 'This is a simulation. It isn’t connected to any bank and no real money moves.';
  if (!has.paystack) return;
  if (!S.live) return box.append(btn('', 'Use a real Paystack test payment', () => { S.live = true; S.ref = null; controls(); chooseRole(); scrollTo(0, 0); }));
  if (S.ref && S.r?.verdict === 'received') { const b = btn('', 'Refund this test payment', async () => { b.disabled = true; const r = await post('refund', { reference: S.ref }).catch(() => null); b.textContent = r?.ok ? 'Refund sent. Checking…' : 'Paystack would not refund it'; if (r?.ok) { S.run++; check(); scrollTo(0, 0); } }); box.append(b); }
  if (S.ref) box.append(btn('', 'Make another test payment', () => { S.ref = null; payFirst(); scrollTo(0, 0); }));
}
await ready;
// Back from Paystack's page, whether or not they finished paying.
const back = new URLSearchParams(location.search).get('reference') || '', saved = kept();
if (has.paystack && /^payonce_[a-f0-9]{24}$/.test(back)) {
  history.replaceState(null, '', location.pathname);
  Object.assign(S, { live: true, ref: back, role: 'buyer', lang: T[saved.lang] ? saved.lang : 'en' });
  check();
} else chooseLang();
controls();
