// Draws a call flow with the mouse, tests it, publishes it and checks what the server stored.
const L = require('./lib.cjs');
(async () => {
  const p = await L.open('admin');
  const ok = (m, c) => L.ok(c, m); const wait = (n) => p.waitForTimeout(n);
  for (const f of (await L.api(p, 'GET', '/r/flows?size=200')).rows) if (f.name === 'Browser test') await L.api(p, 'DELETE', '/r/flows/' + f.id); // left by a run that was cut off
  await p.goto(L.URL + '/flows'); await p.click('text=New call flow'); await p.fill('input[placeholder^="For example"]', 'Browser test'); await p.click('.ms button:has-text("Empty")'); await p.click('button:has-text("Create")'); await p.waitForURL(/flows\/\d+/); await wait(500); const id = +p.url().split('/').pop();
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
  await p.click('button:has-text("Test")'); await wait(700); ok('test phone speaks', (await p.textContent('.chat')).includes('Press 1 for sales')); await p.click('.kp button:has-text("5")'); await wait(600); ok('test phone reaches the queue', (await p.textContent('.chat')).includes('Queue') && await p.locator('article.ran').count() === 3); await p.shot('b-test');
  await p.click('.side button[aria-label=Close]'); await p.click('button:has-text("Arrange")'); await wait(300); await p.click('button:has-text("Publish")'); await wait(1200); const f = await L.api(p, 'GET', '/r/flows/' + id); ok('published', f.version === 1 && f.up_to_date === true);
  // delete a step
  await p.click('[data-node=queue1] .h'); await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Delete'); await saved(); g = await G(); ok('step deleted with its wire', g.nodes.length === 2 && g.edges.length === 1);
  await p.click('text=Versions'); await wait(500); await p.click('text=Use this'); await saved(); g = await G(); ok('old version back', g.nodes.length === 3);
  await L.api(p, 'DELETE', '/r/flows/' + id); await L.done();
})().catch((e) => { console.log('FAIL', e.message.slice(0, 500)); process.exit(1); });
