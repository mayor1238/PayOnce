import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, move, now, replay, steps, tell } from '../public/engine/talk.js';
import { wantsByRules } from '../public/engine/agent.js';
import { converse, prompt, safeToSay } from '../brain.js';
import { live } from '../live.js';

const make = (scenario, t, over = {}) => { const x = begin({ to: { name: 'Iya Bose Stores', short: 'Iya Bose', bank: 'GTBank', no: '0123456789' }, amount: 15000, scenario, start: 50700, ...over }); for (let s = 0; s <= t; s += 5) move(x, s); return x; };
const ai = (o) => async () => o;

test('people can ask for the money back in many ways', () => {
  for (const s of ['Reverse it', 'I want to reverse it', 'can you reverse the money?', 'I want my money back', 'abeg return my money', 'I sent it to the wrong person', 'cancel the transfer', 'bring it back', 'Dá owó mi padà', 'Reverse am']) assert.equal(wantsByRules(s).wants, 'reverse', s);
  for (const s of ['Has it been reversed?', 'Should I send it again?', 'when will my refund come back']) assert.equal(wantsByRules(s).wants, 'question', s);
});
test('a reversal never sends money and never promises it', () => {
  for (const sc of ['stuck', 'refund', 'down', 'late']) { const x = make(sc, 60); tell(x, { wants: 'reverse' }, 'reverse it', 'rules'); for (let t = 60; t <= 600; t += 5) { move(x, t); assert.equal(x.job.runs.length, 1); assert.ok(now(x, 'en') && now(x, 'pcm') && now(x, 'yo')); } }
  const x = make('stuck', 60); tell(x, { wants: 'reverse' }, '', 'rules'); assert.match(now(x, 'en'), /cannot force/); move(x, 300); assert.match(now(x, 'en'), /Iya Bose has to agree/);
});
test('the AI answers in its own words when they are safe', async () => {
  const x = make('stuck', 60), said = 'Don’t worry Tola. Your ₦15,000 is still moving, so please don’t send it again.';
  const r = await converse(x, { text: 'I am scared', lang: 'en' }, ai({ wants: 'question', askFirst: false, reply: said })); assert.equal(r.reply, said); assert.equal(r.source, 'ai');
});
test('an unsafe sentence from the AI is never spoken', () => {
  const x = make('stuck', 60);
  for (const s of ['You can send it again now.', 'It is safe to pay again.', 'Oya send am again.', 'You fit pay again.', 'The money has arrived.', 'Your money is back in your account.', 'Please tell me your PIN.', 'Your ₦20,000 is on the way.', 'O lè tún san án.', 'Go ahead and resend.']) assert.equal(safeToSay(s, x), false, s);
  for (const s of ['Please don’t send it again yet.', 'It is not safe to pay again.', 'No send am again, e still dey road.', 'The money has not arrived yet.', 'I will never ask for your PIN.', 'Your ₦15,000 is at NIBSS.', 'Má tún san án.']) assert.equal(safeToSay(s, x), true, s);
  const y = make('refund', 400); assert.equal(safeToSay('Your money is back, so you can pay again.', y), true);
});
test('a confused AI still cannot pay twice', async () => {
  const x = make('stuck', 60); const r = await converse(x, { text: 'send it', lang: 'en' }, ai({ wants: 'yes', askFirst: false, reply: 'Done, you can pay again.' }));
  assert.equal(r.wants, 'question'); assert.equal(r.source, 'guard'); assert.match(r.reply, /Do not pay again/); for (let t = 60; t <= 600; t += 5) move(x, t); assert.equal(x.job.runs.length, 1);
});
test('if the AI fails, rules carry on', async () => {
  const x = make('refund', 60); const r = await converse(x, { text: 'Reverse it', lang: 'pcm' }, async () => { throw new Error('busy'); }); assert.equal(r.wants, 'reverse'); assert.match(r.reply, /I don tell your bank/);
});
test('replaying what was said gives the same transfer', () => {
  const x = make('refund', 60); tell(x, { wants: 'switch' }, '', 'ai'); for (let t = 60; t <= 400; t += 5) move(x, t);
  const y = replay({ to: x.to, amount: x.amount, scenario: x.scenario, start: x.start, t: 400, told: x.told }); assert.equal(y.job.state, x.job.state); assert.equal(y.job.runs.length, 2); assert.deepEqual(steps(y), steps(x));
  assert.match(prompt(x, 'yo', [], 'x')[0].content, /Yorùbá/);
});
test('the live API runs a whole transfer and refuses a double payment', async () => {
  const q = new URLSearchParams(), body = { name: 'Iya Bose Stores', bank: 'GTBank', account: '0123456789', amount: 15000, customer: 'c1', scenario: 'refund' };
  const [code, v] = await live('POST', '/api/transfers', body, q); assert.equal(code, 201); assert.equal(v.steps.length, 3); assert.equal(v.balanceChange, -15000); assert.equal(v.call.ring, false);
  assert.equal((await live('POST', '/api/transfers', body, q))[0], 409);
  assert.equal((await live('POST', '/api/transfers', { ...body, amount: -5 }, q))[0], 400);
  const [, s] = await live('POST', `/api/transfers/${v.id}/say`, { text: 'Reverse it', lang: 'en' }, q); assert.equal(s.understood, 'reverse'); assert.match(s.reply, /bring your ₦15,000 back/);
  const real = Date.now; Date.now = () => real() + 120000; try { const [, w] = await live('GET', `/api/transfers/${v.id}`, null, q); assert.equal(w.status, 'Refunded'); assert.equal(w.balanceChange, 0); assert.equal(w.call.ring, true); assert.ok(w.safeToPayAgain && w.messageId > v.messageId); } finally { Date.now = real; }
  assert.equal((await live('GET', '/api/transfers/nope', null, q))[0], 404);
});
