// One 3D print order, live. The same world, agent and gate as the brief's print shop, but the customer can speak at any moment.
// x = { model, price, case, t, start, job, told }
import { World, CASES, DEADLINE, config } from './world.js';
import { payonce } from './agents.js';
import { assess, gate, isDead } from './ledger.js';
import { interpretByRules } from './interpret.js';
import { clock, startAt, naira } from './payments.js';

export const SHOP = {
  id: 'maker', fmt: (t) => clock(t), person: 'customer', source: 'printer', unit: 'print', units: 'prints', record: 'order list', escalateAt: 95,
  original: { id: 'white', name: 'white', label: 'White' }, alternative: { id: 'red', name: 'red', label: 'Red' },
  does: { submitAlt: 'Ordered red', submitOrig: 'Ordered white again', cancel: 'Asked the printer to cancel white' },
  risk: 'White may be printing already.',
};
export const PRINTS = {
  ok: { name: 'The printer answers normally', reality: 'started', replyAt: 6 },
  started: { ...CASES.started, name: 'Silence. White had already started' },
  queued: { ...CASES.queued, name: 'Silence. White was still waiting' },
  lost: { ...CASES.queued, name: 'White starts just before the cancel', cancelWins: false },
  rejected: { ...CASES.rejected, name: 'The order never arrived' },
  silent: { ...CASES.silent, name: 'The printer never answers' },
};
export const CALL_AT = 16, OVER = 150;
// After the printer starts: [stage, how long it takes]
export const MAKING = [['Printing', 60], ['Supports removed', 14], ['Size checked', 14], ['Packed', 14], ['Ready to ship', 12], ['Shipped', 1]];

// Inside, the first colour is always called white. If the order began in red, the two names trade places for people.
const PAIR = { white: 'red', red: 'white', funfun: 'pupa', pupa: 'funfun' };
export const flip = (x, s) => (x.first === 'red' && s ? s.replace(/(?<![\p{L}])(white|red|funfun|pupa)(?![\p{L}])/giu, (m) => { const o = PAIR[m.toLowerCase()]; return m[0] === m[0].toUpperCase() ? o[0].toUpperCase() + o.slice(1) : o; }) : s);
export function begin(x) {
  const w = new World(config({ ...PRINTS[x.case], ...x.over }));
  x.t = -1; x.told = []; x.job = { w, inbox: [], done: new Set(), log: [], au: { goal: 'keep', askFirst: false }, cancelAsked: false }; move(x, 0); return x;
}
export function move(x, t) { startAt(x.start); while (x.t < t) tick(x, x.t + 1); }
function tick(x, t) {
  const { job } = x, { w } = job; x.t = t; const fresh = w.tick(t).filter((m) => m.type !== 'instruction'); job.inbox.push(...fresh);
  for (const m of fresh) if (m.type === 'status') note(x, `The printer says, about ${clock(m.occurredAt)}: ${said(m)}`);
  act(x);
}
const said = (m) => ({ queued: 'white is waiting in the queue.', started: `${m.runId === 'R17' ? 'the first order' : 'the new order'} has started printing.`, rejected: 'the order never entered the queue and cannot run.', cancelled: 'white was cancelled before it started.', ack: 'cancel request received. That is not a cancellation.' })[m.status];
const note = (x, text) => { if (x.job.log.at(-1)?.text !== text) x.job.log.push({ t: x.t, text }); };
function act(x) {
  const { job, t } = x, { w } = job;
  const acts = payonce.decide({ now: t, inbox: job.inbox, runs: w.runs, authority: job.au, domain: SHOP, done: job.done, cancelAsked: job.cancelAsked, fresh: [] });
  for (const a of acts) {
    if (a.key) job.done.add(a.key);
    if (a.do === 'submit') {
      // The gate is asked again here, so no plan, and no AI, can place a second order by mistake.
      if (!gate({ item: a.item, now: t, deadline: DEADLINE, runs: w.runs, evidence: job.inbox, authority: job.au, approved: job.inbox.some((m) => m.type === 'approval') }).ok) continue;
      w.submit(a.item, t); note(x, `${a.item === 'alternative' ? SHOP.does.submitAlt : SHOP.does.submitOrig}. ${a.text}`);
    } else if (a.do === 'cancel') { if (!job.cancelAsked) { job.cancelAsked = true; w.cancel(t); note(x, `${SHOP.does.cancel}. ${a.text}`); } } else note(x, a.text);
  }
}
export function tell(x, { wants, askFirst = false }, words = '', source = 'rules') {
  startAt(x.start); const { job } = x;
  if (wants === 'reverse') wants = 'stop';
  if (wants === 'yes') { job.inbox.push({ type: 'approval', occurredAt: x.t, receivedAt: x.t }); x.told.push({ t: x.t, wants }); act(x); return; }
  if (!['switch', 'keep', 'stop'].includes(wants)) return;
  x.told.push({ t: x.t, wants, askFirst }); job.au = { goal: wants, askFirst }; job.inbox = job.inbox.filter((m) => m.type !== 'approval');
  note(x, `Told: “${words}”. Read ${source === 'ai' ? 'by AI' : 'by simple rules'} as ${{ switch: 'change to red only if white has not started', keep: 'keep white', stop: 'cancel, and order nothing else' }[wants]}${askFirst ? ', but ask first' : ''}.`); act(x);
}
export function replay({ told = [], t, ...x }) { begin(x); for (const m of told) { move(x, m.t); tell(x, m); } move(x, t); return x; }

