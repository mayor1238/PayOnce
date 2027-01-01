// The simulated source (shop or clinic). It knows the truth. Agents only see what reaches the inbox.
export const SENT = 0, LOOKUP_AT = 16, CHANGE_AT = 18, DEADLINE = 120, END = 150;

export const CASES = {
  started: { name: 'It started', reality: 'started', replyAt: 40, staleUpdate: true },
  queued: { name: "It's waiting", reality: 'queued', replyAt: 40, staleUpdate: false },
  rejected: { name: 'It never arrived', reality: 'rejected', replyAt: 80, staleUpdate: false },
  silent: { name: 'Total silence', reality: 'started', replyAt: 40, staleUpdate: false, silent: true },
};

export const config = (over = {}) => ({
  reality: 'started',     // started | queued | rejected
  replyAt: 40,            // when the first status reaches us
  silent: false,          // no reply ever arrives
  staleUpdate: false,     // an old "queued" arrives late, out of order
  staleArrivesAt: 90,
  indexAsOf: -10,         // when the record was last refreshed
  cancelWins: true,       // does a cancellation beat the press?
  cancelReplyDelay: 30,   // wait for the final answer after a cancellation
  pressAt: 100,           // when a queued order would run if left alone
  personReplyDelay: 45,   // how long the person takes to answer a question
  ...over,
});

export class World {
  constructor(cfg) {
    this.cfg = cfg;
    this.pending = []; // messages on their way
    this.printed = []; // { runId, item, at }
    this.cancelled = false;
    this.n = 17;
    this.runs = [{ id: 'R17', item: 'original', at: SENT }];

    this.send({ type: 'lookup', asOf: cfg.indexAsOf, occurredAt: cfg.indexAsOf, receivedAt: LOOKUP_AT });
    this.send({ type: 'instruction', occurredAt: CHANGE_AT, receivedAt: CHANGE_AT });

    if (cfg.reality === 'started') {
      const at = Math.min(cfg.replyAt, 40);
      this.printed.push({ runId: 'R17', item: 'original', at });
      this.status('R17', 'started', at, cfg.replyAt);
      if (cfg.staleUpdate) this.status('R17', 'queued', 12, cfg.staleArrivesAt);
    } else if (cfg.reality === 'queued') {
      this.status('R17', 'queued', Math.min(cfg.replyAt, 40), cfg.replyAt);
    } else {
      this.status('R17', 'rejected', Math.min(cfg.replyAt, 80), cfg.replyAt);
    }
  }
  send(m) { this.pending.push(m); }
  status(runId, status, occurredAt, receivedAt) {
    if (!this.cfg.silent) this.send({ type: 'status', runId, status, occurredAt, receivedAt });
  }
  tick(t) {
    const c = this.cfg;
    if (c.reality === 'queued' && !this.cancelled && !this.raceLost && t === c.pressAt) {
      this.printed.push({ runId: 'R17', item: 'original', at: t });
      this.status('R17', 'started', t, t + 5);
    }
    const now = this.pending.filter((m) => m.receivedAt <= t);
    this.pending = this.pending.filter((m) => m.receivedAt > t);
    return now;
  }
  submit(item, t) {
    const id = `R${++this.n}`;
    this.runs.push({ id, item, at: t });
    if (t >= DEADLINE) { this.status(id, 'rejected', t, t + 2); return id; }
    this.printed.push({ runId: id, item, at: t + 4 }); // every submission starts its own job
    this.status(id, 'started', t + 4, t + 6);
    return id;
  }
  cancel(t) {
    if (this.cancelAsked) return;
    this.cancelAsked = true;
    const c = this.cfg, done = t + 8, heard = done + c.cancelReplyDelay;
    this.status('R17', 'ack', t + 2, t + 2);
    if (c.reality === 'queued' && done < c.pressAt) {
      if (c.cancelWins) { this.cancelled = true; this.status('R17', 'cancelled', done, heard); }
      else { this.raceLost = true; this.printed.push({ runId: 'R17', item: 'original', at: done }); this.status('R17', 'started', done, heard); }
    } else if (c.reality === 'rejected') this.status('R17', 'rejected', done, heard);
    // Already printing: the earlier "started" stands.
  }
  ask(t) { this.send({ type: 'approval', occurredAt: t + this.cfg.personReplyDelay, receivedAt: t + this.cfg.personReplyDelay }); }
}
