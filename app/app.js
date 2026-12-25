// Interface: daily schedule, input, automatic showdowns, attempts and sharing.
{
  const $ = id => document.getElementById(id);
  const E = Engine, MAX = 5, KEY = 'dailylethal1', EPOCH = [2026, 11, 24]; // puzzle 1 is 24 December 2026
  const midnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = () => Math.max(1, Math.round((midnight(new Date()) - new Date(...EPOCH)) / 864e5) + 1);
  const dateOf = n => new Date(EPOCH[0], EPOCH[1], EPOCH[2] + n - 1);
  const puzzle = n => n < 0 ? PRACTICE[-n - 1] : PUZZLES[(n - 1) % PUZZLES.length]; // below zero: practice, outside the daily count

  let store = { days: {} };
  try { store = JSON.parse(localStorage.getItem(KEY)) || store; } catch (e) { }
  if (!store.prac) store.prac = {};
  // A result belongs to the puzzle it was played on. If the list has changed since, that number starts fresh and a finished result moves to `old`, which still counts in the stats.
  if (!store.old) store.old = [];
  if (store.v !== 4) { // saves from before results carried a title: practice 1 to 3 are now 4 to 6
    const was = store.prac; store.prac = {}; store.v = 4;
    for (const x in was) { const k = +x - 3; if (PRACTICE[-k - 1]) store.prac[k] = { ...was[x], t: PRACTICE[-k - 1].title, line: [] }; }
  }
  for (const x in store.days) { const d = store.days[x]; if (d.t !== puzzle(+x).title) { if (d.done) store.old.push({ ...d, n: +x, line: [] }); delete store.days[x]; } }
  for (const x in store.prac) { const p = puzzle(+x); if (!p || store.prac[x].t !== p.title) delete store.prac[x]; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { } };

  let n, P, S, solver, hist, lock, sel, note, day, timer, mode; // mode: 'play' | 'free' | 'watch'
  const rec = () => { const d = n < 0 ? store.prac : store.days; return d[n] || (d[n] = { t: P.title, rows: [], done: 0, win: 0, hint: 0, line: [] }); };
  const over = () => S.win || S.lost, isOpp = () => !over() && E.turn(S) === 1, asking = () => !over() && !isOpp() && (S.q.length || S.tq.length) > 0;
  let legalFor, legalList; const L = () => { if (legalFor !== S) { legalFor = S; legalList = E.legal(S); } return legalList; };
  // Nobody has a real choice left: the step can go ahead by itself. Anything either side could answer waits for you.
  const gains = a => a.a && E.abil(a.a).now && E.abil(a.a).gain; // only adds Energy or Power
  const live = (s, d = 0) => E.legal(s).some(a => a.t !== 'pass' && a.t !== 'end' && (!gains(a) || (d < 3 && live(E.apply(s, a), d + 1))));
  let givenFor, givenIs; function given() {
    if (givenFor === S) return givenIs; givenFor = S; givenIs = false; if (over() || isOpp() || asking() || !(S.st.length || S.sd)) return false;
    if (S.st.length) { const q = S.st[S.st.length - 1]; return givenIs = (S.np > 0 || !E.replies(S).length) && ((!q.me && (q.p || []).some(x => /^k\d/.test(x))) || !live(S)); } // your own counter needs no second look
    return givenIs = !S.sd.c && S.sd.atk !== 1 && (S.sd.np > 0 || !E.replies(S).length) && !live(S); // walking into an empty battlefield
  }
  let pace = 1; const beat = () => !S.st.length ? 900 : S.st[S.st.length - 1].me ? 1900 : 1200; // long enough to see the card
  const threats = () => over() || mode === 'watch' || S.q.length || S.tq.length || !(S.st.length || S.sd) ? [] : isOpp() ? L() : (S.st.length ? S.np : S.sd.np) ? [] : E.replies(S);
  let foes = []; const foe = f => foes.some(f) ? isOpp() ? ' hot' : ' may' : ''; // cards the opponent could answer with
  const worth = s => { try { return solver.value(s); } catch (e) { return NaN; } };

  // ---------- loading ----------
  function load(k) {
    n = k; P = puzzle(n); solver = E.Solver(400000); day = rec(); mode = day.done ? 'free' : 'play';
    reset(); preload();
    if (mode === 'play') for (const a of day.line) { try { if (a.y && a.y.r['?']) throw 0; push(a, true); } catch (e) { day.line = []; reset(); break; } }
    render(); after();
    setTimeout(() => worth(E.start(P)), 60); // warm up so later answers are instant
  }
  function reset() { clearTimeout(timer); S = E.start(P); hist = []; lock = 0; sel = null; note = 0; }
  function push(a, quiet) {
    const by = isOpp() ? 'opp' : a.t === 'end' || a.t === 'pass' ? a.t : 'you', text = E.describe(S, a), b = S;
    const own = a.t === 'end' && given(); S = { ...S, log: [] }; const nx = E.apply(S, a); S = b;
    note = 0; hist.push({ s: S, a, by, text, ev: nx.log }); S = { ...nx, log: null }; sel = null;
    if ((a.t === 'end' && !own) || by === 'opp') lock = hist.length;
    if (mode === 'play' && !quiet) { day.line = hist.map(h => h.a); save(); }
  }
  function act(a) { clearTimeout(timer); push(a); render(); after(); }

  // The opponent moves without you, and so does any step nobody can answer. Everything else waits for a click.
  function after() {
    clearTimeout(timer);
    if (over()) { timer = setTimeout(finish, 900 * pace); return; }
    if (mode !== 'watch' && isOpp()) timer = setTimeout(() => {
      const L1 = L(), idle = a => a.t === 'pass' || a.t === 'end'; let best = null, bv = -1; // whatever holds you off longest
      for (const a of L1) { const v = worth(E.apply(S, a)); if (v > bv || (v === bv && (v === Infinity ? idle(a) : E.rank(S, a) > E.rank(S, best)))) { bv = v; best = a; } }
      act(best || L1.find(a => !idle(a)) || L1[0]);
    }, 1300 * pace);
    else if (mode !== 'watch' && given()) { // hold it by pointing at the card
      const go = () => { if (sel || (!touch && document.querySelector('#turn .top:hover'))) { timer = setTimeout(go, 250); return; } act({ t: S.st.length ? 'pass' : 'end', p: [] }); };
      timer = setTimeout(go, beat() * pace);
    }
  }
  // ---------- attempts ----------
  function marks() { // g: lethal still there, r: the step that lost it, n: after that
    const out = []; let lost = false;
    hist.forEach((h, i) => {
      if (h.by === 'opp') return;
      const gone = !lost && worth(hist[i + 1] ? hist[i + 1].s : S) === Infinity;
      if (h.by !== 'you') { if (gone) { out.push('r'); lost = true; } return; } // passing can be the mistake too
      if (lost) out.push('n'); else if (gone) { out.push('r'); lost = true; } else out.push('g');
    });
    if (!S.win && !lost) out.push('r'); // stopped while lethal was still on the table
    return out.slice(0, 14).join('');
  }  function finish() {
    if (mode === 'watch') { mode = 'free'; render(); return; }
    if (mode === 'free') { if (S.win) { render(); } return; }
    day.rows.push(marks()); day.line = [];
    if (S.win || day.rows.length >= MAX) { day.done = 1; day.win = S.win; day.live = n === today() ? 1 : 0; mode = 'free'; save(); render(); showEnd(); return; }
    save(); reset(); note = 1; render();
  }
  const told = (t, o) => o && !/the opponent/i.test(t) ? 'Opponent: ' + t : t;
  const squares = r => [...r].map(c => `<i class="${c}"></i>`).join('');
  const shareText = () => `Daily lethal ${n < 0 ? 'practice: ' + P.title : '#' + n} ${day.win ? day.rows.length : 'X'}/${MAX}${day.hint ? ' with a hint' : ''}\n` + day.rows.map(r => [...r].map(c => ({ g: '🟩', r: '🟥', n: '⬛' })[c]).join('')).join('\n');
  function showEnd() {
    const line = solver.line(E.start(P)).filter(([s, a]) => a.t !== 'end' && a.t !== 'pass').map(([s, a]) => told(E.describe(s, a), solver.opp(s)));
    $('endBox').innerHTML = `<h2>${day.win ? 'Lethal found' : 'Out of attempts'}</h2><p>${day.win ? `Solved on attempt ${day.rows.length} of ${MAX}.` : 'The win was there. Here is one way to take it.'} ${n < 0 ? 'Practice doesn’t count towards your streak.' : 'Current streak: ' + streak() + '.'}</p>
      ${day.rows.map((r, i) => `<div class="sq"><span>${i + 1}</span>${squares(r)}</div>`).join('')}
      <div class="btns"><button class="main" id="bShare" type="button">Copy result</button><button id="bWatch" type="button">Watch the solution</button><button id="bFree" type="button">Play it again</button></div>
      <h3>${day.win ? 'The shortest line' : 'Solution'}</h3><ol>${line.map(x => `<li>${x}</li>`).join('')}</ol><p id="next"></p>`;
    tick(); if (!$('end').open) $('end').showModal();
    $('bShare').onclick = async e => { const b = e.currentTarget; let ok = true; try { await navigator.clipboard.writeText(shareText()); } catch (x) { const a = document.createElement('textarea'); a.value = shareText(); a.style.cssText = 'position:fixed;opacity:0'; b.after(a); a.select(); try { ok = document.execCommand('copy'); } catch (y) { ok = false; } a.remove(); } b.textContent = ok ? 'Copied' : 'Copy blocked'; };
    $('bWatch').onclick = () => { $('end').close(); watch(); };
    $('bFree').onclick = () => { $('end').close(); mode = 'free'; reset(); render(); };
  }
  function watch() {
    mode = 'watch'; reset(); render(); const line = solver.line(E.start(P)); let i = 0;
    const go = () => { if (mode !== 'watch') return; if (i >= line.length) { mode = 'free'; render(); return; } push(line[i++][1], true); render(); timer = setTimeout(go, 1700); };
    timer = setTimeout(go, 900);
  }
  function streak() { let k = 0, d = today(); const w = x => [store.days[x], ...store.old.filter(o => o.n === x)].some(r => r && r.win && r.live); if (!w(d)) d--; while (w(d)) { k++; d--; } return k; }
  function tick() { const e = $('next'); if (!e) return; const m = midnight(new Date()); m.setDate(m.getDate() + 1); const s = Math.max(0, Math.floor((m - Date.now()) / 1000)); e.textContent = `Next puzzle in ${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min.`; }
  setInterval(tick, 20000);

  // ---------- selection ----------
  // sel: { kind, c, p: what's been picked so far, acts: the plays it can still become }. Each pick narrows them down by one token.
  const casting = () => S.q.length && S.q[0].h === 'cast', path = a => casting() && a.t === 'play' ? ['c:' + a.c, ...a.p] : a.p;
  const groups = new WeakMap();
  function group(a) { // tokens that belong to one "choose several" can be picked in any order: [group number or 0 for each token]
    if (groups.has(a)) return groups.get(a);
    const P = path(a), T = a.T || (a.t === 'pick' && a.n !== undefined ? a.p.slice(a.k || 0, (a.k || 0) + a.n) : []), out = P.map(() => 0), at = T.length ? P.findIndex((_, i) => T.every((x, j) => P[i + j] === x)) : -1;
    const root = a.t === 'play' ? CARDS[a.c].t === 's' && E.fx(a.c).spell : a.a ? E.abil(a.a) : a.t === 'pick' && !S.q.length && S.tq.length ? E.abil(S.tq[0].a) : null;
    if (root && at >= 0) { let A = root, k = 0, g = 0; T.forEach((x, j) => { if (/^x:m\d/.test(x)) { A = root.modes[+x.slice(3)]; k = 0; return; } if (x === 'x:rep') { A = root; k = 0; return; } const sp = A && A.tg && A.tg[k++]; if (!sp) return; if (!sp.more) g++; out[at + j] = g; }); }
    groups.set(a, out); return out;
  }
  function next(a, p) { // the tokens that could follow p on the way to a; [] when p is all of it, null when a doesn't fit
    const P = path(a), G = group(a); let i = 0;
    for (;;) {
      if (i >= P.length) return p.length === P.length ? [] : null;
      let j = i + 1; if (G[i]) while (j < P.length && G[j] === G[i]) j++;
      const left = P.slice(i, j); for (const t of p.slice(i, j)) { const x = left.indexOf(t); if (x < 0) return null; left.splice(x, 1); }
      if (p.length < j) { const u = left.filter(t => t !== 'x:none'); return u.length ? u : left; }
      i = j;
    }
  }
  const acts = () => over() || mode === 'watch' || isOpp() || !sel || !sel.acts ? [] : sel.acts.filter(a => next(a, sel.p));
  const options = () => [...new Set(acts().flatMap(a => next(a, sel.p)))], ready = () => acts().find(a => !next(a, sel.p).length);
  function choose(t) { sel.p.push(t); narrow(1); }
  function narrow(chosen) { // go ahead once nothing is left to pick, and skip choices that aren't choices
    for (let g = 0; g < 20; g++) {
      const o = options(), done = ready(); if (done && !o.length) { if (chosen || sel.p.some(x => /^k\d/.test(x))) { // a counter with one thing to counter needs no more questions
        act(done); return; } break; }
      if (done || o.length !== 1 || !'xk'.includes(o[0][0]) || (sel.kind === 'q' && !sel.p.length)) break; sel.p.push(o[0]);
    }
    render();
  }
  function pickSource(kind, c, list, id, p = []) { // kind: card, leg, ab (unit, gear or battlefield), hid (a facedown card) or tr (from the trash)
    if (sel && sel.kind === kind && sel.c === c && sel.id === id) { sel = null; render(); return; }
    sel = { kind, c, id, p: p.slice(), acts: list }; narrow(0);
  }
  const dests = () => { // where every selected unit can go
    if (!sel || sel.kind !== 'units') return [];
    const m = E.moves(S); return ['B', 0, 1].filter(l => sel.ids.every(i => { const x = m.find(y => y.u.i === i); return x && x.to.includes(l); }) && moving(l));
  };
  const moving = l => L().find(a => a.t === 'move' && a.to === l && a.us.length === sel.ids.length && a.us.every(i => sel.ids.includes(i)));
  // What the selected card would cost: the cheapest way to finish what's been picked so far.
  function price() {
    if (!sel || !sel.acts || sel.kind === 'q') return null; let best = null;
    for (const a of acts().slice(0, 200)) {
      if (!a.C) continue; const r = {}; let k = 0; for (const d in (a.y || {}).r || {}) { const m = Math.max(0, a.y.r[d] - (S.po[0][d] || 0)); if (m && S.r[0][d]) k += r[d] = m; }
      const kind = a.t === 'play' ? CARDS[a.c].t : 'u', e = a.C.e || 0, own = Math.max(0, e - (E.en(S, 0, kind) - S.e[0])); if (!best || e + k < best.e + best.k) best = { e, k, r, left: S.e[0] - own };
    }
    return best;
  }
  const fromHand = c => L().filter(a => a.t === 'play' && a.c === c && a.z === 'hand');
  function whyNot(c) {
    const k = CARDS[c]; if (over() || asking() || isOpp() || fromHand(c).length) return '';
    const quick = k.sp === 'R' || k.qd, e = E.energy(S, 0, c), p = E.powerOf(S, 0, c);
    if (S.st.length && !quick) return 'Only a Reaction can answer the chain';
    if (S.sd && k.t === 'u') return 'Units can’t be played during a showdown';
    if (S.sd && !k.sp && !quick) return k.t === 'g' ? 'This gear can only be played in your main phase' : 'This spell can only be played in your main phase';
    if (E.en(S, 0, k.t) < e) return `Costs ${e} Energy and you have ${E.en(S, 0, k.t)}`;
    if ([...new Set(k.d)].reduce((a, d) => a + (S.r[0][d] || 0) + (S.po[0][d] || 0), 0) + (S.po[0].a || 0) + (S.lg[0] === 'voidd' && !S.lx[0] && k.t === 's' ? 1 : 0) < p) return 'Not enough Power of the right domain';
    return E.fx(c).f.dead ? 'This card has no use in these puzzles' : 'No legal target right now';
  }
  // ---------- drawing ----------
  const some = w => v => w + (v > 1 ? ' ' + v : ''), KW = { assault: v => 'Assault ' + v, shield: v => 'Shield ' + v, tank: () => 'Tank', gank: () => 'Ganking', accel: () => 'Accelerate', backline: () => 'Backline', deflect: some('Deflect'), disarm: some('Disarm'), ambush: () => 'Ambush', weaponmaster: () => 'Weaponmaster', temporary: () => 'Temporary', hunt: some('Hunt') };
  const text = c => { const k = CARDS[c]; return [...Object.entries(k.k || {}).map(([x, v]) => KW[x](v) + '.'), k.sp === 'A' ? 'Action.' : k.sp === 'R' ? 'Reaction.' : '', k.qd ? 'Quick-Draw.' : '', k.hide ? 'Hidden.' : '', k.x].filter(Boolean).join(' '); };
  const cost = c => CARDS[c].tok ? 'Token' : `${CARDS[c].e} Energy` + (CARDS[c].p ? `, ${CARDS[c].p} ${[...CARDS[c].d].map(d => DOMAINS[d].n).join(' or ')} Power` : '');  // Real card faces. A card whose image can't load is written out instead.
  const bad = new Set(), keep = new Map(); let good = 0, off = false, redraw;
  const shown = k => !off && !!IMAGES[k] && !bad.has(k) && (!!PIC[k] || packOf(k) < 0), packs = new Map();
  const words = k => { const c = CARDS[k], o = c || LEGENDS[k] || FIELDS[k] || { n: CHAMP_NAMES[k] || '', x: '' }; return `<span class="txt"><b>${o.n}</b>${c ? `<i>${cost(k)}${c.t === 'u' ? `. ${c.m} Might` : ''}</i><span>${text(k)}</span>` : `<span>${o.x}</span>`}</span>`; };
  const face = k => shown(k) ? `<img src="${imgUrl(k)}" alt="" data-k="${k}" decoding="sync" draggable="false">` : words(k);
  function preload() { // keeping the images in memory stops them flashing when the board is redrawn
    const ks = new Set([...P.hand, ...P.ohand, ...P.u.map(u => u[0]), ...P.bf, P.leg, P.oleg, ...P.hid.map(h => h.c), ...P.ohid.map(h => h.c), ...P.tr, ...P.otr, CHAMPS[P.leg], CHAMPS[P.oleg], ...[...P.runes, ...theirRunes()].map(d => 'rune-' + d)]);
    for (const k of ks) if (shown(k) && !keep.has(k)) { const i = new Image(); i.onload = () => good++; i.dataset.k = k; i.onerror = () => failed(k); i.src = imgUrl(k); keep.set(k, i); }
    const more = [...new Set([...ks].map(packOf))].filter(n => n >= 0 && !packs.has(n)); // names and text stand in until a pack arrives
    for (const n of more) { const s = document.createElement('script'); s.src = `pack/${n}.js`; packs.set(n, 0); s.onload = s.onerror = () => { packs.set(n, 1); if (![...packs.values()].includes(0)) { preload(); render(); } }; document.head.append(s); }
  }
  function failed(k) { bad.add(k); if (!good && bad.size > 3) off = true; clearTimeout(redraw); redraw = setTimeout(render, 80); }
  document.addEventListener('error', e => { if (e.target.dataset && e.target.dataset.k) failed(e.target.dataset.k); }, true);

  const signed = d => (d > 0 ? '+' : '−') + Math.abs(d);
  const sym = '<i class="mt" role="img" aria-label="Might"></i>', mark = t => t.replace(/([+−-]?\d+) Might\b/g, (_, k) => k.replace('-', '−') + sym); // Might is written with its symbol, as on the cards
  const isGear = x => x.at !== undefined, tok = x => (isGear(x) ? 'g' : 'u') + x.i;
  function states(u) { // everything about a unit or gear that its printed card doesn't show
    const out = []; if (isGear(u)) return u.e ? ['Empowered'] : out; const k = CARDS[u.c].k || {}, plus = (w, now, was) => { if (now > (was || 0)) out.push(now > 1 ? w + ' ' + now : w); };
    if (u.s) out.push('Stunned'); if (u.d) out.push(u.d + ' damage'); if (u.b) out.push(u.b > 1 ? 'Buffed ×' + u.b : 'Buffed'); if (u.e) out.push(u.e > 1 ? 'Empowered ×' + u.e : 'Empowered');
    if (u.ks) out.push('Assault = Shield'); plus('Assault', E.kw(S, u, 'assault'), k.assault); plus('Shield', E.shield(S, u), k.shield); plus('Ganking', E.ganks(S, u) ? 1 : 0, k.gank); plus('Tank', E.tank(S, u) ? 1 : 0, k.tank); plus('Deflect', E.kw(S, u, 'deflect'), k.deflect);
    if (u.tm && !k.temporary) out.push('Temporary'); if (u.nm) out.push('Can’t move'); if (u.sv) out.push('Protected');
    return out;
  }
  const picked = x => sel && (sel.kind === 'units' ? sel.ids.includes(x.i) && !isGear(x) : sel.p.includes(tok(x)));
  const works = x => E.abilities(S).filter(a => a.u === x.i); // what a unit or gear can do right now
  function unit(u, opt) {
    const k = CARDS[u.c], g = isGear(u), m = g ? 0 : E.might(S, u), d = m - (k.m || 0), st = states(u), worn = g ? [] : E.worn(S, u), can = opt.includes(tok(u)), on = picked(u);
    const use = g && !u.o && !sel && !asking() && !isOpp() && !over() && mode !== 'watch' && works(u).length, host = g && u.at ? E.byId(S, u.at) : null;
    const h = `<button type="button" class="unit${g ? ' gear' : ''}${u.x ? ' x' : ''}${can ? ' can' : ''}${on ? ' sel' : ''}${use ? ' use' : ''}${u.o ? foe(a => a.t !== 'play' && a.u === u.i) : ''}" data-u="${u.i}" aria-label="${u.o ? 'Enemy' : 'Your'} ${k.n}${g ? host ? ', attached to ' + CARDS[host.c].n : ', gear' : `, ${m} Might`}${u.x ? ', exhausted' : ''}${st.map(x => ', ' + x).join('')}"><span class="pic">${face(u.c)}</span>${!g && d ? `<span class="ct${d < 0 ? ' neg' : ''}"><b>${sym}</b>${signed(d)}</span>` : ''}${st.length ? `<span class="st">${st.map(x => `<i class="${/damage/.test(x) ? 'hurt' : x.split(' ')[0].toLowerCase()}">${x}</i>`).join('')}</span>` : ''}</button>`;
    return worn.length ? `<span class="slot">${h}<span class="worn">${worn.map(w => unit(w, opt)).join('')}</span></span>` : h;
  }
  function hcard(c, i, o, opt, tr) { // a card in hand, or one in your trash that can be played from there
    const k = CARDS[c], hand = S.hand[o], e = o || tr ? k.e : E.energy(S, 0, c), can = !tr && opt.includes('h:' + c) && (!o || !S.hand[0].includes(c)), on = !o && sel && sel.kind === (tr ? 'tr' : 'card') && sel.c === c && (tr || hand.indexOf(c) === i), hot = o ? foe(a => a.z === 'hand' && a.c === c) : '', use = !o && !can && !on && !sel && !over() && !asking() && !isOpp() && mode !== 'watch' && (tr || !whyNot(c));
    return `<button type="button" style="--t:${o || tr ? 0 : i - (hand.length - 1) / 2}" class="hc${can ? ' can' : ''}${on ? ' sel' : ''}${use ? ' use' : ''}${hot}${tr ? ' tr' : ''}" ${o ? 'data-o' : tr ? 'data-t' : 'data-h'}="${c}" aria-label="${k.n}${tr ? ', in your trash' : `, ${e} Energy`}${k.t === 'u' ? `, ${k.m} Might` : ''}. ${text(c)}"><span class="pic">${face(c)}</span>${e !== k.e ? `<span class="ct low">${e}</span>` : ''}${tr ? '<span class="cap">Trash</span>' : ''}</button>`;
  }
  const legCard = o => { const l = S.lg[o], G = LEGENDS[l], can = !o && !sel && !asking() && !over() && !isOpp() && L().some(a => a.t === 'leg'), x = !o && S.lx[0]; return `<button type="button" class="unit leg${can ? ' use' : ''}${x ? ' x' : ''}${sel && sel.kind === 'leg' && !o ? ' sel' : ''}" data-l="${o}" aria-label="${o ? 'Opponent’s' : 'Your'} legend, ${G.w}, ${G.n}${x ? ', exhausted' : ''}"><span class="pic">${face(l)}</span>${S.le[o] ? `<span class="st"><i class="empowered">Empowered${S.le[o] > 1 ? ' ×' + S.le[o] : ''}</i></span>` : ''}</button>`; };  // The Chosen Champion's place beside its legend. Every puzzle so far starts after it was played; a puzzle can say otherwise with champ: { c, used: 0 }.
  const champion = o => { const c = (o ? P.ochamp : P.champ) || { c: CHAMPS[o ? P.oleg : P.leg], used: 1 }, name = (CARDS[c.c] || {}).n || CHAMP_NAMES[c.c]; return `<button type="button" class="unit champ${c.used ? ' used' : ''}" data-ch="${o ? 1 : 0}" aria-label="${o ? 'Opponent’s' : 'Your'} champion, ${name}, ${c.used ? 'already used' : 'not used yet'}"><span class="pic">${face(c.c)}</span><span class="cap">${c.used ? 'Used' : 'Champion'}</span></button>`; };
  // Facedown cards at a battlefield, yours or theirs. Everyone knows they're there, and you can see what they are.
  const facedown = (b, o) => S.hid.filter(h => h.l === b && h.o === o).map(h => {
    const k = CARDS[h.c], id = `${h.o}${b}${h.c}`, on = sel && sel.kind === 'hid' && sel.id === id, act = !h.o && !on && !sel && !over() && !asking() && !isOpp() && mode !== 'watch' && L().some(a => a.h === b && a.c === h.c), hot = h.o ? foe(a => a.h === b && a.c === h.c) : '';
    return `<button type="button" class="unit hid${h.o ? ' foe' : ''}${on ? ' sel' : ''}${act ? ' use' : ''}${hot}" data-hd="${id}" aria-label="${h.o ? 'Opponent’s' : 'Your'} hidden card at ${FIELDS[S.bf[b]].n}: ${k.n}, free to play. ${text(h.c)}"><span class="pic">${face(h.c)}</span><span class="cap">Hidden</span></button>`;
  }).join('');  // Score tracks zigzag from 0 to the winning score, like the ones printed on playmats.
  function track(p) {
    const V = S.V, at = S.pts[p], label = p ? 'Opponent' : 'You', svg = flat => {
      const k = i => p && !flat ? i : V - i, xy = i => flat ? [18 + i * (264 / V), i % 2 ? 32 : 16] : [i % 2 ? 50 : 18, 18 + k(i) * (222 / V)], N = Array.from({ length: V + 1 }, (_, i) => i);
      return `<svg class="${flat ? 'flat' : 'tall'}" viewBox="0 0 ${flat ? '300 48' : '68 258'}" aria-hidden="true">${N.slice(1).map(i => { const [a, b] = xy(i - 1), [c, d] = xy(i); return `<line${i <= at ? ' class="on"' : ''} x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`; }).join('')}${N.map(i => { const [x, y] = xy(i), r = i === at ? 17 : 13; return `<g class="${i < at ? 'on' : ''}${i === at ? ' on now' : ''}${i === V ? ' goal' : ''}"><circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y + (i === at ? 7 : 6)}">${i}</text></g>`; }).join('')}</svg>`;
    };
    return `<div class="track ${p ? 'foe' : 'mine'}" role="img" aria-label="${label}: ${at} of ${V} points">${p ? '' : svg(0)}<b>${label}</b>${p ? svg(0) : ''}${svg(1)}</div>`;
  }
  const domain = d => DOMAINS[d].n, runePic = d => shown('rune-' + d) ? face('rune-' + d) : domain(d).slice(0, 2);
  // Their runes are sideways because they spent them on their own turn, apart from any they kept ready. Exhausted runes can still be recycled for Power.
  const theirRunes = () => Object.entries(S.r[1]).flatMap(([d, k]) => Array(k).fill(d));
  const oppRunes = () => { const l = theirRunes(), k = Math.min(S.e[1], l.length); return `<div class="deck foe${l.length > 8 ? ' snug' : ''}" role="img" aria-label="${l.length ? `Opponent’s runes: ${l.length}, ${k ? k + ' ready' : 'all exhausted'}` : 'The opponent has no runes'}">${l.map((d, i) => `<span class="rune${i < k ? '' : ' x'}">${runePic(d)}</span>`).join('') || '<p>No runes</p>'}</div>`; };
  let priced = null; // so the runes only move when you pick something new
  function runes() {
    const all = Object.entries(S.r[0]).flatMap(([d, k]) => Array(k).fill(d)), rdy = Math.min(S.e[0], all.length), pw = Object.entries(S.r[0]).filter(x => x[1]), spare = Object.entries(S.po[0]).filter(x => x[1]), c = price(), cls = all.map((_, i) => i < rdy ? '' : ' x');
    if (c) { // runes that would be recycled leave for the rune deck, runes spent for Energy turn sideways
      for (const d in c.r) for (let k = c.r[d]; k > 0; k--) { let i = all.findLastIndex((x, i) => x === d && cls[i] === ' x'); if (i < 0) i = all.findLastIndex((x, i) => x === d && cls[i] === ''); cls[i] += ' back'; }
      let turn = cls.filter(x => x === '').length - Math.min(c.left, all.length - c.k); for (let i = all.length - 1; i >= 0 && turn > 0; i--) if (cls[i] === '') { cls[i] = ' turn'; turn--; }
    }
    const id = c ? sel.kind + sel.c + sel.id : null, fresh = id && id !== priced; priced = id;
    const less = (n, w) => n ? `<i class="less" aria-label="${w}">−${n}</i>` : '';
    return `<div class="runes${c ? ' cost' : ''}${fresh ? ' fresh' : ''}"><div class="pool"><span><b class="en">${S.e[0]}</b>Energy${c ? less(c.e, `spends ${c.e}`) : ''}${S.se ? `, ${S.se} more in showdowns` : ''}</span>${spare.map(([d, k]) => `<span class="spare">+${k} ${({ a: 'any', u: 'ability', g: 'Equip' })[d] || domain(d)} Power</span>`).join('')}${S.xp[0] || P.xp ? `<span><b>${S.xp[0]}</b>XP</span>` : ''}</div>
      <div class="deck${all.length > 5 ? ' snug' : ''}" role="group" aria-label="Your runes: ${pw.map(([d, k]) => `${k} ${domain(d)}`).join(', ') || 'none'}">${all.map((d, i) => `<span class="rune${cls[i]}" title="${domain(d)} rune${cls[i].startsWith(' x') ? ', exhausted' : ''}">${runePic(d)}</span>`).join('')}<span class="pile" role="img" aria-label="Rune deck: ${12 - all.length} runes${c && c.k ? `, ${c.k} would go back` : ''}" title="Rune deck"></span></div></div>`;
  }
  const control = b => S.ctrl[b] === 0 ? 'You control this' : S.ctrl[b] === 1 ? 'Opponent controls this' : 'Nobody controls this';
  function payoff(b) {
    if (S.sc[0][b]) return 'Already scored this turn';
    return S.pts[0] < S.V - 1 ? 'Conquer it for 1 point' : S.sc[0][1 - b] ? 'Conquer it and you win' : 'Score both to get the final point';
  }
  function clash(b) { // what the showdown will do if it concludes now
    if (!S.sd.c) return S.sd.atk ? ['They take it', 0] : ['No defenders', 1];
    const wiped = (l, n) => l.every(u => !E.immune(u)) && n >= l.reduce((x, u) => x + E.lethal(S, u), 0), win = wiped(E.at(S, b, 1), E.total(S, 0)), die = wiped(E.at(S, b, 0), E.total(S, 1)), me = S.sd.atk === 0;
    return win ? die ? ['Everyone dies', 0] : [me ? 'You conquer' : 'You hold', 1] : [die ? 'You lose the fight' : me ? 'Defenders survive' : 'They’re sent back', !me && !die];
  }  // The region's colour says who controls it: red theirs, green yours.
  let owned = [];
  function field(b, opt, ds) {
    const k = S.bf[b], F = FIELDS[k], can = opt.includes('l' + b) || ds.includes(b), own = S.ctrl[b], use = !sel && !over() && !asking() && !isOpp() && mode !== 'watch' && spots(b).length, fight = S.sd && S.sd.b === b, won = own === 0 && owned[b] !== undefined && owned[b] !== 0; owned[b] = own;
    return `<div class="bf${own === 1 ? ' red' : own === 0 ? ' green' : S.sc[0][b] ? ' green left' : ''}${fight ? ' fight' : ''}${won ? ' won' : ''}${can ? ' can' : ''}" data-z="${b}"><span class="art"${shown(k) ? ` style="background-image:url(${imgUrl(k)})"` : ''}></span><button type="button" class="place${use ? ' use' : ''}" data-z="${b}" data-bf="${k}" aria-label="${F.n}. ${F.x} ${control(b)}. ${payoff(b)}${can ? '. Can be picked' : ''}"><span class="pic">${face(k)}</span></button>${row(b, 1, opt)}${row(b, 0, opt)}</div>`;
  }
  const things = (l, o) => [...E.at(S, l, o), ...S.g.filter(g => g.o === o && g.l === l && !g.at)]; // units, then loose gear
  function row(b, o, opt) { const l = things(b, o); return `<div class="row${l.reduce((a, u) => a + (u.x ? 1.4 : 1), S.hid.filter(h => h.l === b && h.o === o).length) > ($('board').clientWidth < 1000 ? 2.3 : 2.9) ? ' tight' : ''}">${facedown(b, o)}${l.map(u => unit(u, opt)).join('')}</div>`; }
  const snug = (o, max) => { const k = things('B', o).reduce((a, u) => a + (u.x ? 1.4 : 1), 0); return k > max * 2 ? ' tiny' : k > max ? ' tight' : ''; }; // smaller cards in a crowded base
  const spots = b => L().filter(a => a.t === 'ab' && !a.u && a.p[0] === 'l' + b); // a battlefield's own ability
  // ---------- the sidebar: what's being played, and one button for it ----------
  const bare = k => (k || '').replace(/^[@#]/, ''), sentence = x => x && x[0].toUpperCase() + x.slice(1) + (/[.!?]$/.test(x) ? '' : '.');
  function aimed(q, brief) { // what a chain item chose; brief leaves out whatever the arrow already shows
    const p = (q.p || []).filter(t => t !== 'x:none' && t !== 'x:norep'), out = [];
    for (const x of p) {
      if (/^[ug]\d/.test(x)) { const u = E.byId(S, +x.slice(1)); if (!u) out.push('Target is gone'); else if (!brief) out.push((u.o ? 'their ' : 'your ') + CARDS[u.c].n); }
      else if (x[0] === 'l') { if (!brief) out.push(E.place(S, x === 'lB' ? 'B' : +x[1])); } else if (/^[ht]:/.test(x)) out.push(CARDS[x.slice(2)].n);
      else if (/^x:(m\d|n\d|rep|split|set)/.test(x)) out.push(E.label(S, x, { c: q.k === 's' ? q.c : '', a: q.a }));
    }
    if (!out.length && q.it && !brief) { const u = E.byId(S, q.it); if (u) out.push((u.o ? 'their ' : 'your ') + CARDS[u.c].n); }
    return [...new Set(out)].join(', ');
  }
  const big = (k, o, more = '', ci) => k ? `<div class="top ${o ? 'foe' : 'mine'}" data-see="${k}"${ci === undefined ? '' : ` data-ci="${ci}"`}><span class="pic${FIELDS[k] ? ' wide' : ''}">${face(k)}</span><span class="own">${o ? 'Opponent’s' : 'Yours'}</span>${more ? `<p>${more}</p>` : ''}</div>` : '';
  const chainTop = () => { const i = S.st.length - 1, q = S.st[i]; return big(bare(E.art(q)), q.me, aimed(q, 1), i) + `<p class="sr">${E.title(q)}. ${sentence(E.tell(q))} ${sentence(aimed(q))}</p>`; };
  function under(skip) { // the rest of the chain, in the order it resolves
    const l = S.st.map((q, i) => [q, i]).reverse().slice(skip), hit = (S.st[S.st.length - 1] || {}).p || []; if (!l.length) return '';
    return `<ol class="under" aria-label="Then">${l.map(([q, i]) => { const k = bare(E.art(q)); return `<li class="${q.me ? 'foe' : 'mine'}${skip && hit.includes('k' + i) ? ' aim' : ''}${options().includes('k' + i) ? ' can' : ''}" data-ci="${i}" data-see="${k}"><span class="th"${shown(k) ? ` style="background-image:url(${imgUrl(k)})"` : ''}></span><b>${E.title(q)}</b></li>`; }).join('')}</ol>`;
  }
  let lastArrow = '';
  function arrow() { // from the card in the sidebar to whatever it chose
    const stage = $('stage'), old = stage.querySelector('.arrow'); if (old) old.remove(); const q = S.st[S.st.length - 1]; if (!q || over()) { lastArrow = ''; return; }
    const a = stage.querySelector('.top[data-ci]'), m = stage.getBoundingClientRect(), k = q.a && q.a[0]; let svg = '';
    const src = q.u && E.byId(S, q.u) ? `[data-u="${q.u}"]` : k && k[0] === '#' ? `[data-l="${q.me}"]` : ''; if (src && $('board').querySelector(src)) $('board').querySelector(src).classList.add('src');
    for (const x of new Set((q.p || []).filter(x => /^[ugl]\w/.test(x)))) {
      const z = $('board').querySelector(x[0] === 'l' ? x === 'lB' ? '.strip.me .zone' : `.place[data-z="${x[1]}"]` : `[data-u="${x.slice(1)}"]`); if (!z) continue; if (x[0] !== 'l') z.classList.add('aim'); if (!a) continue;
      const r = a.querySelector('.pic').getBoundingClientRect(), t = z.getBoundingClientRect(), beside = r.left > t.right, x0 = (beside ? r.left + 8 : r.left + r.width / 2) - m.x, y0 = (beside ? r.top + r.height * .35 : r.top + 8) - m.y, X = t.x + t.width / 2 - m.x, Y = t.y + t.height / 2 - m.y, R = Math.min(t.width, t.height) / 2;
      const len = Math.hypot(X - x0, Y - y0); if (len < R + 20) continue; const bx = (x0 + X) / 2 + (beside ? 0 : 40), by = (y0 + Y) / 2 - (beside ? Math.min(90, len * .16) : 0);
      const g = Math.atan2(Y - by, X - bx), ex = X - Math.cos(g) * R * .6, ey = Y - Math.sin(g) * R * .6, h = s => `${ex - Math.cos(g + s) * 17},${ey - Math.sin(g + s) * 17}`;
      svg += `<path pathLength="1" d="M${x0},${y0} Q${bx},${by} ${ex},${ey}"/><polygon points="${ex},${ey} ${h(.5)} ${h(-.5)}"/>`;
    }
    const id = hist.length + ':' + S.st.length; if (svg) stage.insertAdjacentHTML('beforeend', `<svg class="arrow${q.me ? ' foe' : ''}${id === lastArrow ? ' drawn' : ''}" aria-hidden="true">${svg}</svg>`); lastArrow = id;
  }
  function duel() { // a showdown with nothing on the chain: both sides' Might, and what happens if it ends now
    const b = S.sd.b, k = S.bf[b], c = clash(b);
    return `<div class="duel"><span class="pic wide" data-see="${k}">${face(k)}</span>${S.sd.c ? `<div class="nums"><span class="mine"><b>${E.total(S, 0)}</b>You</span><span class="foe"><b>${E.total(S, 1)}</b>Opponent</span></div>` : ''}<p class="${c[1] ? 'good' : 'poor'}">${c[0]}</p></div>`;
  }
  function banner() {
    let cls = '', t = '', s = '', b = '', body = '';
    const B = (id, l, m, k) => `<button type="button" data-b="${id}"${m ? ` class="main${m === 2 ? ' auto' : ''}"${m === 2 ? ` style="--t:${beat() * pace}ms"` : ''}` : ''}${k ? ` data-see="${k}"` : ''}>${mark(l)}</button>`, opt = options(), q0 = S.q[0] || S.tq[0];
    const name = o => o[0] === 'c' ? 'Play ' + CARDS[o.slice(2)].n : E.label(S, o, sel.kind === 'q' ? { c: q0.c } : { c: sel.c, a: (acts()[0] || {}).a });
    const picks = () => { const l = opt.filter(o => 'xrctk'.includes(o[0])); return (l.length > 5 ? '<div class="many">' : '') + l.map(o => B('opt|' + o, name(o), l.length < 5 && o !== 'x:no' && o !== 'x:none', /^[ct]:/.test(o) ? o.slice(2) : '')).join('') + (l.length > 5 ? '</div>' : ''); };
    const last = hist[hist.length - 1], idle = !over() && mode !== 'watch' && !isOpp() && !asking() && !S.st.length && !S.sd, stuck = idle && !L().length;
    if (S.win) { t = `Lethal, ${S.pts[0]} points`; b = mode === 'free' ? B('result', 'See result', 1) : ''; }
    else if (S.lost) { t = `The opponent reached ${S.pts[1]} first`; }
    else if (mode === 'watch') { t = 'Solution'; s = last ? told(last.text, last.by === 'opp') : ''; body = S.st.length ? chainTop() + under(1) : S.sd ? duel() : ''; }
    else if (isOpp()) {
      cls = 'them'; t = S.q.length || S.tq.length ? 'Opponent is choosing' : 'Opponent may answer'; b = '<button type="button" class="main" disabled>Waiting</button>';
      body = q0 ? big(bare(E.art(q0)), 1) + under(0) : S.st.length ? chainTop() + under(1) : S.sd ? duel() : '';
    }
    else if (asking()) {
      const k = bare(E.art(q0)), A = q0.a && E.abil(q0.a), pick = opt.some(o => 'ulhg'.includes(o[0]));
      t = S.q.length ? E.tell(q0) : pick ? 'Pick a target' : A.may ? 'Use it?' : 'Choose'; s = !S.q.length && (q0.a[0] === '*' || !shown(k)) ? sentence(E.tell(q0)) : '';
      b = picks() + (ready() && opt.length ? B('go', 'Done', 1) : '') + (sel.p.length ? B('back', 'Back') : ''); body = big(k, 0) + under(0);
    }
    else if (sel && sel.kind === 'units') {
      const us = sel.ids.map(i => E.byId(S, i)), one = us.length === 1 && us[0], l = one ? works(one) : [];
      t = dests().length ? us.length > 1 ? `Move ${us.length} units` : 'Pick where to move' : l.length ? CARDS[one.c].n : 'Can’t move there together'; if (one && !l.length && !dests().length) t = one.x ? 'Exhausted' : 'Can’t move right now';
      b = (l.length ? B('ab', 'Use ability', 1) : '') + B('cancel', 'Cancel'); body = one ? big(one.c, 0) : '';
    } else if (sel) {
      const w = lent(); t = ask(opt) || (sel.kind === 'card' || sel.kind === 'tr' || sel.kind === 'hid' ? 'Play it?' : 'Use it?'); s = w ? 'From ' + w : '';
      b = picks() + (ready() ? B('go', opt.length ? 'Done' : sel.kind === 'leg' || sel.kind === 'ab' ? 'Use' : 'Play', 1) : '') + B('cancel', 'Cancel'); body = big(sel.kind === 'leg' && w ? acts()[0].a[0] : sel.c, 0) + under(0);
    } else if (S.st.length) {
      const q = S.st[S.st.length - 1], g = given(); if (q.me) cls = 'them';
      t = 'Chain' + (S.st.length > 1 ? ` of ${S.st.length}` : ''); b = B('pass', 'Resolve', g ? 2 : 1); body = chainTop() + under(1);
    } else if (S.sd) {
      const g = given(); t = 'Showdown'; b = B('end', !S.sd.np && E.replies(S).length ? 'Pass' : 'Finish showdown', g ? 2 : 1); body = duel();
    } else {
      t = stuck ? 'No plays left' : note ? 'Not lethal yet' : 'Your turn'; s = !stuck && !note && !hist.length ? 'Pick a card, or units to move.' : '';
    }
    const undo = hist.slice(lock).some(h => h.by === 'you') && !S.win && !isOpp() && mode !== 'watch', F = (id, l, on, m) => `<button type="button" data-b="${id}"${m && on ? ' class="main"' : ''}${on ? '' : ' disabled'}>${l}</button>`;
    const foot = mode === 'watch' ? F('stop', 'Stop', 1) : F('undo', 'Undo', undo) + (mode === 'free' ? F('again', 'Start over', hist.length) : F('turn', 'End turn', idle && hist.length, stuck));
    $('turn').className = cls + (body ? ' busy' : ''); $('turn').innerHTML = `<div class="say"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div><div class="acts">${b}</div><div class="card">${body}</div><div class="foot">${foot}</div>`;
  }
  const lent = () => { const k = [...new Set(acts().map(a => a.a && CARDS[a.a[0]] ? CARDS[a.a[0]].n : ''))]; return sel.kind === 'leg' && k.length === 1 && k[0]; }; // another card can give your legend its ability
  const ask = o => { // what to pick next, in a few words
    if (!o.length) return ''; const f = o[0]; if (o.every(x => 'xrctk'.includes(x[0]))) return f.startsWith('x:pay') ? 'Pick how to pay' : 'Pick one';
    const u = o.some(x => x[0] === 'u'), g = o.some(x => x[0] === 'g'); return u && g ? 'Pick a unit or gear' : u ? 'Pick a unit' : g ? 'Pick a gear' : f[0] === 'h' ? 'Pick a card to discard' : 'Pick where';
  };
  function goal() {
    const left = S.V - S.pts[0], todo = [0, 1].filter(b => !S.sc[0][b]).map(b => FIELDS[S.bf[b]].n);
    return S.win ? 'You found it.' : left === 1 ? todo.length ? `One more point wins. A conquer only counts once you’ve scored ${todo.length > 1 ? 'both battlefields' : todo[0]} this turn.` : 'One more point wins.' : `Score ${left} more points this turn to win.`;
  }
  function side() {
    const used = day.rows.length;
    $('tries').innerHTML = `<div class="row1"><h2>${day.done ? day.win ? `Solved in ${used} of ${MAX}` : 'Not solved' : `Attempt ${used + 1} of ${MAX}`}</h2>${day.done ? '<button type="button" data-b="result">Result</button>' : day.hint ? '' : '<button type="button" data-b="hint">Hint</button>'}</div>${day.rows.map((r, i) => `<div class="sq"><span>${i + 1}</span>${squares(r)}</div>`).join('')}${day.hint || day.done ? `<p>${P.hint}</p>` : ''}`;
    const steps = hist.map(h => { const ev = h.ev.filter(e => e.k !== 'play' && e.k !== 'sd' && !(h.a.t === 'move' && / moves? to /.test(e.m))), b = h.by === 'pass' || h.by === 'end' || (h.by === 'opp' && h.a.t === 'pass') || h.a.t === 'end' ? '' : `<b>${told(h.text, h.by === 'opp')}</b>`; return b || ev.length ? `<li class="${h.by === 'opp' && b ? 'foe' : ''}">${b}${ev.map(e => `<span${'pt win'.includes(e.k || '-') ? ' class="pt"' : ''}>${mark(e.m)}</span>`).join('')}</li>` : ''; }).join('');
    $('log').innerHTML = `<h2>Your line</h2><ol tabindex="-1">${steps}</ol>`; $('log').lastChild.scrollTop = 1e6; $('log').className = steps ? '' : 'none';
  }
  const pile = o => `<button type="button" class="trash${o ? ' foe' : ''}" data-pile="${o}" aria-label="${o ? 'Opponent’s' : 'Your'} trash, ${S.tr[o].length} cards">${S.tr[o].length ? `<span class="pic">${face(S.tr[o][S.tr[o].length - 1])}</span>` : ''}<b>Trash ${S.tr[o].length}</b></button>`;
  const still = matchMedia('(prefers-reduced-motion:reduce)'); let drawnFor;
  function render() {
    if (asking() && mode !== 'watch') { if (!sel || sel.kind !== 'q') sel = { kind: 'q', p: [], acts: L() }; } else if (sel && sel.kind === 'q') sel = null;
    const opt = options(), ds = dests(), base = o => things('B', o).map(u => unit(u, opt)).join(''), was = {}, flow = mode === 'watch' || over() || isOpp() || asking() ? [] : [...new Set(L().filter(a => a.t === 'play' && (a.z === 'flow' || a.z === 'tr')).map(a => a.c))];
    if (drawnFor === n) document.querySelectorAll('[data-u]').forEach(e => { was[e.dataset.u] = e.getBoundingClientRect(); });
    else owned = []; drawnFor = n; const f = document.activeElement, kept = f && f.matches(':focus-visible') ? near(f) ? '#board ' + ['u', 'h', 'o', 'l', 'hd', 'ch', 'bf', 't', 'pile'].filter(k => f.dataset[k] !== undefined).map(k => `[data-${k}="${f.dataset[k]}"]`).join('') : f.closest('#turn') ? '#turn button.main, #turn button' : '' : '';
    zoom(null); foes = threats();
    $('which').textContent = n < 0 ? `Practice: ${P.title}` : `${dateOf(n).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}, no. ${n}: ${P.title}`; $('goal').textContent = goal();
    $('board').innerHTML = `<div class="mat">
      <div class="strip opp"><div class="pair">${legCard(1)}${champion(1)}</div><div class="zone${snug(1, 1.45)}">${base(1) || '<p>Opponent’s base</p>'}</div><div class="theirs">${oppRunes()}<div class="mini">${S.hand[1].map((c, i) => hcard(c, i, 1, opt)).join('')}</div>${S.tr[1].length ? pile(1) : ''}</div></div>
      ${track(0)}${field(0, opt, ds)}${field(1, opt, ds)}${track(1)}
      <div class="strip me"><div class="pair">${legCard(0)}${champion(0)}</div><div class="zone${opt.includes('lB') || ds.includes('B') ? ' can' : ''}${snug(0, 4.6)}" data-z="B">${base(0) || '<p>Your base</p>'}</div>${runes()}</div>
      <div class="low">${pile(0)}<div class="hand">${S.hand[0].map((c, i) => hcard(c, i, 0, opt)).join('')}${flow.map((c, i) => hcard(c, i, 0, opt, 1)).join('') || (S.hand[0].length || S.dr ? '' : '<p>Your hand is empty.</p>')}${Array.from({ length: S.dr }, (_, i) => `<span class="hc drawn" style="--t:${Math.min(2.5, (S.hand[0].length + 1) / 2 + i * .5)}" role="img" aria-label="A card you drew, face down" title="Drawn card"><span class="pic"></span></span>`).join('')}</div></div>
    </div>`;
    banner(); side(); arrow(); // before anything slides, so the arrow points at where it ends up
    if (!still.matches) document.querySelectorAll('[data-u]').forEach(e => { // units glide to where they went
      const a = was[e.dataset.u], z = e.getBoundingClientRect(); if (!a) return; const x = a.x + a.width / 2 - z.x - z.width / 2, y = a.y + a.height / 2 - z.y - z.height / 2;
      if (Math.abs(x) + Math.abs(y) > 24) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    if (kept) { const e = document.querySelector(kept) || $('turn').querySelector('button'); if (e) { back = true; e.focus({ preventScroll: true }); back = false; } } // keyboard players keep their place
  }

  // ---------- a closer look: hover or focus with a mouse or keyboard, press and hold or tap on a touch screen ----------
  const LOOK = ['u', 'h', 'o', 't', 'l', 'hd', 'ch', 'see', 'bf'], spot = el => { const k = LOOK.find(k => el.dataset[k]); return k ? k + el.dataset[k] : ''; };
  const near = t => t.closest && t.closest(LOOK.map(k => `[data-${k}]:not([data-${k}=""])`).join());
  let calm = '', at = { x: 0, y: 0 }, shownFor = null, wait, press, touch = false, held = false, back = false;
  function closer(el) { // the big picture and what's different about the card right now
    const d = el.dataset; let k, now = [];
    if (d.u !== undefined) { const u = E.byId(S, +d.u); if (!u) return ''; k = u.c; if (!isGear(u)) { const m = E.might(S, u), df = m - CARDS[k].m; if (df) now.push(`${m} Might right now (${signed(df)})`); for (const w of E.worn(S, u)) now.push('Wearing ' + CARDS[w.c].n); } else if (u.at) now.push('Attached to ' + CARDS[E.byId(S, u.at).c].n); now.push(...states(u)); if (u.x) now.push('Exhausted'); }
    else if (d.l !== undefined) { k = S.lg[+d.l]; if (d.l === '0' && S.lx[0]) now.push('Exhausted'); if (S.le[+d.l]) now.push('Empowered'); }
    else if (d.hd !== undefined) { const o = d.hd[0] === '1'; k = d.hd.slice(2); now.push(o ? 'The opponent’s hidden card. They can play it for free as a Reaction, and it can only choose things at this battlefield' : 'Hidden here. Free to play, at any time you could play a Reaction'); }
    else if (d.ch !== undefined) { const o = d.ch === '1', x = (o ? P.ochamp : P.champ) || { c: CHAMPS[o ? P.oleg : P.leg], used: 1 }; k = x.c; now.push(x.used ? 'Already used this game' : 'Not used yet'); }
    else if (d.see) k = d.see;
    else if (d.bf) { k = d.bf; if (S.sc[0][+d.z]) now.push('You’ve scored this one this turn'); }
    else { k = d.h || d.o || d.t; if (d.h) { const e = E.energy(S, 0, k), w = whyNot(k); if (e !== CARDS[k].e) now.push(`Costs ${e} Energy right now`); if (w) now.push(w); } if (d.t) now.push('In your trash, and playable from there'); }
    return `<span class="pic${FIELDS[k] ? ' wide' : ''}">${face(k)}</span>${now.length ? `<p>${mark(sentence(now.join('. ')))}</p>` : ''}`;
  }
  function zoom(el) {
    clearTimeout(wait); const z = $('zoom'); shownFor = el; if (!el) { z.className = ''; return; }
    const h = closer(el); if (!h) return; z.innerHTML = h;
    const r = (el.querySelector('.pic') || el).getBoundingClientRect(), wide = z.querySelector('.wide'), W = document.documentElement.clientWidth, H = innerHeight, room = Math.max(r.left, W - r.right) - 28;
    const w = Math.max(200, Math.min(wide ? 520 : 340, room, wide ? 9999 : (H - 90) * .716)); z.style.width = w + 'px';
    z.style.left = (W - r.right >= r.left ? Math.min(r.right + 14, W - w - 8) : Math.max(8, r.left - w - 14)) + 'px';
    const zh = z.offsetHeight; z.style.top = Math.max(8, Math.min(H - zh - 8, r.top + r.height / 2 - zh / 2)) + 'px'; z.className = 'on';
  }
  function sheet(el) { const h = closer(el); if (h && !$('peek').open) { $('peekBox').innerHTML = h; $('peek').className = ''; $('peek').showModal(); } }
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return; const el = near(e.target), k = el ? spot(el) : '';
    if (k !== calm && (k || Math.hypot(e.clientX - at.x, e.clientY - at.y) > 60)) calm = ''; // the card just clicked stays calm, so its picture never covers the targets
    if (el === shownFor) return; if (!el || calm || (el.matches('.top') && el.offsetWidth > 190)) { zoom(null); return; }
    const quick = !!shownFor; clearTimeout(wait); wait = setTimeout(() => { if (el.isConnected) zoom(el); }, quick ? 40 : 180);
  });
  document.addEventListener('pointerdown', e => {
    touch = e.pointerType === 'touch'; held = false; const el = near(e.target); calm = el ? spot(el) : ''; at = { x: e.clientX, y: e.clientY }; zoom(null); clearTimeout(press);
    if (touch && el) press = setTimeout(() => { held = true; sheet(el); }, 420);
  });
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(ev, () => { if (touch) clearTimeout(press); }, true);
  document.addEventListener('scroll', () => { if (shownFor) zoom(null); }, { passive: true });
  document.addEventListener('contextmenu', e => { if (touch && near(e.target)) e.preventDefault(); });
  document.addEventListener('focusin', e => { if (back) return; const el = near(e.target); if (el && el.matches(':focus-visible')) zoom(el); else if (shownFor) zoom(null); });

  // ---------- input ----------
  let acted = 0;
  document.addEventListener('click', e => {
    if (held) { held = false; return; } // that was a press and hold
    const el = e.target.closest('[data-b],[data-u],[data-h],[data-o],[data-t],[data-l],[data-hd],[data-ch],[data-pile],[data-see],[data-z]'); if (!el) return;
    const d = el.dataset, opt = options(), idle = !over() && mode !== 'watch' && !isOpp() && !asking(), read = () => { if (touch) sheet(el); };
    if (d.b !== undefined) { if (e.isTrusted && (d.b === 'pass' || d.b === 'end') && Date.now() - acted < 300) return; acted = Date.now(); button(d.b); return; } // a double click counts once
    if (d.pile !== undefined) { heap(+d.pile); return; }
    if (d.h !== undefined || d.o !== undefined) {
      const c = d.h || d.o; if (opt.includes('h:' + c)) { choose('h:' + c); return; }
      const l = d.h && idle ? fromHand(c) : []; if (l.length) pickSource('card', c, l); else read(); return;
    }
    if (d.t !== undefined) { const l = idle ? L().filter(a => a.t === 'play' && a.c === d.t && (a.z === 'flow' || a.z === 'tr')) : []; if (l.length) pickSource('tr', d.t, l); else read(); return; }
    if (d.ci !== undefined && opt.includes('k' + d.ci)) { choose('k' + d.ci); return; }
    if (d.ch !== undefined || d.l === '1' || d.see) { read(); return; }
    if (d.l === '0') { const l = idle ? L().filter(a => a.t === 'leg') : []; if (l.length) pickSource('leg', S.lg[0], l); else read(); return; }
    if (d.hd !== undefined) {
      const b = +d.hd[1], c = d.hd.slice(2), l = idle && d.hd[0] === '0' ? L().filter(a => a.h === b && a.c === c) : [];
      if (l.length) pickSource('hid', c, l, d.hd); else if (!zone(b, opt)) read();
      return;
    }
    if (d.u !== undefined) {
      const u = E.byId(S, +d.u); if (opt.includes(tok(u))) { choose(tok(u)); return; }
      if (isGear(u)) { const l = idle && !u.o && !(sel && sel.kind === 'units') ? works(u) : []; if (l.length) { pickSource('ab', u.c, l, u.i, ['g' + u.i]); return; } if (!zone(u.o && u.l === 'B' ? null : E.where(S, u), opt)) read(); return; }
      if (idle && !(sel && sel.acts) && !u.o) {
        const live = !S.sd && !S.st.length, ids = sel ? sel.ids : [], nx = ids.includes(u.i) ? ids.filter(i => i !== u.i) : [...ids, u.i];
        if (ids.includes(u.i) || (live && !u.x) || (!sel && works(u).length)) { sel = nx.length ? { kind: 'units', ids: nx, p: [] } : null; render(); return; }
      }
      if (!zone(u.o && u.l === 'B' ? null : u.l, opt)) read();
      return;
    }
    if (d.z !== undefined && !zone(d.z === 'B' ? 'B' : +d.z, opt) && d.bf) { const l = idle && !sel ? spots(+d.z) : []; if (l.length) pickSource('ab', d.bf, l, 'l' + d.z, ['l' + d.z]); else read(); }
  });
  function heap(o) { // look through a trash pile
    if (!S.tr[o].length) return; $('peekBox').innerHTML = `<h2>${o ? 'Opponent’s trash' : 'Your trash'}</h2><div class="heap">${S.tr[o].map(c => `<span class="pic">${face(c)}</span>`).join('')}</div>`; $('peek').className = 'wide'; $('peek').showModal();
  }
  function zone(l, opt) {
    if (l === null) return false;
    if (opt.includes('l' + l)) { choose('l' + l); return true; }
    if (dests().includes(l)) { act(moving(l)); return true; }
    return false;
  }
  function button(b) {
    if (b.startsWith('opt|')) choose(b.slice(4));
    else if (b === 'cancel') { sel = null; render(); }
    else if (b === 'undo') { clearTimeout(timer); let h; do { h = hist.pop(); S = h.s; } while (h.by !== 'you' && hist.length > lock); sel = null; if (mode === 'play') { day.line = hist.map(h => h.a); save(); } render(); after(); }
    else if (b === 'pass') act({ t: 'pass', p: [] });
    else if (b === 'end') act({ t: 'end', p: [] });
    else if (b === 'go') act(ready());
    else if (b === 'back') { sel.p = []; render(); }
    else if (b === 'ab') { const u = E.byId(S, sel.ids[0]); sel = null; pickSource('ab', u.c, works(u), u.i, ['u' + u.i]); if (sel && !options().length && ready()) act(ready()); }
    else if (b === 'turn') { if (mode === 'free') { reset(); render(); } else if (hist.length) finish(); }
    else if (b === 'hint') { day.hint = 1; save(); render(); }
    else if (b === 'result') showEnd();
    else if (b === 'again') { reset(); render(); }
    else if (b === 'stop') { mode = 'free'; reset(); render(); }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel && !document.querySelector('dialog[open]')) { sel = null; render(); } });

  // ---------- dialogs ----------
  $('peek').onclick = () => $('peek').close();
  $('bHow').onclick = () => $('how').showModal();
  $('bArch').onclick = () => {
    $('archList').innerHTML = Array.from({ length: today() }, (_, i) => today() - i).slice(0, 60).map(k => { const r = store.days[k]; return `<button type="button" data-p="${k}"><b>#${k}</b><span>${puzzle(k).title}<br><small>${dateOf(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}${k === today() ? ', today' : ''}</small></span><small>${r && r.done ? r.win ? 'Solved in ' + r.rows.length : 'Missed' : r && r.rows.length ? 'In progress' : 'Not played'}</small></button>`; }).join('');
    $('pracList').innerHTML = PRACTICE.map((p, i) => { const r = store.prac[-i - 1]; return `<button type="button" data-q="${i + 1}"><b>P${i + 1}</b><span>${p.title}<br><small>${p.about}</small></span><small>${r && r.done ? r.win ? 'Solved in ' + r.rows.length : 'Missed' : r && r.rows.length ? 'In progress' : 'Not played'}</small></button>`; }).join('');
    $('arch').showModal();
  };
  $('archList').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { $('arch').close(); location.hash = 'puzzle-' + b.dataset.p; } };
  $('pracList').onclick = e => { const b = e.target.closest('[data-q]'); if (b) { $('arch').close(); location.hash = 'practice-' + b.dataset.q; } };
  $('bStats').onclick = () => {
    const d = [...Object.values(store.days), ...store.old].filter(x => x.done), w = d.filter(x => x.win), max = Math.max(1, ...[1, 2, 3, 4, 5].map(i => w.filter(x => x.rows.length === i).length));
    $('statBox').innerHTML = `<div class="big"><div><b>${d.length}</b><span>Played</span></div><div><b>${d.length ? Math.round(w.length / d.length * 100) : 0}%</b><span>Solved</span></div><div><b>${streak()}</b><span>Day streak</span></div><div><b>${d.filter(x => x.hint).length}</b><span>Hints used</span></div></div><h3>Attempts needed</h3><div class="dist">${[1, 2, 3, 4, 5].map(i => { const c = w.filter(x => x.rows.length === i).length; return `<b>${i}</b><i style="width:${Math.max(8, c / max * 100)}%">${c}</i>`; }).join('')}</div>`;
    $('stats').showModal();
  };
  const route = () => { const q = /^#practice-(\d+)$/.exec(location.hash); if (q && PRACTICE[q[1] - 1]) { load(-q[1]); return; } const m = /^#puzzle-(\d+)$/.exec(location.hash), k = m ? +m[1] : today(); load(k >= 1 && k <= today() ? k : today()); };
  let wide = innerWidth, sized; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; clearTimeout(sized); sized = setTimeout(render, 120); }); // the arrows are drawn to measure
  let redo; addEventListener('scroll', () => { if (S && S.st.length && !redo) redo = requestAnimationFrame(() => { redo = 0; arrow(); }); }, { passive: true });
  addEventListener('hashchange', route);
  let seen = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== seen) { seen = today(); if (!location.hash) route(); } });
  route();
  if (!store.old.length && !Object.values(store.days).some(d => d.rows.length || d.line.length)) $('how').showModal();
  window.__dl = { get S() { return S; }, get mode() { return mode; }, get hist() { return hist; }, solver: () => solver, get sel() { return sel; }, given, set pace(x) { pace = x; }, act, load, demo(p) { clearTimeout(timer); n = 0; P = p; solver = E.Solver(400000); mode = 'free'; reset(); preload(); render(); after(); } }; // for testing
}
