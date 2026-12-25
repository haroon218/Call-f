// Opens every page of the menu and reports green pixels, sideways overflow and browser errors. node tests/look.cjs admin|super light|dark [WxH]   SHOTS=dir keeps the pictures.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [who = 'admin', theme = 'light', size = '1440x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
  const pw = L.pw, { chromium } = require('playwright'); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: +(process.env.SCALE || 1) }); let bad = 0, now = '';
  const first = await c.newPage(); await first.goto(L.URL + '/login'); await first.fill('input[type=email]', who === 'super' ? 'super@switchyard.test' : who + '@northwind.test'); await first.fill('input[type=password]', pw); await first.click('button.main'); await first.waitForURL((u) => !u.pathname.startsWith('/login'));
  await first.waitForTimeout(800); let paths = await first.evaluate(async () => { const out = [], sleep = (n) => new Promise((r) => setTimeout(r, n)), take = () => document.querySelectorAll('nav .menu a').forEach((a) => out.push(a.getAttribute('href'))); const m = [...document.querySelectorAll('nav .mods button:not(.fold)')]; if (!m.length) take(); for (const b of m) { b.click(); await sleep(60); document.querySelectorAll('nav .part[aria-expanded=false]').forEach((x) => x.click()); await sleep(40); take(); } return [...new Set(out)]; });
  const list = paths.concat(who === 'super' ? ['/platform/companies/1'] : ['/account', '/wallboard', '/flows/1']);
  const work = [...new Set(list)], n = work.length;
  await Promise.all([first, await c.newPage(), await c.newPage()].map(async (p) => { let path = ''; p.on('pageerror', (e) => { bad++; console.log('ERROR', path, String(e).slice(0, 200)); });
    while ((path = work.shift())) { await p.goto(L.URL + path); await p.waitForTimeout(+process.env.WAIT || 1300); const shot = await p.screenshot();
      if (process.env.SHOTS) fs.writeFileSync(`${process.env.SHOTS}/${who}-${theme}-${w}-${path.slice(1).replace(/\//g, '_')}.png`, shot);
      const r = await p.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const k = new OffscreenCanvas(i.width, i.height), x = k.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data; let g = 0, at = ''; for (let j = 0; j < d.length; j += 4) if (d[j + 1] > d[j] + 22 && d[j + 1] > d[j + 2] + 22) { g++; at ||= `${(j / 4) % i.width},${(j / 4 / i.width) | 0} rgb(${d[j]},${d[j + 1]},${d[j + 2]})`; } return { g, at, wide: document.documentElement.scrollWidth - innerWidth, url: location.pathname }; }, shot.toString('base64'));
      if (r.g > 20) { bad++; console.log('GREEN', path, r.g, r.at); } if (r.wide > 1) { bad++; console.log('WIDE', path, r.wide); } if (r.url !== path) console.log('MOVED', path, '->', r.url); } }));
  console.log(bad ? 'FAIL' : 'ok', who, theme, size, n, 'pages'); await b.close(); process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.log('FAIL', e.message.slice(0, 400)); process.exit(1); });
