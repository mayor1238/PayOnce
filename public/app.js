// A made-up bank app with PayOnce built in. The bank moves the money and shows each step.
// When a transfer sticks, PayOnce rings the owner, explains, listens and acts.
import { AMOUNT, TRANSFERS, clock, naira, startAt } from './engine/payments.js';
import { wantsByRules } from './engine/agent.js';
import { CLOSES } from './engine/errand.js';
import * as T from './engine/talk.js';
import * as P from './engine/printjob.js';
import { printShop } from './print.js';
import { AGENT, ERRAND, LANGS, SAY } from './engine/words.js';
import { chime, has, hush, gotSound, listen, meter, post, prepare, quiet, ready, ring, say, talkTo, unlisten } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const on = (node, fn) => { node.onclick = fn; return node; };
const txt = (node, s) => { if (node.textContent !== s) node.textContent = s; return node; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const svg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  cube: svg('<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>'),
  home: svg('<path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/>'), list: svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'), link: svg('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'), go: svg('<path d="m9 5 7 7-7 7"/>', 2.5), play: svg('<path d="M8 5v14l11-7z"/>'),
  back: svg('<path d="m15 5-7 7 7 7"/>', 2.5), del: svg('<path d="M9 6h11v12H9l-6-6zM12 10l4 4m0-4-4 4"/>'), out: svg('<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'), send: svg('<path d="M7 17 17 7M8 7h9v9"/>', 2.5),
  finger: svg('<path d="M12 11v3a9 9 0 0 1-2 6M8 20a12 12 0 0 0 1-6v-3a3 3 0 0 1 6 0v3c0 2 0 4-1 6M5 17c.6-1.400 1-3 1-5a6 6 0 0 1 12 0v4M5 7a9 9 0 0 1 14 0"/>', 1.8),
  call: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.600 2.500 9.500 3l1.300 4.200-2 2a14 14 0 0 0 6 6l2-2 4.200 1.300.5 2.900c0 2-1.600 3.600-3.600 3.400C10.400 20.200 3.800 13.600 3.200 6.100 3 4.100 4.600 2.500 6.600 2.500Z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a7 7 0 0 1-6 6.900V21h-2v-3.100A7 7 0 0 1 5 11h2a5 5 0 0 0 10 0Z"/></svg>',
};
const START = 84250.5, ME = 'Tola Adeyemi';
const BANKS = ['Access Bank', 'First Bank', 'Fidelity Bank', 'GTBank', 'Kuda', 'Moniepoint', 'OPay', 'PalmPay', 'UBA', 'Union Bank', 'Zenith Bank'];
const PEOPLE = [{ name: 'Iya Bose Stores', short: 'Iya Bose', no: '0123456789', bank: 'GTBank' }, { name: 'Chidi Okafor', short: 'Chidi', no: '3012345678', bank: 'First Bank' }, { name: 'Amina Bello', short: 'Amina', no: '2098765432', bank: 'Zenith Bank' }];
const OTHERS = ['Ngozi Eze', 'Tunde Adebayo', 'Halima Musa', 'Sade Ojo', 'Kelechi Obi'];
const whose = (no, bank) => PEOPLE.find((p) => p.no === no) || (() => { const name = OTHERS[[...no].reduce((n, d) => n + +d, 0) % OTHERS.length]; return { name, short: name.split(' ')[0], no, bank }; })();
const money = (n) => `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const initials = (s) => s.split(' ').slice(0, 2).map((w) => w[0]).join('');
const tint = (s) => ['#d9efe4', '#ffe9ae', '#dbe6ff', '#ffdcd2'][s.length % 4];
const face = (p) => `<i class="face" style="background:${tint(p.name)}">${initials(p.name)}</i>`;

const S = { pick: 'stuck', lang: 'en', screen: 'login', txs: [], jobs: [], latest: null, pickPrint: 'queued', tx: null, call: null, hide: false };
const A = () => AGENT[S.lang];

const { alt, at, fit } = T;

// ---------- Money on the account ----------
const moves = (x) => (x.live ? [] : x.print ? [
  { name: `3D print: ${x.model}`, note: P.isOpen(x) ? 'Not confirmed' : P.shipped(x) ? 'Shipped' : 'Paid once', n: -x.price, x },
  ...(P.refunded(x) ? [{ name: 'Print refund', note: x.model, n: x.price, x }] : []),
] : [
  { name: x.to.name, note: `Transfer, ${at(x, 0).slice(0, 5)}`, n: -x.amount, x },
  ...(x.job.findings.some((f) => f.refunded) ? [{ name: 'Refund', note: `From ${x.to.short}’s bank`, n: x.amount, x }] : []),
  ...(x.job.runs.length > 1 ? [{ name: x.to.name, note: `${alt(x)}, sent by PayOnce as you asked`, n: -x.amount, x }] : []),
]);
const every = () => [...S.txs, ...S.jobs].sort((a, b) => (b.at || 0) - (a.at || 0));
const all = () => every().flatMap((x) => moves(x).reverse());
const balance = () => START + all().reduce((n, m) => n + m.n, 0);
const isOpen = (x) => !x.live && (x.print ? P.isOpen(x) : T.isOpen(x));
const look = (x) => (x.print ? shop3d.order(x) : status(x));
const TABS = [['home', 'Home', 'home', () => home()], ['shop', '3D print', 'cube', () => shop3d.shop()], ['activity', 'Activity', 'list', () => activity()], ['agent', 'PayOnce', 'call', () => agent()]];
function show(name, ...nodes) {
  const fresh = name !== S.screen; S.screen = name; const v = $('view'), y = v.scrollTop; v.className = name + (fresh ? ' enter' : ''); v.replaceChildren(...nodes); v.scrollTop = fresh ? 0 : y;
  $('nav').hidden = !TABS.some(([k]) => k === name);
  $('nav').replaceChildren(...TABS.map(([k, label, icon, fn]) => { const b = on(el(`<button type="button" ${k === name ? 'aria-current="page"' : ''}>${I[icon]}<span>${label}</span></button>`), fn); if (k === 'home' && every().some(isOpen)) b.classList.add('dot'); return b; }));
}
const bar = (title, back) => { const b = el(`<header class="bar"><button type="button" aria-label="Back">${I.back}</button><h2></h2></header>`); txt(b.lastChild, title); on(b.firstChild, back); return b; };

// ---------- Number pad ----------
let typed = null;
addEventListener('keydown', (e) => { if (typed && !/INPUT|SELECT/.test(e.target.tagName) && (/^\d$/.test(e.key) || e.key === 'Backspace')) { e.preventDefault(); typed(e.key); } });
function pad(count, done, extra) {
  let got = 0, over = false;
  const p = el(`<div class="pad"><div class="dots" role="img" aria-label="0 of ${count} entered">${'<i></i>'.repeat(count)}</div><div class="keys"></div></div>`);
  const press = (k) => {
    if (over) return; navigator.vibrate?.(8); got = k === 'Backspace' ? Math.max(0, got - 1) : got + 1;
    [...p.firstChild.children].forEach((d, i) => d.classList.toggle('on', i < got)); p.firstChild.setAttribute('aria-label', `${got} of ${count} entered`);
    if (got === count) { over = true; typed = null; setTimeout(done, 180); }
  };
  const key = (html, fn, label) => p.lastChild.append(on(el(`<button type="button" ${label ? `aria-label="${label}"` : ''}>${html}</button>`), fn));
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) key(n, () => press(String(n)));
  extra ? key(extra, () => { over = true; typed = null; done(); }, 'Use fingerprint') : p.lastChild.append(el('<span></span>'));
  key(0, () => press('0')); key(I.del, () => press('Backspace'), 'Delete');
  typed = press; return p;
}

// ---------- Signing in ----------
function login() {
  const v = el(`<section class="in"><div class="logo"><b>P</b>PayOnce</div><div class="hi"><i class="face big" style="background:#ffe9ae">${initials(ME)}</i><h2>Welcome back, Tola</h2><p>Enter your 6-digit passcode</p></div></section>`);
  v.append(pad(6, home, I.finger), el('<p class="hint">Demo: tap any 6 numbers. Don’t use your real passcode.</p>')); show('login', v);
}

// ---------- The road the money travels ----------
// Where the money is right now: 0 you, 1 the switch, 2 the other bank.
function spot(x) {
  const v = x.live ? x.verdict : x.job.verdict;
  if (!x.live && x.job.runs.length > 1) return x.job.state === 'sent' ? [2, 'good'] : [1, 'busy'];
  if (v === 'received') return [2, 'good']; if (v === 'reversed') return [0, 'good'];
  if (v === 'failed' || v === 'declined') return [x.live || x.t - TRANSFERS[x.scenario].rejected > 20 ? 1 : 2, 'bad'];
  if (x.live) return v ? [1, 'stuck'] : [.5, 'busy'];
  return x.t >= T.STUCK_AFTER ? [1, 'stuck'] : [x.t < 10 ? .5 : 1, 'busy'];
}
function road(x, ask) {
  const r = el(`<div class="road"><i class="line"></i><i class="gone"></i><div class="hubs"></div><i class="coin" aria-hidden="true">₦</i></div>`), tag = ask ? 'button type="button"' : 'div';
  [[initials(ME), 'You'], [I.link, x.live ? 'Paystack' : 'NIBSS'], ['', '']].forEach(([a, b], i) => { const n = el(`<${tag} class="hub"><i>${a}</i><span>${b}</span></${tag.split(' ')[0]}>`); if (ask) on(n, () => ask(i, n)); r.querySelector('.hubs').append(n); });
  drive(r, x); return r;
}
function drive(r, x) {
  const [at, mood] = spot(x), end = r.querySelector('.hubs').lastChild, bank = !x.live && x.job.runs.length > 1 ? alt(x) : x.live ? 'Shop' : x.to.bank;
  r.dataset.mood = mood; r.style.setProperty('--at', at / 2); txt(end.lastChild, bank); txt(end.firstChild, initials(bank));
}

// ---------- Home ----------
const PAST = [{ name: 'Salary', note: 'Yesterday', n: 60000 }, { name: 'Electricity', note: 'Tuesday', n: -5000 }, { name: 'Airtime', note: 'Monday', n: -1000 }];
function row(m) {
  const wait = m.x && m.n < 0 && isOpen(m.x), inner = `<i class="dir ${m.n > 0 ? 'plus' : ''}">${I.send}</i><span>${m.name}<small>${wait ? `<em>${m.x.print ? 'Not confirmed' : 'Not yet delivered'}</em>` : m.note}</small></span><b class="${m.n > 0 ? 'plus' : ''}">${m.n > 0 ? '+' : '−'}${money(Math.abs(m.n))}</b>`;
  return m.x ? on(el(`<li><button type="button">${inner}</button></li>`), () => look(m.x)) : el(`<li><div>${inner}</div></li>`);
}
let shown = START;
function roll(node) { // the balance counts to its new value
  const to = balance(), from = shown; shown = to; if (S.hide) return txt(node, '₦ ••••••'); if (from === to) return txt(node, money(to));
  const t0 = performance.now(), step = (t) => { const k = Math.min(1, (t - t0) / 700); txt(node, S.hide ? '₦ ••••••' : money(k < 1 ? Math.round(from + (to - from) * (1 - (1 - k) ** 3)) : to)); if (k < 1 && node.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step);
}
function home() {
  typed = null;
  const v = el(`<section><header class="hello"><i class="face" style="background:#ffe9ae">${initials(ME)}</i><div>Good day,<b>Tola</b></div><button class="demo" type="button">Demo</button><button class="icon" type="button" aria-label="Sign out">${I.out}</button></header>
    <div class="card"><p>Available balance <button type="button" aria-label="Show or hide balance">${I.eye}</button></p><strong></strong><button class="cta" type="button">${I.send}Transfer money</button></div>
    <div class="live"></div><button class="promo" type="button"><i>${I.cube}</i><span><b>3D print shop</b><small>Upload, pay once, watch it print</small></span>${I.go}</button><h3>Send to</h3><div class="people"></div><h3>Recent</h3><ul class="tx"></ul></section>`);
  on(v.querySelector('.demo'), () => { $('side').classList.add('open'); scrollTo(0, 0); }); on(v.querySelector('.icon'), login);
  const amt = v.querySelector('.card strong'); roll(amt); on(v.querySelector('.card p button'), () => { S.hide = !S.hide; roll(amt); });
  on(v.querySelector('.cta'), () => to());
  on(v.querySelector('.promo'), () => shop3d.shop());
  for (const x of S.jobs.filter((j) => !P.shipped(j) && !P.refunded(j))) { const c = on(el('<button class="track" type="button"><span class="who2"><b></b><small></small></span></button>'), () => look(x)); txt(c.querySelector('b'), `3D print: ${x.model}`); c.append(shop3d.strip(x)); c.x = x; v.querySelector('.live').append(c); }
  for (const x of S.txs.filter(isOpen)) { const c = on(el(`<button class="track" type="button"><span class="who2"><b></b><small></small></span></button>`), () => status(x)); txt(c.querySelector('b'), `${naira(x.amount)} to ${x.to.short}`); c.append(road(x)); c.x = x; v.querySelector('.live').append(c); }
  for (const p of PEOPLE) v.querySelector('.people').append(on(el(`<button type="button">${face(p)}<span>${p.short}</span></button>`), () => to(p)));
  v.querySelector('.people').append(on(el(`<button type="button"><i class="face new">+</i><span>New</span></button>`), () => to()));
  v.querySelector('.tx').append(...[...all(), ...PAST].slice(0, 5).map(row)); show('home', v); glance(); side();
}
function glance() { for (const c of $('view').querySelectorAll('.track')) { if (c.x.print) { shop3d.dress(c.querySelector('.strip'), c.x); continue; } txt(c.querySelector('small'), T.headline(c.x)[1]); drive(c.querySelector('.road'), c.x); } }

// ---------- Activity ----------
function activity() {
  const v = el(`<section><h2 class="page-title">Activity</h2><input class="find" type="search" placeholder="Search a name" aria-label="Search a name"><div class="tabs" role="group" aria-label="Show"></div><ul class="tx"></ul><p class="hint" hidden>Nothing here.</p></section>`), q = v.querySelector('.find');
  const kinds = { All: () => true, 'Money in': (m) => m.n > 0, 'Money out': (m) => m.n < 0, 'Not delivered': (m) => m.x && m.n < 0 && isOpen(m.x) };
  const draw = () => { const list = [...all(), ...PAST].filter(kinds[S.kind || 'All']).filter((m) => m.name.toLowerCase().includes(q.value.trim().toLowerCase())); v.querySelector('.tx').replaceChildren(...list.map(row)); v.querySelector('.hint').hidden = list.length > 0; v.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === (S.kind || 'All'))); };
  for (const k of Object.keys(kinds)) v.querySelector('.tabs').append(on(el(`<button type="button">${k}</button>`), () => { S.kind = k; draw(); }));
  q.oninput = draw; draw(); show('activity', v);
}

// ---------- The PayOnce tab ----------
const HELLO = { en: 'Hello Tola. If your transfer gets stuck, I will call you.', pcm: 'How far Tola. If your transfer hang, I go call you.', yo: 'Ẹ n lẹ́ Tola. Tí owó tí o fi ránṣẹ́ bá há, màá pè ọ́.' };
function agent() {
  const x = every()[0], v = el(`<section><div class="meet"><div class="orb">${I.call}</div><h2>PayOnce</h2><p></p><button class="sun wide" type="button">${I.call}<span></span></button></div><h3>It speaks your language</h3><div class="langs"></div><h3>What it decided</h3><ol class="why"></ol></section>`);
  txt(v.querySelector('.meet p'), x ? now(x) : 'I watch your orders and transfers. If one goes quiet, I call you, tell you what is known and stop you paying twice.');
  txt(v.querySelector('.meet span'), x ? x.print ? `Talk about your ${x.model}` : `Talk about ${naira(x.amount)} to ${x.to.short}` : 'Order or send first'); const b = v.querySelector('.meet button'); b.disabled = !x; on(b, () => dial(x));
  for (const [k, name] of Object.entries(LANGS)) v.querySelector('.langs').append(on(el(`<button type="button" aria-pressed="${k === S.lang}">${I.play}${name}</button>`), () => { S.lang = k; v.querySelectorAll('.langs button').forEach((n, i) => n.setAttribute('aria-pressed', Object.keys(LANGS)[i] === k)); txt(v.querySelector('.meet p'), HELLO[k]); say(HELLO[k], k); }));
  const list = x && !x.live ? [...x.job.log].reverse() : []; if (x && !x.live) startAt(x.start);
  v.querySelector('.why').append(...(list.length ? list.map((l) => { const li = el('<li><time></time><span></span></li>'); txt(li.firstChild, clock(l.t)); txt(li.lastChild, x.print ? P.flip(x, l.text) : fit(x, l.text)); return li; }) : [el('<li><span>Nothing yet. Every decision will be listed here with its time.</span></li>')]));
  show('agent', v);
}

// ---------- Transfer: who, how much, check, PIN ----------
function to(p) {
  if (S.pick === 'paystack') return paystack();
  if (p) return amount(p);
  const v = el(`<section class="form"><label>Account number<input inputmode="numeric" maxlength="10" autocomplete="off" placeholder="10 digits"></label><label>Bank<select><option value="">Choose bank</option>${BANKS.map((b) => `<option>${b}</option>`).join('')}</select></label><div class="name" role="status"></div><button class="go wide" type="button" disabled>Next</button><h3>Saved</h3><ul class="tx"></ul><p class="hint">This bank is made up, so any 10 numbers work.</p></section>`);
  const no = v.querySelector('input'), bank = v.querySelector('select'), name = v.querySelector('.name'), go = v.querySelector('.go'); let found, n = 0;
  const look = async () => {
    no.value = no.value.replace(/\D/g, ''); found = null; go.disabled = true; const mine = ++n; name.className = 'name';
    if (no.value.length < 10 || !bank.value) return txt(name, '');
    txt(name, 'Checking the name…'); await wait(600); if (mine !== n) return;
    found = { ...whose(no.value, bank.value), bank: bank.value }; txt(name, found.name); name.classList.add('ok'); go.disabled = false;
  };
  no.oninput = look; bank.onchange = look; on(go, () => amount(found));
  for (const q of PEOPLE) v.querySelector('.tx').append(on(el(`<li><button type="button">${face(q)}<span>${q.name}<small>${q.bank}, ${q.no}</small></span></button></li>`), () => amount(q)));
  show('to', bar('Transfer money', home), v);
}
function amount(p) {
  const v = el(`<section class="form"><div class="who">${face(p)}<span><b>${p.name}</b><small>${p.bank}, ${p.no}</small></span></div><label>Amount<span class="naira"><i>₦</i><input inputmode="numeric" autocomplete="off" placeholder="0" maxlength="9"></span></label><p class="err" role="alert"></p><div class="quick">${[2000, 5000, 15000, 20000].map((n) => `<button type="button" data-n="${n}">${naira(n)}</button>`).join('')}</div><label>What is it for? (optional)<input class="for" maxlength="40" autocomplete="off" placeholder="Rice and oil"></label><button class="go wide" type="button" disabled>Next</button></section>`);
  const i = v.querySelector('.naira input'), go = v.querySelector('.go'), val = () => +i.value.replace(/\D/g, '');
  const check = () => { const n = val(); i.value = n ? n.toLocaleString('en-NG') : ''; const bad = n > balance() ? `You have ${money(balance())}` : n && n < 100 ? 'The smallest transfer is ₦100' : ''; txt(v.querySelector('.err'), bad); go.disabled = !n || !!bad; };
  i.oninput = check; v.querySelectorAll('.quick button').forEach((b) => on(b, () => { i.value = b.dataset.n; check(); }));
  on(go, () => review(p, val(), v.querySelector('.for').value.trim()));
  show('amount', bar('Transfer money', () => to()), v);
}
function sheet(...nodes) { const s = el('<div class="shade"><div class="sheet" role="dialog" aria-modal="true"></div></div>'); s.firstChild.append(...nodes); s.onclick = (e) => { if (e.target === s) close(); }; $('over').replaceChildren(s); }
const close = () => { typed = null; $('over').replaceChildren(); };
function review(p, n, why) {
  const first = S.txs.find((x) => isOpen(x) && x.to.no === p.no);
  if (first) { // Paying the same person while the first payment is open is the mistake PayOnce exists to stop.
    const s = el(`<div class="stop"><h2>Wait. Your first transfer is still open</h2><p>${naira(first.amount)} to ${p.name} has not finished. If you send again now, you could pay twice.</p><button class="go wide" type="button">See the first transfer</button><button class="ghost wide" type="button">${I.call}Talk to PayOnce</button></div>`);
    on(s.children[2], () => { close(); status(first); }); on(s.children[3], () => { close(); status(first); dial(first); }); return sheet(s);
  }
  const s = el(`<div><h2 class="big">${money(n)}</h2><dl><dt>To</dt><dd>${p.name}</dd><dt>Bank</dt><dd>${p.bank}</dd><dt>Account</dt><dd>${p.no}</dd><dt>Fee</dt><dd>₦0.00</dd></dl></div>`);
  s.append(slide(`Slide to send ${naira(n)}`, () => { const q = el('<div><h2>Enter your 4-digit PIN</h2><p class="hint">Demo: any 4 numbers. Don’t use your real PIN.</p></div>'); q.append(pad(4, () => { close(); begin(p, n, why); })); sheet(q); }));
  sheet(s);
}
function slide(label, done) {
  const s = el(`<div class="slide" role="button" tabindex="0" aria-label="${label}. Press Enter or slide right"><span>${label}</span><i>${I.go}</i></div>`), k = s.lastChild; let from = null, far = 0, over = false;
  const put = (d) => { far = Math.max(0, Math.min(1, d / (s.clientWidth - k.offsetWidth - 10))); s.style.setProperty('--far', far); k.style.transform = `translateX(${far * (s.clientWidth - k.offsetWidth - 10)}px)`; };
  const win = () => { if (over) return; over = true; navigator.vibrate?.(20); s.classList.add('won'); put(1e4); setTimeout(done, 260); };
  s.onpointerdown = (e) => { from = e.clientX; s.setPointerCapture(e.pointerId); s.classList.add('held'); }; s.onpointermove = (e) => { if (from !== null && !over) put(e.clientX - from); };
  s.onpointerup = s.onpointercancel = () => { s.classList.remove('held'); if (from !== null && !over) far > .8 ? win() : put(0); from = null; };
  s.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); win(); } }; return s;
}
function begin(p, n, why) {
  const d = new Date(), x = { to: p, amount: n, why, scenario: S.pick, t: 0, start: d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(), ref: `PO${Date.now().toString().slice(-10)}`, called: false, said: '', heard: [], at: Date.now() };
  T.begin(x); S.txs.unshift(x); status(x);
  if (!['ok', 'late'].includes(x.scenario)) { prepare(opening(x), S.lang); prepare(WAIT[S.lang], S.lang); } // the greeting is ready before the phone rings
}

// ---------- The journey of the money, as the bank can see it ----------
function steps(x) {
  if (x.live) {
    const v = x.verdict, text = x.trace?.[0]?.text || '';
    const s = [['done', 'Payment opened', ''], [v === 'received' || v === 'reversed' || (v === 'failed' && /success/.test(text)) ? 'done' : v === 'declined' ? 'bad' : v ? 'stuck' : 'now', 'Checked with Paystack', '']];
    s.push(v === 'reversed' ? ['done', 'Money back to you', ''] : v === 'failed' ? ['now', 'Coming back to you', ''] : [v === 'received' ? 'done' : '', 'Received by shop', '']);
    return s;
  }
  return T.steps(x);
}
function headline(x) {
  if (!x.live) return T.headline(x);
  return { received: ['good', 'Successful'], failed: ['slow', 'Refunding'], reversed: ['good', 'Refunded'], declined: ['slow', 'Payment refused'], unfinished: ['slow', 'Payment not finished'] }[x.verdict] || (x.verdict ? ['slow', 'Delayed'] : ['busy', 'Processing']);
}
function status(x) {
  S.tx = x;
  const v = el(`<section class="status"><div class="trip"><span class="to"></span><strong></strong><p class="tone"></p><p class="answer"></p></div><div class="paper"><ol class="steps"></ol><p class="bubble"></p></div><div class="watch"></div><div class="paper left"><h3>Transaction details</h3><dl></dl></div><button class="go wide again" type="button">Transfer again</button></section>`);
  // Tap a stop to hear what that bank says right now.
  v.querySelector('.answer').before(road(x, (i, n) => { x.asked = x.asked === i ? null : i; v.querySelectorAll(".hub").forEach((m) => m.classList.toggle('on', m === n && x.asked === i)); paint(); })); x.asked = null;
  on(v.querySelector('.again'), () => (x.live ? home() : review(x.to, x.amount, x.why)));
  txt(v.querySelector('strong'), money(x.amount)); txt(v.querySelector('.to'), `Transfer to ${x.to.name}`);
  const rows = x.live ? [['Transaction no.', x.ref]] : [['Recipient', `${x.to.name}\n${x.to.bank} | ${x.to.no}`], ...(x.why ? [['For', x.why]] : []), ['Transaction no.', x.ref], ['Date', new Date().toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + at(x, 0)]];
  for (const [a, b] of rows) { const dd = el('<dd></dd>'); dd.textContent = b; v.querySelector('dl').append(el(`<dt>${a}</dt>`), dd); }
  show('status', bar('Transfer status', home), v); paint();
}
function paint() {
  side(); const x = S.tx, v = $('view').querySelector('.status'); if (!x || !v) return;
  const [kind, title] = headline(x); v.dataset.tone = kind; txt(v.querySelector('.tone'), title); drive(v.querySelector('.road'), x);
  const f = x.live ? [null, x.trace?.[0], x.trace?.[1]][x.asked] : x.job.findings[x.asked]; txt(v.querySelector('.answer'), x.asked == null ? 'Tap a stop to ask it where the money is' : f ? `${f.where.replace('Buyer’s', 'Your').replace('Seller’s bank', x.to.bank)}: ${f.text}` : 'You opened this payment.');
  const mood = spot(x).join(); if (x.mood && x.mood !== mood && !S.call) { if (/good/.test(mood)) chime(); else if (/bad/.test(mood)) chime(false); } x.mood = mood;
  txt(v.querySelector('.bubble'), x.live ? x.trace?.[0]?.text || 'Asking Paystack…' : T.hint(x));
  const html = steps(x), key = JSON.stringify(html);
  if (x.drawn !== key || !v.querySelector('.steps').children.length) { x.drawn = key; v.querySelector('.steps').replaceChildren(...html.map(([c, a, when]) => { const li = el(`<li class="${c}"><b></b><time></time></li>`); txt(li.firstChild, a); txt(li.lastChild, when || ''); return li; })); }
  const ok = (x.live ? x.verdict : x.job.verdict) === 'received', w = v.querySelector('.watch'), words = x.called ? now(x) : ok ? `${x.live ? 'They' : x.to.short} can’t see it? PayOnce can check with both banks.` : 'PayOnce is following this transfer. It will call you if anything delays it.';
  if (w.dataset.k !== words) { w.dataset.k = words; w.replaceChildren(el(`<span class="mark">${I.call}</span>`), txt(el('<p></p>'), words)); if (x.called || ok) w.append(on(el('<button type="button">Call PayOnce</button>'), () => dial(x))); }
}

// ---------- What PayOnce knows, in one breath ----------
const now = (x) => (x.print ? P.now(x, S.lang) : x.live ? SAY[S.lang][x.verdict || 'unknown'].buyer : T.now(x, S.lang));
const opening = (x) => (x.print ? P.opening(x, S.lang) : x.live ? `${A().landed} ${now(x)}` : T.opening(x, S.lang));
const keyOf = (x) => (x.print ? P.keyOf(x) : x.live ? x.verdict : T.keyOf(x));

// It rings once when there is trouble. After that it speaks only when something changes.
function notice(x) {
  const key = keyOf(x), v = x.live ? x.verdict : x.job.verdict; // a print order has no verdict, only a state
  if (!x.called) {
    const trouble = x.print ? P.trouble(x) : x.live ? v && v !== 'received' : v === 'failed' || (x.t >= T.STUCK_AFTER && ['pending', 'unknown'].includes(v));
    if (!trouble || S.call) return;
    x.called = true; x.said = key; return incoming(x);
  }
  if (key === x.said) return; x.said = key;
  const c = S.call;
  if (c?.x === x && c.stage === 'live') { if (c.mode === 'speaking' || c.mode === 'thinking') c.news = true; else talk(now(x)); }
  else if (c?.x !== x) toast(x);
}
let gone;
function toast(x) {
  const t = on(el(`<button type="button"><span class="mark">${I.call}</span><span><b>PayOnce</b></span></button>`), () => { $('toast').replaceChildren(); look(x); });
  t.lastChild.append(now(x)); $('toast').replaceChildren(t); clearTimeout(gone); gone = setTimeout(() => $('toast').replaceChildren(), 9000);
}

// ---------- The call ----------
const WAIT = { en: 'Okay, let me check that for you.', pcm: 'Okay, make I check am for you.', yo: 'Ó dáa, jẹ́ kí n yẹ̀ ẹ́ wò fún ọ.' };
const langs = () => `<select aria-label="Language">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
function incoming(x) {
  const c = S.call = { x, stage: 'ring' };
  const v = el(`<section class="call ring" aria-label="Incoming call"><div class="top">${langs()}</div><div class="caller"><div class="orb">${I.call}</div><h2>PayOnce</h2><p>Your money assistant is calling</p><p class="about"></p><p>It never asks for your PIN</p></div><div class="pick"><button class="no" type="button"><i>${I.call}</i>Decline</button><button class="yes" type="button"><i>${I.call}</i>Answer</button></div></section>`);
  txt(v.querySelector('.about'), x.print ? `About your 3D print: ${x.model}` : x.live ? 'About your Paystack payment' : `About your ${naira(x.amount)} to ${x.to.short}`);
  v.querySelector('select').onchange = (e) => { S.lang = e.target.value; prepare(opening(x), S.lang); prepare(WAIT[S.lang], S.lang); };
  prepare(opening(x), S.lang); on(v.querySelector('.no'), hang); on(v.querySelector('.yes'), () => connect(c)); $('over').replaceChildren(v); ring();
  setTimeout(() => { if (S.call === c && c.stage === 'ring') { hang(); toast(x); } }, 40000);
}
function dial(x, first) { if (S.call) return; x.called = true; x.said = keyOf(x); connect(S.call = { x }, first); }
function connect(c, first) {
  quiet(); Object.assign(c, { stage: 'live', began: Date.now(), muted: false, misses: 0, turn: 0, mode: 'speaking' });
  const v = el(`<section class="call live" aria-label="Call with PayOnce"><div class="top"><span class="time">00:00</span>${langs()}</div><div class="caller"><div class="orb"><i></i><i></i>${I.call}</div><p class="mode" role="status"></p></div><div class="mini"></div><div class="talk"><p class="you"></p><p class="it" aria-live="polite"></p><p class="did" hidden></p></div><div class="chips"></div><form hidden><input maxlength="300"><button type="submit">Send</button></form><div class="pick"><button class="type" type="button"><i>${svg('<path d="M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8"/>')}</i><span>Type</span></button><button class="no" type="button"><i>${I.call}</i><span>End</span></button><button class="mic" type="button"><i>${I.mic}</i><span></span></button></div></section>`);
  v.querySelector('select').onchange = (e) => { S.lang = e.target.value; chips(); talk(now(c.x)); };
  const form = v.querySelector('form'), box = form.firstChild;
  on(v.querySelector('.type'), () => { form.hidden = !form.hidden; if (!form.hidden) { if (c.mode === 'listening') { unlisten(); mode('idle'); } box.focus(); } });
  form.onsubmit = (e) => { e.preventDefault(); const s = box.value.trim(); box.value = ''; if (s) hear(s); };
  on(v.querySelector('.no'), hang);
  on(v.querySelector('.mic'), () => { if (c.mode === 'listening') { c.muted = true; unlisten(); return mode('idle'); } c.muted = false; c.misses = 0; hush(); c.turn++; ear(); });
  v.querySelector('.mini').append(c.x.print ? shop3d.strip(c.x) : road(c.x)); meter.on = (n) => v.style.setProperty('--loud', n.toFixed(2)); $('over').replaceChildren(v); chips(); tickClock(c); if (first) hear(first); else talk(opening(c.x));
}
async function tickClock(c) { while (S.call === c) { const s = Math.floor((Date.now() - c.began) / 1000), two = (n) => String(n).padStart(2, '0'); txt($('over').querySelector('.time'), `${two(Math.floor(s / 60))}:${two(s % 60)}`); const r = $('over').querySelector('.road'); if (r) drive(r, c.x); const p = $('over').querySelector('.strip'); if (p) shop3d.dress(p, c.x); await wait(500); } }
function hang() { quiet(); hush(); unlisten(); S.call = null; $('over').replaceChildren(); if (S.screen === 'status') paint(); else if (S.screen === 'order') shop3d.paint(); else if (S.screen === 'home') home(); else if (S.screen === 'agent') agent(); }
function mode(m, words) {
  const c = S.call, v = $('over').querySelector('.live'); if (!c || !v) return; c.mode = m; v.dataset.mode = m;
  txt(v.querySelector('.mode'), words || { speaking: 'Speaking', listening: A().hearing, thinking: c.x.print ? 'Checking the printer…' : 'Checking the banks…', idle: 'Tap Talk to speak' }[m]);
  txt(v.querySelector('.mic span'), m === 'listening' ? 'Mute' : A().talk); v.querySelector('input').placeholder = A().place; v.querySelector('input').setAttribute('aria-label', A().place);
}
function chips() {
  const c = S.call, box = $('over').querySelector('.chips'); if (!box) return; const { x } = c;
  const list = x.print ? (P.state(x) === 'confirm' ? P.YESNO[S.lang] : P.isOpen(x) && x.job.w.runs.length < 2 ? P.SAYINGS[S.lang] : P.SAYINGS[S.lang].slice(1, 2)) : x.live || ['left', 'sent', 'tell'].includes(x.job.state) ? A().chips.slice(0, 1) : x.job.state === 'confirm' ? [ERRAND[S.lang].yes, A().chips[2]] : [...A().chips.slice(0, 2), { en: 'Reverse it', pcm: 'Reverse am', yo: 'Dá owó mi padà' }[S.lang]];
  box.replaceChildren(...list.map((s) => { s = x.print ? P.flip(x, s) : fit(x, s); return txt(on(el('<button type="button"></button>'), () => hear(s)), s); }));
}
async function talk(text) {
  const c = S.call; if (c?.stage !== 'live') return; unlisten(); const mine = ++c.turn; c.news = false;
  const it = $('over').querySelector('.it'); it.replaceChildren(...text.split(' ').flatMap((w, i) => { const n = txt(el('<span></span>'), w); n.style.animationDelay = `${i * .32}s`; return [n, ' ']; })); it.parentNode.scrollTop = 0; it.classList.add('hold'); mode('speaking', has.voice ? 'Connecting the voice…' : ''); chips();
  const r = await say(text, S.lang, () => { if (c.turn === mine) { it.classList.remove('hold'); mode('speaking'); } }); if (S.call !== c || c.turn !== mine || r === 'cut') return;
  if (c.news) return talk(now(c.x)); ear();
}
async function ear() {
  const c = S.call; if (c?.stage !== 'live') return; const mine = c.turn;
  if (c.muted || c.misses > 1 || !$('over').querySelector('form').hidden) return mode('idle');
  mode('listening'); const r = await listen(S.lang); if (S.call !== c || c.turn !== mine || r.fail === 'cut') return;
  if (r.text) { c.misses = 0; return hear(r.text); }
  if (r.fail === 'blocked') { c.muted = true; $('over').querySelector('form').hidden = false; return mode('idle', A().blocked); }
  c.misses++; ear();
}

