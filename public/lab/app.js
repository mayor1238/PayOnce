import { AMOUNT, TRANSFERS, LAST, clock, naira, ordinary } from '../engine/payments.js';
import { answer } from '../engine/agent.js';
import { LANGS } from '../engine/words.js';
import { askServer, hush, listen, say } from '../voice.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const S = { scenario: 'late', t: 60, asked: 0, last: null };
const TRIES = [
  'I sent 15k and got debited, but the seller says nothing came. Should I send it again?',
  'My customer says he paid ₦15,000. I don’t see it. Should I release the goods?',
  'Mo ti fi 15k ránṣẹ́ ṣùgbọ́n kò tíì dé. Ṣé kí n tún san án?',
];

// ---------- The scene ----------
function phones() {
  const tr = TRANSFERS[S.scenario], t = S.t;
  const b = [el('li', {}, el('b', {}, `Debit, ${clock(0)}`), el('span', { className: 'amt' }, `−${naira(AMOUNT)}`))];
  if (tr.oldSms && tr.oldSms.arrives <= t) b.unshift(el('li', {}, el('b', {}, `Text, just in. Written ${clock(tr.oldSms.at)}`), tr.oldSms.says));
  if (tr.reversed <= t) b.unshift(el('li', {}, el('b', {}, `Refund, ${clock(tr.reversed)}`), el('span', { className: 'amt' }, `+${naira(AMOUNT)}`)));
  $('buyer').replaceChildren(...b);
  $('seller').replaceChildren(tr.alertAt <= t
    ? el('li', {}, el('b', {}, `Credit, ${clock(tr.credited)}`), el('span', { className: 'amt' }, `+${naira(AMOUNT)}`))
    : el('li', { className: 'quiet' }, 'No new alerts'));

  // Where the money truly is: 0 buyer, 1 NIBSS, 2 seller.
  const spot = tr.reversed <= t ? 0 : tr.credited <= t ? 2 : t < 5 ? 0 : 1;
  const x = [50, 250, 450][spot];
  if (!$('dot')) $('road').innerHTML = `<svg viewBox="0 0 500 130" role="img"><title id="roadT"></title><path d="M50 50H450" stroke="#14110a" stroke-width="22"/><path d="M62 50H440" stroke="#ffc20e" stroke-width="3" stroke-dasharray="16 12"/>${[50, 250, 450].map((c) => `<circle cx="${c}" cy="50" r="30" fill="#fff" stroke="#14110a" stroke-width="4"/>`).join('')}<text x="50" y="106" text-anchor="middle">Buyer’s</text><text x="50" y="124" text-anchor="middle">bank</text><text x="250" y="106" text-anchor="middle">NIBSS</text><text x="250" y="124" text-anchor="middle">(the switch)</text><text x="450" y="106" text-anchor="middle">Seller’s</text><text x="450" y="124" text-anchor="middle">bank</text><g id="dot"><circle r="21" cy="50" fill="#ffc20e" stroke="#14110a" stroke-width="3"/><text y="57" text-anchor="middle" style="font-size:21px;font-weight:800">₦</text></g></svg>`;
  $('dot').style.transform = `translateX(${x}px)`;
  $('roadT').textContent = `The money is at ${['the buyer’s bank', 'NIBSS', 'the seller’s bank'][spot]}`;
  const o = ordinary(tr, t);
  $('ordinary').replaceChildren(el('b', {}, 'An assistant that trusts alerts alone would say: '), `“${o.says}” `, ...(o.lost ? [el('strong', {}, `That costs the buyer ${naira(AMOUNT * 2)}.`)] : o.tiedUp ? [el('strong', {}, `That leaves ${naira(AMOUNT * 2)} gone until the refund.`)] : []));
  $('clock').textContent = clock(t); $('t').value = t; $('t').setAttribute('aria-valuetext', clock(t));
  for (const p of $('picks').children) p.setAttribute('aria-pressed', p.dataset.k === S.scenario);
}
function move(change) {
  Object.assign(S, change); S.t = Math.min(LAST, S.t); phones();
  if (S.last) { hush(); S.asked++; S.last = null; $('verdict').className = 'verdict idle'; $('verdict').replaceChildren(el('h2', {}, 'Things have changed. Ask again')); }
}

// ---------- Asking ----------
async function ask() {
  const text = $('text').value.trim(), n = ++S.asked;
  if (!text) { $('status').textContent = 'Say or type what happened first.'; return; }
  hush(); $('status').textContent = 'Checking both banks and NIBSS…';
  const body = { text, scenario: S.scenario, t: S.t, lang: $('lang').value };
  const r = await askServer(body, answer);
  if (n !== S.asked) return;
  S.last = r; $('status').textContent = '';
  const v = $('verdict'); v.className = `verdict ${r.verdict}`;
  const hear = el('button', { className: 'hear', type: 'button', onclick: () => speak(r) }, 'Play answer');
  v.replaceChildren(el('h2', {}, r.head), el('p', { className: 'say', lang: r.who.language }, r.say), ...(r.extra ? [el('p', {}, r.extra)] : []), hear,
    ...(r.trace.length ? [el('ol', {}, ...r.trace.map((c) => el('li', {}, el('b', {}, c.where), c.text)))] : []),
    el('p', { className: 'by' }, `Understood ${r.source === 'ai' ? 'by AI' : 'by simple rules'}: ${r.who.role}, ${LANGS[r.who.language]}. Decided by fixed rules.`));
  if (innerWidth < 820) v.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  speak(r);
}

// ---------- Voice ----------
const speak = (r) => say(r.extra ? `${r.say} ${r.extra}` : r.say, r.who.language);
const WHY = { blocked: 'Allow the microphone, or type instead.', missed: 'I didn’t catch that. Try again or type it.', none: 'Voice isn’t available here. Type instead.' };
const micLabel = (on, text) => { $('mic').setAttribute('aria-pressed', on); $('micText').textContent = text; };
const mic = () => listen($('lang').value, { on: () => { micLabel(true, 'Listening. Tap to stop'); $('status').textContent = ''; }, off: () => micLabel(false, 'Tap to talk'), heard: (t) => { $('text').value = t; ask(); }, fail: (w) => { $('status').textContent = WHY[w]; } });

// ---------- Start ----------
$('lang').append(...Object.entries(LANGS).map(([k, v]) => el('option', { value: k }, v)));
$('tries').append(...TRIES.map((t) => el('button', { type: 'button', onclick: () => { $('text').value = t; ask(); } }, t)));
$('picks').append(...Object.entries(TRANSFERS).map(([k, x]) => { const b = el('button', { type: 'button', onclick: () => move({ scenario: k, t: 60 }) }, x.name); b.dataset.k = k; return b; }));
$('form').onsubmit = (e) => { e.preventDefault(); ask(); };
$('t').oninput = (e) => move({ t: +e.target.value });
$('jump').onclick = () => move({ t: S.t + 60 });
$('mic').onclick = mic;
phones();
