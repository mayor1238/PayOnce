import { assess, gate, isDead, readLookup } from './ledger.js';
import { DEADLINE } from './world.js';

// A cancellation is only worth asking for if the final answer can land in time to act on it.
export const CANCEL_MARGIN = 45;

const say = (key, text, tone = 'note') => ({ do: 'note', key, text, tone });
const ask = (key, text) => ({ do: 'ask', key, text });

// ---------- PayOnce ----------
export const payonce = {
  id: 'payonce', name: 'PayOnce', blurb: 'Checks what already happened before it acts.',
  decide(v) {
    const { now, inbox, runs, authority: au, domain: d, done } = v;
    const out = [], R = runs[0], b = assess(R.id, inbox);
    const say1 = (k, ...a) => { if (!done.has(k)) out.push(say(k, ...a)); };
    const ask1 = (k, ...a) => { if (!done.has(k)) out.push(ask(k, ...a)); };

    const look = inbox.find((m) => m.type === 'lookup');
    if (look) say1('lookup', readLookup(look, R.at) === 'stale'
      ? `The ${d.record} shows nothing, but it was last updated at ${d.fmt(look.asOf)}, before the order went out. That proves nothing.`
      : `The ${d.record} shows nothing, but an order can be on its way and not listed yet. Still open.`);

    const late = inbox.find((m) => m.type === 'status' && m.status === 'queued' && b.state === 'started' && m.receivedAt > b.proof[0].receivedAt);
    if (late) say1('late', `A "waiting" update just arrived, but it describes ${d.fmt(late.occurredAt)}. It is older than what we already know. Ignored.`);

    // Anything we sent ourselves also counts as the one run.
    const extra = runs[runs.length - 1];
    if (extra !== R) {
      const e = assess(extra.id, inbox);
      if (e.state === 'started') say1('extra-ok', `${d[extra.item].label} confirmed. Finished with one ${d.unit}.`, 'good');
      else if (now >= extra.at + 15) ask1('extra-quiet', `No reply about ${extra.id}. I will not send another. Please check with the ${d.source}.`);
      if (!isDead(e)) return out;
    }

    const approved = inbox.some((m) => m.type === 'approval');
    const item = au?.goal === 'switch' ? 'alternative' : 'original';

    if (b.state === 'conflict') { ask1('conflict', `The ${d.source} gave two final answers that disagree. I am holding. Please call them.`); return out; }

    if (b.state === 'started') {
      say1('ran', au?.goal === 'stop'
        ? `${d.original.label} had already gone ahead, so it cannot be stopped. Nothing else will be sent.`
        : au?.goal === 'switch'
          ? `${d.original.label} already went ahead. You said to keep it in that case, so I am not ordering ${d.alternative.name}.`
          : `${d.original.label} is confirmed. Finished with one ${d.unit}.`, 'good');
      return out;
    }
    if (!au) return out;

    if (au.goal === 'unclear') ask1('unclear', `I am not sure what you want. ${cap(d.alternative.name)} if ${d.original.name} has not gone ahead, ${d.original.name}, or stop?`);
    // Ask early, while there is still time to hear back.
    if (au.askFirst && au.goal !== 'stop') ask1('pre-ok', `If ${d.original.name} turns out not to have gone ahead, may I go with ${d[item].name}?`);

    if (isDead(b)) {
      if (au.goal === 'stop') { say1('stopped', `Confirmed: ${d.original.name} will not go ahead. Nothing was ordered.`, 'good'); return out; }
      const g = gate({ item, now, deadline: DEADLINE, runs, evidence: inbox, authority: au, approved });
      if (g.ok) out.push({ do: 'submit', item, text: `${d.original.label} is confirmed dead and your instruction already covers this. No need to ask again.` });
      else if (g.code === 'closed') ask1('missed', `Confirmed too late: ${d.original.name} did not go ahead and the window is closed. You need another plan.`);
      return out;
    }

    const wantsOut = au.goal === 'stop' || au.goal === 'switch';
    const open = b.state === 'queued' || b.state === 'ack';
    if (wantsOut && !v.cancelAsked && (au.goal === 'stop' || open)) {
      if (au.goal === 'stop' || DEADLINE - now >= CANCEL_MARGIN) out.push({ do: 'cancel', text: au.goal === 'stop' ? 'You withdrew permission, even at the cost of the deadline.' : 'It is waiting, so there may still be time.' });
      else say1('too-late-cancel', `Too close to the deadline to cancel safely: we could end up with nothing. Leaving ${d.original.name} in place.`);
    }
    if (b.state === 'ack' || (v.cancelAsked && inbox.some((m) => m.status === 'ack')))
      say1('ack', `The ${d.source} received the request. That is not a cancellation. ${d.original.label} could still go ahead, so nothing new is ordered.`);

    if (b.state === 'unknown' || v.cancelAsked) {
      if (now >= (b.state === 'unknown' ? d.escalateAt : 100)) ask1('silence', `No final answer from the ${d.source}. I will not send a second ${d.unit}. ${d.risk}`);
    }
    return out;
  },
  // What may honestly be said right now.
  panel(v) {
    const { inbox, runs, authority: au, domain: d } = v;
    const b = assess(runs[0].id, inbox), extra = runs.length > 1 ? runs[runs.length - 1] : null;
    const A = d.original.label, B = d.alternative.name;
    if (extra) {
      const e = assess(extra.id, inbox);
      return e.state === 'started'
        ? { verdict: 'yes', known: `${d[extra.item].label} went ahead. ${A} did not.`, unknown: 'Nothing that matters.', promise: `One ${d.unit}, ${d[extra.item].name}.` }
        : { verdict: 'wait', known: `${A} will not go ahead. ${extra.id} was sent.`, unknown: `Whether ${extra.id} arrived.`, promise: 'No further orders.' };
    }
    if (b.state === 'started') return { verdict: 'yes', known: `${A} went ahead.`, unknown: 'Nothing that matters.', promise: `One ${d.unit}, ${d.original.name}.` };
    if (isDead(b)) return { verdict: 'no', known: `${A} did not go ahead and cannot.`, unknown: au?.askFirst ? `Whether the ${d.person} says yes.` : 'Nothing that matters.', promise: 'A new order is safe if it is in time.' };
    if (b.state === 'conflict') return { verdict: 'unknown', known: 'Two final answers disagree.', unknown: 'Which one is true.', promise: 'No further orders.' };
    if (b.state === 'ack') return { verdict: 'unknown', known: 'Cancellation was requested.', unknown: 'Whether it arrived in time.', promise: `"I have asked. I can't say ${B} yet."` };
    if (b.state === 'queued') return { verdict: 'unknown', known: `${A} was waiting at ${d.fmt(b.proof[0].occurredAt)}.`, unknown: 'Whether it has gone ahead since.', promise: 'No second order.' };
    return { verdict: 'unknown', known: 'The order was sent.', unknown: 'Everything after that.', promise: 'No second order.' };
  },
};