// Anything the person says, taps or types comes through here.
async function hear(text) {
  const c = S.call; if (c?.stage !== 'live') return; const { x } = c, mine = ++c.turn;
  hush(); unlisten(); txt($('over').querySelector('.you'), `“${text}”`); mode('thinking');
  if (x.live) { await poll(x); x.said = keyOf(x); return c.turn === mine && talk(now(x)); }
  if (!x.heard.length) x.heard.push({ who: 'it', text: opening(x) });
  // If the answer takes a moment, say so, as a person would.
  let filler = null; const slow = setTimeout(() => { if (S.call === c && c.turn === mine) filler = say(WAIT[S.lang], S.lang); }, 600);
  const r = await talkTo(x.print ? { print: true, text, lang: S.lang, history: x.heard, model: x.model, price: x.price, case: x.case, first: x.first, t: x.t, told: x.told } : { text, lang: S.lang, history: x.heard, to: x.to, amount: x.amount, scenario: x.scenario, t: x.t, told: x.told });
  clearTimeout(slow); if (r?.reply) gotSound(r.reply, S.lang, r.sound); if (filler) await filler;
  if (S.call !== c || c.turn !== mine) return;
  // No server: simple rules still do the right thing.
  if (x.print) {
    const got = r || (P.state(x) === 'confirm' && /^\W*(yes|yeah|ok|sure|go ahead|oya|b[eẹ])/i.test(text) ? { wants: 'yes' } : P.wantsByRules(P.flip(x, text)));
    P.tell(x, got, P.flip(x, text), r && r.source !== 'rules' ? 'ai' : 'rules'); x.said = keyOf(x); shop3d.paint();
    const did = $('over').querySelector('.did'), done = { switch: P.onPrinter(x) ? 'White had started. Kept it' : 'Red, only if white has not started', keep: 'Keeping white', stop: P.onPrinter(x) ? 'Nothing else will be ordered' : 'Cancel request sent', yes: 'Ordering red' }[got.wants]; did.hidden = !done; if (done) txt(did, P.flip(x, done));
    const reply = r?.reply || (got.wants === 'unclear' ? A().unclear : now(x)); x.heard.push({ who: 'me', text }, { who: 'it', text: reply }); x.heard = x.heard.slice(-10); return talk(reply);
  }
  const got = r || (x.job.state === 'confirm' && /^\W*(yes|yeah|ok|sure|go ahead|send|oya|b[eẹ])/i.test(text) ? { wants: 'yes' } : wantsByRules(x.to.bank === 'OPay' ? T.swap(text) : text));
  T.tell(x, got, text, r?.source === 'rules' || !r ? 'rules' : 'ai'); x.said = keyOf(x); paint();
  const did = $('over').querySelector('.did'), done = { switch: `Will use ${alt(x)} if the first money comes back`, keep: 'Leaving it. Still watching', stop: 'Nothing else will be sent', reverse: 'Return request sent to the bank', yes: `Sending to ${alt(x)}` }[got.wants]; did.hidden = !done; if (done) txt(did, done);
  const reply = r?.reply || (got.wants === 'unclear' ? A().unclear : now(x));
  x.heard.push({ who: 'me', text }, { who: 'it', text: reply }); x.heard = x.heard.slice(-10); talk(reply);
}

