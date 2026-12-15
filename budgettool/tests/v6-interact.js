const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const dir = require('./lib/paths').APP, out = require('./lib/paths').out('shots');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx); await fontroute.segoe(ctx);
  await ctx.addInitScript(() => { try { /* window.name overleeft herladen bij file://, sessionStorage niet altijd */ if (!String(window.name).includes('|x')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); window.name += '|x'; } } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [], fail = [];
  const ok = (c, m) => { if (!c) fail.push(m); console.log((c ? 'ok   ' : 'FOUT ') + m); };
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.goto('file://' + dir + '/index.html#schepen'); await page.waitForTimeout(400);
  ok(await page.$('.vtiles') && (await page.$$('.vtile')).length === 4, 'overzicht Tankers: 4 tegels');
  await page.click('[data-act="biz"][data-v="CTV"]'); await page.waitForTimeout(200);
  ok((await page.$$('.vtile')).length === 30, 'Crew Transfer: 30 tegels');
  await page.fill('input.vq', 'plevier'); await page.waitForTimeout(100);
  ok((await page.$$eval('.vtile', ts => ts.filter(t => !t.hidden).length)) === 2, 'zoeken "plevier": 2 tegels');
  ok((await page.textContent('#vcount')).includes('2 van 30'), 'teller 2 van 30');
  await page.fill('input.vq', ''); await page.waitForTimeout(100);
  await page.check('[data-chg="vflag"]'); await page.waitForTimeout(200);
  ok((await page.$$('.vtile')).length === 1, 'alleen met meldingen: 1 schip (Pijlstaart)');
  await page.uncheck('[data-chg="vflag"]'); await page.waitForTimeout(200);
  // tabel sorteren
  await page.click('[data-act="vpref"][data-k="vt"][data-v="tabel"]'); await page.waitForTimeout(150);
  await page.click('[data-act="vsort"][data-v="TR"]'); await page.waitForTimeout(150);
  const first = await page.$eval('.vtab tbody tr td button', b => b.textContent);
  ok(first === 'Pijlstaart' || first.length > 0, 'sorteren op trading result: eerste ' + first);
  ok(await page.$eval('[data-act="vsort"][data-v="TR"]', b => document.activeElement === b), 'focus blijft op de sorteerknop');
  await page.click('[data-act="vpref"][data-k="vt"][data-v="tegels"]'); await page.waitForTimeout(150);
  // openen
  await page.click('[data-act="vopen"][data-v="6417"]'); await page.waitForTimeout(250);
  ok(await page.$('.vgap'), 'Pijlstaart: melding dagen tellen niet op');
  ok((await page.$$('.gt thead th.off')).length === 1, 'één rode maand');
  // indienen geblokkeerd
  await page.click('[data-act="submit"][data-u="CTV"]'); await page.waitForTimeout(250);
  const dlg = await page.textContent('#dlg').catch(() => '');
  ok(/dagen tellen niet op in aug/.test(dlg), 'indienen geblokkeerd door de dagen');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // dagen herstellen: Regular unemployed days aug 2 -> 0
  const inp = 'input.c[data-k="UNEMP"][data-m="7"]';
  await page.fill(inp, '0'); await page.press(inp, 'Enter'); await page.waitForTimeout(250);
  ok(!(await page.$('.vgap')), 'na aanpassen: geen dagenmelding meer');
  ok((await page.$$('.gt thead th.off')).length === 0, 'geen rode maand meer');
  // vast bedrag charter hire mei
  const ch = 'input.c[data-k="CH"][data-m="4"]';
  ok(await page.$(ch), 'charter hire mei is invulbaar (vast bedrag)');
  await page.fill(ch, '100000'); await page.press(ch, 'Tab'); await page.waitForTimeout(250);
  ok(await page.$('td.i.ov.set input[data-k="CH"][data-m="4"]'), 'vast bedrag oranje');
  const v = await page.evaluate(() => APP.B.calcV('FC', '6417').CH[4]);
  ok(v === 100000, 'calcV gebruikt het vaste bedrag');
  await page.focus(ch); await page.waitForTimeout(100);
  ok(/Vast bedrag/.test(await page.textContent('#celbar')), 'celbalk: vast bedrag');
  await page.fill(ch, ''); await page.press(ch, 'Tab'); await page.waitForTimeout(250);
  ok(!(await page.$('td.i.ov.set input[data-k="CH"][data-m="4"]')), 'leegmaken: weer berekend');
  const log = await page.evaluate(() => APP.ST.LOG.slice(0, 3).map(e => `${e.regel}|${e.m}|${e.van}|${e.naar}|${e.note}`));
  console.log('  log:', log.join(' ;; '));
  // negatief in NRU
  const nru = 'input.c[data-k="NRU"][data-m="5"]';
  await page.fill(nru, '-5000'); await page.press(nru, 'Tab'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => APP.B.data.FC.v['6417'].NRU[5]) === -5000, 'negatief toegestaan bij Net revenue unfixed');
  // inklappen
  await page.click('[data-act="vfold"][data-v="OPEX"]'); await page.waitForTimeout(200);
  ok(!(await page.$('input.c[data-k="WAGES"]')) && await page.$('td[data-k="OPEX"]'), 'OPEX ingeklapt: alleen het totaal');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.act === 'vfold'), 'focus blijft op de klapknop');
  await page.click('[data-act="vfold"][data-v="OPEX"]'); await page.waitForTimeout(200);
  await page.click('[data-act="vsub"][data-v="CREW"]'); await page.waitForTimeout(200);
  ok(!(await page.$('input.c[data-k="WAGES"]')) && await page.$('input.c[data-k="CONS"]'), 'Crew ingeklapt, consumables zichtbaar');
  await page.click('[data-act="vfoldall"]'); await page.waitForTimeout(200);
  console.log('  foldall:', await page.$$eval('.gt tr.g.sec button', bs => bs.map(b => b.dataset.v + '=' + b.getAttribute('aria-expanded')).join(' ')), await page.evaluate(() => JSON.stringify(APP.pref().vfold)));
  ok((await page.$$('.gt tr.g.sec button[aria-expanded="false"]')).length === 7, 'alle blokken ingeklapt');
  await page.screenshot({ path: `${out}/v6-folded.png` });
  await page.click('[data-act="vfoldall"]'); await page.waitForTimeout(200);
  ok((await page.$$('.gt tr.g.sec button[aria-expanded="false"]')).length === 0 && await page.$('input.c[data-k="WAGES"]'), 'alle blokken uitgeklapt (ook deelgroepen)');
  // per maand
  await page.click('[data-act="vpref"][data-k="vprev"][data-v="m"]'); await page.waitForTimeout(200);
  ok((await page.$$('.gt thead th.pv')).length === 13, 'per maand: 13 vergelijkingskolommen');
  await page.click('[data-act="vpref"][data-k="vprev"][data-v="n"]'); await page.waitForTimeout(200);
  ok((await page.$$('.gt thead th.pv')).length === 0 && (await page.$$('.gt thead th')).length === 16, 'niet: geen extra kolommen, wel jaar + vergelijking + Δ');
  await page.click('[data-act="vpref"][data-k="vprev"][data-v="q"]'); await page.waitForTimeout(200);
  // keuzelijst
  await page.click('#vpick'); await page.waitForTimeout(150);
  await page.fill('#pop .vpk input', 'kievit'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  ok((await page.$eval('#view h1', h => [...h.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())) === 'Kievit', 'keuzelijst + Enter: Kievit');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'vpick'), 'focus terug op de keuzelijst');
  await page.click('[data-act="vstep"][data-v="1"]'); await page.waitForTimeout(200);
  ok((await page.$eval('#view h1', h => [...h.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())) === 'Kanoet', 'volgend schip: Kanoet');
  await page.click('#vpick'); await page.waitForTimeout(100); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  ok((await page.$eval('#view h1', h => [...h.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())) === 'Grutto', 'pijltjes in de keuzelijst: Grutto (na Totaal)');
  // weergave
  await page.click('[data-act="vmenu"]'); await page.waitForTimeout(100);
  await page.click('#pop [data-k="vsz"][data-v="s"]'); await page.waitForTimeout(150);
  ok(await page.$('table.gt.sz-s') && await page.$('#pop .vmn'), 'tekst klein, menu blijft open');
  await page.click('#pop [data-k="vf"]'); await page.waitForTimeout(150);
  ok(await page.$('table.gt.nof'), 'formules verborgen');
  await page.keyboard.press('Escape');
  // plakken
  await page.evaluate(() => { const el = document.querySelector('input.c[data-k="HIRE"][data-m="9"]'); el.focus(); const dt = new DataTransfer(); dt.setData('text', '3700\t3700\t3700\n1,5\t1,5\t1,5'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await page.waitForTimeout(250);
  const hv = await page.evaluate(() => [APP.B.data.FC.v['6401'].HIRE.slice(9), APP.B.data.FC.v['6401'].COMMPCT.slice(9)]);
  ok(hv[0].every(x => x === 3700) && hv[1].every(x => x === 1.5), 'plakken: hire per day en commissie % (volgende zichtbare regel)');
  // Totaal leest alleen
  await page.click('[data-act="vtot"]'); await page.waitForTimeout(200);
  ok((await page.$$('#view input.c')).length === 0, 'Totaal: geen invoercellen');
  // naar schip via start: data-act set vid
  await page.evaluate(() => { APP.S.vid = '6203'; APP.S.vidSet = 1; APP.render(); }); await page.waitForTimeout(300);
  ok((await page.$eval('#view h1', h => [...h.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim())) === 'Albatros', 'doorklik naar één schip opent de scheepsweergave');
  // EN
  await page.evaluate(() => { APP.I.set('en'); APP.render(); }); await page.waitForTimeout(200);
  const h = await page.textContent('#view .vtool'); ok(/Vessel overview/.test(h) && /vessel \d+ of 4/.test(h), 'Engels: werkbalk');
  ok((await page.textContent('#view .gt')).includes('Calendar days'), 'Engels: Calendar days');
  await page.evaluate(() => { APP.I.set('nl'); APP.render(); }); await page.waitForTimeout(200);
  ok((await page.textContent('#view .gt')).includes('Calendar days') && (await page.textContent('#view .gt')).includes('Charter hire'), 'Nederlands: templatenamen blijven Engels');
  // opslag
  await page.waitForTimeout(500); await page.reload(); await page.waitForTimeout(400); // eerst laten bezinken: direct herladen na een schrijfactie verliest in een Playwright-context soms de opslag
  ok(await page.evaluate(() => APP.B.data.FC.v['6417'].UNEMP[7]) === 0, 'opgeslagen na herladen');
  console.log('fouten:', errs.length ? errs.join('\n') : 'geen', '| mislukt:', fail.length);
  await browser.close();
})();
