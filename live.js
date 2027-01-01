// The live API that any front end can use, such as an app built in Google AI Studio.
// The server runs the transfer, so the app only draws what it is told.
import { randomUUID } from 'node:crypto';
import { LAST, TRANSFERS, mayPayAgain } from './public/engine/payments.js';
import { alt, begin, headline, hint, isOpen, keyOf, move, now, opening, shortName, steps, trouble } from './public/engine/talk.js';
import { AGENT } from './public/engine/words.js';
import { converse, okLang } from './brain.js';

const all = new Map(), HOUR = 3600e3, clean = (s, n) => String(s ?? '').replace(/[<>\n\r]/g, ' ').trim().slice(0, n);
const lagos = () => { const d = new Date(Date.now() + HOUR); return d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds(); };
// Faster than life: trouble shows after about 9 seconds, and there is time to talk.
const demo = (ms) => { const s = ms / 1000; return Math.min(LAST, Math.round(s < 9 ? s * 5 : 45 + (s - 9) * 4)); };
function catchUp(x) { const t = demo(Date.now() - x.born); while (x.t < t) { move(x, Math.min(t, x.t + 5)); if (!x.rang && trouble(x)) x.rang = true; const k = keyOf(x); if (k !== x.key) { x.key = k; x.news++; } } return x; }
const STATE = { done: 'done', now: 'active', stuck: 'delayed', bad: 'failed', '': 'waiting' };

export function view(x, lang) {
  const [tone, title] = headline(x), refunded = x.job.findings.some((f) => f.refunded);
  return {
    id: x.id, reference: x.ref, to: x.to.name, bank: x.to.bank, account: x.to.no, amount: x.amount, date: x.date,
    status: title, tone: { good: 'success', busy: 'processing', slow: 'warning' }[tone], note: hint(x),
    steps: steps(x).map(([s, label, time]) => ({ label, state: STATE[s], time })),
    finished: !isOpen(x) || x.t >= LAST, safeToPayAgain: mayPayAgain(x.job.verdict) && x.job.runs.length < 2,
    balanceChange: x.amount * ((refunded ? 1 : 0) - x.job.runs.length),
    call: { ring: !!x.rang, opening: opening(x, lang) }, message: now(x, lang), messageId: x.news,
    suggestions: [...AGENT[lang].chips.slice(0, 1), AGENT[lang].chips[1].replace('OPay', alt(x)), { en: 'Reverse it', pcm: 'Reverse am', yo: 'Dá owó mi padà' }[lang]],
    log: [...x.job.log], checks: x.job.findings.map((f) => ({ where: f.where, found: f.text })),
  };
}
export async function live(method, path, body, query, think) {
  const [, id, action] = path.match(/^\/api\/transfers(?:\/([\w-]+))?(?:\/(\w+))?$/) || [], lang = okLang(body?.lang || query.get('lang'));
  if (!id && method === 'POST') {
    const name = clean(body.name, 60), bank = clean(body.bank, 40), no = clean(body.account, 10), amount = Math.round(Number(body.amount)), customer = clean(body.customer, 60);
    if (!name || !bank || !/^\d{10}$/.test(no) || !(amount >= 100 && amount <= 5e6)) return [400, { error: 'Send name, bank, a 10-digit account and an amount from 100 to 5,000,000.' }];
    for (const [k, x] of all) if (Date.now() - x.born > HOUR || all.size > 3000) all.delete(k);
    const open = customer && [...all.values()].find((x) => x.customer === customer && x.to.no === no && isOpen(catchUp(x)));
    if (open) return [409, { error: `Wait. Your first transfer to ${open.to.name} has not finished. If you send again now, you could pay twice.`, openTransfer: view(open, lang) }];
    const x = begin({ id: randomUUID(), ref: `PO${Date.now().toString().slice(-10)}`, customer, born: Date.now(), start: lagos(), date: new Date().toISOString(), to: { name, short: shortName(name), bank, no }, amount, scenario: Object.hasOwn(TRANSFERS, body.scenario) ? body.scenario : 'refund', news: 1, history: [] });
    x.key = keyOf(x); all.set(x.id, x); return [201, view(x, lang)];
  }
  const x = all.get(id); if (!x) return [404, { error: 'That transfer is no longer here. Make a new one.' }];
  catchUp(x);
  if (!action && method === 'GET') return [200, view(x, lang)];
  if (action === 'say' && method === 'POST') {
    const text = clean(body.text, 400); if (!text) return [400, { error: 'Send what the person said as text.' }];
    if (!x.history.length) x.history.push({ who: 'it', text: opening(x, lang) });
    const r = await converse(x, { text, lang, history: x.history }, think);
    const reply = r.reply || AGENT[lang].unclear; x.history.push({ who: 'me', text }, { who: 'it', text: reply }); x.history = x.history.slice(-12);
    const k = keyOf(x); if (k !== x.key) { x.key = k; x.news++; }
    return [200, { reply, understood: r.wants, by: r.source, transfer: view(x, lang) }];
  }
  return [405, { error: 'Not a thing this API does.' }];
}
