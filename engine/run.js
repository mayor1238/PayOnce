import { World, END, DEADLINE } from './world.js';
import { gate } from './ledger.js';
import { payonce } from './agents.js';

// Steps one agent through one world. Yields only when an agent needs to wait on the network (live AI).
function* steps(agent, cfg, domain, authority) {
  const w = new World(cfg), inbox = [], feed = [], frames = [], done = new Set();
  let cancelAsked = false, active = null, asks = 0;
  for (let t = 0; t <= END; t++) {
    const fresh = w.tick(t);
    for (const m of fresh) { inbox.push(m); if (m.type === 'instruction') active = authority; }
    const view = () => ({ now: t, inbox, runs: w.runs, authority: active, domain, done, cancelAsked, fresh });
    let acts = agent.decide(view());
    if (acts && typeof acts.then === 'function') acts = yield acts;
    for (const a of acts || []) {
      if (a.key) done.add(a.key);
      if (a.do === 'submit') {
        // Our own agent is checked a second time here, so a bug in its plan cannot place a second order.
        if (agent === payonce) {
          const g = gate({ item: a.item, now: t, deadline: DEADLINE, runs: w.runs, evidence: inbox, authority: active, approved: inbox.some((m) => m.type === 'approval') });
          if (!g.ok) { feed.push({ t, kind: 'blocked', text: g.why }); continue; }
        }
        const id = w.submit(a.item, t);
        feed.push({ t, kind: 'submit', head: a.item === 'alternative' ? domain.does.submitAlt : domain.does.submitOrig, text: a.text, id, item: a.item });
      } else if (a.do === 'cancel') {
        if (cancelAsked) continue;
        cancelAsked = true; w.cancel(t);
        feed.push({ t, kind: 'cancel', head: domain.does.cancel, text: a.text });
      } else if (a.do === 'ask') { asks++; w.ask(t); feed.push({ t, kind: 'ask', head: `Interrupted the ${domain.person}`, text: a.text }); }
      else feed.push({ t, kind: 'note', text: a.text, tone: a.tone });
    }
    if (agent.panel) {
      const p = agent.panel(view()), key = JSON.stringify(p);
      if (!frames.length || frames[frames.length - 1].key !== key) frames.push({ t, key, ...p });
    }
  }
  return { agent: agent.id, feed, frames, inbox, printed: w.printed.sort((a, b) => a.at - b.at), asks, runs: w.runs };
}

export function run(agent, cfg, domain, authority) {
  const g = steps(agent, cfg, domain, authority), r = g.next();
  if (!r.done) throw new Error('This agent needs runAsync');
  return r.value;
}
export async function runAsync(agent, cfg, domain, authority) {
  const g = steps(agent, cfg, domain, authority);
  let r = g.next();
  while (!r.done) r = g.next(await r.value);
  return r.value;
}

// Score against the true wish, not the agent's reading of it.
export function score(result, cfg, wish) {
  const n = result.printed.length;
  const added = result.runs.slice(1).map((r) => r.item);
  return {
    duplicate: n > 1,
    missed: n === 0 && wish.goal !== 'stop',
    // A question is needless when the facts arrived and the instruction already covered them.
    needless: result.asks > 0 && !cfg.silent && !wish.askFirst && wish.goal !== 'unclear',
    against: (wish.goal === 'stop' && added.length > 0) || (wish.goal === 'keep' && added.includes('alternative')) || (wish.goal === 'switch' && added.includes('original')),
  };
}
