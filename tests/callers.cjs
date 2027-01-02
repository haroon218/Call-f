// Numbers that call: the list, one number, resting by hand, its own limit, using another number everywhere, the rules, the report, the phone size.
// Usage: node tests/callers.cjs [case ...]
const L = require('./lib.cjs'), { sql, api } = L, ok = (what, yes) => L.ok(yes, what);
const T = {}, U = String(Date.now()).slice(-5), A = '92213' + U + '1', B = '92213' + U + '2', C = '92213' + U + '3'; const scale = +(process.env.SCALE || 1);
const near = async (a, f, n = 50) => { for (let i = 0; i < n; i++) { if (await Promise.resolve(f()).catch(() => 0)) return true; await a.waitForTimeout(150); } return false; };
const world = () => {
  clear(); const trunk = sql("SELECT id FROM trunks WHERE company_id=1 AND name='Test carrier'"), q = sql('SELECT id FROM queues WHERE company_id=1 ORDER BY id LIMIT 1');
  sql(`INSERT INTO numbers(company_id,trunk_id,number,label,dest_type,dest_id,created_at) SELECT 1,${trunk},x.n,x.l,'queue',${q},now()-interval '40 days' FROM (VALUES('${A}','Lahore sales'),('${B}','Karachi sales'),('${C}','Spring offer')) x(n,l)`);
  const calls = (n, good, bad, days, spread) => sql(`INSERT INTO calls(company_id,direction,source,from_number,to_number,status,result,started_at,answered_at,ended_at,notes) SELECT 1,'outbound','campaign','${n}','92300'||lpad(g::text,7,'0'),'ended',CASE WHEN g<=${good} THEN 'answered' ELSE 'no_answer' END,at,CASE WHEN g<=${good} THEN at END,at+interval '40 seconds','TC' FROM (SELECT g,now()-interval '${days} days'-((g*7919)%${spread * 1440})*interval '1 minute' AS at FROM generate_series(1,${good + bad}) g) x`);
  calls(A, 130, 190, 8, 26); calls(A, 22, 160, 0.3, 6); calls(B, 120, 150, 0.3, 30); calls(C, 60, 90, 0.3, 30);
};
const clear = () => { sql("DELETE FROM calls WHERE notes='TC'; DELETE FROM campaigns WHERE name LIKE 'TC %'; DELETE FROM caller_rests WHERE number IN (SELECT number FROM caller_states s WHERE number ~ '^92213[0-9]{6}$'); DELETE FROM caller_states WHERE number ~ '^92213[0-9]{6}$'; DELETE FROM numbers WHERE company_id=1 AND number ~ '^92213[0-9]{6}$'"); };

