// Rules engine and solver. No DOM in here. What each card does is written in fx.js.
// Player 0 is you (the turn player). Player 1 is the opponent. They have no Energy, but they can play facedown cards for free.
//
// An action is { t, p:[tokens] }. Tokens: 'u7' unit, 'g8' gear, 'l0' / 'l1' battlefield, 'lB' base, 'h:card' hand card,
// 't:card' trash card, 'k0' item on the chain, 'r:f' rune, 'x:...' option. The interface narrows legal(s) one token at a time.
const Engine = (() => {
  const FX = {}, NONE = { on: [], act: [], st: [], aura: [], cost: [], er: [], f: {} };
  const fx = c => FX[c] || NONE;
  const LOCS = ['B', 0, 1], loc = l => 'l' + l;
  const at = (s, l, o) => s.u.filter(u => u.l === l && (o === undefined || u.o === o));
  const own = (s, me = 0) => s.u.filter(u => u.o === me);
  const byId = (s, id) => s.u.find(u => u.i === id) || s.g.find(g => g.i === id);
  const tokId = t => +t.slice(1);
  const isG = x => CARDS[x.c].t === 'g' && x.at !== undefined;
  const field = (s, l) => l === 'B' || l === undefined ? null : s.bf[l];
  const where = (s, x) => { if (x.at) { const u = byId(s, x.at); return u ? u.l : 'B'; } return x.l; };
  const worn = (s, u) => u.o === undefined ? [] : s.g.filter(g => g.at === u.i);
  const tag = (s, u, t) => (CARDS[u.c].tags || '').split(' ').includes(t) || (t === 'mech' && worn(s, u).some(g => fx(g.c).f.mech));

  // ---------- setup ----------
  // What's left of a 12-rune deck, as near to six of each domain as the runes in play allow. The shuffle depends only on the puzzle,
  // so everyone channels the same runes and Undo can't change them.
  function runeDeck(p, o) {
    const have = [...(o ? p.orunes || '' : p.runes)], [a, b = a] = LEGENDS[o ? p.oleg : p.leg].d, left = Math.max(0, 12 - have.length), k = Math.min(left, Math.max(0, 6 - have.filter(x => x === a).length));
    const d = [...a.repeat(k) + b.repeat(left - k)]; let h = 2166136261 + o; for (const ch of [p.title, p.leg, p.oleg, p.bf, p.runes, p.hand].join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rnd = m => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) % m; };
    for (let i = d.length - 1; i > 0; i--) { const j = rnd(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d.join('');
  }
  function start(p) {
    const s = {
      V: 8, pts: p.pts.slice(), xp: [p.xp || 0, 0], bf: p.bf.slice(), ctrl: [null, null], sc: [[0, 0], [0, 0]], con: [null, null],
      u: [], g: [], hand: [p.hand.slice(), p.ohand.slice()], hid: [], tr: [(p.tr || []).slice(), (p.otr || []).slice()],
      r: [{}, {}], rd: p.rdeck || [runeDeck(p, 0), runeDeck(p, 1)], po: [{}, {}], e: [0, 0], se: 0, es: 0, eu: 0, dr: 0, lg: [p.leg, p.oleg], lx: [0, 1], le: [p.lemp || 0, 0],
      n: [{}, {}], sd: null, q: [], tq: [], st: [], bb: -1, pri: 0, np: 0, cs: 0, id: 1, win: 0, lost: 0, log: null
    };
    for (const h of p.hid || []) s.hid.push({ c: h.c, l: h.l, o: 0 });
    for (const h of p.ohid || []) s.hid.push({ c: h.c, l: h.l, o: 1 });
    for (const ch of p.runes) s.r[0][ch] = (s.r[0][ch] || 0) + 1;
    for (const ch of p.orunes || '') s.r[1][ch] = (s.r[1][ch] || 0) + 1;
    s.e[0] = p.e === undefined ? p.runes.length : p.e;
    if (p.oe) { s.e[1] = p.oe; s.oh = 1; } // they kept runes ready, so they can answer from hand too
    for (const [c, o, l, f = {}] of p.u) {
      if (CARDS[c].t === 'g') { const g = putG(s, c, o, l, f.x); if (f.on) g.at = s.u[f.on - 1].i; if (f.e) g.e = 1; continue; }
      const u = put(s, c, o, l, f.x); if (f.b) u.b = 1; if (f.e) u.e = 1; if (CARDS[c].tok) u.tok = 1;
      if (l !== 'B') { s.ctrl[l] = o; if (o === 0) s.sc[0][l] = 1; } // you already scored what you held
    }
    for (const u of s.u) if (might(s, u) >= 5) u.my = 1;
    s.cg = [...s.hand[0], ...s.hid.map(h => h.c), ...s.tr[0], ...s.u.map(u => u.c), ...s.g.map(g => g.c)].some(c => c !== 'gold' && /gear/i.test(CARDS[c].x || '')) ? 1 : 0; // spending Gold early could be wrong
    return s;
  }
  // Unit fields: x exhausted, d damage, s stunned, t Might this turn, w Might this combat, a Assault, h Shield this combat, hs Shield this turn, g Ganking,
  // b buffs, bm base Might, e Empowered, tk Tank (1 turn, 2 combat), ks Assault = Shield, m moves, z in this combat, ab ability used, df Deflect, tok token,
  // tm Temporary, nm can't move, sv saved from death, pv prevent, dd double damage, kd dies to any damage, im can't be chosen, my is Mighty, dy dying, ow owner if not o
  function put(s, c, o, l, x) {
    const u = { i: s.id++, c, o, l, x: x ? 1 : 0, d: 0, s: 0, t: 0, w: 0, a: 0, g: 0, b: 0, m: 0, h: 0, hs: 0, z: 0, bm: 0, e: 0, tk: 0, ks: 0, ab: 0 };
    s.u.push(u); return u;
  }
  function putG(s, c, o, l, x) { const g = { i: s.id++, c, o, l, x: x ? 1 : 0, at: 0, e: 0 }; s.g.push(g); return g; }
  function clone(s) {
    return {
      ...s, pts: s.pts.slice(), xp: s.xp.slice(), ctrl: s.ctrl.slice(), sc: [s.sc[0].slice(), s.sc[1].slice()], con: s.con.slice(), bf: s.bf.slice(),
      u: s.u.map(u => ({ ...u })), g: s.g.map(g => ({ ...g })), hand: [s.hand[0].slice(), s.hand[1].slice()], tr: [s.tr[0].slice(), s.tr[1].slice()],
      r: [{ ...s.r[0] }, { ...s.r[1] }], rd: s.rd.slice(), po: [{ ...s.po[0] }, { ...s.po[1] }], e: s.e.slice(), lx: s.lx.slice(), le: s.le.slice(), n: [{ ...s.n[0] }, { ...s.n[1] }],
      sd: s.sd ? { ...s.sd, k: s.sd.k.slice() } : null, q: s.q.map(q => ({ ...q })), tq: s.tq.map(q => ({ ...q })), st: s.st.map(q => ({ ...q })), hid: s.hid.slice(), log: s.log ? [] : null
    };
  }
  const say = (s, m, k) => { if (s.log) s.log.push({ m, k: k || '' }); };
  const nm = u => CARDS[u.c].n;
  const who = u => (u.o ? 'their ' : 'your ') + nm(u);
  const cap = t => t ? t[0].toUpperCase() + t.slice(1) : t;
  const Who = u => cap(who(u));
  const You = me => me ? 'The opponent' : 'You', vb = (me, v) => me ? v + (/(s|ch|sh)$/.test(v) ? 'es' : 's') : v;
  const place = (s, l) => l === 'B' ? 'base' : FIELDS[s.bf[l]].n;
  const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

  // ---------- derived stats ----------
  const ctx = u => ({ me: u.o, u: u.i, l: u.l, c: u.c });
  const role = (s, u) => u && s.sd && s.sd.c && s.sd.b === u.l ? (u.o === s.sd.atk ? 'atk' : 'def') : '';
  const mates = (s, u) => s.u.filter(v => v !== u && v.o === u.o && v.l === u.l);
  const GR = { assault: 'a', gank: 'g', tank: 'tk', deflect: 'df', disarm: 'da' };
  const ok = (s, a, c) => !a.if || a.if.every(f => f(s, c));
  const val = (n, s, c) => typeof n === 'function' ? n(s, c) : n;
  // Everything that adds k to unit u: k is 'm' for Might, or a keyword
  function extra(s, u, k, raw) {
    let n = 0; const me = ctx(u);
    for (const a of fx(u.c).st) if (a.k === k && (!raw || !a.if || !a.role) && ok(s, a, me)) n += val(a.n, s, me);
    for (const g of s.g) {
      if (g.at === u.i) {
        const c = CARDS[g.c], W = fx(g.c).wear;
        if (k === 'm') n += (c.mb || 0) * (u.c === 'gearhead' ? 2 : 1);
        if (W) for (const a of W.st) if (a.k === k && ok(s, a, me)) n += val(a.n, s, me);
        if (W && W.aura.length) for (const v of s.u) if (v.i === g.at) for (const a of W.aura) if (a.k === k && a.m(s, ctx(v), u)) n += a.n;
      } else for (const a of fx(g.c).aura) if (a.k === k && a.m(s, ctx(g), u) && ok(s, a, ctx(g))) n += val(a.n, s, ctx(g));
    }
    for (const v of s.u) for (const a of fx(v.c).aura) if (a.k === k && a.m(s, ctx(v), u) && ok(s, a, ctx(v))) n += val(a.n, s, ctx(v));
    for (const o of [0, 1]) for (const a of fx('#' + s.lg[o]).aura) if (a.k === k && a.m(s, { me: o, u: 0, l: 'B' }, u) && ok(s, a, { me: o, leg: 1 })) n += val(a.n, s, { me: o });
    if (u.l !== 'B') for (const a of fx('@' + s.bf[u.l]).aura) if (a.k === k && a.m(s, { me: u.o, u: 0, l: u.l }, u)) n += a.n;
    return n;
  }
  const kw = (s, u, k) => ((CARDS[u.c].k || {})[k] || 0) + (u[GR[k]] || 0) + extra(s, u, k);
  const tank = (s, u) => kw(s, u, 'tank');
  const shield = (s, u) => kw(s, u, 'shield') + u.h + u.hs;
  function assault(s, u) { let n = kw(s, u, 'assault'); if (u.c === 'warmonger' && u.l !== 'B') n += at(s, u.l, 1 - u.o).length; if (u.ks) n += shield(s, u); return n; }
  function might(s, u, raw) {
    if (!u) return 0; if (u.at !== undefined) return 0;
    const f = field(s, u.l), r = raw ? '' : role(s, u);
    let m = (u.bm || CARDS[u.c].m || 0) + u.b * (1 + (s.n[u.o].su || 0)) + u.t + u.w + extra(s, u, 'm', raw);
    if (u.c === 'elder' && u.b) m++;
    if (r === 'atk') m += assault(s, u);
    if (r === 'def') m += shield(s, u);
    if (r === 'def' && f === 'waste' && !mates(s, u).length) m -= 2;
    if (u.s && m > 1 && u.l !== 'B' && at(s, u.l, 1 - u.o).some(v => v.c === 'leonazealot')) m = Math.max(1, m - 8);
    return Math.max(0, m);
  }
  const mighty = (s, u) => might(s, u) >= 5;
  const ganks = (s, u) => kw(s, u, 'gank');
  const immune = u => u.c === 'kayn' && u.m >= 2;
  const lethal = (s, u) => s.u.some(v => v.o !== u.o && v.c === 'elderdragon') ? 1 : Math.max(1, might(s, u) - u.d);
  const pacifist = (s, u) => u.s || ['galio', 'graves', 'ezrealdashing'].includes(u.c) || (u.c === 'oriannaexquisite' && !s.g.some(g => g.o === u.o && where(s, g) === u.l))
    || (u.c === 'sacredprotector' && (u.l === 'B' || mates(s, u).length !== 1)) || (u.l !== 'B' && at(s, u.l, 1 - u.o).some(v => v.c === 'vilemaw' && might(s, v, 1) > might(s, u, 1)));
  const total = (s, p) => at(s, s.sd.b, p).reduce((a, u) => a + (pacifist(s, u) ? 0 : might(s, u)), 0);
  // The extra Power player `me` must pay to choose x with a spell or ability
  function deflect(s, x, me) {
    if (x.o === me) return 0; if (field(s, where(s, x)) === 'heishoshelloftheworld') return 0;
    return x.at !== undefined ? s.u.filter(v => v.o === x.o && v.c === 'watchfulcurator').length : kw(s, x, 'deflect');
  }
  function choosable(s, x, me) {
    if (x.o === me) return true; if (x.im || x.at !== undefined) return !x.im;
    const f = fx(x.c).f; if (f.ward && (f.ward === 1 || (f.ward === 'calm' ? !role(s, x) : s.xp[x.o] >= f.ward))) return false;
    return !s.u.some(v => v !== x && v.c === 'wildclaw' && v.o === x.o && v.l === x.l && v.l !== 'B' && might(s, x) < might(s, v));
  }

  // ---------- selectors ----------
  // First letter: m yours, e the opponent's, a anyone's. Then: o another, b at a battlefield, h another here, hh here, z in base, w somewhere else.
  const srcLoc = (s, c) => { const x = c.u && byId(s, c.u); return x ? where(s, x) : c.u && !c.dead ? undefined : c.l; };
  const SIDE = { m: (u, me) => u.o === me, e: (u, me) => u.o !== me, a: () => true };
  const POS = {
    '': () => true, o: (s, c, u) => u.i !== c.u, b: (s, c, u) => u.l !== 'B', ob: (s, c, u) => u.l !== 'B' && u.i !== c.u, z: (s, c, u) => u.l === 'B',
    h: (s, c, u) => { const l = srcLoc(s, c); return u.i !== c.u && u.l === l && (l !== 'B' || u.o === c.me); }, hh: (s, c, u) => { const l = srcLoc(s, c); return u.l === l && (l !== 'B' || u.o === c.me); },
    w: (s, c, u) => u.l !== srcLoc(s, c)
  };
  const FIL = {
    x: (s, u) => u.x, r: (s, u) => !u.x, b: (s, u) => u.b, nb: (s, u) => !u.b || fx(u.c).f.many, s: (s, u) => u.s, eq: (s, u) => worn(s, u).length, tok: (s, u) => u.tok, nt: (s, u) => !u.tok, tm: (s, u) => temp(u),
    my: (s, u) => mighty(s, u), mv: (s, u) => u.m, atk: (s, u) => role(s, u) === 'atk', e: (s, u) => u.e, ne: (s, u) => !u.e, ng: (s, u) => !ganks(s, u), ntm: (s, u) => !temp(u), nd: (s, u) => !tag(s, u, 'dragon'), dep: (s, u) => CARDS[u.c].dep, equip: (s, u) => CARDS[u.c].eq,
    pet: (s, u) => ['bird', 'cat', 'dog', 'poro'].some(t => tag(s, u, t)), alone: (s, u) => !mates(s, u).length, champ: (s, u) => CARDS[u.c].ch, tank: (s, u) => tank(s, u), dm: (s, u) => u.d, cmb: (s, u) => role(s, u), wk: (s, u, c) => { const me = c.u && byId(s, c.u); return me && might(s, u) < might(s, me); },
    wkE: (s, u, c) => (CARDS[u.c].e || 0) <= might(s, byId(s, c.u)), crowd: (s, u) => at(s, u.l).length >= 4, pet9: (s, u) => ['bird', 'cat', 'dog', 'poro', 'ivern'].some(t => tag(s, u, t)), on: (s, g) => g.at,
    vf: (s, u) => (role(s, u) && at(s, u.l, 1 - u.o).some(v => CARDS[v.c].d.includes('f'))) || s.st.some(q => q.k === 's' && q.me !== u.o && CARDS[q.c].d.includes('f') && (q.p || []).includes('u' + u.i))
  };
  const temp = u => u.tm || CARDS[u.c].tm || (CARDS[u.c].k || {}).temporary;
  // 'eb:m3:s' -> { base, side, pos, fil }.  Also gear (g mg mgo eg), either (ug mug eug), places (lb lo lm le lz), trash (tu ts tg th tc), chain (k k4 ka)
  const TAGS = new Set(); // creature types some card asks for (dev/test.html checks they exist)
  function sel(txt) {
    const [b, ...f] = txt.split(':'), fil = f.map(x => {
      const m = /^([me])(\d+)$/.exec(x);
      if (m) return m[1] === 'm' ? (s, u) => might(s, u) <= +m[2] : (s, u) => (CARDS[u.c].e || 0) <= +m[2];
      if (FIL[x]) return FIL[x]; if (/^d[fcmbho]$/.test(x)) return (s, u) => CARDS[u.c].d.includes(x[1]); TAGS.add(x); return (s, u) => tag(s, u, x);
    });
    const S = { b, txt, fil };
    if (/^[mea](o|b|ob|z|h|hh|w)?$/.test(b)) { S.k = 'u'; S.side = SIDE[b[0]]; S.pos = POS[b.slice(1)]; S.m = (s, c, u) => S.side(u, c.me) && S.pos(s, c, u) && fil.every(f => f(s, u, c)); }
    return S;
  }
  function pool(s, S, c) {
    const b = S.b, f = x => S.fil.every(g => g(s, x, c)), me = c.me, near = x => c.hl === undefined || c.free || where(s, x) === c.hl;
    if (S.k === 'u') return s.u.filter(u => S.m(s, c, u) && near(u) && choosable(s, u, me)).map(u => 'u' + u.i);
    if (b[0] === 'l') return LOCS.filter(l => b === 'la' ? 1 : b === 'lz' ? (l === 'B' || (s.ctrl[l] === me && canLand(s, l))) : l !== 'B' && (b === 'lb' || (b === 'lo' && !at(s, l).length) || (b === 'lm' && s.ctrl[l] === me) || (b === 'le' && s.ctrl[l] === 1 - me && at(s, l, 1 - me).length) || (b === 'lu' && at(s, l, me).length) || (b === 'lf' && at(s, l, 1 - me).length)))
      .filter(l => c.hl === undefined || c.free || b === 'lo' || l === c.hl).map(loc);
    if (b[0] === 't') return [...new Set(s.tr[me])].filter(k => trashFit(b, k)).map(k => 't:' + k);
    if (b[0] === 'k') return s.st.map((q, i) => [q, i]).filter(([q, i]) => q.me !== me && !(q.k === 's' && fx(q.c).f.sure) && (b === 'ka' ? hits(s, q, me) : q.k === 's' && (b !== 'k4' || ((CARDS[q.c].e || 0) <= 4 && (CARDS[q.c].p || 0) <= 1)) && (b !== 'ke4' || CARDS[q.c].e <= 4) && (b !== 'kp2' || CARDS[q.c].p >= 2))).map(([, i]) => 'k' + i);
    const out = [], hg = x => (b.startsWith('mug') || b.startsWith('mgo') ? x.i !== c.u : true) && f(x) && near(x) && choosable(s, x, me) && (b[0] === 'm' ? x.o === me : b[0] === 'e' ? x.o !== me : true) && (!b.endsWith('h') || where(s, x) === srcLoc(s, c));
    if (b.includes('u')) out.push(...s.u.filter(hg).map(u => 'u' + u.i));
    out.push(...s.g.filter(hg).map(g => 'g' + g.i)); return out;
  }
  const trashFit = (b, k) => { const c = CARDS[k]; return b === 'tu' ? c.t === 'u' : b === 'ts' ? c.t === 's' : b === 'tg' ? c.t === 'g' : b === 'th' ? c.hide : b === 'tpet' ? c.t === 'u' && /bird|cat|dog|poro/.test(c.tags || '') : b === 'tug' ? c.t !== 's' : b === 'teq' ? !!c.eq : true; };
  const hits = (s, q, me) => (q.p || []).some(t => /^[ug]\d/.test(t) && (x => x && x.o === me)(byId(s, tokId(t))));

  // ---------- costs ----------
  const NIL = { e: 0, p: 0, a: 0 };
  const mix = (...cs) => { const o = { e: 0, p: 0, a: 0 }; for (const c of cs) if (c) for (const k in c) o[k] = typeof c[k] === 'number' ? (o[k] || 0) + c[k] : c[k]; return o; };
  const en = (s, me = 0, kind) => s.e[me] + (me ? 0 : (s.sd ? s.se : 0) + (kind === 's' ? s.es : 0) + (kind === 'u' ? s.eu : 0));
  const count = o => Object.values(o).reduce((a, b) => a + b, 0);
  const runes = (s, me = 0) => count(s.r[me]);
  function spend(s, me, e, kind) {
    if (!me) { const use = k => { const n = Math.min(s[k], e); s[k] -= n; e -= n; }; if (kind === 's') use('es'); if (kind === 'u') use('eu'); if (s.sd) use('se'); }
    s.e[me] -= e;
  }
  // Every distinct way to pay p Power of the given domains and a Power of any domain: [{ r:{domain:n}, l:1 if the legend pays }]
  function ways(s, me, doms, p, a, kind) {
    if (!p && !a) return [{ r: {}, l: 0 }];
    const have = {}; for (const d in s.r[me]) if (s.r[me][d]) have[d] = s.r[me][d]; for (const d in s.po[me]) if (s.po[me][d] && (d.length === 1 && d !== 'u' && d !== 'g' || (d === 'u' && kind && kind !== 's') || (d === 'g' && kind === 'g'))) add(have, d, s.po[me][d]);
    const run = (p, a, l) => {
      const out = [], seen = new Set(), sp = [...new Set([...doms, 'a', 'u', 'g'])].filter(d => have[d]), all = Object.keys(have);
      const go = (list, i, left, r, next) => {
        if (!left) return next(r); if (i === list.length) return;
        for (let k = Math.min(left, have[list[i]] - (r[list[i]] || 0)); k >= 0; k--) go(list, i + 1, left - k, k ? { ...r, [list[i]]: (r[list[i]] || 0) + k } : r, next);
      };
      go(sp, 0, p, {}, r1 => go(all, 0, a, r1, r => { const t = Object.keys(r).sort().map(d => d + r[d]).join(); if (!seen.has(t)) { seen.add(t); out.push({ r, l }); } })); return out;
    };
    const out = run(p, a, 0);
    if (!me && kind === 's' && s.lg[0] === 'voidd' && !s.lx[0]) out.push(...(p ? run(p - 1, a, 1) : run(p, a - 1, 1)));
    return out;
  }
  const wayTok = w => 'x:pay:' + Object.entries(w.r).map(([d, n]) => d.repeat(n)).join('') + (w.l ? '+L' : '');
  function payP(s, me, y) {
    if (!y) return;
    for (const d in y.r) { let n = y.r[d]; add(s.n[me], 'pw', n); const k = Math.min(n, s.po[me][d] || 0); if (k) { s.po[me][d] -= k; n -= k; } if (n) { s.r[me][d] -= n; s.rd[me] += d.repeat(n); fire(s, 'rrune', me, {}); } }
    if (y.l) { s.lx[me] = 1; add(s.n[me], 'pw'); }
  }
  // Costs with something to choose. Each gives the tokens that can pay it.
  const PICK = {
    K: (s, me, c) => own(s, me).filter(u => u.i !== c.u).map(u => 'u' + u.i), G: (s, me, c) => s.g.filter(g => g.o === me && g.i !== c.u).map(g => 'g' + g.i), Z: (s, me, c) => PICK.K(s, me, c).concat(PICK.G(s, me, c)),
    E: (s, me) => own(s, me).filter(u => !u.x).map(u => 'u' + u.i), M: (s, me) => own(s, me).filter(u => !u.x && mighty(s, u)).map(u => 'u' + u.i), Y: (s, me) => own(s, me).filter(u => mighty(s, u)).map(u => 'u' + u.i), P: (s, me) => own(s, me).filter(u => FIL.pet(s, u)).map(u => 'u' + u.i),
    R: (s, me) => s.g.filter(g => g.o === me && !g.tok).map(g => 'g' + g.i), V: (s, me) => own(s, me).map(u => 'u' + u.i), B: (s, me) => own(s, me).filter(u => u.b).map(u => 'u' + u.i),
    D: (s, me, c) => { const h = s.hand[me].slice(); if (c.from === 'hand') h.splice(h.indexOf(c.c), 1); const o = [...new Set(h)]; return (c.dk ? o.filter(k => CARDS[k].t === c.dk) : o).map(k => 'h:' + k); }, H: (s, me) => [...new Set(s.tr[me])].filter(k => CARDS[k].t === 'u').map(k => 't:' + k), I: (s, me) => [...new Set(s.tr[me])].filter(k => CARDS[k].t !== 's').map(k => 't:' + k)
  };
  function costs(s, me, C, doms, c, kind) {
    const x = c.u && byId(s, c.u);
    if (en(s, me, kind) < C.e || (C.X || 0) > s.xp[me]) return [];
    if (C.T && (c.leg ? s.lx[me] : !x || x.x)) return []; if (C.L && s.lx[me]) return [];
    if (C.Q && !(x && x.b)) return []; if (C.U && !(c.leg ? s.le[me] : x && x.e)) return []; if (C.S && !x) return []; if (C.J && s.tr[me].length < C.J) return [];
    const w = ways(s, me, C.doms || doms, C.p || 0, C.a || 0, kind); if (!w.length) return [];
    let tk = [[]]; for (const k in PICK) for (let i = 0; i < (C[k] || 0); i++) { const o = PICK[k](s, me, c); tk = tk.flatMap(t => o.filter(y => !t.includes(y) || (y[0] === 'h' && s.hand[me].filter(h => 'h:' + h === y).length > 1)).map(y => [...t, y])); }
    return tk.flatMap(t => w.map(y => ({ tk: t, y, end: w.length > 1 ? [wayTok(y)] : [] })));
  }
  // Pays C. Returns what was sacrificed, for effects that ask.
  function pay(s, me, C, c, tk, y, kind) {
    const x = c.u && byId(s, c.u), was = [];
    spend(s, me, C.e, kind); payP(s, me, y); if (C.X) s.xp[me] -= C.X;
    if (C.T) { if (c.leg) s.lx[me] = 1; else tap(s, x); } if (C.L) s.lx[me] = 1;
    if (C.Q) x.b--; if (C.U) { if (c.leg) s.le[me] = 0; else x.e = 0; } if (C.J) { s.tr[me].splice(0, C.J); fire(s, 'recy', me, {}); }
    let i = 0;
    for (const k in PICK) for (let j = 0; j < (C[k] || 0); j++) {
      const t = tk[i++], v = /^[ug]/.test(t) ? byId(s, tokId(t)) : t.slice(2);
      if (v && v.c) was.push({ c: v.c, m: v.at === undefined ? might(s, v) : 0, l: v.l });
      if ('KGZYP'.includes(k)) kill(s, v); else if (k === 'E' || k === 'M') tap(s, v); else if (k === 'R' || k === 'V') bounce(s, v); else if (k === 'B') { v.b--; say(s, 'You spend the buff on ' + nm(v)); } else if (k === 'D') { was.push({ c: v }); discard(s, me, v); } else if (k === 'H' || k === 'I') { s.tr[me].splice(s.tr[me].indexOf(v), 1); was.push({ c: v }); if (k === 'H') fire(s, 'recy', me, {}); }
    }
    if (C.S && x) kill(s, x); return was;
  }
  const other = (s, o, pred) => s.u.some(u => u.o === o && pred(u));
  // Energy cost of card c for player me
  function energy(s, me, c, l) {
    const k = CARDS[c], cc = { me, c, l, u: 0 }; let e = k.e || 0, n = s.n[me];
    for (const a of fx(c).cost) if (ok(s, a, cc)) e -= val(a.n, s, cc);
    if (c === 'ram') e = Math.max(1, e);
    const min1 = d => { if (e > 1) e = Math.max(1, e - d); };
    if (k.t === 's') {
      for (const u of s.u) if (u.o === me) { if (u.c === 'apprentice' && u.l !== 'B') min1(1); if (u.c === 'appliedresearchers' && u.e) min1(1); if (u.c === 'vexcheerless' && role(s, u)) min1(1); }
      for (const g of s.g) if (g.o !== me && g.c === 'helmofsuppression') e++;
      if (other(s, 1 - me, u => u.c === 'vexcheerless' && role(s, u))) e++;
      e -= n.ns || 0;
    }
    if (k.t === 'u') { if ((k.tags || '').split(' ').includes('dragon')) for (const u of own(s, me)) if (u.c === 'heraldofscales') min1(2); e -= n.nu || 0; if (field(s, l) === 'circle' && !n.hc) e--; }
    if (k.t === 'g') { if (own(s, me).some(u => u.c === 'oriannamechanicalmarvel' && u.l !== 'B') && !n.om) e--; if (s.bf.some((f, b) => f === 'ornnsforge' && s.ctrl[b] === me) && !n.gp) e--; }
    if (n.heron) e -= 2;
    return Math.max(0, e);
  }
  function powerOf(s, me, c) {
    const k = CARDS[c], n = s.n[me]; let p = k.p || 0; for (const a of fx(c).cost) if (a.p && ok(s, a, { me, c, u: 0 })) p -= val(a.p, s, { me, c, u: 0 });
    if (k.t === 's' && own(s, me).some(u => (u.c === 'appliedresearchers' && u.e) || (u.c === 'vexcheerless' && role(s, u)))) p--;
    if (k.t === 'u' && n.nu) p--; if (n.heron) p -= 2; if (k.t === 'g' && p && own(s, me).some(u => u.c === 'oriannamechanicalmarvel' && u.l !== 'B') && !n.om) p--;
    return Math.max(0, p) + (k.t === 's' && other(s, 1 - me, u => u.c === 'vexcheerless' && role(s, u)) ? 1 : 0);
  }

  // ---------- primitive effects ----------
  // src: { me, sp: a spell, gear: from a gear }
  function hurt(s, u, n, src = {}) {
    if (!u || u.at !== undefined || !s.u.includes(u) || n <= 0) return;
    if (s.n[0].nd || s.n[1].nd || immune(u) || (u.c === 'wolfamb' && u.e && !role(s, u)) || (u.c === 'esteemedhierophant' && src.me !== u.o && runes(s, u.o) >= 7)) { say(s, nm(u) + ' takes no damage'); return; }
    if (u.l !== 'B' && field(s, u.l) === 'gate') n++;
    if (src.me !== undefined) {
      n += own(s, src.me).filter(v => v.c === 'anniefiery').length + (src.bd || 0) + 3 * s.g.filter(g => g.at && g.o === src.me && g.c === 'rabadonsdeathcrown').length;
      if (src.gear) n += own(s, src.me).filter(v => v.c === 'ziggsshortfused').length;
    }
    if (u.dd) n *= 2;
    if (u.np) { u.np = 0; say(s, 'The damage to ' + who(u) + ' is prevented'); return; }
    if (u.pv) { const k = Math.min(u.pv, n); u.pv -= k; n -= k; if (!n) { say(s, 'The damage to ' + who(u) + ' is prevented'); return; } }
    u.d += n; if (src.sp) u.hb = src.me + 1; say(s, n + ' damage to ' + who(u));
    if (u.kd || s.n[0].id || s.n[1].id) kill(s, u);
  }
  const leave = (s, u) => { const i = s.u.indexOf(u); if (i >= 0) s.u.splice(i, 1); for (const g of s.g) if (g.at === u.i) { g.at = 0; g.l = 'B'; } if (u.steal) for (const g of s.g) if (g.by === u.i) { g.o = 1 - g.o; g.by = 0; } };
  function recall(s, u, x) { u.l = 'B'; if (x) tap(s, u); say(s, Who(u) + ' is recalled to base'); }
  // Things that can save a unit if its controller wants: [{ token, label }]
  function saves(s, u) {
    const o = [], me = u.o, can = (d, p, a) => ways(s, me, d, p, a).length;
    if (u.sv === 'f' && can('f', 1, 0)) o.push('x:sv:armory');
    if (s.lg[me] === 'theboss' && !s.lx[me] && u.b && can('', 0, 1)) o.push('x:sv:boss');
    if (s.sd && s.sd.c && u.z && field(s, u.l) === 'altarofblood' && can('', 0, 3)) o.push('x:sv:altar');
    if (u.c === 'mordekaisertwiceslain' && !u.ab) for (const v of own(s, me)) if (v !== u) o.push('x:sv:' + v.i);
    return o;
  }
  function kill(s, u, no) {
    if (!u) return; if (u.at !== undefined) return killG(s, u); if (!s.u.includes(u)) return;
    const ga = worn(s, u).find(g => fx(g.c).f.angel);
    if (ga) { killG(s, ga); u.d = 0; recall(s, u, 1); return; }
    if (u.sv === 1) { u.sv = 0; u.d = 0; recall(s, u, 1); return; }
    const so = s.u.find(v => v !== u && v.c === 'sorakawanderer' && v.o === u.o && v.l === u.l && might(s, u) < might(s, v)); if (so) { u.d = 0; recall(s, u, 1); return; }
    if (!no && saves(s, u).length) { u.dy = 1; return; }
    const r = role(s, u), m = might(s, u), me = u.o, solo = !mates(s, u).length, kept = worn(s, u);
    if (u.c === 'draven' && r) { s.pts[1 - me]++; say(s, 'Draven dies in combat: ' + (me ? 'you score' : 'the opponent scores') + ' 1 point', me ? 'pt' : 'kill'); }
    const d = { l: u.l, m, solo, was: u.c, emp: u.e, bf: u.b, tok: u.tok ? 1 : 0 };
    const dies = [...fx(u.c).on.map((a, i) => [a, u.c, i, 'on']), ...kept.flatMap(g => fx(g.c).wear ? fx(g.c).wear.on.map((a, i) => [a, g.c, i, 'wear']) : [])].filter(([a]) => a.ev === 'die');
    leave(s, u); add(s.n[0], 'died'); add(s.n[me], 'fd'); add(s.n[1 - me], 'ed'); if (u.s) add(s.n[1 - me], 'sk');
    if (!u.tok) { if (u.bz) say(s, Who(u) + ' is banished'); else s.tr[u.ow === undefined ? me : u.ow].push(u.c); }
    say(s, Who(u) + ' dies', 'kill');
    const again = 1 + s.u.filter(v => v.c === 'karthuseternal' && v.o === me).length + s.g.filter(g => g.c === 'detonationamplifier' && g.o === me && g.l === u.l && u.l !== 'B').length;
    for (let k = 0; k < again; k++) for (const [a, c, ix, w] of dies) queue(s, { a: [c, w, ix], me, u: u.i, c: u.c, dead: 1, ...d });
    fire(s, 'udie', me, { it: u.i, ...d }); fire(s, 'edie', 1 - me, { it: u.i, st: u.s, ...d });
    if (u.hb) fire(s, 'skill', u.hb - 1, {});
    if (u.l !== 'B' && s.bf[u.l] === 'blackrosesanctum' && !u.tok && !s.n[me].br) { s.n[me].br = 1; token(s, me, 'recruit', 'B'); }
  }
  function killG(s, g) {
    if (!s.g.includes(g)) return; const l = where(s, g); s.g.splice(s.g.indexOf(g), 1); if (!g.tok) s.tr[g.o].push(g.c); say(s, Who(g) + ' is destroyed', 'kill'); add(s.n[g.o], 'gd');
    fx(g.c).on.forEach((a, i) => { if (a.ev === 'die') queue(s, { a: [g.c, 'on', i], me: g.o, u: g.i, c: g.c, dead: 1, l }); });
  }
  function banish(s, x) { if (!x) return; if (x.at !== undefined) s.g.splice(s.g.indexOf(x), 1); else leave(s, x); say(s, Who(x) + ' is banished'); gone(s, x.ow === undefined ? x.o : x.ow); }
  function bounce(s, u) {
    if (!u || dodge(s, u)) return; const ow = u.ow === undefined ? u.o : u.ow;
    if (u.at !== undefined) { s.g.splice(s.g.indexOf(u), 1); } else { if (!s.u.includes(u)) return; leave(s, u); if (u.l !== 'B' && s.bf[u.l] === 'rippersbay' && s.e[u.o] >= 1) s.q.push({ h: 'bay', me: u.o }); }
    if (!u.tok) s.hand[ow].push(u.c); say(s, Who(u) + (u.tok ? ' is a token, so it’s gone' : ' returns to hand'));
  }
  // Empowered Gangplank turns a stun, -Might or return that chose him into +3 Might
  const dodge = (s, u) => u.c === 'gangplank' && u.e && s.rz && s.rz.includes('u' + u.i) ? (raise(s, u, 3), true) : false;
  const lower = (s, u, n) => { if (u && !dodge(s, u)) { const k = Math.min(n, Math.max(0, might(s, u) - 1)); u.t -= k; say(s, Who(u) + ' gets -' + k + ' Might'); if (k) weak(s, u); } }; // to a minimum of 1
  const sink = (s, u, n) => { if (u && n > 0 && !dodge(s, u)) { u.t -= n; say(s, Who(u) + ' gets -' + n + ' Might'); weak(s, u); } }; // no minimum
  const weak = (s, u) => { for (const v of own(s, 1 - u.o)) if (v.c === 'ahriconfident' && v.l === u.l && v.l !== 'B') selfFire(s, 'weak', v); };
  const raise = (s, u, n) => { if (u && n > 0) { u.t += n; say(s, Who(u) + ' gets +' + n + ' Might'); } };
  function tap(s, u) { if (u.x) return; u.x = 1; if (u.at !== undefined) { fx(u.c).on.forEach((a, i) => { if (a.ev === 'exh') queue(s, { a: [u.c, 'on', i], ...ctx(u) }); }); return; } selfFire(s, 'exh', u); fire(s, 'exhU', u.o, { it: u.i }); }
  function ready(s, u) {
    if (!u || !u.x) return; if (u.c === 'madulithegatekeeper' || s.u.some(v => v.o !== u.o && v.c === 'mageseekerwarden' && v.l !== 'B')) { say(s, Who(u) + ' can’t be readied'); return; }
    u.x = 0; say(s, Who(u) + ' readies'); if (u.at !== undefined) return;
    selfFire(s, 'rdy', u); fire(s, 'rdyU', u.o, { it: u.i });
  }
  const buff = (s, u) => { if (u && u.at === undefined && (!u.b || fx(u.c).f.many)) { u.b++; say(s, Who(u) + ' is buffed'); selfFire(s, 'buffed', u); fire(s, 'buffs', u.o, { it: u.i }); } };
  function stun(s, u, by) {
    if (!u || u.at !== undefined || u.s || dodge(s, u)) return; u.s = 1; say(s, Who(u) + ' is stunned'); if (by === undefined || by === u.o) return;
    fire(s, 'stun', by, { it: u.i, at: u.l });
  }
  function empower(s, u, me) { if (!u || (u.e && u.c !== 'kayle')) return; u.e++; say(s, Who(u) + ' is Empowered'); selfFire(s, 'emp', u); const L = LEGENDS[s.lg[u.o]]; if (L.emp && !s.le[u.o]) { s.le[u.o] = 1; say(s, L.n + ' is Empowered'); } }
  function discard(s, me, c) {
    s.hand[me].splice(s.hand[me].indexOf(c), 1); s.tr[me].push(c); s.n[me].ld = c; say(s, You(me) + ' ' + vb(me, 'discard') + ' ' + CARDS[c].n); add(s.n[me], 'dc');
    fire(s, 'disc', me, {}); fx(c).on.forEach((a, i) => { if (a.ev === 'dme') queue(s, { a: [c, 'on', i], me, u: 0, c, l: 'B', z: 'tr' }); });
  }
  const draw = (s, me, n) => { if (n > 0) { if (!me) s.dr += n; say(s, You(me) + ' ' + vb(me, 'draw') + ' ' + n + (me ? '' : ' (unknown card)')); if (s.hand[me].includes('frigidjewel') || s.g.some(g => g.o === me && g.c === 'frigidjewel')) { const had = (s.n[me].dw || 0) + (me ? 0 : 1); add(s.n[me], 'dw', n); if (had < 2 && had + n >= 2) fire(s, 'draw2', me, {}); } } }; // the turn player's first draw was in the Draw Phase
  const channel = (s, me, n) => { if (n > 0) { if (own(s, me).some(u => u.c === 'seraphicwyvern')) n++; const got = [...s.rd[me].slice(0, n)]; s.rd[me] = s.rd[me].slice(n); for (const d of got) add(s.r[me], d, 1); say(s, You(me) + ' ' + vb(me, 'channel') + ' ' + (got.length === 1 ? got[0] === 'o' ? 'an ' : 'a ' : '') + (got.map(d => (DOMAINS[d] || { n: 'unknown' }).n).join(' and ') || 'no') + (got.length === 1 ? ' rune' : ' runes') + (got.length ? ', exhausted' : ': the rune deck is empty')); } };
  const wake = (s, me, n) => { const k = Math.min(n, Math.max(0, runes(s, me) - s.e[me])); if (k) { s.e[me] += k; say(s, You(me) + ' ' + vb(me, 'ready') + ' ' + k + ' rune' + (k > 1 ? 's' : '')); } };
  const gainXP = (s, me, n) => { if (n > 0) { s.xp[me] += n; add(s.n[me], 'xp', n); say(s, You(me) + ' ' + vb(me, 'gain') + ' ' + n + ' XP'); } };
  function point(s, me, n, why) {
    if (own(s, 1 - me).some(u => u.c === 'tiannacrownguard' && u.l !== 'B')) { say(s, 'Tianna Crownguard stops ' + (me ? 'them' : 'you') + ' from scoring'); return; }
    s.pts[me] += n; say(s, (why ? why + ': ' : '') + You(me).toLowerCase().replace('the opponent', 'the opponent') + ' ' + vb(me, 'score') + ' ' + n + ' (' + s.pts[me] + ')', me ? 'kill' : 'pt');
  }
  const src = c => ({ me: c.me, sp: c.k === 's' ? 1 : 0, bd: c.bd, gear: c.gear });
  function fight(s, a, b, c = {}) { if (!a || !b) return; const x = might(s, a), y = might(s, b), S = src(c); hurt(s, b, x, S); hurt(s, a, y, S); }
  function contest(s, l, o) { if (l !== 'B' && s.con[l] === null && s.ctrl[l] !== o) s.con[l] = o; }
  const canLand = (s, l) => s.bf[l] !== 'rock';
  function canMove(s, u, to, by) {
    if (u.at !== undefined) return to !== 'B' && to !== u.l; if (to === u.l || u.nm) return false;
    if (to === 'B' && (field(s, u.l) === 'lair' || u.c === 'determinedsentry' || s.u.some(v => v.c === 'minotaurreckoner'))) return false;
    return !(by !== undefined && by !== u.o && worn(s, u).some(g => g.c === 'jaggedcutlass'));
  }
  function move(s, u, to, by) {
    if (!u || !canMove(s, u, to, by)) return false; const from = u.l;
    if (u.at !== undefined) { u.l = to; say(s, Who(u) + ' moves to ' + place(s, to), 'move'); fx(u.c).on.forEach((a, i) => { if (a.ev === 'move') queue(s, { a: [u.c, 'on', i], ...ctx(u) }); }); return true; }
    if (field(s, from) === 'bar') raise(s, u, 1);
    u.l = to; u.m++; say(s, Who(u) + ' moves to ' + place(s, to), 'move'); contest(s, to, u.o);
    selfFire(s, 'move', u, { f: from }); if (to !== 'B') selfFire(s, 'mbf', u, { f: from }); if (from !== 'B') selfFire(s, 'mfrom', u, { f: from });
    if (by !== undefined && by !== u.o) fire(s, 'emove', by, { it: u.i });
    return true;
  }
  const entersReady = (s, me, c, l) => { const n = s.n[me], cc = { me, c, l, u: 0 }; return n.er || n.nr || own(s, me).some(u => u.c === 'wurm') || s.u.some(u => u.c === 'firebrand') || fx(c).er.some(a => ok(s, a, cc)) || (s.lg[me] === 'exile' && l !== 'B' && s.ctrl[l] === me) || (s.lg[me] === 'yimaster' && s.xp[me] >= 11); };
  // Everything that cares about a unit being played. Tokens count too (rule 185.2).
  function played(s, u, d = {}) {
    const n = s.n[u.o]; n.fa = 0; n.nr = 0; n.nu = 0; if (field(s, u.l) === 'circle') n.hc = 1; if (u.l !== 'B') n.pb = 1;
    if (n.ral) buff(s, u); if (n.lc) { n.lc = 0; buff(s, u); } if (n.na) { n.na = 0; ready(s, u); buff(s, u); }
    if (u.l !== 'B' && s.bf[u.l] === 'valleyofidols' && !u.b && en(s, u.o) >= 1) s.q.push({ h: 'idols', me: u.o, u: u.i });
    fire(s, 'uplay', u.o, { it: u.i }); if (u.tok) fire(s, 'tplay', u.o, { it: u.i }); fire(s, 'oplay', 1 - u.o, { it: u.i });
  }
  function token(s, me, c, l, r, copy) {
    if (l !== 'B' && !canLand(s, l)) return null;
    if (own(s, me).some(u => u.c === 'heimerdingeracademyinstructor' && u.l !== 'B') && !copy && CARDS[c].m < 3) c = 'mechtoken';
    const twin = own(s, me).some(u => u.c === 'zileantimemage' && u.l !== 'B') && !s.n[me].zi ? (s.n[me].zi = 1, 2) : 1; let u;
    for (let i = 0; i < twin; i++) {
      u = put(s, copy || c, me, l, !(r || own(s, me).some(v => v.c === 'renataglascindustrialist') || entersReady(s, me, c, l))); u.tok = 1; if (temp({ c: u.c })) u.tm = 1; contest(s, l, me);
      say(s, 'A ' + CARDS[u.c].n + ' joins ' + (me ? 'them' : 'you') + ' at ' + place(s, l)); played(s, u);
    } return u;
  }
  function gold(s, me, n, r) { for (let i = 0; i < n; i++) { const g = putG(s, 'gold', me, 'B', !r && !own(s, me).some(v => v.c === 'renataglascindustrialist')); g.tok = 1; } say(s, You(me) + ' ' + vb(me, 'get') + ' ' + n + ' Gold'); }
  function bomb(s, me, l) { if (l === 'B' || l === undefined) return; const g = putG(s, 'bomb', me, l, 0); g.tok = 1; say(s, 'A Bomb lands at ' + place(s, l)); }
  function attach(s, g, u) {
    if (!g || !u || u.at !== undefined) return; if (g.at === u.i) return; g.at = u.i; g.l = 'B'; g.o = u.o; g.jt = 1; say(s, nm(g) + ' is attached to ' + who(u)); selfFire(s, 'attach', u);
  }
  // Take a unit out and play it again
  function blink(s, u, l) {
    if (!u) return; leave(s, u); say(s, Who(u) + ' is banished' + (u.tok ? '' : ', then played again')); if (u.tok) return;
    const o = u.ow === undefined ? u.o : u.ow; enter(s, o, u.c, l === undefined ? u.l : l, {});
  }
  function enter(s, me, c, l, d) {
    const lg = (s.n[me].pl || 0) > 0, u = put(s, c, me, l, !(d.r || entersReady(s, me, c, l))); if (d.nm) u.nm = 1;
    say(s, You(me) + ' ' + vb(me, 'play') + ' ' + CARDS[c].n + (d.hl === undefined ? '' : ' from Hidden') + ' to ' + place(s, l) + (u.x ? '' : ', ready'), 'play'); contest(s, l, me);
    const x = { lg, kick: d.kick, hl: d.hl, was: d.was }; selfFire(s, 'play', u, x); if (kw(s, u, 'weaponmaster')) queue(s, { a: ['*', 'on', KWT.wm], ...ctx(u) });
    played(s, u); return u;
  }

  // ---------- triggers ----------
  const abil = (a, m) => { const f = a[0] === '*' ? FX['*'] : fx(a[0]); let x = a[1] === 'spell' ? f.spell : a[1] === 'wear' ? f.wear.on[a[2]] : f[a[1]][a[2]]; if (m !== undefined && x.modes) x = x.modes[m]; return x; };
  function queue(s, q) { const A = abil(q.a); if (ok(s, A, q)) { q.k = 't'; s.tq.push(q); } }
  function selfFire(s, ev, u, d) {
    const c = ctx(u);
    for (const [k, w, list] of [[u.c, 'on', fx(u.c).on], ...worn(s, u).filter(g => fx(g.c).wear).map(g => [g.c, 'wear', fx(g.c).wear.on])]) list.forEach((a, i) => { if (a.ev === ev || (a.ev === 'ad' && (ev === 'atk' || ev === 'def'))) queue(s, { a: [k, w, i], ...c, ...d }); });
  }
  const NOTME = { uplay: 1, udie: 1, tplay: 1 };
  function fire(s, ev, me, d) {
    for (const v of [...s.u, ...s.g]) if (v.o === me && !v.at && !(NOTME[ev] && d.it === v.i)) fx(v.c).on.forEach((a, i) => { if (a.ev === ev) queue(s, { a: [v.c, 'on', i], ...ctx(v), ...d, l: v.l, dl: d.l, u: v.i }); });
    fx('#' + s.lg[me]).on.forEach((a, i) => { if (a.ev === ev) queue(s, { a: ['#' + s.lg[me], 'on', i], me, u: 0, leg: 1, l: 'B', c: '', ...d }); });
    if (ev === 'skill' || ev === 'conqY' || ev === 'cplay') for (const c of new Set(s.tr[me])) fx(c).on.forEach((a, i) => { if (a.ev === 'T' + ev) queue(s, { a: [c, 'on', i], me, u: 0, c, l: 'B', ...d }); });
  }
  const atField = (s, ev, l, me, d) => { if (l !== 'B') fx('@' + s.bf[l]).on.forEach((a, i) => { if (a.ev === ev) queue(s, { a: ['@' + s.bf[l], 'on', i], me, u: 0, l, c: '', fld: l, ...d }); }); };

  // Every set of choices for ability A: arrays of tokens
  function picks(s, A, c) {
    if (A.modes) return A.modes.flatMap((m, i) => ok(s, m, c) ? A.two ? picks(s, m, c).flatMap(p => A.modes.slice(i + 1).flatMap((n, j) => picks(s, n, c).map(q => ['x:m' + i, ...p, 'x:m' + (i + 1 + j), ...q]))) : picks(s, m, c).map(p => ['x:m' + i, ...p]) : []);
    if (A.opts) return A.opts(s, c);
    let out = [[]];
    A.tg.forEach((sp, i) => {
      out = out.flatMap(p => {
        if (sp.more && p[i - 1] === 'x:none') return [[...p, 'x:none']];
        let o = pool(s, sp.S, c).filter(t => sp.more === 2 ? tokId(t) >= tokId(p[i - 1]) : sp.more ? tokId(t) > tokId(p[i - 1]) : sp.re || !p.includes(t));
        if (sp.rel) { const x = value(s, p[0]), L = x && x.c ? where(s, x) : x; o = o.filter(t => where(s, byId(s, tokId(t))) === L); }
        if (sp.to) { const u = byId(s, tokId(p[i - 1])); o = u ? o.filter(t => canMove(s, u, t === 'lB' ? 'B' : +t[1], c.me)) : []; }
        if (A.ok) o = o.filter(t => A.ok(s, c, [...p, t].map(x => value(s, x)), i));
        const r = o.map(t => [...p, t]); if (sp.opt) r.push([...p, 'x:none']); return r;
      });
    });
    return out.map(p => { while (p.length > 1 && p[p.length - 1] === 'x:none' && p[p.length - 2] === 'x:none') p.pop(); return p; });
  }
  const value = (s, t) => t[0] === 'u' || t[0] === 'g' ? byId(s, tokId(t)) : t[0] === 'l' ? (t === 'lB' ? 'B' : +t[1]) : t[0] === 'h' || t[0] === 't' ? t.slice(2) : t;
  // Do what ability A says with the chosen tokens p. A target that isn't legal any more is skipped (null).
  function go(s, a, c, p, from = 0) {
    const root = abil(a), A = c.mode === undefined ? root : abil(a, c.mode);
    if (A.modes) { // 'x:m0', its targets, maybe 'x:m2', its targets
      const m = +p[0].slice(3); let j = 1; while (j < p.length && !p[j].startsWith('x:m')) j++;
      go(s, a, { ...c, mode: m }, p.slice(1, j)); if (j < p.length) { if (s.q.length) s.q.push({ k: 'cont', a, cx: c, p: p.slice(j), i: 0 }); else go(s, a, c, p.slice(j)); } return;
    }
    if (A.opts) { A.go(s, c, ...p.map(t => value(s, t))); return; }
    const T = p.map((t, i) => { if (t[0] === 'x' || t[0] === 'l') return value(s, t); const sp = A.tg[i]; return !sp || from || pool(s, sp.S, { ...c, relax: 1 }).includes(t) ? value(s, t) : null; }).map(x => x === 'x:none' ? null : x);
    if (!from && p.length && A.tg.length && p.some(t => t !== 'x:none') && T.every((x, i) => x === null || x === undefined || A.tg[i] && A.tg[i].S.b[0] === 'l' && A.tg.length > 1)) { say(s, title({ ...c, a }) + ' has no target left, so nothing happens', 'fizz'); return; }
    if (A.go) { A.go(s, c, ...T); return; }
    for (let i = from; i < A.cl.length; i++) {
      const cl = A.cl[i]; if (cl.if && !cl.if.every(f => f(s, c, T))) continue;
      const n = s.q.length; cl.go(s, c, T); if (s.q.length > n && i + 1 < A.cl.length) { s.q.push({ k: 'cont', a, cx: c, p, i: i + 1 }); return; }
    }
  }
  // The options for a waiting trigger: [{ p, y, tk }]
  function choices(s, q) {
    const A = abil(q.a), C = A.pay, out = [];
    let P = picks(s, A, q); if (q.hl !== undefined && !A.free && A.tg) P = P.filter(p => p.every(t => !/^[ug]\d/.test(t) || where(s, byId(s, tokId(t))) === q.hl));
    for (const p of P) {
      const d = p.reduce((n, t) => n + (/^[ug]\d/.test(t) && byId(s, tokId(t)) ? deflect(s, byId(s, tokId(t)), q.me) : 0), 0);
      if (!C && !d) { out.push({ p, n: p.length }); continue; }
      const cc = mix(C || NIL, { a: d }); for (const o of costs(s, q.me, cc, LEGENDS[s.lg[q.me]].d, q)) out.push({ p: [...o.tk, ...p, ...o.end], y: o.y, k: o.tk.length, n: p.length, C: cc });
    }
    if (A.may && out.length) { if (out.length === 1 && !out[0].p.length) out[0].p = ['x:yes']; out.push({ p: ['x:no'], no: 1 }); }
    return out;
  }
  function mark(s, me, toks) { // these were chosen by a spell or ability
    for (const t of toks) if (/^[ug]\d/.test(t)) { const x = byId(s, tokId(t)); if (!x) continue; if (x.o !== me) add(s.n[me], 'ch'); else if (x.at === undefined) { fire(s, 'choose', me, { it: x.i }); selfFire(s, 'chosen', x); } }
  }
  // Put something on the chain. Your triggers go under theirs, and your first one resolves before your second (rule 383.3.d).
  function stack(s, q) { if (q.me) s.st.push(q); else s.st.splice(s.bb < 0 ? s.st.length : s.bb, 0, q); }
  function take(s, q, a) { // a trigger's choice was made
    if (a.no) return; const was = a.C ? pay(s, q.me, a.C, q, a.p.slice(0, a.k), a.y) : 0, p = a.p[0] === 'x:yes' ? [] : a.p.slice(a.k || 0, (a.k || 0) + (a.n === undefined ? 99 : a.n));
    mark(s, q.me, p); stack(s, { ...q, p, ...(was ? { was } : {}) });
  }
  function unwind(s) { const q = s.st.pop(); s.rz = q.p || []; resolve(s, q); s.rz = 0; }
  function resolve(s, q) { // the newest item on the chain resolves
    if (q.k === 's') { castNow(s, q); return; }
    const A = abil(q.a), x = q.u && byId(s, q.u);
    if (A.me && !x && !q.dead) { say(s, title(q) + ' is gone, so nothing happens', 'fizz'); return; }
    go(s, q.a, { ...q, gear: x && x.at !== undefined }, q.p || []);
  }
  function castNow(s, q) {
    const c = { me: q.me, c: q.c, u: 0, k: 's', hl: q.hl, kick: q.kick, was: q.was, lg: q.lg, bd: q.bd, l: q.hl, x: q.x }, i = q.p.indexOf('x:rep'), p1 = i < 0 ? q.p : q.p.slice(0, i), a = [q.c, 'spell', 0];
    const home = q.z === 'flow' ? 'ban' : fx(q.c).f.banish || q.gone ? 'ban' : 'tr'; if (home === 'tr') s.tr[q.me].push(q.c); else gone(s, q.me);
    go(s, a, c, p1); if (i >= 0) { if (s.q.length) s.q.push({ k: 'cont', a, cx: c, p: q.p.slice(i + 1), i: 0 }); else go(s, a, c, q.p.slice(i + 1)); }
  }
  const gone = (s, me) => { add(s.n[me], 'bn'); if (s.lg[me] === 'masterofshadows' && !s.le[me]) { s.le[me] = 1; say(s, LEGENDS.masterofshadows.n + ' is Empowered'); } };
  function counter(s, i, how) { const q = s.st[i]; if (!q) return null; s.st.splice(i, 1); if (q.k === 's') { if (how === 'hand') s.hand[q.me].push(q.c); else if (how !== 'take') s.tr[q.me].push(q.c); } say(s, how === 'take' ? You(1 - q.me) + ' ' + vb(1 - q.me, 'take') + ' control of ' + title(q) : title(q) + ' is countered', 'fizz'); return q; }

  // ---------- choices made while something resolves ----------
  const ASK = {
    disc: { n: 'Discard a card', o: (s, q) => { const h = [...new Set(s.hand[q.me])].map(c => 'h:' + c); return h.length ? h : !q.me && s.dr ? ['x:drawn'] : []; }, go: (s, q, t) => { if (t !== 'x:drawn') discard(s, q.me, t.slice(2)); } },
    sac: { n: 'Kill one of your units', o: (s, q) => own(s, q.me).map(u => 'u' + u.i), go: (s, q, t) => kill(s, byId(s, tokId(t))) },
    sach: { n: 'Kill one of your units here', o: (s, q) => at(s, q.l, q.me).map(u => 'u' + u.i), go: (s, q, t) => kill(s, byId(s, tokId(t))) },
    ava: { n: 'Play a Hidden card from your hand here for free', o: (s, q) => [...[...new Set(s.hand[q.me])].filter(c => CARDS[c].hide).map(c => 'h:' + c), 'x:no'], go: (s, q, t) => { if (t !== 'x:no') { const c = t.slice(2); s.hand[q.me].splice(s.hand[q.me].indexOf(c), 1); s.hid.push({ c, l: q.l, o: q.me, v: 1 }); say(s, CARDS[c].n + ' can be played here for free'); } } },
    sacg: { n: 'Kill one of your gear', o: (s, q) => s.g.filter(g => g.o === q.me).map(g => 'g' + g.i), go: (s, q, t) => kill(s, byId(s, tokId(t))) },
    keep: { n: 'Choose a unit to keep', o: (s, q) => own(s, q.me).filter(u => !u.kp).map(u => 'u' + u.i), go: (s, q, t) => { byId(s, tokId(t)).kp = 1; } },
    wind: { n: 'Return a unit to its owner’s hand', o: s => [...s.u.map(u => 'u' + u.i), 'x:no'], go: (s, q, t) => { if (t !== 'x:no') bounce(s, byId(s, tokId(t))); } },
    shake: { n: 'Take 6 damage, or let the other player draw 2', o: () => ['x:hit', 'x:draw'], l: { 'x:hit': 'Take 6 damage', 'x:draw': 'They draw 2' }, go: (s, q, t) => { if (t === 'x:hit') hurt(s, byId(s, q.u), 6, { me: 1 - q.me, sp: 1 }); else draw(s, 1 - q.me, 2); } },
    favor: { n: 'Cards or Runes', o: () => ['x:cards', 'x:runes'], l: { 'x:cards': 'Cards', 'x:runes': 'Runes' }, go: (s, q, t) => { if (t === 'x:cards') draw(s, 1 - q.me, 1); else channel(s, 1 - q.me, 1); } },
    lure: { n: 'Move one of your units there', o: (s, q) => q.l === undefined ? [] : own(s, q.me).filter(u => canMove(s, u, q.l)).map(u => 'u' + u.i), go: (s, q, t) => move(s, byId(s, tokId(t)), q.l, q.me) },
    more: { n: 'Pay 2 Energy, or the spell is countered', o: (s, q) => en(s, q.me, 's') >= 2 ? ['x:yes', 'x:no'] : ['x:no'], l: { 'x:yes': 'Pay 2 Energy', 'x:no': 'Let it be countered' }, go: (s, q, t) => { if (t === 'x:yes') spend(s, q.me, 2); else counter(s, q.i); } },
    bay: { n: 'Ripper’s Bay: pay 1 Energy to channel a rune', o: () => ['x:yes', 'x:no'], l: { 'x:yes': 'Pay 1 Energy' }, go: (s, q, t) => { if (t === 'x:yes') { spend(s, q.me, 1); channel(s, q.me, 1); } } },
    idols: { n: 'Valley of Idols: pay 1 Energy to buff it', o: (s, q) => en(s, q.me) >= 1 && byId(s, q.u) ? ['x:yes', 'x:no'] : [], l: { 'x:yes': 'Pay 1 Energy' }, go: (s, q, t) => { if (t === 'x:yes') { spend(s, q.me, 1); buff(s, byId(s, q.u)); } } },
    sigil: { n: 'Sigil of the Storm: recycle one of your runes', o: (s, q) => Object.keys(s.r[q.me]).filter(d => s.r[q.me][d] > 0).map(d => 'r:' + d), go: (s, q, t) => { s.r[q.me][t[2]]--; s.rd[q.me] += t[2]; fire(s, 'rrune', q.me, {}); /* its Energy can be taken first, so e stays */ say(s, You(q.me) + ' ' + vb(q.me, 'recycle') + ' a rune'); } },
    save: { n: 'Save it?', o: (s, q) => { const u = byId(s, q.u); return u ? [...saves(s, u), 'x:no'] : []; }, go: (s, q, t) => {
      const u = byId(s, q.u), me = u.o; u.dy = 0; if (t === 'x:no') { kill(s, u, 1); return; } const k = t.slice(5), pw = (d, p, a) => payP(s, me, ways(s, me, d, p, a)[0]);
      if (k === 'armory') { u.sv = 0; pw('f', 1, 0); } else if (k === 'boss') { s.lx[me] = 1; u.b--; pw('', 0, 1); } else if (k === 'altar') pw('', 0, 3); else { u.ab = 1; kill(s, byId(s, +k)); } u.d = 0; recall(s, u, 1);
    } },
    retarget: { n: 'Choose new targets', o: (s, q) => picks(s, fx(q.c).spell, { me: q.me, c: q.c, u: 0, k: 's' }).map(p => p.length ? p : ['x:yes']), many: 1, go: (s, q, t, p) => { const w = q.me; s.st.push({ k: 's', c: q.c, me: w, p: p[0] === 'x:yes' ? [] : p, gone: 1 }); s.pri = w; s.np = 0; } },
    cast: { n: 'Play a card', act: (s, q) => { const o = q.o, z = o.z === 'hand' ? s.hand[q.me] : o.z === 'ban' ? q.cards : s.tr[q.me]; return [...new Set(z)].filter(c => (!o.only || c === o.only) && (!o.fit || trashFit(o.fit, c)) && (o.e === undefined || (CARDS[c].e || 0) <= o.e) && (o.p === undefined || (CARDS[c].p || 0) <= o.p) && (o.m === undefined || CARDS[c].m < o.m) && (!o.not || !o.not.includes(c)) && !(CARDS[c].t === 's' && !fx(c).spell)).flatMap(c => playOne(s, q.me, c, o.z, { ...o, now: 1 })); }, go: () => { } },
    assign: { n: 'Assign your combat damage', o: (s, q) => killSets(s, q.me).map(l => 'x:kill:' + l.join(',')), go: (s, q, t) => { for (const i of t.slice(7).split(',')) if (i) s.sd.k.push(+i); } },
    open: { n: 'Two battlefields are contested. Choose which to resolve first', o: (s, q) => q.o.map(loc), go: (s, q, t) => open(s, +t[1]) }
  };
  const askOpts = (s, q) => { const A = ASK[q.h]; if (A.act) { const l = A.act(s, q); return l.length ? [...l, ...(q.o.must ? [] : [{ t: 'pick', p: ['x:no'], no: 1 }])] : []; } return A.o(s, q).map(o => ({ t: 'pick', p: A.many ? o : [o] })); };

  // Which units can player p kill with their combat damage? Only the largest legal sets are listed.
  function killSets(s, p) {
    const b = s.sd.b, D = total(s, p), foe = at(s, b, 1 - p).filter(u => !immune(u)), surf = at(s, b, p).some(u => u.c === 'surfer');
    const back = u => kw(s, u, 'backline') && !tank(s, u), L = foe.filter(back), T = surf ? [] : foe.filter(u => tank(s, u)), N = foe.filter(u => (surf || !tank(s, u)) && !L.includes(u));
    const need = new Map(foe.map(u => [u, lethal(s, u)])), sum = l => l.reduce((a, u) => a + need.get(u), 0);
    const best = (l, d) => {
      const sets = [];
      for (let m = 0; m < 1 << l.length; m++) { const c = l.filter((_, i) => m >> i & 1), w = sum(c); if (w <= d && !l.some(u => !c.includes(u) && w + need.get(u) <= d)) sets.push(c); }
      return sets;
    };
    const left = D - sum(T), out = left < 0 ? best(T, D) : sum(N) > left ? best(N, left).map(c => T.concat(c)) : best(L, left - sum(N)).map(c => T.concat(N, c));
    const seen = new Set();
    return out.map(c => c.map(u => u.i)).filter(c => { const k = c.map(i => ukey(byId(s, i))).sort().join(); return seen.has(k) ? 0 : seen.add(k); });
  }

  // ---------- showdowns and combat ----------
  function open(s, b) { const a = s.con[b]; s.sd = { b, c: 0, atk: a, k: [], f: 0, ph: 0, xs: 0, fo: a, np: 0 }; say(s, 'Showdown at ' + place(s, b), 'sd'); }
  function designate(s) {
    const { b, atk } = s.sd, first = !s.sd.f; s.sd.f = 1;
    for (const u of at(s, b)) {
      if (u.z) continue; u.z = 1; const r = role(s, u);
      if (r === 'atk' && s.lg[1 - u.o] === 'fox' && s.ctrl[b] === 1 - u.o) queue(s, { a: ['#fox', 'on', 0], me: 1 - u.o, u: 0, it: u.i, l: b, c: '', leg: 1 });
      selfFire(s, r, u); const d = r === 'atk' ? kw(s, u, 'disarm') : 0; if (d) queue(s, { a: ['*', 'on', KWT.disarm], ...ctx(u), n: d });
      if (!mates(s, u).length) fire(s, 'falone', u.o, { it: u.i });
      if (r === 'atk') for (const g of s.g) if (g.c === 'demacianstandard' && g.o === u.o && g.l === b && !g.ab) { g.ab = 1; queue(s, { a: ['demacianstandard', 'on', 0], ...ctx(g) }); }
    }
    if (first) fire(s, 'pup', 1 - atk, { at: b });
    if (first) atField(s, 'def', b, s.ctrl[b] === null ? 1 - atk : s.ctrl[b]);
  }
  function conclude(s) {
    const { b, atk } = s.sd;
    if (s.sd.c && at(s, b, 0).length && at(s, b, 1).length) {
      s.sd.ph = 1; const a = total(s, atk), d = total(s, 1 - atk);
      say(s, 'Combat: ' + (atk ? 'they attack' : 'you attack') + ' with ' + a + ' into ' + d, 'sd');
      s.sd.xs = total(s, atk) - at(s, b, 1 - atk).reduce((x, u) => x + (immune(u) ? 0 : lethal(s, u)), 0);
      s.q.push({ k: 'ask', h: 'assign', me: atk }, { k: 'ask', h: 'assign', me: 1 - atk });
    } else finish(s);
  }
  function finish(s) {
    const { b, atk, c, ph, xs } = s.sd;
    if (ph && !s.sd.won) {
      while (s.sd.k.length) { const u = byId(s, s.sd.k.shift()); if (!u) continue; kill(s, u); if (u.dy) { s.q.push({ k: 'ask', h: 'save', me: u.o, u: u.i }); return; } }
      for (const u of s.u) u.d = 0;
      if (at(s, b, 0).length && at(s, b, 1).length) { const all = s.g.some(g => g.o === atk && g.c === 'symbolofthesolari'); for (const u of at(s, b)) if (all || u.o === atk) recall(s, u); }
    }
    const left = [at(s, b, 0).length, at(s, b, 1).length], w = left[0] && left[1] ? null : left[0] ? 0 : left[1] ? 1 : null;
    if (c && !s.sd.won) { // the winner's triggers come before control changes (rule 468.3 to 468.5)
      s.sd.won = 1; if (w !== null) { for (const u of at(s, b, w)) selfFire(s, 'win', u); fire(s, 'winY', w, {}); }
      for (const u of s.u) if (u.z) selfFire(s, 'after', u); if (s.tq.length) return;
    }
    s.sd = null; s.con[b] = null;
    for (const u of s.u) { u.z = 0; u.h = 0; u.w = 0; if (u.tk === 2) u.tk = 0; }
    if (left[0] && left[1]) return;
    if (w === null) { s.ctrl[b] = null; say(s, 'Nobody is left at ' + place(s, b)); return; }
    if (s.ctrl[b] !== w) { const free = s.ctrl[b] === null; s.ctrl[b] = w; if (!s.sc[w][b]) score(s, w, b, ph && atk === w, xs, free); }
  }
  function score(s, p, b, fought, xs, free) {
    s.sc[p][b] = 1; add(s.n[p], 'cq'); const I = You(p), v = vb(p, 'conquer');
    if (s.pts[p] >= s.V) return;
    if (s.pts[p] >= s.V - 1 && !(s.sc[p][0] && s.sc[p][1])) { say(s, I + ' ' + v + ' ' + place(s, b) + ', but the final point needs both battlefields: draw instead', 'pt'); draw(s, p, 1); }
    else if (own(s, 1 - p).some(u => u.c === 'tiannacrownguard' && u.l !== 'B')) say(s, I + ' ' + v + ' ' + place(s, b) + ', but Tianna Crownguard stops the point', 'pt');
    else { s.pts[p]++; say(s, I + ' ' + v + ' ' + place(s, b) + ': +1 point (' + s.pts[p] + ')', 'pt'); }
    const d = { xs: fought ? xs : 0, fought: fought ? 1 : 0, open: free ? 1 : 0 };
    for (const u of at(s, b, p)) {
      const twice = at(s, b, p).some(v => v.c === 'redbrambleback') ? 2 : 1; const h = kw(s, u, 'hunt'); if (h) gainXP(s, p, h); if (u.hr) queue(s, { a: ['*', 'on', KWT.home], ...ctx(u) });
      for (let i = 0; i < twice; i++) selfFire(s, 'conq', u, d);
      if (worn(s, u).some(g => g.c === 'skyfallofareion')) selfFire(s, 'hold', u, d);
    }
    if (s.pts[p] >= s.V) return;
    fire(s, 'conqY', p, { ...d, b }); for (const g of s.g.slice()) if (!g.at && g.l === b && g.o === p) fx(g.c).on.forEach((a, i) => { if (a.ev === 'conqH') queue(s, { a: [g.c, 'on', i], ...ctx(g) }); });
    atField(s, 'conq', b, p, d);
  }
  function unhide(s) { // a facedown card needs its battlefield (rule 107.3.d)
    for (const h of s.hid.slice()) if (!h.v && s.ctrl[h.l] !== h.o) { s.hid.splice(s.hid.indexOf(h), 1); s.tr[h.o].push(h.c); say(s, You(h.o) + ' ' + vb(h.o, 'lose') + ' ' + place(s, h.l) + ', so ' + (h.o ? 'their' : 'your') + ' hidden ' + CARDS[h.c].n + ' is trashed', 'kill'); }
    if (!s.sd) for (const h of s.hid.slice()) if (h.v) { s.hid.splice(s.hid.indexOf(h), 1); s.hand[h.o].push(h.c); }
  }
  // Who has to act now
  const turn = s => s.q.length ? (s.q[0].k === 'cont' ? 0 : s.q[0].me) : s.tq.length ? s.tq[0].me : s.st.length ? s.pri : s.sd ? s.sd.fo : 0;
  // Runs everything that happens without a decision, and stops at the next real choice.
  function settle(s) {
    for (let g = 0; g < 900; g++) {
      if (!s.q.length || s.q[0].k === 'cont') {
        const dead = s.sd && s.sd.ph && !s.sd.won ? null : s.u.find(u => u.dy || (u.d > 0 && !immune(u) && (u.d >= might(s, u) || lethal(s, u) === 1 && s.u.some(v => v.o !== u.o && v.c === 'elderdragon'))));
        if (dead) { if (dead.dy) s.q.unshift({ k: 'ask', h: 'save', me: dead.o, u: dead.i }); else kill(s, dead); if (!dead.dy) continue; }
        for (const u of s.u) { const m = mighty(s, u); if (m && !u.my) { u.my = 1; selfFire(s, 'mighty', u); fire(s, 'mightyU', u.o, { it: u.i }); } else if (!m && u.my) u.my = 0; if (u.c === 'renb' && !u.e && might(s, u) >= 10) empower(s, u); }
      }
      unhide(s);
      if (s.pts[0] >= s.V && s.pts[0] > s.pts[1]) { s.win = 1; s.q = []; s.tq = []; s.st = []; say(s, 'Lethal. You win at ' + s.pts[0] + ' points', 'win'); return s; }
      if (s.pts[1] >= s.V && s.pts[1] > s.pts[0]) { s.lost = 1; s.q = []; s.tq = []; s.st = []; say(s, 'The opponent reaches ' + s.V + ' first', 'kill'); return s; }
      if (s.q.length) {
        const q = s.q[0];
        if (q.k === 'cont') { s.q.shift(); const rest = s.q; s.q = []; s.rz = q.p; go(s, q.a, q.cx, q.p, q.i); s.rz = 0; s.q.push(...rest); continue; }
        const o = askOpts(s, q); if (o.length > 1) return s;
        if (o.length && o[0].t === 'play') return s;
        s.q.shift(); if (o.length && !o[0].no) { const rest = s.q; s.q = []; ASK[q.h].go(s, q, o[0].p[0], o[0].p); s.q.push(...rest); } continue;
      }
      if (s.tq.length) {
        if (s.bb < 0) { s.bb = s.st.length; if (!s.st.length) s.cs = s.cs === 2 ? 1 : 0; }
        const q = s.tq[0], A = abil(q.a);
        if (A.now) { s.tq.shift(); go(s, q.a, q, []); continue; } // adding resources never waits on the chain
        const o = choices(s, q); if (o.length > 1) return s;
        s.tq.shift(); if (o.length) take(s, q, o[0]); continue;
      }
      if (s.bb >= 0) { s.bb = -1; if (s.st.length) { s.pri = s.st[s.st.length - 1].me; s.np = 0; } }
      if (s.st.length) { // you may answer before it resolves, and so may they
        if (s.pri === 1 && !replies(s).length) { passPriority(s); continue; }
        return s;
      }
      if (s.sd) {
        const b = s.sd.b;
        if (s.sd.ph || s.sd.won) { finish(s); continue; }
        if (at(s, b, 0).length && at(s, b, 1).length) {
          if (!s.sd.c) { s.sd.c = 1; s.sd.atk = s.con[b] === null ? s.sd.atk : s.con[b]; }
          if (at(s, b).some(u => !u.z)) { designate(s); continue; }
        }
        if (s.cs) { s.cs = 0; s.sd.fo = 1 - s.sd.fo; s.sd.np = 0; } // focus passes after a chain that a player started
        if (s.sd.fo === 1 && !replies(s).length) { passFocus(s); continue; }
        return s;
      }
      s.cs = 0;
      for (const x of s.g.slice()) if (!x.at && x.l !== 'B' && !CARDS[x.c].dep) x.l = 'B';
      for (const b of [0, 1]) {
        if (s.ctrl[b] !== null && !at(s, b, s.ctrl[b]).length) s.ctrl[b] = null;
        if (s.con[b] !== null && !at(s, b, s.con[b]).length) s.con[b] = null;
        if (s.con[b] === null) { const v = at(s, b).find(u => u.o !== s.ctrl[b]); if (v) s.con[b] = v.o; }
      }
      unhide(s);
      const st = [0, 1].filter(b => s.con[b] !== null); if (!st.length) return s;
      const calm = st.filter(b => !(at(s, b, 0).length && at(s, b, 1).length)), l = calm.length ? calm : st;
      if (l.length > 1) { s.q.push({ k: 'ask', h: 'open', me: 0, o: l }); continue; }
      open(s, l[0]);
    }
    throw new Error('settle did not finish');
  }
  function passPriority(s) { s.np++; if (s.np >= 2) { s.np = 0; unwind(s); if (s.st.length) s.pri = s.st[s.st.length - 1].me; } else s.pri = 1 - s.pri; }
  function passFocus(s) { s.sd.np++; if (s.sd.np >= 2) conclude(s); else s.sd.fo = 1 - s.sd.fo; }
  // What the opponent can answer with: their facedown cards, and their hand if they kept Energy
  const replies = s => [...(s.hid.some(h => h.o) ? hidden(s, 1) : []), ...(s.oh ? [...new Set(s.hand[1])].flatMap(c => playOne(s, 1, c, 'hand')) : []), ...abilities(s, 1)];
  const hidden = (s, me) => s.hid.filter(h => h.o === me && !s.u.some(u => u.o !== me && ((u.c === 'noxussaboteur' && u.l === h.l) || (u.na === h.c && u.l !== 'B')))).flatMap(h => playOne(s, me, h.c, 'hid', { hl: h.l }));

  // ---------- playing cards ----------
  // 'R' any time, 'A' on your turn and in showdowns, '' main phase only
  function speed(s, me, c) {
    const k = CARDS[c]; if (k.sp === 'R') return 'R';
    if (k.t === 's' && s.sd && at(s, s.sd.b, me).some(u => u.c === 'kaisarebel')) return 'R';
    if (k.t === 'g' && (k.qd || (k.eq && own(s, me).some(u => u.c === 'jaxunmatched')))) return 'R';
    if (k.t === 'g' && k.dep && own(s, me).some(u => u.c === 'jarvanivmartialparagon')) return 'A';
    return k.sp || '';
  }
  const allows = (s, sp) => s.st.length ? sp === 'R' : s.sd ? sp !== '' : true;
  function landings(s, me, c, o) {
    const k = CARDS[c], f = fx(c).f, n = s.n[me], solo = l => at(s, l, 1 - me).length === 1;
    if (s.u.some(u => u.o !== me && u.c === 'mageseekerwarden' && u.l !== 'B')) return o.hl === undefined ? ['B'] : [];
    if (o.hl !== undefined) return (n.lc ? [0, 1] : [o.hl]).filter(l => canLand(s, l)); if (o.l !== undefined) return [o.l]; if (o.lm) return [0, 1].filter(l => s.ctrl[l] === me && canLand(s, l));
    const am = kw(s, { c, o: me, l: 'B', i: 0, a: 0, g: 0, tk: 0 }, 'ambush'), full = speed(s, me, c), closed = !allows(s, full) && !o.now;
    const free = f.open || own(s, me).some(u => u.c === 'mf');
    return LOCS.filter(l => {
      if (closed) return am && l !== 'B' && at(s, l, me).length > 0 && canLand(s, l); if (f.onlyC) return l !== 'B' && s.ctrl[l] === me && s.sc[me][l] && n.cq; if (l === 'B') return true; if (!canLand(s, l)) return false;
      return n.lc || s.ctrl[l] === me || (!at(s, l).length && free) || (f.occ && s.ctrl[l] === 1 - me && at(s, l, 1 - me).length > 0) || (am && at(s, l, me).length > 0)
        || (c === 'rengarpouncing' && s.sd && s.sd.b === l && s.sd.atk === me) || (solo(l) && (c === 'arachnoidhorror' || own(s, me).some(u => u.c === 'arachnoidhorror'))) || (c === 'stalkingwolf' && own(s, me).some(u => u.l === l && FIL.pet(s, u)));
    });
  }
  // Every way to play one card. z: hand, hid, tr (trash), flow, ban.  o: { hl hidden at, free, red, l, now }
  function playOne(s, me, c, z, o = {}) {
    const k = CARDS[c], f = fx(c), out = []; if (f.f.dead) return out;
    const down = o.hl !== undefined, cc = { me, c, u: 0, l: o.hl, hl: o.hl, from: z, lg: s.n[me].pl > 0, k: k.t === 's' ? 's' : '' }, C0 = { e: 0, p: 0, a: 0 };
    if (z === 'flow') { const fw = s.n[me].fl === c ? { e: k.e || 0, p: k.p || 0, doms: k.d } : f.flow; Object.assign(C0, mix(fw)); C0.doms = fw.doms; if (own(s, me).some(u => u.c === 'stargazer')) C0.e = Math.max(1, C0.e - 2); }
    else if (!down && o.free !== 1) { C0.p = powerOf(s, me, c); }
    // Extra costs: each variant is { tk, C, d }
    let vs = [{ tk: [], C: C0, d: {} }];
    if (f.must) vs = vs.map(v => ({ ...v, C: mix(v.C, f.must) }));
    if (f.kick && (!f.kick.if || ok(s, f.kick, cc))) vs = vs.flatMap(v => [{ tk: [...v.tk, 'x:kick'], C: mix(f.kick.free ? {} : v.C, f.kick.C), d: { ...v.d, kick: 1, red: f.kick.red || 0, r: f.kick.ready, nm: f.kick.nm, zero: f.kick.free } }, { ...v, tk: [...v.tk, 'x:nokick'] }]);
    if (f.kx) vs = vs.flatMap(v => f.kx(s, me, c).map(x => ({ tk: [...v.tk, ...(x.tk || [])], C: mix(v.C, x.C), d: { ...v.d, ...x.d } })));
    if (k.t === 'u' && ((k.k || {}).accel || s.n[me].fa || (z !== 'hand' && own(s, me).some(u => u.c === 'reksaibreacher')))) vs = vs.flatMap(v => [{ tk: [...v.tk, 'x:ready'], C: mix(v.C, { e: 1, p: 1 }), d: { ...v.d, r: 1 } }, { ...v, tk: [...v.tk, 'x:exh'] }]);
    if (k.t === 's' && !me && s.lg[0] === 'starryeyedsongstress' && !s.lx[0] && own(s).filter(u => !u.x).length > 2 && !down) vs = vs.flatMap(v => [v, { tk: [...v.tk, 'x:song'], C: mix(v.C, { L: 1, E: 3 }), d: { ...v.d, red: 2 + (v.d.red || 0) } }]);
    const vortex = s.sd && s.bf[s.sd.b] === 'mysticvortex' && !o.now && (down || speed(s, me, c) === 'R' || (k.k || {}).ambush) ? { a: 1 } : {};
    const done = (p, base, C, v, x) => {
      let e = down || o.free || v.d.zero || z === 'flow' ? 0 : energy(s, me, c, x.l); e = Math.max(0, e - (v.d.red || 0) - (o.red || 0));
      const cost = mix(v.C, C, o.add, vortex, { e }), ex = v.d.lessP ? { p: Math.max(0, cost.p - v.d.lessP) } : {}; Object.assign(cost, ex); if (C0.doms) cost.doms = C0.doms;
      for (const y of costs(s, me, cost, k.d, cc, k.t)) out.push({ t: 'play', c, z, h: o.hl, me, C: cost, y: y.y, d: v.d, k: y.tk.length, tk: y.tk, p: x.first ? [...x.first, ...v.tk, ...y.tk, ...p, ...y.end] : [...v.tk, ...y.tk, ...p, ...y.end], T: p, ...base, now: o.now, gone: o.gone });
    };
    const defl = p => p.reduce((n, t) => { const x = /^[ug]\d/.test(t) && byId(s, tokId(t)); return n + (x ? deflect(s, x, me) : 0); }, 0);
    if (k.t === 'u') {
      if (z === 'hand' && !o.now && !allows(s, speed(s, me, c)) && !((k.k || {}).ambush)) return out;
      if (f.f.need && !ok(s, { if: f.f.need }, cc)) return out;
      const land = landings(s, me, c, o), roost = s.bf.indexOf('dragonroost'); for (const l of land) for (const v of vs) done([], { l }, {}, v, { l, first: [loc(l)] });
      if (roost >= 0 && !land.includes(roost) && land.includes('B') && o.l === undefined && / dragon /.test(' ' + k.tags + ' ')) for (const v of vs) done([], { l: roost }, { a: 2 }, v, { l: roost, first: [loc(roost)] });
    } else if (k.t === 'g') {
      if (z === 'hand' && !o.now && !allows(s, speed(s, me, c))) return out;
      const qd = k.qd || (k.eq && own(s, me).some(u => u.c === 'jaxunmatched'));
      for (const v of vs) {
        if (o.on) done([], { l: 'B', on: o.on }, {}, v, {}); else if (k.dep) for (const l of [0, 1]) done([], { l }, {}, v, { first: [loc(l)] });
        else if (qd || (down && k.eq)) for (const u of own(s, me)) { if (!down || u.l === o.hl) done(['u' + u.i], { l: 'B', on: u.i }, {}, v, {}); } else done([], { l: 'B' }, {}, v, { first: ['lB'] });
      }
    } else {
      if (!down && !o.now && !allows(s, speed(s, me, c))) return out; if (me === 0 && s.n[0].mute) return out;
      const A = f.spell; if (!A) return out; 
      const cx = { ...cc, free: A.free }, P0 = picks(s, A, cx); let P = P0.map(p => [p, 0]);
      const R = f.rep || (s.sd && at(s, s.sd.b, me).some(u => u.c === 'syndratranscendent') ? { e: 2, p: 1, doms: 'h' } : s.n[me].rp ? { e: k.e || 0, p: k.p || 0 } : null);
      if (R && P0.length <= 40) P = P0.flatMap(p => [[p, 0], ...(P0.length > 12 ? P0.filter(q => q.join() >= p.join()) : P0).filter(q => !A.uniq || q[0] !== p[0]).map(q => [[...p, 'x:rep', ...q], 1])]);
      const spire = R && s.bf.some((b, i) => b === 'maraispire' && s.ctrl[i] === me) ? 1 : 0;
      for (const [p, r] of P) for (const v of vs) {
        const e2 = r ? { e: Math.max(0, (R.e || 0) - spire), p: R.p || 0, a: R.a || 0, D: R.D || 0 } : {}; const pw = A.xpay ? { a: A.xpay(p) } : {}; const dd = c === 'decreeofinsight' ? 0 : defl(p);
        const less = p.some(t => t[0] === 'u') && k.p && s.bf.some((b, l) => b === 'sandswepttomb' && p.some(t => t[0] === 'u' && (x => x && x.o === me && x.l === l)(byId(s, tokId(t))))) ? 1 : 0;
        const v2 = { ...v, d: { ...v.d, lessP: less, red: (v.d.red || 0) + (p.some(t => t[0] === 'u' && (x => x && x.c === 'ireliagraceful' && x.o === me)(byId(s, tokId(t)))) ? 1 : 0) + (f.redT ? f.redT(s, me, p) : 0) } };
        const dup = R && !r ? [...p, 'x:norep'] : p; done(dup, {}, mix(e2, pw, { a: dd }), v2, {});
      }
    }
    return out;
  }
  function plays(s, me = 0) {
    const out = []; for (const c of new Set(s.hand[me])) out.push(...playOne(s, me, c, 'hand')); if (s.hid.length) out.push(...hidden(s, me));
    for (const c of new Set(s.tr[me])) { if (fx(c).flow || s.n[me].fl === c) out.push(...playOne(s, me, c, 'flow')); if (fx(c).ftr && fx(c).ftr(s, me) && !s.st.length && !s.sd) out.push(...playOne(s, me, c, 'tr', { free: 1, extra: 1 }).flatMap(a => { const C = mix(a.C, fx(c).ftr(s, me)); return costs(s, me, C, C.doms || CARDS[c].d, { me, c, u: 0, from: 'tr' }, 'u').map(y => ({ ...a, C, y: y.y, p: [...a.p, ...y.end] })); })); }
    return out;
  }
  const forge = (s, me) => !s.n[me].pf && s.bf.some((b, l) => b === 'piltovanforge' && s.ctrl[l] === me);
  // Activated abilities of your units, gear and legend, and battlefields you hold
  function abilities(s, me = 0) {
    if (s.q.length || s.tq.length || s.win || s.lost) return [];
    const out = [], one = (key, ix, A, c, tok) => {
      if (!allows(s, A.sp) || !ok(s, A, c)) return; if (A.once && c.u && byId(s, c.u).ab & (1 << ix)) return;
      if (A.max !== undefined && (c.leg ? s.le[me] : byId(s, c.u).e) >= A.max) return;
      let base = A.cost; if (A.red) base = { ...base, e: Math.max(0, base.e - val(A.red, s, c)) }; if (A.max !== undefined && c.u && field(s, srcLoc(s, c)) === 'risenaltar' && base.e) base = { ...base, e: base.e - 1 }; if (c.u && base.e && forge(s, me) && byId(s, c.u).at !== undefined) base = { ...base, e: base.e - 1 };
      const kind = c.leg ? '' : 'u', P = picks(s, A, c), src = { ...c, dk: A.dk };
      for (const p of P) {
        if (A.modes && A.mask && byId(s, c.u).ab & (1 << +p[0].slice(3))) continue;
        const d = p.reduce((n, t) => { const x = /^[ug]\d/.test(t) && byId(s, tokId(t)); return n + (x ? deflect(s, x, me) : 0); }, 0), C = mix(base, { a: d }); C.doms = A.cost.doms; if (A.more) C.e = A.more(s, c, p);
        for (const y of costs(s, me, C, base.doms || '', src, kind)) out.push({ t: c.leg ? 'leg' : 'ab', a: [key, 'act', ix], me, u: c.u, C, y: y.y, k: y.tk.length, tk: y.tk, T: p, p: [...(tok ? [tok] : []), ...((A.lab || A.many) ? ['x:ab' + ix] : []), ...y.tk, ...p, ...y.end] });
      }
    };
    const list = (key, c, tok) => { const L = fx(key).act; L.forEach((A, i) => one(key, i, L.length > 1 && !A.lab ? { ...A, many: 1 } : A, c, tok)); };
    for (const u of s.u) if (u.o === me) {
      list(u.c, ctx(u), 'u' + u.i); if (u.c === 'heimerdingerinventor') for (const v of [...s.u, ...s.g]) if (v.o === me && v !== u) fx(v.c).act.forEach((A, i) => { if (A.cost.T) one(v.c, i, { ...A, many: 1 }, ctx(u), 'u' + u.i); });
      if (u.dom) one('dominusready', 0, { ...fx('dominusready').act[0], many: 1 }, ctx(u), 'u' + u.i);
      if (u.l !== 'B' && s.bf[u.l] === 'gardensofbecoming') fx('@gardensofbecoming').act.forEach((A, i) => one('@gardensofbecoming', i, { ...A, many: 1 }, ctx(u), 'u' + u.i));
    }
    for (const g of s.g) if (g.o === me) { if (!g.at) list(g.c, ctx(g), 'g' + g.i); equips(s, me, g).forEach(a => out.push(a)); }
    const L = '#' + s.lg[me], lc = { me, u: 0, leg: 1, l: 'B', c: '' }; list(L, lc); if (own(s, me).some(u => u.c === 'hearteningsoul')) fx('hearteningsoul').act.forEach((A, i) => one('hearteningsoul', i, A.cost.H9 ? A : { ...A }, lc));
    if (s.bf.some((b, l) => b === 'forgeofthefluft' && s.ctrl[l] === me)) one('@forgeofthefluft', 0, fx('@forgeofthefluft').act[0], lc);
    for (const b of [0, 1]) if (s.ctrl[b] === me) fx('@' + s.bf[b]).act.forEach((A, i) => { if (!A.unit && !(A.once && s.n[me]['f' + b])) one('@' + s.bf[b], i, A, { me, u: 0, l: b, c: '', leg: A.cost.T ? 1 : 0, fld: b }, loc(b)); });
    return out;
  }
  // The Equip ability of a piece of equipment
  function equips(s, me, g) {
    const f = fx(g.c), out = []; if (!f.eq || !allows(s, g.c === 'edgeofnight' ? '' : '')) return out;
    for (const u of own(s, me)) if (g.at !== u.i) { let E = f.eq; if (g.c === 'hextechgauntlets') E = { ...E, e: Math.max(0, E.e - might(s, u)) }; if (E.e && forge(s, me)) E = { ...E, e: E.e - 1 };
      for (const C of [E, ...(f.eq2 ? [f.eq2] : [])]) for (const y of costs(s, me, C, C.doms || '', { me, u: g.i, l: 'B', c: g.c }, 'g')) if (!y.tk.includes('u' + u.i) || !C.K) out.push({ t: 'ab', eq: 1, me, u: g.i, C, y: y.y, k: y.tk.length, tk: y.tk, T: ['u' + u.i], p: ['g' + g.i, 'u' + u.i, ...(f.eq2 ? [C === E ? 'x:eq1' : 'x:eq2'] : []), ...y.tk, ...y.end] }); }
    return out;
  }

  // ---------- legal actions ----------
  function moves(s) {
    if (s.sd || s.q.length || s.tq.length || s.st.length) return [];
    return own(s).filter(u => !u.x && !u.nm).map(u => ({ u, to: LOCS.filter(l => canMove(s, u, l) && (l === 'B' || u.l === 'B' || ganks(s, u) || s.bf[l] === 'baronpit')) })).filter(m => m.to.length);
  }
  function legal(s) {
    if (s.win || s.lost) return [];
    if (s.q.length) return askOpts(s, s.q[0]);
    if (s.tq.length) return choices(s, s.tq[0]).map(c => ({ t: 'pick', ...c }));
    const me = turn(s);
    if (s.st.length) return [...(me ? replies(s) : [...plays(s), ...abilities(s)]), { t: 'pass', p: [] }]; // Reactions only, then let it resolve
    if (s.sd) return [...(me ? replies(s) : [...plays(s), ...abilities(s)]), { t: 'end', p: [] }];
    const out = [...plays(s), ...abilities(s)], mv = moves(s);
    for (const l of LOCS) {
      const c = mv.filter(m => m.to.includes(l)).map(m => m.u.i), toll = l !== 'B' && s.g.some(g => g.o === 1 && g.c === 'gravityfield' && g.l === l) ? { e: 1, p: 0, a: 1 } : null;
      for (let m = 1; m < 1 << c.length; m++) { const us = c.filter((_, i) => m >> i & 1); let C = toll; if (us.length > 1 && l !== 'B') { const k = at(s, l, 1).filter(u => u.c === 'mageseekerinvestigator').length * (us.length - 1); if (k) C = mix(C || NIL, { a: k }); }
        if (!C) out.push({ t: 'move', to: l, us, p: [] }); else for (const y of costs(s, 0, C, '', { me: 0, u: 0 }, '')) out.push({ t: 'move', to: l, us, C, y: y.y, p: y.end }); }
    }
    return out;
  }

  // ---------- applying actions ----------
  function apply(s0, a) {
    const s = clone(s0);
    if (a.t === 'pick') {
      if (s.q.length) { const q = s.q.shift(); if (!a.no) { const rest = s.q; s.q = []; ASK[q.h].go(s, q, a.p[0], a.p); s.q.push(...rest); } }
      else take(s, s.tq.shift(), a);
    } else if (a.t === 'pass') passPriority(s);
    else if (a.t === 'end') passFocus(s);
    else if (a.t === 'move') { if (a.C) pay(s, 0, a.C, { me: 0, u: 0 }, [], a.y); const us = a.us.map(i => byId(s, i)); for (const u of us) tap(s, u); for (const u of us) move(s, u, a.to, 0); }
    else if (a.t === 'play') {
      const free = s.q.length; if (free) s.q.shift(); playCard(s, a);
      if (!free && CARDS[a.c].t !== 's') { if (s.st.length) { s.pri = s.st[s.st.length - 1].me; s.np = 0; } else if (s.sd) s.cs = 2; } // units and gear don't wait on the chain, but everyone gets another chance to answer
    }
    else if (a.eq) { const g = byId(s, a.u); pay(s, a.me, a.C, { me: a.me, u: g.i }, a.tk, a.y, 'g'); used(s, a.me); mark(s, a.me, a.T); began(s); s.st.push({ k: 't', a: ['*', 'on', KWT.equip], me: a.me, u: g.i, c: g.c, l: 'B', p: a.T }); s.pri = a.me; s.np = 0; }
    else { // an activated ability
      const A = abil(a.a), leg = a.t === 'leg', x = a.u ? byId(s, a.u) : null, c = { me: a.me, u: a.u, l: x ? where(s, x) : a.p[0] && a.p[0][0] === 'l' && a.a[0][0] === '@' ? +a.p[0][1] : 'B', c: x ? x.c : '', leg: leg ? 1 : 0, dk: A.dk, gear: x && x.at !== undefined };
      const mm = x ? might(s, x) : 0, was = pay(s, a.me, a.C, c, a.tk, a.y, leg ? '' : 'u');
      if (A.once && x) x.ab |= 1 << a.a[2]; if (A.once && !x) s.n[a.me]['f' + c.l] = 1; if (A.mask) x.ab |= 1 << +a.T[0].slice(3); if (c.gear) used(s, a.me);
      if (a.C.e >= 7) fire(s, 'big', a.me, {});
      if (A.now) { say(s, (leg ? LEGENDS[s.lg[a.me]].n : x ? Who(x) : place(s, c.l)) + ' is used'); go(s, a.a, { ...c, was }, a.T); }
      else { mark(s, a.me, a.T); say(s, You(a.me) + ' ' + vb(a.me, 'use') + ' ' + (leg ? LEGENDS[s.lg[a.me]].n : x ? nm(x) : place(s, c.l)), 'play'); began(s); s.st.push({ k: 't', a: a.a, ...c, act: 1, p: a.T, was, mm }); s.pri = a.me; s.np = 0; }
    }
    return settle(s);
  }
  const used = (s, me) => { add(s.n[me], 'ga'); if (s.bf.includes('piltovanforge')) s.n[me].pf = 1; fire(s, 'gact', me, {}); }; // a gear's ability, Equip included
  const began = s => { if (!s.st.length) s.cs = 1; }; // a player started this chain, so focus will pass afterwards
  function playCard(s, a) {
    const k = CARDS[a.c], me = a.me, n = s.n[me], lg = (n.pl || 0) > 0, down = a.h !== undefined, cc = { me, c: a.c, u: 0, from: a.z };
    const z = a.z === 'hand' ? s.hand[me] : a.z === 'tr' || a.z === 'flow' ? s.tr[me] : null; const was = pay(s, me, a.C, cc, a.tk, a.y, k.t);
    if (a.z === 'hid') s.hid.splice(s.hid.findIndex(h => h.o === me && h.c === a.c && h.l === a.h), 1); else if (z) z.splice(z.indexOf(a.c), 1);
    const heron = n.heron; n.heron = 0; if (!n.pl && own(s, me).some(u => u.c === 'astralheron' && u.l !== 'B')) n.heron = 1; if (heron && n.heron) n.heron = 1;
    const d = { ...a.d, hl: a.h, was }, spent = a.C.e; for (const i of a.d.sac || []) kill(s, byId(s, i)); for (const i of a.d.unb || []) byId(s, i).b--;
    if (k.t === 's') {
      say(s, You(me) + ' ' + vb(me, 'play') + ' ' + k.n + (down ? ' from Hidden' : a.z === 'flow' ? ' from the trash' : ''), 'play'); add(n, 'sp'); n.big = Math.max(n.big || 0, spent);
      const p = a.T.filter(t => t !== 'x:norep'); const it = { k: 's', c: a.c, me, p, hl: a.h, lg, was, kick: a.d.kick, z: a.z, bd: n.bd || 0, x: a.C.a, gone: a.gone }; n.bd = 0; n.ns = 0; n.rp = 0;
      began(s); s.st.push(it); s.pri = me; s.np = 0; mark(s, me, p.filter(t => t !== 'x:rep'));
      add(n, 'pl'); fire(s, 'spell', me, { cost: k.e || 0, spent }); for (const b of [0, 1]) if (at(s, b, me).length) atField(s, 'spell', b, me, { spent });
    } else if (k.t === 'g') {
      const g = putG(s, a.c, me, a.l, fx(a.c).f.ex); say(s, You(me) + ' ' + vb(me, 'play') + ' ' + k.n + (a.l === 'B' ? '' : ' to ' + place(s, a.l)), 'play'); if (a.l !== 'B') n.pb = 1; n.gp = 1; if (own(s, me).some(u => u.c === 'oriannamechanicalmarvel' && u.l !== 'B')) n.om = 1;
      add(n, 'pl'); if (k.eq) n.eqp = 1; if (a.on) attach(s, g, byId(s, a.on)); fx(a.c).on.forEach((A, i) => { if (A.ev === 'play') queue(s, { a: [a.c, 'on', i], ...ctx(g), ...d, lg }); }); fire(s, 'gplay', me, { it: g.i });
    } else { const pl = n.pl || 0; const u = enter(s, me, a.c, a.l, d); s.n[me].pl = pl + 1; n.up = 1; }
    if (down) fire(s, 'hplay', me, {}); if (a.z !== 'hand' && LEGENDS[s.lg[me]].away && !s.le[me]) { s.le[me] = 1; say(s, LEGENDS[s.lg[me]].n + ' is Empowered'); }
    fire(s, 'cplay', me, { cost: k.e || 0, pcost: k.p || 0 }); if ((k.e || 0) >= 7 && k.t !== 's') fire(s, 'big', me, {});
  }

  // ---------- solver ----------
  const FLD = ['x', 's', 'b', 'g', 'z', 'e', 'tk', 'ks', 'ab', 'bm', 'd', 't', 'w', 'a', 'h', 'hs', 'df', 'da', 'tm', 'nm', 'sv', 'pv', 'np', 'dd', 'kd', 'im', 'dy', 'ow', 'bz', 'kp', 'dom', 'steal', 'hr', 'na'];
  const ukey = u => { let k = u.c + u.o + u.l + '.'; for (const f of FLD) if (u[f]) k += f + u[f]; if (fx(u.c).f.mv) k += 'm' + Math.min(u.m, 3); return k; };
  function key(s) {
    const gs = i => s.g.filter(g => g.at === i).map(g => g.c + (g.x ? 'x' : '') + (g.jt ? 'j' : '') + (g.by ? 'b' : '')).sort().join('+'), uk = u => u.at !== undefined ? 'G' + u.c + u.o + where(s, u) + (u.x ? 'x' : '') + (u.e ? 'e' : '') + (u.jt ? 'j' : '') + (u.ab ? 'a' + u.ab : '') + (u.by ? 'b' : '') + (u.at ? '@' + ukey(byId(s, u.at)) : '') : ukey(u) + gs(u.i);
    const us = s.u.map(uk).sort().join('|') + '/' + s.g.filter(g => !g.at).map(uk).sort().join('|');
    const T = t => /^[ug]\d/.test(t) ? (x => x ? uk(x) : '-')(byId(s, tokId(t))) : t, W = i => i ? (x => x ? uk(x) : '-')(byId(s, i)) : '';
    const item = q => !q ? '' : [q.k, q.h || '', q.a ? q.a.join('.') : '', q.c || '', q.me, W(q.u), W(q.it), q.l, q.p ? q.p.map(T) : '', q.i || '', q.hl, q.f, q.kick || '', q.lg ? 1 : 0, q.xs || '', q.n || '', q.m || '', q.bd || '', q.was ? JSON.stringify(q.was) : '', q.o ? JSON.stringify(q.o) : '', q.z || '', q.cx ? item(q.cx) : '', q.mode === undefined ? '' : 'm' + q.mode, q.b === undefined ? '' : 'b' + q.b, q.at === undefined ? '' : '@' + q.at].join(',');
    const sd = s.sd ? [s.sd.b, s.sd.c, s.sd.atk, s.sd.f, s.sd.ph, s.sd.xs, s.sd.won || 0, s.sd.fo, s.sd.np, s.sd.k.map(i => W(i)).sort()].join('/') : '';
    const n = s.n.map(o => { let k = ''; for (const f of WATCH) if (o[f]) k += f + (f === 'pl' || f === 'ch' ? Math.min(o[f], s.deep ? 9 : 2) : o[f]); return k; });
    const dict = o => Object.keys(o).filter(k => o[k]).sort().map(k => k + o[k]).join('');
    return [us, s.hand[0].slice().sort(), s.oh ? s.hand[1].slice().sort() + '/' + s.tr[1].slice().sort() + '/' + s.e[1] : s.hand[1].length, s.tr[0].slice().sort(), s.r.map(dict), s.rd, s.po.map(dict), s.e[0], s.se, s.es, s.eu, s.pts, s.xp, s.ctrl, s.sc, s.con, s.lx, s.le, n, s.dr > 0, sd, s.pri, s.np, s.cs, s.q.map(item).join('&'), s.tq.map(item).join('&'), s.st.map(item).join('&'), s.bb, s.brushed || '', s.hid.map(h => h.o + h.c + h.l + (h.v || '')).sort()].join('#');
  }
  const WATCH = 'pl sp big pw cq dc ch died fd ed sk gd er nr ral lc na fa hc su ns nu bd rp nd id xp dv pb gp om br zi heron eqp up mute f0 f1 bn pyk lm nas ld dw fl pf'.split(' ');
  class Limit extends Error { }
  // Between answers that hold you off equally well, the opponent spends one-use gear on their own fighter, or else does nothing
  const rank = (s, a) => !a ? 0 : a.t === 'ab' && a.me && a.C.S && s.sd && s.sd.c && a.T.some(t => t[0] === 'u' && (u => u && u.o === 1 && u.l === s.sd.b)(byId(s, tokId(t)))) ? 3 : a.t === 'pass' || a.t === 'end' ? 2 : 1;
  // value(s): fewest decisions to a forced win, or Infinity. The opponent's choices are assumed to be the worst for you.
  function Solver(limit) {
    const memo = new Map(); let n = 0;
    const cost = a => a.t === 'end' || a.t === 'pass' ? 0 : 1, opp = s => turn(s) === 1;
    // Free resources from gear and legends are always worth taking first
    const trim = (s, L) => { if (L.length < 2) return L; const f = L.filter(a => !(a.C && a.C.S && s.cg) && (a.t === 'leg' || a.t === 'ab') && abil2(a) && a.t !== 'move' && !a.k && (a.t === 'leg' || byId(s, a.u).at !== undefined)); return f.length ? [f[0]] : L; };
    const abil2 = a => a.a && abil(a.a).now && abil(a.a).gain && !a.C.e && !a.C.a && !a.C.p;
    function value(s) {
      if (s.win) return 0; if (s.lost) return Infinity;
      const k = key(s), m = memo.get(k); if (m !== undefined) return m;
      if (++n > (limit || 1e6)) throw new Limit('limit');
      memo.set(k, Infinity); let best; const L = legal(s);
      if (opp(s)) { best = 0; for (const a of L) { best = Math.max(best, value(apply(s, a))); if (best === Infinity) break; } }
      else { best = Infinity; for (const a of trim(s, L)) best = Math.min(best, cost(a) + value(apply(s, a))); }
      memo.set(k, best); return best;
    }
    function line(s) { // one best line, as [state, action] pairs
      const out = [];
      for (let g = 0; g < 260 && !s.win; g++) {
        const o = opp(s), L = o ? legal(s) : trim(s, legal(s)); let b = null, bv = o ? -1 : Infinity;
        for (const a of L) { const v = value(apply(s, a)) + (o ? 0 : cost(a)); if (o ? v > bv || (v === bv && rank(s, a) > rank(s, b)) : v < bv) { bv = v; b = a; } }
        if (!b) return null; out.push([s, b]); s = apply(s, b);
      }
      return s.win ? out : null;
    }
    return { value, line, opp, get n() { return n; } };
  }

  // ---------- words ----------
  // The source of a chain item or a choice, and what it does
  const title = q => q.k === 's' ? CARDS[q.c].n : q.h ? ASK[q.h].n.split(':')[0] : q.a && q.a[0] === '*' ? (q.u && q.c ? CARDS[q.c].n : 'Trigger') : q.a[0][0] === '#' ? LEGENDS[q.a[0].slice(1)].n : q.a[0][0] === '@' ? FIELDS[q.a[0].slice(1)].n : (CARDS[q.a[0]] || CARDS[q.c]).n;
  const tell = q => { if (q.h) return ASK[q.h].n; const A = q.k === 's' ? fx(q.c).spell : abil(q.a); return q.k === 's' && CARDS[q.c].x ? CARDS[q.c].x : cap(A.x || 'its effect'); };
  const art = q => q.k === 's' ? q.c : q.a && q.a[0] !== '*' ? q.a[0] : q.c;
  const PAYN = { a: 'any', u: 'legend', g: 'legend' };
  function label(s, t, a = {}) { // the words for an 'x:' or 'r:' option
    if (t[0] === 'r') return 'Recycle a ' + DOMAINS[t[2]].n + ' rune'; if (t[0] === 't') return CARDS[t.slice(2)].n + ' (trash)';
    if (t[0] === 'k') { const q = s.st[+t.slice(1)]; return q ? title(q) : 'that spell'; }
    const q = s.q[0] || s.tq[0], L = q && q.h && ASK[q.h].l; if (L && L[t]) return L[t];
    const f = a.c && fx(a.c), A = a.a ? abil(a.a) : q && q.a ? abil(q.a) : f && f.spell;
    if (/^x:m\d/.test(t)) return cap(((A && A.modes) || [])[+t.slice(3)]?.x || t); if (/^x:ab\d/.test(t)) return cap(abil(a.a).x);
    if (t === 'x:kick') return f.kick.n || 'Pay the extra cost: ' + costText(f.kick.C); if (t === 'x:rep') return 'Repeat it'; if (t === 'x:norep') return 'Don’t repeat';
    if (t.startsWith('x:kill:')) return t.length > 7 ? 'Kill ' + t.slice(7).split(',').map(i => nm(byId(s, +i))).join(' and ') : 'Kill nothing';
    if (t.startsWith('x:split:')) return t.slice(8).split(',').map(p => { const [i, n] = p.split('='); return n + ' to ' + nm(byId(s, +i)); }).join(', ');
    if (t === 'x:leg') return 'Your legend'; if (t === 'x:run') return 'A rune'; if (t.startsWith('x:set:')) return t.length > 6 ? t.slice(6).split(',').map(i => nm(byId(s, +i))).join(' and ') : 'Nobody';
    if (t.startsWith('x:sv:')) { const k = t.slice(5); return { armory: 'Pay 1 Fury to save it', boss: 'Pay 1 Power, exhaust your legend: save it', altar: 'Pay 3 Power to save it' }[k] || 'Kill ' + nm(byId(s, +k)) + ' to save it'; }
    if (t.startsWith('x:pay:')) return 'Pay with ' + [...t.slice(6).replace('+L', '')].map(d => DOMAINS[d] ? DOMAINS[d].n : PAYN[d]).concat(t.endsWith('+L') ? ['legend'] : []).join(' + ');
    if (t.startsWith('x:nm:')) return 'Name ' + CARDS[t.slice(5)].n;
    if (/^x:n\d/.test(t)) return 'Pay ' + t.slice(3) + ' Power';
    if (t === 'x:yes') return A && A.pay ? costText(A.pay) : 'Yes';
    return { 'x:ready': 'Accelerate: enters ready (+1 Energy, +1 Power)', 'x:exh': 'Enters exhausted', 'x:nokick': 'No extra cost', 'x:no': 'Skip', 'x:none': 'Nobody else', 'x:drawn': 'Discard a drawn card', 'x:song': 'Exhaust your legend and three units: costs 2 less', 'x:eq1': 'Pay the first cost', 'x:eq2': 'Pay the other cost' }[t] || t;
  }
  const CN = { T: 'exhaust it', S: 'sacrifice it', D: 'discard 1', K: 'kill a friendly unit', G: 'kill a friendly gear', Z: 'kill a friendly unit or gear', E: 'exhaust a friendly unit', M: 'exhaust a Mighty unit', Y: 'kill a Mighty unit', P: 'kill a Bird, Cat, Dog or Poro', R: 'return a friendly gear', V: 'return a friendly unit', B: 'spend a buff', Q: 'spend its buff', U: 'disempower it', H: 'recycle a unit from your trash', I: 'banish a unit or gear from your trash', L: 'exhaust your legend' };
  function costText(C) { const o = []; if (C.e) o.push(C.e + ' Energy'); if (C.p) o.push(C.p + ' ' + (C.doms ? DOMAINS[C.doms[0]].n : 'Power')); if (C.a) o.push(C.a + ' Power'); if (C.X) o.push(C.X + ' XP'); if (C.J) o.push('recycle ' + C.J + ' from your trash'); for (const k in CN) if (C[k]) o.push(k === 'E' && C.E > 1 ? 'exhaust ' + C.E + ' friendly units' : CN[k]); return o.join(', ') || 'nothing'; }
  function aims(L, sp) { // the choices made while playing a card: modes first, each followed by its targets
    if (!L.length) return ''; const md = L.some(([t]) => /^x:m\d/.test(t)); let o = '', fresh = 1;
    for (const [t, w] of L) { const m = /^x:m\d/.test(t), tg = /^[uglhkt]/.test(t); if (!o) { o = (md || !tg ? ': ' : sp ? ' on ' : ' to ') + w; } else o += (m ? '; ' : fresh && md && tg ? ' → ' : ', ') + w; fresh = m; }
    return o;
  }
  function describe(s, a) {
    const T = t => /^[ug]\d/.test(t) ? (u => u ? (u.o ? 'their ' : '') + nm(u) : 'it')(byId(s, tokId(t))) : t[0] === 'l' ? place(s, value(s, t)) : t[0] === 'h' ? CARDS[t.slice(2)].n : (w => /^[kt]/.test(t) ? w : w[0].toLowerCase() + w.slice(1))(label(s, t, a));
    const p = a.p.filter(t => t !== 'x:norep').map(T), top = s.st[s.st.length - 1], they = a.me ? 'The opponent plays ' : 'Play ';
    if (a.t === 'pass') return turn(s) ? title(top) + ': the opponent lets it resolve' : s.np || !replies(s).length ? title(top) + ' resolves' : 'Let ' + title(top) + ' resolve'; if (a.t === 'end') return turn(s) ? 'The opponent passes' : (s.sd.np || !replies(s).length ? 'Conclude the showdown at ' : 'Pass in the showdown at ') + place(s, s.sd.b);
    if (a.t === 'move') return 'Move ' + a.us.map(i => nm(byId(s, i))).join(' and ') + ' to ' + place(s, a.to);
    if (a.eq) return 'Equip ' + nm(byId(s, a.u)) + ' to ' + p.slice(1).join(', ');
    if (a.me && a.t === 'ab') return 'The opponent uses ' + nm(byId(s, a.u)) + (l => l.length ? ' on ' + l.join(' and ') : '')(a.p.slice(1).filter(t => /^[ug]\d/.test(t)).map(T));
    if (a.t === 'ab') return p[0] + ': ' + abil(a.a).x + (l => l.length ? ' (' + l.map(T).join(', ') + ')' : '')(a.p.slice(1).filter(t => !/^x:(ab|norep)/.test(t))); if (a.t === 'leg') return LEGENDS[s.lg[a.me]].n + (a.a && CARDS[a.a[0]] ? ' with ' + CARDS[a.a[0]].n : '') + (p.length ? ': ' + p.join(' to ') : '');
    if (a.t === 'pick') { const q = s.q[0] || s.tq[0]; return (q.h === 'assign' ? 'Assign damage' : title(q)) + ': ' + p.join(', '); }
    return they + CARDS[a.c].n + (a.h !== undefined ? ' from Hidden' : a.z === 'flow' || a.z === 'tr' ? ' from the trash' : '') + aims(a.p.filter(t => t !== 'x:norep').map((t, i) => [t, p[i]]), CARDS[a.c].t === 's') + (top ? ', in answer to ' + title(top) : '');
  }

  const KWT = {}; // indexes of the keyword triggers in FX['*'], filled by fx.js
  const api = {
    start: p => settle(start(p)), clone, legal, moves, abilities, apply, might, assault, shield, tank, ganks, total, energy, en, role, Solver, Limit, label, describe, byId, at, place, key, title, tell, art, turn, where, worn, kw, runes, lethal, temp, deflect, costText, abil, picks, sel, powerOf,
    TAGS, FX, fx, KWT, NONE, ASK, mix, own, mates, field, tag, mighty, value, pool, hurt, kill, banish, bounce, recall, lower, sink, raise, tap, ready, buff, stun, empower, discard, draw, channel, wake, gainXP, point, fight, move, canMove, canLand, token, gold, bomb, attach, blink, enter, counter, contest, shield, hits, fire, selfFire, queue, add, say, src, Who, who, nm, FIL, LOCS, loc, settle, leave, ways, payP, go, replies, immune, pacifist, rank
  };
  return api;
})();
