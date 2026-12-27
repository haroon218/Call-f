// Two versions of a landing page in the browser: make the second one, the test runs, the numbers, the end, earlier tests, phone. Usage: node tests/pagetests.cjs
const L = require('./lib.cjs'); const T = 'Pt' + Date.now().toString(36);
(async () => {
  const a = await L.open('admin'), d = a.locator('dialog[open]'), form = L.sql("SELECT id FROM web_forms WHERE company_id=1 ORDER BY id LIMIT 1"); let id;
  try {
    id = (await L.api(a, 'POST', '/r/landing_pages', { name: 'Offer ' + T, slug: 'offer-' + T.toLowerCase(), form_id: +form, enabled: true, blocks: [{ type: 'hero', title: 'Lamps for less', text: 'Until Sunday', button: 'Ask' }, { type: 'form', title: 'Ask us' }] })).id;
    await a.goto(L.URL + '/landing-pages/' + id); await a.getByText('Test two versions').waitFor(); await a.waitForTimeout(600); await a.shot('82-test-offer'); await a.getByRole('link', { name: 'Make a second version' }).click(); await a.getByRole('heading', { name: 'Second version' }).waitFor();
    await a.getByRole('button', { name: 'Start the test' }).click(); await a.getByText('Both versions are the same').waitFor(); L.ok(true, 'something must be different'); await a.getByLabel('Title of part 1').fill('Light that you feel'); await a.getByLabel('What is different').fill('Another title');
    await a.frameLocator('iframe').getByText('Light that you feel').waitFor(); await a.waitForTimeout(300); await a.shot('82-second'); await a.getByRole('button', { name: 'Start the test' }).click(); await a.getByText('A test runs').waitFor(); await a.getByText('Too early to say').waitFor();
    L.sql(`UPDATE landing_tests SET visits_a=640,visits_b=655,leads_a=29,leads_b=51,started_at=now()-interval '5 days' WHERE page_id=${id}`); await a.reload(); await a.getByText('A test runs').waitFor(); await a.getByText('2 days left').waitFor(); L.ok(/^9\d%$/.test(await a.locator('.sure .nm').innerText()), 'how likely'); await a.waitForTimeout(600); await a.shot('82-running');
    await a.goto(L.URL + '/landing-pages'); await a.locator('tr', { hasText: T }).getByText('Test runs').waitFor(); L.ok(true, 'the list says it'); await a.goto(L.URL + '/landing-pages/' + id); await a.getByRole('button', { name: 'End, keep the second' }).click(); await a.locator('dialog[open]', { hasText: 'Keep the second version?' }).getByRole('button', { name: 'End the test' }).click();
    await a.getByText('Earlier tests').waitFor(); await a.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Light that you feel')); await a.waitForTimeout(500); await a.shot('82-ended'); L.ok(await a.getByText('The second version stayed').count() === 1, 'written down');
    await a.setViewportSize({ width: 390, height: 844 }); await a.waitForTimeout(400); L.ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits a phone'); await a.shot('82-test-phone');
  } catch (e) { await a.shot('82-FAIL-test'); L.ok(false, e.message.split('\n').slice(0, 4).join(' ')); }
  finally { if (id) L.sql('DELETE FROM landing_pages WHERE id=' + id); }
  for (let i = L.errors.length; i--;) if (/ 400 /.test(L.errors[i])) L.errors.splice(i, 1); // what was refused on purpose
  await L.done();
})();
