// Draws the pictures of the app from the sign: node tests/icons.cjs
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const line = (c) => `<path d="M6 11h7l6 10h7M6 21h5m10-10h5" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
const all = { 'app-192': [192, `<rect width="32" height="32" rx="7" fill="#1f4fd1"/>${line('#fff')}`], 'app-512': [512, `<rect width="32" height="32" rx="7" fill="#1f4fd1"/>${line('#fff')}`], 'app-mask': [512, `<rect width="32" height="32" fill="#1f4fd1"/><g transform="translate(16 16) scale(.72) translate(-16 -16)">${line('#fff')}</g>`], badge: [96, line('#fff')] };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [n, [s, x]] of Object.entries(all)) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>*{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${s}" height="${s}">${x}</svg>`); fs.writeFileSync(path.join(__dirname, '../public/icons', n + '.png'), await p.screenshot({ omitBackground: true })); }
  await b.close();
})();
