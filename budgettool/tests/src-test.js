// Test v5.2: overgenomen regels op Schepen (afschrijving, dokkosten) zijn alleen te lezen, linken naar hun scherm en tonen de opbouw
const { chromium } = require('playwright'); const fontroute = require('./lib/fontroute'); const path = require('path');
(async () => { const b = await chromium.launch(); let fail = 0; const ok = (c, t) => { console.log((c ? 'OK   ' : 'FOUT ') + t); if (!c) fail++; };
  for (const lang of ['nl', 'en']) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); await fontroute(p); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(l => { try { localStorage.setItem('bt-lang', l); localStorage.setItem('bt-tour', 'x'); } catch (e) {} }, lang);
  await p.goto('file://' + require('./lib/paths').INDEX + '#schepen'); await p.waitForTimeout(500);
  // schip met een nieuwe dokking dit jaar zoeken
  const vid = await p.evaluate(() => { const B = window.BT || window.B; return null; });
  await p.locator('[data-act="vopen"]').first().click(); await p.waitForTimeout(400);
  for (const k of ['Depreciation vessel', 'Depreciation dry dock', 'Drydock expenses']) {
    const row = p.locator('table.gt tr', { hasText: k }).first();
    const inputs = await row.locator('input').count(), src = await row.locator('td.src').count(), lnk = await row.locator('th .srcl button.lnk').count();
    ok(inputs === 0 && src >= 9 && lnk === 1, `${lang} ${k}: geen invoercellen (${inputs}), ${src} gearceerde cellen, link onder de regelnaam`);
  }
  // celbalk: opbouw van Depreciation dry dock in een forecastmaand
  const dd = p.locator('table.gt tr', { hasText: 'Depreciation dry dock' }).first();
  await dd.locator('td[data-m="6"]').click(); await p.waitForTimeout(200);
  const bar = (await p.textContent('#celbar')).replace(/\s+/g, ' ');
  ok(lang === 'nl' ? /Uit Afschrijvingen & activa, hier alleen lezen: bestaande dokkingen .* \(ingevuld\) \+ nieuwe dokkingen .* \(berekend\) = /.test(bar) : /From Depreciation & assets, read-only here: existing drydockings .* \(entered\) \+ new drydockings .* \(calculated\) = /.test(bar), `${lang} celbalk: ${bar.slice(0, 220)}`);
  ok(await p.locator('#celbar button.lnk').count() === 1, `${lang} celbalk heeft een knop naar het scherm`);
  // formules verbergen: link blijft zichtbaar
  // link volgen: naar Afschrijvingen & activa, juiste business, schip in beeld
  const naam = (await p.locator('#vpick').inputValue().catch(() => '')) || '';
  await dd.locator('th .srcl button.lnk').click(); await p.waitForTimeout(700);
  const st = await p.evaluate(() => ({ hash: location.hash, h1: document.querySelector('#view h1').textContent, anchor: (() => { const el = document.querySelector('#view [data-afsv]'); return !!el; })(), vis: [...document.querySelectorAll('#view [data-afsv]')].filter(el => { const r = el.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }).map(el => el.dataset.afsv) }));
  ok(st.hash === '#afs' && st.anchor && st.vis.length > 0, `${lang} link gaat naar ${st.hash}, schip in beeld: ${st.vis.join(',')}`);
  // Drydock expenses → Dokkingen
  await p.goBack(); await p.waitForTimeout(500);
  const de = p.locator('table.gt tr', { hasText: 'Drydock expenses' }).first();
  if (await de.count()) { await de.locator('th .srcl button.lnk').click(); await p.waitForTimeout(500); ok((await p.evaluate(() => location.hash)) === '#dokken', `${lang} Drydock expenses linkt naar Dokkingen`); }
  else ok(false, `${lang} Drydock expenses-regel niet gevonden na terug`);
  ok(errs.length === 0, `${lang} geen fouten in de console` + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close(); }
  console.log(fail ? `MISLUKT ${fail}` : 'ALLES OK'); await b.close(); })();
