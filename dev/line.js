// Turns a generated position into a line for app/puzzles.js. The title and hint still have to be written by hand.
const toLine = (p, title = 'TITLE', hint = 'HINT') => {
  const s = x => `'${x}'`, place = h => h.map(x => x.c + '@' + x.l).join(' '), f = { title: s(title), hint: s(hint), pts: `[${p.pts.join(', ')}]`, bf: `[${p.bf.map(s).join(', ')}]`, leg: s(p.leg), oleg: s(p.oleg), runes: s(p.runes), orunes: s(p.orunes || ''), e: p.e === undefined ? p.runes.length : p.e };
  if (p.oe) f.oe = p.oe; f.hand = s(p.hand.join(' ')); if ((p.hid || []).length) f.hid = s(place(p.hid)); f.ohand = s(p.ohand.join(' ')); if ((p.ohid || []).length) f.ohid = s(place(p.ohid));
  f.tr = s((p.tr || []).join(' ')); if ((p.otr || []).length) f.otr = s(p.otr.join(' ')); if (p.xp) f.xp = p.xp;
  f.u = s(p.u.map(([c, o, l, k = {}]) => c + (o ? '!' : '') + '@' + (k.on ? '#' + k.on : l) + (k.x ? 'x' : '') + (k.b ? 'b' : '') + (k.e ? 'e' : '')).join(' '));
  return `{ ${Object.entries(f).map(([k, v]) => k + ': ' + v).join(', ')} }`;
};
