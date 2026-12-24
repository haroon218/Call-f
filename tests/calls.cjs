// Two agents and a supervisor in three browsers, with real calls and real audio over WebRTC.
const { webPhones, open, api, callIn, sql, ok, done } = require('./lib.cjs');
const audio = (p) => p.evaluate(async () => { // is sound arriving?
  const pcs = window.__pcs ?? []; let n = 0; for (const c of pcs) for (const [, s] of await c.getStats()) if (s.type === 'inbound-rtp' && s.kind === 'audio') n += s.packetsReceived; return n; });
const hook = (p) => p.context().addInitScript(() => { const R = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); window.__pcs.push(this); } }; });
(async () => {
  const week = JSON.stringify(Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, [['00:00', '24:00']]])));
  sql(`UPDATE schedules SET weekly='${week}' WHERE company_id=1`);
  await webPhones(await open('admin')); const [bilal, ayesha, boss] = await Promise.all(['bilal', 'ayesha', 'admin'].map((w) => open(w)));
  for (const p of [bilal, ayesha]) await api(p, 'POST', '/desk/state', { state: 'offline' }); // whatever an earlier run left
  for (const p of [bilal, ayesha, boss]) { await hook(p); await p.goto(p.url().replace(/\/[^/]*$/, p === boss ? '/floor' : '/desk')); }
  const take = async (p) => { const b = p.getByRole('button', { name: 'Take calls' }); await p.waitForFunction(() => { const x = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Take calls'); return x && !x.disabled; }); await b.click(); };
  await take(bilal); await bilal.getByText('Ready for the next call').waitFor(); ok(true, 'browser phone registered, agent available');

  callIn('922135550100', 'press1', '923005550002');
  await bilal.getByRole('button', { name: 'Answer' }).waitFor({ timeout: 40000 }); await bilal.shot('call-ringing'); ok(true, 'call from the menu rings in the browser');
  await bilal.getByRole('button', { name: 'Answer' }).click(); await bilal.getByText('Talking', { exact: true }).waitFor();
  await bilal.waitForTimeout(2500); const n1 = await audio(bilal); ok(n1 > 50, 'sound arrives in the browser (' + n1 + ' packets)');
  await bilal.shot('call-talking');
  await boss.getByRole('button', { name: 'Listen' }).first().click(); await boss.getByText('You are listening').waitFor(); const t0 = Date.now(); let heard = 0; while (heard <= 30 && Date.now() - t0 < 6000) { await boss.waitForTimeout(100); heard = await audio(boss); } ok(heard > 30, `supervisor listens (sound after ${Date.now() - t0} ms)`); await boss.shot('floor-listening');
  await boss.locator('.mon').getByRole('button', { name: 'Join' }).click(); await boss.getByText('Everyone hears you').waitFor(); ok(true, 'supervisor joins');
  await boss.locator('.mon').getByRole('button', { name: 'Stop' }).click(); await boss.locator('.mon').waitFor({ state: 'detached' });

  await bilal.getByRole('button', { name: 'Hold', exact: true }).click(); await bilal.getByText('On hold', { exact: true }).waitFor(); await bilal.shot('call-hold');
  await bilal.getByRole('button', { name: 'Resume' }).click(); await bilal.getByText('Talking', { exact: true }).waitFor(); ok(true, 'hold and resume');
  await take(ayesha); await ayesha.getByText('Ready for the next call').waitFor();
  await bilal.keyboard.press('t'); const row = bilal.locator('sy-transfer li', { hasText: 'Ayesha' }); await row.waitFor(); await bilal.shot('call-transfer'); await row.getByRole('button', { name: 'Talk first' }).click();
  await ayesha.getByRole('button', { name: 'Answer' }).click(); await bilal.getByRole('button', { name: 'Hand over' }).waitFor(); await bilal.waitForFunction(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Hand over'); return b && !b.disabled; });
  await bilal.shot('call-consult'); await bilal.getByRole('button', { name: 'Hand over' }).click(); ok(true, 'warm transfer');
  await bilal.getByText('Wrap up:').waitFor(); await bilal.shot('call-wrapup');
  await bilal.locator('.outcomes').getByRole('button').first().click(); await bilal.getByPlaceholder('Notes').fill('Wants the blue sofa, sent to Ayesha'); await bilal.getByRole('button', { name: 'Save and finish' }).click(); await bilal.getByText('Ready for the next call').waitFor(); ok(true, 'outcome saved, available again');
  await ayesha.waitForTimeout(1200); ok((await audio(ayesha)) > 30, 'sound arrives at the second agent');
  await ayesha.keyboard.press('Shift+X'); await ayesha.getByText('Wrap up:').waitFor(); await ayesha.getByRole('button', { name: 'Save and finish' }).click();

  await bilal.locator('sy-dialer').getByPlaceholder('Name or number').fill('102'); await bilal.keyboard.press('Enter'); await ayesha.getByRole('button', { name: 'Answer' }).click(); await ayesha.getByText('Talking', { exact: true }).waitFor(); ok(true, 'colleague calls colleague'); await bilal.getByRole('button', { name: 'Hang up' }).click(); await ayesha.locator('.card').waitFor({ state: 'detached' });
  await done();
})().catch(async (e) => { console.log('FAIL', e.message.slice(0, 600)); const { errors } = require('./lib.cjs'); console.log(errors.join('\n')); process.exit(1); });
