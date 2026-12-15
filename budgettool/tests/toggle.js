const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'nl-NL' }); await fontroute(ctx); await fontroute.segoe(ctx); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(require('./lib/paths').url('#pl')); await p.waitForTimeout(300);
  const h = async () => (await p.textContent('h1')) + ' | ' + (await p.textContent('#nav [aria-current]'));
  console.log('start (nl-NL browser):', await h());
  await p.click('#ub'); await p.click('#lang-en'); await p.waitForTimeout(200); console.log('na EN:', await h());
  for (const r of ['start','schepen','ga','dokken','overig','kpi','kas','afwijking','scenario','trend','ronde','log','beheer','principes']) { await p.evaluate(r => (location.hash = r), r); await p.waitForTimeout(80); }
  await p.click('#ub'); await p.click('#lang-nl'); await p.waitForTimeout(200); console.log('na NL:', await h());
  console.log('fouten:', errs.length ? errs : 'geen');
  await b.close();
})();
