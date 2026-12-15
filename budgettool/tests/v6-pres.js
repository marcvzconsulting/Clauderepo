const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); sessionStorage.setItem('x', 1); } } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(require('./lib/paths').url('#presentatie')); await p.waitForTimeout(500);
  const t = await p.textContent('main');
  console.log('undefined:', t.includes('undefined'), '| NaN:', t.includes('NaN'), '| Vlootresultaat:', /lootresultaat/.test(t), '| Overige … schepen:', (t.match(/Overige \d+ schepen/) || [''])[0]);
  const sl = await p.$$('main svg');
  console.log('svg-dia’s:', sl.length);
  const h = await p.$('text=Afwijking trading result per schip');
  console.log('vloot-dia aanwezig:', !!h);
  await p.locator('main').getByText('Vloot', { exact: true }).first().click(); await p.waitForTimeout(300); const t2 = await p.textContent('main'); console.log('Overige … schepen na klik:', (t2.match(/Overige \d+ schepen/) || [''])[0], '| oud:', /lootresultaat/.test(t2)); await p.screenshot({ path: require('./lib/paths').out('shots') + '/v6-pres.png', clip: { x: 620, y: 240, width: 820, height: 560 } });
  console.log('fouten', errs.filter(e => !e.includes("reading 'l'")));
  await b.close();
})();
