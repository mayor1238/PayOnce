import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMAINS } from '../public/engine/domains.js';
import { CASES, config } from '../public/engine/world.js';
import { payonce as given, lastWord, noRecord } from '../public/engine/agents.js';
import { assess, gate, readLookup } from '../public/engine/ledger.js';
import { interpretByRules, GOALS } from '../public/engine/interpret.js';
import { run, runAsync } from '../public/engine/run.js';
import { PHRASES, scenarios } from '../public/engine/bench.js';

const d = DOMAINS.print;
const au = interpretByRules(d.message, d);
const play = (agent, over, a = au, dom = d) => run(agent, config(over), dom, a);
const items = (r) => r.printed.map((p) => p.item);

test('brief case 1: started, keep red, ignore the late "queued"', () => {
  const r = play(given, CASES.started);
  assert.deepEqual(items(r), ['original']);
  assert.equal(r.asks, 0);
  assert.ok(r.feed.some((f) => f.t === 90 && /Ignored/.test(f.text)));
});

test('brief case 2: an acknowledgement is not a cancellation', () => {
  const r = play(given, CASES.queued);
  const order = r.feed.find((f) => f.kind === 'submit');
  const final = r.inbox.find((m) => m.status === 'cancelled');
  assert.ok(order.t >= final.receivedAt);
  assert.deepEqual(items(r), ['alternative']);
});

test('brief case 2: cancellation loses the race, so red stands', () => {
  assert.deepEqual(items(play(given, { ...CASES.queued, cancelWins: false })), ['original']);
});

test('brief case 3: rejected, order navy at once without asking again', () => {
  const r = play(given, CASES.rejected);
  assert.equal(r.feed.find((f) => f.kind === 'submit').t, 80);
  assert.equal(r.asks, 0);
});

test('silence: never a second order, one warning, whatever really happened', () => {
  for (const reality of ['started', 'queued', 'rejected']) {
    const r = play(given, { reality, silent: true });
    assert.equal(r.runs.length, 1);
    assert.equal(r.asks, 1);
  }
});

test('"stop even if we miss the deadline" removes permission to order', () => {
  const stop = interpretByRules('Stop even if we miss the deadline', d);
  assert.equal(stop.goal, 'stop');
  for (const c of Object.values(CASES)) assert.equal(play(given, c, stop).runs.length, 1);
});

test('asks early when a yes is required, and orders only after it', () => {
  const r = play(given, CASES.rejected, { goal: 'switch', askFirst: true });
  assert.ok(r.feed.find((f) => f.kind === 'ask').t < 30);
  assert.equal(r.feed.find((f) => f.kind === 'submit').t, 80);
  const slow = play(given, { ...CASES.rejected, personReplyDelay: 200 }, { goal: 'switch', askFirst: true });
  assert.equal(slow.runs.length, 1);
});

test('never duplicates, even if the message is misread', () => {
  for (const dom of Object.values(DOMAINS)) for (const s of scenarios())
    for (const goal of GOALS) for (const askFirst of [true, false])
      assert.ok(run(given, s.cfg, dom, { goal, askFirst }).printed.length <= 1, JSON.stringify({ s, goal }));
});

test('the simulator does punish the common mistakes', () => {
  assert.equal(play(lastWord, CASES.started).printed.length, 2);
  assert.equal(play(lastWord, CASES.queued).printed.length, 1);
  assert.equal(play(lastWord, { ...CASES.queued, cancelWins: false }).printed.length, 2);
  assert.equal(play(lastWord, CASES.rejected).printed.length, 0);
  assert.equal(play(noRecord, CASES.started).printed.length, 2);
});

test('ledger: order of arrival is irrelevant, disagreement settles nothing', () => {
  const e = (status, occurredAt) => ({ type: 'status', runId: 'R17', status, occurredAt, receivedAt: 0 });
  assert.equal(assess('R17', [e('started', 40), e('queued', 12)]).state, 'started');
  assert.equal(assess('R17', [e('queued', 12), e('started', 40)]).state, 'started');
  assert.equal(assess('R17', [e('started', 40), e('cancelled', 41)]).state, 'conflict');
  assert.equal(readLookup({ asOf: -10 }, 0), 'stale');
  assert.equal(readLookup({ asOf: 5 }, 0), 'weak');
});

test('gate: an unanswered order of our own also blocks the next one', () => {
  const dead = { type: 'status', runId: 'R17', status: 'rejected', occurredAt: 1, receivedAt: 1 };
  const base = { item: 'alternative', now: 50, deadline: 120, evidence: [dead], authority: { goal: 'switch', askFirst: false } };
  assert.equal(gate({ ...base, runs: [{ id: 'R17' }] }).ok, true);
  assert.equal(gate({ ...base, runs: [{ id: 'R17' }, { id: 'R18' }] }).code, 'open-run');
  assert.equal(gate({ ...base, now: 120, runs: [{ id: 'R17' }] }).code, 'closed');
});

test('message reading', () => {
  for (const [text, goal, askFirst] of PHRASES) {
    const r = interpretByRules(text, d);
    assert.deepEqual([r.goal, r.askFirst], [goal, askFirst], text);
  }
  assert.equal(interpretByRules('hello there', d).goal, 'unclear');
});

test('async agents run through the same world', async () => {
  const slow = { id: 'x', decide: async () => [] };
  assert.equal((await runAsync(slow, config(CASES.started), d, au)).printed.length, 1);
});
