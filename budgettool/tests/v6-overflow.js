const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const b = await chromium.launch();
  for (const W of [400, 720, 1100]) for (const lang of ['nl', 'en']) {
    const ctx = await b.newContext({ viewport: { width: W, height: 860 } }); await fontroute(ctx);
    await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('bt-lang', l); sessionStorage.setItem('x', 1); } } catch (e) {} }, lang);
    const p = await ctx.newPage();
    await p.goto(require('./lib/paths').url('#schepen')); await p.waitForTimeout(300);
    const chk = async tag => {
      const res = await p.evaluate(() => {
        const W = innerWidth, out = [];
        document.querySelectorAll('#view *, #top *, #pop *').forEach(el => {
          const rc = el.getBoundingClientRect();
          if (rc.right > W + 1 && rc.width > 0) {
            let a = el.parentElement, inScroll = false;
            while (a) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { inScroll = true; break; } a = a.parentElement; }
            if (!inScroll) out.push(el.tagName + '.' + el.className + ' r=' + Math.round(rc.right));
          }
        });
        return { sw: document.documentElement.scrollWidth, out: out.slice(0, 4) };
      });
      const bad = res.sw > W || res.out.length;
      console.log((bad ? 'FOUT ' : 'ok   ') + `${W} ${lang} ${tag} sw=${res.sw} ${res.out.join(' | ')}`);
    };
    await p.click('[data-act="biz"][data-v="CTV"]'); await p.waitForTimeout(200); await chk('overzicht tegels');
    await p.click('[data-act="vpref"][data-k="vt"][data-v="tabel"]'); await p.waitForTimeout(200); await chk('overzicht tabel');
    await p.click('[data-act="vpref"][data-k="vt"][data-v="tegels"]'); await p.waitForTimeout(150);
    await p.click('[data-act="vopen"][data-v="6417"]'); await p.waitForTimeout(250); await chk('schip');
    await p.click('#vpick'); await p.waitForTimeout(150); await chk('keuzelijst open');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    await p.click('[data-act="vmenu"]'); await p.waitForTimeout(150); await chk('weergavemenu open');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    await p.click('[data-act="vpref"][data-k="vprev"][data-v="m"]'); await p.waitForTimeout(200); await chk('vorige per maand');
    await p.click('[data-act="vtot"]'); await p.waitForTimeout(250); await chk('totaal');
    await ctx.close();
  }
  await b.close();
})();