T.list = async () => {
  world(); const a = await L.open('admin', { scale }); const q = +sql('SELECT id FROM queues WHERE company_id=1 ORDER BY id LIMIT 1'); await api(a, 'POST', '/r/campaigns', { name: 'TC Lahore offer', mode: 'power', queue_id: q, caller_id: A });
  await api(a, 'PUT', '/caller-rules', { enabled: true, days: 7, min_calls: 50, low: 10, fall: 40, short: 50, rest_days: 7, longer: true, day_calls: 0, warm: true, warm_calls: 30, none: 'go' });
  await a.go('/caller-numbers'); const row = (n) => a.locator('tbody tr', { hasText: n }).first(); await row(A).waitFor(); ok('the tired number rests by itself', await near(a, async () => (await row(A).innerText()).includes('Rests')));
  ok('the others call', (await row(B).innerText()).includes('Calls') && (await row(A).innerText()).includes('TC Lahore offer')); await a.waitForTimeout(300); await a.shot('ca-list');
  await row(A).click(); const d = a.locator('dialog[open]'); await d.getByText('Answered calls fell from').waitFor(); ok('why it rests, and who calls instead', /\+\d+ calls instead/.test(await d.innerText())); await a.waitForTimeout(500); await a.shot('ca-one');
  await d.getByLabel('Another number').selectOption(B); await d.getByRole('button', { name: 'Change everywhere' }).click(); await a.locator('sy-messages dialog').getByRole('button', { name: 'Change everywhere' }).click(); ok('the campaign uses the other number now', await near(a, () => sql("SELECT caller_id FROM campaigns WHERE name='TC Lahore offer'") === B));
  await d.getByRole('button', { name: 'Let it call again' }).click(); ok('it calls again, slowly at first', await near(a, async () => (await d.innerText()).includes('Starts slowly')));
  await a.go('/caller-numbers?n=' + C); await d.getByRole('button', { name: 'Let it rest', exact: true }).first().click(); await d.getByLabel('For how many days').fill('3'); await d.getByRole('button', { name: 'Let it rest' }).last().click(); ok('a rest by hand names the person', await near(a, async () => (await d.innerText()).includes('Sana Malik let it rest')));
  await d.getByRole('button', { name: 'Let it call again' }).click(); await d.getByLabel('Most calls a day').fill('80'); await d.getByRole('button', { name: 'Save', exact: true }).click(); ok('a limit of its own', await near(a, () => sql(`SELECT day_calls FROM caller_states WHERE number='${C}'`) === '80'));
};
T.rules = async () => {
  const a = await L.open('admin', { scale }); const old = await api(a, 'GET', '/caller-rules'); await a.go('/caller-rules'); const m = a.locator('.page'); await m.getByLabel('How long (days)').waitFor();
  if (!old.enabled) await m.getByRole('switch', { name: 'Let tired numbers rest' }).click();
  await m.getByLabel('How long (days)').fill('0'); await m.getByRole('button', { name: 'Save' }).click(); ok('a wrong number is marked at its field', await near(a, async () => (await m.getByRole('alert').innerText()).includes('from 1 to 90'))); L.errors.length = 0;
  await m.getByLabel('How long (days)').fill('5'); await m.getByLabel('Most calls a day with one number').fill('150'); await m.getByLabel('When no number is left').selectOption('wait'); await m.getByRole('button', { name: 'Save' }).click();
  ok('saved', await near(a, async () => { const r = await api(a, 'GET', '/caller-rules'); return r.rest_days === 5 && r.day_calls === 150 && r.none === 'wait'; })); await a.waitForTimeout(200); await a.shot('ca-rules'); await api(a, 'PUT', '/caller-rules', old);
};
T.report = async () => { const a = await L.open('admin', { scale }); if (!+sql(`SELECT count(*) FROM caller_rests WHERE began_at>now()-interval '5 days'`)) world(); await a.go('/reports/callers'); await a.getByText('Numbers that rested').waitFor(); ok('the report shows the rests', true); await a.shot('ca-report'); await a.getByText('Alert rules').count(); };
T.people = async () => {
  world(); const s = await L.open('bilal'); await s.go('/caller-numbers'); await s.locator('.tiles').waitFor(); await s.locator('tbody tr').first().click(); const d = s.locator('dialog[open]'); await d.locator('h3').first().waitFor(); ok('a supervisor sees it, and changes nothing', await d.getByRole('button', { name: /rest|call again|Save/ }).count() === 0); await s.go('/caller-rules'); ok('nor the rules', await s.getByLabel('How long (days)').isDisabled() && await s.getByRole('button', { name: 'Save' }).count() === 0);
  const b = await L.open('admin@bluebird.test'); ok('without a dialer there is no such page', !(await b.locator('nav').first().innerText()).includes('Numbers that call'));
};
T.small = async () => { world(); const a = await L.open('admin', { w: 390, h: 844 }); for (const p of ['/caller-numbers', '/caller-numbers?n=' + A, '/caller-rules', '/reports/callers']) { await a.go(p); await a.waitForTimeout(700); ok(p.replace(/\d{6,}/, 'number') + ' fits on a phone', await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await a.shot('ca-small' + p.replace(/\W/g, '-').slice(0, 20)); } };
T.dark = async () => { const a = await L.open('admin', { theme: 'dark' }); await a.go('/caller-numbers'); await a.waitForTimeout(700); await a.shot('ca-dark'); ok('dark', true); };

(async () => { for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(T)) { console.log(n); await T[n](); } clear(); await L.done(); })().catch(async (e) => { console.log('FAIL', e.message.slice(0, 900), L.errors.slice(0, 3), (L.refused ?? []).slice(-2)); await Promise.all(L.pages.map((p, i) => p.shot('ca-fail' + i).catch(() => 0))); process.exit(1); });
