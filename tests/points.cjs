// Points and customer value in the browser: rules, examples, reasons on the contact page, groups by value, writing to a group, the report, a CRM without marketing. Usage: node tests/points.cjs [case]
const L = require('./lib.cjs'); const T = 'Pt' + Date.now().toString(36);
const wide = async (a) => L.ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits on a phone: ' + new URL(a.url()).pathname);
const cases = {
  async points(a, d) {
    await a.goto(L.URL + '/points'); await a.locator('ol li').first().waitFor(); await a.waitForTimeout(400); await a.shot('77-points'); L.ok((await a.locator('tbody tr').count()) >= 10, 'rules for what people do and who they are');
    await a.getByRole('button', { name: 'New rule' }).click(); await d.getByLabel('What people do').selectOption({ label: 'Opens a page' }); await d.getByRole('button', { name: 'Save' }).click(); await d.getByText('Say which page').waitFor(); L.ok(true, 'it asks for the page');
    await d.getByLabel('Only for').fill('/' + T); await d.getByLabel('Points', { exact: false }).first().fill('12'); await d.getByText('up to 36 points').waitFor(); await a.waitForTimeout(250); await a.shot('77-rule'); await d.getByRole('button', { name: 'Save' }).click(); const r = a.locator('tbody tr', { hasText: T }); await r.waitFor(); L.ok(/\+12/.test(await r.innerText()), 'the rule is there');
    await r.getByRole('switch').click(); await a.locator('tbody tr.off', { hasText: T }).waitFor(); await r.getByRole('button', { name: new RegExp(T) }).first().click(); await d.getByRole('button', { name: 'Delete' }).click(); await a.locator('dialog[open]', { hasText: 'Delete this rule?' }).getByRole('button', { name: 'Delete' }).click(); await r.waitFor({ state: 'detached' }); L.ok(true, 'switched off and deleted');
    await a.getByRole('button', { name: 'Add a rule: Who people are' }).click(); await d.getByRole('button', { name: 'Add rule' }).click(); L.ok(!(await d.getByLabel('Rule 1', { exact: true }).locator('option').allInnerTexts()).some((x) => ['Points', 'Interest'].includes(x)), 'points do not depend on points'); await d.getByLabel('Rule 1', { exact: true }).selectOption({ label: 'City' }); await d.getByLabel('Value 1', { exact: true }).fill('Karachi'); await d.getByText(/now, can get offers/).waitFor(); await a.waitForTimeout(250); await a.shot('77-who'); await a.keyboard.press('Escape');
    await a.getByRole('button', { name: 'Hot, warm and fading' }).click(); await d.getByLabel('Warm from').fill('170'); await d.getByRole('button', { name: 'Save' }).click(); await d.getByText('Hot needs more points than warm').waitFor(); L.ok(true, 'it checks the limits'); await a.waitForTimeout(200); await a.shot('77-tune'); await a.keyboard.press('Escape');
  },
  async person(a) {
    const k = L.sql("SELECT s.contact_id FROM contact_scores s JOIN contact_value v USING(contact_id) WHERE s.company_id=1 AND v.orders>2 ORDER BY (SELECT count(*) FROM contact_points p WHERE p.contact_id=s.contact_id) DESC,s.total DESC LIMIT 1"); await a.goto(L.URL + '/contacts/' + k); const b = a.locator('sy-points-box'); await b.locator('li').first().waitFor(); await a.waitForTimeout(500); await a.shot('77-contact');
    const all = b.getByRole('button', { name: /^Show all/ }); if (await all.count()) { await all.click(); await all.waitFor({ state: 'detached' }); } const sum = (await b.locator('li b').allInnerTexts()).reduce((x, y) => x + +y, 0); const top = +(await b.locator('.top b').first().innerText()); L.ok(sum === top, sum + ' of ' + top + ': the reasons add up to the points'); L.ok(await b.getByText('As a customer').isVisible(), 'and what the person is worth');
    const g = await L.open('ayesha'); await g.goto(L.URL + '/contacts/' + k); await g.locator('sy-points-box li').first().waitFor(); L.ok(true, 'agents see it too'); await g.context().close();
  },
  async value(a, d) {
    await a.goto(L.URL + '/customer-value'); await a.locator('sy-table tbody tr').first().waitFor(); await a.waitForTimeout(400); await a.shot('77-value'); L.ok((await a.locator('.grp tbody tr').count()) === 7, 'seven groups');
    await a.getByRole('button', { name: 'Good, but late', exact: true }).click(); await a.getByRole('heading', { name: 'Good, but late' }).waitFor(); await a.waitForTimeout(700); L.ok((await a.locator('sy-table tbody tr').count()) === +L.sql("SELECT count(*) FROM contact_value WHERE company_id=1 AND stage='at_risk'"), 'the list shows only this group');
    await a.getByRole('button', { name: 'Write to: Good, but late' }).click(); await d.getByRole('button', { name: 'Email' }).waitFor(); await a.waitForTimeout(250); await a.shot('77-write'); await d.getByRole('button', { name: 'Email' }).click(); await a.waitForURL(/email-campaigns\/new/); await a.waitForTimeout(500); L.ok((await a.getByLabel('Customer group').first().inputValue()) === 'Good customers who are late', 'a campaign for this group opens');
    await a.goto(L.URL + '/customer-value'); await a.getByRole('button', { name: 'When somebody is late' }).click(); await d.getByText('Use the same days for everybody').click(); await d.getByLabel('Late after').waitFor(); await a.waitForTimeout(200); await a.shot('77-late'); await a.keyboard.press('Escape'); await a.locator('sy-table tbody tr').first().click(); await a.waitForURL(/contacts\/\d+/); L.ok(true, 'a row opens the contact');
    await a.goto(L.URL + '/customer-groups'); await a.getByText('As a customer is Good, but late').first().waitFor(); L.ok(true, 'the group says what it holds');
  },
  async report(a) {
    await a.goto(L.URL + '/reports/customer-value'); await a.locator('sy-value-report .coh tbody tr').first().waitFor(); await a.waitForTimeout(600); await a.shot('77-report'); await a.locator('sy-value-report .g').last().scrollIntoViewIfNeeded(); await a.waitForTimeout(200); await a.shot('77-report-2'); L.ok((await a.locator('sy-chart svg').count()) >= 2, 'groups and levels over time');
    await a.goto(L.URL + '/contacts'); await a.locator('tbody tr').first().waitFor(); L.ok(await a.getByRole('columnheader', { name: 'Points' }).isVisible(), 'contacts can be sorted by points');
  },
  async phone(a) {
    await a.setViewportSize({ width: 390, height: 844 }); for (const p of ['/points', '/customer-value', '/reports/customer-value']) { await a.goto(L.URL + p); await a.locator('.panel').first().waitFor(); await a.waitForTimeout(600); await wide(a); if (p === '/points') await a.shot('77-phone'); if (p === '/customer-value') await a.shot('77-phone-2'); }
  },
};
(async () => {
  const want = process.argv.slice(2);
  for (const k of Object.keys(cases).filter((k) => !want.length || want.includes(k))) { const a = await L.open('admin'); console.log('- ' + k); await cases[k](a, a.locator('dialog[open]')).catch(async (e) => { await a.shot('77-FAIL-' + k); L.ok(false, k + ': ' + String(e).slice(0, 300)); }); await a.context().close(); }
  for (let i = L.errors.length; i--;) if (/ 400 /.test(L.errors[i])) L.errors.splice(i, 1); // the page and the limits that were refused
  await L.done();
})();
