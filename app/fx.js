// What every card does, one line per card:  key | part || part || ...
// Parts:  play / atk / def / ad (attack or defend) / conq / win / move / mbf (to a battlefield) / die / exh / rdy ...: a trigger, then what it does.
//   act COST: an activated ability (actA, actR: Action, Reaction speed; add: adds resources, so it never waits on the chain)
//   st: always-on bonus to itself.  aura SEL: always-on bonus to others.  cost N: costs N less.  er: enters ready.  kick / must COST: optional / required extra cost.
//   A spell's part has no first word.  '?' = may, '?COST' = may pay.  [cond] = only if.  {a | b} = choose one.
//   '-' = nothing that can matter on the turn you're solving.  '!' = in the collection, but too unusual for the engine, so puzzles never use it.
// Costs: digits Energy; f c m b h o Power of that domain; a any Power; T exhaust it; S sacrifice it; D discard; K / G / Z kill a friendly unit / gear / either;
//   E exhaust a friendly unit; R / V return a friendly gear / unit; B spend a friendly buff; Q spend its own; U disempower it; Xn XP; Jn recycle n from trash.
// Who: see `sel` in engine.js.  me = this card, it = what set it off, $1 = the first thing chosen, *sel = all of them, sel? = optional, sel^2 = up to two.
(() => {
  const E = Engine; E.errs = []; const { FX, add, say, Who, byId, where, own, at, might, mates, mighty, kw, tag, runes } = E;
  const srcU = (s, c) => c.u ? byId(s, c.u) : null, srcL = (s, c) => { const u = srcU(s, c); return u ? where(s, u) : c.u && !c.dead ? undefined : c.l; };
  const foes = (s, c) => { const l = srcL(s, c); return l === 'B' || l === undefined ? [] : at(s, l, 1 - c.me); };
  const N = {
    mt: (s, c) => c.mm === undefined ? might(s, srcU(s, c)) : c.mm, mt1: (s, c, T) => might(s, T[0]), mt2: (s, c, T) => might(s, T[1]), as: (s, c) => E.assault(s, srcU(s, c)), sh: (s, c) => { const u = srcU(s, c); return u ? E.shield(s, u) : 0; }, sh1: (s, c, T) => T[0] ? E.shield(s, T[0]) : 0,
    pts: (s, c) => s.pts[c.me], hm: (s, c) => Math.max(0, ...own(s, c.me).map(u => might(s, u))), pl: (s, c) => s.n[c.me].pl || 0, cq2: (s, c) => 2 * (s.n[c.me].cq || 0), trash: (s, c) => s.tr[c.me].length, gear: (s, c) => s.g.filter(g => g.o === c.me).length,
    exh: (s, c) => own(s, c.me).filter(u => u.x).length, exho: (s, c) => own(s, c.me).filter(u => u.x && u.i !== c.u).length, myn: (s, c) => own(s, c.me).filter(u => mighty(s, u)).length, myn2: (s, c) => 2 * N.myn(s, c), odds: (s, c, T) => 2 * at(s, T[0].l, 1 - c.me).length, dc: (s, c) => CARDS[s.n[c.me].ld]?.e || 0,
    xs: (s, c) => c.xs || 0, eng: (s, c, T) => mates(s, T[0]).length ? 1 : 2, storm: (s, c, T) => E.role(s, T[0]) === 'atk' ? 4 : 2, sb: (s, c) => { const u = srcU(s, c); return u.l === 'B' ? 0 : at(s, u.l, u.o).filter(v => v.b).length; }, e2: (s, c) => 2 * srcU(s, c).e, qe: (s, c) => c.n || 1, tms: (s, c) => own(s, c.me).filter(u => E.temp(u)).length,
    ge1: (s, c, T) => (T[0] && CARDS[T[0].c].e) || 0, was: (s, c) => (c.was && c.was[0] && (CARDS[c.was[0].c].e || 0)) || 0, wasm: (s, c) => c.was[0].m, dmg1: (s, c, T) => T[0] ? T[0].d : 0, eq2: (s, c) => 2 * E.worn(s, srcU(s, c)).length, toks: (s, c) => own(s, c.me).filter(u => u.tok).length, tmh: (s, c) => { const u = srcU(s, c); return at(s, u.l, u.o).filter(v => E.temp(v)).length; },
    curse: (s, c) => 1 + s.tr[c.me].filter(k => k === c.c).length, units: (s, c) => own(s, c.me).length, show: (s, c) => Math.max(0, ...own(s, c.me).map(u => might(s, u)), ...s.hand[c.me].map(k => CARDS[k].m || 0)), sameT: (s, c) => 2 * s.tr[c.me].filter(k => k === c.c).length, sameH: (s, c) => { const u = srcU(s, c); return u.l === 'B' ? 0 : mates(s, u).filter(v => v.c === u.c).length; }, pets: (s, c) => ['bird', 'cat', 'dog', 'poro'].filter(t => own(s, c.me).some(u => tag(s, u, t))).length, kwsh: (s, c) => 1,
    cardE: (s, c) => c.cost, ru: (s, c) => runes(s, c.me), equips: (s, c) => s.g.filter(g => g.o === c.me && CARDS[g.c].eq).length, stat5: () => 5, left4: (s, c, T) => 4 - T.filter(Boolean).length
  };
  for (const k of ['as', 'e2', 'sb', 'tmh', 'sameH', 'eq2']) { const f = N[k]; N[k] = (s, c, T) => srcU(s, c) ? f(s, c, T) : 0; } // the unit may be gone by now
  const has = (s, c, f) => own(s, c.me).some(u => u.i !== c.u && f(u)), T1 = f => (s, c, T) => T && T[0] && f(s, T[0]);
  const IF = {
    legion: (s, c) => c.lg, pl: (s, c) => s.n[c.me].pl > 0, kick: (s, c) => c.kick, nokick: (s, c) => !c.kick, emp: (s, c) => c.leg ? s.le[c.me] : c.dead ? c.emp : (u => u && u.e)(srcU(s, c)), ne: (s, c) => !IF.emp(s, c), e3: (s, c) => srcU(s, c).e > 2, b: (s, c) => srcU(s, c).b, my: (s, c) => might(s, srcU(s, c), 1) >= 5,
    bf: (s, c) => { const l = srcL(s, c); return l !== 'B' && l !== undefined; }, base: (s, c) => srcL(s, c) === 'B', hid: (s, c) => c.hl !== undefined, nohid: (s, c) => c.hl === undefined, yt: (s, c) => c.me === 0, ot: (s, c) => c.me === 1, sec: (s, c) => s.n[c.me].pl === 2, foe3: (s, c) => s.pts[1 - c.me] >= s.V - 3,
    dc: (s, c) => s.n[c.me].dc, died: s => s.n[0].died, fd: (s, c) => s.n[c.me].fd || s.n[c.me].gd, ed: (s, c) => s.n[c.me].ed, sp: (s, c) => s.n[c.me].sp, ch: (s, c) => s.n[c.me].ch, pw2: (s, c) => s.n[c.me].pw >= 2, big4: (s, c) => s.n[c.me].big >= 4, spent4: (s, c) => c.spent >= 4, c5: (s, c) => c.cost >= 5, c7: (s, c) => c.cost >= 7, pc2: (s, c) => c.pcost >= 2, pb: (s, c) => s.n[c.me].pb,
    r4: (s, c) => runes(s, c.me) <= 4, r7: (s, c) => runes(s, c.me) >= 7, r8: (s, c) => runes(s, c.me) >= 8, xp: (s, c) => s.n[c.me].xp, g1: (s, c) => N.gear(s, c) > 0, g2: (s, c) => N.gear(s, c) > 1, mech: (s, c) => has(s, c, u => tag(s, u, 'mech')), dragon: (s, c) => has(s, c, u => tag(s, u, 'dragon')), poro: (s, c) => has(s, c, u => tag(s, u, 'poro')),
    dep: (s, c) => { const l = srcL(s, c); return l !== 'B' && s.g.some(g => !g.at && g.o === c.me && g.l === l); }, mate: (s, c) => { const u = srcU(s, c); return u && mates(s, u).length; }, one: (s, c) => { const u = srcU(s, c); return u && u.l !== 'B' && mates(s, u).length === 1; }, two: (s, c) => { const u = srcU(s, c); return u && u.l !== 'B' && mates(s, u).length + s.g.filter(g => !g.at && g.o === c.me && g.l === u.l).length >= 2; },
    solo: (s, c) => { const u = srcU(s, c); return u && E.role(s, u) && !mates(s, u).length; }, atk: (s, c) => E.role(s, srcU(s, c)) === 'atk', duel: (s, c) => { const u = srcU(s, c); return u && u.l !== 'B' && at(s, u.l, u.o).length === 1 && at(s, u.l, 1 - u.o).length === 1; }, ealone: (s, c) => foes(s, c).length === 1,
    foebf: (s, c) => s.ctrl.includes(1 - c.me), frh: (s, c) => foes(s, c).some(u => !u.x), sth: (s, c) => foes(s, c).some(u => u.s), fst: (s, c) => own(s, 1 - c.me).some(u => u.s), base2: (s, c) => own(s, c.me).filter(u => u.l === 'B').length > 1, nounits: (s, c) => !own(s, c.me).length, anyemp: (s, c) => s.le[c.me] || own(s, c.me).some(u => u.e) || s.g.some(g => g.o === c.me && g.e),
    xs3: (s, c) => c.xs >= 3, xs5: (s, c) => c.xs >= 5, open: (s, c) => c.open, m1: (s, c) => srcU(s, c).m === 1, m3: (s, c) => srcU(s, c).m === 3, itb: (s, c) => c.bf, itnr: (s, c) => c.was !== 'recruit', itmy: (s, c) => mighty(s, byId(s, c.it)), itnt: (s, c) => !byId(s, c.it).tok, itdep: (s, c) => (g => g && g.l !== 'B' && CARDS[g.c].dep)(byId(s, c.it)), nodv: (s, c) => !s.n[c.me].dv, wasmy: (s, c) => c.m >= 5, team: (s, c) => !c.solo,
    away: (s, c) => (u => u && u.l !== c.at && c.at !== 'B')(srcU(s, c)), t1e: T1((s, u) => u.e), t1ne: T1((s, u) => !u.e), t1b: T1((s, u) => u.b), t1nb: T1((s, u) => !u.b), t1s: T1((s, u) => u.s), t1ns: T1((s, u) => !u.s), t1m3: T1((s, u) => might(s, u) <= 3), t1m4: T1((s, u) => might(s, u) > 3), t1foe: (s, c, T) => T[0] && T[0].o !== c.me, t1mine: (s, c, T) => T[0] && T[0].o === c.me,
    first: (s, c) => !s.n[c.me].mc, someS: (s, c) => own(s, c.me).filter(u => u.i !== c.u).reduce((a, u) => a + might(s, u), 0) >= 5, down: (s, c) => s.hid.some(h => h.o === c.me), sbr: (s, c) => s.ctrl.some((o, l) => o === c.me && at(s, l, c.me).length === 2), eqp: (s, c) => s.n[c.me].eqp, inT: (s, c) => s.tr[c.me].includes(c.c), all4: (s, c) => N.pets(s, c) === 4, nofoe3: (s, c) => s.pts[c.me] < s.V - 3,
    trio: (s, c) => s.n[c.me].up && s.n[c.me].gp && s.n[c.me].sp, soMech: (s, c) => shown(s, c, k => /mech/.test(k.tags || '')), soGear: (s, c) => shown(s, c, k => k.t === 'g'), soHide: (s, c) => shown(s, c, k => k.hide), so7: (s, c) => shown(s, c, k => k.e >= 7), ch2: (s, c) => s.n[c.me].ch >= 2, sd: s => !!s.sd, ga0: (s, c) => !s.n[c.me].gd9, jt: (s, c) => E.worn(s, srcU(s, c)).some(g => g.jt), osp2: (s, c) => s.n[1 - c.me].sp >= 2, hered: (s, c) => c.dl !== 'B' && c.dl === srcL(s, c), pyk: (s, c) => s.n[c.me].pyk, lm: (s, c) => s.n[c.me].lm, nas: (s, c) => s.n[c.me].nas, wage: (s, c) => c.me === 0 && c.hl !== undefined, trash1: (s, c) => s.tr[c.me].length, soloD: (s, c) => c.solo, bfland: (s, c) => c.l !== 'B' && c.l !== undefined, hand2: (s, c) => s.hand[c.me].length <= 2, itdragon: (s, c) => tag(s, byId(s, c.it), 'dragon'), petT: (s, c) => (l => l.length && l.every(k => /bird|cat|dog|poro/.test(CARDS[k].tags || '')))(s.tr[c.me].filter(k => CARDS[k].t === 'u' && (CARDS[k].e || 0) <= 2 && (CARDS[k].p || 0) < 2)), baron: (s, c) => s.lg[c.me] === 'chembaroness' && s.pts[c.me] >= s.V - 3, gap: (s, c) => runes(s, c.me) < runes(s, 1 - c.me)
  };
  for (let i = 1; i < 17; i++) IF['lv' + i] = (s, c) => s.xp[c.me] >= i;
  const IFS = k => { if (IF[k]) return IF[k]; if (k.startsWith('no') && IF[k.slice(2)]) return (s, c, T) => !IF[k.slice(2)](s, c, T); throw new Error('no condition ' + k); };
  const shown = (s, c, f) => s.hand[c.me].some(k => f(CARDS[k])) || own(s, c.me).some(u => u.i !== c.u && f(CARDS[u.c])) || s.g.some(g => g.o === c.me && f(CARDS[g.c])); // Show Off
  const src = E.src;
  // Verbs that act on each target: (s, target, n, c)
  const V = {
    dmg: (s, u, n, c) => E.hurt(s, u, n, src(c)), kill: (s, u) => E.kill(s, u), bounce: (s, u) => E.bounce(s, u), ban: (s, u) => E.banish(s, u), stun: (s, u, n, c) => E.stun(s, u, c.me), ready: (s, u) => E.ready(s, u), exh: (s, u) => E.tap(s, u), buff: (s, u) => E.buff(s, u),
    m: (s, u, n) => n < 0 ? E.sink(s, u, -n) : E.raise(s, u, n), lo: (s, u, n) => E.lower(s, u, n), sink: (s, u, n) => E.sink(s, u, n), as: (s, u, n) => { u.a += n; say(s, Who(u) + ' gains Assault ' + n); }, sh: (s, u, n) => { u.hs += n; say(s, Who(u) + ' gains Shield ' + n); }, shc: (s, u, n) => { u.h += n; say(s, Who(u) + ' gains Shield ' + n + ' this combat'); }, tankc: (s, u) => { if (!u.tk) u.tk = 2; say(s, Who(u) + ' gains Tank this combat'); },
    base: (s, u, n, c) => E.move(s, u, 'B', c.me), come: (s, u, n, c) => { const l = srcL(s, c); if (l !== undefined) E.move(s, u, l, c.me); }, there: (s, u, n, c) => { const me = srcU(s, c); if (me) E.move(s, me, where(s, u), c.me); }, chase: (s, u, n, c) => E.move(s, u, c.at, c.me), shove: (s, u, n, c) => { if (u.l !== 'B') E.move(s, u, 1 - u.l, c.me); }, recall: (s, u) => E.recall(s, u, 0), recallx: (s, u) => E.recall(s, u, 1),
    bm: (s, u, n) => { u.bm = n || 0.001; say(s, Who(u) + ' now has ' + n + ' base Might'); }, dbl: (s, u) => E.raise(s, u, might(s, u)), dblw: (s, u) => { const n = might(s, u); u.w += n; say(s, Who(u) + ' doubles to ' + 2 * n + ' Might'); }, emp: (s, u) => E.empower(s, u), dis: (s, u) => { u.e = 0; say(s, Who(u) + ' is no longer Empowered'); }, tm: (s, u) => { u.tm = 1; say(s, Who(u) + ' is now Temporary'); },
    save: (s, u) => { u.sv = 1; say(s, 'If ' + E.who(u) + ' would die, it goes to base instead'); }, savef: (s, u) => { u.sv = 'f'; }, prev: (s, u, n) => { if (n > 90) u.np = 1; else u.pv = (u.pv || 0) + n; say(s, Who(u) + ' is protected from damage'); }, dd: (s, u) => { u.dd = 1; say(s, 'Damage to ' + E.who(u) + ' is doubled'); }, kd: (s, u) => { u.kd = 1; say(s, 'Any damage kills ' + E.who(u)); }, im: (s, u) => { u.im = 1; }, nm: (s, u) => { u.nm = 1; say(s, Who(u) + ' can’t move this turn'); }, bz: (s, u) => { u.bz = 1; },
    ks: (s, u) => { u.ks = 1; say(s, Who(u) + ' has Assault equal to its Shield'); }, steal: (s, u, n, c) => { if (!u) return; if (u.o !== c.me) { u.ow = u.ow === undefined ? u.o : u.ow; u.o = c.me; say(s, 'You take control of ' + E.nm(u)); } E.recall(s, u, n === 1); }, blink: (s, u) => E.blink(s, u, u.l), blinkB: (s, u) => E.blink(s, u, 'B'), att: (s, u, n, c) => E.attach(s, u, srcU(s, c)), pick: () => { }, dsh: (s, u) => { const n = E.shield(s, u); u.hs += n; say(s, Who(u) + ' doubles its Shield'); }, detach1: (s, u) => { const g = E.worn(s, u)[0]; if (g) V.detach(s, g); }, dom: (s, u) => { u.dom = 1; }, takeover: (s, u, n, c) => { u.ow = u.ow === undefined ? u.o : u.ow; u.o = c.me; u.z = 0; for (const g of E.worn(s, u)) g.o = c.me; say(s, (c.me ? 'The opponent takes' : 'You take') + ' control of ' + E.nm(u)); E.ready(s, u); E.contest(s, u.l, c.me); },
    dame: (s, u, n, c) => { const me = srcU(s, c); if (me) E.raise(s, me, Math.max(0, might(s, u) - might(s, me)) + 1); }, toit: (s, u, n, c) => { const g = byId(s, c.it); if (g) E.move(s, u, where(s, g), c.me); }, detach: (s, g) => { g.at = 0; g.l = 'B'; say(s, Who(g) + ' is detached'); }
  };
  // Verbs without a target: (s, c, n, words, T)
  const loc = (s, c, w, T) => w === 'here' ? srcL(s, c) : w === 'base' ? 'B' : w === 'from' ? c.f : w === '@' ? (typeof T[0] === 'object' && T[0] ? where(s, T[0]) : T[0]) : w;
  const W = {
    draw: (s, c, n) => E.draw(s, c.me, n), odraw: (s, c, n) => E.draw(s, 1 - c.me, n), chan: (s, c, n) => E.channel(s, c.me, n), wake: (s, c, n) => E.wake(s, c.me, n), xp: (s, c, n) => E.gainXP(s, c.me, n), pt: (s, c, n) => E.point(s, c.me, n, E.title(c.a ? c : { k: 's', c: c.c })),
    e: (s, c, n) => { s.e[c.me] += n; say(s, '+' + n + ' Energy'); }, se: (s, c, n) => { s.se += n; say(s, '+' + n + ' Energy for showdowns'); }, es: (s, c, n) => { s.es += n; say(s, '+' + n + ' Energy for spells'); }, eu: (s, c, n) => { s.eu += n; say(s, '+' + n + ' Energy for units'); }, p: (s, c, n, w) => { add(s.po[c.me], w[0], n); say(s, '+' + n + ' ' + (DOMAINS[w[0]] ? DOMAINS[w[0]].n + ' ' : '') + 'Power'); },
    disc: (s, c, n) => { for (let i = 0; i < n; i++) s.q.push({ k: 'ask', h: 'disc', me: c.me }); }, ask: (s, c, n, w) => { const me = w[1] === 'opp' ? 1 - c.me : c.me; s.q.push({ k: 'ask', h: w[0], me, l: srcL(s, c) }); }, tok: (s, c, n, w, T) => { const l = loc(s, c, w[1], T), L = l === undefined ? 'B' : l; for (let i = 0; i < n; i++) E.token(s, c.me, w[0], L, w[2] === 'r'); },
    gold: (s, c, n, w) => E.gold(s, c.me, n, w[0] === 'r'), ogold: (s, c, n) => E.gold(s, 1 - c.me, n), bomb: (s, c, n, w, T) => { for (let i = 0; i < n; i++) E.bomb(s, c.me, loc(s, c, w[0] || '@', T)); }, flag: (s, c, n, w) => { add(s.n[c.me], w[0], n); }, lready: (s, c) => { if (s.lx[c.me]) { s.lx[c.me] = 0; say(s, LEGENDS[s.lg[c.me]].n + ' readies'); } },
    nothing: () => { }, empme: (s, c) => { if (c.leg) { s.le[c.me] = 1; say(s, LEGENDS[s.lg[c.me]].n + ' is Empowered'); } else E.empower(s, srcU(s, c)); }, ava: (s, c) => { const l = srcL(s, c); if (l !== 'B') s.q.push({ k: 'ask', h: 'ava', me: c.me, l }); }, twins: (s, c) => { const u = srcU(s, c); if (u) for (let i = 0; i < 2; i++) { const t = E.token(s, c.me, 'reflection', u.l, 0, u.c); if (t) t.tm = 1; } }, mirror: (s, c, n, w, T) => { if (T[0]) { const t = E.token(s, c.me, 'reflection', 'B', 1, T[0].c); if (t) t.tm = 1; } },
    arise: (s, c, n, w, T) => { const k = N.equips(s, c); for (let i = 0; i < k; i++) E.token(s, c.me, 'sand', T[0], i < 2); }, lureT: (s, c, n, w, T) => { s.q.push({ k: 'ask', h: 'lure', me: 1 - c.me, l: T[1] }); }, take: (s, c, n, w, T) => { const q = E.counter(s, +T[0].slice(1), 'take'); if (q) s.q.push({ k: 'ask', h: 'retarget', me: c.me, c: q.c }); }, guards: (s, c, n, w) => { E.token(s, c.me, 'sand', w[0], !!c.kick); }, dash: (s, c, n, w, T) => { const l = at(s, T[1], c.me); if (l.length === 2) for (const u of l) E.raise(s, u, 1); }, hwei: (s, c) => { const k = CARDS[s.n[c.me].ld]; if (k && k.t === 'g') E.wake(s, c.me, 2); if (k && k.t === 'u') E.raise(s, srcU(s, c), 3); }, obird: (s, c) => { E.token(s, 1 - c.me, 'bird', 'B'); },
    odisc: (s, c) => { s.q.push({ k: 'ask', h: 'disc', me: 1 - c.me }); }, cull: s => { for (const u of s.u.slice()) if (!u.kp) E.kill(s, u); for (const u of s.u) u.kp = 0; }, more: (s, c, n, w, T) => { const i = +T[0].slice(1); if (s.st[i]) s.q.push({ k: 'ask', h: 'more', me: s.st[i].me, i }); }, ctr: (s, c, n, w, T) => { const q = T[0] && E.counter(s, +T[0].slice(1), w[1]); if (q && w[1] === 'mute') s.n[q.me].mute = 1; if (q && w[1] === 'might' && T[1]) E.raise(s, T[1], CARDS[q.c].e || 0); }, hand: (s, c, n, w, T) => { for (const t of T) if (t && s.tr[c.me].includes(t)) { s.tr[c.me].splice(s.tr[c.me].indexOf(t), 1); s.hand[c.me].push(t); say(s, CARDS[t].n + ' returns to your hand'); } }, cast: (s, c, n, w) => { const o = { z: 'tr', free: 1, fit: 'tu' }; for (const x of w) { const [k, v] = x.split('='); o[k] = v === undefined ? 1 : /^\d+$/.test(v) ? +v : v; } if (o.l === 'here') o.l = srcL(s, c); if (o.l === 'base') o.l = 'B'; if (c.k === 's') o.not = [c.c]; if (o.on) o.on = c.u; if (o.add) o.add = cost(o.add); if (o.ewas && c.was) { o.e = CARDS[c.was[0].c].e || 0; o.p = CARDS[c.was[0].c].p || 0; } if (o.only && c.k === 's') o.not = null; if (o.epts) o.e = s.pts[c.me] - 1; if (o.mwas) o.m = c.was ? c.was[0].m : 0; for (let i = 0; i < n; i++) s.q.push({ k: 'ask', h: 'cast', me: c.me, o }); }
  };
  const DEF = { tok: 1, gold: 1, bomb: 1, cast: 1, draw: 1, chan: 1, wake: 1, disc: 1, flag: 1, p: 1, m: 1 };

  // ---------- reading the lines ----------
  const cost = str => {
    const o = { e: 0, p: 0, a: 0 }, re = /([JX])(\d+)|(\d+)|([a-zA-Z])/g; let m, d = '';
    while ((m = re.exec(str))) { if (m[1]) o[m[1]] = +m[2]; else if (m[3]) o.e += +m[3]; else if (m[4] === 'a') o.a++; else if ('fcmbho'.includes(m[4])) { o.p++; d += m[4]; } else o[m[4]] = (o[m[4]] || 0) + 1; }
    if (d) o.doms = [...new Set(d)].join(''); return o;
  };
  const SIDE = { m: 'friendly ', e: 'enemy ', a: '' }, PL = { b: ' at a battlefield', ob: ' at a battlefield', h: ' here', hh: ' here', z: ' in base', w: ' somewhere else' };
  const FT = { x: 'exhausted ', b: 'buffed ', nb: '', s: 'stunned ', my: 'Mighty ', e: 'Empowered ', vf: 'Fury-threatened ', atk: 'attacking ', dm: 'damaged ', tm: 'Temporary ', wk: 'weaker ', mv: 'moved ', nt: 'non-token ', eq: 'equipped ', pet: 'Bird, Cat, Dog or Poro ', df: 'Fury ', dc: 'Calm ', db: 'Body ', dh: 'Chaos ', do: 'Order ' };
  const LATE = { mech: 'Mech ', tok: 'token ', dragon: 'Dragon ', bomb: 'Bombs ', teemo: 'Teemo ' };
  const LT = { lb: 'a battlefield', lo: 'an open battlefield', lm: 'a battlefield you control', le: 'an occupied enemy battlefield', lz: 'your base or a battlefield you control', la: 'anywhere', lu: 'a battlefield with your units', lf: 'a battlefield with enemy units' };
  function words(txt, all) { // 'eb:m3' -> 'an enemy unit at a battlefield with 3 Might or less'
    if (txt === 'me') return 'itself'; if (txt === 'it') return 'that unit'; if (txt[0] === '$') return 'it'; if (LT[txt]) return LT[txt]; if (txt[0] === 'k') return txt === 'ka' ? 'an enemy spell or ability' : 'a spell' + ({ k4: ' costing 4 or less', ke4: ' costing 4 or less', kp2: ' costing 2 Power or more' }[txt] || '');
    const [b, ...f] = txt.replace(/[@?^=!].*$/, '').split(':'); if (b[0] === 't') return 'a ' + ({ tu: 'unit', ts: 'spell', tg: 'gear', th: 'card with Hidden', tpet: 'Bird, Cat, Dog or Poro' }[b] || 'card') + ' in your trash';
    const g = /g/.test(b), kind = /u/.test(b) && g ? 'unit or gear' : g ? 'gear' : 'unit', s0 = g ? (b[0] === 'm' ? 'friendly ' : b[0] === 'e' ? 'enemy ' : '') : SIDE[b[0]], pos = g ? '' : b.slice(1);
    const late = f.filter(x => LATE[x]).map(x => LATE[x]).join(''), adj = f.map(x => FT[x] || '').join(''), num = f.map(x => /^m\d/.test(x) ? ' with ' + x.slice(1) + ' Might or less' : /^e\d/.test(x) ? ' costing ' + x.slice(1) + ' or less' : x === 'crowd' ? ' with four or more units' : x === 'wkE' ? ' costing no more than its Might' : '').join(''), an = (/^o/.test(pos) || pos === 'h' && b[0] !== 'e') ? 'another ' : '';
    if (all) return 'all ' + (an ? 'other ' : '') + adj + s0 + late + (late === 'Bombs ' ? '' : kind + (g ? '' : 's')) + (PL[pos] || '') + num;
    const body = adj + s0 + late.replace('Bombs ', 'Bomb ') + kind; return (an || (/^[aeio]/.test(body) ? 'an ' : 'a ')) + body + (PL[pos] || '') + num;
  }
  const NT = { mt: 'damage equal to its Might', mt1: 'damage equal to its Might', exh: '1 for each exhausted unit you have', as: 'damage equal to its Assault', sh: 'damage equal to its Shield', sh1: 'damage equal to its Shield', myn: '1 for each Mighty unit you have', dc: 'damage equal to the discarded card’s Energy cost', storm: '2 (4 if it’s attacking)', odds: '2 for each enemy unit there', eng: '1 (2 if it’s alone)', cardE: 'that card’s Energy cost', was: '(that gear’s Energy cost)', pets: '1 for each of Bird, Cat, Dog and Poro among your units,', dmg1: 'that much more', units: '1 for each unit you have', xs: 'damage equal to the excess', curse: '1 damage, and 1 more for each copy in your trash,', eq2: '2 damage for each Equipment on it' }, TK = { recruit: '1 Might Recruit', sprite: '3 Might Sprite', mechtoken: '3 Might Mech', sand: '2 Might Sand Soldier', bird: '1 Might Bird', tentacle: '1 Might Tentacle', clone: '0 Might Shadow Clone' };
  const VT = {
    dmg: (n, t) => `deal ${n} to ${t}`, kill: (n, t) => 'kill ' + t, bounce: (n, t) => `return ${t} to ${/^all|^up/.test(t) ? 'their owners’ hands' : 'its owner’s hand'}`, ban: (n, t) => 'banish ' + t, stun: (n, t) => 'stun ' + t, ready: (n, t) => 'ready ' + t, exh: (n, t) => 'exhaust ' + t, buff: (n, t) => 'buff ' + t, m: (n, t) => `give ${t} ${n < 0 ? n : '+' + n} Might this turn`, lo: (n, t) => `give ${t} -${n} Might this turn (minimum 1)`, sink: (n, t) => `give ${t} -${n} Might this turn`,
    as: (n, t) => `give ${t} Assault ${n} this turn`, sh: (n, t) => `give ${t} Shield ${n} this turn`, base: (n, t) => `move ${t} to its base`, come: (n, t) => `move ${t} here`, emp: (n, t) => 'empower ' + t, tm: (n, t) => `give ${t} Temporary`, save: (n, t) => `the next time ${t} would die this turn, it’s recalled exhausted instead`, dbl: (n, t) => `double ${t}’s Might this turn`, steal: (n, t) => `take control of ${t} and recall it`, bm: (n, t) => `${t === 'itself' ? 'its' : t + '’s'} base Might becomes ${n} this turn`, blink: (n, t) => `banish ${t}, then play it again in the same place`, blinkB: (n, t) => `banish ${t}, then play it to base`,
    prev: (n, t) => n > 90 ? 'the next damage to ' + t + ' this turn is prevented' : `prevent the next ${n} damage to ${t} this turn`, dd: (n, t) => 'damage to ' + t + ' is doubled this turn', kd: (n, t) => 'any damage kills ' + t + ' this turn', im: (n, t) => t + ' can’t be chosen by enemy spells and abilities this turn', nm: (n, t) => t + ' can’t move this turn', dblw: (n, t) => 'double ' + t + '’s Might this combat', tankc: (n, t) => 'give ' + t + ' Tank this combat', shc: (n, t) => `give ${t} Shield ${n} this combat`, ks: (n, t) => t + ' gains Assault equal to its Shield this turn', dis: (n, t) => t + ' is no longer Empowered', shove: (n, t) => 'move ' + t + ' to the other battlefield', nothing: () => 'nothing else', hwei: () => '', empme: () => 'Empower it',
    draw: n => 'draw ' + n, chan: n => `channel ${n} exhausted rune${n > 1 ? 's' : ''}`, wake: n => `ready up to ${n} runes`, xp: n => `gain ${n} XP`, pt: n => `score ${n} point${n > 1 ? 's' : ''}`, e: n => `gain ${n} Energy`, se: n => `gain ${n} Energy for showdowns`, es: n => `gain ${n} Energy for spells`, eu: n => `gain ${n} Energy for units`, disc: n => 'discard ' + n, gold: (n, t, w) => `play ${n} Gold${w[0] === 'r' ? '' : ' (exhausted)'}`, bomb: () => 'play a Bomb there',
    p: (n, t, w) => `gain ${n} ${DOMAINS[w[0]] ? DOMAINS[w[0]].n + ' ' : ''}Power`, tok: (n, t, w) => `play ${n > 1 ? n + ' ' : 'a '}${w[2] === 'r' ? 'ready ' : ''}${TK[w[0]] || w[0]}${n > 1 ? (w[0] === 'mechtoken' ? 's' : 's') : ''}${{ here: ' here', base: ' to your base', from: ' where it left' }[w[1]] || (LT[w[1]] ? ' to ' + LT[w[1]] : '')}`, ctr: (n, t) => 'counter ' + t, hand: (n, t) => `return ${t} to your hand`, fight: (n, t) => t.replace('itself', 'this unit') + ' deal damage equal to their Might to each other', lready: () => 'ready your legend', cast: () => 'play a unit from your trash'
  };
  const TARGETS = (w, i) => w && (/^\*?[mea](o|b|ob|z|h|hh|w)?([-:@?^=!#]|$)/.test(w) || /^\*?(g|mg|mgo|eg|ug|mug|mugo|eug|mgh|egh)([-:@?^=!#]|$)/.test(w) || /^l[abozmeuf]([?]|$)/.test(w) || /^t[usghc]([?^:]|$)|^t(pet|ug)([?^]|$)/.test(w) || /^k(4|a|e4|p2)?$/.test(w) || ['me', 'it'].includes(w) || /^\$\d$/.test(w));
  function clause(txt, A) {
    let cond = null; txt = txt.trim(); const m = /^\[([^\]]+)\]\s*/.exec(txt); if (m) { cond = m[1].split(',').map(IFS); txt = txt.slice(m[0].length); }
    const w = txt.split(/\s+/), verb = w.shift(); let n = DEF[verb] || 0, nt = n;
    if (w.length && (/^-?\d+$/.test(w[0]) || N[w[0]] || /^\d+\/\d+$/.test(w[0]))) { const t = w.shift(); nt = NT[t] || t; if (t.includes('/')) { const [a, b] = t.split('/').map(Number); n = (s, c) => c.kick ? b : a; nt = a + ', or ' + b + ' if you paid,'; } else n = N[t] || +t; }
    if (['tok', 'flag', 'p'].includes(verb) && w[1] && (/^\d+$/.test(w[1]) || N[w[1]])) { const q = w.splice(1, 1)[0]; n = N[q] || +q; nt = NT[q] || q; }
    const num = (s, c, T) => typeof n === 'function' ? n(s, c, T) : n, refs = [], names = [];
    if (!['cast', 'p', 'flag', 'ask', 'e', 'gold'].includes(verb)) for (const t of w) {
      if (!TARGETS(t)) { if (V[verb] || verb === 'go' || verb === 'fight') throw new Error('no target ' + t + ' in ' + txt); continue; }
      if (t === 'me' || t === 'it' || t[0] === '$') { refs.push(t); names.push(words(t)); continue; }
      if (t[0] === '*') { const [q, rel] = t.slice(1).split('@'), minus = q.endsWith('-'), S = E.sel(minus ? q.slice(0, -1) : q); refs.push({ S, rel: rel !== undefined, minus }); names.push(words(q.replace('-', ''), 1) + (rel !== undefined ? ' there' : '')); continue; }
      const q = /^([^@?^=!#]+)(@?)(\?)?(?:\^(\d))?(?:#(\d))?(=)?/.exec(t), k = +(q[4] || q[5] || 1), S = E.sel(q[1]);
      for (let i = 0; i < k; i++) { A.tg.push({ S, opt: q[3] || (q[4] && i) ? 1 : 0, more: q[4] && i ? 1 : q[5] && i ? 2 : 0, re: q[6] || q[5] ? 1 : 0, rel: q[2] ? 1 : 0, to: verb === 'go' && S.b[0] === 'l' ? 1 : 0 }); refs.push(A.tg.length - 1); }
      names.push((q[4] ? 'up to ' + ['', '', 'two', 'three', 'four'][q[4]] + ' ' + (q[1][0] === 't' ? 'cards with Hidden in your trash' : words(q[1], 1).replace('all ', '').replace(/gear$/, 'gear')) : words(q[1])) + (q[2] ? ' at the same place' : '') + (q[5] ? ', ' + q[5] + ' times' : ''));
    }
    const got = (s, c, T, r) => r === 'me' ? [srcU(s, c)] : r === 'it' ? [byId(s, c.it)] : typeof r === 'string' ? [T[+r[1] - 1]] : typeof r === 'number' ? [T[r]] : all(s, c, T, r);
    const all = (s, c, T, r) => { const L = r.rel ? (typeof T[0] === 'object' && T[0] ? where(s, T[0]) : T[0]) : null; const l = r.S.k === 'u' ? s.u.filter(u => r.S.m(s, c, u)) : E.pool(s, r.S, { ...c, hl: undefined }).map(t => E.value(s, t)); return r.rel ? l.filter(u => where(s, u) === L && !(r.minus && u === T[0])) : l; };
    if (!nt && ['dmg', 'm', 'lo', 'sink', 'as', 'sh', 'shc', 'bm', 'prev'].includes(verb)) throw new Error('no number in ' + txt);
    let go;
    if (verb === 'go') go = (s, c, T) => { const u = got(s, c, T, refs[0])[0], l = got(s, c, T, refs[1])[0]; if (u && l !== null && l !== undefined) E.move(s, u, l, c.me); };
    else if (verb === 'fight') go = (s, c, T) => { const [a, b] = refs.map(r => got(s, c, T, r)[0]); if (a && b) E.fight(s, a, b, c); };
    else if (verb === 'kw') { const ks = w[0].split(',').map(x => { const [, k, q] = /^([a-z]+?)(\d*)$/.exec(x); return [k, +q || 1]; }); const F = { assault: 'a', shield: 'hs', tank: 'tk', gank: 'g', deflect: 'df', disarm: 'da' }; go = (s, c, T) => { for (const r of refs) for (const u of got(s, c, T, r)) if (u) for (const [k, q] of ks) { if (k === 'tank' || k === 'gank') u[F[k]] = 1; else u[F[k]] = (u[F[k]] || 0) + q; say(s, Who(u) + ' gains ' + KN[k] + (q > 1 ? ' ' + q : '')); } }; }
    else if (V[verb]) go = (s, c, T) => { const k = num(s, c, T); for (const r of refs) for (const u of got(s, c, T, r)) if (u && typeof u === 'object') V[verb](s, u, k, c); };
    else if (W[verb]) go = (s, c, T) => { W[verb](s, c, num(s, c, T), w.map(x => refs.length && /^l[abozmeuf]$/.test(x) ? T[refs[0]] : x), T); };
    else throw new Error('no verb ' + verb + ' in ' + txt);
    const t = verb === 'go' ? 'move ' + names[0] + (names[1] === 'anywhere' ? '' : ' to ' + names[1]) : verb === 'kw' ? 'give ' + names.join(' and ') + ' ' + w[0].split(',').map(x => KN[x.replace(/\d/g, '')] + (x.replace(/\D/g, '') ? ' ' + x.replace(/\D/g, '') : '')).join(' and ') + ' this turn' : verb === 'pick' ? 'choose ' + names[0] : VT[verb] ? VT[verb](nt, names.join(' and '), w) : '';
    A.cl.push({ if: cond, go }); if (t) A.tx.push((m ? CT[m[1]] : '') + t);
  }
  const KN = { assault: 'Assault', shield: 'Shield', tank: 'Tank', gank: 'Ganking', deflect: 'Deflect', disarm: 'Disarm', backline: 'Backline', hunt: 'Hunt', m: 'Might' };
  // Conditions in words, after 'if'
  const CW = { legion: 'you’ve played another card this turn', pl: 'you’ve played a card this turn', kick: 'you paid the extra cost', nokick: 'you didn’t pay the extra cost', emp: 'Empowered', ne: 'it isn’t Empowered', e3: 'Empowered three times', b: 'buffed', my: 'Mighty', bf: 'it’s at a battlefield', base: 'it’s in base', hid: 'it was played from Hidden', nohid: 'it was played from your hand', yt: 'it’s your turn', ot: 'it’s the opponent’s turn', sec: 'it’s your second card this turn', foe3: 'the opponent is within 3 points of winning', dc: 'you’ve discarded this turn', died: 'a unit has died this turn', fd: 'something of yours has died this turn', ed: 'an enemy unit has died this turn', sp: 'you’ve played a spell this turn', ch: 'you’ve chosen an enemy unit this turn', ch2: 'you’ve chosen enemy units twice this turn', pw2: 'you’ve spent 2 or more Power this turn', big4: 'you’ve played a spell for 4 or more Energy this turn', spent4: 'you spent 4 or more Energy on it', c5: 'it costs 5 or more Energy', c7: 'it costs 7 or more Energy', pc2: 'it costs 2 or more Power', pb: 'you’ve played something to a battlefield this turn', r4: 'you have 4 or fewer runes', r7: 'you have 7 or more runes', r8: 'you have 8 or more runes', xp: 'you’ve gained XP this turn', g1: 'you have a gear', g2: 'you have two or more gear', mech: 'you have another Mech', dragon: 'you have a Dragon', poro: 'you have another Poro', dep: 'your gear with Deploy is here', mate: 'another friendly unit is here', one: 'exactly one other friendly unit is here', two: 'two or more of your other units and gear are here', solo: 'alone in a showdown', atk: 'attacking', duel: 'it’s one on one', ealone: 'only one enemy unit is here', foebf: 'the opponent controls a battlefield', frh: 'a ready enemy unit is here', sth: 'a stunned enemy unit is here', fst: 'an enemy unit is stunned', base2: 'you have two or more units in base', nounits: 'you have no units', anyemp: 'something of yours is Empowered', xs3: 'you assigned 3 or more excess damage', xs5: 'you assigned 5 or more excess damage', open: 'the battlefield was open', m1: 'it’s its first move this turn', m3: 'it’s its third move this turn', itb: 'it was buffed', itnr: 'it wasn’t a Recruit', itmy: 'it’s Mighty', itdep: 'it was played to a battlefield', wasmy: 'it was Mighty', someS: 'your other units have 5 or more Might in total', eqp: 'you’ve played an Equipment this turn', inT: 'another copy is in your trash', all4: 'you have a Bird, a Cat, a Dog and a Poro', trio: 'you’ve played a unit, a gear and a spell this turn', soMech: 'you can show another Mech', soGear: 'you can show a gear', soHide: 'you can show a card with Hidden', sd: 'there’s a showdown', hand2: 'you have 2 or fewer cards in hand', itdragon: 'it’s a Dragon', lm: 'it’s the second time this turn', nolm: 'it’s the first time this turn', trash1: 'there’s a card in your trash', team: 'it wasn’t alone', soloD: 'it was alone', bfland: 'played to a battlefield', jt: 'attached this turn', sbr: 'you control a battlefield with exactly two of your units', nofoe3: 'you’re more than 3 points from winning', down: 'you have a facedown card', osp2: 'they’ve played two or more spells this turn', lc: '', away: 'it’s somewhere else', once: '', petT: 'the only units you can choose are a Bird, Cat, Dog or Poro', nodv: 'it’s the first time this turn' };
  const cw = t => t.split(',').map(k => CW[k] === undefined ? (/^lv\d/.test(k) ? 'you have ' + k.slice(2) + ' XP' : '') : CW[k]).filter(Boolean).join(' and ');
  const CT = new Proxy({}, { get: (o, k) => typeof k === 'string' && cw(k) ? 'if ' + cw(k) + ', ' : '' });
  const LESS = { hm: 'as much as your strongest unit’s Might', cq2: '2 for each battlefield you’ve conquered this turn', myn: '1 for each Mighty unit you have', myn2: '2 for each Mighty unit you have', gear: '1 for each gear you have', exh: '1 for each exhausted unit you have', pets: '1 for each of Bird, Cat, Dog and Poro among your units', sameT: '2 for each copy in your trash', pl: '1 for each card you’ve played this turn' };
  const MORE = { pts: 'your points', trash: 'the cards in your trash', gear: 'your gear', exho: 'your other exhausted units', sb: 'the buffed friendly units here', e2: 'twice its Empowers', tmh: 'the Temporary friendly units here', sameH: 'the other copies here', toks: 'your token units' };
  function body(txt) {
    const A = { tg: [], cl: [], tx: [], may: 0, sp: '' }; let t = txt.trim(), x; const tl = t.indexOf('~'); if (tl >= 0) { x = t.slice(tl + 1).trim(); t = t.slice(0, tl).trim(); }
    let m = /^\[([^\]]+)\]\s*/.exec(t); if (m) { A.if = m[1].split(',').map(IFS); A.ct = CT[m[1]] || ''; t = t.slice(m[0].length); }
    m = /^\?(\w*)\s+/.exec(t); if (m) { A.may = 1; if (m[1]) A.pay = cost(m[1]); t = t.slice(m[0].length); }
    if (t[0] === '{') { const two = t.startsWith('{2 '); A.modes = t.slice(two ? 3 : 1, t.lastIndexOf('}')).split('|').map(body); if (two) A.two = 1; A.x = x || 'choose ' + (two ? 'two' : 'one') + ': ' + A.modes.map(a => a.x).join('; or '); return A; }
    for (const c of t.split(';')) if (c.trim()) clause(c, A);
    A.x = x || (A.ct || '') + (A.may ? 'you may ' + (A.pay ? 'pay (' + E.costText(A.pay) + ') to ' : '') : '') + A.tx.join(', then '); return A;
  }
  const EV = 'play atk def ad conq win after move mbf mfrom die exh rdy emp buffed mighty weak attach chosen hold uplay tplay oplay cplay gplay hplay spell skill udie edie exhU disc dme rrune recy conqY conqH winY stun buffs rdyU mightyU choose emove falone gact big foxed flagatk draw2 pup Tskill TconqY Tcplay'.split(' ');
  const EN = { draw2: 'When you draw your second card this turn', play: 'When played', atk: 'When attacking', def: 'When defending', ad: 'When attacking or defending', conq: 'When it conquers', win: 'When it wins a combat', move: 'When it moves', mbf: 'When it moves to a battlefield', mfrom: 'When it moves from a battlefield', die: 'When it dies', exh: 'When it becomes exhausted', rdy: 'When it readies', emp: 'When it becomes Empowered', uplay: 'When you play another unit', cplay: 'When you play a card', gplay: 'When you play a gear', hplay: 'When you play a card from Hidden', spell: 'When you play a spell', udie: 'When another friendly unit dies', edie: 'When an enemy unit dies', disc: 'When you discard', dme: 'When you discard this', conqY: 'When you conquer', conqH: 'When you conquer here', stun: 'When you stun an enemy unit', choose: 'When you choose a friendly unit', hold: 'When it holds', exhU: 'When another friendly unit becomes exhausted', mighty: 'When it becomes Mighty', mightyU: 'When one of your units becomes Mighty', attach: 'When equipped', rrune: 'When you recycle a rune', oplay: 'When the opponent plays a unit', falone: 'When a friendly unit attacks or defends alone', tplay: 'When you play a token unit', chosen: 'When you choose it', recy: 'When you recycle a card', weak: 'When you lower the Might of an enemy unit here', foxed: 'When an enemy unit attacks a battlefield you control', flagatk: 'When your units attack here', Tskill: 'When a spell of yours kills a unit', TconqY: 'When you conquer', Tcplay: 'When you play a card', gact: 'When you use a gear’s ability', big: 'When you spend 7 or more Energy at once', winY: 'When you win a combat', gconq: '', spell: 'When you play a spell', emove: 'When you move an enemy unit', buffs: 'When you buff a friendly unit', rdyU: 'When you ready a friendly unit' };
  const blank = () => ({ on: [], act: [], st: [], aura: [], cost: [], er: [], f: {}, tx: [] });
  function stats(t, o, S) { // 'm2,gank [emp]'
    const m = /^(\S+)(?:\s+\[([^\]]+)\])?/.exec(t), cond = m[2] ? m[2].split(',').map(IFS) : null;
    for (const x of m[1].split(',')) { const q = /^(m|[a-z]+?)([-+]?\d+|=\w+)?$/.exec(x), n = !q[2] ? 1 : q[2][0] === '=' ? N[q[2].slice(1)] : +q[2]; if (n === undefined) throw new Error('no number ' + x); o.push({ k: q[1], n, if: cond, role: m[2] === 'my', m: S && S.m }); }
    return m[1].split(',').map(x => { const k = /^(m|[a-z]+)/.exec(x.replace(/[-+\d=].*$/, ''))[0], q = x.slice(k.length); return k === 'm' ? q[0] === '=' ? 'extra Might equal to ' + MORE[q.slice(1)] : (+q > 0 ? '+' : '') + +(q || 1) + ' Might' : KN[k] + (q[0] === '=' ? ' equal to ' + MORE[q.slice(1)] : +q > 1 ? ' ' + q : ''); }).join(', ') + (m[2] ? /^[A-Zab]/.test(cw(m[2])) && !/^a |^an |^exactly/.test(cw(m[2])) ? ' while ' + cw(m[2]) : ' if ' + cw(m[2]) : '');
  }
  // 'stun e' is a spell, 'stun ready me' is a trigger
  const isTarget = t => { if (/^[\[{?]/.test(t)) return false; const [a, b] = t.split(/[\s;]+/); return /^\d+$/.test(a) || TARGETS(a) && !(b && (/^-?\d/.test(b) || N[b])); };
  function part(f, t) {
    t = t.trim(); let m;
    if (t === '-') { f.f.nil = 1; return; } if (t === '!') { f.f.dead = 1; return; } if (t === 'js') return; if (t === 'uniq') { f.spell.uniq = 1; return; }
    if ((m = /^(open|occ|ex|angel|mech|many|banish|sure|onlyC|mv)$/.exec(t))) { f.f[t] = 1; const q = { open: 'May be played to an open battlefield', occ: 'May be played to an occupied enemy battlefield', ex: 'Enters exhausted' }[t]; if (q) f.tx.push(q); return; }
    if ((m = /^ward (\w+)$/.exec(t))) { f.f.ward = +m[1] || m[1]; f.tx.push('Can’t be chosen by enemy spells and abilities'); return; }
    if ((m = /^note (.+)$/.exec(t))) { f.tx.push(m[1]); return; }
    if ((m = /^er(?:\s+\[([^\]]+)\])?$/.exec(t))) { f.er.push({ if: m[1] ? m[1].split(',').map(IFS) : null }); f.tx.push('Enters ready' + (m[1] ? ' if ' + cw(m[1]) : '')); return; }
    if ((m = /^st (.+)$/.exec(t))) { f.tx.push('Has ' + stats(m[1], f.st)); return; }
    if ((m = /^aura (\S+) (.+)$/.exec(t))) { const S = E.sel(m[1]); f.tx.push(cap(words(m[1], 1)) + ' have ' + stats(m[2], f.aura, S)); return; }
    if ((m = /^cost (\S+)(?: p(\S+))?(?:\s+\[([^\]]+)\])?$/.exec(t))) { const q = N[m[1]] || +m[1]; f.cost.push({ n: q, p: m[2] ? N[m[2]] || +m[2] : 0, if: m[3] ? m[3].split(',').map(IFS) : null }); f.tx.push(N[m[1]] ? 'Costs less: ' + LESS[m[1]] : 'Costs ' + m[1] + ' less' + (+m[2] ? ' and ' + m[2] + ' Power less' : '') + (m[3] ? ' if ' + cw(m[3]) : '')); return; }
    if ((m = /^kick (\w+)((?: -?\w+)*)(?:\s+\[([^\]]+)\])?$/.exec(t))) { const o = { C: cost(m[1]) }; for (const x of m[2].trim().split(' ')) { if (/^-\d/.test(x)) o.red = -x; if (x === 'ready') o.ready = 1; if (x === 'free') o.free = 1; if (x === 'nm') o.nm = 1; } if (m[3]) o.if = m[3].split(',').map(IFS); f.kick = o; f.tx.push('You may pay extra (' + E.costText(o.C) + ')' + (o.red ? ' to have it cost ' + o.red + ' less' : o.ready ? ' to have it enter ready' + (o.nm ? ', but it can’t move this turn' : '') : o.free ? ' to play it for free' : '')); return; }
    if ((m = /^must (\w+)$/.exec(t))) { f.must = cost(m[1]); f.tx.push('To play it, ' + E.costText(f.must)); return; }
    if ((m = /^eq (\w+)(?: or (\w+))?$/.exec(t))) { f.eq = cost(m[1]); if (m[2]) f.eq2 = cost(m[2]); return; }
    if ((m = /^rep (\w+)$/.exec(t))) { f.rep = cost(m[1]); f.tx.push('Repeat: ' + E.costText(f.rep)); return; }
    if ((m = /^flow (\w+)$/.exec(t))) { f.flow = cost(m[1]); f.tx.push('Can be played from your trash for ' + E.costText(f.flow)); return; }
    if ((m = /^empower (\w+?)(?: max(\d))?(?: red (\w+))?(?:\s+\[([^\]]+)\])?$/.exec(t))) { const A = body('empme'); A.cost = cost(m[1]); A.max = +m[2] || 1; if (m[3]) { A.red = N[m[3]] || (m[4] ? (s, c) => IF[m[4]](s, c) ? +m[3] : 0 : +m[3]); } A.x = 'Empower: ' + E.costText(A.cost) + (m[3] === 'ru' ? ', 1 less for each rune you have' : m[3] ? ', ' + m[3] + ' less if ' + cw(m[4]) : ''); f.act.push(A); f.tx.push(A.x); return; }
    if ((m = /^(act|actA|actR|add) (\w+)((?: \w+)*)(?:\s+\[([^\]]+)\])?\s*:\s*(.+)$/.exec(t))) {
      const A = body(m[5]); A.cost = cost(m[2]); A.sp = { act: '', actA: 'A', actR: 'R', add: 'R' }[m[1]]; if (m[1] === 'add') { A.now = 1; A.gain = 1; } for (const x of m[3].trim().split(' ')) { if (x === 'once') A.once = 1; if (x === 'mask') A.mask = 1; if (x === 'A') A.sp = 'A'; if (x === 'main') A.sp = ''; if (x === 'keep') A.gain = 0; if (x === 'gear') A.dk = 'g'; if (x === 'spell') A.dk = 's'; }
      if (m[4]) A.if = (A.if || []).concat(m[4].split(',').map(IFS)); A.x = cap(E.costText(A.cost)) + ': ' + (m[4] ? CT[m[4]] : '') + A.x; f.act.push(A); f.tx.push(A.x); return;
    }
    if ((m = /^(\w+)\s+(.+)$/.exec(t)) && EV.includes(m[1]) && !((V[m[1]] || W[m[1]]) && isTarget(m[2]))) { const A = body(m[2]); A.ev = m[1]; if (/(^|[\s;])(me)([\s;]|$)/.test(m[2]) && !['die', 'dme'].includes(m[1])) A.me = 1; if (/^(e|p|se) /.test(m[2]) || /^(ae|ap) /.test(m[2])) A.now = 1; f.on.push(A); f.tx.push((EN[m[1]] || 'Then') + ': ' + A.x); return; }
    if (t.startsWith('wear ')) { f.wear = f.wear || blank(); part(f.wear, t.slice(5)); f.tx.push('The equipped unit: ' + f.wear.tx.pop()); return; }
    f.spell = body(t); f.tx.push(cap(f.spell.x));
  }
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const line = (key, txt) => { const f = FX[key] = FX[key] || blank(); for (const p of txt.split('||')) try { part(f, p); } catch (e) { throw new Error(key + ': ' + e.message); } return f; };
  const DEFINE = txt => txt.trim().split('\n').forEach(l => { l = l.trim(); if (!l || l.startsWith('//')) return; const i = l.indexOf('|'); try { line(l.slice(0, i).trim(), l.slice(i + 1)); } catch (e) { E.errs.push(e.message); } });
  // A hand-written ability
  const tgs = l => l.map(t => { const q = /^([^@?=]+)(@?)(\?)?(=)?/.exec(t); return { S: E.sel(q[1]), rel: q[2] ? 1 : 0, opt: q[3] ? 1 : 0, re: q[4] ? 1 : 0, to: 0 }; });
  const J = (key, ev, o) => { const f = FX[key] = FX[key] || blank(), A = { may: 0, sp: '', cl: [], ...o, tg: tgs(o.tg || []), ev }; if (ev === 'spell!') f.spell = A; else if (ev === 'act') { A.cost = cost(o.cost); f.act.push(A); } else f.on.push(A); f.tx.push((EN[ev] ? EN[ev] + ': ' : ev === 'act' ? cap(E.costText(A.cost)) + ': ' : '') + (EN[ev] || ev === 'act' ? A.x : cap(A.x))); };
  Engine.DEFINE = DEFINE; Engine.J = J; Engine.line = line; Engine.part = part; Engine.costOf = cost;

  // Keyword triggers
  J('*', 'disarmed', { x: 'Disarm: give an enemy unit here less Might this turn', opts: (s, c) => foes(s, c).filter(u => E.pool(s, E.sel('eh'), c).includes('u' + u.i)).map(u => ['u' + u.i]), go: (s, c, u) => E.sink(s, u, c.n || 1) }); E.KWT.disarm = 0;
  J('*', 'equipped', { x: 'Equip', tg: ['m'], go: (s, c, u) => E.attach(s, byId(s, c.u), u) }); E.KWT.equip = 1;
  J('*', 'armed', { x: 'Weaponmaster: attach an Equipment you control for less', me: 1, may: 1, dyn: 1, tg: ['mg'], go: (s, c, g) => E.attach(s, g, srcU(s, c)) }); E.KWT.wm = 2;

  // ---------- the cards ----------
  DEFINE(`
enforcer|play disc 1
hopeful|cost 2 [pl]
duo|play [legion] m 2 m
vayne|er [foebf]
farron|aura mh assault
vi|act J1: m 1 me
wurm|note Your other units enter ready
trynd|conq [xs5] pt 1
cleave|kw assault3 m
ray|dmg 3 eb
seeker|dmg 4 eb; draw 1
disint|dmg 3 eb
fstar|dmg 3 e; dmg 3 e=
excited|disc 1; dmg dc eb
mate|play ready mo:x
rookie|play buff mo:nb
corsair|atk dmg 1 eh
dune|atk [frh] m 2 me
warwick|er || atk kill *eh:dm
anivia|atk dmg 3 *eh
bully|st gank [b]
kinkou|play buff mo:nb^2
challenge|fight m e
primal|m 7 m
flurry|dmg 1 *ab
wallop|kick B free || ready m:x
confront|flag er; draw 1
barrage|dmg 2 *e:cmb
kayn|mv
yasuo|mv || move [m3] pt 1
deckhand|open
scout|open
mf|open
dancer|mbf m 1 mo
marauder|play base ab
jinx|disc ready me; m 1 me
ride|go m la; ready $1
gust|bounce ab:m3
rebuke|bounce ab
bearer|play stun e
wielder|st m2 [solo]
taric|aura mh shield
charm|go e la
engarde|m eng m
discipline|m 2 m; draw 1
prison|stun e
lbreath|ready m; dmg mt1 eb
fae|play lo 2 e
yordle|play draw 1
student|spell m 1 me
rex|play dmg 6 eb
watcher|play lo 3 *e
smother|play tok sprite 1 here r
smoke|lo 4 e
stupefy|lo 1 e; draw 1
comet|dmg 6 eb
captain|play [legion] tok recruit 2 here
drummer|mbf tok recruit 1 here
leona|atk stun eh
chief|play pick e; [t1s] kill $1; [t1ns] stun $1 ~stun an enemy unit, or kill it if it’s already stunned
darius|aura mh m1 || play [legion] ready me
seekerg|play [legion] buff me
b2b|m 2 m^2
blade|kill eb
vengeance|kill e
ahri|ad lo 2 eh
ram|cost pl
cadet|kick 1f || play [kick] dmg 2 eb
corrupt|mbf disc 1 || win draw 1
dauntless|occ
drakehound|er
faeporter|mbf ?h come mw
fiora|ad [duel] dblw me
frostcub|kick m || play [kick] m -2 e
gemjam|play kw gank m
harpoon|mfrom m 2 me
lucian|atk dmg as eh
sandshifter|play kill e:m3
seamonkey|kick 1 || play [kick] buff me
sivir|st m2,gank [pw2]
ramhound|st m1 [mate]
undertitan|play m 2 *mo
xinzhao|er [base2]
draven|win [nodv] flag dv; pt 1
windsinger|play ? bounce aob:m3
simian|buffed ready me
odds|m odds mb
defiant|m 2 m; m -2 e
hunt|ready *m
punch|m 5 m
rally|flag ral; draw 1
garenc|aura mh m1
yihoned|er
tibbers|play dmg 3 *ab
attendant|er
power|kill eb
spark|dmg 8 e
firestorm|pick lf; dmg 3 *e@
flash|base mb^2
gduel|m 3 m; fight $1 e
incinerate|dmg 2 eb
decisive|m 2 *m
kingpin|er || act T: m 3 m
pigeons|st m2 [atk,mate]
crescentg|kick h ready [sp]
challenger|move ? shove eh:wk ~you may move a weaker enemy unit here to the other battlefield
faefolk|mbf ? come ew
vox|conq m 8 m
pairofant|er [died]
neophyte|st m4 [big4]
revna|spell [spent4] ready me
monch|er [fst] || cost 2 [fst]
sinister|atk ?1 base eh
centaur|udie m 2 me
vihot|act 2f: dbl me
vexm|stun [away] ? chase me ~you may move her to that unit’s battlefield
yuumi|ad m 3 mh; kw tank $1
moonlight|m -10 e
crescent|dmg 4 eb; dmg 1 *e-@
heroic|m 1 mb; stun eb@
isolate|base eb
soul|kill eb:m3
vaultb|kw assault2,gank m
voida|go m la; go e la
starx|bounce m; bounce e
clash|fight a e
wolfamb|empower 3b || st m3 [emp]
ambessa|empower 1oo || st assault2 [emp] || atk [emp] kill eh:wk
reaper|atk ?f kw assault2 me
brutal|empower 3 || st m2,gank [emp]
lifeblade|empower 2 || st m1,gank [emp]
kayle|empower 3 max3 || st m=e2 || st gank [e3]
sunhawk|empower 2 || st m1,deflect2 [emp]
shadowf|empower 2f || st assault3 [emp]
punching|empower D || st m1 [emp]
steelpaws|empower 7 || st m7 [emp]
escaped|empower K || st m2 [emp]
akalis|mbf m 2 me || ward calm
clouddrake|play draw 1
hungry|act o once [ch]: ready me; m 1 me
twilight|atk ready mo:x
fretful|rdy m 2 me
gangplank|-
jayce|rdy {kw assault2 me | kw gank me}
renb|act 1: m 1 me || st gank [emp]
renr|atk [r4] dmg 2 *eh
oceand|open || play ? bounce ao:nd
witness|after [ne] emp me || st m2 [emp]
reluctant|uplay m 2 me
musicians|play m 3 m
masa|kick o || play [kick] stun eb
roar|m 2 m; [t1e] m 2 $1 ~give a unit +2 Might this turn, or +4 if it’s Empowered
mesmerize|{bounce m | m -2 e}
rampage|kick b || pick m; [kick] m 2 $1; fight $1 e
ruthless|kick D || dmg 3/5 eb
shock|cost 2 [anyemp] || dmg 4 eb
bloodscent|cost cq2
negotiator|play draw 1
ekkoi|must V
warscout|play m 2 m
herald|play bm 5 m
lulu|move ? bm 4 ao
riptide|play m -3 e
ferryman|play [bf] ? base mh
wrath|er
graves|ad dmg mt *eh
sett|st m=sb
jarvan|atk ? come mw
firebrand|er || play ready *e
avian|act T: pick m; [t1b] m 2 $1; [t1nb] buff $1 ~buff a unit, or give it +2 Might this turn if it’s already buffed
tusker|move ? dmg sh eb
brawl|as mt1 m
cataclysm|go m le
highnote|sink exh e
kiburst|must E || stun e
parallel|bounce m; dmg 5 eb
caress|flag lc
realm|m -2 e; m 2 m; fight $1 $2
ntofo|kw shield2 m; dmg sh1 e
teemo|play m 3 me
emberm|hplay m 2 me
marai|play [bf] dmg 2 eh
pyke|kick f || play [kick] ready me; m 2 me
kennen|play ?2 stun e || atk ?2 stun e || st m2 [sth]
elnuk|play m 3 mo; [hid] ban me
companion|-
block|kw shield3,tank m
backoff|stun e; [nohid] draw 1
facebreaker|stun mb; stun eb@
spritecall|tok sprite 1 lz r
united|buff m; flag su
wages|dmg 3 eb
storm|dmg storm eb
bushwhack|flag er
sprite|-
#menace|aura m:mech shield
#monk|act 1T: buff m:nb
#bounty|act T: kw gank m:ng
#noxus|add T [pl]: e 1
#scorn|add T [sd]: se 1
#dawn|stun buff m:nb
#arcane|act 1T: tok recruit 1 lz
#pridestalk|uplay m 1 m
#piltover|conqY [xs3] ?T ready m:x
#ripper|act 1T: bounce mb
#matriarch|act UTa: ready m:x
#soulr|act UT: m -2 eb
#nazumah|act 1T: ks m
#fox|foxed lo 1 it
@warcamp|aura ahh m1
@hillock|aura ahh gank
@bar|-
@warrens|conq disc 1; draw 1
@sigil|conq ask sigil
@hall|conq ?1 lready
@ahall|spell ? m 1 mhh
@temple|aura ahh:tank m1
@amphi|aura ahh:champ m1
@hideout|conq flag fa
@fort|def shc 2 mhh ~give a defender Shield 2 this combat
@durand|def tankc mhh ~give a defender Tank this combat

// ===== Origins =====
brazenbuccaneer|kick D -2
flamechompers|dme ?f cast z=tr free=1 fit=tu only=flamechompers must ~you may pay 1 Fury to play it
skysplitter|dmg 5 eb || cost hm
ironballista|ex || act T: dmg 2 eb
noxussaboteur|note The opponent’s Hidden cards can’t be played from its battlefield
ragingsoul|st assault,gank [dc]
scrapyardchampion|play [legion] disc 2; draw 2
arise|arise lz ~play a 2 Might Sand Soldier for each Equipment you control. Two of them enter ready
armedassailant|-
inferna|-
poutyporo|-
mysticporo|-
mountaindrake|-
soulspinner|-
wildclawspell|-
jaycemanofprogress|play ?G cast z=hand free=e fit=tg e=7 ~you may kill a friendly gear to play a gear costing 7 or less from your hand without paying its Energy
sundisc|act T [pl]: flag nr ~your next unit this turn enters ready
thermobeam|kill *g
unlicensedarmory|act DT: savef m ~the next time a friendly unit would die this turn, you may pay 1 Fury to recall it exhausted
blindfury|-
dariustrifarian|cplay [sec] m 2 me; ready me
dravenshowboat|st m=pts
jinxdemolitionist|play disc 2
ragingfirebrand|play flag ns 5 ~your next spell this turn costs 5 less
ravenborntome|act T: flag bd ~your next spell this turn deals 1 more damage
immortalphoenix|Tskill ?1f cast z=tr free=1 fit=tu only=immortalphoenix must ~you may pay 1 Energy and 1 Fury to play it from your trash
kadregrintheinfernal|play draw myn
kaisasurvivor|conq draw 1
sealofrage|add T: p f
clockworkkeeper|kick c || play [kick] draw 1
defy|ctr k4
findyourcenter|cost 2 [foe3] || draw 1; chan 1
meditation|kick E || draw 1
adaptatron|conq ? kill g; buff me
eclipseherald|stun ready me; m 1 me
maskofforesight|falone m 1 it
poroherder|play [poro] buff me; draw 1
reinforce|-
spiritsrefuge|play buff m:nb || aura m:b deflect
windwall|ctr k
ahrialluring|-
blitzcrankimpassive|play [bf] ? come ew
caitlynpatrolling|act T [bf]: dmg mt eb
laststand|dbl m; tm $1
mageseekerwarden|note While at a battlefield, enemy units can only be played to base and can’t be readied by spells and abilities
partyfavors|ask favor opp ~the opponent chooses whether you draw 1 or channel 1 exhausted rune
solarishrine|-
sonaharmonious|-
tastyfaefolk|die chan 2; draw 1
yasuoremorseful|atk dmg mt eh
leesinascetic|many || act T: buff me
leonazealot|er [foe3] || note Stunned enemy units here have -8 Might (minimum 1)
sealoffocus|add T: p c
whiteflameprotector|play m 8 m
consultthepast|draw 2
orbofregret|act T: lo 1 e
pitcrew|gplay ready me
watchfulsentry|die draw 1
energyconduit|add T: e 1
garbagegrabber|-
gemcraftseer|-
mushroompouch|-
portalrescue|blinkB m
retreat|bounce m; chan 1
singularity|dmg 6 e^2
avaachiever|atk ?m ava ~you may pay 1 Mind to play a card with Hidden from your hand here for free
drmundoexpert|st m=trash
heimerdingerinventor|note Has every exhaust ability of your legend, units and gear
kaisaevolutionary|conq ? cast z=tr free=e fit=ts epts gone=1 ~you may play a spell from your trash that costs less Energy than your points, without paying Energy
malzaharfanatic|add ZT A keep: p a 2 ~gain 2 Power
progressday|draw 4
promisingfuture|-
viktorinnovator|cplay [ot] tok recruit 1 base
wraithofechoes|-
sealofinsight|add T: p m
teemostrategist|-
timewarp|-
uncheckedpower|exh *m; dmg 12 *ab
arenabar|act T: buff m:x
mobilize|chan 1
stormclawursine|play chan 1
catalystofaeons|chan 2
cithriaofcloudfield|uplay buff me
heraldofscales|note Your Dragons cost 2 less Energy (minimum 1)
pirateshaven|rdyU m 1 it
spoilsofwar|cost 2 [ed] || draw 2
unyieldingspirit|flag nd ~prevent all spell and ability damage this turn
wildclawshaman|play ?B buff me; ready me
carnivoroussnapvine|play pick eb; fight me $1
leesincentered|aura mh:b m2
mistfall|buffs ?bT ready it
qiyanavictorious|conq {draw 1 | chan 1}
sabotage|-
udyrwildman|act Q mask: {dmg 2 eb | stun eb | ready me | kw gank me}
volibearimposing|-
deadbloompredator|occ
missfortunecaptain|mv
sealofstrength|add T: p b
settbrawler|play buff me || conq buff me || act Q: m 4 me
cemeteryattendant|play hand tu
morbidreturn|hand tu
undercoveragent|die disc 2; draw 2
acceptablelosses|ask sacg; ask sacg opp ~each player kills one of their gear
fadingmemories|tm ab
packofwonders|act T: bounce mugo
thesyren|act 1T: base mb
travelingmerchant|move disc 1; draw 1
treasuretrove|act hTS: nothing ~nothing else || die draw 1; chan 1
whirlwind|ask wind opp; ask wind ~the opponent, then you, may return a unit to its owner’s hand
zaunitebouncer|play bounce aob
kogmawcaustic|die dmg 4 *ahh ~deal 4 to all units here
mindsplitter|-
soulgorger|play ? cast z=tr free=e fit=tu ~you may play a unit from your trash without paying its Energy
theharrowing|cast z=tr free=e fit=tu ~play a unit from your trash without paying its Energy
twistedfategambler|-
inverttimelines|disc 9; draw 4
possession|steal eb
sealofdiscord|add T: p h
calltoglory|kick B free || m 3 m
cruelpatron|must K
culltheweak|ask sac; ask sac opp ~each player kills one of their units
faithfulmanufactor|play tok recruit 1 here
forgeofthefuture|play tok recruit 1 base
soaringscout|die chan 1
imperialdecree|flag id ~any unit that takes damage this turn dies
peakguardian|play buff me; [bf] buff *mh
salvage|kill g?; draw 1
spectralmatron|play ? cast z=tr free=1 fit=tu e=3 p=1 ~you may play a unit costing 3 or less from your trash for free
symbolofthesolari|note If a combat you attack in ends in a tie, all units are recalled
vanguardhelm|udie [itb] buff mo:nb
albusferros|play ?B chan 1
fioravictorious|st deflect,gank,shield [my]
grandstrategem|m 5 *m
harnesseddragon|play kill e
karmachanneler|recy buff m:nb
karthuseternal|note Your Deathknell effects happen an extra time
kingsedict|ask sac opp ~the opponent chooses one of their units. Kill it
machineevangel|die tok recruit 3 base
shenkinkou|note Can be played any time, like a Reaction
divinejudgment|!
sealofunity|add T: p o
viktorleader|udie [itnr] tok recruit 1 base
icathianrain|dmg 2 e#6
#relentlessstorm|uplay [itmy] ?T chan 1
supermegadeathrocket|dmg 5 e
noxianguillotine|pick e; [legion] kill $1; [nolegion] kd $1 ~if you’ve played another card this turn, kill a unit. Otherwise, any damage kills it this turn
zenithblade|js
#swiftscout|act 1T: bounce m:teemo
guerillawarfare|hand th^2
showstopper|buff mz; go $1 lb
@bandletree|-
@hallowedtomb|-
@monasteryofhirana|conq ?B draw 1
@navorifightingpit|-
@reckonersarena|-
@startippedpeak|-
@thecandlelitsanctum|-
@thegrandplaza|-
anniefiery|note Your spells and abilities deal 1 more damage
masteryimeditative|st m4 [r8]
luxilluminated|spell [c5] m 3 me
anniestubborn|play hand ts
luxcrownguard|add T: es 2
recruitthevanguard|tok recruit 4 lz
highlander|save m
#theboss|conqY lready ~ready this || note When a buffed unit of yours would die, you may pay 1 Power and exhaust this to spend its buff and recall it instead

// ===== Spiritforged =====
gold|add TS: p a; [baron] e 1 ~gain 1 Power
bloodrush|kw assault2 m
detonate|kill g
sentineladept|-
voiddrone|note Costs 2 less Energy from anywhere but your hand
angleshot|js
minotaurreckoner|note Units can’t move to base
perchedgrimwyrm|onlyC || note Can only be played to a battlefield you conquered this turn
voidhatchling|-
assemblyrig|act 1fHT: tok mechtoken 1 base
ferrousforerunner|die tok mechtoken 2 base
piercinglight|dmg 2 eb; dmg 2 e?
rellmagnetic|atk ? cast z=hand free=1 fit=teq e=2 on=me ~you may play an Equipment costing 2 or less from hand for free, attached to her
rengarpouncing|note Can be played to a battlefield you’re attacking
rumblehotheaded|aura m:mech assault || !
dunebreaker|er [hand2]
reksaibreacher|note Units played from anywhere but a hand have Accelerate
desertscall|tok sand 1 lz
disarmingrake|play ? kill g
feralstrength|m 2 m
guardianofthepassage|-
lonelyporo|die [soloD] draw 1
royalentourage|play lready
thwonk|stun e:atk
apprenticesmith|-
emperorsdivide|base mb^4
legionquartermaster|must R
notsofast|ctr ka
porosnax|play draw 1 || act 1cTS: draw 1
heartofdarkice|act T: m 3 m
jaxunmatched|note Equipment in your hand has Quick-Draw
needlesslylargeyordle|-
ireliafervent|chosen m 1 me || rdy m 1 me
ornnblacksmith|-
svellsongur|!
tiannacrownguard|note While at a battlefield, the opponent can’t score
aspiringengineer|play hand tg
bubblebot|play ready mo:mech
chemtechcask|spell [ot] ?T gold 1
forecaster|-
frigidtouch|m -2 e
gearhead|note Equipment on it gives double its base Might bonus
plunderingporo|conq gold 1
breakneckmech|er [mech] || aura m:mech deflect,gank
dropboarder|play [g2] ready me
pickpocket|play ? kill g:e1; gold 1
prizeofprogress|gact m 1 me
productionsurge|cost 2 [mech] || tok mechtoken 1 base; draw 1
rocketbarrage|{dmg 4 ez | kill g}
temporalportal|act aT: flag rp ~your next spell this turn has Repeat for its own cost
bellowsbreath|dmg 1 e; dmg 1 e@?^2
cardsharp|play gold 1
hextechanomaly|act aT: e 1 || act aaT: e 2 || act aaaT: e 3
ornnforgegod|st m=gear
premonition|draw 3
renataglascmastermind|act 1m [bf]: draw 1 || act 4mmmmT [bf]: pt 1
rumblescrapper|aura m:mech m1
buhrucaptain|play {buff me | draw 1}
combatchef|-
direwing|er [dragon]
veteranporo|-
yordleexplorer|cplay [pc2] draw 1
faedragon|play buff m:nb^4
jaullfish|cost myn2
petricitemonument|aura m deflect
ruinrunner|ward 1
showofstrength|draw myn
strikedown|pick m:eq; dmg mt1 e; detach1 $1
akshanmischievous|kick bb
heretohelp|cast z=hand fit=tu red=3 lm ~you may play a unit from hand to a battlefield you control for 3 less
lucianmerciless|conq [nolm] flag lm; ready me
marchingorders|fight m eb
ancienthenge|act 1T: p a || act 2T: p a 2 || act 3T: p a 3
jaxunrelenting|attach ?1 draw 1
sivirambitious|conq [xs5] ? dmg xs e
blackmarketbroker|hplay gold 1
loyalpup|-
masterbingwen|-
overzealousfan|def ?S base eh:atk
temptation|js
treasurehunter|move gold 1
beastbelow|play bounce mo; bounce e
factoryrecall|bounce g
hardbargain|pick k; more ~counter a spell unless its controller pays 2 Energy
fizztrickster|play ? cast z=tr free=e fit=ts e=3 gone=1 ~you may play a spell costing 3 or less from your trash without paying its Energy
ireliagraceful|note Your spells that choose her cost 1 less Energy
jaemedarda|-
spiritwheel|choose ?1T draw 1
vexcheerless|note While she’s in combat, your spells cost 1 Energy and 1 Power less (minimum 1) and enemy spells cost that much more
downwell|bounce *a; bounce *g
ezrealprodigy|play disc 1; draw 2
bondsofstrength|m 1 m^2
eminentbenefactor|-
guards|kick o || guards lz ~play a 2 Might Sand Soldier. If you paid, ready it
honestbroker|die gold 1
royalguard|play tok sand 1 here
zaunpunk|kick G || play [kick] kill g
bloodmoney|pick ab:m2; kill $1; [t1foe] gold 1; [t1mine] gold 2 ~kill a unit at a battlefield with 2 Might or less. Play 1 Gold if it was an enemy, or 2 if it was yours
dragunder|kill eb
glascmixologist|die ? cast z=tr free=1 fit=tu e=3 p=1 ~you may play a unit costing 3 or less from your trash for free
unsunghero|die [wasmy] draw 2
vanguardarmory|act T: tok recruit 3 lz
altarofmemories|-
reksaiswarmqueen|-
renataglascindustrialist|note Your tokens enter ready
sorakawanderer|note A weaker friendly unit here that would die is recalled exhausted instead
trovegolem|play gold 4
azirsovereign|atk ? come mw:tok; come mw:tok?; come mw:tok?
corinaveraza|mbf tok recruit 3 here
fioraworthy|mightyU ?o ready it
dangerzone|m 1 *m:mech
#purifier|aura m:eq assault
#voidburrower|-
voidrush|-
#firebelowthemountain|add T: p g
#grandmasteratarms|-
counterstrike|prev 99 m; draw 1
#bladedancer|choose ?aT ready it || conqY ?1 lready
#emperorofthesands|act 1T [eqp]: tok sand 1 base
#prodigalexplorer|actR T [ch2]: draw 1
arcaneshift|banish || blinkB m; dmg 3 eb
#chembaroness|-
hostiletakeover|takeover eb ~take control of an enemy unit at a battlefield and ready it, this turn
#battlemistress|rrune ?T gold 1 || edie lready
#grandduelist|mightyU ?T chan 1
riposte|ctr k might m ~counter a spell. A friendly unit gets +1 Might this turn for each Energy that spell costs
@forgeofthefluft|-
@forgottenmonument|-
@maraispire|note While you control this, your Repeat costs are 1 Energy less
@minefield|-
@ornnsforge|note While you control this, your first gear each turn costs 1 Energy less
@powernexus|-
@ravenbloomconservatory|-
@seatofpower|conq draw 1
@sunkentemple|conq ?1 draw 1
@thepapertree|-
@treasurehoard|conq ?1 gold 1
@veiledtemple|conq ? ready mg:x

// ===== Unleashed =====
bird|-
smite|dmg 3 eb; bz $1
upstagecomedy|ready m:x
freshbeans|-
lordbroadmane|play kw assault *mh
lotustrap|dd e ~double all damage dealt to a unit this turn
monsterharpoon|pick eb; [down] dmg 4 $1; [nodown] dmg 2 $1 ~deal 2 to a unit at a battlefield, or 4 if you control a facedown card
rightofconquest|draw 1
scorchclaw|st m1 [lv3] || er [lv3]
squareup|kw assault4 m
yetibrawler|conq [xs3] gold 2
dancinggrenade|!
grimapothecary|play ? bounce mob
jhinmurderousartist|move e 1; p a
katarinareckless|hplay dmg 2 e
undyinglegion|note You may play it from your trash for 3 Energy and 1 Fury if you’ve played another card this turn
xerathfreed|act fT [bf]: dmg 3 e
redbrambleback|conq buff m:nb || note Your conquer effects here happen an extra time
combatexperience|pick m; [lv6] m 3 $1; [nolv6] m 1 $1 ~give a unit +1 Might this turn, or +3 with 6 XP
doubletrouble|-
friskyhunter|play tok bird 1 here
heraldofspring|play xp 2
shadowwatcher|-
skywardstrike|go e la; [lv6] stun $1
wujuapprentice|play [lv6] draw 1
allayeageradmirer|aura mh deflect [bf]
enthusiasticpromoter|-
flurryoffeathers|{ctr k | tok bird 4 lz}
forgottensignpost|js
friendship|m pets m
mosstomper|st m1,deflect [lv3]
trevorsnoozebottom|-
honeyfruit|ex || add T: p a; [lv6] e 1
iascylla|-
ivernnurturer|-
namiheadstrong|kick c || play [kick] stun e
scuttlecrab|play draw 1 || die xp 1
tricksytentacles|-
lilliaprotectorofdreams|tplay m 1 me || aura m:tok tank
masteryiunstoppable|cost 2 p1 [lv3] || cost 2 p1 [lv6] || cost 2 p1 [lv11] || ward 16
vilemaw|note Weaker enemy units here deal no combat damage
downstagedramatics|draw 1
dramaticvisionary|-
eclipse|m -4 e
fateweaver|-
icevalearcher|atk ?1 m -1 eh
ruinedrex|die dmg 4 e
spriteburst|tok sprite 2 lz r
turntodust|-
chakramdancer|play kw shield *mh
deadlyflourish|dmg 3 e
frigidjewel|-
gustwalker|st m1,gank [lv3]
petalpixie|st m=tmh
soulshepherd|aura m:tok m1
spritefountain|play tok sprite 1 base r || die tok sprite 1 base r
dianalunari|-
hweibroodingpainter|move draw 1; disc 1; hwei ~draw 1, then discard 1. A gear readies 2 runes, a unit gives him +3 Might
keeperofmasks|play twins ~play two copies of itself here
lilliafaefawn|move tok sprite 1 from
spritequeen|play tok sprite 1 base r
sumpworksmap|-
zileantimemage|note Once each turn, a token unit you play brings a copy
bluesentinel|-
gutterpalace|act DT: tok bird 1 lz
jhinmeticulouskiller|cost 4 p0 [big4]
leblanceverywhereatonce|-
concentrate|cost 2 [lv6] || cost 2 [lv11] || draw 2
demaciandiplomat|play xp 1
dragonsoulsage|add T keep: e 1
gemhandhunter|st m1 [lv6]
grimresolve|m 3 m
kinkouinitiate|play [someS] draw 1
targonianvisionary|st m4 [lv11]
voraciousgromp|-
calltobattle|go m lm; lureT ~move a unit you control to a battlefield you control. Then the opponent moves one of theirs there
crowdfavorite|act X2: buff me
disposalorder|draw 1
gentlegemdragon|play wake 2 || uplay [itdragon] wake 2
repulse|ctr ka
wilynewtfish|st m1,gank [xp]
bloodrose|act X3T: ready m:x || uplay ?1 xp 1
determinedsentry|note Can’t move to base
masteryitempered|st deflect,gank [lv6]
nidaleecatform|win draw 1
nilahjoyfulascetic|move xp 1
poppyparagon|play [foe3] ready me; xp 3
arachnoidhorror|note You can play units to a battlefield where an enemy unit is alone
elderdragon|play dmg 1 *e || note Any damage from you kills enemy units
khazixevolvinghunter|atk ?X3 dmg mt eh
rengartrophyhunter|occ
bewitchingspirit|play {disc 1 | odisc}
evershadestalker|play disc 1; draw 1
lunarboon|disc 1; draw 2
megatusk|act X3: kw gank *mhh
misterroot|mbf xp 2
vicioussnapjaws|udie xp 1
walkingroost|play obird ~the opponent plays a 1 Might Bird with Deflect to their base
abandon|ctr k hand
anglerbeast|play bounce *a:m2
blastcone|play ? go e la || emove ?T stun it
existentialdread|pick e:atk; [t1s] bounce $1; [t1ns] stun $1 ~stun an attacking enemy unit, or return it to hand if it’s already stunned
insightfulinvestigator|-
scryersbloom|ex || act 1TS: draw 1; xp 1
thelist|-
boneskewer|!
conscription|kick X5
heedlessresurrection|must K || cast z=tr free=1 fit=tu ewas ~play a unit from your trash that costs no more than the killed one, for free
khazixmutatinghorror|ad [ealone] m 2 me; xp 2
madulithegatekeeper|js
pykereturned|edie [bf,nopyk] flag pyk; gold 1
syndratranscendent|note While in a showdown, your spells have Repeat for 2 Energy and 1 Chaos
baronnashor|!
cursedsarcophagus|!
diananolongerhuman|spell m 2 me
vexapathetic|oplay [bf] stun it; nm it
bandlesoldier|er [lv3]
blackrosedignitary|die chan 1
carriondredger|die tok bird 1 base
loyalporo|die [team] draw 1
scrutinizingsergeant|play xp units
shepherdsheirloom|play xp 1
ultrasoftporo|act T [bf]: tok bird 2 lz
diviningshells|actA TS: m 2 m ~give a unit +2 Might this turn
enthrallingprotector|act X2: buff me
mageseekerinvestigator|note Moving several units to its battlefield costs the opponent 1 Power for each extra unit
safetyinspector|kick X3 || play [nokick] ask sac; ask sac opp ~each player kills one of their units (not you, if you paid)
shadowscall|tm m:ntm; draw 2
stalkingwolf|must P
starhound|play hand tpet
undyingloyalty|cast z=tr free=1 fit=tu e=2 p=1 ~play a unit costing 2 or less from your trash for free || cost 2 [petT]
ashefocused|-
atakhan|atk ask sach opp ~the defender kills one of their units here
leblancfragmented|die draw 1
sacrifice|must Y || draw 2; chan 1
shardofundoing|-
tacticalretreat|save m
vipeacekeeper|atk stun eh
ivernfriendtoall|conq [all4] pt 1
poppydefenderofthemeek|kick X3 -3
riftherald|die ? cast z=hand free=e fit=tu l=base ~you may play a unit from hand to base without paying its Energy
theruination|kill *a
#virtuoso|-
curtaincall|{draw 1 | dmg 2 eb | dmg 3 ez | m -4 eb} || rep 1 || uniq
thrillofthehunt|js
deathfrombelow|pick eb; kill $1; [t1m3] cast z=tr free=1 fit=ts only=deathfrombelow add=a ~kill a unit at a battlefield. If it had 3 Might or less, you may play this again from your trash for 1 Power
liltinglullaby|ctr k mute
shadow|er [bfland] || act 1aT A: stun eh:atk
#greenfather|-
daisy|er || cost pets || atk [all4] stun eh
moonfall|js
#deceiver|-
mirrorimage|mirror a ~play a ready copy of a unit to your base
#voidreaver|winY xp 1 || act X1T: buff m:nb || act X2T: base mb:x
#keeperofthehammer|act X3T: draw 1
keepersverdict|ban eb
@altarofblood|note A unit that would die in combat here can be saved for 3 Power
@amateurrecital|-
@blackflamealtar|aura ahh:tm shield
@duskroselab|-
@forgottenlibrary|-
@frozenfortress|-
@gardensofbecoming|act T: xp 1
@rippersbay|note When a unit here returns to hand, its owner may pay 1 Energy to channel a rune
@theacademy|-
@trappinggrounds|conq [xs3] tok bird 1 lz
@valleyofidols|note When you play a unit here, you may pay 1 Energy to buff it
@vaultsofhelia|-

// ===== Vendetta =====
baccaisandspinner|empower 5 red 3 [r4] || st deflect,assault2 [emp]
bladetwirler|-
brittlesteel|kill g
forsakenbaccai|-
oasisraider|-
consumingcurse|dmg curse eb
perfectexecution|ready m; kw assault3 $1
shadowassassin|er [inT]
decreeofrage|sure || dmg 4 e:dc
eclipsedragon|move [r4] draw 1
morganavindictive|play dmg dmg1 e:dm
rageamplifier|empower 6f || aura m m1 || aura m m1 [emp]
endlessriches|!
zedfromtheshadows|kick D || play [kick] tok clone 1 lz
clone|atk ?W kw assault4 me
affectionateporo|-
esteemedhierophant|note With 7 or more runes, takes no damage from enemy spells and abilities
olporo|-
sereneascetic|empower 3 || st deflect,shield3 [emp]
twilightshroud|m 1 m; im $1
frostcoatmother|empower 12 red ru || st m3 [emp]
pakaaprotector|-
sanction|{emp m:ne | dis e:e}
sandstonechimera|-
tombraiderbarbara|play [r7] kill eg
crumblingsands|ctr k [osp2]
decreeoffocus|m 4 m:vf
rivenshattered|atk dmg eq2 eh
shenscourgeofshadows|-
astralheron|note While at a battlefield, after your first card each turn your next costs 2 Energy and 2 Power less
helmofsuppression|empower 4c || note The opponent’s spells cost 1 more
nasusascended|empower 8 || conq [emp] pt 1
apprenticemage|empower 2 || st m1 [emp]
dredgeup|draw 1
grumpyrockbear|empower 12 red ru || st deflect,shield3 [emp]
iterativedesign|tok mechtoken 1 lz
otterpus|-
questionabletome|act 1UT: draw 1
appliedresearchers|empower 3 || note Empowered: your spells cost 1 Energy and 1 Power less (minimum 1)
clairvoyance|draw 2
covertinformant|empower 3 || move [emp] draw 1
patchedporobot|play [g2] draw 1
skycruiser|act 1DT gear: dmg 4 eb ~deal 4 to a unit at a battlefield (discard a gear)
decreeofinsight|m -5 e:db
hextechformula|ex || act T: emp mgo:ne
nasusguardianofknowledge|edie [nonas,hered] flag nas; chan 1
plazaguardian|cost gear
swainvisionary|conq [trio] pt 1
temporalbreach|blink a
bottledconstellation|-
jaycebrilliantinventor|js
melnewlyawakened|play draw 1 || empower 3
legionmarauder|empower 1 || empower b || st m1 [emp]
platewyrmegg|ex || add T: e 1; [emp] e 1 || empower 1T
repairspecialist|st assault=gear
toolsofempire|empower 2 || act T: m 2 m; [emp] m 2 $1
baccaiwitherclaw|empower 1aa || st m2 [emp] || die [emp] chan 2
damethedespoiler|empower 5b || ad [emp] dame ahh ~raise his Might to match a unit here, then +1 this turn
noxiandemolitionist|conq ? kill g:wkE
onslaught|m 6 m
profiteer|-
decreeofstrength|-
hextechdisc|act 1UT: tok mechtoken 1 base

cataclysmicduel|ask keep; ask keep opp; cull ~each player keeps one unit. Kill the rest
corrupteddragon|er [nofoe3] || atk ? base eh:m5; base eh:m5?; base eh:m5?
maskmother|dme ?1 m 2 m
shadoworderdisciple|move m 1 me
shadowbladelurker|cost sameT
spiderling|st m=sameH
stargazer|note Spells you play from your trash cost 2 less (minimum 1)
tornadowarrior|play [hid] ? emp mhh:ne
upfromthedeep|tok tentacle 2 lz
gustmonk|kick 1 || play [kick,trash1] kw assault2 m
ravenbloomprefect|-
shadowsofthepast|hand tu^2
tailcloakedmatriarch|empower 2h || emp ? cast z=tr free=1 fit=tu e=3 p=1 l=base ~you may play a unit costing 3 or less from your trash to base for free
twilightstep|go a:m3 la
windandghosts|pick ab; [t1m3] ban $1; [t1m4] bounce $1 ~banish a unit with 3 Might or less, or return a bigger one to its owner’s hand
decreeofdiscord|js
forgottenrelic|-
illaoiprophetofthegreatkraken|play tok tentacle 1 lz || st m=toks
meldefiantsoul|act D spell: empme ~empower it (the discard must be a spell) || emp ban eb:m3
minahswiftfoot|mbf {disc 1 | draw 1}
zedwithoutasound|conq tok clone 1 base
kennenstormofshuriken|-
kharox|-
dragonform|bm 5 m
discipleofshen|st shield3 [one]
keeperoflaw|cost 2 p1 [sbr]
kibarrier|prev 7 m
lacerate|pick e; dis $1; [t1m3] kill $1 ~remove Empowered from a unit, then kill it if it has 3 Might or less
noxianemissary|empower 1o || die [emp] tok recruit 2 base
sacredprotector|note Deals combat damage only while exactly one other friendly unit is here
aurokgeneral|empower 3o || aura m:e m2 [emp]
decreeofunity|{kill e:dh | kill eg:dh}
fallenfeline|-
glowstone|-
shadyspectacles|!
shenleaderofthekinkouorder|-
shurikenflip|dmg 2 eb?; go m la
#butcherofthesands|add aaT: eu 2
dominus|dbl m; dom $1 ~double a unit’s Might this turn. It gains “2 Power: ready it”
#masterofshadows|actA UT: disc 1; draw 1
deathmark|tok clone 1 lz
#curatorofthesands|big ?T wake 2
siphoningstrike|pick eb; [r7] dmg 7 $1; [nor7] dmg 4 $1 ~deal 4 to a unit at a battlefield, or 7 if you have 7 or more runes
#eyeoftwilight|actA T: kw tank m
shadowdash|go e lu; dash ~move an enemy unit to a battlefield where you have units. If you have exactly two there, each gets +1 Might
#defenderoftomorrow|empower 2aa || act 1T [ne]: ready mg:x || act 1T [emp]: ready mg:x^2
accelerationgate|ready mug:x^4; wake left4 ~ready up to four of your units, gear and runes (runes last)
rebuttal|kick a || [kick] take ke4; [nokick] ctr ke4 ~counter a spell costing 4 or less. If you paid, take control of it instead
publicexecution|js
#heartofthetempest|actA UT: kw assault2 m
lightningrush|-
@dragonroost|-
@heishoshelloftheworld|note Deflect is ignored for units here
@mysticvortex|-
@piltovanforge|-
@protectivesands|conq [r4] ?1 draw 1
@risenaltar|note Empower costs of your units here cost 1 Energy less
@sandswepttomb|note Spells that choose your units here cost 1 Power less
@shadowtemple|-
@thresholdofthegray|-

// ===== Radiance =====
bomb|js
ahriconfident|weak m 1 me
amateurdemolitionist|play bomb 1 lb
akalibrash|mv || move [m1] e 1; p a
bannerofconquest|aura mhh assault
bilgewatertracker|play dmg 1 e^2
evelynnincontrol|-
kaisarebel|note While she’s in a showdown, your spells can be played any time
seraphinenotalone|play tok recruit 1 base || exh tok recruit 1 base || st m=exho
lingeringanimus|er [fd]
rallyforwar|tok recruit 3 le
antagonisticapparatus|er || play tok mechtoken 1 here r
forbiddentechnique|ready m:x
incorrigibleconstruct|er [soMech]
runebladeanvil|-
losttothesands|{dmg 4 eb | kill g}
shimmeringswimmer|kick Z || play [kick] dmg 2 e
coalescedenergy|-
detonationamplifier|play ?Z draw 1 || note Your Deathknell effects here happen an extra time
drakehoundpackmaster|-
mordekaisertwiceslain|note Once each turn, if he would die, you may kill a friendly unit to recall him exhausted instead
ekkorevolutionary|er || act 1fD A: blinkB me
whirlingtwirligig|act T: gold 1 || act TG: tok recruit 1 lz || act TK: tok mechtoken 1 lz
ziggsshortfused|play bomb 1 lb || note Your gear abilities deal 1 more damage
blossomingdreamroot|-
consulttheheavens|kw shield2 m
entrenchedboar|kick 0 ready nm
lifefromstone|must E || draw 1; chan 1
sanctumconservator|cplay [c7] ready me
battlepreparations|m 2 m; [soGear] wake 2
commandattack|go mg:dep lb
hunkerdown|ready m; nm $1; draw 1
invigoratingbloom|play m 3 m || act TM: draw 1
stormraptor|-
watchfulcurator|note Your gear have Deflect
ephemeralward|aura m m2 || uplay kill me
hearteningsoul|play lready || act T: m 3 m
hush|ctr kp2
oriannaexquisite|note Deals combat damage only while a friendly gear is here
huntingblind|play ? come ew || aura mhh shield2
ksantedauntless|ad dsh mhh ~double the Shield of one of your units here this turn
resplendentrostrum|act T: draw 1; chan 1 || exh m 3 m
fanfare|-
industriousmechsmith|play tok mechtoken 1 here
mysteriouschronomancer|-
resourceextractor|-
strigianoracle|-
trinketpeddler|-
clangingsentry|aura m:mech disarm
improvisedprojectile|pick mg; dmg ge1 eb ~deal damage equal to a friendly gear’s Energy cost to a unit at a battlefield
piltovanguidebot|cplay ? bm cardE me
supernova|dmg 10 e; draw 2
theempyrean|play draw 2
gravityfield|note The opponent pays 1 Energy and 1 Power to move units here
scrutinizingscope|-
seraphineinspiring|-
spiritoftheforge|kick R || play [kick] ready me; m was me
clocktowerguardian|-
oriannamechanicalmarvel|note Once each turn while she’s at a battlefield, a gear costs you 1 Energy and 1 Power less
zeropointinflection|cplay draw 2
holdem|cost 2 [pb] || m 3 m
nazumanntofo|-
overloadedtraveler|st m1 [dep]
pillagedarmory|play buff m:nb || conqH buff m:nb
ravingwitness|-
skystrikesquadron|kick R -2
sneakyzeebles|conq p a
avalanche|dmg 3 *az
primordialroar|dmg show e ~deal damage equal to the Might of your strongest unit in play or in hand to a unit
stalwartgoatherd|play ? kill g:e4
ksantecourageous|-
portableportal|play ?b ready mhh:x || aura mhh gank
titanicshrine|-
evelynnconsuming|hplay ready me; m 1 me
jarvanivmartialparagon|conq [dep] chan 1 || note Your gear with Deploy can be played during showdowns
seraphicwyvern|note When you channel runes, channel one more
disposalexpert|er [nounits]
explosimian|-
satchelcharge|go m la; bomb 1 lb
sirenoftheshallows|-
sirenssong|go e:mv la
thewaterswage|[wage] gold 3 r; [nowage] gold 1 ~play a Gold, or three ready ones if played from Hidden on your turn
anofferyoucantrefuse|kill g
gutterguardian|play [soHide] p a
pitilessstalker|act T: stun e
recklessinnovator|exh {gold 1 | nothing} ~play 1 Gold (exhausted), or pay 1 Chaos to draw 1
thegoodstuff|play disc 1; draw 3
bedevilingstranger|play ? bounce eb:crowd
bushwhacktrap|-
mechanicalbandit|-
ziggsexplosive|act 1T: bomb 1 lb || def ?G m 2 me
anglerwyrm|act T [bf]: ask lure opp ~the opponent moves one of their units here
rivendeserter|exhU m 1 me || act E once: ready m:x
transpositionist|act hTV: cast z=hand free=1 fit=tu mwas ~you may play a weaker unit than the one you returned, for free
concertposter|play ?1 tok recruit 1 base || conqH ?1 tok recruit 1 base
fordemacia|pick lu; kw shield2 *m@
huntingdog|die tok bird 1 base
meticulousrestorationist|Tcplay [c7] ?o cast z=tr free=1 fit=tu only=meticulousrestorationist must ~if it costs 7 or more Energy, you may pay 1 Order to play it from your trash
onetwopunch|buff m; stun e
partycrasher|cost exh
burnaway|{ban e:m3 | ban g}
dunedevourer|kick K -2
mournfulspirit|die ? kill eh ~you may kill a unit here
rousingdisplay|[so7] tok recruit 4 base; [noso7] tok recruit 2 base ~play two Recruits to base, or four if you can show a card costing 7 or more
steadfastoutrider|st m2 [two]
trifariancaptain|-
battlefieldarmorer|-
demacianilluminators|udie buff m:nb
heimerdingeracademyinstructor|note While at a battlefield, small tokens you play are 3 Might Mechs instead
raucousanthem|ready *m; m 3 *m
rememberthefallen|cast 3 z=tr free=1 fit=tug e=3 p=1 ~play up to 3 units and gear costing 3 or less from your trash for free
docksidelockup|play ban eh
mordekaiserdominating|play ?D kill eug || atk ?D kill eug
#boywhoshatteredtime|act UT: flag nu 2 ~your next unit this turn costs 2 Energy and 1 Power less
chronobreak|must a || kick a || blink m; [kick] blink m?
#hexplosivesexpert|act 1aT: bomb 1 lb
hexplosiveminefield|kill mg:bomb^4
#ironrevenant|add IT keep: p u
#ladyofclockwork|-
theball|play {draw 1 | dmg 2 *eh} || move {draw 1 | dmg 2 *eh}
#starryeyedsongstress|note As you play a spell, you may exhaust this and three units to make it cost 2 less
encore|{2 dmg 2 e | tok recruit 2 lz | m 1 m^2 | draw 1}
#agonysembrace|-
#exemplarofdemacia|gplay [itdep] ?aT toit m ~you may exhaust this and pay 1 Power to move a friendly unit to that battlefield
demacianstandard|flagatk m 2 mhh:atk
@bandlescoutsacademy|-
@blackmarket|act aa once: draw 1
@blackrosesanctum|note The first time each turn one of your non-token units dies here, you play a Recruit
@cosmicvista|-
@rakelstake|-
@ruinedmonastery|conq ?D chan 1
neekoblendingin|-
apheliosexalted|attach {wake 2 | chan 1 | buff m:nb}
ezrealdashing|ad dmg mt eh || act m A: base me
yoneblademaster|conq [open] dmg mt ez
@baronpit|note Units can move here from anywhere
@brush|aura ahh:pet9 m1
`);
})();