// What is known, never what is guessed.
export function state(x) {
  const { job, t } = x, { runs } = job.w, b = assess('R17', job.inbox), goal = job.au.goal;
  if (runs.length > 1) { const r = runs.at(-1), e = assess(r.id, job.inbox), red = r.item === 'alternative'; return e.state === 'started' ? (red ? 'redOn' : 'againOn') : (red ? 'redSent' : 'againSent'); }
  if (b.state === 'started') return goal === 'switch' ? 'keptWhite' : goal === 'stop' ? 'tooLate' : 'whiteOn';
  if (isDead(b)) return goal === 'stop' ? 'stopped' : t >= DEADLINE ? 'missed' : job.au.askFirst ? 'confirm' : 'deadWait';
  if (t >= OVER - 40 && !(job.cancelAsked && t < OVER)) return 'silent';
  if (goal === 'stop') return 'stopping';
  if (job.cancelAsked) return 'asked';
  return (b.state === 'queued' ? 'queued' : 'unknown') + (goal === 'switch' ? 'Red' : '');
}
export const changed = (x) => x.job.w.runs.at(-1).item === 'alternative';
export const color = (x) => flip(x, changed(x) ? 'red' : 'white');
export const onPrinter = (x) => ['redOn', 'againOn', 'whiteOn', 'keptWhite', 'tooLate'].includes(state(x));
export const refunded = (x) => ['stopped', 'missed'].includes(state(x));
export const isOpen = (x) => !onPrinter(x) && !refunded(x);
export const shipped = (x) => onPrinter(x) && stages(x).at(-1)[0] === 'done';
export const keyOf = (x) => `${state(x)}|${x.job.au.goal}`;
export const trouble = (x) => x.t >= CALL_AT && isOpen(x);
function begunAt(x) { const id = x.job.w.runs.at(-1).id; return Math.min(...x.job.inbox.filter((m) => m.runId === id && m.status === 'started').map((m) => m.occurredAt)); }
export const progress = (x) => (onPrinter(x) ? Math.max(0, Math.min(1, (x.t - begunAt(x)) / MAKING[0][1])) : 0);
// [state, label, time]
export function stages(x) {
  const h = (t) => { startAt(x.start); return clock(t); }, s = [['done', 'Paid once', h(0)], ['done', 'File and size checked', h(1)]], on = onPrinter(x), st = state(x);
  if (refunded(x)) return [...s, ['bad', 'Did not print', ''], ['done', 'Money back to you', h(x.t)]];
  if (!on) s.push([x.t < CALL_AT ? 'now' : 'stuck', x.t < CALL_AT ? 'Sending to the printer' : /queued|asked/.test(st) ? 'Waiting at the printer' : 'Did it start? Not confirmed', '']);
  else s.push(['done', 'Printer confirmed it', h(begunAt(x))]);
  let at = on ? begunAt(x) : Infinity; for (const [name, long] of MAKING) { s.push([x.t >= at + long ? 'done' : x.t >= at ? 'now' : '', name, x.t >= at + long ? h(at + long) : '']); at += long; }
  return s;
}

