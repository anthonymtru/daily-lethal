// Searches random positions for good puzzles. Posts { p, q } where q holds the quality numbers.
importScripts('../app/cards.js', '../app/cards2.js', '../app/engine.js', '../app/fx.js', '../app/fx2.js');
const E = Engine, R = n => Math.floor(Math.random() * n), pick = a => a[R(a.length)], chance = p => Math.random() < p;
const SETS = ['ogn', 'sfd', 'unl', 'ven', 'rad'], setOf = c => SETS.includes(CARDS[c].s) ? CARDS[c].s : 'ogn', slug = w => w.toLowerCase().replace(/[^a-z]/g, '');
const NAMES = new Set(Object.values(LEGENDS).map(l => slug(l.w))), tags = c => (CARDS[c].tags || '').split(' ');
const sig = c => CARDS[c].ch ? null : tags(c).find(t => NAMES.has(t)); // signature cards belong to one champion's decks
const inD = (c, L) => !CARDS[c].tok && [...CARDS[c].d].every(d => LEGENDS[L].d.includes(d)) && (!sig(c) || sig(c) === slug(LEGENDS[L].w));
const POOL = Object.keys(CARDS).filter(c => !CARDS[c].tok && !E.fx(c).f.dead && !BANNED.includes(CARDS[c].n)), ALIVE = POOL.filter(c => !E.fx(c).f.nil);
const LEGS = Object.keys(LEGENDS), BFS = Object.keys(FIELDS).filter(b => !E.fx('@' + b).f.dead && !BANNED.includes(FIELDS[b].n));
const NEW = self.name.split('-')[0].split('.')[1] || '', legFrom = l => { const n = l.filter(k => LEGENDS[k].s === NEW); return pick(n.length && chance(.5) ? n : l); }; // a set to favour, such as ?any.rad
const mixed = l => { const s = NEW && chance(.45) ? NEW : pick(SETS), n = l.filter(c => setOf(c) === s); return pick(n.length ? n : l); }; // every set gets the same chance
const solve = (p, lim) => { try { const S = E.Solver(lim || 9000); const v = S.value(E.start(p)); return { v, S }; } catch (e) { if (e instanceof E.Limit) return { v: -1 }; throw e; } };

