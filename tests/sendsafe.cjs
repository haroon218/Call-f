// Sending domains, blocked addresses, sending rules, returned emails and the campaign page. Needs call-b/tests/dnsmock.py and mailmock.py. Usage: node tests/sendsafe.cjs [case]
const L = require('./lib.cjs');
const T = 'sf' + Date.now().toString(36), D = T + '.test';
const dns = (o) => fetch('http://127.0.0.1:9531/_set', { method: 'POST', body: JSON.stringify(o) });
const cases = {
  async domains(a, d) {
    await dns({ [D]: { TXT: ['v=spf1 a ~all'], MX: ['mx.' + D] } }); await a.goto(L.URL + '/sending-domains'); const c = a.locator('.dom', { hasText: D }); await c.waitFor(); await c.getByRole('button', { name: 'Check now' }).click(); await c.getByText('Not ready').waitFor(); L.ok(await c.locator('dl').count() >= 1, 'what is missing can be copied');
    await c.getByRole('button', { name: 'This system' }).click(); await c.locator('code', { hasText: 'v=DKIM1' }).first().waitFor(); await a.waitForTimeout(300); await a.shot('71-domains');
    const v = await c.locator('li', { hasText: 'signature under' }).locator('dd code').allInnerTexts(); await dns({ [v[0]]: { TXT: [v[1]] }, ['_dmarc.' + D]: { TXT: ['v=DMARC1; p=quarantine; rua=mailto:x@' + D] }, [D]: { TXT: ['v=spf1 a:127.0.0.1 ~all'], MX: ['mx.' + D] } });
    await c.getByRole('button', { name: 'Check now' }).click(); await c.getByText('Ready', { exact: true }).waitFor(); L.ok(L.sql(`SELECT state FROM mail_domains WHERE domain='${D}'`) === 'ok', 'the records are found and the domain is ready'); await a.shot('71-domains-ready');
  },
  async rules(a, d) {
    await a.goto(L.URL + '/sending-rules'); await a.getByText('Not too much for one person').waitFor(); if (!(await a.getByLabel('Limit the messages for each person').isChecked())) await a.getByLabel('Limit the messages for each person').check(); await a.locator('main').getByLabel('Messages', { exact: true }).fill('4'); if (!(await a.getByLabel('Leave out people who open nothing').isChecked())) await a.getByLabel('Leave out people who open nothing').check();
    await a.getByRole('button', { name: 'Save', exact: true }).click(); await a.getByText('Saved.').waitFor(); await a.waitForTimeout(500); await a.shot('71-rules'); L.ok(L.sql('SELECT cap_n,sleep_after FROM sending_rules WHERE company_id=1') === '4|8', 'the limits are kept');
  },
  async blocked(a, d) {
    L.sql(`INSERT INTO mail_blocked(company_id,address,why,detail,blocked_at) VALUES(1,'gone.${T}@shop.test','returned','550 5.1.1 User unknown',now()),(1,'angry.${T}@shop.test','spam','Marked as spam',now())`);
    await a.goto(L.URL + '/blocked-addresses'); await a.locator('td', { hasText: 'gone.' + T }).waitFor(); await a.shot('71-blocked'); L.ok(!/undefined|null/.test(await a.locator('table').innerText()), 'the list says why');
    await a.goto(L.URL + '/mail-server'); await a.getByRole('button', { name: 'Returned emails' }).first().click(); const u = d.getByLabel('Address for reports'); await u.waitFor(); L.ok(/\/hooks\/returned\/[0-9a-f]+$/.test(await u.inputValue()), 'the address for reports is there'); await a.waitForTimeout(300); await a.shot('71-returned'); await d.getByRole('button', { name: 'Settings' }).click(); await d.getByText(/Only|campaign/i).first().waitFor(); await a.waitForTimeout(400); await a.shot('71-mailserver');
  },
  async campaign(a, d) {
    L.sql(`INSERT INTO sending_rules(company_id,cap_n,cap_days) VALUES(1,1,7) ON CONFLICT(company_id) DO UPDATE SET cap_n=1; INSERT INTO contacts(company_id,name,email,tags) SELECT 1,'${T} '||x,'${T}'||x||'@shop.test','{${T}}' FROM generate_series(1,5) x; INSERT INTO segments(company_id,name,match,rules) VALUES(1,'${T} people','all','[{"field":"tag","op":"is","value":"${T}"}]'); INSERT INTO touches(company_id,contact_id,way,source,source_id) SELECT 1,id,'sms','campaign',1 FROM contacts WHERE name IN ('${T} 1','${T} 2'); INSERT INTO mail_blocked(company_id,address,why,blocked_at) VALUES(1,'${T}3@shop.test','returned',now())`);
    await a.goto(L.URL + '/email-campaigns/new'); await a.getByLabel('Name', { exact: false }).first().fill(T + ' offer'); await a.getByLabel('Subject', { exact: false }).first().fill('Lamps'); await a.getByRole('combobox', { name: 'Customer group' }).first().fill(T); await a.locator('li[role=option]', { hasText: T }).click();
    await a.locator('.reach b', { hasText: '2' }).waitFor(); await a.getByText('got enough messages lately').waitFor(); await a.getByText('have a blocked address').waitFor(); await a.shot('71-campaign'); await a.getByLabel('Important news').check(); await a.locator('.reach b', { hasText: '4' }).waitFor(); L.ok(true, 'the editor says who is left out and why; important news ignores the limit');
    await a.getByRole('button', { name: 'Save', exact: true }).click(); await a.waitForURL(/email-campaigns\/\d+$/); const id = a.url().split('/').pop(); L.ok(L.sql(`SELECT past_limit FROM outreach WHERE id=${id}`) === 't', 'the choice is kept');
    L.sql(`UPDATE outreach SET status='paused',started_at=now(),why='4 of 36 emails (11.1%) came back. The limit is 8%.' WHERE id=${id}`); await a.reload(); await a.getByText('It paused by itself').waitFor(); await a.waitForTimeout(400); await a.shot('71-paused');
    await a.goto(L.URL + '/customer-groups'); await a.getByRole('button', { name: /New group/ }).first().click(); await d.getByRole('button', { name: 'Add rule' }).click(); await d.locator('select').first().waitFor(); L.ok((await d.locator('option', { hasText: 'Opened an email' }).count()) > 0, 'groups know who opened an email');
    await a.goto(L.URL + '/reports/email'); await a.getByText('Marked as spam').waitFor(); await a.waitForTimeout(600); await a.shot('71-report'); L.ok(true, 'the report shows returned emails and spam');
  },
  async rest(a) {
    await a.setViewportSize({ width: 390, height: 844 }); for (const p of ['/sending-domains', '/sending-rules', '/blocked-addresses']) { await a.goto(L.URL + p); await a.locator('h1').waitFor(); await a.waitForTimeout(500); L.ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone ' + p); }
    const g = await L.open('ayesha'); for (const p of ['/sending-domains', '/sending-rules', '/blocked-addresses']) { await g.goto(L.URL + p); await g.waitForTimeout(500); L.ok(!g.url().endsWith(p), 'agents cannot open ' + p); }
    const s = await L.open('super@switchyard.test'); await s.goto(L.URL + '/platform/sending-domains'); await s.locator('.dom, .empty').first().waitFor(); await s.shot('71-platform'); L.ok(true, 'the platform has its own page');
  },
};
(async () => {
  const want = process.argv.slice(2), a = await L.open('admin'); const id = L.sql(`INSERT INTO mail_accounts(company_id,name,from_email,host,port,security,main) VALUES(1,'${T}','news@${D}','127.0.0.1',9600,'none',false) RETURNING id`);
  try { for (const k of Object.keys(cases).filter((k) => !want.length || want.includes(k))) { console.log('- ' + k); await cases[k](a, a.locator('dialog')).catch(async (e) => { await a.shot('71-FAIL-' + k); L.ok(false, k + ': ' + e.message.slice(0, 600)); }); } }
  finally { L.sql(`DELETE FROM outreach WHERE name LIKE '${T}%'; DELETE FROM segments WHERE name LIKE '${T}%'; DELETE FROM contacts WHERE name LIKE '${T}%'; DELETE FROM mail_blocked WHERE address LIKE '%${T}%'; DELETE FROM mail_accounts WHERE name='${T}'; DELETE FROM mail_domains WHERE domain='${D}'; DELETE FROM sending_rules WHERE company_id=1`); }
  await L.done();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 900), L.errors.slice(0, 3)); process.exit(1); });
