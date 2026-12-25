// Adds new puzzles to app/puzzles.js and reshuffles the days that haven't happened yet.
//   node dev/mix-pool.mjs new.txt [--dry] [--lead 10] [--today 2027-02-01]
// The file holds one puzzle per line, written like the lines in app/puzzles.js. The first --lead days that can change all get new ones.
// Days up to the day after tomorrow never move, so past puzzles, saved results and shared scores stay true everywhere in the world.
import { readFileSync, writeFileSync } from 'node:fs';
const a = process.argv.slice(2), opt = (k, d) => a.includes(k) ? a[a.indexOf(k) + 1] : d, dry = a.includes('--dry'), lead = +opt('--lead', 10), file = a[0]?.startsWith('--') ? null : a[0];
const f = new URL('../app/puzzles.js', import.meta.url), DAY = 864e5, start = Date.UTC(2026, 11, 24), today = Date.parse(opt('--today', new Date().toISOString().slice(0, 10))), date = n => new Date(start + n * DAY).toISOString().slice(0, 10);
const L = readFileSync(f, 'utf8').replace(/\r\n/g, '\n').split('\n'), from = L.indexOf('const PUZZLES = ['), to = L.findIndex((x, i) => i > from && x.startsWith(']')); if (from < 0 || to < 0) throw Error('No PUZZLES list found.');
const tidy = x => '  ' + x.trim().replace(/,$/, ''), old = L.slice(from + 1, to).map(tidy), add = file ? readFileSync(file, 'utf8').split(/\r?\n/).filter(x => x.trim()).map(tidy) : [];
const odd = [...old, ...add].find(x => !/^  \{ title: '.+', hint: '.+ \}$/.test(x)); if (odd) throw Error('Not a puzzle line: ' + odd);
const get = (x, k) => new RegExp(`\\b${k}: '((?:[^'\\\\]|\\\\.)*)'`).exec(x)?.[1], titles = L.concat(add).filter(x => /^\s*\{ title: /.test(x)).map(x => get(x, 'title')), twice = titles.find((t, i) => titles.indexOf(t) !== i); if (twice) throw Error('Title used twice: ' + twice);
const shuffle = x => { x = x.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const keep = Math.max(0, Math.round((today - start) / DAY) + 3), fixed = Array.from({ length: keep }, (_, i) => old[i % old.length]); // if the list had started again, the repeats become part of the past
const left = old.slice(keep), fresh = shuffle(add), out = fixed.slice();
const fits = x => out.slice(-3).every(y => get(y, 'leg') !== get(x, 'leg')) && (!out.length || get(out.at(-1), 'oleg') !== get(x, 'oleg')); // the same legend waits three days when it can
for (const pool of [fresh.slice(0, lead), shuffle([...fresh.slice(lead), ...left])]) while (pool.length) out.push(...pool.splice(Math.max(0, pool.findIndex(fits)), 1));
if (fixed.some((x, i) => x !== out[i])) throw Error('A past day moved. Nothing was written.');
if (out.length !== keep + left.length + add.length || [...left, ...add].some(x => !out.includes(x))) throw Error('Puzzles went missing. Nothing was written.');
if (!dry) writeFileSync(f, [...L.slice(0, from + 1), ...out.map(x => x + ','), ...L.slice(to)].join('\n'));
console.log(`${out.length} daily puzzles: ${keep} fixed, ${add.length} new. The first day that can change is ${date(keep)}, and the list lasts until ${date(out.length - 1)}${dry ? ' (dry run)' : ''}`);
