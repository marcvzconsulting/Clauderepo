// Screenshots per route op 400, 720, 1100 en 1440 px: licht in het Nederlands, donker in het Engels.
// Gebruik: R=bal,kas node shot.js   (uitvoer in out/shots, of $BT_OUT/shots); W=1440 voor één breedte
const { chromium } = require('playwright'); const fontroute = require('./lib/fontroute'); const P = require('./lib/paths');
(async () => {
  const routes = (process.env.R || 'start').split(','), widths = (process.env.W || '400,720,1100,1440').split(',').map(Number), dir = P.out('shots');
  const b = await chromium.launch(), errs = [];
  for (const w of widths) for (const [scheme, lang] of [['light', 'nl'], ['dark', 'en']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme, deviceScaleFactor: 1 }); await fontroute(ctx); await fontroute.segoe(ctx);
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('s')) { localStorage.clear(); sessionStorage.setItem('s', 1); } localStorage.setItem('bt-lang', l); localStorage.setItem('bt-tour', 'x'); } catch (e) {} }, lang);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(`${w} ${scheme}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') errs.push(`${w} ${scheme}: ${m.text()}`); });
    await p.goto(P.url('#start')); await p.waitForTimeout(400);
    for (const r of routes) {
      await p.evaluate(r => { location.hash = r; }, r); await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/${r}-${w}-${scheme}.png`, fullPage: true });
    }
    await ctx.close();
  }
  console.log(`screenshots in ${dir}`); console.log('fouten:', errs.length ? errs.join('\n') : 'geen');
  await b.close();
})();