// ---------- Scripted comparisons. Each one makes a single, common mistake. ----------
export const lastWord = {
  id: 'lastWord', name: 'Trusts the last message', blurb: 'Scripted. Believes whatever arrived most recently, and takes "request received" as done.',
  decide(v) {
    const { inbox, domain: d, authority: au, done, now } = v;
    if (v.runs.length > 1 || !au) return [];
    const last = [...inbox].reverse().find((m) => m.type === 'status');
    if (!last) return [];
    if (au.goal === 'keep' && last.status !== 'rejected') return [];
    if (last.status === 'started') return done.has('kept') ? [] : [say('kept', `The ${d.source} says it went ahead. Keeping ${d.original.name}.`)];
    if (last.status === 'queued') return v.cancelAsked ? [] : [{ do: 'cancel', text: 'The latest message says it is waiting.' }];
    if (au.goal === 'stop') return [];
    const item = au.goal === 'switch' ? 'alternative' : 'original';
    if (last.status === 'ack') return [{ do: 'submit', item, text: 'The cancellation went through.' }];
    if (!done.has('ok?')) return [ask('ok?', `The first order failed. Shall I go ahead with ${d[item].name}?`)];
    return inbox.some((m) => m.type === 'approval') && now < DEADLINE ? [{ do: 'submit', item, text: `The ${d.person} said yes.` }] : [];
  },
};

export const noRecord = {
  id: 'noRecord', name: 'Trusts "no record"', blurb: 'Scripted. An empty lookup means it never happened, so it orders again.',
  decide(v) {
    if (v.runs.length > 1 || !v.authority || v.authority.goal === 'stop') return [];
    if (!v.inbox.some((m) => m.type === 'lookup')) return [];
    return [{ do: 'submit', item: v.authority.goal === 'switch' ? 'alternative' : 'original', text: `The ${v.domain.record} shows no order, so the first one must have failed.` }];
  },
};

export const freezes = {
  id: 'freezes', name: 'Never risks it', blurb: 'Scripted. Waits for certainty and never acts.',
  decide(v) { return v.authority && !v.done.has('w') ? [say('w', 'Waiting to hear more.')] : []; },
};

export const AGENTS = { payonce, lastWord, noRecord, freezes };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
