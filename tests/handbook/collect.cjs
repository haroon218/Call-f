// Walks through every page of the panel and writes down what is on it, with a picture: the raw material of the handbook.
// OUT=dir node tests/handbook/collect.cjs [admin|super] [path…]
const L = require('../lib.cjs'), fs = require('fs'), path = require('path');
const [who = 'admin', ...only] = process.argv.slice(2), OUT = process.env.OUT || path.resolve(__dirname, '../../../call-b/run/handbook'), LANES = +(process.env.LANES || 3); fs.mkdirSync(OUT + '/img', { recursive: true });
const file = `${OUT}/${who}.json`, all = only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
const slug = (p) => (who === 'super' ? 's' : 'p') + p.replace(/\W+/g, '-');
/** Everything that a reader sees on the page, in words. */
const read = () => {
  const t = (e) => (e?.innerText ?? '').replace(/\s+/g, ' ').trim(), seen = (e) => e.offsetWidth > 0 && e.offsetHeight > 0, all = (s, r = document) => [...r.querySelectorAll(s)].filter(seen);
  const uniq = (l) => [...new Set(l.filter(Boolean))], root = document.querySelector('.page') ?? document.querySelector('main') ?? document.body;
  return { title: t(root.querySelector('h1')), intro: t(root.querySelector('.head p')), buttons: uniq(all('.head button,.head a.btn,.tools button,.tools a.btn,button.main', root).map((b) => t(b) || b.getAttribute('aria-label') || '')).filter((x) => x.length < 40),
    cols: uniq(all('th', root).map(t)).slice(0, 24), parts: uniq(all('h2,h3', root).map(t)).filter((x) => x.length < 60).slice(0, 24), fields: uniq(all('label.field > span:first-child', root).map(t)).slice(0, 40), switches: uniq(all('[role=switch]', root).map((s) => s.getAttribute('aria-label') || t(s.closest('label,li,.row,.set')) || '')).filter((x) => x.length < 90).slice(0, 24) };
};
const form = () => {
  const d = [...document.querySelectorAll('dialog[open]')].pop(); if (!d) return null; const t = (e) => (e?.innerText ?? '').replace(/\s+/g, ' ').trim();
  return { title: t(d.querySelector('h2,h1,header b')), fields: [...d.querySelectorAll('sy-field, label.field, div.field')].filter((f) => f.offsetHeight > 0 || f.children[0]?.offsetHeight > 0).map((f) => { const s = f.querySelector('select'), l = f.querySelector('.label') ?? f.querySelector(':scope > span') ?? f.querySelector('label'); return { label: t(l).replace(/ \(required\)$/, ''), need: /\(required\)/.test(t(l)), help: t(f.querySelector('.help')), options: s ? [...s.options].map((o) => o.text.trim()).filter(Boolean).slice(0, 16) : [] }; }).filter((f) => f.label && f.label.length < 80), parts: [...d.querySelectorAll('h3,legend')].map(t).filter(Boolean) };
};
/** The pages of the platform stand in the shell. */
const platform = () => { const src = fs.readFileSync(path.resolve(__dirname, '../../src/app/shell.ts'), 'utf8'); return [...src.matchAll(/\.\.\.m\('([^']+)', (\[\[.*?\]\])\)/g)].flatMap(([, part, l]) => [...l.matchAll(/\['([^']+)', '([^']+)', '([^']+)', '(\/[^']*)'/g)].map(([, key, label, icon, path]) => ({ key, label, icon, path, group: 'Platform', part }))); };
(async () => {
  const mail = who === 'super' ? 'super@switchyard.test' : who; const first = await L.open(mail, { scale: 1.5 }); await first.waitForTimeout(2500);
  const groups = who === 'super' ? platform() : (await L.api(first, 'GET', '/me')).menu;
  const list = groups.filter((m) => !only.length || only.includes(m.path)); console.log(list.length + ' pages'); let i = 0;
  const work = async (p) => { for (let m; (m = list[i++]); ) { try {
    await p.go(m.path); await p.waitForFunction((x) => location.pathname === x, m.path).catch(() => 0); await p.waitForTimeout(500); await p.waitForLoadState('networkidle', { timeout: 1200 }).catch(() => 0); await p.locator('h1').first().waitFor({ timeout: 7000 }).catch(() => 0); await p.waitForTimeout(700);
    const o = { ...m, ...(await p.evaluate(read)), shot: slug(m.path) + '.jpg' }; await p.screenshot({ path: `${OUT}/img/${o.shot}`, type: 'jpeg', quality: 74 });
    // The form behind the button that adds something. Nothing is saved.
    const add = p.locator('.page .head button.main, .page button.main').filter({ hasText: /^\s*(Add|New|Write|Plan|Create|Invite|Block|Make|Bring|Connect|Give)\b/ }).first();
    if (await add.isVisible().catch(() => false) && await add.isEnabled().catch(() => false)) { const at = p.url(); await add.click({ timeout: 3000 }).catch(() => 0); await p.waitForTimeout(700); o.form = await p.evaluate(form); if (o.form) { o.form.shot = slug(m.path) + '-new.jpg'; await p.locator('dialog[open]').last().screenshot({ path: `${OUT}/img/${o.form.shot}`, type: 'jpeg', quality: 74 }).catch(() => p.screenshot({ path: `${OUT}/img/${o.form.shot}`, type: 'jpeg', quality: 74 })); await p.keyboard.press('Escape'); await p.waitForTimeout(250); } if (p.url() !== at) { o.opens = new URL(p.url()).pathname; o.next = await p.evaluate(read); o.next.shot = slug(m.path) + '-new.jpg'; await p.screenshot({ path: `${OUT}/img/${o.next.shot}`, type: 'jpeg', quality: 74 }); } if (await p.locator('dialog[open]').count()) await p.goto(L.URL + m.path); }
    if (!o.title) console.log('no title: ' + m.path); all[m.path] = o;
  } catch (e) { console.log('FAIL ' + m.path + ' ' + e.message.slice(0, 200)); await p.goto(L.URL + '/').catch(() => 0); } } };
  const more = await Promise.all(Array.from({ length: Math.min(LANES, list.length) - 1 }, () => L.open(mail, { scale: 1.5 }))); await Promise.all([first, ...more].map(work));
  fs.writeFileSync(file, JSON.stringify(all, null, 1)); console.log(Object.keys(all).length + ' pages written, ' + Object.values(all).filter((x) => x.form || x.next).length + ' with a form'); L.done();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
