// A made-up bank app with PayOnce built in. The bank shows the transfer; PayOnce steps in when it sticks.
import { AMOUNT, TRANSFERS, clock, naira } from './engine/payments.js';
import { answer } from './engine/agent.js';
import { CLOSES, Errand } from './engine/errand.js';
import { AGENT, ERRAND, LANGS, SAY } from './engine/words.js';
import { askServer, has, hush, listen, post, ready, say, voice } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const on = (node, fn) => { node.onclick = fn; return node; };
const NAME = 'Iya Bose Stores', START = 32400, STUCK_AFTER = 45;
const S = { pick: 'stuck', lang: 'en', screen: 'home', tx: null, run: 0, past: [] };
const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11h2a5 5 0 0 0 10 0Z"/></svg>',
};
const A = () => AGENT[S.lang];

// ---------- Money on the account ----------
const moves = (x) => (!x || x.live ? [] : [
  { name: NAME, note: `Sent ${clock(0).slice(0, 5)}`, n: -AMOUNT, tx: true },
  ...(x.job.findings?.some((f) => f.refunded) ? [{ name: 'Refund', note: NAME, n: AMOUNT }] : []),
  ...(x.job.runs.length > 1 ? [{ name: 'Iya Bose, OPay', note: 'Sent by PayOnce, as you asked', n: -AMOUNT }] : []),
]);
const all = () => [...moves(S.tx).reverse(), ...S.past];
const balance = () => START + all().reduce((n, m) => n + m.n, 0);

// ---------- Bank screens ----------
function home() {
  S.screen = 'home';
  const list = [...all(), { name: 'Salary', note: 'Yesterday', n: 28000 }, { name: 'Electricity', note: 'Tuesday', n: -5000 }];
  const v = el(`<div class="body"><div class="note">School fees are due on Monday: ${naira(17000)}</div><h3>Recent</h3><ul class="tx"></ul></div>`);
  for (const m of list) {
    const inner = `<span>${m.name}<small>${m.note}</small></span><b class="${m.n > 0 ? 'in' : ''}">${m.n > 0 ? '+' : '−'}${naira(Math.abs(m.n))}</b>`;
    v.lastChild.append(m.tx ? on(el(`<li><button type="button">${inner}</button></li>`), track) : el(`<li>${inner}</li>`));
  }
  v.prepend(on(el('<button class="cta" type="button">Send money</button>'), send));
  $('phone').replaceChildren(el(`<div class="top"><div class="brand">Harbour Bank<span>Hi, Tola</span></div><p class="bal">Balance</p><div class="amt">${naira(balance())}</div></div>`), v);
}
const bar = (title, back) => { const b = el(`<div class="headbar"><button type="button" aria-label="Back">${ICON.back}</button>${title}</div>`); on(b.firstChild, back); return b; };

