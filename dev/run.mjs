// Runs the project's browser pages without a screen. Needs Node 22 or later and Chrome (set CHROME_PATH if it isn't found). Nothing to install.
//   node dev/run.mjs test                      every check at once: rules, all puzzles winnable, and both click tests. Exit code 1 if anything fails.
//   node dev/run.mjs find any.rad 90 out.json  searches for boards for 90 seconds (see gen.html) and saves { q, line } for each, best first
//   node dev/run.mjs shot out.png 12 [phone]   a picture of daily puzzle 12; practice puzzles are -1, -2 ...
import { createServer } from 'node:http';
import { readFile, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, extname, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), [cmd = 'test', ...args] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
const server = createServer(async (q, r) => {
  try { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p); if (!f.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0; const b = await readFile(f); r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const site = `http://127.0.0.1:${server.address().port}/`;
const exe = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
if (!exe) throw Error('Chrome not found. Set CHROME_PATH.');
const dir = await mkdtemp(join(tmpdir(), 'dl-')), chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--no-proxy-server', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-dev-shm-usage', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new WebSocket(await new Promise((ok, no) => { let t = ''; chrome.stderr.on('data', d => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); chrome.on('exit', () => no(Error('Chrome stopped: ' + t.slice(-600)))); setTimeout(() => no(Error('Chrome did not start: ' + t.slice(-600))), 30000).unref(); }));
await new Promise(r => ws.onopen = r); let last = 0; const waiting = new Map(), errors = [];
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++last, [ok, no]); ws.send(JSON.stringify({ id: last, method, params, sessionId })); });
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const [ok, no] = waiting.get(m.id); waiting.delete(m.id); m.error ? no(Error(m.error.message)) : ok(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push([m.sessionId, m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text]); };
async function open(path, size = [1280, 900]) { // a fresh page with nothing saved
  const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), s = (m, p) => send(m, p, sessionId);
  await s('Runtime.enable'); await s('Page.enable'); await s('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 1, mobile: size[0] < 768 }); await s('Page.navigate', { url: site + path });
  const js = async x => { const r = await s('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  for (let i = 0; i < 300 && !await js(`document.readyState === 'complete' && location.href !== 'about:blank'`).catch(() => 0); i++) await wait(100);
  return { js, s, errs: () => errors.filter(e => e[0] === sessionId).map(e => e[1]), close: () => send('Target.closeTarget', { targetId }) };
}
const until = async (p, x, min) => { for (let t = Date.now(); Date.now() - t < min * 6e4; await wait(500)) { const v = await p.js(x); if (v) return v; } throw Error(`Not finished after ${min} minutes`); };
const jobs = {
  async test() {
    let bad = 0; const say = (n, ok, t) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}: ${t}`); };
    const step = async (n, path, f) => { let p; try { p = await open(path); const [ok, t] = await f(p), e = p.errs(); say(n, ok && !e.length, [t, ...e].join('\n')); } catch (x) { say(n, false, [x.message, ...(p ? p.errs() : [])].join('\n')); } if (p) await p.close(); };
    await Promise.all([step('rules', 'dev/test.html', async p => { const t = await until(p, `/PASSED|FAILED/.test(document.body.textContent) && document.body.textContent`, 10); return [/^ALL \d+ PASSED/.test(t), /^ALL/.test(t) ? t.split('\n')[0] : t.split('\n').filter((l, i) => !i || /^FAIL/.test(l)).join('\n')]; }),
    step('puzzles', 'dev/check.html', async p => { const t = await until(p, `/ALL \\d+ SOLVABLE|\\d+ BAD,/.test(document.body.textContent) && !/ checked,/.test(document.body.textContent) && pics && document.body.textContent`, 30), odd = await p.js(`JSON.stringify(OUT.map((r, i) => !r.ok && ([...PUZZLES, ...PRACTICE][i].title + ': ' + JSON.stringify(r).slice(0, 300))).filter(Boolean))`); return [/ALL \d+ SOLVABLE/.test(t) && /No banned cards/.test(t) && !/NO PICTURE/.test(t), t.split('\n').slice(0, 2).join(' ') + (odd === '[]' ? '' : '\n' + JSON.parse(odd).join('\n'))]; }),
    ...['run', 'auto'].map(f => step(f === 'run' ? 'clicks' : 'automatic steps', 'app/index.html', async p => { await until(p, `!!window.__dl`, 1); await p.js(`import('../dev/play.js').then(m => m.${f}()).then(r => window.res = r, e => window.res = 'CRASH ' + e.message); 0`); const t = await until(p, `window.res`, 40); return [/no problems/i.test(t), t]; }))]);
    console.log(bad ? `${bad} FAILED` : 'ALL CHECKS PASSED'); return bad ? 1 : 0;
  },
  async find([mode = 'any', secs = 90, out = 'boards.json']) {
    const p = await open('dev/gen.html?' + mode); await wait(secs * 1000);
    const r = JSON.parse(await p.js(`JSON.stringify(R.sort((a, b) => b.q.score - a.q.score).map(r => ({ q: r.q, leg: r.p.leg, oleg: r.p.oleg, line: toLine(r.p) })))`)), e = await p.js('JSON.stringify(errs)');
    await writeFile(out, '[\n' + r.map(x => JSON.stringify(x)).join(',\n') + '\n]\n'); console.log(`${r.length} boards in ${out}${e === '{}' ? '' : '. Errors: ' + e.slice(0, 800)}`); return r.length ? 0 : 1;
  },
  async shot([out = 'shot.png', n = 1, phone]) {
    const p = await open('app/index.html', phone ? [390, 844] : [1280, 900]); await until(p, `!!window.__dl`, 1); await p.js(`__dl.load(${+n}); document.querySelectorAll("dialog[open]").forEach(d => d.close()); 0`); await wait(2500);
    const wide = await p.js('document.documentElement.scrollWidth - innerWidth'), { data } = await p.s('Page.captureScreenshot', { format: 'png' }); await writeFile(out, Buffer.from(data, 'base64')); console.log(`${out}${wide > 0 ? `, page is ${wide}px too wide` : ''}${errors.length ? '\n' + errors.map(e => e[1]).join('\n') : ''}`); return errors.length ? 1 : 0;
  }
};
let code = 1; try { if (!jobs[cmd]) throw Error('Unknown command: ' + cmd); code = await jobs[cmd](args); } catch (e) { console.log('FAIL  ' + e.message); }
await send('Browser.close').catch(() => { }); await wait(500); chrome.kill(); server.close(); await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => { }); process.exit(code);
