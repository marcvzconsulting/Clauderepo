const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); sessionStorage.setItem('x', 1); } } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(require('./lib/paths').url('#dokken')); await p.waitForTimeout(300);
  console.log('banner vooraf:', !!(await p.$('#view .vgap')));
  const dc = p.locator('input.c[data-k="dk-6102:d"][data-m="5"]');
  await dc.click(); await dc.fill('6'); await dc.press('Enter'); await p.waitForTimeout(200);
  console.log('banner na wijzigen:', (await p.textContent('#view .vgap')).replace(/\s+/g, ' '));
  await p.screenshot({ path: require('./lib/paths').out('shots') + '/v6-dkgap.png' });
  await p.click('#view .vgap button.lnk'); await p.waitForTimeout(250);
  console.log('doorklik:', await p.textContent('h1'), '| schip-banner:', !!(await p.$('#view .vgap')));
  console.log('fouten', errs.filter(e => !e.includes("reading 'l'")));
  await b.close();
})();