// What to look for: 'trash' wants a win that needs a card from the trash, 'opp' wants an opponent who answers with a unit or gear
// 'shells' is 'opp' with Divining Shells ready in the opponent's base
const MODE = self.name.split('-')[0].split('.')[0], BOTH = MODE === 'both', SH = MODE === 'shells' || BOTH, FOCUS = SH ? 'opp' : MODE, bare = p => ({ ...p, ohid: [], oe: 0, u: p.u.filter(x => x[0] !== 'diviningshells') }), REC = ALIVE.filter(c => E.fx(c).flow || E.fx(c).ftr || (CARDS[c].t !== 'g' && /from your trash/i.test(CARDS[c].x || '')));
const ANS = POOL.filter(c => CARDS[c].t === 'u' ? (CARDS[c].k || {}).ambush || CARDS[c].sp === 'R' : CARDS[c].t === 'g' && (CARDS[c].qd || CARDS[c].sp === 'R'));
function make() {
  const star = FOCUS === 'trash' && chance(.5) ? pick(['fizztrickster', 'theharrowing']) : '', leg = legFrom(star ? LEGS.filter(l => inD(star, l)) : LEGS), oleg = legFrom(SH ? LEGS.filter(l => LEGENDS[l].d.includes('o') && (!BOTH || LEGENDS[l].d.includes('h'))) : LEGS); if (slug(LEGENDS[leg].w) === slug(LEGENDS[oleg].w)) return null;
  const live = ALIVE.filter(c => inD(c, leg)), us = live.filter(c => CARDS[c].t === 'u'), sp = live.filter(c => CARDS[c].t === 's'), gs = live.filter(c => CARDS[c].t === 'g' && !CARDS[c].dep);
  const oall = POOL.filter(c => inD(c, oleg)), foes = oall.filter(c => CARDS[c].t === 'u'), small = foes.filter(c => CARDS[c].m < 5), hides = live.filter(c => CARDS[c].hide);
  const bf = []; while (bf.length < 2) { const b = pick(BFS); if (!bf.includes(b)) bf.push(b); }
  const type = pick(['hold7', 'hold7', 'hold6', 'both6', 'both6', 'both7']), u = [], hold = type.startsWith('hold') ? R(2) : -1;
  if (hold >= 0) { u.push([mixed(us), 0, hold, { x: chance(.3) ? 1 : 0 }]); if (chance(.3)) u.push([mixed(us), 0, hold, {}]); }
  for (let i = 0, n = 1 + R(3); i < n; i++) u.push([mixed(us), 0, 'B', { x: chance(.25) ? 1 : 0 }]);
  const mine = u.length;
  for (const l of [0, 1]) if (l !== hold && (hold >= 0 || chance(.85))) for (let i = 0, n = 1 + R(2); i < n; i++) u.push([mixed(small), 1, l, { x: chance(.5) ? 1 : 0 }]); // they grow later
  if (chance(.3)) u.push([mixed(foes), 1, 'B', { x: 1 }]);
  if (gs.length && chance(.4)) { const g = mixed(gs); u.push([g, 0, 'B', { on: CARDS[g].eq && chance(.6) ? 1 + R(mine) : 0 }]); }
  const hid = [], ohid = [];
  if (hold >= 0 && hides.length && chance(.3)) hid.push({ c: mixed(hides), l: hold });
  const hand = [], nh = 3 + R(2) - hid.length;
  while (hand.length < nh) { const c = chance(.5) ? mixed(sp) : gs.length && chance(.3) ? mixed(gs) : mixed(us); if (hand.filter(x => x === c).length < 2) hand.push(c); }
  const [a, b] = LEGENDS[leg].d, [oa, ob] = LEGENDS[oleg].d, rs = (n, a, b) => Array.from({ length: n }, () => chance(.5) ? a : b).join('');
  const tr = [], ohand = [], otr = [];
  for (let i = 0, n = R(4); i < n; i++) tr.push(mixed(live));
  for (let i = 0, n = 2 + R(3); i < n; i++) ohand.push(mixed(oall));
  for (let i = 0, n = R(3); i < n; i++) otr.push(mixed(oall));
  let oe = 0;
  if (FOCUS === 'trash') { const l = REC.filter(c => inD(c, leg)); if (!l.length) return null; const c = star || mixed(l); if (E.fx(c).flow || E.fx(c).ftr) tr.push(c); else hand[R(hand.length)] = c; while (tr.length < 4) tr.push(mixed(star ? live.filter(x => star === 'theharrowing' ? CARDS[x].t === 'u' : CARDS[x].t === 's' && CARDS[x].e < 4) : live)); }
  if (FOCUS === 'opp' && !u.some(x => x[1] && x[2] !== 'B')) return null;
  const near = [...hand, ...hid.map(h => h.c), ...u.filter(x => !x[1]).map(x => x[0])], xp = near.some(c => /XP/.test(CARDS[c].x)) || /XP/.test(LEGENDS[leg].x) ? R(7) : 0;
  return { pts: [+type.slice(-1), 4 + R(4)], bf, leg, oleg, runes: rs(4 + R(5), a, b), orunes: rs(4 + R(5), oa, ob), hand, ohand, tr, otr, xp, u, hid, ohid, oe };
}
function answers(p) { // ways this opponent could be ready for you
  if (SH) {
    if (!inD('diviningshells', p.oleg)) return []; const sh = ['diviningshells', 1, 'B', {}], a = { ...p, u: [...p.u, sh] }, held = [0, 1].filter(l => p.u.some(x => x[1] && x[2] === l)), can = ALIVE.filter(c => CARDS[c].hide && inD(c, p.oleg)), out = [a, { ...a, u: [...a.u, sh.slice()] }];
    if (LEGENDS[p.oleg].d.includes('h')) for (const l of held) { out.push({ ...a, ohid: [{ c: 'tideturner', l }] }); out.push({ ...a, ohid: [{ c: 'tideturner', l }], u: [...p.u, [mixed(POOL.filter(c => inD(c, p.oleg) && CARDS[c].t === 'u')), 1, 'B', {}], sh] }); }
    if (BOTH) return out.slice(2); for (let i = 0; i < 4 && can.length; i++) out.push({ ...a, ohid: [{ c: mixed(can), l: pick(held) }] }); return out;
  }
  const held = [0, 1].filter(l => p.u.some(x => x[1] && x[2] === l)), foes = POOL.filter(c => inD(c, p.oleg) && CARDS[c].t === 'u'), l = ANS.filter(c => inD(c, p.oleg)), out = [], base = p.u.some(x => x[1] && x[2] === 'B');
  for (let i = 0; i < 14; i++) {
    if (LEGENDS[p.oleg].d.includes('h') && (chance(.45) || !l.length)) { const m = mixed(foes); out.push({ ...p, ohid: [{ c: 'tideturner', l: pick(held) }], u: base && chance(.5) ? p.u : [...p.u, [m, 1, 'B', { x: chance(.5) ? 1 : 0 }]] }); }
    else if (l.length) { const c = mixed(l), oh = p.ohand.slice(); oh[0] = c; out.push({ ...p, ohand: oh, oe: Math.max(1, Math.min(4, (CARDS[c].e || 0) + R(2))) }); }
  }
  return out.filter(q => (q.oe || 0) <= q.orunes.length);
}
function tougher(p) { // the same board, a little harder
  const q = { ...p, u: p.u.slice() }, k = R(3), foes = q.u.map((x, i) => i).filter(i => q.u[i][1] && q.u[i][2] !== 'B');
  if (k === 0 && foes.length) { const i = pick(foes), c = q.u[i][0], ups = POOL.filter(x => CARDS[x].t === 'u' && inD(x, p.oleg) && CARDS[x].m > CARDS[c].m && CARDS[x].m < CARDS[c].m + 4); if (ups.length) q.u[i] = [pick(ups), 1, q.u[i][2], q.u[i][3]]; }
  else if (k === 1 && q.hand.length > 2) { const i = R(q.hand.length); if (!REC.includes(q.hand[i])) q.hand = q.hand.filter((_, j) => j !== i); }
  else if (q.runes.length > 2) q.runes = q.runes.slice(0, -1);
  return q;
}
const wins = p => { const v = solve(p).v; return v !== Infinity && v > 0; };
const without = (p, i) => ({ ...p, u: p.u.filter((_, j) => j !== i).map(x => x[3] && x[3].on ? [x[0], x[1], x[2], { ...x[3], on: x[3].on - 1 > i ? x[3].on - 1 : x[3].on }] : x) });
function tighten(p) { // take away whatever the win doesn't need, and leave a red herring or two
  p.e = p.runes.length; const drop = { cards: 0, units: 0 };
  while (p.e > 0 && wins({ ...p, e: p.e - 1 })) p.e--;
  for (let i = 0; i < p.runes.length;) { const r = p.runes.slice(0, i) + p.runes.slice(i + 1); if (r.length >= p.e && wins({ ...p, runes: r })) p.runes = r; else i++; }
  for (let i = p.u.length - 1; i >= 0; i--) {
    const [c, o, l, f] = p.u[i], gear = CARDS[c].t === 'g';
    if (!o) { if (p.u.some(x => x[3] && x[3].on === i + 1)) continue; const q = without(p, i); if (wins(q) && (gear || drop.units++)) p.u = q.u; }
    else if (!gear) { // make their units as big as the win allows
      const ups = POOL.filter(x => CARDS[x].t === 'u' && inD(x, p.oleg) && CARDS[x].m > CARDS[c].m).sort((a, b) => CARDS[b].m - CARDS[a].m);
      for (const x of [ups[0], ups[R(ups.length)], ups[R(ups.length)], ups[ups.length - 1]].filter(Boolean)) { const q = { ...p, u: p.u.map((y, j) => j === i ? [x, o, l, f] : y) }; if (wins(q)) { p.u = q.u; break; } }
    }
  }
  for (let i = p.hand.length - 1; i >= 0; i--) { const q = { ...p, hand: p.hand.filter((_, j) => j !== i) }; if (wins(q) && drop.cards++) p.hand = q.hand; }
  for (let i = p.tr.length - 1; i >= 0; i--) if (p.tr.length > 2 || chance(.3)) { const q = { ...p, tr: p.tr.filter((_, j) => j !== i) }; if (wins(q)) p.tr = q.tr; }
  while (p.xp && wins({ ...p, xp: p.xp - 1 })) p.xp--;
  if (p.hid.length && wins({ ...p, hid: [] })) p.hid = [];
  p.crit = p.hid.length + p.hand.filter((_, i) => !wins({ ...p, hand: p.hand.filter((_, j) => j !== i) })).length;
  return p;
}
function luck(p, n) { // chance that random legal play wins
  let w = 0;
  for (let i = 0; i < n; i++) { let s = E.start(p); for (let g = 0; g < 60; g++) { const L = E.legal(s); if (!L.length) break; s = E.apply(s, pick(L)); } w += s.win; }
  return w / n;
}
const openers = (p, S) => { const s = E.start(p), L = E.legal(s); return [L.filter(a => S.value(E.apply(s, a)) < Infinity).length, L.length]; };
function step() {
  const bump = k => { stats[k] = (stats[k] || 0) + 1; };
  let p = SEEDS.length && chance(.8) ? { ...pick(SEEDS), ohid: [], oe: 0 } : make(); if (!p) return; if (FOCUS === 'opp' && !p.u.some(x => x[1] && x[2] !== 'B')) return; bump('made'); let r = solve(p, 3500);
  if (r.v < 0) { bump('big'); return; } if (r.v === Infinity || r.v < 2) return; bump('solved');
  // Give them a hidden card that spoils the easy win but not every win
  const held = [0, 1].filter(l => p.u.some(x => x[1] && x[2] === l)), can = ALIVE.filter(c => CARDS[c].hide && inD(c, p.oleg)), tries = [];
  if (FOCUS !== 'opp' && held.length && can.length) for (let i = 0; i < 7; i++) tries.push({ c: mixed(can), l: pick(held) });
  const o0 = openers(p, r.S)[0]; let best = null;
  for (const h of tries) { const q = { ...p, ohid: [h] }, x = solve(q, 6000); if (x.v < 0 || x.v === Infinity) continue; const w = (x.v > r.v ? 2 : 0) + (openers(q, x.S)[0] < o0 ? 1 : 0); if (w && (!best || w > best.w)) best = { w, q, x }; }
  if (best) { p = best.q; r = best.x; bump('hidden'); } else if (!FOCUS && (r.v < 3 || chance(.6))) return;
  if (FOCUS === 'opp') {
    let top = null; for (const q of answers(p)) { const x = solve(q, 5000); if (x.v < 0 || x.v === Infinity) continue; const w = (x.v > r.v ? 2 : 0) + (openers(q, x.S)[0] < openers(p, r.S)[0] ? 1 : 0); if (w && (!top || w > top.w)) top = { w, q, x }; }
    if (!top) return bump('idle'); p = top.q; r = top.x;
  }
  if (FOCUS === 'trash') {
    const needs = q => { const o = solve({ ...q, tr: [] }, 5000).v; return o === Infinity; }; let g = 0, q = p, ok = needs(p);
    while (!ok && g++ < 10) { const h = tougher(q), x = solve(h, 5000); if (x.v > 0 && x.v < Infinity) { q = h; r = x; ok = needs(q); } } if (!ok) return bump('no need'); p = q;
  }
  p = tighten(p); r = solve(p, 9000);
  if (r.v < 0) return bump('t:big'); if (r.v < (FOCUS ? 3 : 4) || r.v > 20) return bump('t:v' + r.v); if (p.crit < 1) return bump('t:crit');
  const [good, all] = openers(p, r.S), first = good / all; if (first > (FOCUS === 'opp' ? .36 : .3)) return bump('t:first');
  // Does the opponent's hidden card matter? There has to be a quicker win, or another way in, that only works without it.
  let trap = 0;
  if (p.ohid.length || p.oe || SH) {
    const o = bare(p), q = solve(o); if (q.v < 0) return;
    trap = (q.v < r.v ? 1 : 0) + (openers(o, q.S)[0] > good ? 1 : 0); if (!trap) return bump('t:trap');
  }
  const lk = luck(p, 300); if (lk > (FOCUS === 'opp' ? .06 : .03)) return bump('t:luck');
  const line = r.S.line(E.start(p)); if (!line) return;
  if (FOCUS === 'opp' && !line.some(([, a]) => a.me && (SH ? a.t === 'ab' : a.t === 'play' && CARDS[a.c].t !== 's'))) return bump('t:quiet'); if (BOTH && !line.some(([, a]) => a.me && a.c === 'tideturner' && a.t === 'play')) return bump('t:no tide');
  const grave = line.filter(([, a]) => !a.me && a.t === 'play' && (a.z === 'tr' || a.z === 'flow')).map(([, a]) => a.c); if (FOCUS === 'trash' && !grave.length && wins({ ...p, tr: [] })) return bump('t:no trash');
  const mine = line.filter(([, a]) => !a.me), played = mine.filter(([, a]) => a.t === 'play'), used = new Set(played.map(([, a]) => a.c));
  const acted = [...new Set(mine.flatMap(([s, a]) => a.t === 'play' ? [a.c] : a.t === 'move' ? a.us.map(i => E.byId(s, i).c) : a.t === 'ab' && a.u ? [E.byId(s, a.u).c] : []))], sets = [...new Set(acted.map(setOf))];
  if (p.crit < 2 && !trap && used.size < 2) return bump('t:dull');
  const f = { trap, answer: +played.some(([s]) => s.st.length), theirs: line.filter(([, a]) => a.me && a.t === 'play').length, hidden: +played.some(([, a]) => a.h !== undefined), gear: +acted.some(c => CARDS[c].t === 'g'), flow: +played.some(([, a]) => a.z === 'flow' || a.z === 'tr'), leg: +mine.some(([, a]) => a.t === 'leg'), xp: +(p.xp > 0) };
  const q = { ...f, focus: MODE, grave, answers: line.filter(([, a]) => a.me && a.t === 'play').map(([, a]) => a.c), sets, acted, v: r.v, n: r.S.n, first: +first.toFixed(3), good, luck: lk, crit: p.crit, line: line.map(([s, a]) => E.describe(s, a)) };
  q.score = +(Math.min(r.v, 12) + p.crit + used.size + sets.length + 3 * trap + 2 * f.theirs + 2 * f.answer + f.gear * 2 + f.flow * 2 + f.leg - Math.log2(first + .01) - lk * 100).toFixed(2);
  delete p.crit; postMessage({ p, q });
}
let SEEDS = []; // earlier boards to build on, sent by the page
// Named 'verify', the worker only re-rates positions it's sent
onmessage = ({ data: { p, q, i, seeds } }) => {
  if (seeds) { SEEDS = seeds; return; }
  try {
    const dead = [...p.hand, ...p.ohid.map(h => h.c), ...p.u.map(u => u[0])].some(c => E.fx(c).f.dead) || p.bf.some(b => E.fx('@' + b).f.dead); if (dead) return postMessage({ i, bad: 'not dealt' });
    const { v, S } = solve(p, 12000); if (!(v > 2 && v < 22)) return postMessage({ i, bad: 'v ' + v });
    const [good, all] = openers(p, S), line = S.line(E.start(p)); let trap = 0;
    if (p.ohid.length || p.oe) { const o = { ...p, ohid: [], oe: 0 }, r = solve(o, 12000); if (r.v > 0) trap = (r.v < v ? 1 : 0) + (openers(o, r.S)[0] > good ? 1 : 0); }
    if (good / all > .34 || (p.ohid.length && !trap)) return postMessage({ i, bad: 'dull ' + good + '/' + all + ' ' + trap });
    postMessage({ i, p, q: { ...q, v, n: S.n, good, first: +(good / all).toFixed(3), trap, theirs: line.filter(([, a]) => a.me && a.t === 'play').length, line: line.map(([s, a]) => E.describe(s, a)) } });
  } catch (e) { postMessage({ i, bad: e.message }); }
};
const stats = {}; if (self.name !== 'verify') setInterval(() => postMessage({ stats }), 3000);
if (self.name !== 'verify') (function loop() { const t = Date.now(); while (Date.now() - t < 500) try { step(); } catch (e) { postMessage({ err: e.message + (e.stack || '').split('\n').slice(1, 4).join('') }); } setTimeout(loop, 0); })();
