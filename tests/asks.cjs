// Ask your data: question, charts, going on, keeping as a report, words of the company, rights, phone size.  node tests/asks.cjs [case …]
const L = require('./lib.cjs'); const want = process.argv.slice(2), has = (n) => !want.length || want.includes(n);
(async () => {
  const p = await L.open('admin', { w: 1440, h: 940 }); const go = (x) => p.goto(L.URL + x), d = p.locator('dialog[open]').last();
  const ask = async (q) => { await p.getByLabel(/Your (next )?question/).fill(q); await p.keyboard.press('Enter'); };
  const done = (n) => p.locator('.talk>li').nth(n - 1).locator('.say,.note').first().waitFor({ timeout: 30000 });
  if (has('ask')) {
    await go('/ask'); await p.getByText('Good questions to start with').waitFor(); L.ok((await p.locator('.ideas button').count()) >= 6, 'questions to start with'); await p.shot('ask-home');
    await ask('Which city refused the most orders last month?'); await p.waitForURL(/\/ask\/\d+/); await done(1); await p.locator('sy-hbars').waitFor(); await p.getByText('How this was counted').click(); await p.getByText('Only: Status is Cancelled').waitFor(); await p.shot('ask-answer'); L.ok(true, 'an answer with a chart');
    await ask('And by status?'); await done(2); L.ok((await p.locator('.talk>li').count()) === 2, 'goes on'); await p.shot('ask-more');
    await p.locator('.talk>li').first().locator('sy-hbars').getByRole('button').first().click(); await d.waitFor().catch(() => 0); if (await d.count()) { await d.getByText(/records?,/).waitFor(); await p.shot('ask-records'); await d.getByLabel('Close').first().click(); L.ok(true, 'the records behind it'); } else L.ok(false, 'the records open');
  }
  if (has('keep')) {
    await go('/ask'); await p.locator('.ideas').waitFor(); await ask('How many calls did we miss this month?'); await p.waitForURL(/\/ask\/\d+/); await done(1); L.ok((await p.locator('.talk section.panel').count()) === 2, 'two reports'); await p.shot('ask-two');
    await p.getByRole('button', { name: 'Keep as a report' }).first().click(); await d.getByLabel('Name').fill('T missed calls'); await d.getByRole('button', { name: 'Save' }).click(); await p.getByText('The report is under Own reports').waitFor(); await go('/own-reports'); await p.getByText('T missed calls').first().waitFor(); L.ok(true, 'kept');
    await p.goBack(); await done(1); await p.getByLabel('Change Calls by hour').click(); await p.waitForURL(/own-reports\/new/); await p.locator('.see sy-rep-view').waitFor(); L.ok((await p.getByLabel('Records', { exact: true }).inputValue()) === 'calls', 'opens in the builder'); await p.shot('ask-builder');
    L.sql("DELETE FROM own_reports WHERE name='T missed calls'");
  }
  if (has('help')) {
    await go('/ask'); await p.locator('.ideas').waitFor(); await ask('What will the weather be?'); await p.waitForURL(/\/ask\/\d+/); await done(1); await p.getByRole('button', { name: 'No', exact: true }).click(); await d.getByRole('textbox').fill('Only in Karachi'); await d.getByRole('button', { name: 'Send' }).click(); await p.getByText('did not help.').waitFor(); await go('/ask'); await p.getByText('Only in Karachi').first().waitFor(); L.ok(true, 'shown to those who explain words');
    await p.locator('aside li').first().hover(); await p.locator('aside li .icon').first().click(); await p.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click(); await p.waitForTimeout(600); L.ok(!(await p.locator('aside li').first().textContent()).includes('weather'), 'deleted');
  }
  if (has('words')) {
    L.sql("DELETE FROM data_words WHERE word='Big order'"); await go('/data-words'); await p.getByRole('button', { name: /Add/ }).first().click(); await d.getByLabel(/^Word/).fill('Big order'); await d.getByLabel('What it means').fill('Orders of at least 50000'); await p.shot('ask-word'); await p.locator('button[form=rec]').click(); await p.getByText('Orders of at least 50000').first().waitFor(); await p.shot('ask-words'); L.ok(true, 'a word explained'); L.sql("DELETE FROM data_words WHERE word='Big order'");
  }
  if (has('search')) {
    await go('/orders'); await p.locator('button.find').waitFor(); await p.keyboard.press('Control+k'); await p.getByLabel('Search', { exact: true }).fill('how many orders came in this week?'); await p.getByText('Ask your data').first().waitFor(); await p.shot('ask-search'); await p.keyboard.press('Enter'); await p.waitForURL(/\/ask\/\d+/, { timeout: 15000 }); await done(1); L.ok(true, 'asked from the search');
  }
  if (has('mail')) {
    const w = L.api(p, 'POST', '/r/report_mails', { name: 'T words', what: 'module', kind: 'calls', period: '7d', every: 'day', at: '08:00', emails: ['boss@words.test'] }); const { id } = await w; await go('/reports-by-email'); await p.locator('tr,li,article').filter({ hasText: 'T words' }).last().getByRole('button', { name: 'Edit' }).click(); await p.getByLabel('Words by the AI').check(); await p.getByRole('button', { name: 'Save' }).click(); await p.waitForTimeout(900); L.ok((await L.api(p, 'GET', '/r/report_mails/' + id)).ai_words === true, 'the email begins with words by the AI'); await L.api(p, 'DELETE', '/r/report_mails/' + id);
  }
  if (has('rights')) { const a = await L.open('ayesha', { w: 1300, h: 800 }); await a.goto(L.URL + '/ask'); await a.waitForTimeout(900); L.ok(!(await a.getByText('Good questions to start with').count()), 'an agent does not ask'); }
  if (has('small')) {
    const id = L.sql('SELECT max(ask_id) FROM data_answers WHERE reports<>\'[]\''), s = await L.open('admin', { w: 390, h: 844 }); for (const [x, n] of [['/ask', 'home'], ['/ask/' + id, 'answer'], ['/data-words', 'words']]) { await s.goto(L.URL + x); await s.waitForTimeout(1300); L.ok(await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits: ' + n); await s.shot('small-ask-' + n); }
    const k = await L.open('admin', { w: 1440, h: 940, theme: 'dark' }); await k.goto(L.URL + '/ask/' + id); await k.locator('.say').first().waitFor(); await k.waitForTimeout(600); await k.shot('ask-dark');
  }
  await L.done();
})().catch((e) => { console.log('FAIL ', e.message, e.stack.split('\n').filter((x) => x.includes('asks.cjs')).join('\n')); process.exit(1); });
