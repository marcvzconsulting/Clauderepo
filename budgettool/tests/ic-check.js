const { chromium } = require('playwright'); const fontroute = require('./lib/fontroute'); const path = require('path');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); await fontroute(p); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => { try { localStorage.setItem('bt-tour', 'x'); localStorage.setItem('bt-lang', 'nl'); } catch (e) {} });
  await p.goto('file://' + require('./lib/paths').INDEX + '#pl'); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const B = window.APP.B, S = B.sum, out = {};
    for (const ver of ['FC', 'BU', 'PY']) {
      const g = B.pl(ver), biz = B.BIZ.map(x => B.pl(ver, x.id));
      let trx = 0, tr = 0, ic = 0;
      B.VES.forEach(v => { const c = B.calcV(ver, v.id); trx += S(c.TRX); tr += S(c.TR); ic += S(c.CO) + S(c.INSFEE) + S(c.SMFI) + S(c.ICTFEE); });
      out[ver] = {
        tr: Math.round(S(g.tr)), trxV: Math.round(trx), trg: Math.round(S(g.trg)), trV: Math.round(tr), ic: Math.round(-S(g.ic)), icV: Math.round(ic),
        bizSum: Math.round(biz.reduce((s, p) => s + S(p.tr), 0)),
        ebitdaChk: Math.round(S(g.ebitda) - S(g.tr) - S(g.ga)),
        netChk: Math.round(S(g.net) - S(g.hire) - S(g.othr) - S(g.comm) - S(g.voy)),
        opexChk: Math.round(S(g.opex) - B.OPX.reduce((s, k) => s + S(g[k]), 0)),
        nr: Math.round(S(g.nr))
      };
    }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  const txt = await p.locator('main').innerText();
  console.log('W&V bevat Geheugenpost:', /Geheugenpost/.test(txt), '| Trading result excl. fees:', /Trading result excl\. fees/.test(txt), '| C&O fee als W&V-regel:', /C&O fee \(internal\)/.test(txt));
  console.log((txt.match(/Geconsolideerd op basis[^\n]*/) || [''])[0].slice(0, 260));
  console.log('fouten', errs); await b.close(); })();
