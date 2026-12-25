// Wins every puzzle with real clicks. In the app's console: import('../dev/play.js').then(m => m.run()).then(console.log)
// run(from, to, lists) takes a slice of the puzzles, or your own list of positions.
export async function run(from = 0, to = 1e9, own) {
  const E = Engine, $ = s => document.querySelector(s), bad = [], all = own || [...PUZZLES, ...PRACTICE], ns = all.map((_, i) => i).slice(from, to); let steps = 0, won = 0;
  const hit = s => { const e = $(s); if (!e) throw Error('nothing to click: ' + s); e.click(); };
  const spot = l => l === 'B' ? '.strip.me .zone' : `.place[data-z="${l}"]`;
  const tok = t => hit(/^[ug]\d/.test(t) ? `[data-u="${t.slice(1)}"]` : t[0] === 'l' ? spot(t[1]) : t[0] === 'h' ? ($(`[data-h="${t.slice(2)}"]`) ? `[data-h="${t.slice(2)}"]` : `[data-o="${t.slice(2)}"]`) : `[data-b="opt|${t}"]`);
  for (const n of ns) {
    const p = all[n];
    try {
      if (own) __dl.demo(p); else __dl.load(n < PUZZLES.length ? n + 1 : PUZZLES.length - n - 1);
      const V = E.Solver(3e5); let s = E.start(p), g = 0;
      const same = w => { if (E.key(__dl.S) !== E.key(s)) throw Error('board is out of step ' + w); };
      while (!s.win && g++ < 120) {
        const a = V.line(s)[0][1], opp = V.opp(s), what = E.describe(s, a); same('before ' + what);
        document.querySelectorAll('.bf').forEach((b, i) => { const red = b.classList.contains('red'), green = b.classList.contains('green') && !b.classList.contains('left'); if (red !== (s.ctrl[i] === 1) || green !== (s.ctrl[i] === 0)) throw Error('wrong region colour'); });
        if (document.querySelectorAll('.hid').length !== s.hid.length) throw Error('hidden card not shown');
        if (!s.win && document.querySelectorAll('[data-ci]').length !== s.st.length) throw Error('chain not shown');
        if (document.querySelectorAll('.mat .unit[data-u]').length !== s.u.length + s.g.length) throw Error('a unit or gear is missing');
        if (/undefined|NaN|\[object/.test($('#turn').textContent + $('#log').textContent)) throw Error('broken words at ' + what);
        const before = __dl.hist.length, done = () => __dl.hist.length > before;
        const rest = (P, k) => { for (let i = k; i < P.length && !done(); i++) if (!(__dl.sel && __dl.sel.p.length > i)) tok(P[i]); if (!done()) hit('[data-b="go"]'); };
        if (opp) __dl.act(a);
        else if (a.t === 'pass' || a.t === 'end') { await new Promise(r => setTimeout(r)); if (done()) throw Error('it moved on by itself at ' + what); hit(`[data-b="${a.t}"]`); }
        else if (a.t === 'move') { a.us.forEach(i => hit(`[data-u="${i}"]`)); hit(spot(a.to)); }
        else if (s.q.length || s.tq.length) rest(a.t === 'play' ? ['c:' + a.c, ...a.p] : a.p, 0);
        else if (a.t === 'ab' && a.u && !E.byId(s, a.u).at && E.byId(s, a.u).at === undefined) { hit(`[data-u="${a.u}"]`); hit('[data-b="ab"]'); if (!done()) rest(a.p, 1); }
        else if (a.t === 'ab') { hit(a.u ? `[data-u="${a.u}"]` : spot(a.p[0][1])); rest(a.p, 1); }
        else {
          hit(a.t === 'leg' ? '[data-l="0"]' : a.h !== undefined ? `[data-hd="0${a.h}${a.c}"]` : a.z === 'hand' ? `[data-h="${a.c}"]` : `[data-t="${a.c}"]`);
          rest(a.p, 0);
        }
        s = E.apply(s, a); steps++; same('after ' + what);
      }
      if (!__dl.S.win) throw Error('no win'); won++;
    } catch (e) { bad.push(`#${n + 1} ${p.title || ''}: ${e.message}`); }
    if (n % 6 === 0) await new Promise(r => setTimeout(r));
  }
  return `${won} of ${ns.length} won in ${steps} steps. ${bad.length ? 'PROBLEMS:\n' + bad.join('\n') : 'No problems.'}`;
}

// Lets the app take its own steps (sped up) and makes only the choices that are left. Checks that it never takes a step you could have
// answered, never costs you the win, and never gets stuck. Reports how many clicks were saved.
export async function auto(from = 0, to = 1e9, own) {
  const E = Engine, all = own || [...PUZZLES, ...PRACTICE], ns = all.map((_, i) => i).slice(from, to), bad = []; let won = 0, saved = 0, asked = 0; __dl.pace = .002;
  for (const n of ns) {
    const p = all[n];
    try {
      if (own) __dl.demo(p); else __dl.load(n < PUZZLES.length ? n + 1 : PUZZLES.length - n - 1); const V = E.Solver(4e5);
      for (let g = 0; !__dl.S.win; g++) {
        const s = __dl.S, h = __dl.hist.length; if (g > 150) throw Error('too many steps'); if (V.value(s) === Infinity) throw Error('win lost before step ' + h);
        if (__dl.given() || V.opp(s)) {
          if (!V.opp(s)) { saved++; const top = s.st[s.st.length - 1], quick = E.legal(s).some(a => a.t === 'play'); if (E.replies(s).length && !(s.st.length ? s.np : s.sd.np)) throw Error('skipped a step the opponent could answer'); if (quick && !(top && !top.me && top.p.some(x => x[0] === 'k'))) throw Error('skipped a step you could answer'); if (!s.st.length && s.sd.c) throw Error('finished a fight by itself'); }
          for (let i = 0; i < 400 && __dl.hist.length === h; i++) await new Promise(r => setTimeout(r, 4)); if (__dl.hist.length === h) throw Error('stuck at step ' + h);
        } else { const a = V.line(s)[0][1]; if (a.t === 'pass' || a.t === 'end') { asked++; const b = document.querySelector(`[data-b="${a.t}"]`); if (!b) throw Error('no button'); b.click(); } else __dl.act(a); }
      }
      won++;
    } catch (e) { bad.push(`#${n + 1} ${p.title || ''}: ${e.message}`); }
  }
  __dl.pace = 1; return `${won} of ${ns.length} won. ${saved} steps went by themselves, ${asked} waited for a click. ${bad.length ? 'PROBLEMS:\n' + bad.join('\n') : 'No problems.'}`;
}