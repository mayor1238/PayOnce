// The app people actually use: pictures, big buttons, spoken answers. No typing.
import { AMOUNT, TRANSFERS, LAST, clock, naira } from './engine/payments.js';
import { answer } from './engine/agent.js';
import { LANGS } from './engine/words.js';
import { askServer, hush, listen, say } from './voice.js';

const $ = (id) => document.getElementById(id);
const S = { screen: 'lang', lang: 'en', role: 'buyer', scenario: 'stuck', t: 60, run: 0, r: null, watching: false };
const TIME = clock(0).slice(0, 5);

// Needs a check by fluent Yoruba and Pidgin speakers, like engine/words.js.
const T = {
  en: { who: 'What happened?', buyer: 'I sent money', seller: 'I’m waiting for money', talk: 'Or just tell me', hearing: 'I’m listening…', which: 'Is it this one?', to: `To Iya Bose Stores, ${TIME}`, from: `From Tunde, ${TIME}`, yes: 'Yes, check it', look: 'Let me check for you', a: 'Buyer’s bank', b: 'In between', c: 'Seller’s bank', watch: 'Tell me when it changes', watching: 'I’m watching it. I’ll tell you.', bank: 'Call my bank', show: 'Start again', missed: 'I didn’t hear you. Tap a picture instead.', blocked: 'I can’t use the microphone. Tap a picture instead.', bankDemo: 'In the real app, this calls your bank.',
    h: { received: ['It has landed', 'Give the goods'], pending: ['Wait. Don’t pay again', 'Wait. Keep the goods'], unknown: ['Don’t pay again', 'Keep the goods'], failed: ['Wait for your refund', 'Don’t give the goods'], reversed: ['You can pay again', 'Ask them to pay again'], ask: ['Which payment?', 'Which payment?'] } },
  pcm: { who: 'Wetin happen?', buyer: 'I send money', seller: 'I dey wait for money', talk: 'Or just tell me', hearing: 'I dey hear you…', which: 'Na this one?', to: `To Iya Bose Stores, ${TIME}`, from: `From Tunde, ${TIME}`, yes: 'Yes, check am', look: 'Make I check am for you', a: 'Buyer bank', b: 'For road', c: 'Seller bank', watch: 'Tell me when e change', watching: 'I dey watch am. I go tell you.', bank: 'Call my bank', show: 'Start again', missed: 'I no hear you. Press picture.', blocked: 'I no fit use the microphone. Press picture.', bankDemo: 'For the real app, e go call your bank.',
    h: { received: ['E don enter', 'Give the goods'], pending: ['Wait. No pay again', 'Wait. Hold the goods'], unknown: ['No pay again', 'Hold the goods'], failed: ['Wait for your refund', 'No give the goods'], reversed: ['You fit pay again', 'Make dem pay again'], ask: ['Which payment?', 'Which payment?'] } },
  yo: { who: 'Kí ló ṣẹlẹ̀?', buyer: 'Mo fi owó ránṣẹ́', seller: 'Mo ń retí owó', talk: 'Tàbí kí o sọ fún mi', hearing: 'Mo ń gbọ́ ẹ…', which: 'Ṣé èyí ni?', to: `Sí Iya Bose Stores, ${TIME}`, from: `Láti ọ̀dọ̀ Tunde, ${TIME}`, yes: 'Bẹ́ẹ̀ ni, yẹ̀ ẹ́ wò', look: 'Jẹ́ kí n yẹ̀ ẹ́ wò fún ẹ', a: 'Báńkì oníbàárà', b: 'Lójú ọ̀nà', c: 'Báńkì ọlọ́jà', watch: 'Sọ fún mi tó bá yí padà', watching: 'Mo ń ṣọ́ ọ. Màá sọ fún ẹ.', bank: 'Pe báńkì mi', show: 'Bẹ̀rẹ̀ lẹ́ẹ̀kan sí i', missed: 'Mi ò gbọ́ ẹ. Tẹ àwòrán kan.', blocked: 'Mi ò lè lo gbohùngbohùn. Tẹ àwòrán kan.', bankDemo: 'Nínú áàpù gidi, èyí máa pe báńkì rẹ.',
    h: { received: ['Ó ti wọlé', 'Gbé ọjà fún wọn'], pending: ['Dúró. Má tún san án', 'Dúró. Má gbé ọjà sílẹ̀'], unknown: ['Má tún san án', 'Má gbé ọjà sílẹ̀'], failed: ['Dúró de owó rẹ', 'Má gbé ọjà sílẹ̀'], reversed: ['O lè tún san án', 'Kí wọ́n tún san án'], ask: ['Owó wo ni?', 'Owó wo ni?'] } },
};
const L = () => T[S.lang];

