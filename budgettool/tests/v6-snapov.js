const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
(async () => {
  const dir = require('./lib/paths').APP;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx);
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); sessionStorage.setItem('x', 1); } } catch (e) {} });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('file://' + dir + '/index.html#schepen'); await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const A = window.APP, out = {};
    A.S.role = 'tnk'; // maakt niet uit voor snap
    const st = A.snap.list('TNK', 'FC').find(s => s.kind === 'start');
    out.startHasOv = Object.keys(st.d).filter(k => k.includes(':ov:')).length;
    A.apply([{ path: ['v', '6101', 'ov', 'CH', 5], v: 123456, unit: 'TNK', obj: 'Test', regel: 'Charter hire', m: 5, fmt: x => String(x) }], 'test', '', 'FC');
    const cur = A.snap.cur('TNK', 'FC');
    out.curKey = cur.d['v:6101:ov:CH'];
    const df = A.snap.diff(st, cur).filter(x => x.key.includes(':ov:'));
    out.diff = df.map(x => [x.key, x.regel, x.m, x.old, x.nu, x.ov]);
    // momentopname nemen met vast bedrag, vast bedrag wissen, momentopname herstellen
    const sn = A.snap.take('TNK', 'FC', 'excel', 'test');
    A.apply([{ path: ['v', '6101', 'ov', 'CH', 5], v: undefined, unit: 'TNK', obj: 'Test', regel: 'Charter hire', m: 5, fmt: x => String(x) }], 'wis', '', 'FC');
    out.afterClear = A.B.data.FC.v['6101'].ov.CH[5];
    A.snap.restore(sn.id);
    out.afterRestore = A.B.data.FC.v['6101'].ov.CH[5];
    A.snap.restore(st.id);
    out.afterStart = A.B.data.FC.v['6101'].ov.CH[5];
    out.calc = A.B.calcV('FC', '6101').ovr.CH[5];
    return out;
  });
  console.log(JSON.stringify(r)); console.log('fouten:', errs.length ? errs : 'geen');
  await browser.close();
})();
