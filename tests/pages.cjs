// Opens every page of the sidebar, in every module, and looks for errors, empty pages and content wider than the screen.
const L = require('./lib.cjs');
const walk = async (who, o, name) => {
  const p = await L.open(who, o), seen = [], bad = []; await p.waitForTimeout(400); const phone = o.w < 800;
  p.on('response', (x) => x.status() >= 500 && L.errors.push(who + ' ' + x.status() + ' ' + new URL(x.url()).pathname));
  const paths = await p.evaluate(async () => { const out = [], sleep = (n) => new Promise((r) => setTimeout(r, n)), take = () => document.querySelectorAll('nav .menu a').forEach((a) => out.push(a.getAttribute('href'))); const m = [...document.querySelectorAll('nav .mods button:not(.fold)')]; if (!m.length) take(); for (const b of m) { b.click(); await sleep(60); document.querySelectorAll('nav .part[aria-expanded=false]').forEach((x) => x.click()); await sleep(40); take(); } return [...new Set(out)]; });
  for (const u of paths) {
    const n = L.errors.length; await p.go(u); await p.waitForTimeout(phone ? 350 : 450);
    const r = await p.evaluate(() => ({ at: location.pathname, h: document.querySelector('main h1, .main h1, .page h1')?.textContent?.trim(), wide: document.documentElement.scrollWidth - innerWidth, on: document.querySelector('nav .menu a.on')?.getAttribute('href') }));
    if (r.at !== u || L.errors.length > n || r.wide > 1 || (!r.h && !/desk|inbox/.test(u)) || (r.on !== u && u !== paths[0])) bad.push(u + ' ' + JSON.stringify(r) + ' ' + (L.errors.slice(n).join(' | ')));
    seen.push(u);
  }
  L.ok(!bad.length, `${name}: ${seen.length} pages open without an error`); bad.forEach((b) => console.log('      ' + b)); return seen;
};
(async () => {
  const r = await Promise.all([walk('admin', { w: 1440 }, 'administrator'), walk('admin', { w: 390, h: 844, theme: 'dark' }, 'administrator on a phone'), walk('ayesha', { w: 1440 }, 'agent'), walk('zari', { w: 1440 }, 'customer'), walk('super@switchyard.test', { w: 1440 }, 'platform owner')]);
  L.ok(r[0].length > 55 && r[2].length < r[0].length && r[3].length === 3, 'each role gets its own pages: ' + r.map((x) => x.length).join(', '));
  await L.done();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 700)); process.exit(1); });
