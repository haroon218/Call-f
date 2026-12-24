// The phone health page: a problem and its fix, the way of a call, a real test call, and the page of one company.
const { open, sql, ok, done } = require('./lib.cjs');
(async () => {
  const [boss, admin] = await Promise.all([open('super@switchyard.test', { h: 1100 }), open('admin')]);
  const n = sql("SELECT id||' '||number||' '||dest_type FROM numbers WHERE company_id=1 AND dest_type<>'' ORDER BY id LIMIT 1").split(' ');
  try {
    sql(`UPDATE numbers SET dest_type='' WHERE id=${n[0]}`);
    await boss.go('/platform/health'); await boss.getByRole('heading', { name: 'Phone health' }).waitFor(); await boss.waitForTimeout(2200); await boss.getByRole('button', { name: 'Check now' }).click();
    const li = boss.locator('.find li', { hasText: 'goes nowhere' }); await li.waitFor(); ok((await li.innerText()).includes(n[1]) && (await li.innerText()).includes('Northwind Living'), 'a number without a destination is a problem, with number and company'); await boss.shot('health');
    await boss.locator('form select').selectOption({ label: 'Northwind Living' }); await boss.getByLabel('Number', { exact: true }).fill('+92 300 1110047'); await boss.getByRole('button', { name: 'Show the way' }).click(); await boss.locator('.way li').first().waitFor(); ok(/Test carrier[\s\S]*Sends/.test(await boss.locator('.way').innerText()), 'the way of a call: ' + (await boss.locator('.way').innerText()).replace(/\n/g, ' '));
    await boss.locator('tr', { hasText: 'Test carrier' }).first().getByRole('button', { name: 'Test call' }).click(); await boss.getByLabel('Number to call').fill('923001110047'); await boss.getByRole('button', { name: 'Call', exact: true }).click(); await boss.getByText('The carrier works').waitFor({ timeout: 30000 }); ok(true, 'a real test call: ' + (await boss.locator('dialog .note').last().innerText()).replace(/\n/g, ' ')); await boss.shot('health-test');
    await boss.locator('dialog').getByRole('button', { name: 'Close' }).last().click();
    await admin.go('/phone-health'); await admin.locator('.find li', { hasText: 'goes nowhere' }).waitFor(); const t = await admin.locator('.page').innerText(); ok(!t.includes('Bluebird') && !t.includes('The database answers'), 'a company sees only itself'); await admin.shot('health-company');
    await admin.locator('.find li', { hasText: 'goes nowhere' }).getByRole('button').click(); await admin.waitForURL('**/numbers'); ok(true, 'the button leads to the page that fixes it');
  } finally { sql(`UPDATE numbers SET dest_type='${n[2]}' WHERE id=${n[0]}`); }
  await done();
})().catch(async (e) => { console.log('FAIL ', e.message.slice(0, 600)); process.exitCode = 1; await require('./lib.cjs').pages[0]?.shot('health-fail'); await done(); });
