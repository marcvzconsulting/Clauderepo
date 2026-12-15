// Test v5.3: afschrijvingstermijn per soort in Beheer, vervangende dokking stopt bestaande afschrijving, afboeking restwaarde
const { chromium } = require('playwright'); const fontroute = require('./lib/fontroute'); const path = require('path');
(async () => { const b = await chromium.launch(); let fail = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'FOUT ') + t); if (!c) fail++; };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await fontroute(p); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('t53')) { localStorage.clear(); sessionStorage.setItem('t53', 1); } localStorage.setItem('bt-lang', 'nl'); localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
  const U = r => 'file://' + require('./lib/paths').INDEX + '#' + r;
  const A = () => p.evaluate(() => { const B = window.APP.B, c = B.calcAfs('FC', '6102'), S = B.sum; return { af: c.af[4], afS: S(c.af), nw: c.nw[5], dok6: c.dok[6], bv: c.bv, stop: !!c.stop, bu: S(B.depTot('BU').tot), dpl: S(B.pl('FC').da || B.Z()), dd: B.calcV('FC', '6102').DEPDD[4] }; });
  await p.goto(U('afs')); await p.waitForTimeout(600);
  let a = await A();
  ok(a.af === 36000 && a.nw === 27000 && a.dok6 === 0 && a.dd === 18000 + 36000, `begin: afboeking Poolvos mei ${a.af}, nieuwe dokking jun ${a.nw}, bestaande jul ${a.dok6}, DEPDD mei ${a.dd}`);
  const bu0 = a.bu;
  // gestopte cellen zijn geen invoer
  const row = p.locator('table.gt tr', { hasText: 'Afschrijving bestaande dokkingen' }).nth(1);
  const nIn = await row.locator('input').count();
  ok(nIn === 2, `Poolvos bestaande dokkingen: alleen apr en mei zijn invoer (${nIn} invoercellen)`);
  ok(await p.locator('table.gt tr', { hasText: 'Afboeking restwaarde dokkingen' }).count() >= 2, 'rij Afboeking restwaarde bij Poolvos en in het totaal');
  // boekwaarde wijzigen
  const bvIn = p.locator('input[data-chg="afsbv"][data-v="6102"]');
  await bvIn.fill('100.000'); await bvIn.press('Tab'); await p.waitForTimeout(300);
  a = await A();
  ok(a.bv === 100000 && a.af === 10000, `boekwaarde 100.000 → afboeking ${a.af}`);
  const log = await p.evaluate(() => window.APP.ST.LOG[0]);
  ok(log.regel === 'Boekwaarde bestaande dokkingen 1 jan' && log.obj === 'Poolvos' && log.naar === '100.000', `logboek: ${log.obj} · ${log.regel} · ${log.van} → ${log.naar}`);
  // te lage boekwaarde: controle
  await bvIn.fill('50.000'); await bvIn.press('Tab'); await p.waitForTimeout(300);
  a = await A();
  const chk = await p.evaluate(() => window.APP.checkUnit('afs', 'FC').warn.map(x => x.t).filter(t => /Poolvos/.test(t)));
  ok(a.af === 0 && chk.some(t => /hoger dan de boekwaarde/.test(t)), `boekwaarde 50.000: geen afboeking, controle: ${chk.join(' | ')}`);
  // ongedaan maken (2×) → terug naar 126.000
  await p.evaluate(() => { window.APP.undo(); window.APP.undo(); }); await p.waitForTimeout(300);
  a = await A(); ok(a.bv === 126000 && a.af === 36000, `ongedaan maken: boekwaarde ${a.bv}, afboeking ${a.af}`);
  // Beheer: termijn special survey 48
  await p.goto(U('beheer')); await p.waitForTimeout(500); await p.click('[data-act="btab"][data-v="structuur"]'); await p.waitForTimeout(300);
  const ti = p.locator('input[data-chg="dterm"][data-k="ss"]');
  ok(await ti.count() === 1, 'beheerder ziet de termijn als invoer');
  await ti.fill('48'); await ti.press('Tab'); await p.waitForTimeout(300);
  a = await A();
  ok(a.nw === 33750 && a.bu === bu0, `termijn 48: Poolvos nieuwe dokking ${a.nw} (1.620.000 ÷ 48), budget ongewijzigd (${a.bu})`);
  const t2 = await p.textContent('table.dterm');
  ok(/60 maanden in Budget/.test(t2), 'Beheer toont het verschil met het budget');
  await ti.fill('0'); await ti.press('Tab'); await p.waitForTimeout(300);
  ok((await A()).nw === 33750, 'termijn 0 wordt geweigerd');
  // vervanging uit voor special survey → geen stop, geen afboeking bij Poolvos
  await p.locator('input[data-chg="drepl"][data-k="ss"]').uncheck(); await p.waitForTimeout(300);
  a = await A(); ok(!a.stop && a.afS === 0, `special survey vervangt niet: stop ${a.stop}, afboeking ${a.afS}`);
  const lg = await p.evaluate(() => window.APP.ST.LOG.slice(0, 2).map(e => `${e.obj}|${e.regel}|${e.van}|${e.naar}`));
  ok(lg[0] === 'Special survey|Vervangt vorige dokking|ja|nee' && lg[1] === 'Special survey|Afschrijvingstermijn|60 maanden|48 maanden', 'logboek: ' + lg.join(' ; '));
  // Dokkingen toont termijn 48
  await p.goto(U('dokken')); await p.waitForTimeout(500);
  const dk = (await p.textContent('#view table.gt')).replace(/\s+/g, ' ');
  ok(/afschrijving 33\.750 per maand vanaf jun \(1\.620\.000 ÷ 48 maanden\)/.test(dk) && /vervangt de vorige dokking niet/.test(dk), 'Dokkingen: termijn 48 en geen vervanging bij Poolvos');
  // Schepen: celbalk Depreciation dry dock
  await p.evaluate(() => { const B = window.APP.B; window.APP.apply([{ path: ['dset', 'ss', 'repl'], v: true, unit: 'afs', obj: 'Special survey', regel: 'Vervangt vorige dokking', m: null, van: 'nee', naar: 'ja' }], 'test'); });
  await p.goto(U('schepen')); await p.waitForTimeout(400);
  await p.evaluate(() => { const el = document.createElement('button'); el.dataset.act = 'vopen'; el.dataset.v = '6102'; document.querySelector('#view').appendChild(el); el.click(); }); await p.waitForTimeout(400);
  await p.locator('table.gt tr', { hasText: 'Depreciation dry dock' }).first().locator('td[data-m="4"]').click(); await p.waitForTimeout(200);
  const bar = (await p.textContent('#celbar')).replace(/\s+/g, ' ');
  ok(/\+ afboeking restwaarde 36\.000 = 54\.000/.test(bar), 'Schepen mei: ' + bar.slice(0, 200));
  // invuller (geen beheerder): termijnen alleen lezen
  await p.evaluate(() => { window.APP.S.role = Object.keys(window.APP.USERS).find(k => !window.APP.USERS[k].admin); });
  await p.goto(U('beheer')); await p.waitForTimeout(400); await p.click('[data-act="btab"][data-v="structuur"]').catch(() => {}); await p.waitForTimeout(300);
  ok(await p.locator('input[data-chg="dterm"]').count() === 0, 'zonder beheerrol geen invoer voor de termijn');
  // P&L: afschrijving bevat de afboeking
  ok(errs.length === 0, 'geen fouten in de console' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(fail ? `MISLUKT ${fail}` : 'ALLES OK'); await b.close(); })();
