// Interactietest ANALYSE: drill, verkenner, toelichting, brug met PY
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
const path = require('path');
const out = require('./lib/paths').out('shots');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await fontroute(ctx); await fontroute.segoe(ctx);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const url = 'file://' + require('./lib/paths').INDEX;
  await p.goto(url + '#pl');
  await p.evaluate(() => { try { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); } catch (e) {} });
  await p.goto(url + '#pl'); await p.reload(); await p.waitForTimeout(400);
  const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) process.exitCode = 1; };

  // 1. Drill: W&V-regel → uitsplitsing → schip → terug
  await p.click('table.plt button.dl[data-m="tr"]');
  await p.waitForSelector('#drill');
  ok(await p.isVisible('#drill'), 'drill-paneel open na klik op Δ netto omzet');
  const h1 = await p.textContent('#drh');
  console.log('     kop:', h1.trim());
  await p.click('#drill button.lnk[data-act="rdrin"]');
  await p.waitForTimeout(200);
  const crumbs1 = (await p.textContent('#drill .crumbs')).replace(/\s+/g, ' ').trim();
  ok(crumbs1.split('›').length >= 3, 'ingezoomd naar schepen: ' + crumbs1);
  const rows = await p.$$eval('#drill tbody tr', t => t.length);
  ok(rows > 2, `${rows} rijen in uitsplitsing per schip`);
  const firstShip = await p.$eval('#drill button[data-act="rgo"][data-to="schip"]', e => e.dataset.v);
  await p.click('#drill button[data-act="rgo"][data-to="schip"]');
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => location.hash) === '#schip', 'naar schip-analyse');
  ok(await p.evaluate(v => APP.S.vid === v, firstShip), 'S.vid = ' + firstShip);
  ok(await p.isVisible('.crumbs button[data-act="rback"]'), 'kruimelpad Terug zichtbaar');
  await p.screenshot({ path: out + '/an-schip-from-drill.png' });
  await p.click('.crumbs button[data-act="rback"]');
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => location.hash) === '#pl', 'terug op W&V');
  ok(await p.isVisible('#drill'), 'drill-paneel hersteld na Terug');
  const crumbs2 = (await p.textContent('#drill .crumbs')).replace(/\s+/g, ' ').trim();
  ok(crumbs2 === crumbs1, 'zelfde drillniveau hersteld: ' + crumbs2);
  await p.click('#drill button[data-act="rdrback"]');
  await p.waitForTimeout(150);
  ok((await p.textContent('#drill .crumbs')).split('›').length < crumbs1.split('›').length, 'drill Terug gaat een niveau omhoog');
  await p.click('#drill button[data-act="rdrx"]');
  await p.waitForTimeout(150);
  ok(!(await p.$('#drill')), 'drill-paneel gesloten');

  // Drill vanaf de brug (afwijkingsanalyse)
  await p.evaluate(() => { location.hash = 'afwijking'; }); await p.waitForTimeout(400);
  const bars = await p.$$('svg [data-act="rdrv"]');
  ok(bars.length > 5, `${bars.length} klikbare brugstappen`);

  // 2. Verkenner
  await p.evaluate(() => { location.hash = 'verkenner'; }); await p.waitForTimeout(400);
  await p.click('button[data-act="rseg"][data-k="vx.r"][data-v="cc"]');
  await p.waitForTimeout(150);
  ok(await p.evaluate(() => APP.S.vx.r === 'cc'), 'rijen = kostenplaats');
  // maatstaf moet bij kostenplaats passen: kies G&A
  await p.selectOption('select[data-chg="rvx"][data-k="m"]', 'ga');
  await p.waitForTimeout(150);
  await p.click('button[data-act="rseg"][data-k="vx.c"][data-v="m"]');
  await p.waitForTimeout(150);
  const hdr = await p.$$eval('table.vxt thead th', t => t.map(x => x.textContent.trim()).filter(Boolean));
  ok(hdr.length >= 13, 'kolommen per maand: ' + hdr.slice(0, 5).join(' | ') + ' …');
  const nrows = await p.$$eval('table.vxt tbody tr', t => t.length);
  ok(nrows >= 5, `${nrows} rijen kostenplaatsen`);
  await p.click('table.vxt thead button[data-act="rvxsort"]');
  await p.waitForTimeout(150);
  ok(await p.evaluate(() => !!APP.S.vx.sort), 'sortering gezet: ' + await p.evaluate(() => APP.S.vx.sort));
  await p.click('button[data-act="rvxsave"]');
  await p.waitForSelector('#dlg[open] input[name="n"]');
  await p.fill('#dlg input[name="n"]', 'G&A per maand test');
  await p.click('#dlg button[value="ok"]');
  await p.waitForTimeout(300);
  const chips = await p.$$eval('.vxpre button[data-act="rvxload"]', t => t.map(x => x.textContent.trim()));
  ok(chips.some(c => c.includes('G&A per maand test')), 'bewaarde weergave als chip: ' + chips.join(', '));
  await p.click('button[data-act="rvxpre"]');
  await p.waitForTimeout(150);
  const afterPre = await p.evaluate(() => JSON.stringify(APP.S.vx));
  await p.click('.vxpre button[data-act="rvxload"]');
  await p.waitForTimeout(150);
  ok(await p.evaluate(() => APP.S.vx.r === 'cc' && APP.S.vx.c === 'm' && APP.S.vx.m === 'ga'), 'weergave teruggeladen (na preset ' + afterPre.slice(0, 40) + '…)');
  await p.screenshot({ path: out + '/an-verkenner.png', fullPage: true });
  // TSV
  const tsv = await p.evaluate(() => APP.S.vxTSV || '');
  ok(tsv.split('\n').length > 5 && tsv.includes('\t'), 'TSV voor Excel: ' + tsv.split('\n').length + ' regels');

  // 3. Rapporttoelichting
  await p.evaluate(() => { location.hash = 'pl'; }); await p.waitForTimeout(400);
  const key = await p.$eval('table.plt button.cmb', e => e.dataset.key);
  await p.click('table.plt button.cmb');
  await p.waitForSelector('#dlg[open] textarea[name="t"]');
  await p.fill('#dlg textarea[name="t"]', 'Testtoelichting: lagere tarieven OSV.');
  await p.click('#dlg button[value="ok"]');
  await p.waitForTimeout(300);
  ok(await p.evaluate(k => !!(APP.ST.CM[k] && APP.ST.CM[k].t), key), 'toelichting opgeslagen onder ' + key);
  ok((await p.$$('table.plt .cmk')).length > 0, 'markering .cmk in W&V');
  await p.evaluate(() => { location.hash = 'afwijking'; }); await p.waitForTimeout(400);
  const vl = await p.textContent('#varlist');
  ok(vl.includes('Testtoelichting'), 'toelichting zichtbaar in lijst met afwijkingen');
  // filter: zonder toelichting
  const before = await p.$$eval('#varlist li', t => t.length);
  ok(before > 0, `${before} afwijkingen in lijst`);

  // 4. Brug met S.cmp = 'PY'
  await p.evaluate(() => { APP.S.cmp = 'PY'; APP.render(); });
  await p.waitForTimeout(400);
  const steps = await p.evaluate(() => APP.R.bridge().map(s => s.l + ' ' + Math.round(s.v)));
  console.log('     brug PY→FC:', steps.join(' · '));
  ok(steps.some(s => /Zeemeeuw/.test(s)), 'stap Nieuwbouw Zeemeeuw');
  ok(steps.some(s => /Kluut/.test(s)), 'stap Verkoop Kluut');
  const br = await p.evaluate(() => { const s = APP.R.bridge(); const start = s[0].v, end = s[s.length - 1].v, mid = s.slice(1, -1).reduce((a, x) => a + x.v, 0); return { start, end, mid, diff: Math.abs(start + mid - end) }; });
  ok(br.diff < 1, `brug sluit: ${Math.round(br.start)} + ${Math.round(br.mid)} = ${Math.round(br.end)}`);
  const title = await p.textContent('#view h1');
  console.log('     titel:', title.trim());
  await p.screenshot({ path: out + '/an-brug-py.png', fullPage: false });
  await p.setViewportSize({ width: 400, height: 900 });
  await p.waitForTimeout(400);
  await p.screenshot({ path: out + '/an-brug-py-400.png', fullPage: false });
  // Brug BU → FC
  await p.evaluate(() => { APP.S.cmp = 'BU'; APP.S.ver = 'FC'; APP.render(); }); await p.waitForTimeout(200);
  const br2 = await p.evaluate(() => { const s = APP.R.bridge(); const mid = s.slice(1, -1).reduce((a, x) => a + x.v, 0); return Math.abs(s[0].v + mid - s[s.length - 1].v); });
  ok(br2 < 1, 'brug BU→FC sluit');
  // Brug BU → PY (willekeurig paar)
  await p.evaluate(() => { APP.S.ver = 'PY'; APP.S.cmp = 'BU'; APP.render(); }); await p.waitForTimeout(200);
  const br3 = await p.evaluate(() => { const s = APP.R.bridge(); const mid = s.slice(1, -1).reduce((a, x) => a + x.v, 0); return { d: Math.abs(s[0].v + mid - s[s.length - 1].v), l: s.map(x => x.l).join(' · ') }; });
  ok(br3.d < 1, 'brug BU→PY sluit: ' + br3.l);
  for (const r of ['pl', 'kpi', 'kas', 'schip', 'kostenplaats', 'verkenner', 'trend']) { await p.evaluate(r => { location.hash = r; }, r); await p.waitForTimeout(250); }
  ok(true, 'routes met PY als versie geladen');
  await p.evaluate(() => { APP.S.ver = 'FC'; APP.S.cmp = 'BU'; APP.render(); });

  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'geen consolefouten');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
