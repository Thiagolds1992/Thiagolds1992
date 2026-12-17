// Uso: node snap.js <saida_dir> <hash: full|short> t1 t2 ...  -> PNGs de conferência
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [out, mode, ...ts] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, 'index.html') + (mode === 'short' ? '#short' : ''));
  await p.evaluate(() => document.fonts.ready);
  for (const t of ts) {
    await p.evaluate(t => render(t), +t);
    await p.screenshot({ path: `${out}/t${t}.png` });
  }
  await b.close();
})();
