const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), serve = require('./lib/serve');
(async () => {
  const out = require('./lib/paths').out('shots');
  const browser = await chromium.launch(), srv = await serve(); // via http: de opslag moet herladen overleven (lib/serve.js)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] }); await fontroute(ctx); await fontroute.segoe(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('bt-lang', 'nl'); } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [], fail = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(srv.url('#schepen'));
  await page.waitForTimeout(200);
  await page.click('[data-act="vopen"][data-v="6101"]'); await page.waitForTimeout(200); // Kemphaan invullen
  const val = (k, m) => page.$eval(`input.c[data-k="${k}"][data-m="${m}"]`, e => e.value);
  // 1. cel wijzigen + Enter
  const inp = page.locator('input.c[data-k="HIRE"][data-m="3"]');
  await inp.click(); await inp.fill('25.000'); await inp.press('Enter');
  await page.waitForTimeout(150);
  console.log('hire per day apr na invoer:', await val('HIRE', 3), '| focus op:', await page.evaluate(() => document.activeElement.dataset.k + ':' + document.activeElement.dataset.m));
  console.log('celbalk:', (await page.textContent('#celbar')).slice(0, 140));
  console.log('log[0]:', await page.evaluate(() => JSON.stringify(APP.ST.LOG[0])));
  // 2. ongedaan maken
  await page.click('button[data-act="undo"]'); await page.waitForTimeout(150);
  console.log('hire per day apr na undo:', await val('HIRE', 3));
  // 3. plakken uit Excel: 2 rijen (Regular unemployed, Hot lay-up) x 3 maanden vanaf apr, daarna ongedaan maken (anders tellen de dagen niet op)
  await page.locator('input.c[data-k="UNEMP"][data-m="3"]').focus();
  await page.evaluate(() => { const dt = new DataTransfer(); dt.setData('text/plain', '1\t2\t0\n0\t3\t1\n'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await page.waitForTimeout(150);
  console.log('na plakken UNEMP apr-jun:', await val('UNEMP', 3), await val('UNEMP', 4), await val('UNEMP', 5), '| HOT:', await val('HOT', 3), await val('HOT', 4), await val('HOT', 5));
  console.log('toast:', await page.textContent('#toast'));
  console.log('dagenbanner na plakken:', !!(await page.$('.vgap')));
  await page.click('button[data-act="undo"]'); await page.waitForTimeout(150);
  console.log('na undo UNEMP apr:', await val('UNEMP', 3), '| dagenbanner:', !!(await page.$('.vgap')));
  // 4. celbalk op berekende cel
  await page.click('.gt td[data-k="GR"][data-m="4"]'); await page.waitForTimeout(50);
  console.log('celbalk gross revenue mei:', (await page.textContent('#celbar')).slice(0, 160));
  // 5. jaarbedrag verdelen op charges to charterer
  await page.click('button.rowm[data-k="CTC"]'); await page.click('#pop button[data-a="spread"]');
  await page.fill('#dlgf input[name="v"]', '180.000'); await page.check('#dlgf input[value="days"]'); await page.click('#dlgf button[value="ok"]');
  await page.waitForTimeout(150);
  console.log('CTC apr..dec:', await Promise.all([3,4,5,6,7,8,9,10,11].map(m => val('CTC', m))));
  // 6. als invuller indienen -> blokkade
  await page.click('#ub'); await page.click('#role-tnk'); await page.waitForTimeout(150);
  await page.goto(srv.url('#schepen')); await page.waitForTimeout(150);
  await page.click('button[data-act="submit"]'); await page.waitForTimeout(150);
  console.log('dialoog:', (await page.textContent('#dlgf')).replace(/\s+/g, ' ').slice(0, 260));
  await page.screenshot({ path: out + '/flow-blokkade.png' });
  await page.click('#dlgf button[value="cancel"]'); await page.waitForTimeout(150);
  // toelichtingen invullen voor IJsvogel en Zeemeeuw
  for (const vid of ['6103', '6104']) {
    await page.click('#vpick'); await page.waitForTimeout(100); await page.click(`#pop [data-act="vgo"][data-v="${vid}"]`); await page.waitForTimeout(150);
    await page.fill('textarea[data-chg="toel"]', vid === '6103' ? 'Nieuw meerjarig contract vanaf juli tegen hoger tarief.' : 'Oplevering een maand later (juli in plaats van juni).');
    await page.click('h1'); await page.waitForTimeout(150);
  }
  await page.click('button[data-act="submit"]'); await page.waitForTimeout(150);
  console.log('dialoog 2:', (await page.textContent('#dlgf')).replace(/\s+/g, ' ').slice(0, 200));
  await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
  console.log('status TNK:', await page.evaluate(() => APP.W('TNK', 'FC').st), '| invoer nog bewerkbaar:', await page.$$eval('input.c', a => a.length));
  // 7. beheerder keurt goed
  await page.click('#ub'); await page.click('#role-beheer'); await page.waitForTimeout(150);
  await page.goto(srv.url('#ronde')); await page.waitForTimeout(150);
  await page.click('button[data-act="approve"][data-u="TNK"]'); await page.waitForTimeout(150);
  console.log('status TNK na goedkeuren:', await page.evaluate(() => APP.W('TNK', 'FC').st));
  // 8. terugsturen met reden
  await page.click('button[data-act="return"][data-u="P40"]'); await page.fill('#dlgf textarea', 'Graag de vacature crewing-planner pas vanaf september opnemen.'); await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
  console.log('status P40:', await page.evaluate(() => JSON.stringify(APP.W('P40', 'FC'))));
  // 9. scenario-schuif
  await page.goto(srv.url('#scenario')); await page.waitForTimeout(200);
  const before = await page.textContent('#scout .kpi .v');
  await page.$eval('#sl-rate', e => { e.value = -10; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(100);
  console.log('scenario nr voor/na:', before, '->', await page.textContent('#scout .kpi .v'), '| output', await page.textContent('#out-rate'));
  // 10. opslag na herladen
  const opg = () => page.evaluate(() => ({ st: APP.W('TNK', 'FC').st, log: APP.ST.LOG.length }));
  const vor = await opg(); await page.reload(); await page.waitForTimeout(200); const na = await opg();
  console.log('na herladen TNK:', na.st, '| log', na.log);
  if (na.st !== 'goedgekeurd' || na.log !== vor.log) fail.push(`opslag na herladen: TNK ${na.st}, log ${na.log} (voor herladen ${vor.st}, log ${vor.log})`);
  // 11. dok verschuiven
  await page.goto(srv.url('#dokken')); await page.waitForTimeout(150);
  const dc = page.locator('input.c[data-k="dk-6102:d"][data-m="5"]');
  await dc.click(); await dc.fill('6'); await dc.press('Enter'); await page.waitForTimeout(150);
  console.log('dok Poolvos dagen mei/jun:', await page.evaluate(() => BT.data.FC.dk['dk-6102'].d.slice(4, 6).join('/')), '| dokdagen calcV jun:', await page.evaluate(() => BT.calcV('FC', '6102').dock[5]));
  // alle pagina's nog eens langs voor fouten
  for (const r of ['start','schepen','ga','dokken','afs','overig','pl','kpi','kas','afwijking','scenario','trend','ronde','log','beheer','principes']) { await page.evaluate(r => (location.hash = r), r); await page.waitForTimeout(120); }
  for (const [k, v] of [['plMode','mnd'],['plMode','biz'],['plDelta','1']]) { await page.evaluate(() => (location.hash = 'pl')); await page.waitForTimeout(80); await page.click(`button[data-act="rseg"][data-k="${k}"][data-v="${v}"]`); await page.waitForTimeout(80); }
  await page.evaluate(() => (location.hash = 'beheer')); await page.waitForTimeout(80);
  for (const t of ['structuur','rechten','regels','data','proto']) { await page.click(`button[data-k="bt"][data-v="${t}"]`); await page.waitForTimeout(60); }
  console.log('fouten:', errs.length ? errs : 'geen');
  console.log(fail.length ? 'FOUT ' + fail.join(' | ') : 'controles OK');
  process.exitCode = fail.length || errs.length ? 1 : 0;
  await page.evaluate(() => localStorage.clear());
  await browser.close(); await srv.close();
})();
