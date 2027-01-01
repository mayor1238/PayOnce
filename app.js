// A made-up bank app with PayOnce built in. The bank moves the money and shows each step.
// When a transfer sticks, PayOnce rings the owner, explains, listens and acts.
import { AMOUNT, BASE, TRANSFERS, clock, naira, startAt } from './engine/payments.js';
import { answer } from './engine/agent.js';
import { CLOSES, Errand } from './engine/errand.js';
import { AGENT, ERRAND, LANGS, SAY } from './engine/words.js';
import { askServer, has, hush, listen, post, quiet, ready, ring, say, unlisten } from './voice.js';

const $ = (id) => document.getElementById(id);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const on = (node, fn) => { node.onclick = fn; return node; };
const txt = (node, s) => { if (node.textContent !== s) node.textContent = s; return node; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const svg = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg('<path d="m15 5-7 7 7 7"/>', 2.5), del: svg('<path d="M9 6h11v12H9l-6-6zM12 10l4 4m0-4-4 4"/>'), out: svg('<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'), send: svg('<path d="M7 17 17 7M8 7h9v9"/>', 2.5),
  finger: svg('<path d="M12 11v3a9 9 0 0 1-2 6M8 20a12 12 0 0 0 1-6v-3a3 3 0 0 1 6 0v3c0 2 0 4-1 6M5 17c.6-1.400 1-3 1-5a6 6 0 0 1 12 0v4M5 7a9 9 0 0 1 14 0"/>', 1.8),
  call: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.600 2.500 9.500 3l1.300 4.200-2 2a14 14 0 0 0 6 6l2-2 4.200 1.300.5 2.900c0 2-1.600 3.600-3.600 3.400C10.400 20.200 3.800 13.600 3.200 6.100 3 4.100 4.600 2.500 6.600 2.500Z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4a7 7 0 0 1-6 6.900V21h-2v-3.100A7 7 0 0 1 5 11h2a5 5 0 0 0 10 0Z"/></svg>',
};
const START = 84250.5, ME = 'Tola Adeyemi', STUCK_AFTER = 45;
const BANKS = ['Access Bank', 'First Bank', 'Fidelity Bank', 'GTBank', 'Kuda', 'Moniepoint', 'OPay', 'PalmPay', 'UBA', 'Union Bank', 'Zenith Bank'];
const PEOPLE = [{ name: 'Iya Bose Stores', short: 'Iya Bose', no: '0123456789', bank: 'GTBank' }, { name: 'Chidi Okafor', short: 'Chidi', no: '3012345678', bank: 'First Bank' }, { name: 'Amina Bello', short: 'Amina', no: '2098765432', bank: 'Zenith Bank' }];
const OTHERS = ['Ngozi Eze', 'Tunde Adebayo', 'Halima Musa', 'Sade Ojo', 'Kelechi Obi'];
const whose = (no, bank) => PEOPLE.find((p) => p.no === no) || (() => { const name = OTHERS[[...no].reduce((n, d) => n + +d, 0) % OTHERS.length]; return { name, short: name.split(' ')[0], no, bank }; })();
const money = (n) => `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const initials = (s) => s.split(' ').slice(0, 2).map((w) => w[0]).join('');
const tint = (s) => ['#d9efe4', '#ffe9ae', '#dbe6ff', '#ffdcd2'][s.length % 4];
const face = (p) => `<i class="face" style="background:${tint(p.name)}">${initials(p.name)}</i>`;

const S = { pick: 'stuck', lang: 'en', screen: 'login', txs: [], tx: null, call: null, hide: false };
const A = () => AGENT[S.lang];

// The engine's lines are written for one payment. Put this payment's own details in them.
const swap = (s) => s.replace(/OPay|GTBank/g, (m) => (m === 'OPay' ? 'GTBank' : 'OPay'));
const fit = (x, s) => { let r = s.replaceAll('₦15,000', naira(x.amount)); if (x.to.bank === 'OPay') r = swap(r); return r.replaceAll('Iya Bose', x.to.short); };
const alt = (x) => (x.to.bank === 'OPay' ? 'GTBank' : 'OPay');
// The server tells times from its own fixed clock.
const shift = (x, s) => s.replace(/\b(\d\d):(\d\d)(:\d\d)?\b/g, (m, h, mi, sec) => { startAt(x.start); const c = clock(h * 3600 + mi * 60 + (sec ? +sec.slice(1) : 0) - BASE); return sec ? c : c.slice(0, 5); });
const at = (x, t) => { startAt(x.start); return clock(t); };

// ---------- Money on the account ----------
const moves = (x) => (x.live ? [] : [
  { name: x.to.name, note: `Transfer, ${at(x, 0).slice(0, 5)}`, n: -x.amount, x },
  ...(x.job.findings.some((f) => f.refunded) ? [{ name: 'Refund', note: `From ${x.to.short}’s bank`, n: x.amount, x }] : []),
  ...(x.job.runs.length > 1 ? [{ name: x.to.name, note: `${alt(x)}, sent by PayOnce as you asked`, n: -x.amount, x }] : []),
]);
const all = () => S.txs.flatMap((x) => moves(x).reverse());
const balance = () => START + all().reduce((n, m) => n + m.n, 0);
const isOpen = (x) => !x.live && !['received', 'reversed'].includes(x.job.verdict) && x.job.state !== 'sent';
const show = (name, ...nodes) => { S.screen = name; $('view').className = name; $('view').replaceChildren(...nodes); $('view').scrollTop = 0; };
const bar = (title, back) => { const b = el(`<header class="bar"><button type="button" aria-label="Back">${I.back}</button><h2></h2></header>`); txt(b.lastChild, title); on(b.firstChild, back); return b; };

// ---------- Number pad ----------
let typed = null;
addEventListener('keydown', (e) => { if (typed && !/INPUT|SELECT/.test(e.target.tagName) && (/^\d$/.test(e.key) || e.key === 'Backspace')) { e.preventDefault(); typed(e.key); } });
function pad(count, done, extra) {
  let got = 0, over = false;
  const p = el(`<div class="pad"><div class="dots" role="img" aria-label="0 of ${count} entered">${'<i></i>'.repeat(count)}</div><div class="keys"></div></div>`);
  const press = (k) => {
    if (over) return; got = k === 'Backspace' ? Math.max(0, got - 1) : got + 1;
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
  const v = el(`<section class="in"><div class="logo"><b>H</b>Harbour Bank</div><div class="hi"><i class="face big" style="background:#ffe9ae">${initials(ME)}</i><h2>Welcome back, Tola</h2><p>Enter your 6-digit passcode</p></div></section>`);
  v.append(pad(6, home, I.finger), el('<p class="hint">Demo: tap any 6 numbers. Don’t use your real passcode.</p>')); show('login', v);
}

// ---------- Home ----------
function home() {
  typed = null;
  const v = el(`<section><header class="hello"><i class="face" style="background:#ffe9ae">${initials(ME)}</i><div>Good day,<b>Tola</b></div><button class="demo" type="button">Demo</button><button class="icon" type="button" aria-label="Sign out">${I.out}</button></header>
    <div class="card"><p>Available balance <button type="button" aria-label="Show or hide balance">${I.eye}</button></p><strong></strong><small>Savings, 0045 218 893</small></div>
    <button class="go wide" type="button">${I.send}Transfer money</button>
    <h3>Send to</h3><div class="people"></div><h3>Transactions</h3><ul class="tx"></ul></section>`);
  on(v.querySelector('.demo'), () => { $('side').classList.add('open'); scrollTo(0, 0); }); on(v.querySelector('.icon'), login);
  const amt = v.querySelector('.card strong'), draw = () => txt(amt, S.hide ? '₦ ••••••' : money(balance())); draw();
  on(v.querySelector('.card button'), () => { S.hide = !S.hide; draw(); });
  on(v.querySelector('.go'), () => to());
  for (const p of PEOPLE) v.querySelector('.people').append(on(el(`<button type="button">${face(p)}<span>${p.short}</span></button>`), () => to(p)));
  for (const m of [...all(), { name: 'Salary', note: 'Yesterday', n: 60000 }, { name: 'Electricity', note: 'Tuesday', n: -5000 }, { name: 'Airtime', note: 'Monday', n: -1000 }]) {
    const inner = `<i class="dir ${m.n > 0 ? 'plus' : ''}">${I.send}</i><span>${m.name}<small>${m.x && m.n < 0 && isOpen(m.x) ? '<em>Not yet delivered</em>' : m.note}</small></span><b class="${m.n > 0 ? 'plus' : ''}">${m.n > 0 ? '+' : '−'}${money(Math.abs(m.n))}</b>`;
    v.querySelector('.tx').append(m.x ? on(el(`<li><button type="button">${inner}</button></li>`), () => status(m.x)) : el(`<li><div>${inner}</div></li>`));
  }
  show('home', v); side();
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
  const s = el(`<div><h2 class="big">${money(n)}</h2><dl><dt>To</dt><dd>${p.name}</dd><dt>Bank</dt><dd>${p.bank}</dd><dt>Account</dt><dd>${p.no}</dd><dt>Fee</dt><dd>₦0.00</dd></dl><button class="go wide" type="button">Confirm</button></div>`);
  on(s.lastChild, () => { const q = el('<div><h2>Enter your 4-digit PIN</h2><p class="hint">Demo: any 4 numbers. Don’t use your real PIN.</p></div>'); q.append(pad(4, () => { close(); begin(p, n, why); })); sheet(q); });
  sheet(s);
}
function begin(p, n, why) {
  const d = new Date(), x = { to: p, amount: n, why, scenario: S.pick, t: 0, start: d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(), ref: `HB${Date.now().toString().slice(-10)}`, called: false, said: '' };
  startAt(x.start); x.job = new Errand(TRANSFERS[x.scenario]); x.job.step(0); S.txs.unshift(x); status(x);
}

// ---------- The journey of the money, as the bank can see it ----------
function steps(x) {
  if (x.live) {
    const v = x.verdict, text = x.trace?.[0]?.text || 'Asking Paystack…', back = x.trace?.[1]?.text || '';
    const s = [['done', 'Payment opened', 'Paystack test mode'], [v === 'received' || v === 'reversed' || (v === 'failed' && /success/.test(text)) ? 'done' : v === 'declined' ? 'bad' : v ? 'stuck' : 'now', 'Paystack', text]];
    s.push(v === 'reversed' ? ['done', 'Money back', back] : v === 'failed' ? ['stuck', 'Money on its way back', back] : [v === 'received' ? 'done' : '', 'Shop paid', v === 'received' ? back : '']);
    return s;
  }
  const { t, job, to: p } = x, v = job.verdict, slow = t >= STUCK_AFTER, tr = TRANSFERS[x.scenario], bank = p.bank;
  const s = [['done', 'Left your account', 'Harbour Bank sent it', at(x, 0)]], nibss = 'NIBSS, which links the banks';
  if (v === 'received') s.push(['done', nibss, 'Passed on'], ['done', `${bank} accepted it`, ''], ['done', `${p.short} has the money`, '', at(x, tr.credited)]);
  else if (v === 'failed' || v === 'reversed') s.push(['done', nibss, 'Passed on'], ['bad', `${bank} did not accept it`, '', at(x, tr.rejected)], v === 'reversed' ? ['done', 'Back in your account', '', at(x, tr.reversed)] : ['now', 'Coming back to you', 'Refund started']);
  else s.push([slow ? 'stuck' : 'now', nibss, slow ? (v === 'unknown' ? 'No answer yet' : 'Delayed here') : 'Passing it on'], ['', bank, ''], ['', `${p.short}’s account`, '']);
  if (job.runs.length > 1) s.push([job.state === 'sent' ? 'done' : 'now', `Sent to ${alt(x)} instead`, 'One payment in total', at(x, job.sentAt)]);
  return s;
}
function headline(x) {
  const v = x.live ? x.verdict : x.job.verdict;
  if (!x.live && x.job.runs.length > 1) return x.job.state === 'sent' ? ['good', 'Delivered, paid once'] : ['busy', `Sending to ${alt(x)}`];
  return { received: ['good', 'Transfer delivered'], failed: ['slow', 'Not accepted. Refund coming'], reversed: ['good', 'Your money is back'], declined: ['slow', 'Payment refused'], unfinished: ['slow', 'Payment not finished'] }[v] || ((x.live ? v : x.t >= STUCK_AFTER) ? ['slow', 'Transfer delayed'] : ['busy', 'Transfer on its way']);
}
function status(x) {
  S.tx = x;
  const v = el(`<section class="status"><div class="state"><i></i><p></p><strong></strong><span></span></div><ol class="steps"></ol><div class="watch"></div><dl></dl></section>`);
  txt(v.querySelector('strong'), money(x.amount)); txt(v.querySelector('.state span'), x.live ? 'To PayOnce test shop' : `To ${x.to.name}`);
  const rows = x.live ? [['Reference', x.ref]] : [['Bank', x.to.bank], ['Account', x.to.no], ...(x.why ? [['For', x.why]] : []), ['Reference', x.ref]];
  for (const [a, b] of rows) { const dd = el('<dd></dd>'); dd.textContent = b; v.querySelector('dl').append(el(`<dt>${a}</dt>`), dd); }
  show('status', bar('Transfer status', home), v); paint();
}
function paint() {
  side(); const x = S.tx, v = $('view').querySelector('.status'); if (!x || !v) return;
  const [kind, title] = headline(x); v.querySelector('.state').className = `state ${kind}`; txt(v.querySelector('.state p'), title);
  const html = steps(x), key = JSON.stringify(html);
  if (x.drawn !== key || !v.querySelector('.steps').children.length) { x.drawn = key; v.querySelector('.steps').replaceChildren(...html.map(([c, a, b, when]) => { const li = el(`<li class="${c}"><span><b></b><small></small></span><time></time></li>`); txt(li.querySelector('b'), a); txt(li.querySelector('small'), b || ''); txt(li.querySelector('time'), when || ''); return li; })); }
  const ok = (x.live ? x.verdict : x.job.verdict) === 'received', w = v.querySelector('.watch'), words = x.called ? now(x) : ok ? `${x.live ? 'They' : x.to.short} can’t see it? PayOnce can check with both banks.` : 'PayOnce is following this transfer. It will call you if anything delays it.';
  if (w.dataset.k !== words) { w.dataset.k = words; w.replaceChildren(el(`<span class="mark">${I.call}</span>`), txt(el('<p></p>'), words)); if (x.called || ok) w.append(on(el('<button type="button">Call PayOnce</button>'), () => dial(x))); }
}

// ---------- What PayOnce knows, in one breath ----------
function now(x) {
  const say1 = SAY[S.lang]; if (x.live) return say1[x.verdict || 'unknown'].buyer;
  const { job } = x, E = ERRAND[S.lang], f = (s) => fit(x, s);
  if (job.state === 'wait') return f(job.au.goal === 'switch' ? `${say1[job.verdict].buyer} ${E.wait[1]}` : say1[job.verdict].buyer);
  if (job.state === 'left' && job.au.goal !== 'switch') return say1.received.buyer;
  if (job.state === 'tell') return say1.reversed.buyer;
  return f(`${E[job.state][0]}. ${E[job.state][1]}`);
}
function opening(x) {
  const a = A(); if (x.live) return `${a.landed} ${now(x)}`;
  const v = x.job.verdict, first = { failed: a.failed, unknown: a.silent, pending: a.hello }[v] || a.landed;
  return `${fit(x, first)} ${now(x)} ${a.watch}`;
}
const keyOf = (x) => (x.live ? x.verdict : `${x.job.state}|${x.job.verdict}|${x.job.au.goal}`);

// It rings once when there is trouble. After that it speaks only when something changes.
function notice(x) {
  const key = keyOf(x), v = x.live ? x.verdict : x.job.verdict;
  if (!x.called) {
    const trouble = x.live ? v && v !== 'received' : v === 'failed' || (x.t >= STUCK_AFTER && ['pending', 'unknown'].includes(v));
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
  const t = on(el(`<button type="button"><span class="mark">${I.call}</span><span><b>PayOnce</b></span></button>`), () => { $('toast').replaceChildren(); status(x); });
  t.lastChild.append(now(x)); $('toast').replaceChildren(t); clearTimeout(gone); gone = setTimeout(() => $('toast').replaceChildren(), 9000);
}

// ---------- The call ----------
const langs = () => `<select aria-label="Language">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === S.lang ? 'selected' : ''}>${v}</option>`).join('')}</select>`;
function incoming(x) {
  const c = S.call = { x, stage: 'ring' };
  const v = el(`<section class="call ring" aria-label="Incoming call"><div class="top">${langs()}</div><div class="caller"><div class="orb">${I.call}</div><h2>PayOnce</h2><p>Your bank’s assistant is calling</p><p class="about"></p><p>It never asks for your PIN</p></div><div class="pick"><button class="no" type="button"><i>${I.call}</i>Decline</button><button class="yes" type="button"><i>${I.call}</i>Answer</button></div></section>`);
  txt(v.querySelector('.about'), x.live ? 'About your Paystack payment' : `About your ${naira(x.amount)} to ${x.to.short}`);
  v.querySelector('select').onchange = (e) => { S.lang = e.target.value; };
  on(v.querySelector('.no'), hang); on(v.querySelector('.yes'), () => connect(c)); $('over').replaceChildren(v); ring();
  setTimeout(() => { if (S.call === c && c.stage === 'ring') { hang(); toast(x); } }, 40000);
}
function dial(x) { if (S.call) return; x.called = true; x.said = keyOf(x); connect(S.call = { x }); }
function connect(c) {
  quiet(); Object.assign(c, { stage: 'live', began: Date.now(), muted: false, misses: 0, turn: 0, mode: 'speaking' });
  const v = el(`<section class="call live" aria-label="Call with PayOnce"><div class="top"><span class="time">00:00</span>${langs()}</div><div class="caller"><div class="orb">${I.call}</div><h2>PayOnce</h2><p class="mode" role="status"></p></div><div class="talk"><p class="you"></p><p class="it" aria-live="polite"></p></div><div class="chips"></div><form hidden><input maxlength="300"><button type="submit">Send</button></form><div class="pick"><button class="type" type="button"><i>${svg('<path d="M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M8 14h8"/>')}</i><span>Type</span></button><button class="no" type="button"><i>${I.call}</i><span>End</span></button><button class="mic" type="button"><i>${I.mic}</i><span></span></button></div></section>`);
  v.querySelector('select').onchange = (e) => { S.lang = e.target.value; chips(); talk(now(c.x)); };
  const form = v.querySelector('form'), box = form.firstChild;
  on(v.querySelector('.type'), () => { form.hidden = !form.hidden; if (!form.hidden) { if (c.mode === 'listening') { unlisten(); mode('idle'); } box.focus(); } });
  form.onsubmit = (e) => { e.preventDefault(); const s = box.value.trim(); box.value = ''; if (s) hear(s); };
  on(v.querySelector('.no'), hang);
  on(v.querySelector('.mic'), () => { if (c.mode === 'listening') { c.muted = true; unlisten(); return mode('idle'); } c.muted = false; c.misses = 0; hush(); c.turn++; ear(); });
  $('over').replaceChildren(v); chips(); tickClock(c); talk(opening(c.x));
}
async function tickClock(c) { while (S.call === c) { const s = Math.floor((Date.now() - c.began) / 1000), two = (n) => String(n).padStart(2, '0'); txt($('over').querySelector('.time'), `${two(Math.floor(s / 60))}:${two(s % 60)}`); await wait(500); } }
function hang() { quiet(); hush(); unlisten(); S.call = null; $('over').replaceChildren(); if (S.screen === 'status') paint(); else if (S.screen === 'home') home(); }
function mode(m, words) {
  const c = S.call, v = $('over').querySelector('.live'); if (!c || !v) return; c.mode = m; v.dataset.mode = m;
  txt(v.querySelector('.mode'), words || { speaking: 'Speaking', listening: A().hearing, thinking: 'Checking the banks…', idle: 'Tap Talk to speak' }[m]);
  txt(v.querySelector('.mic span'), m === 'listening' ? 'Mute' : A().talk); v.querySelector('input').placeholder = A().place; v.querySelector('input').setAttribute('aria-label', A().place);
}
function chips() {
  const c = S.call, box = $('over').querySelector('.chips'); if (!box) return; const { x } = c;
  const list = x.live || ['left', 'sent', 'tell'].includes(x.job.state) ? A().chips.slice(0, 1) : x.job.state === 'confirm' ? [ERRAND[S.lang].yes, A().chips[2]] : A().chips;
  box.replaceChildren(...list.map((s) => { s = fit(x, s); return txt(on(el('<button type="button"></button>'), () => hear(s)), s); }));
}
async function talk(text) {
  const c = S.call; if (c?.stage !== 'live') return; unlisten(); const mine = ++c.turn; c.news = false;
  const it = $('over').querySelector('.it'); txt(it, text); it.parentNode.scrollTop = 0; mode('speaking'); chips();
  const r = await say(text, S.lang); if (S.call !== c || c.turn !== mine || r === 'cut') return;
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
  if (x.job.state === 'confirm' && /^\W*(yes|yeah|ok|sure|go ahead|send|oya|b[eẹ])/i.test(text)) { x.job.approved = true; startAt(x.start); x.job.step(x.t); x.said = keyOf(x); paint(); return talk(now(x)); }
  const r = await askServer({ text: x.to.bank === 'OPay' ? swap(text) : text, scenario: x.scenario, t: x.t, lang: S.lang, amount: x.amount }, answer);
  if (S.call !== c || c.turn !== mine) return;
  if (r.verdict === 'ask') return talk(fit(x, r.say));
  const { wants, askFirst } = r.who;
  if (wants === 'unclear') return talk(A().unclear);
  if (wants === 'question') { x.said = keyOf(x); return talk(x.job.state === 'confirm' || x.job.au.goal !== 'keep' || x.job.verdict !== r.verdict || !r.extra ? now(x) : `${now(x)} ${fit(x, shift(x, r.extra))}`); }
  // Same job, same history: a new instruction can never buy a second payment.
  startAt(x.start); x.job.au = { goal: wants, askFirst }; x.job.approved = false;
  x.job.note(x.t, `Told: “${text}”. Read ${r.source === 'ai' ? 'by AI' : 'by simple rules'} as ${{ switch: 'send to OPay if the first payment is dead', keep: 'leave it', stop: 'send nothing more' }[wants]}${askFirst ? ', but ask first' : ''}.`);
  x.job.step(x.t); x.said = keyOf(x); paint(); talk(now(x));
}

