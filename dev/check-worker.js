// Checks one puzzle at a time for check.html.
importScripts('../app/cards.js', '../app/cards2.js', '../app/engine.js', '../app/fx.js', '../app/fx2.js', '../app/puzzles.js');
const ALL = [...PUZZLES, ...(typeof PRACTICE === 'undefined' ? [] : PRACTICE)];
onmessage = ({ data: i }) => {
  const p = ALL[i], t = performance.now(), V = Engine.Solver(3e5); let v = NaN, L = [], line = [], good = 0, e = {}, err = '', calm = NaN;
  try {
    const s = Engine.start(p); v = V.value(s); L = Engine.legal(s);
    good = L.filter(a => V.value(Engine.apply(s, a)) < Infinity).length; line = V.line(s) || [];
    e = s; for (const [, a] of line) e = Engine.apply(e, a);
    calm = Engine.Solver(3e5).value(Engine.start({ ...p, rdeck: ['_'.repeat(12), s.rd[1]] })); // the same puzzle when channelled runes can't pay for a domain
  } catch (x) { err = x.message; }
  const slug = w => w.toLowerCase().replace(/[^a-z]/g, ''), names0 = new Set(Object.values(LEGENDS).map(l => slug(l.w))), sig = c => CARDS[c].ch ? null : (CARDS[c].tags || '').split(' ').find(t => names0.has(t));
  const fits = L => c => [...CARDS[c].d].every(d => LEGENDS[L].d.includes(d)) && (CARDS[c].tok || !sig(c) || sig(c) === slug(LEGENDS[L].w)), dom = fits(p.leg), odom = fits(p.oleg), hid = (p.hid || []).map(h => h.c), ohid = (p.ohid || []).map(h => h.c);
  const legal = (p.oe || 0) <= p.orunes.length && p.hand.every(dom) && hid.every(dom) && hid.concat(ohid).every(c => CARDS[c].hide) && ohid.every(odom) && p.tr.every(dom) && p.otr.every(odom) && [...p.orunes].every(r => LEGENDS[p.oleg].d.includes(r)) && ![...p.hand, ...hid, ...ohid, ...p.ohand, ...p.u.map(u => u[0])].some(c => Engine.fx(c).f.dead) && p.ohand.every(odom) && p.u.every(u => u[1] ? odom(u[0]) : dom(u[0])) && [...p.runes].every(r => LEGENDS[p.leg].d.includes(r))
    && (p.ohid || []).every((h, j) => p.u.some(u => u[1] && u[2] === h.l) && !p.ohid.some((k, m) => m !== j && k.l === h.l))
    && (p.hid || []).every((h, j) => p.u.some(u => !u[1] && u[2] === h.l) && !p.hid.some((k, m) => m !== j && k.l === h.l));
  const names = [...p.hand, ...hid, ...ohid, ...p.tr, ...p.otr, ...p.ohand, ...p.u.map(u => u[0])].map(c => CARDS[c].n).concat(p.bf.map(b => FIELDS[b].n), LEGENDS[p.leg].n, LEGENDS[p.oleg].n, [p.leg, p.oleg].map(l => (CARDS[CHAMPS[l]] || {}).n || CHAMP_NAMES[CHAMPS[l]]));
  const banned = names.filter(n => BANNED.includes(n)), free = 0, zone = c => ['ogn', 'sfd', 'unl', 'ven', 'rad'].includes(CARDS[c].s) ? CARDS[c].s : 'ogn', sets = [...new Set([...p.hand, ...hid, ...ohid, ...p.ohand, ...p.u.map(u => u[0])].filter(c => !CARDS[c].tok).map(zone))];
  const ok = v < Infinity && calm === v && !!e.win && legal && !free && !banned.length && !names.includes(undefined), ms = Math.round(performance.now() - t);
  postMessage({ i, ok, ms, v, n: V.n, sets, ohid: ohid.length, trap: line.some(([, a]) => a.me && a.t === 'play'), text: `${ok ? 'ok  ' : 'BAD '} #${i + 1} ${p.title}: ${v} decisions, ${good}/${L.length} first plays win, ${V.n} states, ${ms} ms, ${sets.join('+')} ${err}${legal ? '' : ' DOMAIN OR HIDDEN PROBLEM'}${calm === v ? '' : ` LUCKY RUNE: ${calm} without it`}${banned.length ? ' BANNED ' + banned : ''}\n      ${line.map(([s, a]) => Engine.describe(s, a)).join(' > ')}` });
};
