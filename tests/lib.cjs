// Browser tests against the running development server (call-b/scripts/dev-up.sh --seed) and the "world" Asterisk (call-b/tests/world/up.sh).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const { execFileSync } = require('child_process');
const B = (exports.B = path.resolve(__dirname, '../../call-b')), ENV = process.env.SY_ENV || B + '/run/dev.env', URL_ = process.env.APP || 'http://localhost' + (fs.readFileSync(ENV, 'utf8').match(/^ADDR="?(:\d+)/m)?.[1] ?? ':8080');
const pw = fs.readFileSync(ENV, 'utf8').match(/^SEED_PASSWORD=(.*)$/m)[1].replace(/^['"]|['"]$/g, '');
const shots = process.env.SHOTS || path.join(__dirname, '../shots'); fs.mkdirSync(shots, { recursive: true });
exports.pages = []; let browser; const errors = [];
exports.pw = pw; exports.errors = errors; exports.URL = URL_;
exports.open = async (who, o = {}) => {
  browser ??= await chromium.launch({ channel: exports.channel, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + path.join(__dirname, 'camera.mjpeg'), '--autoplay-policy=no-user-gesture-required'] });
  const c = await browser.newContext({ viewport: { width: o.w ?? 1440, height: o.h ?? 900 }, deviceScaleFactor: o.scale ?? (+process.env.SCALE || 1), colorScheme: o.theme ?? 'light', permissions: ['microphone'] });
  const p = await c.newPage(); p.setDefaultTimeout(9000); exports.pages.push(p);
  p.on('console', (m) => m.type() === 'error' && !/401|ERR_TUNNEL_CONNECTION_FAILED|image 'http:\/\/127\.0\.0\.1:9100/.test(m.text()) /* made-up picture addresses */ && errors.push(who + ': ' + m.text().slice(0, 300)));
  p.on('response', async (r) => { if (r.status() >= 400 && r.status() !== 401) (exports.refused ??= []).push(who + ' ' + r.status() + ' ' + new URL(r.url()).pathname + ' ' + (await r.text().catch(() => '')).slice(0, 200)); });
  p.on('pageerror', (e) => errors.push(who + ' PAGE: ' + String(e.stack).slice(0, 500)));
  p.on('dialog', (d) => d.accept().catch(() => 0));
  p.go = async (u) => { await p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate', { state: {} })); }, u); };
  p.shot = (n) => p.screenshot({ path: `${shots}/${n}.png` });
  await p.goto(URL_ + '/login');
  if (who) { await p.fill('input[type=email]', who.includes('@') ? who : who + '@northwind.test'); await p.fill('input[type=password]', pw); await p.click('button.main'); await p.waitForURL((u) => !u.pathname.startsWith('/login')); }
  return p;
};
exports.api = (p, method, url, body) => p.evaluate(async ([m, u, b]) => {
  const t = window.__t ?? (window.__t = (await (await fetch('/api/auth/refresh', { method: 'POST', headers: { 'X-Requested-With': 'x' } })).json()).access);
  const r = await fetch('/api' + u, { method: m, headers: { Authorization: 'Bearer ' + t }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(u + ' ' + r.status + ' ' + JSON.stringify(j)); return j;
}, [method, url, body]);
exports.callIn = (number, does, from) => execFileSync(B + '/tests/world/call.sh', [number, does, from]);
exports.sql = (q) => { try { return execFileSync('psql', [fs.readFileSync(ENV, 'utf8').match(/^DB_SYS_URL=(.*)$/m)[1].replace(/^['"]|['"]$/g, '').split('?')[0], '-Atc', q], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); } catch (e) { throw new Error('SQL: ' + (e.stderr ?? '')); } }; // the message of node would show the address with the password
exports.pbx = (c) => execFileSync('asterisk', ['-C', B + '/run/etc/asterisk.conf', '-rx', c]).toString();
/** A new automation with one step, open for editing. The card of the step is returned. */
exports.autoStep = async (a, step, start) => {
  await a.goto(URL_ + '/automations/new'); await a.getByLabel('Name of the automation').waitFor(); const menu = async (k) => { await a.locator(`[data-key="${k}"]`).click(); await a.getByRole('dialog').waitFor({ state: 'detached' }); await a.waitForTimeout(150); };
  if (start) { await a.getByRole('button', { name: 'Change', exact: true }).click(); await menu(start); }
  await a.locator('.flow > sy-auto-steps > .plus.end').click(); await menu(step); return a.locator('.card.on');
};
exports.done = async () => { if (errors.length) { console.log('BROWSER ERRORS\n' + (exports.refused ?? []).slice(-3).join('\n') + '\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; } await Promise.race([browser?.close(), new Promise((r) => setTimeout(r, 2500))]); process.exit(); };
exports.ok = (c, m) => { console.log((c ? 'ok    ' : 'FAIL  ') + m); if (!c) process.exitCode = 1; };

/** Agents with the phone in the browser. The phone tests of call-b give them desk phones. */
exports.webPhones = async (admin) => { for (const x of (await exports.api(admin, 'GET', '/r/extensions?size=100')).rows) if (['101', '102', '103'].includes(x.number) && x.kind !== 'webrtc') await exports.api(admin, 'PATCH', '/r/extensions/' + x.id, { kind: 'webrtc' }); };