// ---------- What it says. PENDING REVIEW: have a fluent speaker check the Yoruba and Pidgin. ----------
const L = {
  en: { hello: 'Hello Tola, this is PayOnce. You paid for one white print, but the printer stopped answering.', ask: 'Do you want to change anything?',
    unknown: 'I don’t know yet if white has started, so I will not order again.', unknownRed: 'I will change it to red only if white has not started. If it has started, we keep white. I will not order two.',
    queued: 'White is waiting for the printer. You have nothing to do.', queuedRed: 'White is waiting, but it is too late to cancel it safely. I will not order two.',
    asked: 'I have asked the printer to cancel white, but it has not confirmed. I will order red only when I am sure.', stopping: 'I have asked them to stop. If white has already started, it cannot be stopped. I will order nothing else.',
    deadWait: 'White did not start. I am placing the right order now.', confirm: 'White did not start. May I order red now?',
    redSent: 'White is confirmed not printing, so I have ordered red. You will not pay twice.', redOn: 'Red is printing now, and white never printed. You paid only once.',
    againSent: 'The first order never reached the printer, so I have sent white again. You will not pay twice.', againOn: 'White is printing now. Only one. You paid only once.',
    whiteOn: 'White has started printing. You paid only once.', keptWhite: 'White has already started and cannot be stopped, so I kept it and did not order red. You paid only once.', tooLate: 'White had already started, so it cannot be stopped. I have ordered nothing else.',
    stopped: 'It is confirmed. White will not print, and your money is back.', missed: 'White did not print, but the printer is closed for today. I ordered nothing, and your money is back.', silent: 'The printer is still not answering. White may be printing, so I will not order again. Please call the shop.' },
  pcm: { hello: 'How far Tola, na PayOnce be this. You don pay for one white print, but the printer no dey answer again.', ask: 'You want change anything?',
    unknown: 'I never know whether white don start, so I no go order again.', unknownRed: 'I go change am to red only if white never start. If e don start, we go keep white. I no go order two.',
    queued: 'White dey wait for the printer. You no need do anything.', queuedRed: 'White dey wait, but e don late to cancel am safely. I no go order two.',
    asked: 'I don tell the printer make e cancel white, but e never confirm. I go order red only when I sure.', stopping: 'I don tell them make dem stop. If white don start already, e no fit stop. I no go order anything else.',
    deadWait: 'White no start. I dey place the correct order now.', confirm: 'White no start. Make I order red now?',
    redSent: 'Dem confirm say white no dey print, so I don order red. You no go pay two times.', redOn: 'Red dey print now, and white no print at all. You pay only once.',
    againSent: 'The first order no reach the printer, so I don send white again. You no go pay two times.', againOn: 'White dey print now. Only one. You pay only once.',
    whiteOn: 'White don start to print. You pay only once.', keptWhite: 'White don start already and e no fit stop, so I keep am. I no order red. You pay only once.', tooLate: 'White don start already, so e no fit stop. I no order anything else.',
    stopped: 'Dem don confirm am. White no go print, and your money don come back.', missed: 'White no print, but the printer don close for today. I no order anything, and your money don come back.', silent: 'The printer still no dey answer. White fit dey print, so I no go order again. Abeg call the shop.' },
  yo: { hello: 'Ẹ n lẹ́ Tola, PayOnce ni mí. O ti san owó títẹ̀ funfun kan, ṣùgbọ́n ẹ̀rọ ìtẹ̀wé kò dáhùn mọ́.', ask: 'Ṣé o fẹ́ yí nǹkan kan padà?',
    unknown: 'Mi ò tíì mọ̀ bóyá funfun ti bẹ̀rẹ̀, nítorí náà mi ò ní tún pàṣẹ.', unknownRed: 'Màá yí i sí pupa tí funfun kò bá tíì bẹ̀rẹ̀ nìkan. Tó bá ti bẹ̀rẹ̀, a máa fi funfun sílẹ̀. Mi ò ní pàṣẹ méjì.',
    queued: 'Funfun ń dúró de ẹ̀rọ. Kò sí ohun tí o ní láti ṣe.', queuedRed: 'Funfun ń dúró, ṣùgbọ́n ó ti pẹ́ jù láti fagi lé e. Mi ò ní pàṣẹ méjì.',
    asked: 'Mo ti ní kí wọ́n fagi lé funfun, ṣùgbọ́n wọn kò tíì fìdí rẹ̀ múlẹ̀. Màá pàṣẹ pupa nígbà tó bá dá mi lójú.', stopping: 'Mo ti ní kí wọ́n dúró. Tí funfun bá ti bẹ̀rẹ̀, kò ṣeé dá dúró. Mi ò ní pàṣẹ nǹkan mìíràn.',
    deadWait: 'Funfun kò bẹ̀rẹ̀. Mo ń fi àṣẹ tó tọ́ ránṣẹ́ báyìí.', confirm: 'Funfun kò bẹ̀rẹ̀. Ṣé kí n pàṣẹ pupa báyìí?',
    redSent: 'Wọ́n ti fìdí rẹ̀ múlẹ̀ pé funfun kò tẹ̀, nítorí náà mo ti pàṣẹ pupa. O kò ní san owó lẹ́ẹ̀mejì.', redOn: 'Pupa ti ń tẹ̀ báyìí, funfun kò tẹ̀ rárá. Ẹ̀ẹ̀kan ṣoṣo lo san.',
    againSent: 'Àṣẹ àkọ́kọ́ kò dé ọ̀dọ̀ ẹ̀rọ, nítorí náà mo ti tún fi funfun ránṣẹ́. O kò ní san owó lẹ́ẹ̀mejì.', againOn: 'Funfun ti ń tẹ̀ báyìí. Ẹyọ kan ṣoṣo. Ẹ̀ẹ̀kan ṣoṣo lo san.',
    whiteOn: 'Funfun ti bẹ̀rẹ̀ sí tẹ̀. Ẹ̀ẹ̀kan ṣoṣo lo san.', keptWhite: 'Funfun ti bẹ̀rẹ̀, kò ṣeé dá dúró, nítorí náà mo fi í sílẹ̀. Mi ò pàṣẹ pupa. Ẹ̀ẹ̀kan ṣoṣo lo san.', tooLate: 'Funfun ti bẹ̀rẹ̀, kò ṣeé dá dúró. Mi ò pàṣẹ nǹkan mìíràn.',
    stopped: 'Ó ti dájú. Funfun kò ní tẹ̀, owó rẹ sì ti padà.', missed: 'Funfun kò tẹ̀, ṣùgbọ́n ẹ̀rọ ti parí iṣẹ́ òní. Mi ò pàṣẹ nǹkan kan, owó rẹ sì ti padà.', silent: 'Ẹ̀rọ kò tíì dáhùn. Funfun lè ti máa tẹ̀, nítorí náà mi ò ní tún pàṣẹ. Jọ̀wọ́ pe ṣọ́ọ̀bù náà.' },
};
const line = (x, lang) => L[lang][state(x)];
export const now = (x, lang) => flip(x, line(x, lang));
export const opening = (x, lang) => (isOpen(x) && x.t <= CALL_AT + 60 && !x.told.length ? flip(x, `${L[lang].hello} ${line(x, lang)} ${L[lang].ask}`) : now(x, lang));
export const SAYINGS = { en: ['Change it to red if white hasn’t started', 'Has it started?', 'Cancel it'], pcm: ['Make am red if white never start', 'E don start?', 'Cancel am'], yo: ['Yí i sí pupa tí funfun kò bá tíì bẹ̀rẹ̀', 'Ṣé ó ti bẹ̀rẹ̀?', 'Fagi lé e'] };
export const YESNO = { en: ['Yes, order red', 'Cancel it'], pcm: ['Yes, order red', 'Cancel am'], yo: ['Bẹ́ẹ̀ ni, pàṣẹ pupa', 'Fagi lé e'] };

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'");
export function wantsByRules(text) {
  const s = plain(text), g = interpretByRules(s.replace(/\bpupa\b/g, 'red').replace(/\bfunfun\b/g, 'white').replace(/\bti white ko ba tii bere\b/, ''), SHOP);
  if (/\b(cancel|stop|refund|reverse|money back|fagi le|da .*duro)\b/.test(s) && !/\b(don't|do not|no) (cancel|stop)\b/.test(s) && !/\b(red|pupa)\b/.test(s)) return { wants: 'stop', askFirst: false };
  if (/^(has|have|did|is|when|where|how|why|what|e don|se o ti|wetin)\b/.test(s)) return { wants: 'question', askFirst: false };
  if (g.goal !== 'unclear') return { wants: g.goal, askFirst: g.askFirst };
  if (/\b(keep|leave|stay|white|funfun)\b/.test(s)) return { wants: 'keep', askFirst: false };
  return { wants: /\?|\b(start|print|status|order|colou?r)\w*\b/.test(s) ? 'question' : 'unclear', askFirst: false };
}
export const facts = (x) => { startAt(x.start); return [`Paid once: ${naira(x.price)} for one ${x.model}, in white.`, `The order went out at ${clock(0)} and the connection dropped.`, 'The order list shows nothing, but it was last updated before the order, so that proves nothing.', ...x.job.inbox.filter((m) => m.type === 'status').map((m) => `The printer, about ${clock(m.occurredAt)}: ${said(m)}`)]; };
