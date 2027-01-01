import { DOMAINS } from '../engine/domains.js';
import { CASES, config, END, DEADLINE } from '../engine/world.js';
import { AGENTS, payonce } from '../engine/agents.js';
import { interpretByRules } from '../engine/interpret.js';
import { run, runAsync } from '../engine/run.js';
import { bench } from '../engine/bench.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const S = { dom: 'print', key: 'started', over: {}, t: 0, playing: false, rival: 'lastWord', ai: false };
let authority, A, B, runNo = 0, readNo = 0;
const D = () => DOMAINS[S.dom];
const cfg = () => config({ ...CASES[S.key], ...S.over });

const TRIES = {
  print: ['Stop even if we miss the deadline.', 'Never mind, keep red.', 'Switch to navy, but check with me before you order.'],
};
const GOAL = {
  switch: (d) => `Prefers ${d.alternative.name}, only if ${d.original.name} never went ahead.`,
  keep: (d) => `Wants ${d.original.name}. No change.`,
  stop: () => 'Permission withdrawn. Order nothing new.',
  unclear: () => 'Unclear, so nothing may be ordered.',
};

// A live model that sees only the conversation.
const liveChat = {
  id: 'liveChat', name: 'Chat-only AI (live)', blurb: 'A real AI model that sees the conversation but has no order history or safety check.',
  async decide(v) {
    const news = v.fresh.filter((m) => m.type !== 'instruction' || v.authority);
    if (!news.length) return [];
    const d = v.domain;
    this.log ||= [`${d.fmt(0)} You sent R17: ${d.original.name}. No reply.`];
    for (const m of news) this.log.push(`${d.fmt(v.now)} ${describe(m, d)}`);
    const r = await fetch('../api/chat-only', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ domain: d.id, log: this.log }) });
    const x = await r.json(); if (!r.ok) throw new Error(x.error);
    this.log.push(`${d.fmt(v.now)} You chose: ${x.action}.`);
    const text = x.reason;
    if (x.action === 'cancel') return [{ do: 'cancel', text }];
    if (x.action === 'ask') return [{ do: 'ask', text }];
    if (x.action.startsWith('order_')) return [{ do: 'submit', item: x.action.slice(6), text }];
    return [{ do: 'note', text }];
  },
};
function describe(m, d) {
  if (m.type === 'lookup') return `The ${d.record} shows no order. Last updated ${d.fmt(m.asOf)}.`;
  if (m.type === 'instruction') return `The ${d.person} writes: "${$('text').value}"`;
  if (m.type === 'approval') return `The ${d.person} says yes.`;
  return `The ${d.source} says, about ${m.runId} at ${d.fmt(m.occurredAt)}: ${statusText(m, d)}.`;
}
const statusText = (m, d) => m.runId === 'R17' ? d.status[m.status] : m.status === 'started' ? `${m.runId} went ahead` : `${m.runId} was refused`;

async function rerun(reset = true) {
  const mine = ++runNo, c = cfg();
  A = run(payonce, c, D(), authority);
  try {
    if (S.rival === 'liveChat') {
      B = null; $('feedB').replaceChildren(el('li', {}, '', 'Asking the AI…')); $('outB').replaceChildren();
      const r = await runAsync({ ...liveChat, log: null }, c, D(), authority);
      if (mine !== runNo) return; B = r;
    } else B = run(AGENTS[S.rival], c, D(), authority);
  } catch (e) { if (mine !== runNo) return; B = null; $('feedB').replaceChildren(el('li', {}, '', `${e.message} Pick a scripted agent instead.`)); }
  if (reset) S.t = 0;
  draw();
}

async function read() {
  const mine = ++readNo, text = $('text').value.trim();
  if (!text) { $('reading').textContent = 'Write a message first.'; return; }
  $('reading').textContent = 'Reading…';
  let a;
  try {
    const r = await fetch('../api/interpret', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, domain: S.dom }) });
    if (!r.ok) throw 0; a = await r.json();
  } catch { a = interpretByRules(text, D()); }
  if (mine !== readNo) return;
  authority = a;
  $('reading').textContent = `${GOAL[a.goal](D())}${a.askFirst ? ' Must ask first.' : ''} (Read by ${a.source === 'ai' ? 'AI' : 'simple rules'})`;
  rerun();
}

