// Invoer & rondes end-to-end: nieuwe ronde, vast bedrag (charter hire), indienen, goedkeuren, afsluiten, verwijderen, herladen.
// Draait via een http-server, want localStorage op file:// is in Chromium onbetrouwbaar.
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
const { spawn } = require('child_process');
const dir = require('./lib/paths').APP, out = require('./lib/paths').out('shots');
const PORT = 8124, URL0 = `http://127.0.0.1:${PORT}/index.html`;
let fails = 0;
const ok = (cond, msg, extra = '') => { if (!cond) fails++; console.log(`${cond ? 'OK  ' : 'FOUT'} ${msg}${extra ? ' · ' + extra : ''}`); };
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: dir, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 700));
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx); await fontroute.segoe(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('bt-lang', 'nl'); } catch (e) {} });
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', e => errs.push('pageerror: ' + e.message));
    const ev = (f, a) => page.evaluate(f, a);
    const nav = async r => { await ev(r => (location.hash = r), r); await page.waitForTimeout(150); };
    const role = async r => { await page.click('#ub'); await page.click('#role-' + r); await page.waitForTimeout(150); };
    await page.goto(URL0 + '#start'); await ev(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(250);
    ok(await ev(() => APP.S.role) === 'beheer', 'start als beheerder');

    // 1. Nieuwe ronde FC2 2027, kopie van FC1 2027, alleen Tankers en H10
    await nav('ronde');
    await page.click('button[data-act="newround"]'); await page.waitForTimeout(120);
    ok(await page.inputValue('#dlgf input[name="n"]') === 'FC2 2027', 'standaardnaam FC2 2027');
    await page.selectOption('#dlgf select[name="b"]', 'FC');
    await page.click('#dlgf button[data-act="rdall"][data-v="0"]');
    await page.check('#dlgf input[name="u"][value="TNK"]'); await page.check('#dlgf input[name="u"][value="H10"]');
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(200);
    const V = await ev(() => APP.S.ver);
    const meta = await ev(id => { const v = BT.ver(id); return { naam: v.naam, kind: v.kind, st: v.st, am: v.am, from: v.from, units: v.units, kort: v.kort }; }, V);
    ok(meta.naam === 'FC2 2027' && meta.kind === 'fc' && meta.st === 'open' && meta.am === 2 && meta.from === 'FC', 'versie aangemaakt en geselecteerd', JSON.stringify(meta));
    ok(JSON.stringify(meta.units) === '["TNK","H10"]', 'deelnemende onderdelen TNK + H10');
    ok(await ev(() => APP.rUnits().map(u => u.id).join()) === 'TNK,H10', 'ronde-scherm volgt deelnemers');
    ok(await page.$$eval('main table tbody tr', r => r.length) >= 2, 'ronde-scherm toont onderdelen', (await page.textContent('h1')).trim());
    ok(await ev(id => BT.data[id].v['6103'].HIRE[5] === BT.data.FC.v['6103'].HIRE[5] && BT.hasBal(id), V), 'cijfers gekopieerd uit FC1, met balans');
    ok(await ev(id => Math.abs(BT.pl(id).nr.reduce((a, b) => a + b, 0) - BT.pl('FC').nr.reduce((a, b) => a + b, 0)) < 1e-6, V), 'resultaat FC2 = FC1 direct na kopiëren');
    ok(await ev(id => APP.W('OSV', id).st === 'nvt' && APP.W('TNK', id).st === 'open', V), 'OSV doet niet mee, TNK open');
    ok(await ev(id => APP.ST.LOG.filter(e => e.ver === id).map(e => e.regel).join('|'), V).then(s => /Versie aangemaakt/.test(s) && /Ronde geopend/.test(s) && /Onderdelen in de ronde/.test(s)), 'logregels voor de nieuwe ronde');
    const badge = await ev(() => [...document.querySelectorAll('nav .badge, .nav .badge')].map(b => b.textContent).join(','));
    console.log('     navigatiebadges:', badge || '(geen)');
    await page.screenshot({ path: out + '/if-ronde-nieuw.png' });

    // 2. Invuller Tankers in FC2: invoer, vast bedrag op charter hire, ongedaan maken, wissen
    await role('tnk');
    ok(await ev(() => APP.S.ver) === V, 'invuller blijft op FC2');
    await nav('schepen');
    const vid = await ev(() => APP.S.vid);
    if (!(await page.$('#vpick'))) { await page.click(`[data-act="vopen"][data-v="${vid}"]`); await page.waitForTimeout(150); }
    ok((await page.textContent('main')).includes('FC2 2027'), 'invoerscherm noemt FC2 2027', 'schip ' + vid);
    ok(await page.$$eval('input.c', a => a.length) > 0, 'Tankers is invulbaar in FC2');
    ok(await page.$$eval('input.c[data-m="1"]', a => a.length) === 0, 'actuals (feb) vergrendeld');
    const tr0 = await ev(([id, v]) => BT.calcV(id, v).fy.tr, [V, vid]);
    const ch = 'input.c[data-k="CH"][data-m="6"]';
    ok(!!(await page.$(ch)), 'charter hire jul is overschrijfbaar');
    await page.fill(ch, '150.000'); await page.press(ch, 'Enter'); await page.waitForTimeout(150);
    const m1 = await ev(([id, v]) => ({ ov: ((BT.data[id].v[v].ov || {}).CH || {})[6], fl: BT.calcV(id, v).ovr.CH[6], ch: BT.calcV(id, v).CH[6], tr: BT.calcV(id, v).fy.tr, fc: ((BT.data.FC.v[v].ov || {}).CH || {})[6], log: APP.ST.LOG[0] }), [V, vid]);
    ok(m1.ov === 150000 && m1.fl === 1 && m1.ch === 150000 && m1.fc == null, 'vast bedrag charter hire jul (alleen in FC2)', JSON.stringify({ ov: m1.ov, fl: m1.fl, fc: m1.fc }));
    ok(Math.abs(m1.tr - tr0) > 1, 'trading result verandert door het vaste bedrag', `${tr0.toFixed(0)} → ${m1.tr.toFixed(0)}`);
    ok(m1.log.note === 'Vast bedrag ingevuld' && m1.log.ver === V && /berekend/.test(m1.log.van), 'logregel vast bedrag (canoniek NL)', JSON.stringify(m1.log));
    ok(await page.$eval(ch, e => e.closest('td').classList.contains('set')), 'cel staat als vast bedrag gemarkeerd');
    await page.click('button[data-act="undo"]'); await page.waitForTimeout(150);
    ok(await ev(([id, v]) => !BT.calcV(id, v).ovr.CH[6], [V, vid]), 'ongedaan maken haalt het vaste bedrag weg');
    ok(Math.abs(await ev(([id, v]) => BT.calcV(id, v).fy.tr, [V, vid]) - tr0) < 1e-6, 'resultaat weer gelijk na ongedaan maken');
    await page.fill(ch, '150.000'); await page.press(ch, 'Enter'); await page.waitForTimeout(150);
    await page.fill(ch, ''); await page.press(ch, 'Enter'); await page.waitForTimeout(150);
    const m2 = await ev(([id, v]) => ({ fl: BT.calcV(id, v).ovr.CH[6], tr: BT.calcV(id, v).fy.tr, log: APP.ST.LOG[0] }), [V, vid]);
    ok(!m2.fl && Math.abs(m2.tr - tr0) < 1e-6 && m2.log.note === 'Vast bedrag gewist' && m2.log.naar === 'berekend', 'cel leegmaken = terug naar berekend', JSON.stringify(m2.log));

    // 3. Tankers indienen in FC2 (ontbrekende toelichtingen eerst schrijven)
    const errsTNK = await ev(() => APP.checkUnit('TNK').err.map(e => e.vid).filter(Boolean));
    for (const v of [...new Set(errsTNK)]) {
      await page.click('#vpick'); await page.waitForTimeout(100); await page.click(`#pop [data-act="vgo"][data-v="${v}"]`); await page.waitForTimeout(150);
      await page.fill('textarea[data-chg="toel"]', 'Toelichting voor de test: contract en planning herzien in FC2.');
      await page.click('h1'); await page.waitForTimeout(120);
    }
    ok(await ev(() => APP.checkUnit('TNK').err.length) === 0, 'controles Tankers in orde', 'toelichtingen geschreven: ' + [...new Set(errsTNK)].join(','));
    ok(await ev(id => Object.keys(APP.ST.CM).some(k => k.startsWith(id + '/')), V), 'toelichtingen per versie bewaard');
    await page.click('button[data-act="submit"]'); await page.waitForTimeout(150);
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
    ok(await ev(id => APP.W('TNK', id).st, V) === 'ingediend', 'Tankers ingediend in FC2');
    ok(await ev(() => APP.W('TNK', 'FC').st) === 'open', 'status in FC1 niet geraakt');
    ok(await page.$$eval('input.c', a => a.length) === 0, 'na indienen niet meer bewerkbaar');

    // 4. Beheerder: H10 indienen en goedkeuren, Tankers goedkeuren, ronde afsluiten
    await role('beheer');
    await nav('ronde');
    ok(await page.$eval('button[data-act="closeround"]', b => b.getAttribute('aria-disabled') === 'true'), 'afsluiten geblokkeerd zolang niet alles is goedgekeurd');
    await page.click('button[data-act="closeround"]', { force: true }); await page.waitForTimeout(150);
    ok(await page.evaluate(() => APP.B.ver('FC').st === 'open' && /niet goedgekeurd/.test(document.body.innerText)), 'klik op geblokkeerd afsluiten legt uit waarom en laat de ronde open');
    await page.click('button[data-act="approve"][data-u="TNK"]'); await page.waitForTimeout(150);
    ok(await ev(id => APP.W('TNK', id).st, V) === 'goedgekeurd', 'Tankers goedgekeurd');
    await ev(() => { APP.S.cc = 'H10-0300'; APP.S.ccSet = 1; }); await nav('ga');
    const errs0300 = await ev(() => APP.checkUnit('H10').err.length);
    if (errs0300) { await page.fill('textarea[data-chg="toel"]', 'Toelichting voor de test.'); await page.click('h1'); await page.waitForTimeout(120); }
    await page.click('button[data-act="submit"][data-u="H10"]'); await page.waitForTimeout(150);
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
    ok(await ev(id => APP.W('H10', id).st, V) === 'ingediend', 'H10 ingediend');
    await nav('ronde');
    await page.click('button[data-act="approve"][data-u="H10"]'); await page.waitForTimeout(150);
    ok(await ev(id => APP.W('H10', id).st, V) === 'goedgekeurd', 'H10 goedgekeurd');
    ok(!(await page.$eval('button[data-act="closeround"]', b => b.disabled)), 'afsluiten nu mogelijk');
    await page.click('button[data-act="closeround"]'); await page.waitForTimeout(120);
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
    ok(await ev(id => BT.ver(id).st, V) === 'definitief', 'FC2 definitief');
    await nav('schepen');
    ok(await page.$$eval('input.c', a => a.length) === 0, 'definitieve versie is vergrendeld');
    await page.screenshot({ path: out + '/if-definitief.png' });

    // 5. Heropenen met reden, en weer afsluiten
    await nav('ronde');
    await page.click('button[data-act="reopenver"]'); await page.waitForTimeout(120);
    await page.fill('#dlgf textarea[name="t"]', 'Correctie dokkosten na herziening.');
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
    ok(await ev(id => BT.ver(id).st, V) === 'open', 'FC2 heropend');
    await page.click('button[data-act="closeround"]'); await page.waitForTimeout(120); await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
    ok(await ev(id => BT.ver(id).st, V) === 'definitief', 'FC2 weer definitief');

    // 6. Testversie aanmaken en verwijderen via Beheer
    await nav('beheer');
    await page.click('button[data-act="newround"]'); await page.waitForTimeout(120);
    await page.fill('#dlgf input[name="n"]', 'Testversie'); await page.selectOption('#dlgf select[name="k"]', 'bu');
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(200);
    const T = await ev(() => APP.S.ver);
    ok(await ev(id => BT.ver(id) && BT.ver(id).naam === 'Testversie' && BT.ver(id).kind === 'bu' && BT.amOf(id) === -1, T), 'testbudget aangemaakt', T);
    await nav('beheer');
    await page.click(`button[data-act="delver"][data-v="${T}"]`); await page.waitForTimeout(120);
    await page.click('#dlgf button[value="ok"]'); await page.waitForTimeout(150);
    ok(await ev(id => !BT.ver(id) && !APP.ST.W[id] && APP.S.ver === 'FC', T), 'testversie verwijderd, terug naar FC1');
    ok(await ev(() => APP.ST.LOG[0].regel) === 'Versie verwijderd', 'verwijdering gelogd');
    ok(await page.$$(`button[data-act="delver"][data-v="FC"]`).then(a => a.length === 0), 'vaste versie heeft geen verwijderknop');

    // 7. Herladen: alles bewaard
    await ev(id => APP.setVer(id), V); await page.waitForTimeout(100);
    await page.reload(); await page.waitForTimeout(300);
    const after = await ev(id => ({ ver: APP.S.ver, v: BT.ver(id) && { naam: BT.ver(id).naam, st: BT.ver(id).st, units: BT.ver(id).units }, tnk: APP.W('TNK', id).st, c300: APP.W('H10', id).st, n: BT.VERS.length, cm: Object.keys(APP.ST.CM).filter(k => k.startsWith(id + '/')).length, eq: BT.data[id].v['6103'].HIRE[5] === BT.data.FC.v['6103'].HIRE[5] }), V);
    ok(after.ver === V && after.v && after.v.naam === 'FC2 2027' && after.v.st === 'definitief' && JSON.stringify(after.v.units) === '["TNK","H10"]', 'versie, status en deelnemers na herladen', JSON.stringify(after));
    ok(after.tnk === 'goedgekeurd' && after.c300 === 'goedgekeurd' && after.n === 4 && after.cm > 0, 'statussen en toelichtingen na herladen');

    // 8. Rapporten en presentatie werken met FC2
    for (const r of ['start', 'pl', 'kpi', 'kas', 'afwijking', 'trend', 'schip', 'kostenplaats', 'log', 'beheer', 'ronde', 'ga', 'overig', 'dokken', 'afs']) await nav(r);
    await nav('pl');
    ok((await page.textContent('main')).includes('FC2'), 'W&V toont FC2');
    await nav('kas');
    ok(!(await page.textContent('main')).includes('undefined'), 'kasstroom zonder undefined');

    // 9. Terug naar analyse na doorklik
    await nav('schip');
    const drill = await page.$('main [data-act="rgo"][data-to="schepen"]');
    ok(!!drill, 'doorklik naar invoer aanwezig op Per schip');
    if (drill) {
      await drill.click(); await page.waitForTimeout(200);
      ok(await page.$('button[data-act="rback"]') !== null, 'knop Terug naar analyse zichtbaar');
      await page.click('button[data-act="rback"]'); await page.waitForTimeout(200);
      ok(await ev(() => APP.S.route) === 'schip', 'terug op Per schip');
    }
    ok(!errs.length, 'geen fouten in de console', errs.join(' | '));
    await ev(() => localStorage.clear());
  } finally {
    await browser.close();
    srv.kill();
  }
  console.log(fails ? `\n${fails} controle(s) mislukt` : '\nAlle controles geslaagd');
  process.exit(fails ? 1 : 0);
})();
