// Cards that need their own code. Same idea as fx.js: J(card, when, { x: words, tg: who to choose, go: what happens }).
// opts: a list of token arrays, for choices the selectors can't describe.
(() => {
  const E = Engine, J = E.J, { FX, say, Who, byId, where, own, at, might, mates, kw } = E;
  const S = E.sel, me = (s, c) => c.u ? byId(s, c.u) : null, ids = l => l.map(u => 'u' + u.i), can = (s, c, b) => E.pool(s, S(b), c), U = (s, t) => byId(s, +t.slice(1));
  const cross = (a, b, f) => a.flatMap(x => b.filter(y => x !== y && (!f || f(x, y))).map(y => [x, y]));
  const L = t => t === 'lB' ? 'B' : +t[1], LL = ['lB', 'l0', 'l1'];
  const subsets = (s, units, max) => { const out = []; for (let m = 1; m < 1 << units.length; m++) { const c = units.filter((_, i) => m >> i & 1); if (c.reduce((a, u) => a + might(s, u), 0) <= max) out.push(['x:set:' + c.map(u => u.i).join(',')]); } return out; };
  const set = (s, t) => t ? t.slice(6).split(',').map(i => byId(s, +i)).filter(Boolean) : [];
  // Every useful way to split n damage among units
  function splits(s, units, n) {
    const out = [], go = (i, left, p) => { if (i === units.length - 1) { out.push([...p, [units[i].i, left]]); return; } for (let k = 0; k <= left; k++) go(i + 1, left - k, [...p, [units[i].i, k]]); };
    if (!units.length || n <= 0) return []; const us = units.slice(0, 4); go(0, n, []);
    const useful = p => p.filter(([i, k]) => k && k < E.lethal(s, byId(s, i))).length <= 1; // damage that doesn't kill is only worth putting in one place
    return out.filter(useful).map(p => ['x:split:' + p.filter(([, k]) => k).map(([i, k]) => i + '=' + k).join(',')]);
  }
  const deal = (s, c, t) => { for (const p of t.slice(8).split(',')) { const [i, n] = p.split('='); E.hurt(s, byId(s, +i), +n, E.src(c)); } };

  // ---------- spells ----------
  J('deathgrip', 'spell!', { x: 'kill a friendly unit. Another friendly unit gets its Might this turn. Draw 1', tg: ['m', 'm'], go: (s, c, a, b) => { const n = might(s, a); E.kill(s, a); E.raise(s, b, n); E.draw(s, c.me, 1); } });
  J('mutation', 'spell!', { x: 'raise a friendly unit’s Might to match another friendly unit this turn', opts: (s, c) => cross(ids(own(s, c.me)), ids(own(s, c.me)), (a, b) => might(s, U(s, b)) > might(s, U(s, a))), go: (s, c, a, b) => { if (a && b) E.raise(s, a, might(s, b) - might(s, a)); } });
  J('resonating', 'spell!', { free: 1, x: 'move a unit you control to a battlefield you control and give it +2 Might this turn', opts: (s, c) => own(s, c.me).flatMap(u => [0, 1].filter(l => s.ctrl[l] === c.me && (c.hl === undefined || l === c.hl) && E.canMove(s, u, l)).map(l => ['u' + u.i, 'l' + l])), go: (s, c, a, l) => { if (a) { E.move(s, a, l, c.me); E.raise(s, a, 2); } } });
  J('demon', 'spell!', {
    free: 1, x: 'move a friendly unit to an open battlefield. If there isn’t one, give it Ganking this turn', opts: (s, c) => { const o = [0, 1].filter(l => !at(s, l).length), us = own(s, c.me).filter(u => c.hl === undefined || u.l === c.hl); return o.length ? us.flatMap(u => o.filter(l => E.canMove(s, u, l)).map(l => ['u' + u.i, 'l' + l])) : us.map(u => ['u' + u.i]); },
    go: (s, c, a, l) => { if (!a) return; if (l !== undefined) E.move(s, a, l, c.me); else { a.g = 1; say(s, Who(a) + ' gains Ganking'); } }
  });
  J('switcheroo', 'spell!', { x: 'swap the Might of two units at the same battlefield this turn', opts: (s, c) => [0, 1].filter(l => c.hl === undefined || l === c.hl).flatMap(l => { const x = at(s, l).filter(u => E.pool(s, S('a'), c).includes('u' + u.i)); return x.flatMap((a, i) => x.slice(i + 1).filter(b => might(s, a) !== might(s, b)).map(b => ['u' + a.i, 'u' + b.i])); }), go: (s, c, a, b) => { if (!a || !b) return; const x = might(s, a), y = might(s, b); a.t += y - x; b.t += x - y; say(s, Who(a) + ' and ' + E.who(b) + ' swap Might'); } });
  J('zenithblade', 'spell!', { x: 'stun an enemy unit at a battlefield. You may move a friendly unit there', opts: (s, c) => can(s, c, 'eb').flatMap(t => [[t, 'x:none'], ...own(s, c.me).filter(u => E.canMove(s, u, U(s, t).l)).map(u => [t, 'u' + u.i])]), go: (s, c, a, b) => { if (!a) return; const l = a.l; E.stun(s, a, c.me); if (b && b.i) E.move(s, b, l, c.me); } });
  J('angleshot', 'spell!', { x: 'attach an Equipment to a unit with the same controller, or detach one. Draw 1', opts: (s, c) => s.g.filter(g => CARDS[g.c].eq).flatMap(g => [...s.u.filter(u => u.o === g.o && g.at !== u.i && can(s, c, 'a').includes('u' + u.i)).map(u => ['g' + g.i, 'u' + u.i]), ...(g.at ? [['g' + g.i]] : [])]), go: (s, c, g, u) => { if (!g) return; if (u) E.attach(s, g, u); else { g.at = 0; g.l = 'B'; say(s, Who(g) + ' is detached'); } E.draw(s, c.me, 1); } });
  J('temptation', 'spell!', { x: 'move an enemy unit to a location where it has a friend', opts: (s, c) => can(s, c, 'e').flatMap(t => LL.filter(l => E.canMove(s, U(s, t), L(l), c.me) && at(s, L(l), 1 - c.me).length).map(l => [t, l])), go: (s, c, a, l) => { if (a) E.move(s, a, l, c.me); } });
  J('moonfall', 'spell!', { x: 'choose a battlefield where you have units. You may move an enemy unit there. Then enemy units there get -2 Might this turn', opts: (s, c) => can(s, c, 'lu').flatMap(l => [[l, 'x:none'], ...can(s, c, 'e').filter(t => E.canMove(s, U(s, t), L(l), c.me)).map(t => [l, t])]), go: (s, c, l, a) => { if (a && a.i) E.move(s, a, l, c.me); for (const u of at(s, l, 1 - c.me)) E.sink(s, u, 2); } });
  J('decreeofdiscord', 'spell!', { x: 'return any number of enemy Order units with total Might 5 or less to their owner’s hand', opts: (s, c) => subsets(s, own(s, 1 - c.me).filter(u => CARDS[u.c].d.includes('o')), 5), go: (s, c, t) => set(s, t).forEach(u => E.bounce(s, u)) });
  J('foxfire', 'spell!', { x: 'kill any number of enemy units at one battlefield with total Might 4 or less', opts: (s, c) => [0, 1].filter(l => c.hl === undefined || l === c.hl).flatMap(l => subsets(s, at(s, l, 1 - c.me), 4)), go: (s, c, t) => { let left = 4; for (const u of set(s, t)) { const m = might(s, u); if (m <= left) { left -= m; E.kill(s, u); } } } });
  J('tricksytentacles', 'spell!', { x: 'move any number of enemy units with total Might 8 or less to one location', opts: (s, c) => subsets(s, own(s, 1 - c.me), 8).flatMap(([t]) => LL.filter(l => set(s, t).every(u => E.canMove(s, u, L(l), c.me))).map(l => [t, l])), go: (s, c, t, l) => set(s, t).forEach(u => E.move(s, u, l, c.me)) });
  J('publicexecution', 'spell!', { x: 'choose a friendly unit. Kill an enemy unit with less Might', opts: (s, c) => cross(ids(own(s, c.me)), can(s, c, 'e'), (a, b) => might(s, U(s, b)) < might(s, U(s, a))), go: (s, c, a, b) => { if (a && b && might(s, b) < might(s, a)) E.kill(s, b); } });
  J('conscription', 'spell!', { x: 'take control of an enemy unit at a battlefield with 3 Might or less (any, if you paid) and recall it exhausted', opts: (s, c) => can(s, c, 'eb').map(t => [t]), go: (s, c, a) => { if (!a) return; if (!c.kick && might(s, a) > 3) { say(s, 'It has more than 3 Might, so nothing happens', 'fizz'); return; } a.ow = a.o; a.o = c.me; E.recall(s, a, 1); } });
  J('thrillofthehunt', 'spell!', { x: 'banish a friendly unit, then play it to any battlefield for free', opts: (s, c) => own(s, c.me).flatMap(u => [0, 1].filter(l => E.canLand(s, l)).map(l => ['u' + u.i, 'l' + l])), go: (s, c, a, l) => { if (a) E.blink(s, a, l); } });
  J('smokeandmirrors', 'spell!', { free: 1, x: 'if one of two friendly units in different places is Temporary, they swap places. Draw 1', opts: (s, c) => { const o = own(s, c.me); return o.flatMap((a, i) => o.slice(i + 1).filter(b => b.l !== a.l && (E.temp(a) || E.temp(b))).map(b => ['u' + a.i, 'u' + b.i])); }, go: (s, c, a, b) => { if (!a || !b) return; const x = a.l, y = b.l; E.move(s, a, y, c.me); E.move(s, b, x, c.me); E.draw(s, c.me, 1); } });
  J('dragonsrage', 'spell!', { x: 'move an enemy unit. It and another enemy unit there deal damage equal to their Might to each other', opts: (s, c) => can(s, c, 'e').flatMap(t => LL.filter(l => E.canMove(s, U(s, t), L(l), c.me)).flatMap(l => { const o = at(s, L(l), 1 - c.me).filter(u => 'u' + u.i !== t); return o.length ? o.map(u => [t, l, 'u' + u.i]) : [[t, l]]; })), go: (s, c, a, l, b) => { if (!a) return; E.move(s, a, l, c.me); if (b && b.l === a.l) E.fight(s, a, b, c); } });
  J('stormbringer', 'spell!', { x: 'choose a friendly unit in base. Deal its Might to all enemy units at a battlefield, then move it there', opts: (s, c) => can(s, c, 'mz').flatMap(t => ['l0', 'l1'].map(l => [t, l])), go: (s, c, a, l) => { if (!a) return; const n = might(s, a); for (const u of at(s, l, 1 - c.me)) E.hurt(s, u, n, E.src(c)); E.move(s, a, l, c.me); } });
  J('siphonpower', 'spell!', { x: 'choose a battlefield. Your units there get +1 Might and enemy units there -1 Might this turn (minimum 1)', tg: ['lb'], go: (s, c, l) => { for (const u of at(s, l)) if (u.o === c.me) E.raise(s, u, 1); else E.lower(s, u, 1); } });
  J('bullettime', 'spell!', { x: 'pay any amount of Power to deal that much damage to all enemy units at a battlefield', xpay: p => +p[1].slice(3), opts: (s, c) => can(s, c, 'lf').flatMap(l => [1, 2, 3, 4, 5, 6, 7, 8].filter(n => n <= E.runes(s, c.me) + Object.values(s.po[c.me]).reduce((a, b) => a + b, 0)).map(n => [l, 'x:n' + n])), go: (s, c, l, n) => { for (const u of at(s, l, 1 - c.me)) E.hurt(s, u, +n.slice(3), E.src(c)); } });
  J('scorchedearth', 'spell!', { x: 'deal 5 damage split among units at one battlefield', opts: (s, c) => [0, 1].flatMap(l => splits(s, at(s, l, 1 - c.me), 5)), go: (s, c, t) => deal(s, c, t) });
  J('alphastrike', 'spell!', { x: 'a friendly unit deals damage equal to its Might split among enemy units at battlefields. Gain 1 XP for each unit this kills', opts: (s, c) => own(s, c.me).flatMap(u => splits(s, s.u.filter(v => v.o !== c.me && v.l !== 'B'), might(s, u)).map(([t]) => ['u' + u.i, t])), go: (s, c, a, t) => { if (!a) return; const n = s.u.length; deal(s, c, t); for (const u of s.u.slice()) if (u.d > 0 && u.d >= might(s, u)) E.kill(s, u); E.gainXP(s, c.me, n - s.u.length); } });
  J('mysticreversal', 'spell!', { x: 'take control of a spell. You may choose new targets for it', tg: ['k'], go: (s, c, k) => { const q = E.counter(s, +k.slice(1), 'take'); if (q) s.q.push({ k: 'ask', h: 'retarget', me: c.me, c: q.c }); } });
  J('shakedown', 'spell!', { x: 'deal 6 to an enemy unit, unless its controller lets you draw 2', tg: ['e'], go: (s, c, u) => { if (u) s.q.push({ k: 'ask', h: 'shake', me: 1 - c.me, u: u.i }); } });
  J('overtoperation', 'spell!', { x: 'spend each of your units’ buffs to ready it, then buff all your units', tg: [], go: (s, c) => { for (const u of own(s, c.me)) if (u.b && u.x) { u.b--; E.ready(s, u); } for (const u of own(s, c.me)) E.buff(s, u); } });

  J('relentlesspursuit', 'spell!', { x: 'move a friendly unit. You may attach an Equipment you control to it. When it conquers this turn, you may move it to base', opts: (s, c) => can(s, c, 'm').flatMap(t => LL.filter(l => E.canMove(s, U(s, t), L(l))).flatMap(l => [[t, l, 'x:none'], ...s.g.filter(g => g.o === c.me && CARDS[g.c].eq && g.at !== +t.slice(1)).map(g => [t, l, 'g' + g.i])])), go: (s, c, a, l, g) => { if (!a) return; a.hr = 1; E.move(s, a, l, c.me); if (g && g.i) E.attach(s, g, a); } });
  J('*', 'home', { me: 1, may: 1, x: 'move it to base', tg: [], go: (s, c) => E.move(s, me(s, c), 'B', c.me) }); E.KWT.home = FX['*'].on.length - 1;
  J('staredown', 'spell!', { x: 'choose a friendly unit and a battlefield. Move weaker enemy units there to base. Gain 1 XP', opts: (s, c) => own(s, c.me).flatMap(u => ['l0', 'l1'].map(l => ['u' + u.i, l])), go: (s, c, a, l) => { if (a) for (const v of at(s, l, 1 - c.me)) if (might(s, v) < might(s, a)) E.move(s, v, 'B', c.me); E.gainXP(s, c.me, 1); } });

  // ---------- units ----------
  J('akalid', 'move', { me: 1, may: 1, x: 'you may deal 1 to a unit where she left or arrived (2 if Empowered)', opts: (s, c) => { const u = me(s, c); return u ? can(s, c, 'eb').filter(t => U(s, t).l === u.l || U(s, t).l === c.f).map(t => [t]) : []; }, go: (s, c, a) => E.hurt(s, a, me(s, c).e ? 2 : 1, E.src(c)) }); E.part(FX.akalid, 'empower 2f'); E.part(FX.akalid, 'st m1 [emp]');
  J('evelynn', 'play', { me: 1, may: 1, free: 1, if: [(s, c) => c.hl !== undefined && c.me === 0], x: 'if played from Hidden on your turn, you may move an enemy unit to her battlefield', opts: (s, c) => { const u = me(s, c); return u && u.l !== 'B' ? can(s, { ...c, hl: undefined }, 'e').filter(t => E.canMove(s, U(s, t), u.l, c.me)).map(t => [t]) : []; }, go: (s, c, a) => { const u = me(s, c); if (a && u) E.move(s, a, u.l, c.me); } });
  J('tideturner', 'play', { me: 1, may: 1, free: 1, x: 'you may swap places with a friendly unit somewhere else', opts: (s, c) => { const u = me(s, c); return u ? own(s, c.me).filter(v => v.l !== u.l && E.canMove(s, v, u.l) && E.canMove(s, u, v.l)).map(v => ['u' + v.i]) : []; }, go: (s, c, a) => { const u = me(s, c); if (!a || !u) return; const x = u.l, y = a.l; E.move(s, u, y, c.me); E.move(s, a, x, c.me); } });
  J('volibearfurious', 'atk', { me: 1, x: 'deal 5 damage split among enemy units here', opts: (s, c) => { const u = me(s, c); return u && u.l !== 'B' ? splits(s, at(s, u.l, 1 - u.o), 5) : []; }, go: (s, c, t) => deal(s, c, t) });
  const wake = { x: 'you may ready something else that’s exhausted', may: 1, opts: (s, c) => [...own(s, c.me).filter(u => u.x && u.i !== c.u).map(u => ['u' + u.i]), ...s.g.filter(g => g.o === c.me && g.x).map(g => ['g' + g.i]), ...(s.lx[c.me] ? [['x:leg']] : []), ...(E.runes(s, c.me) > s.e[c.me] ? [['x:run']] : [])], go: (s, c, t) => { if (t === 'x:leg') { s.lx[c.me] = 0; say(s, LEGENDS[s.lg[c.me]].n + ' readies'); } else if (t === 'x:run') E.wake(s, c.me, 1); else E.ready(s, t); } };
  J('missfortunecaptain', 'move', { ...wake, me: 1, if: [(s, c) => me(s, c).m === 1] });
  J('jaycebrilliantinventor', 'play', wake); J('jaycebrilliantinventor', 'gplay', { ...wake, if: [(s, c) => s.g.filter(g => g.o === c.me && g.i === c.it).length && !me(s, c).ab && (me(s, c).ab = 1)] });
  J('akshanmischievous', 'play', { me: 1, if: [(s, c) => c.kick], x: 'if you paid, take an enemy gear while he’s in play, attached to him if it’s an Equipment', tg: ['eg'], go: (s, c, g) => { const u = me(s, c); if (!g || !u) return; g.at = 0; g.l = 'B'; g.o = c.me; g.by = u.i; u.steal = 1; say(s, 'You take ' + E.nm(g)); if (CARDS[g.c].eq) E.attach(s, g, u); } });
  J('madulithegatekeeper', 'act', { cost: 'h', x: 'move to an occupied enemy battlefield if it has more Might than the units there', opts: (s, c) => [0, 1].filter(l => { const u = me(s, c), f = at(s, l, 1 - c.me); return u.l !== l && f.length && might(s, u) > f.reduce((a, v) => a + might(s, v), 0); }).map(l => ['l' + l]), go: (s, c, l) => { const u = me(s, c); if (u && might(s, u) > at(s, l, 1 - c.me).reduce((a, v) => a + might(s, v), 0)) E.move(s, u, l, c.me); } });
  J('zedwithoutasound', 'act', { cost: '1h', x: 'switch places with a Shadow Clone', opts: (s, c) => own(s, c.me).filter(u => u.c === 'clone' && u.l !== me(s, c).l).map(u => ['u' + u.i]), go: (s, c, a) => { const u = me(s, c); if (!u || !a) return; const x = u.l, y = a.l; E.move(s, u, y, c.me); E.move(s, a, x, c.me); } }); FX.zedwithoutasound.act[0].sp = 'A';
  J('azirascendant', 'act', { cost: 'c', once: 1, x: 'switch places with one of your units (once each turn)', opts: (s, c) => own(s, c.me).filter(u => u.l !== me(s, c).l).map(u => ['u' + u.i]), go: (s, c, a) => { const u = me(s, c); if (!u || !a) return; const x = u.l, y = a.l; E.move(s, u, y, c.me); E.move(s, a, x, c.me); const g = E.worn(s, a)[0]; if (g) E.attach(s, g, u); } }); FX.azirascendant.act[0].sp = 'A';
  J('jannasavior', 'play', { me: 1, x: 'heal your units here, then move an enemy unit here to its base', opts: (s, c) => { const o = can(s, c, 'eh').filter(t => E.canMove(s, U(s, t), 'B', c.me)); return o.length ? o.map(t => [t]) : [[]]; }, go: (s, c, a) => { const u = me(s, c); if (!u) return; for (const v of at(s, u.l, u.o)) v.d = 0; if (a) E.move(s, a, 'B', c.me); } });
  J('bardmercurial', 'play', { me: 1, if: [(s, c) => c.kick], x: 'if you paid, move any number of your units to an open battlefield', opts: (s, c) => [0, 1].filter(l => !at(s, l).length).flatMap(l => { const o = own(s, c.me).filter(u => E.canMove(s, u, l)), r = []; for (let m = 1; m < 1 << Math.min(o.length, 5); m++) r.push(['x:set:' + o.filter((_, i) => m >> i & 1).map(u => u.i).join(','), 'l' + l]); return r; }), go: (s, c, t, l) => set(s, t).forEach(u => E.move(s, u, l, c.me)) }); E.part(FX.bardmercurial, 'kick L');
  J('katothearm', 'mbf', { me: 1, x: 'give a friendly unit its keywords and Might this turn', tg: ['mo'], go: (s, c, a) => { const u = me(s, c); if (!a || !u) return; E.raise(s, a, might(s, u)); a.df = (a.df || 0) + kw(s, u, 'deflect'); a.a += kw(s, u, 'assault'); a.hs += kw(s, u, 'shield'); if (kw(s, u, 'gank')) a.g = 1; if (kw(s, u, 'tank')) a.tk = 1; } });
  // Spend or kill as many as you like, to make it cheaper
  const some = (l, f) => { const out = [{ tk: ['x:set:'], d: {} }]; for (let m = 1; m < 1 << Math.min(l.length, 5); m++) { const c = l.filter((_, i) => m >> i & 1); out.push({ tk: ['x:set:' + c.map(u => u.i).join(',')], d: f(c) }); } return out; };
  E.line('krakenhunter', 'note You may spend buffs as you play it. Each makes it cost 1 Power less'); FX.krakenhunter.kx = (s, p) => some(own(s, p).filter(u => u.b), c => ({ unb: c.map(u => u.i), lessP: c.length }));
  E.line('commanderledros', 'note You may kill friendly units as you play it. Each makes it cost 1 Power less'); FX.commanderledros.kx = (s, p) => some(own(s, p), c => ({ sac: c.map(u => u.i), lessP: c.length }));
  FX.atakhan.tx.push('You may kill a friendly unit to have it cost that much less'); FX.atakhan.kx = (s, p) => [{ tk: ['x:set:'], d: {} }, ...own(s, p).filter(u => !u.tok).map(u => ({ tk: ['x:set:' + u.i], d: { sac: [u.i], red: CARDS[u.c].e || 0, lessP: CARDS[u.c].p || 0 } }))];
  FX.voiddrone.redZ = 2;
  FX.entrenchedboar.kick.n = 'Enters ready, but can’t move this turn';
  FX.undyinglegion.ftr = (s, p) => s.n[p].pl > 0 ? E.costOf('3f') : null;
  FX.dominusready = { ...E.NONE, on: [], act: [], tx: [] }; E.part(FX.dominusready, 'act aa: ready me'); FX.dominusready.act[0].x = '2 Power: ready it';

  // ---------- gear ----------
  J('bomb', 'die', { x: 'deal 2 to an enemy unit there and set off your other Bombs there', opts: (s, c) => { const o = can(s, { ...c, u: 0 }, 'eh'); return o.length ? o.map(t => [t]) : [[]]; }, go: (s, c, a) => { E.hurt(s, a, 2, { me: c.me, gear: 1 }); for (const g of s.g.slice()) if (g.c === 'bomb' && g.o === c.me && g.l === c.l) E.kill(s, g); } });
  J('forgottensignpost', 'act', { cost: 'T', x: 'exhaust one of your units to move another of your units to it', opts: (s, c) => own(s, c.me).filter(u => !u.x).flatMap(a => own(s, c.me).filter(b => b !== a && E.canMove(s, b, a.l)).map(b => ['u' + a.i, 'u' + b.i])), go: (s, c, a, b) => { if (!a || !b) return; E.tap(s, a); E.move(s, b, a.l, c.me); } }); FX.forgottensignpost.act[0].sp = 'A';

  // What equipment gives the unit wearing it
  E.DEFINE(`
bladeoftheexile|wear st gank || eq a or E
blightedbattleaxe|note At the end of your turn it falls off and hurts the unit if that didn’t conquer
boneshiver|wear conq chan 1
bootsofswiftness|wear st gank
brutalizer|wear st m2 [jt]
clotharmor|wear st shield2
cull|wear conq gold 1
doransring|wear conq disc 1; draw 1
doransshield|wear st tank
edgeofnight|-
experimentalhexplate|mech || note The equipped unit is a Mech
eyeoftheherald|wear move tok recruit 1 here
forgefirecape|wear ad dmg 2 *eh
guardianangel|angel || note If the equipped unit would die, this is destroyed instead and the unit is recalled exhausted
handhammer|wear st m2 [one]
hexdrinker|wear st deflect
hextechgauntlets|wear conq [xs3] draw 1 || note Its Equip cost is lower the stronger the unit is
huntersmachete|wear st hunt
jaggedcutlass|note Enemy spells and abilities can’t move the equipped unit
lastrites|wear conq ? cast z=tr fit=tu ~you may play a unit from your trash
nazumanntofo|wear st shield2
pendulumblade|wear mbf m 2 me
protectorsshield|wear st tank
rabadonsdeathcrown|note Your spells and abilities deal 3 more damage while this is attached
recurvebow|wear ad dmg 2 eh
sacredshears|wear die draw 1
serrateddirk|wear st assault2
shurelyasrequiem|play ready *m || wear aura mhh gank
skyfallofareion|note The equipped unit’s hold effects also happen when it conquers
soulsword|wear st m1 [lv3]
thezerodrive|-
trinityforce|wear hold pt 1
warmogsarmor|wear conq buff me
worldatlas|wear hold gold 2
bladeoftheruinedking|eq oK
lastrites|eq hJ2
shepherdsheirloom|eq X1
bfsword|-
doransblade|-
longsword|-
spinningaxe|-
steraksgage|-
`);

  // ---------- legends ----------
  J('#unforgiven', 'act', { cost: '2T', x: 'move a friendly unit to or from its base', opts: (s, c) => can(s, c, 'm').flatMap(t => (U(s, t).l === 'B' ? ['l0', 'l1'] : E.canMove(s, U(s, t), 'B') ? ['lB'] : []).map(l => [t, l])), go: (s, c, a, l) => { if (a) E.move(s, a, l, c.me); } });
  J('#bloom', 'act', { cost: '4T', more: (s, c, p) => Math.max(0, 4 - own(s, c.me).filter(u => E.temp(u)).length), x: 'play a ready 3 Might Sprite. Costs 1 less for each Temporary unit you have', tg: ['lz'], go: (s, c, l) => E.token(s, c.me, 'sprite', l, 1) }); FX['#bloom'].act[0].cost.e = 0;
  E.part(FX['#assassin'] = { ...E.NONE, on: [], act: [], st: [], aura: [], cost: [], er: [], f: {}, tx: [] }, 'empower 3a'); J('#assassin', 'act', { cost: 'T', x: 'move a friendly unit in a showdown to base, and ready it if this is Empowered', opts: (s, c) => s.sd ? at(s, s.sd.b, c.me).filter(u => E.canMove(s, u, 'B')).map(u => ['u' + u.i]) : [], go: (s, c, a) => { if (!a) return; E.move(s, a, 'B', c.me); if (s.le[c.me]) E.ready(s, a); } }); FX['#assassin'].act[1].sp = 'A';
  J('#supermega', 'conqY', { x: '', tg: [], go: () => { } }); delete FX['#supermega'];
  J('supermegadeathrocket', 'TconqY', { may: 1, pay: E.costOf('D'), if: [(s, c) => s.tr[c.me].includes('supermegadeathrocket')], x: 'when you conquer, you may discard 1 to return this from your trash to your hand', tg: [], go: (s, c) => { const i = s.tr[c.me].indexOf('supermegadeathrocket'); if (i >= 0) { s.tr[c.me].splice(i, 1); s.hand[c.me].push('supermegadeathrocket'); say(s, 'Super Mega Death Rocket! returns to your hand'); } } });

  // ---------- only matter now that the opponent has facedown cards, or that battlefields and legends of every set are dealt ----------
  E.DEFINE(`
gangplank|empower bb || note While Empowered: a stun, -Might or return to hand that chooses him gives him +3 Might instead
frigidjewel|draw2 m 2 m
thelist|act T: sink 2 a
oasisraider|!
forsakenbaccai|!
battlefieldarmorer|!
@thresholdofthegray|!
@mysticvortex|note During showdowns here, Reactions and facedown cards cost 1 more Power
@piltovanforge|note While you control this, your first gear ability each turn costs 1 Energy less
@dragonroost|note You may pay 2 more Power to play a Dragon here
#yimaster|aura m m1 [lv6] || note With 11 XP your units also enter ready
#chembaroness|note Within 3 points of winning, your Gold also gives 1 Energy
`);
  FX.meldefiantsoul.act[0].max = 1;
  J('loyalpup', 'pup', { me: 1, may: 1, x: 'when you defend at a battlefield, you may move it there', opts: (s, c) => { const u = me(s, c); return u && E.canMove(s, u, c.at) ? [[]] : []; }, go: (s, c) => E.move(s, me(s, c), c.at, c.me) });
  J('fallenfeline', 'play', { me: 1, x: 'name a spell. The opponent can’t play it while this is at a battlefield', opts: (s, c) => [...new Set(s.hid.filter(h => h.o !== c.me && CARDS[h.c].t === 's').map(h => h.c))].map(k => ['x:nm:' + k]), go: (s, c, t) => { const u = me(s, c); if (u && t) { u.na = t.slice(5); say(s, 'You name ' + CARDS[u.na].n); } } });
  const canEmp = (k, L) => (FX[k] || E.NONE).act.some(a => a.max !== undefined || (L && a.cost.U));
  J('profiteer', 'play', { me: 1, may: 1, x: 'you may disempower something of yours to empower your legend, a unit or a gear', opts: (s, c) => { const l = [...own(s, c.me), ...s.g.filter(g => g.o === c.me)], t = x => (x.at === undefined ? 'u' : 'g') + x.i; return cross([...(s.le[c.me] ? ['x:leg'] : []), ...l.filter(x => x.e).map(t)], [...(!s.le[c.me] && canEmp('#' + s.lg[c.me], 1) ? ['x:leg'] : []), ...l.filter(x => !x.e && canEmp(x.c)).map(t)]); },
    go: (s, c, a, b) => { if (a === 'x:leg') s.le[c.me] = 0; else if (a) a.e = 0; else return; if (b === 'x:leg') { s.le[c.me] = 1; say(s, LEGENDS[s.lg[c.me]].n + ' is Empowered'); } else E.empower(s, b); } });
  J('kennenstormofshuriken', 'conq', { x: 'a spell in your trash can be played from there this turn for its normal cost', opts: (s, c) => [...new Set(s.tr[c.me])].filter(k => CARDS[k].t === 's' && FX[k].spell).map(k => ['t:' + k]), go: (s, c, k) => { s.n[c.me].fl = k; say(s, CARDS[k].n + ' gains Flow'); } });
  const gearOn = f => (s, c) => s.g.filter(g => g.o === c.me && CARDS[g.c].eq && f(g)).flatMap(g => own(s, c.me).filter(u => u.i !== g.at).map(u => ['g' + g.i, 'u' + u.i])), put = (s, c, g, u) => { if (g && u) E.attach(s, g, u); };
  J('#grandmasteratarms', 'act', { cost: '1T', x: 'attach a loose Equipment of yours to one of your units', opts: gearOn(g => !g.at), go: put });
  J('#grandmasteratarms', 'act', { cost: 'T', x: 'move an attached Equipment of yours to another of your units', opts: gearOn(g => g.at), go: put });
  J('@forgeofthefluft', 'act', { cost: 'T', unit: 1, x: 'attach an Equipment you control to a unit you control', opts: gearOn(() => 1), go: put }); FX['@forgeofthefluft'].tx = ['While you control this, you may exhaust your legend to attach one of your Equipment to one of your units'];
  J('#deceiver', 'conqY', { may: 1, pay: E.costOf('TD'), x: 'you may exhaust this and discard 1 to play a ready Temporary copy of a unit there', opts: (s, c) => E.canLand(s, c.b) ? at(s, c.b).map(u => ['u' + u.i]) : [], go: (s, c, a) => { if (!a || a.l === 'B') return; const t = E.token(s, c.me, 'reflection', a.l, 1, a.c); if (t) t.tm = 1; } });
  J('#greenfather', 'conqY', { may: 1, pay: E.costOf('T'), x: 'you may exhaust this to turn that battlefield into a Brush', opts: (s, c) => s.bf[c.b] === 'brush' ? [] : [[]], go: (s, c) => { s.bf[c.b] = 'brush'; s.brushed = (s.brushed || '') + c.b; say(s, 'That battlefield becomes a Brush'); } });

  // Tokens and data the gallery doesn't carry
  Object.assign(CARDS, {
    mechtoken: { n: 'Mech', t: 'u', d: 'm', e: 0, m: 3, tok: 1, tags: 'mech' }, sand: { n: 'Sand Soldier', t: 'u', d: 'o', e: 0, m: 2, tok: 1, tags: 'sandsoldier' }, tentacle: { n: 'Tentacle', t: 'u', d: 'h', e: 0, m: 1, tok: 1 },
    clone: { n: 'Shadow Clone', t: 'u', d: 'f', e: 0, m: 0, tok: 1 }, bird: { n: 'Bird', t: 'u', d: 'o', e: 0, m: 1, tok: 1, tags: 'bird', k: { deflect: 1 } }, gold: { n: 'Gold', t: 'g', d: 'h', e: 0, tok: 1 }, bomb: { n: 'Bomb', t: 'g', d: 'f', e: 0, tok: 1, dep: 1, tags: 'bomb' }
  });
  FX.entrenchedboar.tx = ['May enter ready, but then it can’t move this turn'];
  for (const k in CARDS) { // equip costs, Flow, Empower and Repeat from the card data; then the words
    const c = CARDS[k], f = FX[k] || (FX[k] = { ...E.NONE, on: [], act: [], st: [], aura: [], cost: [], er: [], f: { plain: 1 }, tx: [] }); c.tags = c.tags || '';
    if (c.eqc && !f.eq) f.eq = E.costOf(c.eqc); if (c.rep && !f.rep) E.part(f, 'rep ' + c.rep); if (c.flow && !f.flow) E.part(f, 'flow ' + c.flow);
    if (c.eq && f.eq) f.tx.unshift('Equip (' + E.costText(f.eq) + (f.eq2 ? ', or ' + E.costText(f.eq2) : '') + ')' + (c.mb ? ': +' + c.mb + ' Might' : ''));
    if (c.x === undefined || c.x === null || c.x === '') { const t = f.tx.filter(x => x && x.trim() && !/: ?$/.test(x)).map(x => x.trim().replace(/\.?$/, '.')).join(' '); if (f.on.length || f.act.length || f.spell || f.wear) f.f.nil = 0; c.x = f.f.nil && !t ? 'Its text does nothing that matters this turn.' : t; }
  }
  for (const [D, p] of [[LEGENDS, '#'], [FIELDS, '@']]) for (const k in D) if (!D[k].x) { const f = FX[p + k]; D[k].x = f && f.tx.filter(x => x && x.trim()).map(x => x.trim().replace(/\.?$/, '.')).join(' ') || 'No effect this turn.'; if (p === '@') D[k].x = D[k].x.replace('When it conquers', 'When you conquer here').replace(/^When played/, 'When'); }
})();
