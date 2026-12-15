// Test PROCES versie 5.0 (v6): checks (dagenfout Pijlstaart, soorten, filters), status & verschillen (vaste bedragen, groepen per schip,
// herstel), logboek (template-regelnamen), beheer, principes en CTV in de lijsten. Draaien vanuit budgettool/tests: node proces6-test.js
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const dir = require('./lib/paths').APP, out = require('./lib/paths').out('shots-proc');
  require('fs').mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx); await fontroute.segoe(ctx);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); sessionStorage.setItem('x', 1); } } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [], fail = [];
  let n = 0;
  const ok = (c, m, extra) => { n++; if (!c) fail.push(m); console.log((c ? 'ok   ' : 'FOUT ') + m + (!c && extra != null ? '  → ' + String(extra).slice(0, 300) : '')); };
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => { if (!/excel\.js/.test(e.stack || '')) errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')); });
  const ev = (f, a) => page.evaluate(f, a);
  const go = async r => { await ev(r => { location.hash = r; }, r); await page.waitForTimeout(250); };
  const txt = sel => page.$eval(sel, e => { const c = e.cloneNode(true); c.querySelectorAll('.sr').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); });
  const toast = () => page.textContent('#toast').catch(() => '');
  await page.goto('file://' + dir + '/index.html#start'); await page.waitForTimeout(400);
  ok(await ev(() => APP.S.role) === 'beheer', 'start als beheerder');

  /* ---------- Checks: dagenfout Pijlstaart als eigen soort, CTV zichtbaar, doorklik ---------- */
  await go('checks');
  const unitTx = await txt('#ck-unit');
  ok(unitTx.includes('Dagen tellen niet op') && unitTx.includes('Crew Transfer · 6417 Pijlstaart'), 'checks: soort "Dagen tellen niet op" met Crew Transfer · 6417 Pijlstaart', unitTx.slice(0, 300));
  ok(unitTx.includes('aug +2 dagen') && unitTx.includes('1 van 42 schepen in de vloot'), 'dagenfout: aug +2 dagen, 1 van 42 schepen', unitTx.slice(0, 600));
  const ctvRow = await page.$$eval('#ck-unit table.cku tbody tr', rs => (rs.find(r => r.textContent.includes('Crew Transfer')) || {}).textContent || '');
  ok(/Crew Transfer.*Bas Willemsen · 30 schepen/.test(ctvRow.replace(/\s+/g, ' ')) && ctvRow.includes('Dagen tellen niet op'), 'tabel: CTV-rij met 30 schepen en soort dagen', ctvRow);
  ok((await page.$$('#view .cknav button[data-act="pscroll"]')).length === 4, 'sprongknoppen naar de vier delen');
  ok(await page.$eval('h3.ckh', h => h.textContent.startsWith('Dagen tellen niet op')) || (await page.$$eval('#ck-unit h3.ckh', hs => hs[0].textContent)).startsWith('Dagen tellen niet op'), 'dagen staat als eerste soort');
  // filter via de soort in de CTV-rij
  await page.click('#ck-unit tr:has-text("Crew Transfer") button.ckcat'); await page.waitForTimeout(250);
  ok(await ev(() => APP.S.ckF.u === 'CTV' && APP.S.ckF.c === 'dagen'), 'klik op de soort filtert op CTV en dagen');
  ok(await page.$$eval('#ck-list ul.ckl li', l => l.length) === 1 && (await txt('#ck-list')).includes('1 van 5 punten met deze filters'), 'lijst toont 1 van 5 punten (5.5: twee punten van Balans & kasstroom erbij)', await txt('#ck-list'));
  ok(await page.$eval('#ck-list select[data-k="u"]', s => s.value) === 'CTV', 'keuzelijst onderdeel staat op Crew Transfer');
  await page.click('[data-act="ckclr"]'); await page.waitForTimeout(200);
  await page.fill('#ck-list input[data-k="q"]', 'zeemeeuw'); await page.press('#ck-list input[data-k="q"]', 'Enter'); await page.waitForTimeout(250);
  ok(await page.$$eval('#ck-list ul.ckl li', l => l.length === 1 && l[0].textContent.includes('Zeemeeuw')), 'zoeken "zeemeeuw": één punt');
  await page.click('[data-act="ckclr"]'); await page.waitForTimeout(200);
  ok(await page.$$eval('#ck-list ul.ckl li', l => l.length) === 5, 'filters wissen: alle 5 punten');
  // doorklik naar het schip
  const fixB = await page.$('#ck-list li:has-text("Pijlstaart") button[data-act="pfix"]');
  ok(!!fixB && (await fixB.textContent()).trim() === 'Naar het schip' && JSON.parse(await fixB.getAttribute('data-fix')).vid === '6417', 'knop "Naar het schip" met vid 6417');
  await fixB.click(); await page.waitForTimeout(350);
  ok(await ev(() => APP.S.route === 'schepen' && APP.S.vid === '6417'), 'doorklik opent Pijlstaart op de Schepen-pagina (A.goFix)');
  ok(!!(await page.$('.vgap')) && (await page.textContent('#view h1')).includes('Pijlstaart'), 'Pijlstaart: melding dagen tellen niet op');
  // ledger: W&V-regelnaam van een schip
  await go('checks');
  const recR = await page.$$eval('#ck-rec table.ckt tbody tr', rs => rs.map(r => [...r.children].map(c => c.textContent.trim()).join('|')));
  ok(recR.some(r => r.startsWith('Tankers|Poolvos|Technisch onderhoud|mrt')) && recR.some(r => r.startsWith('Offshore Support|Albatros|Overige opbrengsten|mrt')), 'aansluiting: W&V-regelnamen bij schepen (Technisch onderhoud, Overige opbrengsten)', recR.join(' ;; '));
  // checklist noemt de dagenfout
  await go('proces');
  ok((await txt('li.pstep[data-s="i-err"]')).includes('dagen tellen niet op bij Pijlstaart'), 'checklist i-err: dagen tellen niet op bij Pijlstaart', await txt('li.pstep[data-s="i-err"]'));
  ok((await txt('#pr-team')).includes('Bas Willemsen') && (await txt('#pr-team')).includes('Crew Transfer'), 'team: Bas Willemsen met Crew Transfer');
  ok(await ev(() => APP.ST.PROC.FC.meet.find(m => m.id === 'm2').wie.includes('Bas Willemsen')), 'review-overleg: Bas Willemsen');

  /* ---------- Status & verschillen: vast bedrag op een TNK-schip ---------- */
  await ev(() => { APP.S.vid = '6101'; APP.S.vidSet = 1; }); await go('schepen'); await page.waitForTimeout(150);
  const ch = 'input.c[data-k="CH"][data-m="5"]';
  ok(!!(await page.$(ch)), 'charter hire jun van 6101 is invulbaar');
  await page.fill(ch, '123456'); await page.press(ch, 'Tab'); await page.waitForTimeout(300);
  ok(await ev(() => APP.B.data.FC.v['6101'].ov.CH[5]) === 123456, 'vast bedrag 123.456 opgeslagen');
  const vn = await ev(() => APP.ves('6101').naam);
  await go('status');
  await ev(() => { APP.S.stu = 'TNK'; APP.render(); }); await page.waitForTimeout(250);
  const tnkOver = await page.$$eval('#sd-over tbody tr', rs => rs[0].querySelector('td.sdn').innerText.replace(/\s+/g, ' ').trim());
  ok(tnkOver === '7 2 schepen · waarvan 1 vast bedrag sinds de start', 'overzicht: Tankers 7 cellen, 2 schepen, waarvan 1 vast bedrag', tnkOver);
  ok((await txt('#sd-det .sdsum')).startsWith('7 cellen in 2 regels (waarvan 1 vast bedrag) bij 2 schepen gewijzigd'), 'samenvatting telt vaste bedragen en schepen', await txt('#sd-det .sdsum'));
  ok((await page.$$('#sd-det tbody.sdgb')).length === 2, 'twee groepen (IJsvogel, ' + vn + '), standaard open');
  const ovRow = await page.$('#sd-det tr.sdov');
  const ovTx = ovRow ? await ovRow.evaluate(e => { const c = e.cloneNode(true); c.querySelectorAll('.sr').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }) : '';
  ok(ovTx.includes('Charter hire · vast bedrag') && ovTx.includes('jun: berekend → 123.456'), 'item "Charter hire · vast bedrag" met "jun: berekend → 123.456"', ovTx);
  ok(!/\b0 → 123\.456|– → 123\.456/.test(ovTx), 'berekend wordt niet als 0 of – getoond');
  const grpHead = await txt('#sd-det tbody.sdgb:last-child tr.sdg');
  ok(grpHead.replace(/^[▾▸] /, '').startsWith(`6101 ${vn}`) && grpHead.includes('1 cel in 1 regel · waarvan 1 vast bedrag'), 'groepskop met schip en aantallen', grpHead);
  // per maand openklappen
  await page.click('#sd-det tr.sdov button[data-act="sxp"]'); await page.waitForTimeout(200);
  const kid = await page.$$eval('#sd-det tr.sdov ~ tr.kid', r => r.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(kid.length === 1 && kid[0].startsWith('juni') && kid[0].includes('berekend') && kid[0].includes('123.456'), 'per maand: juni berekend → 123.456', kid.join(' | '));
  ok(await ev(() => document.activeElement && document.activeElement.dataset.act === 'sxp'), 'focus blijft op de klapknop');
  // groep inklappen en alles openklappen
  await page.click('#sd-det tbody.sdgb:first-of-type button[data-act="sxg"]'); await page.waitForTimeout(200);
  ok((await page.$$('#sd-det tbody.sdgb:first-of-type tr')).length === 1 && await ev(() => document.activeElement && document.activeElement.dataset.act === 'sxg'), 'groep ingeklapt, focus blijft');
  await page.click('[data-act="sxgall"][data-v="1"]'); await page.waitForTimeout(200);
  ok((await page.$$('#sd-det tbody.sdgb:first-of-type tr')).length > 1, 'alles openklappen');
  await page.screenshot({ path: `${out}/t-status-ov.png`, fullPage: true });
  // Engels
  await ev(() => { APP.I.set('en'); APP.render(); }); await page.waitForTimeout(200);
  const ovEn = await txt('#sd-det tr.sdov');
  ok(ovEn.includes('Charter hire · fixed amount') && ovEn.includes('Jun: calculated → 123,456'), 'Engels: "Jun: calculated → 123,456"', ovEn);
  await ev(() => { APP.I.set('nl'); APP.render(); }); await page.waitForTimeout(200);
  // herstel van de beginopname wist het vaste bedrag
  await page.click('.stl li:has-text("Begin van de ronde") button[data-act="srest"]'); await page.waitForTimeout(250);
  const rtx = (await page.textContent('#dlgf')).replace(/\s+/g, ' ');
  ok(rtx.includes('1 vast bedrag wordt gewist; de tool rekent die maand weer uit') && rtx.includes('6 cellen krijgen weer de waarde van toen'), 'herstel-dialoog: 6 cellen en 1 vast bedrag gewist', rtx.slice(0, 300));
  await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(350);
  ok(await ev(() => { const o = APP.B.data.FC.v['6101'].ov; return !o || !o.CH || o.CH[5] == null; }) && await ev(() => !APP.B.calcV('FC', '6101').ovr.CH[5]), 'na herstel: geen vast bedrag meer (weer berekend)');
  ok((await toast()).includes('1 vast bedrag'), 'toast noemt het vaste bedrag', await toast());
  ok(!(await page.$('#sd-det tr.sdov')), 'status: item met vast bedrag is weg');
  ok(await ev(() => APP.ST.LOG.some(l => l.regel === 'Charter hire' && l.naar === 'berekend')), 'herstel gelogd: Charter hire → berekend');
  // ongedaan maken zet het vaste bedrag terug
  await ev(() => APP.undo()); await page.waitForTimeout(300);
  ok(await ev(() => APP.B.data.FC.v['6101'].ov.CH[5]) === 123456, 'ongedaan maken: vast bedrag terug');

  /* ---------- Status met veel schepen: CTV, groepen standaard dicht ---------- */
  await ev(() => {
    const A = APP, vs = ['6401', '6402', '6403', '6404', '6405'];
    A.apply(vs.map(v => ({ path: ['v', v, 'HIRE', 8], v: 3999, unit: 'CTV', obj: A.ves(v).naam, regel: 'Hire per day', m: 8, fmt: x => A.F.n(x) })), 'test', '', 'FC');
  });
  await go('status');
  await ev(() => { APP.S.stu = 'CTV'; APP.render(); }); await page.waitForTimeout(250);
  ok((await page.$$('#sd-det tbody.sdgb')).length === 5 && (await page.$$('#sd-det tbody.sdgb tr')).length === 5, 'CTV: 5 schepen als 5 dichte groepen');
  ok((await txt('#sd-det .sdsum')).includes('bij 5 schepen'), 'samenvatting: bij 5 schepen');
  await page.setViewportSize({ width: 400, height: 860 }); await page.waitForTimeout(200);
  await page.click('#sd-det tbody.sdgb:first-of-type button[data-act="sxg"]'); await page.waitForTimeout(200);
  const sw = await ev(() => { const t = document.querySelector('#sd-det table.sdt'); return [t.scrollWidth, t.parentElement.clientWidth, document.documentElement.scrollWidth]; });
  ok(sw[0] <= sw[1] + 1 && sw[2] <= 400, 'op 400 px past de verschiltabel zonder horizontaal scrollen', sw.join(','));
  await page.screenshot({ path: `${out}/t-status-ctv-400.png`, fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(200);
  await ev(() => APP.undo()); await page.waitForTimeout(250);

  /* ---------- Logboek ---------- */
  await go('log');
  const logTx = await txt('#view section.card');
  ok(logTx.includes('IJsvogel · Hire per day · jul') && logTx.includes('Albatros · Regular unemployed days · okt'), 'logboek (NL): Hire per day en Regular unemployed days', logTx.slice(0, 400));
  ok(logTx.includes(`${vn} · Charter hire · jun`), 'logboek: vast bedrag als Charter hire');
  ok(await page.getAttribute('input[data-k="q"]', 'placeholder') === 'Bijv. IJsvogel hire per day', 'zoekveld: Bijv. IJsvogel hire per day');
  await ev(() => { const x = APP.ST.LOG[0]; APP.ST.LOG.unshift(Object.assign({}, x, { obj: 'Grutto', regel: 'Calendar days', unit: 'CTV', m: 'mei', van: '31', naar: '31', soort: 'Invoer', note: '' })); }); await go('start'); await go('log'); // zoals A.apply het opslaat: templatenaam letterlijk
  const l0 = (await page.$$eval('#view tbody tr', rs => rs.map(r => r.textContent))).find(t => t.includes('Grutto') && t.includes('mei')) || '';
  ok(l0.includes('Grutto · Calendar days · mei') && !(await txt('#view section.card')).includes('Kalenderdagen'), 'templatenaam niet vertaald: Calendar days (niet Kalenderdagen)', l0);
  await page.fill('input[data-k="q"]', 'IJsvogel hire per day'); await page.press('input[data-k="q"]', 'Enter'); await page.waitForTimeout(250);
  ok(await page.$$eval('#view tbody tr', r => r.length >= 1 && r.every(x => x.textContent.includes('IJsvogel') && x.textContent.includes('Hire per day'))), 'zoeken "IJsvogel hire per day" vindt de wijziging');
  await page.click('[data-act="logclear"]'); await page.waitForTimeout(200);
  ok(await page.$$eval('select[data-k="u"] option', o => o.some(x => x.value === 'CTV' && x.textContent === 'Crew Transfer')), 'filter onderdeel: Crew Transfer');
  await ev(() => { APP.I.set('en'); APP.render(); }); await page.waitForTimeout(200);
  const logEn = await txt('#view section.card');
  ok(logEn.includes('IJsvogel · Hire per day · Jul') && logEn.includes('Regular unemployed days') && await page.getAttribute('input[data-k="q"]', 'placeholder') === 'E.g. IJsvogel hire per day', 'logboek (EN): Hire per day, placeholder E.g. IJsvogel hire per day');
  ok(/\(calculated\)/.test(logEn) && !/\(berekend\)/.test(logEn), 'EN: "(berekend)" bij een vast bedrag wordt "(calculated)"');
  await ev(() => { APP.I.set('nl'); APP.render(); }); await page.waitForTimeout(200);

  /* ---------- Beheer en principes ---------- */
  await go('beheer');
  await page.click('[data-act="btab"][data-v="regels"]'); await page.waitForTimeout(200);
  const reg = await txt('#view');
  ok(reg.includes('dagen die niet optellen (OPEX days ≠ Calendar days), ontbrekende hire per day, ontbrekende toelichting') && reg.includes('op het trading result of de G&A') && reg.includes('operating expenses per day'), 'regels: nieuwe termen');
  ok(!/vlootresultaat|negatieve dagen|opex per dag/i.test(reg), 'regels: geen oude termen');
  await page.click('[data-act="btab"][data-v="structuur"]'); await page.waitForTimeout(200);
  const st = await txt('#view');
  ok(st.includes('Charter hire = Hire per day × Employed days') && !st.includes('dagtarief'), 'rekeningschema: Charter hire = Hire per day × Employed days');
  ok(await page.$$eval('details.stfl', d => d.length === 4 && d.some(x => x.textContent.includes('Crew Transfer') && x.textContent.includes('30 schepen') && !x.open)), 'vloot per business: Crew Transfer met 30 schepen, dicht');
  await page.click('[data-act="btab"][data-v="rechten"]'); await page.waitForTimeout(200);
  const rrows = await page.$$eval('#view tbody tr', rs => rs.map(r => [...r.children].map(c => c.textContent.trim()).join('|')));
  ok(rrows.some(r => r.includes('Bas Willemsen') && r.includes('Crew Transfer')), 'rechten: Bas Willemsen, Crew Transfer', rrows.filter(r => r.includes('Bas')).join(' / '));
  await go('principes');
  const pr = await txt('#view');
  ok(pr.includes('TCE = net revenue ÷ operational days') && pr.includes('Utilization = employed ÷ operational days') && pr.includes('C&O fee is 2,5% van gross revenue') && pr.includes('optellen tot Calendar days') && pr.includes('vaste bedrag'.slice(0, 5)), 'principes: scheepvaartlogica volgens het template');
  ok(pr.includes('hire per day') && !/dagtarief|off-hire|opex per kalenderdag/i.test(pr) && (await page.$$('#view .princ a[target="_blank"]')).length >= 20, 'principes: nieuwe termen, bronnen staan er nog');
  ok(await ev(() => !/planningsmethode/i.test(APP.help.REG['in.grid'].what[0]) && /G&A/.test(APP.help.REG['in.meth'].t[0]) && APP.help.TERMS.methode.w.join() === 'ga'), 'help: methode alleen voor G&A');
  // ronde-pagina: CTV in de lijst
  await go('ronde');
  ok((await txt('#view table')).includes('Crew Transfer'), 'ronde: Crew Transfer in de lijst');

  // Engels: checks
  await ev(() => { APP.I.set('en'); APP.render(); }); await go('checks');
  ok((await txt('#ck-unit')).includes('Days do not add up') && (await txt('#ck-unit')).includes('Go to the vessel'), 'Engels: Days do not add up, Go to the vessel');
  await ev(() => { APP.I.set('nl'); APP.render(); });

  console.log(`\n${n - fail.length} van ${n} geslaagd`);
  console.log('fouten in de console:', errs.length ? errs.join('\n') : 'geen');
  if (fail.length || errs.length) process.exitCode = 1;
  await browser.close();
})();
