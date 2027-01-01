import test from 'node:test';
import assert from 'node:assert/strict';
import { Errand, PAY, CLOSES } from '../public/engine/errand.js';
import { TRANSFERS } from '../public/engine/payments.js';
import { GOALS, interpretByRules } from '../public/engine/interpret.js';

const SWITCH = { goal: 'switch', askFirst: false };
// Runs an errand to the end and counts what truly arrived.
function play(key, au, from = 60, step = 5, yesAt = Infinity) {
  const tr = TRANSFERS[key], job = new Errand(tr, au);
  for (let t = from; ; t = Math.min(CLOSES, t + step)) { if (t >= yesAt) job.approved = true; job.step(t); if (job.settled || t === CLOSES) break; }
  return { job, arrived: (tr.credited !== undefined ? 1 : 0) + (job.runs.length - 1), sent: job.runs.length - 1 };
}

test('the change of mind, in all four realities', () => {
  assert.deepEqual([play('late', SWITCH).job.state, play('late', SWITCH).sent], ['left', 0]);
  assert.deepEqual([play('stuck', SWITCH).job.state, play('stuck', SWITCH).sent], ['left', 0]);
  const r = play('refund', SWITCH);
  assert.deepEqual([r.job.state, r.sent], ['sent', 1]);
  assert.ok(r.job.sentAt >= TRANSFERS.refund.reversed, 'never before the refund is back');
  assert.deepEqual([play('down', SWITCH).job.state, play('down', SWITCH).sent], ['closed', 0]);
});
test('"stop" and "leave it" never send anything', () => {
  for (const k of Object.keys(TRANSFERS)) for (const goal of ['stop', 'keep', 'unclear']) assert.equal(play(k, { goal, askFirst: false }).sent, 0);
});
test('asks first when told to, and waits for the yes', () => {
  const ask = { goal: 'switch', askFirst: true };
  const held = new Errand(TRANSFERS.refund, ask); held.step(400); assert.equal(held.state, 'confirm'); assert.equal(held.runs.length, 1);
  assert.equal(play('refund', ask).sent, 0);
  const yes = play('refund', ask, 60, 5, 420); assert.equal(yes.sent, 1); assert.ok(yes.job.sentAt >= 420);
});
test('never more than one payment arrives, however the message is read or when it comes', () => {
  for (const k of Object.keys(TRANSFERS)) for (const goal of GOALS) for (const askFirst of [true, false]) for (let from = 0; from < CLOSES; from += 15) for (const step of [1, 7, 60])
    assert.ok(play(k, { goal, askFirst }, from, step, 200).arrived <= 1, `${k} ${goal} ${from}`);
});
test('reads the change of mind without AI', () => {
  for (const [s, goal, ask] of [
    ['Send it to her OPay instead, if it hasn’t gone. If it has landed, leave it. I only have 15k.', 'switch', false],
    ['Send am go OPay if e never enter. If e don enter, leave am.', 'switch', false],
    ['Use her OPay, but ask me before you send.', 'switch', true],
    ['Just leave it', 'keep', false], ['Abeg leave am', 'keep', false],
    ['Stop everything', 'stop', false], ['No send anything again', 'stop', false],
    ['What is the time?', 'unclear', false],
  ]) { const r = interpretByRules(s, PAY); assert.deepEqual([r.goal, r.askFirst], [goal, ask], s); }
});
import { wantsByRules } from '../public/engine/agent.js';
import { AGENT } from '../public/engine/words.js';
test('tells a question from an instruction', () => {
  for (const [s, w] of [['Should I send it again?', 'question'], ['Make I send am again?', 'question'], ['Where is my money', 'question'], ['She never see am o, dem debit me', 'question'], ['Can you send it to her OPay instead?', 'switch'], ['Stop everything', 'stop'], ['Just leave it', 'keep'], ['banana', 'unclear']]) assert.equal(wantsByRules(s).wants, w, s);
  for (const a of Object.values(AGENT)) assert.deepEqual(a.chips.map((c) => wantsByRules(c).wants), ['question', 'switch', 'stop']);
});
test('instructions given one after another still allow only one payment', () => {
  for (const k of Object.keys(TRANSFERS)) for (let a = 0; a < CLOSES; a += 50) for (let b = a; b < CLOSES; b += 50) {
    const job = new Errand(TRANSFERS[k]);
    for (let t = 0; t <= CLOSES; t += 10) { if (t === a) job.au = { goal: 'switch', askFirst: false }; if (t === b) job.au = { goal: a % 100 ? 'stop' : 'switch', askFirst: false }; job.step(t); }
    assert.ok((TRANSFERS[k].credited !== undefined ? 1 : 0) + job.runs.length - 1 <= 1);
  }
});
