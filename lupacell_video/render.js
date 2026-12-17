// Renderiza a animação quadro a quadro (30 fps) seguindo o mapa de tempo da narração.
// Uso: node render.js <warp.json> <prefixo_saida>   -> <prefixo>_g0.mp4, _g1.mp4, ...
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
function warp(pts, t) { // tempo novo -> tempo original (linear entre âncoras)
  for (let i = 1; i < pts.length; i++) {
    const [oa, na] = pts[i - 1], [ob, nb] = pts[i];
    if (t <= nb || i === pts.length - 1) return oa + (ob - oa) * Math.min(1, Math.max(0, (t - na) / ((nb - na) || 1)));
  }
}
(async () => {
  const [wfile, prefix] = process.argv.slice(2);
  const W = JSON.parse(fs.readFileSync(wfile, 'utf8'));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.resolve(__dirname, 'index.html'));
  await p.evaluate(() => document.fonts.ready);
  const FPS = 30;
  for (const [gi, g] of W.groups.entries()) {
    const N = Math.round(g.dur * FPS);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), `${prefix}_g${gi}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < N; i++) {
      await p.evaluate(t => render(t), warp(g.pts, i / FPS));
      const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
    console.log(`grupo ${gi}: ${N} quadros`);
  }
  await b.close();
})();
