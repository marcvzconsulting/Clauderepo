// Legt de basislijn vast waartegen 5.5 wordt gecontroleerd (eenmalig gedraaid op 5.4):
//   fixtures/baseline-54.json: netto resultaat, EBITDA en netto-omzet per maand voor FC, BU en PY, vóór (pre) en na (post) reloadAct
//   fixtures/save-54.json: de opslag (localStorage 'bt-proto-3') na één wijziging (hire per day IJsvogel, mei)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths');
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext(); await fontroute(ctx);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('s')) { localStorage.clear(); sessionStorage.setItem('s', 1); } localStorage.setItem('bt-lang', 'nl'); localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(P.url('#start')); await p.waitForTimeout(500);
  const base = await p.evaluate(() => {
    const B = window.BT, pick = () => Object.fromEntries(['FC', 'BU', 'PY'].map(v => { const L = B.pl(v); return [v, { nr: L.nr, ebitda: L.ebitda, net: L.net }]; }));
    const pre = pick(); B.reloadAct(); const post = pick();
    return Object.fromEntries(['FC', 'BU', 'PY'].map(v => [v, { pre: pre[v], post: post[v] }]));
  });
  fs.writeFileSync(path.join(__dirname, 'fixtures/baseline-54.json'), JSON.stringify(base, null, 1));
  // verse pagina voor de opslag (zonder reloadAct)
  const p2 = await (await b.newContext()).newPage(); await fontroute(p2.context());
  await p2.goto(P.url('#schepen')); await p2.waitForTimeout(500);
  const save = await p2.evaluate(() => {
    const A = window.APP, x = A.B.data.FC.v['6103'].HIRE[4];
    A.apply([{ path: ['v', '6103', 'HIRE', 4], v: x + 500, unit: 'TNK', obj: 'IJsvogel', regel: 'Hire per day', m: 4, fmt: n => A.F.n(+n) }], 'Hire per day IJsvogel');
    A.save(); return localStorage.getItem('bt-proto-3');
  });
  fs.writeFileSync(path.join(__dirname, 'fixtures/save-54.json'), save);
  const s = a => Math.round(a.reduce((t, x) => t + x, 0));
  console.log('FC nr', s(base.FC.pre.nr), '| BU nr', s(base.BU.pre.nr), '| PY nr', s(base.PY.pre.nr), '| FC nr na herladen', s(base.FC.post.nr), '| opslag', save.length, 'tekens | fouten', errs.length ? errs : 'geen');
  await b.close();
})();
