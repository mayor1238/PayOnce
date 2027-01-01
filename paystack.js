// Real calls to Paystack, in test mode only. Test mode uses Paystack's live service with pretend money.
import { randomBytes } from 'node:crypto';
import { naira } from './public/engine/payments.js';

const KEY = (process.env.PAYSTACK_SECRET_KEY || '').trim();
const BASE = (process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co').replace(/\/$/, '');
// A live key could move real money, so this demo refuses to start with one.
export const PAYSTACK = /^[sr]k_test_/.test(KEY);
if (KEY && !PAYSTACK) console.warn('PAYSTACK_SECRET_KEY is not a test key (sk_test_... or rk_test_...). Paystack is switched off.');
export const ours = (ref) => typeof ref === 'string' && /^payonce_[a-f0-9]{24}$/.test(ref);
const AMOUNT_KOBO = 1500000;

async function call(path, body) {
  const r = await fetch(BASE + path, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${KEY}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.status) throw new Error(`Paystack ${path.split('/')[1]} answered ${r.status}: ${j.message || 'no message'}`);
  return j.data;
}
export async function start(back) {
  const reference = `payonce_${randomBytes(12).toString('hex')}`;
  const d = await call('/transaction/initialize', { email: 'demo@example.com', amount: String(AMOUNT_KOBO), reference, callback_url: back });
  return { reference, url: d.authorization_url };
}
export const refund = (reference) => call('/refund', { transaction: reference });

const secs = (iso) => Math.floor(Date.parse(iso) / 1000) || 0;
const at = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Africa/Lagos' }) : 'an unknown time');
const ev = (status, iso) => ({ type: 'status', runId: 'P1', status, occurredAt: secs(iso), receivedAt: Math.floor(Date.now() / 1000) });

// Turns Paystack's words into the same evidence the rest of PayOnce uses. tx and refunds are raw Paystack data.
export function gateway(tx) {
  const say = (text, evidence = [], flags = {}) => ({ where: 'Paystack, payment', text: `Paystack says "${tx.status}". ${text}`, evidence, ...flags });
  switch (tx.status) {
    case 'success': return say(`${naira(tx.amount / 100)} received at ${at(tx.paid_at)}.`, [ev('started', tx.paid_at)]);
    case 'failed': return say(`It was refused${tx.gateway_response ? `: ${tx.gateway_response}` : ''}.`, [ev('rejected', tx.created_at)], { declined: true });
    case 'reversed': return say('It was returned or is being returned.', [ev('rejected', tx.created_at)]);
    case 'abandoned': return say('The payment was opened but not finished.', [], { unfinished: true });
    default: return say('No final result yet.', [ev('queued', tx.created_at)]);
  }
}
export function refunds(tx, list) {
  const where = 'Paystack, refund', full = list.filter((r) => r.status === 'processed').reduce((n, r) => n + Number(r.amount), 0) >= tx.amount;
  const open = list.find((r) => r.status !== 'processed' && r.status !== 'failed');
  if (list.length && full) return { where, text: 'The full refund is complete.', evidence: [], refunded: true };
  if (open) return { where, text: `A refund has started (${open.status}) but is not complete.`, evidence: [], refundPending: true };
  return { where, text: 'No refund on this payment.', evidence: [] };
}

// The two places the agent can look when a payment came through Paystack.
export function sources(reference) {
  let tx; const get = () => (tx ||= call(`/transaction/verify/${reference}`));
  const down = (where) => ({ where, text: 'No answer from Paystack.', evidence: [] });
  return {
    tools: [
      { name: 'check_payment', description: 'Ask Paystack for the status of this payment.' },
      { name: 'check_refund', description: 'Ask Paystack whether this payment has been refunded.' },
    ],
    amount: async () => { try { return (await get()).amount / 100; } catch { return null; } },
    async run(name) {
      try {
        const t = await get();
        if (name === 'check_payment') return gateway(t);
        return refunds(t, await call(`/refund?transaction=${encodeURIComponent(t.id)}&currency=NGN`));
      } catch (e) { console.warn(e.message); return down(name === 'check_payment' ? 'Paystack, payment' : 'Paystack, refund'); }
    },
  };
}
