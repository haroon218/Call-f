// Draws a call flow with the mouse, tests it, publishes it and checks what the server stored.
const L = require('./lib.cjs');
(async () => {
  const p = await L.open('admin');
  const ok = (m, c) => L.ok(c, m); const wait = (n) => p.waitForTimeout(n);
  for (const f of (await L.api(p, 'GET', '/r/flows?size=200')).rows) if (f.name === 'Browser test') await L.api(p, 'DELETE', '/r/flows/' + f.id); // left by a run that was cut off
  await p.goto(L.URL + '/flows'); await p.click('text=New call flow'); await p.click('.ms button:has-text("Empty")'); await p.fill('input[placeholder^="For example"]', 'Browser test'); await p.click('button:has-text("Create")'); await p.waitForURL(/flows\/\d+/); await wait(500); const id = +p.url().split('/').pop();
  const G = async () => (await L.api(p, 'GET', '/r/flows/' + id)).draft; const saved = () => wait(1100);
  // plus on a free port, then type and enter
  await p.click('[data-node=start] .port'); await p.fill('.add input', 'key'); await p.keyboard.press('Enter'); await wait(300);
  ok('menu added from the port', await p.locator('[data-node=menu1]').count() === 1);
  await p.fill('.side textarea', 'Press 1 for sales'); await p.locator('.side sy-rows input').first().fill('Sales'); await saved();
  let g = await G(); ok('saved by itself', g.nodes.length === 2 && g.edges.length === 1 && g.nodes[1].data.text === 'Press 1 for sales' && g.nodes[1].data.options[0].label === 'Sales');
  // drag from the palette
  await p.click('button[aria-label="Zoom out"]'); await p.click('button[aria-label="Zoom out"]'); await wait(100);
  const q = await p.locator('.pal button:has-text("Queue")').boundingBox(), c = await p.locator('.canvas').boundingBox();
  await p.mouse.move(q.x + 30, q.y + 15); await p.mouse.down(); await p.mouse.move(c.x + 400, c.y + 90, { steps: 6 }); await p.mouse.up(); await wait(200); ok('dragged from the list', await p.locator('[data-node=queue1]').count() === 1);
  await p.click('.zoom .num'); await wait(150);
  // draw a wire
  const a = await p.locator('[data-node=menu1] [data-port="key:1"]').boundingBox(), t = await p.locator('[data-node=queue1] .h').boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(t.x + 60, t.y + 15, { steps: 8 }); await p.mouse.up(); await saved(); g = await G(); ok('wire drawn', g.edges.some((e) => e.from === 'menu1' && e.port === 'key:1' && e.to === 'queue1'));
  // changing the key keeps the wire, moving keeps others
  await p.click('[data-node=menu1] .h'); await p.locator('.side sy-rows select').first().selectOption('5'); await saved(); g = await G(); ok('wire follows its key', g.edges.some((e) => e.port === 'key:5' && e.to === 'queue1'));
  await p.locator('.title').evaluate((e) => e.blur()); await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Control+z'); await saved(); g = await G(); ok('undo', g.edges.some((e) => e.port === 'key:1')); await p.keyboard.press('Control+y'); await saved(); g = await G(); ok('redo', g.edges.some((e) => e.port === 'key:5'));
  // publish must refuse a queue without a queue
  await p.click('button:has-text("Publish")'); await wait(900); await p.shot('b-pub'); ok('refuses unfinished steps', await p.locator('.warn').count() === 2 && (await p.textContent('.side .note.bad')).includes('Key 2 leads nowhere'));
  await p.locator('.side sy-rows button[aria-label^=Remove], .side sy-rows .icon').last().click(); await wait(200); await p.click('[data-node=queue1] .h');
  await p.locator('.side sy-pick input').first().click(); await wait(400); await p.keyboard.type('Sal'); await wait(500); await p.locator('.side sy-pick [role=option]').first().click(); await saved(); g = await G(); ok('queue chosen', g.nodes.find((n) => n.id === 'queue1').data.queue_id > 0);
  // test phone
  await p.click('header button:has-text("Test")'); await wait(700); ok('test phone speaks', (await p.textContent('.chat')).includes('Press 1 for sales')); await p.click('.kp button:has-text("5")'); await wait(600); ok('test phone reaches the queue', (await p.textContent('.ask')).includes('Queue') && await p.locator('article.ran').count() === 3); await p.shot('b-test');
  await p.click('.side button[aria-label=Close]'); await p.click('button:has-text("Arrange")'); await wait(300); await p.click('button:has-text("Publish")'); await wait(1200); const f = await L.api(p, 'GET', '/r/flows/' + id); ok('published', f.version === 1 && f.up_to_date === true);
  // delete a step
  await p.click('[data-node=queue1] .h'); await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Delete'); await saved(); g = await G(); ok('step deleted with its wire', g.nodes.length === 2 && g.edges.length === 1);
  await p.click('text=Versions'); await wait(500); await p.click('text=Use this'); await saved(); g = await G(); ok('old version back', g.nodes.length === 3);
  await L.api(p, 'DELETE', '/r/flows/' + id);

  // every step opens its settings without an error, and every value can be seen
  const specs = (await L.api(p, 'GET', '/schema')).flow_nodes.filter((x) => x.type !== 'start' && !x.off), all = { nodes: [{ id: 'start', type: 'start', x: 0, y: 0 }, ...specs.map((x, i) => ({ id: x.type + '1', type: x.type, x: 300 + 260 * (i % 6), y: 260 * Math.floor(i / 6), data: {} }))], edges: [] };
  const big = (await L.api(p, 'POST', '/r/flows', { name: 'Browser test', draft: all })).id; await p.goto(L.URL + '/flows/' + big); await wait(900);
  for (const x of specs) { await p.locator(`[data-node=${x.type}1]`).focus(); await wait(60); if (!(await p.locator('.side h2').textContent()).includes(x.label)) ok('settings of ' + x.type, false); }
  ok(specs.length + ' kinds of steps have settings', specs.length >= 30 && !L.errors.length);
  // several comparisons, an answer by voice, an action, a field of the contact
  await p.locator('[data-node=condition1]').focus(); await p.fill('.side [aria-label="Value to compare"]', 'tags'); await p.click('.side button:has-text("Add comparison")'); await p.locator('.side [aria-label="Value to compare"]').nth(1).fill('score'); await p.locator('.side [aria-label="Compare with"]').nth(1).fill('80'); await p.click('.side button:has-text("One is enough")');
  await p.locator('[data-node=crm1]').focus(); await p.locator('.side sy-action select').first().selectOption('add_tag'); await p.fill('.side sy-action [aria-label=Text]', 'from-flow');
  await p.locator('[data-node=listen1]').focus(); await p.click('.side button:has-text("Add answer")'); await p.locator('.side sy-rows input').first().fill('Sales'); await p.locator('.side sy-rows .bl').first().fill('buy');
  await p.locator('[data-node=say1]').focus(); await p.locator('.side [aria-label="How to say it"]').selectOption('digits'); await p.locator('.side [aria-label="Insert a value"]').selectOption('caller'); await saved();
  let b = (await L.api(p, 'GET', '/r/flows/' + big)).draft, N = (t) => b.nodes.find((x) => x.id === t + '1').data;
  ok('settings are stored', N('condition').any && N('condition').more[0].var === 'score' && N('condition').more[0].value === '80' && N('crm').action.text === 'from-flow' && N('listen').options[0].say === 'buy' && N('say').text === '{{caller | digits}}');

  // about, copy, file and back
  await p.click('[aria-label="About this call flow"]'); await p.locator('.side h2', { hasText: 'About this call flow' }).waitFor(); await p.fill('.side textarea', 'For the test'); await p.locator('.side textarea').blur(); await wait(300);
  const [down] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Save as a file")')]); const path = await down.path(); ok('saved as a file', down.suggestedFilename() === 'browser-test.callflow.json');
  await p.click('button:has-text("Make a copy")'); await p.waitForURL((u) => !u.pathname.endsWith('/' + big)); await wait(600); const twin = +p.url().split('/').pop(), tw = await L.api(p, 'GET', '/r/flows/' + twin); ok('copy ' + JSON.stringify([tw.name, tw.description, tw.draft.nodes.length]), tw.name === 'Copy of Browser test' && tw.description === 'For the test' && tw.draft.nodes.length === all.nodes.length); await L.api(p, 'DELETE', '/r/flows/' + twin);
  await L.api(p, 'DELETE', '/r/flows/' + big); await p.goto(L.URL + '/flows'); await wait(500); await p.setInputFiles('input[type=file]', path); await p.waitForURL(/flows\/\d+/); await wait(500); const back = +p.url().split('/').pop(); ok('read from the file', (await L.api(p, 'GET', '/r/flows/' + back)).draft.nodes.length === all.nodes.length); await L.api(p, 'DELETE', '/r/flows/' + back);
  await p.goto(L.URL + '/flows'); await wait(400); await p.setInputFiles('input[type=file]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForSelector('text=This file is not a call flow.'); ok('a wrong file is refused', p.url().endsWith('/flows'));

  // every example works once what it asks for is chosen; the two with an AI need an assistant for the phone
  const ai = await L.api(p, 'POST', '/r/phone_agents', { name: 'Flow test ' + Date.now().toString(36), number: '7' + String(Date.now()).slice(-4), enabled: true });
  await p.click('text=New call flow'); await wait(300); const names = await p.locator('.ms b').allTextContents(); ok(names.length + ' examples', names.length >= 17); await p.keyboard.press('Escape');
  const some = async (r) => (await L.api(p, 'GET', '/lookup/' + r))[0]?.id; const kept = [];
  for (const n of names.slice(1)) {
    await p.goto(L.URL + '/flows'); await p.click('text=New call flow'); await p.locator('.ms button').filter({ has: p.locator('b', { hasText: new RegExp('^' + n + '$') }) }).click(); await p.waitForSelector('#nf'); await wait(250);
    for (const i of await p.locator('#nf sy-pick input').all()) if (!(await i.inputValue())) { await i.click(); await p.locator('#nf [role=option]').first().click({ timeout: 3000 }).catch(() => 0); }
    await p.fill('#nf input[name=name]', 'Browser test'); await p.click('button:has-text("Create")'); await p.waitForURL(/flows\/\d+/); const x = +p.url().split('/').pop(), f = await L.api(p, 'GET', '/r/flows/' + x), c = await L.api(p, 'POST', '/flows/check', f.draft); kept.push(x);
    if (c.problems.length) ok('example ' + n + ': ' + JSON.stringify(c.problems), false);
  }
  ok('all examples are ready to publish', kept.length === names.length - 1); for (const x of kept) await L.api(p, 'DELETE', '/r/flows/' + x); await L.api(p, 'DELETE', '/r/phone_agents/' + ai.id);

  // a test call that is kept and guards the flow
  await p.goto(L.URL + '/flows'); await p.click('text=New call flow'); await p.click('.ms button:has-text("Reception")'); await wait(600); await p.fill('#nf input[name=name]', 'Browser test'); await p.click('button:has-text("Create")'); await p.waitForURL(/flows\/\d+/); await wait(900); const r = +p.url().split('/').pop();
  await p.click('header button:has-text("Test")'); await wait(500); await p.click('.who summary'); await p.locator('.who [aria-label=When]').selectOption('closed'); await wait(500); ok('closed: the mailbox', (await p.textContent('.chat')).includes('leave a message'));
  await p.locator('.who [aria-label=When]').selectOption('open'); await wait(500); await p.click('.kp button:has-text("1")'); await wait(400); ok('asks how the queue ends', (await p.textContent('.ask')).includes('What happens at “Sales”')); await p.click('.ways button:has-text("in time")'); await wait(500); await p.shot('b-try');
  await p.fill('[aria-label="Name of the test"]', 'Sales, nobody free'); await p.click('.kept button:has-text("Keep")'); await p.waitForSelector('.kept .t'); await p.click('button:has-text("Run all")'); await p.waitForSelector('.kept .tag.free'); ok('kept and as before', true);
  await p.click('button:has-text("One step back")'); await wait(400); await p.click('button:has-text("The caller hangs up")'); await wait(400); ok('hanging up ends it', (await p.textContent('.chat')).includes('The caller hangs up.'));
  await p.click('header button:has-text("Publish")'); await wait(900); ok('published with the test', (await L.api(p, 'GET', '/r/flows/' + r)).version === 1);
  const d = (await L.api(p, 'GET', '/r/flows/' + r)).draft; d.edges = d.edges.filter((x) => !(x.from === 'q1' && x.port === 'timeout')); await L.api(p, 'PATCH', '/r/flows/' + r, { draft: d }); await p.reload(); await wait(1000);
  await p.click('header button:has-text("Publish")'); await p.waitForSelector('dialog[open]'); await p.shot('b-guard'); ok('says which test changed', (await p.textContent('dialog[open]')).includes('Sales, nobody free')); await p.click('dialog[open] button:has-text("Publish anyway")'); await wait(900); ok('published anyway', (await L.api(p, 'GET', '/r/flows/' + r)).version === 2);
  await p.click('header button:has-text("Traffic")'); await p.waitForSelector('.traffic'); ok('traffic', (await p.textContent('.traffic')).includes('0 calls'));
  await L.api(p, 'DELETE', '/r/flows/' + r); await L.done();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 500)); process.exit(1); });
