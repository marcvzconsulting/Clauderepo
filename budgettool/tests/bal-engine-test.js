// Test v5.5: rekenkern voor verkoop van schepen, balans en kasstroom (via window.BT in de browser).
// Elke sectie draait op een verse pagina. Gebruik: node bal-engine-test.js [sectie ...]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths');
const base = require('./fixtures/baseline-54.json');
const SAVE54 = fs.readFileSync(path.join(__dirname, 'fixtures/save-54.json'), 'utf8');

// Elke sectie: async (ev) => [[voorwaarde, label], ...]; ev(fn, arg) draait fn(B, arg) in de pagina met B = window.BT
const SECTIONS = {
  async verkoop(ev) {
    return ev((B, base) => {
      const out = [];
      const ok = (c, t) => out.push([!!c, t]);
      const s = B.sales('FC')[0], sb = B.sales('BU')[0];
      ok(s && sb && s.res === 160000 && sb.res === 420000, `boekresultaat Kluut exact (FC ${s && s.res}, BU ${sb && sb.res})`);
      ['FC', 'BU', 'PY'].forEach(v => {
        const nr = B.pl(v).nr, d = nr.map((x, m) => x - base[v].pre.nr[m]);
        ok(d.every(x => Math.abs(x) < 0.5), `netto resultaat ${v} per maand ongewijzigd (max Δ ${Math.max(...d.map(Math.abs)).toFixed(2)})`);
      });
      ok(JSON.stringify(B.data.FC.fleet['6202']) === '[0,8]' && JSON.stringify(B.data.FC.fleet0['6202']) === '[0,11]', `vlooteinde Kluut uit de verkoop (fleet ${JSON.stringify(B.data.FC.fleet['6202'])}, fleet0 ${JSON.stringify(B.data.FC.fleet0['6202'])})`);
      ok(JSON.stringify(B.data.BU.fleet['6202']) === '[0,11]', 'Budget: Kluut tot en met december in de vloot');
      ok(B.pl('FC').oiSale[8] === 160000 && B.pl('FC').oi[8] === 160000 && B.data.FC.top.oi[8] === 0, 'other income sep = boekresultaat, handmatige invoer 0');
      ok(B.saleRes('BU')[11] === 420000 && B.saleRes('BU').filter(Boolean).length === 1, 'boekresultaat Budget in december');
      ok(Math.abs(B.vesBv('FC', '6202', 8) - (5500000 - 55000 - 160000)) < 0.5, 'boekwaarde Kluut op de verkoopdatum');
      ok(B.data.FC.vbv['6104'] === 11860000 && B.data.FC.vbv['6101'] > 0 && B.data.BU.vbv['6101'] === B.data.FC.vbv['6101'] + B.data.FC.afs['6101'].bv, 'scheepsboekwaarden: Zeemeeuw in aanbouw, Budget incl. dokboekwaarde');
      // verkoopmaand verschuiven (direct op de data; de route via het scherm test bal-ui-test)
      B.data.FC.sale['sale-6202'].m = 6; B.data.FC.fleet['6202'] = B.fleetFor('FC', '6202', 6);
      const a = B.calcAfs('FC', '6202'), c = B.calcV('FC', '6202');
      ok(JSON.stringify(B.data.FC.fleet['6202']) === '[0,6]' && a.sold && a.sold.m === 6, 'verkoop in juli: vlooteinde juli');
      ok(a.sch[7] === 0 && a.dok[7] === 0 && a.schIn[7] > 0 && !c.inF[7] && !c.TR[7], 'na de verkoop geen afschrijving, geen vloot, geen trading result');
      ok(B.saleRes('FC')[6] === B.sales('FC')[0].res && !B.saleRes('FC')[8], 'boekresultaat schuift mee naar juli');
      ok(JSON.stringify(B.fleetFor('FC', '6202', null)) === '[0,11]', 'zonder verkoop: vlootperiode uit de vlootplanning');
      return out;
    }, base);
  }
};

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext(); await fontroute(ctx);
    const init = name === 'migratie54' ? SAVE54 : null;
    await ctx.addInitScript(s => { try { if (!sessionStorage.getItem('t55')) { localStorage.clear(); if (s) localStorage.setItem('bt-proto-3', s); sessionStorage.setItem('t55', 1); } localStorage.setItem('bt-lang', 'nl'); localStorage.setItem('bt-tour', 'x'); } catch (e) {} }, init);
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(P.url('#start')); await p.waitForTimeout(400);
    const ev = (f, arg) => p.evaluate(([src, a]) => (0, eval)('(' + src + ')')(window.BT, a), [f.toString(), arg]);
    console.log(`--- ${name}`);
    let res;
    try { res = await fn(ev, p); } catch (e) { res = [[false, 'fout in de sectie: ' + e.message.split('\n')[0]]]; }
    res.push([!errs.length, 'geen fouten in de console' + (errs.length ? ': ' + errs.join(' | ').slice(0, 300) : '')]);
    res.forEach(([c, t]) => { console.log((c ? 'OK   ' : 'FOUT ') + t); if (!c) fail++; });
    await ctx.close();
  }
  console.log(fail ? `${fail} FOUT` : 'ALLES OK');
  process.exitCode = fail ? 1 : 0;
  await b.close();
})();
