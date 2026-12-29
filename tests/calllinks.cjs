// Another system opens at a real call: by itself when it rings, once although the panel is open twice, a button, the same window for the next call, pop-ups blocked, after answering.
// Usage: node tests/calllinks.cjs   (needs the phones, nothing else may call at the same time)
const { webPhones, open, api, callIn, sql, ok, done } = require('./lib.cjs'), http = require('http');
const near = async (p, f, n = 60) => { for (let i = 0; i < n; i++) { if (await f()) return true; await p.waitForTimeout(150); } return false; };
(async () => {
  const seen = [], srv = http.createServer((q, r) => { if (!q.url.includes('favicon')) seen.push(q.url); r.setHeader('Content-Type', 'text/html'); r.end('<h1>ERP</h1><p>' + q.url + '</p>'); }).listen(9977);
  const week = JSON.stringify(Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, [['00:00', '24:00']]]))); sql(`UPDATE schedules SET weekly='${week}' WHERE company_id=1`); sql('DELETE FROM call_links WHERE company_id=1');
  const boss = await open('admin'); await webPhones(boss); const z = await open('bilal', { scale: 2 }); await api(z, 'POST', '/desk/state', { state: 'offline' });
  const link = (v) => api(boss, 'POST', '/r/call_links', v), erp = (await link({ name: 'Open in the ERP', url: 'http://127.0.0.1:9977/find?tel={{phone}}&who={{agent}}&q={{queue}}', opens: 'ring' })).id;
  const shop = (await link({ name: 'Orders in the shop', url: 'http://127.0.0.1:9977/shop/{{digits}}', opens: 'button', position: 2 })).id, note = (await link({ name: 'Call sheet', url: 'http://127.0.0.1:9977/sheet/{{call_id}}', opens: 'answer', position: 3 })).id;
  const take = async () => { const b = z.getByRole('button', { name: 'Take calls' }); await near(z, async () => (await b.count()) && (await b.isEnabled())); await b.click(); await z.getByText('Ready for the next call').waitFor(); };
  await z.goto(z.url().replace(/\/[^/]*$/, '/desk')); const two = await z.context().newPage(); await two.goto(z.url()); await two.waitForTimeout(800); await take();
  const pages = () => z.context().pages().filter((p) => p.url().includes(':9977'));
  callIn('922135550100', 'press1', '923005550002'); await z.getByRole('button', { name: 'Answer' }).waitFor({ timeout: 40000 });
  ok(await near(z, async () => seen.some((u) => u.startsWith('/find'))), 'it opens by itself while it rings: ' + seen); ok(seen.some((u) => u === '/find?tel=%2B923005550002&who=Bilal%20Ahmed&q=Sales'), 'with the number, the agent and the queue'); await z.waitForTimeout(700);
  ok(seen.filter((u) => u.startsWith('/find')).length === 1, 'once, although the panel is open in two windows'); ok(!seen.some((u) => u.startsWith('/sheet')), 'the one for answered calls waits'); await z.bringToFront(); await z.shot('99-call-link');
  await z.getByRole('button', { name: 'Answer' }).click(); ok(await near(z, async () => seen.some((u) => u.startsWith('/sheet/'))), 'the next one opens after answering'); const id = seen.find((u) => u.startsWith('/sheet/'))?.slice(7); ok(sql(`SELECT count(*) FROM calls WHERE id=${id} AND company_id=1`) === '1', 'with the number of the call');
  await z.getByRole('button', { name: 'Orders in the shop' }).first().click(); ok(await near(z, async () => seen.includes('/shop/923005550002')), 'the button opens the shop');
  const n = pages().length; await z.bringToFront(); await z.getByRole('button', { name: 'Hang up' }).click(); await z.getByText('Wrap up:').waitFor(); ok((await z.getByRole('button', { name: 'Open in the ERP' }).count()) > 0, 'the links stay during wrap-up'); await z.getByRole('button', { name: 'Save and finish' }).click(); await near(z, async () => (await z.getByText('Ready for the next call').count()) > 0);
  seen.length = 0; callIn('922135550100', 'press1', '923005550003'); await z.getByRole('button', { name: 'Answer' }).waitFor({ timeout: 40000 }); ok(await near(z, async () => seen.some((u) => u.includes('923005550003'))), 'the next caller'); ok(pages().length === n, 'in the same window: ' + pages().length);
  await z.getByRole('button', { name: 'Decline' }).click(); await z.waitForTimeout(1500); await api(z, 'POST', '/desk/state', { state: 'offline' });
  for (const p of pages()) await p.close(); await z.evaluate(() => { window.open = () => null; }); await two.close(); await take(); callIn('922135550100', 'press1', '923005550004'); await z.getByRole('button', { name: 'Answer' }).waitFor({ timeout: 40000 });
  ok(await near(z, async () => (await z.getByText('Your browser stopped “Open in the ERP” from opening').count()) > 0), 'blocked pop-ups are explained'); await z.getByRole('button', { name: 'Decline' }).click(); await api(z, 'POST', '/desk/state', { state: 'offline' });
  for (const x of [erp, shop, note]) await api(boss, 'DELETE', '/r/call_links/' + x); srv.close(); await done();
})().catch(async (e) => { ok(false, 'ran to the end: ' + e.stack.slice(0, 900)); await done(); });
