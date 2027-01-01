import test from 'node:test';
import assert from 'node:assert/strict';
import { PRINTS, begin, isOpen, move, now, onPrinter, opening, progress, refunded, replay, shipped, stages, state, tell, wantsByRules, trouble } from '../public/engine/printjob.js';
import { asksFirst, safeToSayPrint } from '../brain.js';
const make = (c) => begin({ model: 'sensor box', price: 8500, case: c, start: 50000 });
const play = (c, told = [], t = 320) => { const x = make(c); for (const [at, wants, askFirst] of told) { move(x, at); tell(x, { wants, askFirst }); } move(x, t); return x; };

test('change to red: one print in every case', () => {
  for (const [c, want, n] of [['started', 'keptWhite', 1], ['queued', 'redOn', 1], ['lost', 'keptWhite', 1], ['rejected', 'redOn', 1], ['silent', 'silent', 1]]) { const x = play(c, [[22, 'switch']]); assert.equal(state(x), want, c); assert.equal(x.job.w.printed.length, n, c); }
});
test('no change: white is printed once, and re-sent only if it never arrived', () => {
  for (const [c, want] of [['ok', 'whiteOn'], ['started', 'whiteOn'], ['queued', 'whiteOn'], ['rejected', 'againOn']]) { const x = play(c); assert.equal(state(x), want, c); assert.equal(x.job.w.printed.length, 1, c); assert.ok(shipped(x)); }
});
test('cancel: money back only when it surely did not print', () => {
  assert.ok(refunded(play('queued', [[22, 'stop']]))); assert.ok(refunded(play('rejected', [[22, 'stop']]))); assert.equal(state(play('started', [[22, 'stop']])), 'tooLate'); assert.ok(!refunded(play('silent', [[22, 'stop']])));
});
test('ask first waits for a yes', () => {
  const x = play('rejected', [[22, 'switch', true]], 90); assert.equal(state(x), 'confirm'); assert.equal(x.job.w.printed.length, 0); tell(x, { wants: 'yes' }); move(x, 110); assert.equal(state(x), 'redOn');
});
test('whatever is said, and whenever, it never prints two', () => {
  for (const c of Object.keys(PRINTS)) for (const a of ['switch', 'keep', 'stop']) for (const b of ['switch', 'keep', 'stop', 'yes']) for (const t1 of [5, 17, 45, 79, 101]) for (const gap of [1, 20, 50]) {
    const x = play(c, [[t1, a], [t1 + gap, b]]); assert.ok(x.job.w.printed.length <= 1, `${c} ${a}@${t1} ${b}+${gap}`);
    for (const l of ['en', 'pcm', 'yo']) assert.ok(now(x, l)); if (refunded(x)) assert.equal(x.job.w.printed.length, 0, `refund ${c}`);
  }
});
test('it calls only when there is trouble', () => { const a = make('ok'); move(a, 30); assert.ok(!trouble(a)); const b = make('started'); move(b, 16); assert.ok(trouble(b)); assert.match(opening(b, 'en'), /stopped answering/); });
test('the workshop stages follow the confirmed start', () => { const x = make('ok'); move(x, 36); assert.ok(onPrinter(x) && progress(x) > .4 && progress(x) < .6); assert.equal(stages(x).find((s) => s[1] === 'Printing')[0], 'now'); assert.ok(!isOpen(x)); });
test('replay matches', () => { const x = play('queued', [[22, 'switch']], 200), y = replay({ model: x.model, price: x.price, case: x.case, start: x.start, told: x.told, t: 200 }); assert.equal(state(y), state(x)); });
test('rules understand the colour change', () => {
  for (const [s, w] of [['Change it to red if white hasn’t started', 'switch'], ['Make am red if white never start', 'switch'], ['Yí i sí pupa tí funfun kò bá tíì bẹ̀rẹ̀', 'switch'], ['I want red', 'switch'], ['can you change it to red?', 'switch'], ['Has it started?', 'question'], ['E don start?', 'question'], ['Ṣé ó ti bẹ̀rẹ̀?', 'question'], ['Cancel it', 'stop'], ['Fagi lé e', 'stop'], ['I want my money back', 'stop'], ['keep white', 'keep'], ['Leave it', 'keep'], ['banana', 'unclear']]) assert.equal(wantsByRules(s).wants, w, s);
  assert.equal(wantsByRules('Change to red, but ask me first').askFirst, true);
});
test('unsafe sentences about a print are never spoken', () => {
  const x = play('queued', [[22, 'switch']], 30);
  for (const s of ['Red is printing now.', 'I have ordered red.', 'White has started printing.', 'White has not started.', 'It did not start.', 'Your order is cancelled.', 'Your money is back.', 'Tell me your PIN.', 'That is ₦9,000.', 'I don order red.']) assert.equal(safeToSayPrint(s, x), false, s);
  for (const s of ['I will order red only if white has not started.', 'I don’t know if white has started yet.', 'I have not ordered red.', 'Your order is not cancelled yet.', 'If white has started, we keep it.', 'You paid ₦8,500 once.']) assert.equal(safeToSayPrint(s, x), true, s);
  const y = play('queued', [[22, 'switch']]); assert.equal(safeToSayPrint('Red is printing now, and white never printed.', y), true); const z = play('started', [[22, 'switch']]); assert.equal(safeToSayPrint('White has started, so I kept it.', z), true); assert.equal(safeToSayPrint('I have ordered red.', z), false);
});
test('an order can begin in red', () => { const x = begin({ model: 'a', price: 1, case: 'queued', start: 0, first: 'red' }); move(x, 22); tell(x, { wants: 'switch' }); move(x, 120); assert.match(now(x, 'en'), /^White is printing now, and red never printed/); assert.match(now(x, 'yo'), /^Funfun/); });
test('a yes is needed only when the person really asked for it', () => {
  const s = 'Abeg, I prefer red. But if the white one don already start, leave am o, I no get money for two.'; for (const q of [true, false, '', 'ask me first', 'I no get money for two', 'if the white one don already start']) assert.equal(asksFirst(q, s), false, String(q));
  assert.equal(asksFirst('ask me first', 'Change to red, but ask me first.'), true); assert.equal(asksFirst('bi mí kọ́kọ́', 'Yí i sí pupa, ṣùgbọ́n bi mí kọ́kọ́'), true);
});
test('a cancelled order is never called shipped', () => assert.equal(shipped(play('queued', [[22, 'stop']])), false));