// ---------- Time passing. The demo runs faster than life, and slower during a call ----------
function advance(by) {
  for (const x of S.txs) if (!x.live && x.t < CLOSES) { T.move(x, Math.min(CLOSES, x.t + by)); notice(x); }
  for (const x of S.jobs) if (!P.shipped(x) && !P.refunded(x) && x.t < 500) { P.move(x, x.t + Math.max(1, Math.round(S.call ? (x.told.length ? 2 : 1) : P.onPrinter(x) ? by / 1.6 : by / 2.5))); notice(x); }
  if (S.screen === 'order') shop3d.paint(); else if (S.screen === 'status') paint(); else if (S.screen === 'home' && every().length) { const k = JSON.stringify(all().map((m) => [m.n, isOpen(m.x)])); if (k !== S.homeKey) { S.homeKey = k; home(); } else { glance(); side(); } } else side();
}
setInterval(() => { if ((S.txs.some((x) => !x.live && x.t < CLOSES) || S.jobs.some((x) => !P.shipped(x) && !P.refunded(x))) && S.call?.stage !== 'ring') advance(S.call ? 4 : S.txs[0]?.t < T.STUCK_AFTER ? 5 : 10); }, 1000);

// ---------- Real Paystack test payments ----------
function paystack() {
  const v = el(`<section class="form"><div class="who"><i class="face" style="background:#dbe6ff">PS</i><span><b>PayOnce test shop</b><small>Paystack, test mode</small></span></div><h2 class="big">${money(AMOUNT)}</h2><button class="go wide" type="button">Continue to Paystack</button><p class="hint" role="status">Use a Paystack test card, never your own.</p></section>`), b = v.querySelector('.go');
  on(b, async () => {
    b.disabled = true; const j = await post('pay', {}).then((r) => r.json()).catch(() => ({}));
    if (/^https:\/\/([a-z]+\.)?paystack\.com\//.test(j.url || '')) { location.href = j.url; return; }
    b.disabled = false; txt(v.querySelector('.hint'), 'Paystack did not answer. Try again.');
  });
  show('amount', bar('Transfer money', home), v);
}
async function poll(x) {
  const r = await post('v1/check', { reference: x.ref, role: 'buyer', language: S.lang }).catch(() => null);
  const j = r?.ok ? await r.json() : { verdict: 'unknown', trace: [{ where: 'PayOnce', text: 'No answer from the server.' }] };
  x.verdict = j.verdict; x.trace = j.trace; if (S.screen === 'status') paint();
}
async function watchLive(x) {
  while (S.txs.includes(x)) { await poll(x); notice(x); if (x.verdict === 'reversed' || x.verdict === 'declined') return; await wait(4000); }
}

// ---------- Beside the phone ----------
function side() {
  const inShop = ['shop', 'order'].includes(S.screen); if (S.mode !== inShop) { S.mode = inShop; picks(); }
  const x = inShop ? (S.jobs.includes(S.latest) ? S.latest : S.jobs[0]) : S.tx && S.txs.includes(S.tx) ? S.tx : S.txs[0];
  txt(document.querySelector('.side .ask'), inShop ? 'What really happened at the printer?' : 'What happens to the money?'); txt(document.querySelector('.side .how'), inShop ? 'Choose, then order a print in the app. PayOnce isn’t told which one you picked.' : 'Choose, then make a transfer in the app. PayOnce isn’t told which one you picked.');
  $('skip').hidden = !x || x.live || (x.print ? P.shipped(x) || P.refunded(x) : x.t >= CLOSES); $('logbox').hidden = !x;
  txt($('about'), `This bank app, its people and its accounts are made up. ${S.pick === 'paystack' || x?.live ? 'These checks are real calls to Paystack in test mode.' : 'Time runs faster than real life.'} No real money moves.`);
  for (const p of $('picks').children) if (p.dataset.k) p.setAttribute('aria-pressed', p.dataset.k === (inShop ? S.pickPrint : S.pick));
  if (!x) return $('log').replaceChildren();
  if (!x.live) startAt(x.start);
  const rows = x.print ? shop3d.rows(x) : x.live ? (x.trace || []).map((c) => [c.where.replace('Paystack, ', ''), c.text]) : [...x.job.log.map((l) => [clock(l.t), fit(x, l.text)]), ...x.job.findings.map((f) => [f.where, f.text])];
  $('log').replaceChildren(...rows.map(([a, b]) => { const li = el('<li><time></time><span></span></li>'); txt(li.firstChild, a); txt(li.lastChild, b); return li; }));
  if (!(x.live && x.verdict === 'received')) $('refund')?.remove();
  else if (!$('refund')) { const b = on(el('<button id="refund" type="button">Refund this test payment</button>'), async () => { b.disabled = true; const r = await post('refund', { reference: x.ref }).catch(() => null); txt(b, r?.ok ? 'Refund sent. Watching…' : 'Paystack would not refund it'); }); $('picks').append(b); }
}
function picks() {
  if (S.mode) return $('picks').replaceChildren(...Object.entries(P.PRINTS).map(([k, x]) => { const b = on(el('<button type="button"></button>'), () => { S.pickPrint = k; if (S.call) hang(); S.jobs = []; S.latest = null; $('toast').replaceChildren(); close(); $('side').classList.remove('open'); shop3d.shop(); }); b.dataset.k = k; return txt(b, x.name); }));
  const list = Object.entries(TRANSFERS).map(([k, x]) => [k, x.name]); if (has.paystack) list.push(['paystack', 'Real Paystack test payment']);
  $('picks').replaceChildren(...list.map(([k, n]) => { const b = on(el('<button type="button"></button>'), () => { S.pick = k; if (S.call) hang(); S.txs = []; S.tx = null; shown = START; $('toast').replaceChildren(); close(); $('side').classList.remove('open'); S.screen === 'login' ? side() : home(); }); b.dataset.k = k; return txt(b, n); }));
}
on($('skip'), () => { for (let i = 0; i < 6; i++) advance(10); }); on($('shut'), () => $('side').classList.remove('open'));

const shop3d = printShop({ S, el, on, txt, show, bar, money, home, balance, sheet, close, pad, slide, panelText: { icon: I.call }, dial, opening, prepare, waitLine: () => WAIT[S.lang], side, chime });
const back = new URLSearchParams(location.search).get('reference') || '', returning = /^payonce_[a-f0-9]{24}$/.test(back);
picks(); const quick = location.hash === '#demo'; if (!returning && !quick) login(); side();
await ready; picks();
if (quick && !returning) { home(); shop3d.demo(); }
if (returning && has.paystack) {
  history.replaceState(null, '', location.pathname);
  S.pick = 'paystack'; const x = { live: true, ref: back, amount: AMOUNT, to: { name: 'PayOnce test shop', short: 'the shop', bank: 'Paystack' }, called: false, said: '' };
  S.txs = [x]; status(x); watchLive(x);
} else if (returning) login();
side();
