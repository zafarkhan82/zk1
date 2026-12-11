// Erzeugt public/leseprobe.pdf aus quellen/leseprobe.html (benötigt Playwright + Chromium).
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'leseprobe.html'));
  await p.pdf({ path: path.join(__dirname, '..', 'public', 'leseprobe.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
