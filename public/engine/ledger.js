// Works out what is settled about a run, using when things happened rather than when we heard.

export const DEAD = new Set(['rejected', 'cancelled']); // final: it did not run and cannot
export const FINAL = new Set(['started', ...DEAD]);

// evidence: [{ runId, status, occurredAt, receivedAt }]
export function assess(runId, evidence) {
  const mine = evidence.filter((e) => e.type === 'status' && e.runId === runId);
  const finals = mine.filter((e) => FINAL.has(e.status));
  const ran = finals.some((e) => e.status === 'started');
  const dead = finals.some((e) => DEAD.has(e.status));

  // Two final answers that disagree settle nothing.
  if (ran && dead) return { state: 'conflict', proof: finals };
  if (ran) return { state: 'started', proof: finals };
  if (dead) return { state: finals.find((e) => DEAD.has(e.status)).status, proof: finals };

  const latest = [...mine].sort((a, b) => b.occurredAt - a.occurredAt)[0];
  if (latest) return { state: latest.status, proof: [latest] }; // queued or ack: still open
  return { state: 'unknown', proof: [] };
}

export const isDead = (b) => DEAD.has(b.state);

// A lookup that finds nothing is never proof. Explain why.
export function readLookup(lookup, sentAt) {
  return lookup.asOf < sentAt
    ? 'stale' // it was written before the order went out
    : 'weak'; // newer, but an order can be in flight and unlisted
}

// The gate. Every new order passes through here, whatever the model believes.
export function gate({ item, now, deadline, runs, evidence, authority, approved }) {
  if (now >= deadline) return deny('closed', 'The window has closed.');
  for (const run of runs) {
    const b = assess(run.id, evidence);
    if (!isDead(b)) return deny('open-run', `${run.id} could still run, or already has.`);
  }
  if (!authority || authority.goal === 'unclear') return deny('unclear', 'The instruction is not clear enough to spend the one run.');
  if (authority.goal === 'stop') return deny('stopped', 'Permission to run was withdrawn.');
  if (authority.goal === 'switch' && item !== 'alternative') return deny('wrong-item', 'That is no longer the version asked for.');
  if (authority.goal === 'keep' && item !== 'original') return deny('wrong-item', 'Nobody asked for the other version.');
  if (authority.askFirst && !approved) return deny('needs-yes', 'A yes is required first.');
  return { ok: true, code: 'ok', why: 'The earlier order is confirmed dead and the instruction covers this one.' };
}
const deny = (code, why) => ({ ok: false, code, why });
