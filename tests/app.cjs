// The app in the browser: notices, installing, turning notices on, a call that is answered from a notice, no connection. Usage: node tests/app.cjs [case]
// The headless browser has no push service of a maker: the subscription is a stand-in, everything after it is real.
const L = require('./lib.cjs'); L.channel = 'chromium'; const T = 'Ap' + Date.now().toString(36);
const until = async (f, m, n = 80) => { for (let i = 0; i < n; i++) { if (await f()) return L.ok(true, m); await new Promise((r) => setTimeout(r, 150)); } L.ok(false, m); };
const wide = async (a) => L.ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits: ' + new URL(a.url()).pathname);
const uid = (n) => +L.sql(`SELECT id FROM users WHERE email='${n}@northwind.test'`), push = 'http://127.0.0.1:9900/push/';
const box = async (p, d) => (await fetch(push + p, d ? { method: 'POST', body: JSON.stringify(d) } : {})).json();
/** Gives the page a subscription of the stand-in service. */
const fakePush = async (c) => { const s = await box('_new', {}); await c.addInitScript((s) => { if (!location.href.startsWith('http')) return;
  let on = localStorage.getItem('t.sub') === '1'; const sub = () => ({ endpoint: s.endpoint, options: { applicationServerKey: null }, toJSON: () => ({ endpoint: s.endpoint, keys: s.keys }), unsubscribe: async () => { on = false; localStorage.removeItem('t.sub'); return true; } });
  PushManager.prototype.getSubscription = async () => (on ? sub() : null); PushManager.prototype.subscribe = async () => { on = true; localStorage.setItem('t.sub', '1'); return sub(); };
}, s); return s; };
const cases = {
  async notices() {
    const u = uid('ayesha'); L.sql(`DELETE FROM notices WHERE user_id=${u}`); L.sql(`INSERT INTO notices(company_id,user_id,kind,text,path,at,seen_at,times,tag,bad) VALUES
      (1,${u},'calls','You missed a call from Amna Farooq.','/calls/1',now()-interval '12 minutes',null,1,'call:1',false),(1,${u},'chats','Imran Sheikh: Is the walnut table in stock?','/inbox',now()-interval '31 minutes',null,3,'chat:0',false),(1,${u},'tasks','Due now: Send the offer to Orchid Hotel','/tasks',now()-interval '2 hours',null,1,'',false),
      (1,${u},'work','Your shift on Friday is now 09:00 to 17:00','/my-schedule',now()-interval '26 hours',now(),1,'',false),(1,${u},'orders','No new orders come from the shop. The password was changed','/orders',now()-interval '27 hours',now(),1,'',true)`);
    const a = await L.open('ayesha'); await until(async () => /3 not read|[4-9] not read/.test((await a.locator('header .bell').last().getAttribute('aria-label')) ?? ''), 'the bell counts what is not read'); await a.locator('header .bell').last().click(); await a.getByRole('heading', { name: 'Notices' }).waitFor(); await a.getByText('You missed a call from').waitFor(); await a.waitForTimeout(300); await a.shot('99-notices');
    L.ok(!/NaN/.test(await a.locator('main').innerText()) && (await a.locator('.pick').boundingBox()).height > 28, 'times and filters are readable'); L.ok((await a.locator('li.new').count()) === 3 && (await a.getByRole('heading', { name: 'Yesterday' }).count()) + (await a.locator('h2').count()) >= 2, 'by day, with what is new'); await a.getByLabel('Only what I did not read').check(); await until(async () => (await a.locator('li button').count()) === 3, 'only what is not read');
    await a.getByLabel('Kind').selectOption('tasks'); await until(async () => (await a.locator('li button').count()) === 1, 'one kind'); await a.locator('li button').first().click(); await a.waitForURL('**/tasks'); L.ok(L.sql(`SELECT count(*) FROM notices WHERE user_id=${u} AND seen_at IS NULL`) === '2', 'opening it reads it and leads there');
    await a.goto(L.URL + '/notices'); await a.getByRole('button', { name: /as read$/ }).click(); await until(() => L.sql(`SELECT count(*) FROM notices WHERE user_id=${u} AND seen_at IS NULL`) === '0', 'all are read'); await wide(a);
    // a new one arrives while the page is open, and one about the open page is read at once
    L.sql(`DELETE FROM notices WHERE user_id=${u}`); await a.setViewportSize({ width: 390, height: 844 }); await a.goto(L.URL + '/notices'); await a.getByText('No notices yet').waitFor(); const b = await L.open('admin'); const t = (await L.api(b, 'POST', '/r/tickets', { subject: T + ' Sofa has a scratch', assignee_id: u })).id; await a.locator('li').getByText(T).waitFor(); L.ok(true, 'a new notice appears by itself'); await a.waitForTimeout(300); await wide(a); await a.shot('99-notices-phone');
    await a.goto(L.URL + '/tickets/' + t); await until(() => L.sql(`SELECT count(*) FROM notices WHERE user_id=${u} AND seen_at IS NULL`) === '0', 'opening the ticket reads the notice');
  },
  async device() {
    const u = uid('ayesha'); L.sql(`DELETE FROM app_devices WHERE user_id=${u}; UPDATE users SET prefs=prefs-'app' WHERE id=${u}`); const a = await L.open('ayesha', { scale: 2 }); await a.context().grantPermissions(['microphone', 'notifications'], { origin: L.URL }); const s = await fakePush(a.context());
    await a.goto(L.URL + '/app-and-devices'); await a.getByRole('button', { name: 'Turn notices on' }).waitFor(); await a.waitForTimeout(300); await a.shot('99-app'); await a.getByRole('button', { name: 'Turn notices on' }).click(); await a.getByText('Notices are on here').waitFor(); L.ok(L.sql(`SELECT count(*) FROM app_devices WHERE user_id=${u}`) === '1', 'the device is known');
    await a.getByRole('button', { name: 'Send a test', exact: true }).click(); await a.getByText('It appears there in a moment').waitFor(); L.ok((await box('_got?id=' + s.id))[0].title === 'It works', 'the test arrives');
    await a.getByLabel(/^Stay in my queues/).check(); await a.getByLabel(/^Quiet hours/).check(); await a.getByLabel('From').fill('19:30'); await a.getByLabel(/^Tickets/).uncheck(); await a.getByRole('button', { name: 'Save', exact: true }).click(); await a.getByText('Saved.').waitFor(); await a.waitForTimeout(6000); await a.shot('99-app-on');
    const w = JSON.parse(L.sql(`SELECT prefs->'app' FROM users WHERE id=${u}`)); L.ok(w.stay && w.quiet && w.from === '19:30' && w.tell.tickets === false && w.tell.calls === true, 'the choices are kept'); await a.reload(); await a.getByText('Notices are on here').waitFor(); L.ok(!(await a.getByLabel(/^Tickets/).isChecked()), 'and shown again');
    // removed from somewhere else: it stays off
    L.sql(`UPDATE app_devices SET removed=true WHERE user_id=${u}`); await a.reload(); await a.getByRole('button', { name: 'Turn notices on' }).waitFor(); L.ok(L.sql(`SELECT count(*) FROM app_devices WHERE user_id=${u} AND NOT removed`) === '0', 'a removed device does not come back');
    await a.getByRole('button', { name: 'Turn notices on' }).click(); await a.getByText('Notices are on here').waitFor(); await a.setViewportSize({ width: 390, height: 844 }); await a.waitForTimeout(300); await wide(a); await a.shot('99-app-phone');
    L.sql(`UPDATE users SET prefs=prefs-'app' WHERE id=${u}`); await L.api(a, 'POST', '/auth/logout'); L.ok(L.sql(`SELECT count(*) FROM app_devices WHERE user_id=${u}`) === '0', 'signing out ends it');
  },
  /** The worker shows what arrives, and what is tapped leads into the page. */
  async worker() {
    const a = await L.open('bilal', { scale: 2 }); await a.context().grantPermissions(['microphone', 'notifications'], { origin: L.URL }); await a.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); const w = a.context().serviceWorkers()[0] ?? (await a.context().waitForEvent('serviceworker')); L.ok(/\/sw\.js$/.test(w.url()), 'the worker runs');
    const tell = (d) => w.evaluate((d) => { const e = new PushEvent('push', { data: JSON.stringify(d) }); dispatchEvent(e); }, d), list = () => w.evaluate(async () => (await registration.getNotifications()).map((n) => ({ title: n.title, body: n.body, tag: n.tag, actions: n.actions.map((x) => x.action), data: n.data })));
    await tell({ title: 'Amna Farooq', body: 'Calls Sales', tag: 'call:9', ring: 9, no: '1-9-1-x', secs: 20, path: '/calls/9' }); await until(async () => (await list()).length === 1, 'a call is shown'); const n = (await list())[0]; L.ok(n.title === 'Amna Farooq' && n.actions.join() === 'answer,no' && n.data.ring === 9, 'with a button to take and to decline');
    await tell({ title: 'Missed call', body: 'Amna Farooq', tag: 'call:9', path: '/calls/9' }); await until(async () => { const l = await list(); return l.length === 1 && l[0].title === 'Missed call' && !l[0].actions.length; }, 'the missed call takes its place');
    await w.evaluate(async () => { const [n] = await registration.getNotifications(); dispatchEvent(new NotificationEvent('notificationclick', { notification: n })); }); await a.waitForURL('**/calls/9'); L.errors.length = 0; L.ok(true, 'a tap leads to the call'); await until(async () => !(await list()).length, 'and the notice is gone');
    // no connection
    await a.context().setOffline(true); await a.goto(L.URL + '/home').catch(() => 0); await a.getByRole('heading', { name: 'No connection' }).waitFor(); await a.shot('99-offline'); L.ok(true, 'without the internet the app says so'); await a.context().setOffline(false); L.errors.length = 0;
  },
  /** The app is closed, a caller calls, the person taps Answer: the page opens and they talk. */
  async answer() {
    const b = await L.open('admin'); await L.webPhones(b); const u = uid('bilal'); const a = await L.open('bilal', { scale: 2 }); await a.context().grantPermissions(['microphone', 'notifications'], { origin: L.URL }); const s = await fakePush(a.context()); await a.goto(L.URL + '/app-and-devices'); await a.getByRole('button', { name: 'Turn notices on' }).click(); await a.getByText('Notices are on here').waitFor(); await a.goto('about:blank'); await a.waitForTimeout(2500);
    const last = +L.sql('SELECT coalesce(max(id),0) FROM calls'); L.callIn('922135550102', 'stay', '923005551003'); let m; await until(async () => (m = (await box('_got?id=' + s.id)).find((x) => x.ring > last)), 'the closed app rings', 160); await a.goto(L.URL + '/home?answer=' + m.ring); await until(() => L.sql(`SELECT status FROM calls WHERE id=${m.ring}`) !== '' && L.sql(`SELECT connected_at IS NOT NULL FROM calls WHERE id=${m.ring}`) === 't', 'opened with Answer, they talk at once', 160); await a.waitForTimeout(800); await a.shot('99-answered');
    L.ok(!(await box('_got?id=' + s.id)).some((x) => x.title === 'Missed call'), 'no missed call'); await L.api(a, 'POST', `/calls/${m.ring}/act`, { op: 'hangup' });
    // the page was only in the background: a number that was tapped elsewhere
    await a.goto(L.URL + '/home?dial=' + encodeURIComponent('tel:+92 300 555 1003')); await until(async () => (await a.locator('sy-dialer input.num').inputValue().catch(() => '')).replace(/\D/g, '') === '923005551003', 'a tapped number stands in the keypad'); await L.api(a, 'POST', '/auth/logout');
  },
};
(async () => {
  const l = process.argv.slice(2);
  for (const [n, f] of Object.entries(cases)) if (!l.length || l.includes(n)) try { await f(); } catch (e) { L.ok(false, n + ': ' + String(e.stack).slice(0, 500)); }
  await L.done();
})();
