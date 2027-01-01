// A simulated transfer between two banks. Nothing here touches a real bank.
// Time is in seconds after the buyer pressed send.
import { assess, isDead } from './ledger.js';

export const AMOUNT = 15000, LAST = 600, ID = 'P1';
const pad = (n) => String(n).padStart(2, '0');
export const BASE = 14 * 3600 + 300; let start = BASE;
export const startAt = (s) => { start = s; }; // the app sets this to the moment of the demo
export const clock = (t) => { const s = start + t; return `${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
export const naira = (n) => `₦${n.toLocaleString('en-NG')}`;

// Hidden truth. `credited`, `rejected` and `reversed` are the moments each thing really happens.
export const TRANSFERS = {
  ok: { name: 'It goes through normally', credited: 25, alertAt: 25 },
  late: { name: 'It landed, but the alert is late', credited: 20, alertAt: 420, oldSms: { says: 'Transfer pending', at: 10, arrives: 200 } },
  stuck: { name: 'Stuck in the middle, then lands', credited: 245, alertAt: 250 },
  refund: { name: 'It fails, then the money comes back', rejected: 90, reversed: 360 },
  down: { name: 'The network gives no answer', credited: 30, alertAt: 9999, down: true },
};
const REFRESH = 60; // the seller's transaction list only updates once a minute

// The three places the agent can look. Each answers only for the moment it is asked.
export const CHECKS = {
  check_sender_bank(tr, t) {
    if (tr.reversed <= t) return ans('Buyer’s bank', `The refund was paid back at ${clock(tr.reversed)}.`, [st('cancelled', tr.reversed, t)], { refunded: true });
    if (tr.rejected <= t) return ans('Buyer’s bank', 'Debited. A refund has started but is not paid yet.', [], { refundPending: true });
    const e = tr.oldSms && tr.oldSms.arrives <= t ? [st('queued', tr.oldSms.at, tr.oldSms.arrives)] : [];
    return ans('Buyer’s bank', e.length ? `Debited at ${clock(0)}. A late text says "pending", but it describes ${clock(tr.oldSms.at)}.` : `Debited at ${clock(0)}. The money has left.`, e);
  },
  check_nibss(tr, t) {
    if (tr.down) return ans('NIBSS', 'No answer. The status service timed out.', []);
    if (tr.credited <= t) return ans('NIBSS', `The seller’s bank accepted it at ${clock(tr.credited)}.`, [st('started', tr.credited, t)]);
    if (tr.rejected <= t) return ans('NIBSS', `The seller’s bank turned it down at ${clock(tr.rejected)}.`, [st('rejected', tr.rejected, t)]);
    return ans('NIBSS', 'Still being processed. No final result.', [st('queued', t, t)]);
  },
  check_receiver_bank(tr, t) {
    if (tr.down) return ans('Seller’s bank', 'No answer. The service timed out.', []);
    const asOf = Math.floor(t / REFRESH) * REFRESH;
    if (tr.credited <= asOf) return ans('Seller’s bank', `Credited at ${clock(tr.credited)}.`, [st('started', tr.credited, t)]);
    return ans('Seller’s bank', `Not on their list yet. But the list is from ${clock(asOf)}, so this does not prove it failed.`, []);
  },
};
const st = (status, occurredAt, receivedAt) => ({ type: 'status', runId: ID, status, occurredAt, receivedAt });
const ans = (where, text, evidence, flags = {}) => ({ where, text, evidence, ...flags });

// The decision. Fixed code, never the AI. "Safe to pay again" needs proof of two things:
// the first payment cannot land, and the money is back.
export function decide(findings) {
  const evidence = findings.flatMap((f) => f.evidence);
  const has = (flag) => findings.some((f) => f[flag]);
  const b = assess(ID, evidence), refunded = has('refunded');
  // Received, then fully or partly on its way back.
  if (b.state === 'started') return refunded ? 'reversed' : has('refundPending') ? 'failed' : 'received';
  if (isDead(b)) return refunded ? 'reversed' : has('declined') && !has('refundPending') ? 'declined' : 'failed';
  if (has('unfinished')) return 'unfinished';
  if (b.state === 'queued') return 'pending';
  return 'unknown'; // silence, or final answers that disagree
}
export const mayPayAgain = (verdict) => verdict === 'reversed';

// What an assistant does when it takes "no alert" to mean "no payment".
export function ordinary(tr, t) {
  const sawAlert = tr.alertAt <= t;
  const lands = tr.credited !== undefined;
  return sawAlert
    ? { says: 'The seller has an alert. All done.', lost: false }
    : { says: 'The seller sees nothing, so it failed. Send it again.', lost: lands, tiedUp: !lands && !(tr.reversed <= t) };
}
