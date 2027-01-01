import test from 'node:test';
import assert from 'node:assert/strict';
import { stress, test as grid } from '../public/engine/proof.js';
test('started, waiting, not started, unknown: changed mid-order, never two', () => { const g = grid(); assert.equal(g.length, 12); for (const r of g) assert.ok(r.ok, r.reply + r.words); const made = (a, b) => g.find((r) => r.reply === a && r.words.startsWith(b)).made; assert.deepEqual(made('Started', 'Change'), ['white']); assert.deepEqual(made('Not started', 'Change'), ['red']); assert.deepEqual(made('Waiting', 'Change'), ['red']); assert.deepEqual(made('Not started', 'Stop'), []); });
test('3,000 random orders: none printed twice, no refund for a real print', () => { const r = stress(); console.log(r); assert.equal(r.twice, 0); assert.equal(r.wrongRefund, 0); });
