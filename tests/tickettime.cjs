// Time on tickets and links at a call in the browser. Real calls need the phones: tests/calllinks.cjs.
// Usage: node tests/tickettime.cjs [case ...]
const L = require('./lib.cjs'), { sql, api } = L, ok = (what, yes) => L.ok(!!yes, what), X = Date.now().toString(36);
const near = async (a, f, n = 40) => { for (let i = 0; i < n; i++) { if (await f().catch(() => 0)) return true; await a.waitForTimeout(150); } return false; };
const text = (a, s) => a.locator(s).innerText(), T = {};
const setup = async (a, v) => api(a, 'PUT', '/ticket-setup', { ...(await api(a, 'GET', '/ticket-setup')).setup, ...v });
const ticket = async (a, s) => (await api(a, 'POST', '/r/tickets', { subject: s + ' ' + X, contact_id: +sql("SELECT id FROM contacts WHERE company_id=1 AND name='Imran Siddiqui' ORDER BY id LIMIT 1") })).id;
T.settings = async (a) => {
  await a.go('/ticket-settings'); await a.getByRole('heading', { name: 'Time spent' }).waitFor(); await a.getByLabel('Price of one hour').fill('2500'); await a.getByLabel('Customers pay for the time, unless somebody says otherwise').check();
  await a.getByRole('button', { name: 'Save', exact: true }).click(); ok('settings are saved', await near(a, async () => sql("SELECT hour_price::int||'|'||time_bill FROM ticket_setup WHERE company_id=1") === '2500|true'));
};
T.clock = async (a) => {
  await setup(a, { hour_price: 2500, time_bill: true }); const t = await ticket(a, 'Kitchen door does not close'), z = await L.open('ayesha', { scale: 2 }); await z.go('/tickets/' + t); const p = z.locator('sy-ticket-time');
  await p.getByRole('button', { name: 'Start the clock' }).click(); ok('the clock runs', await near(z, async () => (await p.getByRole('button', { name: 'Stop' }).count()) === 1)); ok('it is at the top of every page', await near(z, async () => (await z.locator('sy-ticket-clock a').count()) === 1));
  sql(`UPDATE ticket_times SET started_at=now()-interval '47 minutes' WHERE ticket_id=${t}`); await a.go('/tickets/' + t); ok('a colleague sees who works on it', (await near(a, async () => (await text(a, 'sy-ticket-time')).includes('Ayesha Khan'))));
  await z.reload(); await p.getByLabel('What did you do?').fill('Adjusted the hinges'); await p.locator('.run b').filter({ hasText: '47' }).waitFor(); await z.shot('99-clock');
  await p.getByRole('button', { name: 'Stop' }).click(); ok('it stops and stays in the list', await near(z, async () => { const s = await text(z, 'sy-ticket-time'); return s.includes('47 min') && s.includes('Adjusted the hinges') && s.includes('Can be charged'); })); ok('and it is gone at the top', await near(z, async () => (await z.locator('sy-ticket-clock a').count()) === 0));
  await p.getByRole('button', { name: 'Write it down' }).click(); const d = z.locator('dialog[open]'); await d.getByLabel('Hours').fill('1'); await d.getByLabel('Minutes').fill('15'); await d.getByLabel('What was done').fill('Visited the customer'); await z.shot('99-write'); await d.getByRole('button', { name: 'Save' }).click();
  ok('written down by hand', await near(z, async () => (await text(z, 'sy-ticket-time')).includes('1 h 15 min'))); ok('the sum is right', (await text(z, 'sy-ticket-time')).includes('2 h 2 min'));
  await p.getByRole('button', { name: /^Change 1 h 15 min/ }).click(); await d.getByLabel('Hours').fill('30'); await d.getByRole('button', { name: 'Save' }).click(); ok('nonsense is refused in place', await near(z, async () => (await d.locator('[role=alert]').innerText()).includes('24 hours'))); await d.getByRole('button', { name: 'Cancel' }).click();
  await a.go('/tickets/' + t); ok('a colleague cannot be changed by an agent, but by an administrator', (await near(a, async () => (await a.locator('sy-ticket-time .icon').count()) === 2)));
  const y = await L.open('hamza'); await y.go('/tickets/' + t); await y.locator('sy-ticket-time li').first().waitFor(); ok('no pencil on the time of others', (await y.locator('sy-ticket-time .icon').count()) === 0); await y.close(); await a.shot('99-ticket');
  await a.getByRole('button', { name: /Make an invoice for 2 h 2 min/ }).click(); await a.waitForURL(/customer-invoices\/\d+/); ok('the invoice has both lines', await near(a, async () => /Adjusted the hinges/.test(await a.locator('main').evaluate((m) => m.innerText + [...m.querySelectorAll('input,textarea')].map((x) => x.value).join('\n'))))); await a.shot('99-invoice');
  await a.go('/tickets/' + t); ok('the ticket says that it is on an invoice', await near(a, async () => (await text(a, 'sy-ticket-time')).includes('On a draft invoice'))); ok('and cannot be charged twice', (await a.getByRole('button', { name: /Make an invoice/ }).count()) === 0);
  await a.go('/reports/tickets'); await a.getByRole('heading', { name: 'Time of each person' }).waitFor(); ok('the report has the time', (await text(a, 'main')).includes('Time for customers')); await a.getByRole('heading', { name: 'Time of each person' }).scrollIntoViewIfNeeded(); await a.shot('99-report');
  await z.close(); await setup(a, { hour_price: 0, time_bill: false });
};
T.need = async (a) => {
  await setup(a, { time_need: true }); try { const t = await ticket(a, 'Lamp is broken'), z = await L.open('zara', { w: 390, h: 844, scale: 2 }); await z.go('/tickets/' + t); await z.getByRole('button', { name: 'Solved' }).click(); ok('it says why it cannot be solved', await near(z, async () => (await z.locator('sy-messages .toasts').innerText()).includes('time first')));
    ok('it is still open', sql(`SELECT status FROM tickets WHERE id=${t}`) === 'open'); await z.locator('sy-ticket-time').scrollIntoViewIfNeeded(); ok('fits a phone', await z.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await z.close(); } finally { await setup(a, { time_need: false }); }
};
T.links = async (a) => {
  sql('DELETE FROM call_links WHERE company_id=1'); await a.go('/call-links'); await a.getByRole('heading', { name: 'Links at a call' }).waitFor(); ok('the menu has it', (await a.locator('a[href="/call-links"]').count()) > 0); await a.getByRole('button', { name: 'Add link' }).first().click(); const d = a.locator('dialog[open]');
  await d.getByLabel('Name').first().fill('Open in the ERP'); const u = d.getByLabel('Address'); await u.fill('erp.example.com'); await u.blur(); ok('a wrong address is explained at once', await near(a, async () => (await d.locator('[role=alert]').innerText()).includes('https://')));
  await u.fill('https://erp.example.com/customers?phone='); await d.getByRole('button', { name: 'Number of the customer, with +' }).click(); ok('a click puts the number in', await near(a, async () => (await u.inputValue()).endsWith('phone={{phone}}'))); ok('an example is shown', await near(a, async () => (await d.locator('.note').innerText()).includes('phone=%2B15550100'))); ok('the error is gone', (await d.locator('[role=alert]').count()) === 0);
  await d.getByLabel('Opens').selectOption('ring'); await a.shot('99-link'); await d.getByRole('button', { name: 'Save' }).click(); ok('it is in the list', await near(a, async () => (await text(a, 'tbody')).includes('By itself when it rings'))); await a.shot('99-links');
  await a.getByRole('button', { name: 'Edit' }).first().click(); await d.getByRole('button', { name: 'Delete' }).click(); await a.locator('sy-messages dialog .btn').last().click(); ok('deleted', await near(a, async () => (await a.getByText('No link yet').count()) > 0)); await a.locator('sy-messages .toasts').getByRole('button', { name: 'Undo' }).click(); ok('and back', await near(a, async () => (await a.locator('tbody tr').count()) === 1));
  sql('DELETE FROM call_links WHERE company_id=1');
};
(async () => {
  const a = await L.open('admin', { scale: 2 });
  for (const n of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(T)) try { await T[n](a); } catch (e) { L.ok(false, n + ' ran to the end'); console.log(e.stack.slice(0, 900)); await a.shot('99-fail').catch(() => 0); }
L.errors.splice(0, L.errors.length, ...L.errors.filter((e) => !/\b400\b/.test(e)));   const bad = L.errors.filter((e) => !/\b400\b/.test(e)); L.ok(!bad.length, 'no errors in the browser' + (bad.length ? ': ' + bad.join(' | ').slice(0, 500) : '')); await L.done();
})();
