import { bench } from '../public/engine/bench.js';
const { total, rows } = bench();
console.log(`${total} scenarios\n`);
console.table(Object.fromEntries(Object.values(rows).map(({ name, ...r }) => [name, r])));
