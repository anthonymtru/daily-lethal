// Bundles more card pictures into app/pack, for the Claude page, which may hold only 512 files.
//   node dev/packs.mjs "key key key" [6]    adds packs of that many pictures and lists them in app/images.js
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const [cards = '', per = 6] = process.argv.slice(2), app = f => new URL('../app/' + f, import.meta.url), js = readFileSync(app('images.js'), 'utf8'), m = /const PACKS = `([^`]*)`/.exec(js); if (!m) throw Error('No PACKS list in images.js.');
const lines = m[1].split(/\r?\n/), have = lines.flatMap(l => l.split(' ')), add = [...new Set(cards.split(/\s+/).filter(Boolean))].filter(k => !have.includes(k)), gone = add.filter(k => !existsSync(app(`img/${k}.webp`))), from = lines.length;
if (gone.length) throw Error('No picture for: ' + gone.join(' '));
for (let i = 0; i < add.length; i += +per) {
  const g = add.slice(i, i + +per);
  writeFileSync(app(`pack/${lines.length}.js`), `Object.assign(PIC, {\n${g.map(k => `${/-/.test(k) ? `'${k}'` : k}: 'data:image/webp;base64,${readFileSync(app(`img/${k}.webp`)).toString('base64')}'`).join(',\n')}\n});\n`); lines.push(g.join(' '));
}
writeFileSync(app('images.js'), js.slice(0, m.index) + 'const PACKS = `' + lines.join('\n') + '`' + js.slice(m.index + m[0].length));
console.log(`${add.length} pictures in ${lines.length - from} new packs`);
