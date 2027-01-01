// The 3D print shop: choose or upload a part, check its size, pay once, and watch the workshop.
import * as P from './engine/printjob.js';
import { clock, naira, startAt } from './engine/payments.js';
import { SAMPLES, measure, readSTL, viewer } from './viewer.js';

const BED = [220, 220, 250]; // mm, what the printer can hold
const mm = (n) => (n >= 100 ? Math.round(n) : n.toFixed(1));
const quote = (m, s) => { const g = Math.max(1, m.cm3 * s ** 3 * 1.24 * .45), mins = Math.round(15 + g * 3.2); return { g, mins, price: Math.ceil((1500 + g * 90) / 100) * 100 }; };

export function printShop({ S, el, on, txt, show, bar, money, home, balance, sheet, close, pad, slide, panelText, dial, opening, prepare, waitLine, side, chime }) {
  const pick = { name: 'Sensor box', mesh: SAMPLES[0][1](), scale: 1, color: 'white' }; let V = null, last = '';
  const long = (n) => (n < 60 ? `${n} min` : `${Math.floor(n / 60)} h ${n % 60} min`);

  function shop() {
    const v = el(`<section class="shop"><h2 class="page-title">3D print shop</h2><div class="stagebox"><canvas aria-label="3D view of your part. Drag to turn it"></canvas><span class="turn">Drag to turn</span></div>
      <div class="tabs parts" role="group" aria-label="Part"></div><label class="up"><input type="file" accept=".stl"><b>Upload your STL file</b><small>It stays on your phone</small></label><p class="err" role="alert"></p>
      <div class="sizes"><div><b>Size</b><output></output></div><input type="range" min="25" max="300" step="5" aria-label="Size in percent"></div><ul class="checks"></ul>
      <div class="colors" role="group" aria-label="Colour"><button type="button" data-c="white"><i></i>White</button><button type="button" data-c="red"><i></i>Red</button></div>
      <p class="rule"></p><button class="go wide" type="button"></button></section>`);
    V = viewer(v.querySelector('canvas')); const range = v.querySelector('.sizes input'), go = v.querySelector('.go'); let m, q;
    const draw = () => {
      const size = m.size.map((n) => n * pick.scale), fits = size.every((n, i) => n <= BED[i]), tiny = Math.max(...size) < 8, solid = m.cm3 > 0; q = quote(m, pick.scale); range.value = Math.round(pick.scale * 100);
      txt(v.querySelector('output'), `${size.map(mm).join(' × ')} mm`); v.querySelector('.turn').hidden = !V.ok; if (!V.ok) txt(v.querySelector('.turn'), '');
      v.querySelector('.checks').replaceChildren(...[[fits, fits ? 'Fits the printer' : `Too big. The printer holds ${BED.join(' × ')} mm`], [solid && !tiny, tiny ? 'Too small to print well' : solid ? `${m.faces.toLocaleString()} faces read, file looks good` : 'This shape has no volume'], [true, `About ${Math.round(q.g)} g, ${long(q.mins)} to print`]].map(([ok, s]) => txt(el(`<li class="${ok ? 'ok' : 'no'}"></li>`), s)));
      v.querySelectorAll('.colors button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === pick.color)); v.querySelectorAll('.parts button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === pick.name));
      const poor = q.price > balance(); go.disabled = !fits || tiny || !solid || poor; txt(go, poor ? 'Not enough balance' : `Pay ${naira(q.price)}`);
      txt(v.querySelector('.rule'), ''); V.color = pick.color;
    };
    const load = (mesh, name) => { pick.mesh = mesh; pick.name = name; m = measure(mesh); pick.scale = 1; V.load(mesh); draw(); };
    for (const [n, f] of SAMPLES) v.querySelector('.parts').append(on(txt(el('<button type="button"></button>'), n), () => { txt(v.querySelector('.err'), ''); load(f(), n); }));
    v.querySelector('.up input').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { if (f.size > 6e7) throw new Error('That file is over 60 MB. Use a smaller one.'); load(readSTL(await f.arrayBuffer()), f.name.replace(/\.stl$/i, '').slice(0, 40) || 'Your part'); txt(v.querySelector('.err'), ''); } catch (x) { txt(v.querySelector('.err'), x.message); } e.target.value = ''; };
    range.oninput = () => { pick.scale = range.value / 100; draw(); }; v.querySelectorAll('.colors button').forEach((b) => on(b, () => { pick.color = b.dataset.c; draw(); }));
    on(go, () => pay(q.price)); const keep = pick.scale; load(pick.mesh, pick.name); pick.scale = keep; draw(); show('shop', v); side();
  }
  function pay(price) {
    const open = S.jobs.find((x) => P.isOpen(x) && x.model === pick.name);
    if (open) { const s = el(`<div class="stop"><h2>Wait. This part is already ordered</h2><p>The printer has not confirmed the first order. If you order again now, you could pay for two.</p><button class="go wide" type="button">See the first order</button></div>`); on(s.lastChild, () => { close(); order(open); }); return sheet(s); }
    const s = el(`<div><h2 class="big">${money(price)}</h2><dl><dt>Part</dt><dd></dd><dt>Colour</dt><dd class="hue"></dd><dt>How many</dt><dd>1</dd></dl></div>`); txt(s.querySelector('dd'), pick.name); txt(s.querySelector('.hue'), pick.color === 'red' ? 'Red' : 'White');
    s.append(slide(`Slide to pay ${naira(price)}`, () => { const q = el('<div><h2>Enter your 4-digit PIN</h2><p class="hint">Demo: any 4 numbers. Don’t use your real PIN.</p></div>'); q.append(pad(4, () => { close(); start(price); })); sheet(q); })); sheet(s);
  }
  function start(price) {
    const d = new Date(), x = P.begin({ print: true, first: pick.color, model: pick.name, mesh: pick.mesh, price, amount: price, case: S.pickPrint, start: d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(), ref: `PR${Date.now().toString().slice(-10)}`, called: false, said: '', heard: [], at: Date.now() });
    S.jobs.unshift(x); S.latest = x; order(x); if (x.case !== 'ok') { prepare(P.opening({ ...x, t: P.CALL_AT }, S.lang), S.lang); prepare(waitLine(), S.lang); }
  }
  function order(x) {
    S.latest = x; const v = el(`<section class="order"><div class="stagebox dark"><canvas aria-label="3D view of the print"></canvas><span class="turn"></span></div><div class="headline"><div><b></b><small></small></div><strong></strong></div>
      <div class="swap"><button type="button" class="sw"><i></i><span></span></button><button type="button" class="ghost2">Cancel order</button></div><div class="watch"></div><ol class="work"></ol></section>`);
    V = viewer(v.querySelector('canvas')); V.load(x.mesh); txt(v.querySelector('.headline strong'), naira(x.price));
    on(v.querySelector('.sw'), () => dial(x, P.flip(x, P.SAYINGS[S.lang][0]))); on(v.querySelector('.ghost2'), () => dial(x, P.SAYINGS[S.lang][2]));
    v.querySelector('.sw i').style.cssText = P.flip(x, 'red') === 'white' ? 'background:#fff;border-color:#9fb0a8' : ''; last = ''; show('order', bar('Your print', shop), v); paint();
  }
  function paint() {
    const x = S.latest, v = document.querySelector('#view .order'); if (!x?.print || !v) return side();
    const st = P.state(x), on1 = P.onPrinter(x), pr = P.progress(x), red = P.color(x) === 'red', list = P.stages(x), nowAt = list.find((s) => s[0] === 'now' || s[0] === 'stuck'); V.color = red ? 'red' : 'white'; V.done = on1 ? pr : 0;
    txt(v.querySelector('.turn'), on1 && pr < 1 ? `Printing ${Math.round(pr * 100)}%` : on1 ? 'Printed' : P.refunded(x) ? 'Not printed' : 'Not confirmed');
    txt(v.querySelector('.headline b'), `${x.model}, ${red ? 'red' : 'white'}`); txt(v.querySelector('.headline small'), P.shipped(x) ? 'Shipped' : P.refunded(x) ? 'Cancelled, money back' : nowAt ? nowAt[1] : 'In the workshop');
    const sw = v.querySelector('.swap'); sw.hidden = on1 || P.refunded(x) || x.job.w.runs.length > 1; txt(sw.querySelector('span'), x.job.au.goal === 'switch' ? P.flip(x, 'Red asked for') : `Change to ${P.flip(x, 'red')}`); sw.firstChild.disabled = x.job.au.goal === 'switch';
    const w = v.querySelector('.watch'), words = x.called || on1 ? P.now(x, S.lang) : 'PayOnce is following this order. It calls you if the printer goes quiet.'; if (w.dataset.k !== words) { w.dataset.k = words; w.replaceChildren(el(`<span class="mark">${panelText.icon}</span>`), txt(el('<p></p>'), words)); if (x.called) w.append(on(el('<button type="button">Call PayOnce</button>'), () => dial(x))); }
    const key = JSON.stringify(list); if (key !== last) { last = key; v.querySelector('.work').replaceChildren(...list.map(([c, a, t]) => { const li = el(`<li class="${c}"><b></b><time></time></li>`); txt(li.firstChild, a); txt(li.lastChild, t); return li; })); }
    if (x.mood !== st) { if (x.mood && !S.call && (on1 || P.refunded(x))) chime(); x.mood = st; } side();
  }
  // A small status strip for the call screen.
  const strip = (x) => { const s = el('<div class="strip"><i></i><span></span></div>'); dress(s, x); return s; };
  const dress = (s, x) => { s.dataset.c = P.color(x); s.dataset.s = P.onPrinter(x) ? 'on' : P.refunded(x) ? 'off' : 'wait'; txt(s.lastChild, P.onPrinter(x) ? `${P.color(x) === 'red' ? 'Red' : 'White'} is on the printer` : P.refunded(x) ? 'Nothing printed. Money back' : x.job.w.runs.length > 1 ? P.flip(x, P.changed(x) ? 'Red sent. Waiting for the printer' : 'White sent again. Waiting') : P.flip(x, 'Did white start? Not confirmed')); };
  const rows = (x) => { startAt(x.start); return [...x.job.log].map((l) => [clock(l.t), P.flip(x, l.text)]); };
  return { shop, demo: () => start(quote(measure(pick.mesh), 1).price), order, paint, strip, dress, rows };
}
