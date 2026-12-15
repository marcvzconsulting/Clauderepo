const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const dir = require('./lib/paths').APP, out = require('./lib/paths').out('shots');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx); await fontroute.segoe(ctx);
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  const routes = (process.env.R || 'start,schepen,ga,dokken,afs,overig,bal,pl,kpi,kas,schip,kostenplaats,fte,afwijking,verkenner,scenario,trend,presentatie,export,ronde,proces,checks,status,log,beheer,begrippen,release,principes').split(',');
  await page.goto('file://' + dir + '/index.html#start');
  await page.waitForTimeout(300);
  for (const r of routes) {
    const n0 = errs.length;
    await page.evaluate(r => { location.hash = r; }, r);
    await page.waitForTimeout(250);
    const h1 = await page.$eval('#view h1', e => e.textContent).catch(() => '(geen h1)');
    console.log(r.padEnd(14), h1.slice(0, 60), errs.length > n0 ? ' FOUT: ' + errs.slice(n0).join(' | ').slice(0, 400) : '');
  }
  for (const [r, f] of []) {
    await page.evaluate(r => { location.hash = r; }, r); await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${f}.png`, fullPage: true });
  }
  
  
  console.log('fouten:', errs.length ? errs.join('\n') : 'geen');
  await browser.close();
})();