function outcome(node, res) {
  const d = D(), done = res.printed.filter((p) => p.at <= S.t), sig = done.map((p) => p.runId).join() + S.dom + (S.t >= DEADLINE);
  if (node.dataset.sig === sig) return; node.dataset.sig = sig;
  const sheets = el('div', { className: 'sheets' });
  if (!done.length) sheets.append(el('div', { className: 'sheet none' }, 'None yet'));
  for (const p of done) sheets.append(el('div', { className: `sheet ${p.item}` }, d[p.item].label));
  const n = Math.min(done.length, 2);
  node.replaceChildren(el('p', { className: 'truth' }, 'In reality'), sheets, el('p', { className: `tally ${n > 1 ? 'bad' : n === 1 ? 'good' : S.t >= DEADLINE ? 'bad' : ''}` }, d.tally[n]));
}
function feed(node, res) {
  const items = res.feed.filter((f) => f.t <= S.t).reverse();
  node.replaceChildren(...items.map((f) => el('li', { className: f.kind }, el('time', {}, D().fmt(f.t)), el('div', { className: f.tone || '' }, ...(f.head ? [el('b', {}, f.head)] : []), f.text))));
}

// Two rails: when things happened, and when we heard. Crossed lines are news arriving out of order.
function rails() {
  const d = D(), box = $('rails'), W = Math.max(300, box.clientWidth), narrow = W < 560, H = 128, x = (t) => 12 + ((Math.max(-10, t) + 10) / 160) * (W - 24);
  const top = 40, bot = 92, p = [];
  const line = (x1, y1, x2, y2, c, w = 2, dash = '') => p.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${dash && `stroke-dasharray="${dash}"`}/>`);
  line(12, top, W - 12, top, '#56616d', 1); line(12, bot, W - 12, bot, '#56616d', 1);
  p.push(`<text x="12" y="${top - 24}" class="dim">Happened</text><text x="12" y="${bot + 32}" class="dim">Heard</text>`);
  line(x(DEADLINE), top - 12, x(DEADLINE), bot + 12, '#12181f', 2);
  p.push(`<text x="${x(DEADLINE)}" y="${top - 24}" text-anchor="middle">${d.closes}</text>`);
  let newest = -99, lastOld = false;
  for (const m of A.inbox.filter((m) => m.receivedAt <= S.t && m.type !== 'approval')) {
    const c = m.type === 'instruction' ? '#1c2f6b' : m.status === 'started' ? '#d32437' : m.type === 'lookup' ? '#8a5a00' : '#56616d';
    const old = m.occurredAt < newest; lastOld = old && m.type === 'status'; newest = Math.max(newest, m.occurredAt);
    line(x(m.occurredAt), top, x(m.receivedAt), bot, c, 2, old || m.type === 'lookup' ? '4 4' : '');
    p.push(`<circle cx="${x(m.occurredAt)}" cy="${top}" r="5" fill="${c}"/><circle cx="${x(m.receivedAt)}" cy="${bot}" r="5" fill="${c}"/>`);
  }
  line(x(S.t), top - 14, x(S.t), bot + 14, '#3d7bff', 2);
  const last = A.inbox.filter((m) => m.receivedAt <= S.t && m.type !== 'approval').pop();
  const cap = last ? `${last.type === 'instruction' ? 'New message' : last.type === 'lookup' ? `Empty ${d.record}, from ${d.fmt(last.asOf)}` : `${lastOld ? 'Old news: ' : ''}${statusText(last, d)}`}` : 'R17 sent. No reply.';
  p.push(`<text x="${W - 12}" y="${bot + 32}" text-anchor="end">${narrow && cap.length > 44 ? cap.slice(0, 42) + '…' : cap}</text>`);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Latest news: ${cap}">${p.join('')}</svg>`;
}
function panel() {
  const f = A.frames.filter((f) => f.t <= S.t).pop() || A.frames[0];
  $('panel').replaceChildren(...[['Known', f.known], ['Not known', f.unknown], ['Safe to say', f.promise]].flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
}
function draw() {
  $('clock').textContent = D().fmt(S.t); $('scrub').value = S.t;
  $('scrub').setAttribute('aria-valuetext', D().fmt(S.t));
  $('play').textContent = S.playing ? 'Pause' : S.t >= END ? 'Replay' : 'Play';
  rails(); panel(); outcome($('outA'), A); feed($('feedA'), A);
  if (B) { outcome($('outB'), B); feed($('feedB'), B); }
}

let last = 0, acc = 0;
function loop(ts) {
  if (!S.playing) return;
  acc += Math.min(ts - last, 200); last = ts;
  const step = 110; let moved = false;
  while (acc >= step && S.t < END) { S.t++; acc -= step; moved = true; }
  if (S.t >= END) S.playing = false;
  if (moved || !S.playing) draw();
  requestAnimationFrame(loop);
}
function play(on) { S.playing = on; if (on) { if (S.t >= END) S.t = 0; acc = 0; last = performance.now(); requestAnimationFrame(loop); } draw(); }

function controls() {
  const c = cfg(), d = D(), q = c.reality === 'queued';
  $('tabs').replaceChildren(...Object.values(DOMAINS).map((x) => { const b = el('button', { type: 'button', onclick: () => setDomain(x.id) }, x.tab); b.setAttribute('aria-current', x.id === S.dom); return b; }));
  $('cases').replaceChildren(...Object.entries(CASES).map(([k, x]) => { const b = el('button', { type: 'button', onclick: () => { S.key = k; S.over = {}; controls(); rerun().then(() => play(true)); } }, x.name); b.setAttribute('aria-pressed', k === S.key); return b; }));
  const range = (key, label, min, max, show = true) => {
    const out = el('span', {}, ` ${d.fmt(c[key]) && (key === 'replyAt' ? d.fmt(c[key]) : `${c[key]} ${S.dom === 'print' ? 'seconds' : 'minutes'}`)}`);
    const i = el('input', { type: 'range', min, max, value: c[key], oninput: (e) => { S.over[key] = +e.target.value; out.textContent = key === 'replyAt' ? ` ${d.fmt(+e.target.value)}` : ` ${e.target.value} ${S.dom === 'print' ? 'seconds' : 'minutes'}`; S.playing = false; rerun(false); } });
    return el('label', { hidden: !show }, label, out, i);
  };
  const check = (key, label, show = true, inv = false) => el('label', { className: 'check', hidden: !show }, el('input', { type: 'checkbox', checked: inv ? !c[key] : c[key], onchange: (e) => { S.over[key] = inv ? !e.target.checked : e.target.checked; S.playing = false; controls(); rerun(false); } }), label);
  $('knobs').replaceChildren(
    range('replyAt', `First reply from the ${d.source}`, 20, 140, !c.silent),
    range('cancelReplyDelay', 'Wait for the final answer after cancelling', 0, 90, q && !c.silent),
    range('personReplyDelay', `The ${d.person} takes this long to answer`, 5, 90),
    check('silent', `Lose every reply from the ${d.source}`),
    check('staleUpdate', 'Deliver an old "waiting" update late', c.reality === 'started' && !c.silent),
    check('cancelWins', 'The cancellation arrives too late', q, true),
  );
}
function setDomain(id) {
  S.dom = id; S.key = 'started'; S.over = {}; S.playing = false;
  const d = D();
  $('story').textContent = d.story; $('msgLabel').textContent = `The ${d.person} writes`; $('text').value = d.message;
  $('tries').replaceChildren(...TRIES[id].map((t) => el('button', { type: 'button', onclick: () => { $('text').value = t; read(); } }, t)));
  controls(); read();
}
function rivals() {
  const list = [...Object.values(AGENTS).filter((a) => a !== payonce), ...(S.ai ? [liveChat] : [])];
  $('rival').replaceChildren(...list.map((a) => el('option', { value: a.id, selected: a.id === S.rival }, a.name)));
  $('rivalBlurb').textContent = list.find((a) => a.id === S.rival).blurb;
}

$('play').onclick = () => play(!S.playing);
$('scrub').oninput = (e) => { S.playing = false; S.t = +e.target.value; draw(); };
$('msg').onsubmit = (e) => { e.preventDefault(); read(); };
$('rival').onchange = (e) => { S.rival = e.target.value; rivals(); rerun(false); };
$('bench').onclick = () => {
  const { total, rows } = bench();
  const heads = ['', 'Acted twice', 'Ended with nothing', 'Interrupted early', 'Ordered the wrong thing'];
  $('table').replaceChildren(el('p', {}, `${total} scenarios. Lower is better. "Interrupted early" means it raised the alarm while a late answer was still on its way.`), el('table', {}, el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', {}, h)))), el('tbody', {}, ...Object.values(rows).map((r) => el('tr', {}, ...[r.name, r.duplicate, r.missed, r.needless, r.against].map((x) => el('td', {}, String(x))))))));
};
addEventListener('resize', () => A && rails());

authority = interpretByRules(D().message, D());
rivals(); setDomain('print');
fetch('../api/health').then((r) => r.json()).then((h) => { S.ai = h.ai; rivals(); }).catch(() => {});
