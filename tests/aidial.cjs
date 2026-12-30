// A campaign in which the AI talks to the people: made in the form, the answers on its page, the file, the report, one call in detail.
// The real calls are in call-b/tests/aidial.py. Usage: node tests/aidial.cjs [case]
const L = require('./lib.cjs'); const { ok, sql } = L; const fs = require('fs');
const T = 'A' + Date.now().toString(36); const demo = () => sql("SELECT id FROM campaigns WHERE company_id=1 AND name='Showroom invitation by AI'");
const clean = () => sql("DELETE FROM campaigns WHERE company_id=1 AND name LIKE 'A%' AND mode='ai' AND created_at>now()-interval '1 day' AND name<>'Showroom invitation by AI'");
const cases = {
  async form(p) { // all fields, questions with choices and with a field of the contact
    await p.go('/campaigns'); await p.getByRole('button', { name: 'Add campaign' }).click(); const d = p.locator('dialog'); await d.locator('#f-campaigns-name').fill(T);
    ok(await d.locator('#f-campaigns-agent_id').count() === 0, 'the AI fields are hidden for other campaigns'); await d.locator('#f-campaigns-mode').selectOption({ label: 'AI agent: the AI talks with each person' });
    ok(await d.locator('#f-campaigns-flow_id').count() === 0 && await d.locator('#f-campaigns-script').count() === 0, 'and the others are hidden now');
    await d.getByRole('button', { name: 'Add campaign' }).click(); await d.getByText('Choose', { exact: false }).first().waitFor(); ok(true, 'an agent is needed');
    await d.locator('input#f-campaigns-agent_id').fill('Zoya'); await d.getByRole('option', { name: /Zoya/ }).first().click(); await d.locator('#f-campaigns-goal').fill('Find out if they want to visit us.');
    await d.locator('#f-campaigns-opening').fill('Hello {{name}}, I am the assistant of {{company}}.');
    const add = d.getByRole('button', { name: 'Add question' }); await add.click(); await add.click(); await add.click(); const q = d.getByLabel('Question', { exact: true }), k = d.getByLabel('Answer', { exact: true });
    await q.nth(0).fill('Size'); await k.nth(0).selectOption({ label: 'One of these' }); await d.getByLabel('Choices').fill('Small, Large'); await d.getByLabel('How important').nth(0).selectOption({ label: 'Needed' });
    await q.nth(1).fill('City'); await d.getByLabel('Save into the contact').nth(1).selectOption({ label: 'City' }); await q.nth(2).fill('City'); ok(await d.getByLabel('Choices').count() === 1, 'choices only where they belong'); await q.nth(0).scrollIntoViewIfNeeded(); await p.waitForTimeout(250); await p.shot('102-form');
    await d.getByRole('button', { name: 'Add campaign' }).click(); await d.getByText('its own words').first().waitFor(); ok(true, 'the same question twice is refused'); await d.getByRole('button', { name: 'Remove', exact: true }).nth(2).click();
    await d.getByRole('button', { name: 'Add campaign' }).click(); await p.waitForURL(/campaigns\/\d+/); const id = +p.url().split('/').pop();
    const s = JSON.parse(sql(`SELECT json_build_object('m',mode,'q',questions,'a',agent_id IS NOT NULL) FROM campaigns WHERE id=${id}`)); ok(s.m === 'ai' && s.a && s.q.length === 2 && s.q[0].options === 'Small, Large' && s.q[0].need === true && s.q[1].into === 'city', 'the campaign keeps the questions ' + JSON.stringify(s.q));
    await p.getByText('Nobody has talked with the AI yet').waitFor(); ok(await p.getByText('AI lines free').count() === 1 && await p.getByRole('heading', { name: 'Agents' }).count() === 0, 'its page speaks of the AI, not of agents');
    await p.getByRole('button', { name: 'Test call' }).click(); await p.getByText('the AI agent talks with you').waitFor(); await p.keyboard.press('Escape');
  },
  async page(p) { // the answers of the demo campaign
    await p.go('/campaigns/' + demo()); await p.getByRole('heading', { name: 'What people said' }).waitFor(); await p.getByRole('heading', { name: 'Looks for' }).waitFor(); await p.waitForTimeout(500); await p.shot('102-campaign'); const box = p.locator('sy-talks'); await box.scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await p.shot('102-answers');
    const n = +sql(`SELECT count(*) FROM ai_calls WHERE campaign_id=${demo()} AND replies->>'Wants to come'='true'`); ok((await box.innerText()).includes('Yes') && (await box.innerText()).includes(String(n)), 'the chart counts who said yes: ' + n); ok(await box.locator('li').count() === 8, 'the last eight talks'); await box.getByRole('button', { name: /^Show \d+ more/ }).click(); await p.waitForTimeout(300); ok(await box.locator('li').count() > 20, 'and all on a click');
    const [f] = await Promise.all([p.waitForEvent('download'), box.getByRole('button', { name: 'File' }).click()]); const t = fs.readFileSync(await f.path(), 'utf8'); ok(t.includes('Wants to come,Looks for,Budget,City') && t.split('\n').length > 30, 'the file has a column for each question');
    await box.getByRole('link', { name: 'Open the call' }).first().click(); await p.waitForURL(/\/calls\/\d+/); ok(true, 'a talk opens its call'); await p.waitForTimeout(500); await p.shot('102-call');
  },
  async calls(p) { // one talk among the AI calls
    const id = sql(`SELECT id FROM ai_calls WHERE campaign_id=${demo()} AND replies<>'{}' ORDER BY id DESC LIMIT 1`), name = sql(`SELECT name FROM ai_calls WHERE id=${id}`).trim(); await p.go('/ai/calls'); await p.getByPlaceholder('Search AI calls').fill(name); await p.waitForTimeout(700); await p.locator('tbody tr', { hasText: name }).first().click(); const w = p.locator('sy-drawer'); await w.getByText('What was said').waitFor();
    ok((await w.innerText()).includes('Showroom invitation by AI') && (await w.innerText()).includes('Wants to come'), 'the campaign and the answers'); await p.waitForTimeout(300); await p.shot('102-aicall');
  },
  async report(p) {
    await p.go('/reports/ai-campaigns'); await p.getByRole('heading', { name: 'AI campaign report' }).waitFor(); await p.getByText('Showroom invitation by AI').waitFor(); await p.waitForTimeout(500); await p.shot('102-report'); ok(await p.locator('nav a[href="/reports/ai-campaigns"]').count() === 1, 'the report is in the sidebar');
    const w = +sql(`SELECT count(*) FROM ai_calls a JOIN calls c ON c.id=a.call_id JOIN dispositions d ON d.id=c.disposition_id WHERE a.campaign_id=${demo()} AND d.kind='success'`); ok((await p.locator('.tiles').innerText()).includes(String(w)), 'successes: ' + w);
    await p.getByText('Showroom invitation by AI').click(); await p.waitForURL(/campaigns\/\d+/); ok(true, 'a row opens the campaign');
  },
  async small(p) { // dark, and on a phone
    await p.emulateMedia({ colorScheme: 'dark' }); await p.go('/campaigns/' + demo()); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await p.locator('sy-talks').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.shot('102-dark'); await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.emulateMedia({ colorScheme: 'light' });
    await p.setViewportSize({ width: 390, height: 844 }); for (const [u, n] of [['/campaigns/' + demo(), 'campaign'], ['/reports/ai-campaigns', 'report']]) { await p.go(u); await p.waitForTimeout(700); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n + ' fits a phone'); if (n === 'campaign') await p.locator('sy-talks').scrollIntoViewIfNeeded(); await p.waitForTimeout(200); await p.shot('102-phone-' + n); } await p.setViewportSize({ width: 1440, height: 900 });
  },
  async roles(p) { await p.go('/reports/ai-campaigns'); await p.waitForTimeout(300); ok(p.url().includes('ai-campaigns'), 'the administrator can'); const z = await L.open('hamza'); await z.go('/reports/ai-campaigns'); await z.waitForTimeout(500); ok(!z.url().includes('ai-campaigns'), 'an agent cannot open the report'); ok((await L.api(z, 'GET', `/campaigns/${demo()}/talks`).then(() => 0, () => 1)) === 1, 'nor the answers'); L.errors.splice(0, L.errors.length, ...L.errors.filter((e) => !e.includes('403'))); },
};
(async () => {
  clean(); const p = await L.open('admin'); for (const k of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(cases)) { console.log(k); try { await cases[k](p); } catch (e) { ok(false, k + ': ' + String(e.message).slice(0, 400)); await p.shot('102-fail-' + k); await p.keyboard.press('Escape'); } }
  clean(); L.errors.splice(0, L.errors.length, ...L.errors.filter((e) => !e.includes('status of 400'))); await L.done();
})();