function send() {
  // Paying the same person while the first payment is open is exactly the mistake PayOnce exists to stop.
  if (S.tx && !S.tx.live && open()) { track(); return hear(A().chips[0]); }
  S.screen = 'send';
  const live = S.pick === 'paystack';
  const v = el(`<div class="body"><div class="huge">${naira(AMOUNT)}</div>
    <div class="row"><span>To</span><b>${live ? 'PayOnce test shop' : NAME}</b></div><div class="row"><span>Bank</span><b>${live ? 'Paystack, test mode' : 'GTBank'}</b></div><div class="row"><span>For</span><b>Rice and oil</b></div>
    <button class="cta" type="button">Send ${naira(AMOUNT)}</button></div>`);
  if (live) v.append(el('<p class="note">Paystack’s page opens next. Use a Paystack test card, never your own.</p>'));
  const b = v.querySelector('.cta');
  on(b, live ? async () => {
    b.disabled = true;
    const j = await post('pay', {}).then((r) => r.json()).catch(() => ({}));
    if (/^https:\/\/[a-z.]*paystack\.com\//.test(j.url || '')) { location.href = j.url; return; }
    b.disabled = false; v.querySelector('.note').textContent = 'Paystack did not answer. Try again.';
  } : begin);
  $('phone').replaceChildren(bar('Send money', home), v);
}
function begin() {
  if (S.tx) S.past.unshift(...moves(S.tx).reverse().map((m) => ({ ...m, tx: false })));
  S.tx = { tr: TRANSFERS[S.pick], scenario: S.pick, t: 0, job: new Errand(TRANSFERS[S.pick]), chat: [], agent: false, said: '' };
  S.tx.job.step(0); track(); tick(++S.run);
}
const open = () => !['left', 'sent', 'tell', 'closed'].includes(S.tx.job.state) && !['received', 'reversed'].includes(S.tx.job.verdict);

// ---------- The journey of the money, as the bank can see it ----------
function steps() {
  const x = S.tx, hhmm = (t) => clock(t);
  if (x.live) {
    const v = x.verdict, text = x.trace?.[0]?.text || 'Asking Paystack…', back = x.trace?.[1]?.text || '';
    const s = [['done', 'Payment opened', 'Paystack test mode'], [v === 'received' || v === 'reversed' || (v === 'failed' && /success/.test(text)) ? 'done' : v === 'declined' ? 'bad' : v ? 'stuck' : 'now', 'Paystack', text]];
    s.push(v === 'reversed' ? ['done', 'Money back', back] : v === 'failed' ? ['stuck', 'Money on its way back', back] : [v === 'received' ? 'done' : '', 'Shop paid', v === 'received' ? back : '']);
    return s;
  }
  const { t, job } = x, v = job.verdict, slow = t >= STUCK_AFTER, tr = x.tr;
  const s = [['done', 'Left your account', '', hhmm(0)]];
  if (v === 'received') s.push(['done', 'NIBSS, the payment switch', '', ''], ['done', 'Her bank accepted it', '', ''], ['done', 'Iya Bose has the money', '', hhmm(tr.credited)]);
  else if (v === 'failed' || v === 'reversed') s.push(['done', 'NIBSS, the payment switch', '', ''], ['bad', 'Her bank refused it', '', hhmm(tr.rejected)], v === 'reversed' ? ['done', 'Back in your account', '', hhmm(tr.reversed)] : ['now', 'Coming back to you', '', '']);
  else if (v === 'unknown') s.push([slow ? 'stuck' : 'now', 'NIBSS, the payment switch', slow ? 'No answer' : 'Checking', ''], ['', 'Her bank', '', ''], ['', 'Iya Bose', '', '']);
  else s.push([slow ? 'stuck' : 'now', 'NIBSS, the payment switch', slow ? 'Stuck here' : 'Passing it on', ''], ['', 'Her bank', '', ''], ['', 'Iya Bose', '', '']);
  if (job.runs.length > 1) s.push([job.state === 'sent' ? 'done' : 'now', 'Sent to her OPay instead', 'One payment in total', hhmm(job.sentAt)]);
  return s;
}
function title() {
  const x = S.tx, v = x.live ? x.verdict : x.job.verdict;
  if (!x.live && x.job.runs.length > 1) return x.job.state === 'sent' ? 'Paid once, to her OPay' : 'Sending to her OPay';
  return { received: 'It arrived', failed: 'It failed. Refund coming', reversed: 'Your money is back', declined: 'It was refused', unfinished: 'Not finished' }[v] || ((x.live ? v : x.t >= STUCK_AFTER) ? 'Your transfer is stuck' : 'On its way');
}
function track() {
  S.screen = 'track'; const x = S.tx;
  const t = el('<div class="track"><h2></h2><p></p><ol class="steps"></ol></div>');
  const parts = [bar('Transfer', () => { hush(); home(); }), t];
  if (x.agent) parts.push(panel()); else t.classList.add('alone');
  $('phone').replaceChildren(...parts); paint();
}
function paint() {
  const x = S.tx, root = $('phone').querySelector('.track'); if (!root) return;
  root.querySelector('h2').textContent = title();
  root.querySelector('p').textContent = `${naira(AMOUNT)} to ${x.live ? 'PayOnce test shop' : NAME}${x.live ? '' : `, now ${clock(x.t)}`}`;
  root.querySelector('.steps').replaceChildren(...steps().map(([c, a, b, when]) => { const li = el(`<li class="${c}"><span><b></b><small></small></span><time></time></li>`); li.querySelector('b').textContent = a; li.querySelector('small').textContent = b || ''; li.querySelector('time').textContent = when || ''; return li; }));
  root.querySelectorAll('.cta').forEach((b) => b.remove());
  if (!x.agent && (x.live ? x.verdict : x.job.verdict === 'received')) root.append(on(el('<button class="cta ghost" type="button">She says she hasn’t got it</button>'), () => { wake(); hear(A().chips[0]); }));
  side();
}

// ---------- PayOnce ----------
function panel(still) {
  const p = el(`<section class="agent ${still ? 'still' : ''}" aria-label="PayOnce voice agent"><header><div class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></div><strong>PayOnce</strong><select aria-label="Language">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select></header><div class="chat" role="log"></div><div class="chips"></div>
    <form class="say"><input maxlength="300" placeholder="${A().place}" aria-label="${A().place}"><button class="mic" type="button">${ICON.mic}<span>${A().talk}</span></button></form></section>`);
  const box = p.querySelector('.chat'); for (const m of S.tx.chat) box.append(bubble(m));
  p.querySelector('select').onchange = (e) => { S.lang = e.target.value; redraw(); tell(now(), true); };
  for (const c of S.tx.live ? A().chips.slice(0, 1) : A().chips) p.querySelector('.chips').append(on(el(`<button type="button">${c}</button>`), () => hear(c)));
  p.querySelector('form').onsubmit = (e) => { e.preventDefault(); const i = p.querySelector('input'), v = i.value.trim(); i.value = ''; if (v) hear(v); };
  const mic = p.querySelector('.mic'), label = (t, o) => { mic.lastChild.textContent = t; mic.classList.toggle('on', o); };
  on(mic, () => listen(S.lang, { on: () => label(A().hearing, true), off: () => label(A().talk, false), heard: hear, fail: (w) => { label(A().talk, false); tell(w === 'missed' ? A().missed : A().blocked); } }));
  setTimeout(() => { box.scrollTop = box.scrollHeight; });
  return p;
}
const redraw = () => $('phone').querySelector('.agent')?.replaceWith(panel(true));
const bubble = (m) => { const p = el(`<p class="${m.who} ${m.key ? 'key' : ''}"></p>`); p.textContent = m.text; return p; };
function add(m) {
  S.tx.chat.push(m); const box = $('phone').querySelector('.chat');
  if (box) { box.append(bubble(m)); box.scrollTop = box.scrollHeight; }
}
function tell(text, key) { add({ who: 'it', text, key }); say(text, S.lang); }
voice.on = (yes) => $('phone').querySelector('.bars')?.classList.toggle('on', yes);

// What is true right now, in one breath.
function now() {
  const x = S.tx; if (x.live) return SAY[S.lang][x.verdict || 'unknown'].buyer;
  const { job } = x, E = ERRAND[S.lang];
  if (job.state === 'wait') return job.au.goal === 'switch' ? `${SAY[S.lang][job.verdict].buyer} ${E.wait[1]}` : SAY[S.lang][job.verdict].buyer;
  if (job.state === 'left' && job.au.goal !== 'switch') return SAY[S.lang].received.buyer;
  if (job.state === 'tell') return SAY[S.lang].reversed.buyer;
  return `${E[job.state][0]}. ${E[job.state][1]}`;
}
function wake() { if (S.tx.agent) return; S.tx.agent = true; track(); }

// It starts the conversation itself, and speaks again only when something changes.
function notice() {
  const x = S.tx, { job } = x, key = `${job.state}|${job.verdict}|${job.au.goal}`;
  if (!x.agent) {
    const trouble = job.verdict === 'failed' || (x.t >= STUCK_AFTER && ['pending', 'unknown'].includes(job.verdict));
    if (!trouble) return;
    wake(); x.said = key;
    const a = A(); return tell(`${job.verdict === 'failed' ? a.failed : job.verdict === 'unknown' ? a.silent : a.hello} ${SAY[S.lang][job.verdict].buyer} ${a.watch}`, true);
  }
  if (key !== x.said) { x.said = key; tell(now(), true); }
}
async function tick(run) {
  while (run === S.run && S.tx && !S.tx.live && S.tx.t < CLOSES) {
    await new Promise((r) => setTimeout(r, 1000)); if (run !== S.run) return;
    advance(S.tx.t < STUCK_AFTER ? 5 : 10);
  }
}
function advance(by) {
  const x = S.tx; if (!x || x.live) return;
  x.t = Math.min(CLOSES, x.t + by); x.job.step(x.t); notice();
  if (S.screen === 'track') paint(); else if (S.screen === 'home') home();
}

// Anything the person says, taps or types comes through here.
async function hear(text) {
  hush(); wake(); add({ who: 'me', text }); const x = S.tx;
  if (x.live) { await poll(); return tell(now(), true); }
  const r = await askServer({ text, scenario: x.scenario, t: x.t, lang: S.lang }, answer);
  if (x !== S.tx) return;
  if (r.verdict === 'ask') return tell(r.say);
  const { wants, askFirst } = r.who;
  if (wants === 'unclear') return tell(A().unclear);
  if (wants === 'question') { if (x.job.state === 'confirm' || x.job.au.goal !== 'keep' || x.job.verdict !== r.verdict) tell(now(), true); else tell(r.extra ? `${r.say} ${r.extra}` : r.say, true); return; }
  // Same job, same history: a new instruction can never buy a second payment.
  x.job.au = { goal: wants, askFirst }; x.job.note(x.t, `Told: “${text}”. Read ${r.source === 'ai' ? 'by AI' : 'by simple rules'} as ${{ switch: 'send to OPay if the first payment is dead', keep: 'leave it', stop: 'send nothing more' }[wants]}${askFirst ? ', but ask first' : ''}.`);
  x.job.approved = false; x.job.step(x.t); x.said = `${x.job.state}|${x.job.verdict}|${x.job.au.goal}`;
  tell(now(), true); if (x.job.state === 'confirm') yes(); paint();
}
function yes() {
  const c = $('phone').querySelector('.chips'), x = S.tx;
  c?.prepend(on(el(`<button type="button">${ERRAND[S.lang].yes}</button>`), (e) => { e.currentTarget.remove(); add({ who: 'me', text: ERRAND[S.lang].yes }); x.job.approved = true; x.job.step(x.t); x.said = ''; notice(); paint(); }));
}

// ---------- Real Paystack test payments ----------
async function poll() {
  const x = S.tx, r = await post('v1/check', { reference: x.ref, role: 'buyer', language: S.lang }).catch(() => null);
  const j = r?.ok ? await r.json() : { verdict: 'unknown', trace: [{ where: 'PayOnce', text: 'No answer from the server.' }] };
  x.verdict = j.verdict; x.trace = j.trace; if (S.screen === 'track') paint();
}
async function watchLive(run) {
  let was = '';
  while (run === S.run) {
    await poll(); const v = S.tx.verdict;
    if (v !== was) { if (was || v !== 'received') { wake(); tell(now(), true); } was = v; }
    if (v === 'reversed' || v === 'declined') return;
    await new Promise((r) => setTimeout(r, 4000));
  }
}

// ---------- Beside the phone ----------
function side() {
  const x = S.tx;
  $('skip').hidden = !x || x.live || x.t >= CLOSES;
  $('logbox').hidden = !x;
  $('about').textContent = S.pick === 'paystack' || x?.live ? 'Harbour Bank is made up, but these checks are real calls to Paystack in test mode. No real money moves.' : 'Harbour Bank is made up. This is a simulation, and no real money moves.';
  for (const p of $('picks').children) if (p.dataset.k) p.setAttribute('aria-pressed', p.dataset.k === S.pick);
  if (!x) return;
  const rows = x.live ? (x.trace || []).map((c) => [c.where.replace('Paystack, ', ''), c.text]) : [...x.job.log.map((l) => [clock(l.t), l.text]), ...x.job.findings.map((f) => [f.where, f.text])];
  $('log').replaceChildren(...rows.map(([a, b]) => { const li = el('<li><time></time><span></span></li>'); li.firstChild.textContent = a; li.lastChild.textContent = b; return li; }));
  $('refund')?.remove();
  if (x.live && x.verdict === 'received') { const b = on(el('<button id="refund" type="button">Refund this test payment</button>'), async () => { b.disabled = true; const r = await post('refund', { reference: x.ref }).catch(() => null); b.textContent = r?.ok ? 'Refund sent. Watching…' : 'Paystack would not refund it'; }); $('picks').append(b); }
}
function choose(k) { S.pick = k; S.run++; S.tx = null; S.past = []; hush(); home(); side(); }
function picks() {
  const list = Object.entries(TRANSFERS).map(([k, x]) => [k, x.name]); if (has.paystack) list.push(['paystack', 'Real Paystack test payment']);
  $('picks').replaceChildren(...list.map(([k, n]) => { const b = on(el('<button type="button"></button>'), () => { choose(k); if (innerWidth <= 900) scrollTo(0, 0); }); b.textContent = n; b.dataset.k = k; return b; }));
}
$('skip').onclick = () => { for (let i = 0; i < 6; i++) advance(10); };

picks(); home(); side();
await ready; picks();
const back = new URLSearchParams(location.search).get('reference') || '';
if (has.paystack && /^payonce_[a-f0-9]{24}$/.test(back)) {
  history.replaceState(null, '', location.pathname);
  S.pick = 'paystack'; S.tx = { live: true, ref: back, chat: [], agent: false }; track(); watchLive(++S.run);
}
side();
