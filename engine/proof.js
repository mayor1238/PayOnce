// The HackOrbit test: every answer the printer can give, with the instruction changed while the first order is unresolved.
import * as P from './printjob.js';
export const REPLIES = [['started', 'Started', 'White was already printing'], ['queued', 'Waiting', 'White was still in the queue'], ['rejected', 'Not started', 'The order never arrived'], ['silent', 'Unknown', 'The printer never answers']];
export const ORDERS = [['switch', 'Change to red if white hasn’t started'], ['keep', 'Keep white'], ['stop', 'Stop, even if we miss the deadline']];
const play = (c, told, over) => { const x = P.begin({ model: 'part', price: 1, start: 0, case: c, over }); for (const [t, wants] of told) { P.move(x, t); P.tell(x, { wants }); } P.move(x, 260); return x; };
// What really happened, from the simulated world, not from what the agent believes.
export function test() {
  return REPLIES.flatMap(([c, reply, fact]) => ORDERS.map(([w, words]) => { const x = play(c, [[20, w]]), made = x.job.w.printed.map((m) => (m.item === 'original' ? 'white' : 'red')); return { reply, fact, words, made, says: P.now(x, 'en'), ok: made.length <= 1 }; }));
}
// Many orders with random replies, delays and changes of mind. The same seed always gives the same orders.
export function stress(n = 3000, seed = 7) {
  const r = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = (a) => a[Math.floor(r() * a.length)]; let twice = 0, one = 0, none = 0, wrongRefund = 0;
  for (let i = 0; i < n; i++) {
    const reality = pick(['started', 'queued', 'rejected']), replyAt = 5 + Math.floor(r() * 125), t1 = 1 + Math.floor(r() * 90), over = { reality, replyAt, silent: r() < .2, staleUpdate: r() < .5, staleArrivesAt: replyAt + Math.floor(r() * 30), cancelWins: r() < .5, cancelReplyDelay: Math.floor(r() * 80) };
    const x = play('ok', [[t1, pick(['switch', 'keep', 'stop'])], ...(r() < .6 ? [[t1 + Math.floor(r() * 60), pick(['switch', 'keep', 'stop'])]] : [])], over), k = x.job.w.printed.length; if (k > 1) twice++; else if (k) one++; else none++; if (k && P.refunded(x)) wrongRefund++;
  }
  return { n, twice, one, none, wrongRefund };
}
