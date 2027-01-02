// A ticket made in the Inbox keeps the chat, a ticket made at a call keeps the call, and both show it.
// Usage: node tests/fromchat.cjs [chat call rights]
const L = require('./lib.cjs'), { sql, api } = L, ok = (what, yes) => L.ok(!!yes, what), X = Date.now().toString(36), T = {};
const near = async (a, f, n = 40) => { for (let i = 0; i < n; i++) { if (await f().catch(() => 0)) return true; await a.waitForTimeout(150); } return false; };
const conv = () => +sql("SELECT v.id FROM conversations v JOIN meta_accounts a ON a.id=v.account_id WHERE v.company_id=1 AND v.kind='dm' AND a.channel='whatsapp' AND v.contact_id IS NOT NULL AND EXISTS(SELECT 1 FROM messages m WHERE m.conversation_id=v.id AND m.direction='in') ORDER BY v.id LIMIT 1");
T.chat = async () => {
  const v = conv(), k = sql(`SELECT contact_id FROM conversations WHERE id=${v}`), a = await L.open('ayesha', { scale: 2 }); await a.goto(L.URL + '/inbox?open=' + v); await a.getByRole('button', { name: 'Make a ticket' }).click();
  const d = a.locator('sy-new-ticket'); ok('it says that the chat stays with it', (await d.innerText()).includes('keeps the chat')); await d.locator('input[name=s]').fill('Lamp flickers ' + X); await a.shot('101-new'); await d.getByRole('button', { name: 'Open ticket' }).click();
  const row = a.locator('.ctx', { hasText: 'Lamp flickers ' + X }); ok('the chat shows its ticket', await near(a, () => row.count())); await a.shot('101-chat'); const t = sql(`SELECT id||' '||contact_id||' '||source||' '||conversation_id FROM tickets WHERE subject='Lamp flickers ${X}'`).split(' '); ok('with the contact and the chat: ' + t, t[1] === k && t[2] === 'chat' && +t[3] === v);
  await row.getByRole('link').click(); await a.waitForURL(/tickets\//); ok('the ticket shows what was written', await near(a, async () => (await a.getByRole('link', { name: 'Open the chat' }).count()) === 1 && (await a.locator('.one').count()) > 0)); await a.shot('101-ticket');
  await a.getByRole('link', { name: 'Open the chat' }).click(); ok('and leads back', await near(a, async () => a.url().includes('/inbox') && (await row.count()) === 1));
  await a.locator('sy-person .next').getByRole('button', { name: 'Ticket' }).click(); ok('the button beside the contact keeps the chat too', (await d.innerText()).includes('keeps the chat')); await a.setViewportSize({ width: 390, height: 844 }); ok('fits a phone', await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await a.close();
};
T.call = async () => {
  const n = +sql("SELECT id FROM calls WHERE company_id=1 AND contact_id IS NOT NULL AND direction='inbound' AND talk_seconds>30 ORDER BY id DESC LIMIT 1"), a = await L.open('admin'); await a.goto(L.URL + '/contacts/' + sql(`SELECT contact_id FROM calls WHERE id=${n}`));
  await a.locator('sy-person li.go', { has: a.locator('[data-t=call]') }).first().click(); const c = a.locator('sy-call-detail'); await c.getByRole('button', { name: 'Ticket' }).click(); const d = a.locator('sy-new-ticket'); ok('it says that the call stays with it', (await d.innerText()).includes('keeps the call')); await d.locator('input[name=s]').fill('From a call ' + X); await d.getByRole('button', { name: 'Open ticket' }).click(); await a.waitForURL(/tickets\/\d+/);
  ok('the ticket shows the call', await near(a, async () => (await a.getByRole('link', { name: 'Open the call' }).count()) === 1)); await a.shot('101-call'); ok('it came by a call', sql(`SELECT source||(call_id IS NOT NULL) FROM tickets WHERE subject='From a call ${X}'`) === 'calltrue'); await a.getByRole('link', { name: 'Open the call' }).click(); await a.waitForURL(/calls\/\d+/); ok('and leads to it', true); await a.close();
};
T.rights = async () => {
  const other = +sql("SELECT id FROM calls WHERE company_id=1 AND agent_id IS NOT NULL AND agent_id<>(SELECT id FROM users WHERE email='zara@northwind.test') LIMIT 1"), z = await L.open('zara'), no = (e) => String(e.message);
  ok('nobody links the call of a colleague without the right', (await api(z, 'POST', '/tickets/new', { subject: 'Not mine ' + X, call_id: other }).catch(no)).includes('403')); ok('or a call that does not exist', (await api(z, 'POST', '/tickets/new', { subject: 'Not mine ' + X, call_id: 999999999 }).catch(no)).includes('400')); ok('nothing was opened', sql(`SELECT count(*) FROM tickets WHERE subject='Not mine ${X}'`) === '0'); await z.close();
};
(async () => {
  for (const n of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(T)) try { await T[n](); } catch (e) { ok(n + ' ran to the end', false); console.log(e.stack.slice(0, 900)); }
  L.errors.splice(0, L.errors.length, ...L.errors.filter((e) => !/\b40[03]\b/.test(e))); ok('no errors in the browser', !L.errors.length); await L.done();
})();
