// Overflow op alle routes, per breedte en taal
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
const ROUTES = 'start,schepen,ga,dokken,afs,overig,bal,pl,kpi,kas,schip,kostenplaats,fte,afwijking,verkenner,scenario,trend,tabellen,presentatie,export,ronde,proces,checks,status,log,beheer,begrippen,release,principes'.split(',');
(async () => {
  const b = await chromium.launch(); let bad = 0, n = 0;
  for (const W of [400, 720, 1100, 1440]) for (const lang of ['nl', 'en']) {
    const ctx = await b.newContext({ viewport: { width: W, height: 860 } }); await fontroute(ctx);
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('bt-lang', l); sessionStorage.setItem('x', 1); } } catch (e) {} }, lang);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(require('./lib/paths').url('#start')); await p.waitForTimeout(300);
    for (const r of ROUTES) {
      await p.evaluate(r => (location.hash = r), r); await p.waitForTimeout(160); n++;
      const res = await p.evaluate(() => {
        const W = innerWidth, out = [];
        document.querySelectorAll('#view *, #top *').forEach(el => {
          const rc = el.getBoundingClientRect();
          if (rc.right > W + 1 && rc.width > 0) {
            let a = el.parentElement, inScroll = false;
            while (a) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { inScroll = true; break; } a = a.parentElement; }
            if (!inScroll) out.push(el.tagName + '.' + el.className + ' r=' + Math.round(rc.right));
          }
        });
        const t = document.querySelector('#view') ? document.querySelector('#view').innerText : '';
        return { sw: document.documentElement.scrollWidth, out: out.slice(0, 3), undef: /undefined|NaN/.test(t) };
      });
      if (res.sw > W || res.out.length || res.undef) { bad++; console.log(`FOUT ${W} ${lang} ${r} sw=${res.sw} ${res.undef ? 'undefined/NaN ' : ''}${res.out.join(' | ')}`); }
    }
    if (errs.length) { bad++; console.log(`FOUT ${W} ${lang} pagefouten: ${errs.slice(0, 3).join(' | ')}`); }
    await ctx.close();
  }
  console.log(`${n} schermen gecontroleerd, ${bad} problemen`);
  await b.close();
})();