const svg = (d, v = 100) => `<svg viewBox="0 0 ${v} ${v}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  back: svg('<path d="M62 20 32 50l30 30"/>'), hear: svg('<path d="M14 38v24h16l22 18V20L30 38ZM66 36c8 8 8 20 0 28M78 24c15 15 15 37 0 52"/>'),
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11h2a5 5 0 0 0 10 0Z"/></svg>',
  buyer: svg('<rect x="6" y="28" width="56" height="44" rx="6"/><circle cx="34" cy="50" r="9"/><path d="M72 50h22M84 38l12 12-12 12" stroke="#b8200f"/>'),
  seller: svg('<path d="M12 40v46h76V40M6 40 16 14h68l10 26ZM38 86V60h24v26"/><path d="M6 40c0 12 22 12 22 0 0 12 22 12 22 0 0 12 22 12 22 0 0 12 22 12 22 0" stroke="#08734a"/>'),
  // A raised palm: stop, in any language.
  hand: svg('<path d="M30 52V24a6 6 0 0 1 12 0v22V16a6 6 0 0 1 12 0v30V20a6 6 0 0 1 12 0v28V32a6 6 0 0 1 12 0v32c0 16-10 26-25 26-12 0-18-5-24-15L17 58c-4-7 5-12 9-7l6 8" stroke-width="6"/>'),
  tick: svg('<circle cx="50" cy="50" r="42"/><path d="m30 52 14 14 27-31" stroke-width="11"/>'),
  refund: svg('<path d="M24 34H64a20 20 0 0 1 0 40H30M24 34l16-16M24 34l16 16"/>'),
};
const PIC = { received: 'tick', reversed: 'tick', pending: 'hand', unknown: 'hand', failed: 'refund', ask: 'hand' };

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
  const talk = btn('talk', `${ICON.mic}<span>${L().talk}</span>`, () => listen(S.lang, {
    on: () => { talk.classList.add('on'); talk.lastChild.textContent = L().hearing; },
    off: () => { talk.classList.remove('on'); talk.lastChild.textContent = L().talk; },
    heard: (text) => check(text), fail: (why) => chooseRole(why === 'missed' ? L().missed : L().blocked),
  }));
  show('role', [el(`<h1>${L().who}</h1>`), ...['buyer', 'seller'].map((r) => btn('big', `${ICON[r]}<span>${L()[r]}</span>`, () => { S.role = r; choosePayment(); }))], [...(note ? [el(`<p class="note">${note}</p>`)] : []), talk]);
  speak(note || `${L().who} ${L().buyer}? ${L().seller}?`);
}
function choosePayment() {
  show('pay', [el(`<h1>${L().which}</h1>`), btn('big pay', `<b>${naira(AMOUNT)}</b><span>${S.role === 'buyer' ? L().to : L().from}</span><em>${L().yes}</em>`, () => check())]);
  speak(`${L().which} ${naira(AMOUNT).replace('₦', '').replace(',', '')} naira. ${S.role === 'buyer' ? L().to : L().from}.`);
}
const LINE = { buyer: 'I sent the money and got debited but the seller does not see it', seller: 'I am the seller. My customer says he paid but I do not see it' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function check(text) {
  const run = ++S.run;
  const stops = [L().a, L().b, L().c].map((n) => el(`<div class="stop"><i></i>${n}</div>`));
  show('looking', [el(`<h1>${L().look}</h1>`), el('<div class="looking"></div>')]);
  $('view').lastChild.append(...stops); speak(L().look);
  const got = askServer({ text: text || LINE[S.role], scenario: S.scenario, t: S.t, lang: S.lang }, answer);
  for (const s of stops) { await pause(650); if (run !== S.run) return; s.classList.add('done'); }
  const r = await got; await pause(350); if (run !== S.run) return;
  if (text) S.role = r.who.role;
  result(r); speak(r.say);
}
function result(r) {
  S.r = r; const open = ['pending', 'unknown', 'failed'].includes(r.verdict), i = S.role === 'buyer' ? 0 : 1;
  const foot = [];
  if (r.verdict === 'ask') foot.push(btn('act main', L().yes, () => check()));
  else if (open) foot.push(S.watching ? el(`<div class="watch" role="status"><i></i>${L().watching}</div>`) : btn('act main', L().watch, () => { S.watching = true; result(S.r); speak(L().watching); watch(); }));
  foot.push(el('<div class="pair"></div>')); foot.at(-1).append(btn('act', L().bank, () => { const p = $('foot').querySelector('.note') || $('foot').appendChild(el('<p class="note"></p>')); p.textContent = L().bankDemo; }), btn('act', L().show, chooseLang));
  show('answer', [el(`<div class="answer">${ICON[PIC[r.verdict]]}<h1>${L().h[r.verdict][i]}</h1><p></p></div>`)], foot, r.verdict === 'ask' ? '' : r.verdict);
  $('view').querySelector('p').textContent = r.say;
}
// Keeps checking by itself and speaks up only when the answer changes. The demo clock runs fast.
async function watch() {
  const run = S.run;
  while (S.watching && run === S.run && S.t < LAST) {
    await pause(1000); if (run !== S.run || !S.watching) return;
    S.t += 20;
    const r = await answer({ text: LINE[S.role], scenario: S.scenario, t: S.t, lang: S.lang });
    if (run !== S.run || !S.watching) return;
    if (r.verdict !== S.r.verdict) { S.watching = ['pending', 'unknown', 'failed'].includes(r.verdict); navigator.vibrate?.(300); result(r); speak(r.say); }
  }
}
function reset() { S.run++; S.watching = false; S.t = 60; S.r = null; hush(); }

$('back').innerHTML = ICON.back; $('back').setAttribute('aria-label', 'Back');
$('again').innerHTML = ICON.hear; $('again').setAttribute('aria-label', 'Hear it again');
$('back').onclick = () => (S.screen === 'role' ? chooseLang() : chooseRole());
$('again').onclick = () => speak(S.r ? S.r.say : S.said);
$('picks').append(...Object.entries(TRANSFERS).map(([k, x]) => { const b = btn('', x.name, () => { S.scenario = k; for (const p of $('picks').children) p.setAttribute('aria-pressed', p === b); chooseRole(); scrollTo(0, 0); }); b.setAttribute('aria-pressed', k === S.scenario); return b; }));
chooseLang();
