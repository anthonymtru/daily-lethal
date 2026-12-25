// Plays random games around every card, legend and battlefield, looking for crashes, stuck states and impossible numbers.
const Fuzz = (() => {
  const R = n => Math.floor(Math.random() * n), pick = a => a[R(a.length)], E = Engine;
  const keys = Object.keys(CARDS), U = keys.filter(c => CARDS[c].t === 'u' && !E.fx(c).f.dead), G = keys.filter(c => CARDS[c].t === 'g' && !E.fx(c).f.dead), HID = keys.filter(c => CARDS[c].hide);
  const any = keys.filter(c => !CARDS[c].tok && !E.fx(c).f.dead);
  function state(c, leg, bf) {
    const k = c && CARDS[c], u = [], n = 2 + R(3); for (let i = 0; i < n; i++) u.push([pick(U), 0, pick(['B', 'B', 0]), { x: R(3) ? 0 : 1, b: R(3) ? 0 : 1 }]);
    for (let i = 0; i < 1 + R(3); i++) u.push([pick(U), 1, pick([1, 1, 'B']), { x: R(2), b: R(4) ? 0 : 1 }]);
    const inPlay = k && k.t !== 's' && (k.tok || R(3) === 0), them = inPlay && R(4) === 0;
    if (inPlay) u.push([c, them ? 1 : 0, k.t === 'g' ? (k.dep ? 0 : 'B') : them ? 1 : pick(['B', 0]), { on: k.eq && R(2) ? 1 : 0 }]);
    if (R(3) === 0) u.push([pick(G.filter(g => !CARDS[g].dep)), R(2), 'B', {}]);
    const hand = inPlay || !k ? [pick(any), pick(any)] : [c, pick(any)]; for (let i = 0; i < 2; i++) hand.push(pick(any));
    const hid = u.some(x => !x[1] && x[2] === 0) && R(2) ? [{ c: k && k.hide && R(2) ? c : pick(HID), l: 0 }] : [], ohid = u.some(x => x[1] && x[2] === 1) && R(2) ? [{ c: k && k.hide && R(2) ? c : pick(HID), l: 1 }] : [];
    return { pts: [3 + R(5), 3 + R(5)], xp: R(2) ? R(12) : 0, bf: bf ? [bf, pick(Object.keys(FIELDS))] : [pick(Object.keys(FIELDS)), pick(Object.keys(FIELDS))], leg: leg || pick(Object.keys(LEGENDS)), oleg: pick(Object.keys(LEGENDS)), lemp: R(2),
      runes: 'fcmbhofcmbho'.slice(0, 6 + R(7)), orunes: 'fcmbho', hand, ohand: [pick(any), pick(any)], tr: [pick(any), pick(any), pick(any), pick(any)], otr: [pick(any)], u, hid, ohid };
  }
  function game(p, c, seen) {
    let s = E.start(p); const path = [];
    for (let g = 0; g < 70; g++) {
      const L = E.legal(s); if (!L.length) { if (!s.win && !s.lost && (s.st.length || s.sd || s.q.length || s.tq.length)) throw new Error('no legal action'); break; }
      for (const a of L) for (const t of a.p) if (t === undefined || t === null || /undefined|NaN/.test(t)) throw new Error('bad token ' + JSON.stringify(a));
      const mine = L.filter(a => a.c === c || (a.a && a.a[0] === c) || (a.u && (x => x && x.c === c)(E.byId(s, a.u)))), wait = s.st.length || s.sd ? 0 : R(5);
      const a = mine.length && R(3) ? pick(mine) : !wait && R(2) ? L[L.length - 1] : pick(L); const d = E.describe(s, a); path.push(d); if (/undefined|NaN|\[object/.test(d)) throw new Error('bad words: ' + d);
      if (a.c === c && a.t === 'play') seen.p = 1; if (mine.includes(a)) seen.a = 1;
      E.key(s); for (const q of [...s.q, ...s.tq, ...s.st]) if (q.k !== 'cont' && (/undefined|NaN/.test(E.title(q) + E.tell(q)))) throw new Error('bad title ' + E.title(q));
      s = E.apply(s, a); for (const q of s.st) if (s.st.length && q.k === 't' && (q.a[0] === c || q.c === c)) seen.t = 1;
      for (const u of s.u) if (!Number.isFinite(E.might(s, u)) || !(u.d >= 0)) throw new Error('bad Might on ' + u.c); for (const r of s.r) for (const d in r) if (!(r[d] >= 0)) throw new Error('bad runes ' + JSON.stringify(r)); if (!(s.e[0] >= 0) || !(s.e[1] >= 0)) throw new Error('bad Energy'); if (!Number.isFinite(s.pts[0])) throw new Error('bad points');
      for (const g of s.g) if (g.at && !E.byId(s, g.at)) throw new Error('gear on nobody');
    }
    return path;
  }
  function run(list, n, ms, kind) {
    const errs = {}, t0 = performance.now(), quiet = []; let i = 0;
    for (; i < list.length; i++) { const c = list[i], seen = {}; for (let j = 0; j < n; j++) { const p = state(kind ? null : c, kind === 'leg' ? c : 0, kind === 'bf' ? c : 0); try { game(p, c, seen); } catch (e) { const k = e.message.slice(0, 160) + ' @' + (e.stack || '').split('\n').slice(1, 4).map(l => (/at (\S+).*?(\w+\.js:\d+)/.exec(l) || []).slice(1).join(' ')).join(' < '); (errs[k] = errs[k] || new Set()).add(c); } } if (!kind && !seen.p && !seen.a && !seen.t) quiet.push(c); if (performance.now() - t0 > ms) { i++; break; } }
    return { done: i, errs: Object.entries(errs).map(([k, v]) => k + ' :: ' + [...v].slice(0, 6).join(',') + (v.size > 6 ? ' +' + (v.size - 6) : '')), quiet };
  }
  return { run, state, game, any, keys };
})();