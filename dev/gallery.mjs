// Lists the cards of one set from Riot's official card gallery, and marks the ones this project doesn't have yet.
//   node dev/gallery.mjs                   which sets the gallery holds, and how many cards each
//   node dev/gallery.mjs LEG out.json      that set's cards, alternate art merged, with cost, text, tags and picture id
//   node dev/gallery.mjs pictures x.txt    downloads pictures into app/img; the file has "key pictureId" on each line
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const app = f => fileURLToPath(new URL('../app/' + f, import.meta.url)), [what, file] = process.argv.slice(2);
const curl = (...a) => execFileSync('curl', ['-sSfL', '--retry', '3', '--max-time', '60', ...a], { maxBuffer: 1 << 28 }); // curl follows the proxy settings of a cloud machine

if (what === 'pictures') {
  let n = 0, bad = 0;
  for (const l of readFileSync(file, 'utf8').split(/\r?\n/).filter(x => x.trim())) {
    let [k, id] = l.trim().split(/\s+/); if (id && !/-\d+x\d+$/.test(id)) id += '-744x1039';
    if (!/^[\w-]+$/.test(k) || !/^[0-9a-f]{40}-\d+x\d+$/.test(id || '')) { console.log('SKIPPED odd line: ' + l); bad++; continue; }
    const f = app(`img/${k}.webp`); if (existsSync(f)) continue;
    const b = curl(`https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/${id}.png?accountingTag=RB&w=600&fm=webp&q=80`);
    if (b.toString('latin1', 8, 12) !== 'WEBP') { console.log('NOT A PICTURE: ' + k); bad++; continue; }
    writeFileSync(f, b); n++;
  }
  console.log(`${n} pictures downloaded${bad ? ', ' + bad + ' problems' : ''}`); process.exit(bad ? 1 : 0);
}

const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(curl('https://playriftbound.com/en-us/card-gallery/').toString('utf8'));
if (!m) throw Error('The gallery page has changed: no __NEXT_DATA__ in it.');
let items; (function walk(o) { if (items || !o || typeof o !== 'object') return; if (Array.isArray(o.cards?.items)) { items = o.cards.items; return; } Object.values(o).forEach(walk); })(JSON.parse(m[1]));
if (!items) throw Error('The gallery page has changed: no card list in it.');
const ids = a => (Array.isArray(a) ? a : a ? [a] : []).map(x => x.id).join('+'), chars = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', mdash: '—', ndash: '–', hellip: '…' };
const decode = t => t.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (x, n) => chars[n] ?? x);
const text = h => h ? decode(decode(h.replace(/<[^>]+>/g, ' '))).replace(/:rb_might:/g, 'Might').replace(/:rb_energy_(\w+):/g, '{$1}').replace(/:rb_rune_(\w+):/g, '<$1>').replace(/:rb_exhaust:/g, 'EXHAUST').replace(/\s+/g, ' ').trim() : '';
const cards = items.map(c => ({
  set: c.set?.value?.id, num: c.collectorNumber, name: c.name, full: c.cardImage?.accessibilityText || '', type: ids(c.cardType?.type), super: ids(c.cardType?.superType), domains: ids(c.domain?.values),
  energy: c.energy?.value?.id, power: c.power?.value?.id, might: c.might?.value?.id, bonus: c.mightBonus?.value?.id, tags: (c.tags?.tags || []).join(','), text: text(c.text?.richText?.body), effect: text(c.effect?.richText?.body),
  picture: /game_data_live\/([^.?]+)/.exec(c.cardImage?.url || '')?.[1] || ''
}));
if (!what) { const n = {}; cards.forEach(c => n[c.set] = (n[c.set] || 0) + 1); console.log(Object.entries(n).map(([s, k]) => `${s}  ${k} cards`).join('\n')); process.exit(); }
const have = readFileSync(app('images.js'), 'utf8'), groups = new Map();
for (const c of cards.filter(c => c.set === what.toUpperCase() && c.type !== 'rune').sort((a, b) => parseInt(a.num) - parseInt(b.num))) {
  const k = (c.full || c.name + c.text).replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(), known = !!c.picture && have.includes(c.picture.split('-')[0]);
  if (groups.has(k)) groups.get(k).known ||= known; else groups.set(k, { ...c, known });
}
const l = [...groups.values()]; if (file) writeFileSync(file, JSON.stringify(l, null, 1));
console.log(`${what.toUpperCase()}: ${l.length} different cards, ${l.filter(c => c.known).length} already pictured here`);
