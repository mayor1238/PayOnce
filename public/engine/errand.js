// "Send it to her OPay instead, if it hasn't landed."
// The same problem as "switch to navy if you still can": a new wish, and a first action nobody can take back.
import { assess, gate } from './ledger.js';
import { CHECKS, ID, LAST, decide, mayPayAgain } from './payments.js';

export const CLOSES = LAST; // the shop shuts, like the print queue
export const PAY = {
  id: 'pay', person: 'buyer', unit: 'payment',
  original: { name: 'GTBank' }, alternative: { name: 'OPay' },
};
const ALT = 'P2', LANDS_AFTER = 10;

// One errand, from the change of mind until it is settled. step(t) looks, then acts at most once.
// state: wait | sending | sent | left | stopped | tell | confirm | unclear | closed
export class Errand {
  // Watches only, until told otherwise. A new instruction keeps the same run history, so the limit of one payment holds.
  constructor(transfer, authority = { goal: 'keep', askFirst: false }) { this.tr = transfer; this.au = authority; this.runs = [{ id: ID }]; this.log = []; this.approved = false; }
  note(t, text) { if (this.log.at(-1)?.text !== text) this.log.push({ t, text }); }
  look(t) {
    this.findings = Object.values(CHECKS).map((c) => c(this.tr, t));
    this.evidence = this.findings.flatMap((f) => f.evidence);
    if (this.sentAt !== undefined && t >= this.sentAt + LANDS_AFTER) this.evidence.push({ type: 'status', runId: ALT, status: 'started', occurredAt: this.sentAt + LANDS_AFTER, receivedAt: t });
    return decide(this.findings);
  }
  step(t) {
    const verdict = this.verdict = this.look(t), { au } = this;
    const is = (state, text) => { this.note(t, text); return (this.state = state); };
    if (this.runs.length > 1) return assess(ALT, this.evidence).state === 'started' ? is('sent', 'OPay confirmed it. One payment in total.') : is('sending', 'Sent to OPay. Waiting for OPay to confirm.');
    if (verdict === 'received') return is('left', 'The first payment landed at GTBank. Nothing sent to OPay.');
    if (au.goal === 'unclear') return is('unclear', 'The instruction was not clear, so nothing was sent.');
    if (au.goal === 'stop') return is('stopped', 'Told to stop. No new payment will be sent.');
    if (t >= CLOSES) return is('closed', 'The shop closed with no final answer. No second payment was sent.');
    if (au.goal === 'keep') return mayPayAgain(verdict) ? is('tell', 'The refund is back. Told the buyer, sent nothing.') : is('wait', 'Watching the first payment. Nothing else will be sent.');

    // Switching. The gate wants proof the first payment is dead. The budget of one wants the refund back too.
    const g = gate({ item: 'alternative', now: t, deadline: CLOSES, runs: this.runs, evidence: this.evidence, authority: au, approved: this.approved });
    if (g.ok && mayPayAgain(verdict)) {
      this.runs.push({ id: ALT }); this.sentAt = t;
      return is('sending', 'The first payment failed and the refund is back. The buyer already asked for OPay, so it was sent without asking again.');
    }
    if (g.code === 'needs-yes' && mayPayAgain(verdict)) return is('confirm', 'The refund is back. The buyer wanted to be asked first.');
    return is('wait', { pending: 'The first payment is still moving. Nothing sent to OPay.', unknown: 'No final answer. Silence is not failure. Nothing sent to OPay.', failed: 'The first payment failed, but the refund is not back. Nothing sent to OPay.' }[verdict]);
  }
  get settled() { return ['sent', 'left', 'stopped', 'tell', 'closed', 'unclear'].includes(this.state); }
}
