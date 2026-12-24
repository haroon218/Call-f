// Queue control, queue agents and signing in to queues, with three real callers waiting.
const { webPhones, open, api, callIn, sql, ok, done } = require('./lib.cjs');
(async () => {
  const boss = await open('admin'); await webPhones(boss); const ayesha = await open('ayesha'); await api(ayesha, 'POST', '/desk/state', { state: 'offline' }); // an earlier test may have left them available
  const num = (await api(boss, 'GET', '/r/numbers')).rows.find((n) => n.number === '922135550101'), q = (await api(boss, 'GET', '/r/queues?size=50')).rows.find((x) => x.name === 'Sales');
  const id = async (p) => (await api(p, 'GET', '/me')).user?.id ?? (await api(p, 'GET', '/desk')).agent.user_id, me = await id(ayesha);
  const level = +(sql(`SELECT level FROM queue_members WHERE queue_id=${q.id} AND user_id=${me}`) || 0);
  const line = () => boss.locator('tbody tr td:nth-child(2) b').allInnerTexts();
  try {
    // assign
    await boss.go('/queue-agents'); const row = boss.locator('tr', { hasText: 'Ayesha Khan' }); await row.waitFor();
    if (level) { await row.getByLabel('Level of Ayesha Khan in Sales').selectOption({ label: 'Remove' }); await row.getByLabel('Add Ayesha Khan to Sales').waitFor(); }
    await row.getByLabel('Add Ayesha Khan to Sales').click(); await row.getByLabel('Level of Ayesha Khan in Sales').waitFor(); ok(sql(`SELECT level FROM queue_members WHERE queue_id=${q.id} AND user_id=${me}`) === '1', 'a supervisor puts an agent in a queue'); await boss.waitForTimeout(400); await boss.shot('queue-agents');
    // the agent signs out of the queue on the desk
    await ayesha.go('/desk'); const sw = ayesha.getByRole('switch', { name: 'Signed in to Sales' }); await sw.waitFor(); if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click();
    await sw.click(); await ayesha.waitForFunction(() => document.querySelector('[aria-label="Signed in to Sales"]').getAttribute('aria-checked') === 'false'); await boss.go('/home'); await boss.go('/queue-agents'); const s2 = boss.getByRole('switch', { name: 'Ayesha Khan signed in to Sales' }); await s2.waitFor(); ok((await s2.getAttribute('aria-checked')) === 'false', 'an agent signs out of one queue, and the supervisor sees it'); await ayesha.shot('desk-queues'); await sw.click();
    // three callers
    await api(boss, 'PATCH', `/r/numbers/${num.id}`, { dest_type: 'queue', dest_id: q.id }); await api(boss, 'PATCH', `/r/queues/${q.id}`, { warn_waiting: 2 });
    for (const n of [1, 2, 3]) { callIn('922135550101', 'stay', '92300555108' + n); await boss.waitForTimeout(900); }
    await boss.go('/queue-control'); await boss.locator('aside button', { hasText: 'Sales' }).click(); await boss.waitForFunction(() => document.querySelectorAll('tbody .step').length === 3, null, { timeout: 15000 });
    const a = await line(); await boss.locator('tr', { hasText: a[2] }).getByRole('button', { name: 'Serve next' }).click(); await boss.waitForFunction((x) => document.querySelector('tbody tr td:nth-child(2) b').textContent.trim() === x, a[2]); ok(true, 'the last caller is served next');
    await boss.locator('tr', { hasText: a[1] }).getByLabel('One place up').click(); await boss.waitForFunction((x) => document.querySelectorAll('tbody tr td:nth-child(2) b')[1].textContent.trim() === x, a[1]); ok(true, 'one place up');
    await boss.locator('tr', { hasText: a[0] }).getByLabel('Higher priority').click(); await boss.waitForTimeout(500); ok(await boss.getByText(/Sales: 3 callers wait\. The limit is 2/).isVisible(), 'a warning when too many wait'); await boss.shot('queue-control');
    const top = (await line())[0]; await ayesha.getByRole('button', { name: 'Take calls' }).click().catch(() => 0); await ayesha.getByRole('button', { name: 'Answer' }).waitFor({ timeout: 15000 }); ok((await ayesha.locator('.live').innerText()).includes(top), 'the agent gets the caller from the top of the list');
    await ayesha.getByRole('button', { name: 'Answer' }).click(); await ayesha.getByText('Talking', { exact: true }).waitFor(); await boss.waitForTimeout(1200); await boss.shot('queue-control-2');
    const next = (await line())[0]; await boss.locator('tr', { hasText: next }).getByRole('button', { name: 'Send to' }).click(); await boss.locator('dialog').getByRole('button', { name: 'Support' }).waitFor(); await boss.shot('queue-send'); await boss.locator('dialog').getByRole('button', { name: 'Support' }).click();
    await boss.waitForFunction((x) => ![...document.querySelectorAll('tbody .step')].some((e) => e.closest('tr').textContent.includes(x)), next); ok(true, 'a caller moves to another queue');
    const me2 = await open('bilal'); await me2.go('/queue-control'); await me2.locator('.kpis').waitFor(); ok(true, 'the supervisor role sees queue control'); await ayesha.go('/queue-control'); await ayesha.waitForTimeout(500); ok(!ayesha.url().includes('queue-control'), 'an agent cannot open it');
  } finally {
    for (const c of (await api(boss, 'GET', '/floor')).calls) await api(boss, 'POST', `/calls/${c.id}/act`, { op: 'hangup' }).catch(() => 0);
    await api(boss, 'PATCH', `/r/numbers/${num.id}`, { dest_type: num.dest_type, dest_id: num.dest_id }); await api(boss, 'PATCH', `/r/queues/${q.id}`, { warn_waiting: 5 });
    await boss.waitForTimeout(700); await api(ayesha, 'POST', '/desk/state', { state: 'end_wrapup' }).catch(() => 0); await api(ayesha, 'POST', '/desk/state', { state: 'offline' }).catch(() => 0); await api(boss, 'PUT', '/queue-agents', { set: [{ queue_id: q.id, user_id: me, level, ...(level ? { signed_in: true } : {}) }] });
  }
  await done();
})().catch(async (e) => { console.log('FAIL', e.message.slice(0, 700)); console.log(require('./lib.cjs').errors.join('\n')); for (const [i, p] of require('./lib.cjs').pages.entries()) await p.shot('fail-' + i).catch(() => 0); process.exit(1); });
