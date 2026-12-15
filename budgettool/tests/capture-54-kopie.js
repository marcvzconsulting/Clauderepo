// Legt een tweede 5.4-opslag vast (eenmalig gedraaid op de 5.4-app): een forecast die uit het Budget is gekopieerd.
//   fixtures/save-54-kopie.json: { id, naam, nr, save } met nr = netto resultaat per maand van die forecast in 5.4
// Gebruik: node capture-54-kopie.js <map met de 5.4-app, bv. uit git archive ddef7ef budgettool/app>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const fontroute = require('./lib/fontroute');
const dir = process.argv[2];
if (!dir || !fs.existsSync(path.join(dir, 'index.html'))) { console.log('geef de map met de 5.4-app'); process.exit(1); }
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(); await fontroute(ctx);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('s')) { localStorage.clear(); sessionStorage.setItem('s', 1); } localStorage.setItem('bt-lang', 'nl'); localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.resolve(dir, 'index.html') + '#start'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const B = window.BT, A = window.APP;
    if (B.balMigrate) return { err: 'dit is geen 5.4-app' };
    const v = B.addVer({ naam: 'FC2 2027', kind: 'fc', from: 'BU' });
    A.save();
    return { id: v.id, naam: v.naam, nr: B.pl(v.id).nr, save: localStorage.getItem('bt-proto-3') };
  });
  if (r.err) { console.log(r.err); process.exit(1); }
  fs.writeFileSync(path.join(__dirname, 'fixtures/save-54-kopie.json'), JSON.stringify(r));
  console.log(r.naam, r.id, 'nr', Math.round(r.nr.reduce((t, x) => t + x, 0)), '| opslag', r.save.length, 'tekens | fouten', errs.length ? errs : 'geen');
  await b.close();
})();
