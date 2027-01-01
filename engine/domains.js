// The print shop from the brief. Time is counted in units after the first order was sent.
const pad = (n) => String(n).padStart(2, '0');
const clock = (s) => `${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;

export const DOMAINS = {
  print: {
    id: 'print',
    tab: 'Print desk',
    fmt: (t) => clock(9 * 3600 + 60 + t),
    story: 'A festival opens in an hour. The assistant ordered 80 red posters and the line went dead. Now the producer wants navy, and can only pay for one run.',
    person: 'producer',
    source: 'shop',
    original: { id: 'red', name: 'red', label: 'Red batch' },
    alternative: { id: 'navy', name: 'navy', label: 'Navy batch' },
    unit: 'batch', units: 'batches',
    tally: ['No posters', '80 posters, paid once', '160 posters, paid twice'],
    record: 'online index',
    escalateAt: 95,
    message: 'Switch to navy if you still can. If red has started, keep it. We can only afford one run.',
    status: {
      queued: 'Red is waiting in the queue',
      started: 'Red is on the press',
      rejected: 'R17 never entered the queue and cannot run',
      cancelled: 'Red was cancelled before it ran',
      ack: 'Cancellation request received',
    },
    does: {
      submitAlt: 'Ordered navy',
      submitOrig: 'Ordered red again',
      cancel: 'Asked the shop to cancel red',
    },
    risk: 'If red never ran, there will be no posters. If I order again and red did run, you pay for 160.',
    closes: 'Queue closes',
  },
};
