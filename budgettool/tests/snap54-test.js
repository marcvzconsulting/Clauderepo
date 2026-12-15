// Test v5.4: boekwaarde bestaande dokkingen en dokinstellingen (termijn, vervanging) in momentopnamen, Status & verschillen en herstel
const { chromium } = require('playwright'); const fontroute = require('./lib/fontroute'); const path = require('path');
(async () => { const b = await chromium.launch(); let fail = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'FOUT ') + t); if (!c) fail++; };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await fontroute(p); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('t54')) { localStorage.clear(); sessionStorage.setItem('t54', 1); } localStorage.setItem('bt-lang', 'nl'); localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
  const U = r => 'file://' + require('./lib/paths').INDEX + '#' + r;
  const st = () => p.evaluate(() => { const B = window.APP.B; return { bv: B.calcAfs('FC', '6102').bv, ss: B.dterm('FC', 'ss').mnd, is: B.dterm('FC', 'is').repl }; });
  await p.goto(U('afs')); await p.waitForTimeout(600);
  const s0 = await st();
  ok(s0.bv === 126000 && s0.ss === 60 && s0.is === true, `begin: boekwaarde Poolvos ${s0.bv}, termijn special survey ${s0.ss}, intermediate survey vervangt ${s0.is}`);
  const hasSc = await p.evaluate(() => { const s = window.APP.snap.list('afs', 'FC').find(x => x.kind === 'start'); return !!(s && s.sc && s.sc['afs:6102:bv'] === 126000 && s.sc['dset:ss:mnd'] === 60); });
  ok(hasSc, 'startmomentopname bevat boekwaarde en termijnen');
  // wijzigen: boekwaarde, termijn, vervanging
  const bvIn = p.locator('input[data-chg="afsbv"][data-v="6102"]');
  await bvIn.fill('100.000'); await bvIn.press('Tab'); await p.waitForTimeout(300);
  await p.goto(U('beheer')); await p.waitForTimeout(500); await p.click('[data-act="btab"][data-v="structuur"]'); await p.waitForTimeout(300);
  const ti = p.locator('input[data-chg="dterm"][data-k="ss"]'); await ti.fill('48'); await ti.press('Tab'); await p.waitForTimeout(300);
  await p.locator('input[data-chg="drepl"][data-k="is"]').uncheck(); await p.waitForTimeout(300);
  const s1 = await st();
  ok(s1.bv === 100000 && s1.ss === 48 && s1.is === false, `gewijzigd: ${JSON.stringify(s1)}`);
  // verschil startmomentopname → nu
  const d = await p.evaluate(() => { const A = window.APP, s = A.snap.list('afs', 'FC').find(x => x.kind === 'start'); return A.snap.diff(s, A.snap.cur('afs', 'FC')).filter(x => x.txt).map(x => `${x.key}|${x.obj}|${x.regel}|${x.old}|${x.nu}`); });
  ok(d.includes('afs:6102:bv|Poolvos|Boekwaarde bestaande dokkingen 1 jan|126.000|100.000'), 'verschil boekwaarde: ' + d.join(' ; '));
  ok(d.includes('dset:ss:mnd|Special survey|Afschrijvingstermijn|60 maanden|48 maanden'), 'verschil termijn special survey');
  ok(d.includes('dset:is:repl|Intermediate survey|Vervangt vorige dokking|ja|nee'), 'verschil vervanging intermediate survey');
  ok(d.length === 3, `precies 3 tekstregels (${d.length})`);
  // momentopname zonder instellingen (van vóór 5.4): geen tekstregels voor instellingen
  const dOld = await p.evaluate(() => { const A = window.APP, s = { ...A.snap.list('afs', 'FC').find(x => x.kind === 'start') }; delete s.sc; return A.snap.diff(s, A.snap.cur('afs', 'FC')).filter(x => x.txt).length; });
  ok(dOld === 0, `oude momentopname zonder instellingen: ${dOld} tekstregels`);
  // Status & verschillen toont de regels
  await p.goto(U('status')); await p.waitForTimeout(500);
  await p.evaluate(() => { const el = document.createElement('button'); el.dataset.act = 'stu'; el.dataset.u = 'afs'; document.querySelector('#view').appendChild(el); el.click(); }); await p.waitForTimeout(400);
  await p.click('[data-act="sxgall"][data-v="1"]'); await p.waitForTimeout(300);
  const txt = (await p.textContent('#view')).replace(/\s+/g, ' ');
  ok(/Boekwaarde bestaande dokkingen 1 jan/.test(txt) && /126\.000 → wordt 100\.000/.test(txt), 'Status toont de boekwaarde');
  ok(/Afschrijvingstermijn/.test(txt) && /60 maanden → wordt 48 maanden/.test(txt), 'Status toont de termijn');
  ok(/Vervangt vorige dokking/.test(txt), 'Status toont de vervanging');
  // EN
  await p.evaluate(() => { const el = document.createElement('button'); el.dataset.act = 'lang'; el.dataset.v = 'en'; document.querySelector('#view').appendChild(el); el.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const el = document.createElement('button'); el.dataset.act = 'stu'; el.dataset.u = 'afs'; document.querySelector('#view').appendChild(el); el.click(); }); await p.waitForTimeout(400);
  await p.click('[data-act="sxgall"][data-v="1"]'); await p.waitForTimeout(300);
  const en = (await p.textContent('#view')).replace(/\s+/g, ' ');
  ok(/60 months → becomes 48 months/.test(en) && /yes → becomes no/.test(en), 'Status in het Engels: maanden en ja/nee vertaald');
  await p.evaluate(() => { const el = document.createElement('button'); el.dataset.act = 'lang'; el.dataset.v = 'nl'; document.querySelector('#view').appendChild(el); el.click(); }); await p.waitForTimeout(400);
  // herstelplan noemt de instellingen
  await p.goto(U('status')); await p.waitForTimeout(500);
  const sid = await p.evaluate(() => window.APP.snap.list('afs', 'FC').find(x => x.kind === 'start').id);
  await p.evaluate(id => { const el = document.createElement('button'); el.dataset.act = 'srest'; el.dataset.id = id; document.querySelector('#view').appendChild(el); el.click(); }, sid); await p.waitForTimeout(400);
  const plan = (await p.textContent('#dlg')).replace(/\s+/g, ' ');
  ok(/Poolvos: boekwaarde bestaande dokkingen wordt weer 126\.000/.test(plan) && /Special survey: afschrijvingstermijn wordt weer 60 maanden/.test(plan) && /Intermediate survey: vervangt vorige dokking wordt weer ja/.test(plan), 'herstelplan: ' + plan.slice(0, 400));
  await p.evaluate(() => document.getElementById('dlg').close()); await p.waitForTimeout(200);
  ok((await st()).bv === 100000, 'dialoog gesloten zonder herstel: niets veranderd');
  // herstel
  const n = await p.evaluate(() => { const A = window.APP, s = A.snap.list('afs', 'FC').find(x => x.kind === 'start'); return A.snap.restore(s.id); });
  const s2 = await st();
  ok(n >= 3 && s2.bv === 126000 && s2.ss === 60 && s2.is === true, `herstel (${n}): ${JSON.stringify(s2)}`);
  const lg = await p.evaluate(() => window.APP.ST.LOG.slice(0, 6).map(e => `${e.obj}|${e.regel}|${e.van}|${e.naar}`));
  ok(lg.some(x => x === 'Poolvos|Boekwaarde bestaande dokkingen 1 jan|100.000|126.000') && lg.some(x => x === 'Special survey|Afschrijvingstermijn|48 maanden|60 maanden'), 'logboek herstel: ' + lg.join(' ; '));
  // na herstel: geen verschil meer met de start
  const d2 = await p.evaluate(() => { const A = window.APP, s = A.snap.list('afs', 'FC').find(x => x.kind === 'start'); return A.snap.diff(s, A.snap.cur('afs', 'FC')).length; });
  ok(d2 === 0, `na herstel geen verschil met de start (${d2})`);
  // persistentie: de herstel-momentopname met instellingen staat in de opslag (direct gelezen; herladen van een file://-pagina
  // verliest onder zware belasting soms de opslag van de headless browser, los van de tool)
  const per = await p.evaluate(() => { let x = null; try { x = JSON.parse(localStorage.getItem('bt-proto-3') || 'null'); } catch (e) {} const s = x && x.SNAP.find(y => y.unit === 'afs' && y.kind === 'herstel'); return s && s.sc ? JSON.stringify(s.sc) : 'niet gevonden'; });
  ok(/"dset:is:repl":1/.test(per) && /"afs:6102:bv":126000/.test(per), 'herstel-momentopname met instellingen opgeslagen');
  ok(!errs.length, 'geen fouten in de console' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(fail ? `MISLUKT ${fail}` : 'ALLES OK'); await b.close(); process.exit(fail ? 1 : 0);
})();
