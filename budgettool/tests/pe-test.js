// Presentatiemodule: voorbeelden per slide, presentatiemodus en pptx-export (CDN onderschept, lokale kopie)
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
const fs = require('fs');
const dir = require('./lib/paths').APP, out = require('./lib/paths').out('out'), shots = require('./lib/paths').out('shots/pe');
const vendor = require.resolve('pptxgenjs/dist/pptxgen.bundle.js');
const lang = process.argv[2] || 'nl', tpls = (process.argv[3] || 'maand,fc,rvc').split(','), scheme = process.argv[4] || 'light';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: scheme, acceptDownloads: false }); await fontroute(ctx); await fontroute.segoe(ctx);
  await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('lset')) { localStorage.setItem('bt-lang', l); localStorage.removeItem('bt-deck-1'); sessionStorage.setItem('lset', '1'); } } catch (e) {} }, lang);
  await ctx.route('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(vendor) }));
  const p = await ctx.newPage(), errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.exposeFunction('__saveNode', (name, b64) => { fs.writeFileSync(out + '/' + name, Buffer.from(b64, 'base64')); return true; });
  await p.goto('file://' + dir + '/index.html#start');
  await p.evaluate(() => { window.__btTestSave = async (fn, blob) => { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); await window.__saveNode(fn, btoa(s)); }; });
  await p.evaluate(() => { location.hash = 'presentatie'; });
  await p.waitForTimeout(300);
  for (const t of tpls) {
    await p.click(`[data-act="peTpl"][data-v="${t}"]`); await p.waitForTimeout(150);
    const n = await p.$$eval('.pe-it', x => x.length);
    if (process.env.PREV) for (let i = 0; i < n; i++) {
      await p.click(`.pe-sel[data-i="${i}"]`); await p.waitForTimeout(120);
      const type = await p.$eval(`.pe-it[data-i="${i}"] .pe-tx b`, e => e.textContent);
      await (await p.$('#pe-prev')).screenshot({ path: `${shots}/${t}-${i + 1}-${lang}${scheme === 'dark' ? '-dark' : ''}.png` });
      console.log(t, i + 1, type);
    }
    await p.click('#pe-dl'); 
    await p.waitForFunction(() => /\b(ok|err)\b/.test(document.querySelector('#pe-msg').className), null, { timeout: 30000 });
    console.log(t, 'export:', await p.$eval('#pe-msg', e => e.textContent));
  }
  if (process.env.SHOW) {
    await p.click(`[data-act="peTpl"][data-v="fc"]`); await p.click(`.pe-sel[data-i="3"]`); await p.waitForTimeout(100);
    await p.click('#pe-show-btn'); await p.waitForTimeout(400);
    console.log('fullscreen:', await p.evaluate(() => !!document.fullscreenElement), 'overlay:', await p.$$eval('.pe-show', x => x.length), 'cnt:', await p.$eval('.pe-cnt', e => e.textContent));
    await p.screenshot({ path: `${shots}/show-1-${lang}.png` });
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
    console.log('after →', await p.$eval('.pe-cnt', e => e.textContent));
    await p.screenshot({ path: `${shots}/show-2-${lang}.png` });
    await p.keyboard.press(' '); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(100);
    console.log('after space ← ←', await p.$eval('.pe-cnt', e => e.textContent));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    console.log('after Esc overlay:', await p.$$eval('.pe-show', x => x.length), 'fullscreen:', await p.evaluate(() => !!document.fullscreenElement));
    if (await p.$$eval('.pe-show', x => x.length)) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); console.log('after 2nd Esc overlay:', await p.$$eval('.pe-show', x => x.length)); }
  }
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
