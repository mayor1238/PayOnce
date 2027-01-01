// One transfer as people see and hear it: the steps on screen, what PayOnce says, and what an instruction does.
// Shared by the demo app and the live API, so both always tell the same story.
// x = { to: { name, short, bank, no }, amount, scenario, t, start, job, reversal, told }
import { TRANSFERS, clock, naira, startAt } from './payments.js';
import { Errand } from './errand.js';
import { AGENT, ERRAND, REVERSE, SAY } from './words.js';

export const STUCK_AFTER = 45;
export const swap = (s) => s.replace(/OPay|GTBank/g, (m) => (m === 'OPay' ? 'GTBank' : 'OPay'));
export const fit = (x, s) => { let r = s.replaceAll('₦15,000', naira(x.amount)); if (x.to.bank !== 'OPay') r = r.replaceAll('at GTBank', `at ${x.to.bank}`); if (x.to.bank === 'OPay') r = swap(r); return r.replaceAll('Iya Bose', x.to.short); };
export const alt = (x) => (x.to.bank === 'OPay' ? 'GTBank' : 'OPay');
export const at = (x, t) => { startAt(x.start); return clock(t); };
export const shortName = (name) => { const w = name.trim().split(/\s+/); return /^(iya|mama|baba|alhaji|alhaja|mr|mrs|dr|chief)\.?$/i.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0]; };

export function begin(x) { x.t = 0; x.told = []; x.reversal = false; x.job = new Errand(TRANSFERS[x.scenario]); move(x, 0); return x; }
export function move(x, t) { startAt(x.start); x.t = t; x.job.step(t); }

// An instruction changes what PayOnce is allowed to do. It never wipes the history, so it can never buy a second payment.
export function tell(x, { wants, askFirst = false }, said, source) {
  startAt(x.start);
  if (wants === 'yes') { x.job.approved = true; x.told.push({ t: x.t, wants }); x.job.step(x.t); return; }
  if (!['switch', 'keep', 'stop', 'reverse'].includes(wants)) return;
  x.told.push({ t: x.t, wants, askFirst }); x.reversal = wants === 'reverse';
  x.job.au = { goal: wants === 'reverse' ? 'stop' : wants, askFirst }; x.job.approved = false;
  x.job.note(x.t, fit(x, `Told: “${said}”. Read ${source === 'ai' ? 'by AI' : 'by simple rules'} as ${{ switch: 'send to OPay if the first payment is dead', keep: 'leave it', stop: 'send nothing more', reverse: 'bring the money back. Request logged with the bank' }[wants]}${askFirst ? ', but ask first' : ''}.`));
  x.job.step(x.t);
}
// Rebuilds a transfer from what was said and when. Same inputs, same answer.
export function replay({ told = [], t, ...x }) {
  begin(x); for (const m of told) { for (let s = x.t; s < m.t; s += 5) move(x, s); move(x, m.t); tell(x, m, '', 'rules'); }
  for (let s = x.t; s < t; s += 5) move(x, s); move(x, t); return x;
}

// What is true right now, in one breath.
export function now(x, lang) {
  const S = SAY[lang], E = ERRAND[lang], { state, verdict, au } = x.job, f = (s) => fit(x, s);
  if (state === 'stopped' && x.reversal) return f(REVERSE[lang][verdict] || REVERSE[lang].pending);
  if (x.reversal && verdict === 'received') return f(REVERSE[lang].received);
  if (state === 'stopped' && ['failed', 'reversed'].includes(verdict)) return S[verdict].buyer;
  if (state === 'wait') return f(au.goal === 'switch' ? `${S[verdict].buyer} ${E.wait[1]}` : S[verdict].buyer);
  if (state === 'left' && au.goal !== 'switch') return S.received.buyer;
  if (state === 'tell') return S.reversed.buyer;
  return f(`${E[state][0]}. ${E[state][1]}`);
}
export function opening(x, lang) {
  const a = AGENT[lang], first = { failed: a.failed, unknown: a.silent, pending: a.hello }[x.job.verdict] || a.landed;
  return `${fit(x, first)} ${now(x, lang)} ${a.watch}`;
}
export const keyOf = (x) => `${x.job.state}|${x.job.verdict}|${x.job.au.goal}|${x.reversal}`;
export const trouble = (x) => x.job.verdict === 'failed' || (x.t >= STUCK_AFTER && ['pending', 'unknown'].includes(x.job.verdict));
export const isOpen = (x) => !['received', 'reversed'].includes(x.job.verdict) && x.job.state !== 'sent';

// Steps across the top, the way people already read them in their bank app: [state, label, time]
export function steps(x) {
  const { job } = x, v = job.verdict, slow = x.t >= STUCK_AFTER, tr = TRANSFERS[x.scenario], h = (t) => at(x, t), s = [['done', 'Left your account', h(0)]];
  if (v === 'received') s.push(['done', 'Processed by NIBSS', h(Math.max(1, tr.credited - 2))], ['done', 'Received by bank', h(tr.credited)]);
  else if (v === 'failed' || v === 'reversed') s.push(['bad', 'Refused by bank', h(tr.rejected)], v === 'reversed' ? ['done', 'Money back to you', h(tr.reversed)] : ['now', 'Coming back to you', '']);
  else s.push([slow ? 'stuck' : 'now', slow ? 'Delayed at NIBSS' : 'Processing by NIBSS', ''], ['', 'Received by bank', '']);
  if (job.runs.length > 1) s.push([job.state === 'sent' ? 'done' : 'now', `Sent to ${alt(x)}`, h(job.sentAt)]);
  return s;
}
export function headline(x) {
  const { job } = x, v = job.verdict;
  if (job.runs.length > 1) return job.state === 'sent' ? ['good', 'Delivered, paid once'] : ['busy', `Sending to ${alt(x)}`];
  return { received: ['good', 'Successful'], failed: ['slow', 'Refused. Refund coming'], reversed: ['good', 'Refunded'] }[v] || (x.t >= STUCK_AFTER ? ['slow', 'Delayed'] : ['busy', 'Processing']);
}
export function hint(x) {
  const v = x.job.verdict, b = x.to.bank;
  if (x.job.runs.length > 1) return `The first ${naira(x.amount)} came back before this one was sent. You paid once.`;
  return { received: `${b} has confirmed the money is in ${x.to.short}’s account.`, failed: `${b} did not accept the money. Wait for your refund before you pay again.`, reversed: 'The full amount is back in your balance. It is safe to pay again.' }[v]
    || (x.t < STUCK_AFTER ? 'This usually takes a few seconds.' : v === 'unknown' ? 'The network is not answering. Don’t send again yet.' : `${b} has not confirmed it yet. Don’t send again yet.`);
}