// ---------- Time passing. The demo runs faster than life, and slower during a call ----------
function advance(by) {
  for (const x of S.txs) if (!x.live && x.t < CLOSES) { x.t = Math.min(CLOSES, x.t + by); startAt(x.start); x.job.step(x.t); notice(x); }
  if (S.screen === 'status') paint(); else if (S.screen === 'home' && S.txs.length) { const k = JSON.stringify(all().map((m) => [m.n, isOpen(m.x)])); if (k !== S.homeKey) { S.homeKey = k; home(); } } else side();
}
setInterval(() => { if (S.txs.some((x) => !x.live && x.t < CLOSES) && S.call?.stage !== 'ring') advance(S.call ? 4 : S.txs[0].t < STUCK_AFTER ? 5 : 10); }, 1000);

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
  const x = S.tx && S.txs.includes(S.tx) ? S.tx : S.txs[0];
  $('skip').hidden = !x || x.live || x.t >= CLOSES; $('logbox').hidden = !x;
  txt($('about'), `Harbour Bank, its people and its accounts are made up. ${S.pick === 'paystack' || x?.live ? 'These checks are real calls to Paystack in test mode.' : 'Time runs faster than real life.'} No real money moves.`);
  for (const p of $('picks').children) if (p.dataset.k) p.setAttribute('aria-pressed', p.dataset.k === S.pick);
  if (!x) return $('log').replaceChildren();
  if (!x.live) startAt(x.start);
  const rows = x.live ? (x.trace || []).map((c) => [c.where.replace('Paystack, ', ''), c.text]) : [...x.job.log.map((l) => [clock(l.t), fit(x, l.text)]), ...x.job.findings.map((f) => [f.where, f.text])];
  $('log').replaceChildren(...rows.map(([a, b]) => { const li = el('<li><time></time><span></span></li>'); txt(li.firstChild, a); txt(li.lastChild, b); return li; }));
  if (!(x.live && x.verdict === 'received')) $('refund')?.remove();
  else if (!$('refund')) { const b = on(el('<button id="refund" type="button">Refund this test payment</button>'), async () => { b.disabled = true; const r = await post('refund', { reference: x.ref }).catch(() => null); txt(b, r?.ok ? 'Refund sent. Watching…' : 'Paystack would not refund it'); }); $('picks').append(b); }
}
function picks() {
  const list = Object.entries(TRANSFERS).map(([k, x]) => [k, x.name]); if (has.paystack) list.push(['paystack', 'Real Paystack test payment']);
  $('picks').replaceChildren(...list.map(([k, n]) => { const b = on(el('<button type="button"></button>'), () => { S.pick = k; if (S.call) hang(); S.txs = []; S.tx = null; $('toast').replaceChildren(); close(); $('side').classList.remove('open'); S.screen === 'login' ? side() : home(); }); b.dataset.k = k; return txt(b, n); }));
}
on($('skip'), () => { for (let i = 0; i < 6; i++) advance(10); }); on($('shut'), () => $('side').classList.remove('open'));

const back = new URLSearchParams(location.search).get('reference') || '', returning = /^payonce_[a-f0-9]{24}$/.test(back);
picks(); if (!returning) login(); side();
await ready; picks();
if (returning && has.paystack) {
  history.replaceState(null, '', location.pathname);
  S.pick = 'paystack'; const x = { live: true, ref: back, amount: AMOUNT, to: { name: 'PayOnce test shop', short: 'the shop', bank: 'Paystack' }, called: false, said: '' };
  S.txs = [x]; status(x); watchLive(x);
} else if (returning) login();
side();
