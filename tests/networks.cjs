// Other networks in the browser: connect Google, the address and key, a test and a lead that show up by themselves, match fields, another key, phone. Usage: node tests/networks.cjs [case]
const L = require('./lib.cjs'); const T = 'Nw' + Date.now().toString(36);
const sure = (a, t) => a.locator('dialog[open]', { hasText: t }).getByRole('button', { name: /^(New key|Delete)$/ });
const post = async (url, d, h = {}) => { const r = await fetch(L.URL + new URL(url).pathname, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(d) }); return [r.status, await r.json()]; };
const card = (a, n) => a.locator('article', { hasText: n });
const cases = {
  async google(a, d) {
    await a.goto(L.URL + '/networks'); await a.locator('article').first().waitFor(); await a.waitForTimeout(400); await a.shot('81-networks');
    await a.getByRole('button', { name: 'Connect a network' }).click(); await d.getByLabel('Name').fill('Google ' + T); await d.getByRole('radio', { name: /TikTok/ }).click(); L.ok((await d.getByLabel('Name').inputValue()) === 'Google ' + T, 'an own name stays'); await d.getByRole('radio', { name: /Google Ads/ }).click();
    await a.waitForTimeout(250); await a.shot('81-new'); await d.getByRole('button', { name: 'Save' }).click(); const url = d.getByLabel('Address'), key = d.getByLabel('Key', { exact: true }); await url.waitFor(); const u = await url.inputValue(), k = await key.inputValue();
    L.ok(/\/hooks\/leads\/[0-9a-f]{32}$/.test(u) && k.length >= 20, 'address and key'); await d.getByText('Nothing has arrived yet').waitFor(); await a.waitForTimeout(250); await a.shot('81-connect');
    const g = (id, o = {}) => ({ lead_id: id, google_key: k, form_id: 7, campaign_id: 9, user_column_data: [{ column_id: 'FULL_NAME', string_value: 'Nadia ' + T }, { column_id: 'EMAIL', string_value: T + '@example.com' }, { column_id: 'room', column_name: 'Which room?', string_value: 'Bedroom' }], ...o });
    L.ok((await post(u, g('t', { is_test: true })))[0] === 200, 'a test'); await d.getByText('The test arrived').waitFor(); L.ok((await post(u, g('1')))[1].new, 'a lead'); await d.getByText('It works. The last lead came').waitFor(); await a.waitForTimeout(250); await a.shot('81-works');
    await d.getByRole('button', { name: 'Make a new key' }).click(); await sure(a, 'Make a new key?').click(); await a.waitForFunction((o) => [...document.querySelectorAll('dialog[open] input')].some((i) => i.getAttribute('aria-label') === 'Key' && i.value && i.value !== o), k); L.ok((await post(u, g('2')))[0] === 403, 'the old key is dead');
    await d.getByRole('button', { name: 'Done' }).click(); await card(a, T).getByText('wrong key').waitFor(); await a.waitForTimeout(250); await a.shot('81-problem');
    await a.goto(L.URL + '/ad-leads'); await a.locator('tbody tr', { hasText: 'Nadia ' + T }).click(); await d.getByText('Which room?').waitFor(); L.ok(await d.getByText('Google ' + T).count() === 1, 'where it came from'); await a.waitForTimeout(250); await a.shot('81-lead');
    await a.goto(L.URL + '/networks'); await card(a, T).getByRole('switch').click(); await card(a, T).getByText('Off. Leads are refused').waitFor(); await card(a, T).getByRole('button', { name: 'Change' }).click(); await d.getByRole('button', { name: 'Delete' }).click(); await sure(a, 'Delete this connection?').click(); await card(a, T).waitFor({ state: 'detached' }); L.ok(true, 'deleted');
  },
  async fields(a, d) {
    const n = await L.api(a, 'POST', '/r/networks', { kind: 'other', name: 'Fair ' + T }), x = await L.api(a, 'GET', `/networks/${n.id}/address`), h = { 'X-Key': x.key };
    L.ok((await post(x.url, { id: 1, Handy: '+4915112345678', 'Ihr Name': 'Uwe ' + T, Halle: '4' }, h))[0] === 200, 'unknown names'); await a.goto(L.URL + '/networks'); await card(a, T).getByText('phone number').waitFor(); await card(a, T).getByRole('button', { name: 'Match fields' }).click();
    await d.getByLabel('Meaning of Handy').selectOption('phone_number'); await d.getByLabel('Meaning of Ihr Name').selectOption('full_name'); await a.waitForTimeout(250); await a.shot('81-fields'); await d.getByRole('button', { name: 'Save' }).click(); await d.waitFor({ state: 'detached' });
    await post(x.url, { id: 2, Handy: '+4915112345678', 'Ihr Name': 'Uwe ' + T, Halle: '4' }, h); L.ok(L.sql(`SELECT name||'|'||problem||'|'||answers::text FROM ad_leads WHERE network_id=${n.id} AND external_id='2'`) === `Uwe ${T}||{"Halle": "4"}`, 'matched'); await L.api(a, 'DELETE', '/r/networks/' + n.id);
  },
  async phone(a) {
    await a.setViewportSize({ width: 390, height: 844 }); for (const p of ['/networks', '/ad-leads']) { await a.goto(L.URL + p); await a.locator('article, tbody tr').first().waitFor(); await a.waitForTimeout(400); L.ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits: ' + p); } await a.goto(L.URL + '/networks'); await a.locator('article').first().waitFor(); await a.waitForTimeout(400); await a.shot('81-phone');
    const g = await L.open('hamza'); await g.goto(L.URL + '/networks'); await g.waitForTimeout(900); L.ok(!(await g.getByRole('button', { name: 'Address and key' }).count()), 'agents see no key');
  },
};
(async () => {
  const want = process.argv.slice(2);
  for (const k of Object.keys(cases).filter((k) => !want.length || want.includes(k))) { const a = await L.open('admin'); console.log('- ' + k); await cases[k](a, a.locator('dialog[open]').first()).catch(async (e) => { await a.shot('81-FAIL-' + k); L.ok(false, k + ': ' + e.message.split('\n').slice(0, 4).join(' ')); }); await a.context().close(); }
  await L.done();
})();
