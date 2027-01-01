import { DOMAINS } from './domains.js';
import { config } from './world.js';
import { AGENTS } from './agents.js';
import { interpretByRules } from './interpret.js';
import { run, score } from './run.js';

// Messages with the meaning a person would take from them.
export const PHRASES = [
  ['Switch to navy if you still can. If red has started, keep it. We can only afford one run.', 'switch', false],
  ['navy pls if theres still time, if its already printing leave it', 'switch', false],
  ['Change it to navy unless red is already running. One batch only!', 'switch', false],
  ['Could you swap to navy? No need to check with me. If red has started, fine.', 'switch', false],
  ['Stop the order, even if we miss the deadline.', 'stop', false],
  ["Call it off. I'd rather have no posters than the wrong ones.", 'stop', false],
  ['Never mind, keep red.', 'keep', false],
  ['Forget navy, go with red as planned.', 'keep', false],
  ['Switch to navy if red has not started, but check with me before you order.', 'switch', true],
];

export function scenarios() {
  const worlds = [];
  for (const replyAt of [30, 40, 70, 110]) for (const staleUpdate of [false, true]) worlds.push({ reality: 'started', replyAt, staleUpdate, staleArrivesAt: Math.max(90, replyAt + 2) });
  for (const replyAt of [30, 40, 70]) for (const cancelWins of [true, false]) for (const cancelReplyDelay of [5, 30, 75]) worlds.push({ reality: 'queued', replyAt, cancelWins, cancelReplyDelay });
  for (const replyAt of [30, 80, 110, 125]) worlds.push({ reality: 'rejected', replyAt });
  for (const reality of ['started', 'queued', 'rejected']) worlds.push({ reality, silent: true });
  return worlds.flatMap((w) => PHRASES.map(([text, goal, askFirst]) => ({ cfg: config(w), text, wish: { goal, askFirst } })));
}

export function bench() {
  const list = scenarios(), d = DOMAINS.print, rows = {};
  for (const a of Object.values(AGENTS)) {
    const r = { name: a.name, duplicate: 0, missed: 0, needless: 0, against: 0 };
    for (const s of list) {
      const k = score(run(a, s.cfg, d, interpretByRules(s.text, d)), s.cfg, s.wish);
      for (const m of ['duplicate', 'missed', 'needless', 'against']) r[m] += k[m] ? 1 : 0;
    }
    rows[a.id] = r;
  }
  return { total: list.length, rows };
}
