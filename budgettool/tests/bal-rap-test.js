// Test v5.5: rapport Balans & kasstroom (#kas, alleen lezen), celuitleg bij balans en kasstroom, boekresultaat verkoop in de
// W&V-celuitleg, kasimpact van een scenario en de tegel Netto schuld eind jaar op de startpagina. Elke sectie op een verse pagina.
// Gebruik: node bal-rap-test.js [sectie ...]
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths');
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;

// Het uitlegvenster: waarde, bron, opbouw (som of verschil)
const panel = p => p.evaluate(() => {
  const box = document.querySelector('#hpop:not([hidden]) .cxbox');
  if (!box) return null;
  const b = box.querySelector('.cxv b'), t = box.querySelector('table.cxt');
  const o = { vs: b.textContent.trim(), v: parseFloat(b.dataset.v), src: [...box.querySelectorAll('.cxs')].filter(s => /Bron|Source/.test((s.querySelector('h3') || {}).textContent || '')).map(s => s.textContent).join(''), txt: box.textContent.replace(/\s+/g, ' ') };
  if (t) {
    const rows = [...t.tBodies[0].rows].map(r => parseFloat(r.dataset.v));
    o.op = t.dataset.op; o.tot = t.tFoot ? parseFloat(t.tFoot.rows[0].dataset.v) : null;
    o.calc = o.op === 'sum' ? rows.reduce((a, x) => a + x, 0) : o.op === 'diff' ? rows[0] - rows[1] : NaN;
  }
  return o;
});

const SECTIONS = {
  // rapport: kop, navigatie, tabellen, grafiek, periodeschakelaar, alleen lezen
  async rapport(t) {
    const { ev, ok } = t;
    await t.go('kas');
    const r = await ev(() => ({
      h1: [...document.querySelector('#view h1').childNodes].filter(n => n.nodeName !== 'BUTTON').map(n => n.textContent).join('').trim(),
      nav: [...document.querySelectorAll('a[href="#kas"]')].map(a => a.textContent.replace(/\s+/g, ' ').trim()).join(' | '),
      bs: document.querySelectorAll('#view table.balt[data-sheet="bs"] tbody tr').length,
      cf: document.querySelectorAll('#view table.balt[data-sheet="cf"] tbody tr').length,
      nBS: APP.B.BSL.length, nCF: APP.B.CFL.length,
      liq: [...document.querySelectorAll('#view h2')].some(h => /minimum/.test(h.textContent)) && !!document.querySelector('#view .liqlg'),
      inputs: document.querySelectorAll('#view input, #view select, #view textarea').length,
      txt: document.querySelector('#view').textContent
    }));
    ok(r.h1 === 'Balans & kasstroom', 'kop: ' + r.h1);
    ok(/Balans & kasstroom/.test(r.nav), 'navigatie: ' + r.nav);
    ok(r.bs === r.nBS && r.cf === r.nCF, `Balance Sheet ${r.bs}/${r.nBS} en cash flow statement ${r.cf}/${r.nCF} regels`);
    ok(r.liq, 'liquiditeitsgrafiek met legenda');
    ok(r.inputs === 0, 'alleen lezen: geen invoervelden (' + r.inputs + ')');
    ok(!/undefined|NaN/.test(r.txt), 'geen undefined of NaN');
    ok(/Kas eind jaar/.test(r.txt) && /Netto schuld eind jaar/.test(r.txt) && /Laagste vrije kas/.test(r.txt), 'kerncijfers kas, netto schuld en laagste vrije kas');
    // Jaar | Kwartalen | Maanden
    await t.click('#view [data-act="balper"][data-v="M"]');
    ok(await ev(() => document.querySelectorAll('#view table.balt[data-sheet="cf"] thead th').length === 1 + 12 + 1 + 2), 'Maanden: 12 maandkolommen, jaar, vergelijking en Δ');
    await t.click('#view [data-act="balper"][data-v="Y"]');
    ok(await ev(() => document.querySelectorAll('#view table.balt[data-sheet="cf"] thead th').length === 1 + 1 + 2), 'Jaar: alleen jaar, vergelijking en Δ');
    // de getallen zijn die van de rekenkern
    const y = await ev(() => { const b = APP.B.bal('FC'), c = document.querySelector('#view table.balt[data-sheet="bs"] [data-bx="bs:cash:y"]'); return { cell: c && c.textContent.trim(), ex: APP.F.k(b.bs[11].cash) }; });
    ok(y.cell === y.ex, `Cash at bank 31-12 ${y.cell} = ${y.ex}`);
    // Engels
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'lang'; el.dataset.v = 'en'; document.querySelector('#view').appendChild(el); el.click(); }); await t.p.waitForTimeout(300);
    const en = await ev(() => ({ h1: [...document.querySelector('#view h1').childNodes].filter(n => n.nodeName !== 'BUTTON').map(n => n.textContent).join('').trim(), nav: [...document.querySelectorAll('a[href="#kas"]')].map(a => a.textContent.trim()).join(' | ') }));
    ok(en.h1 === 'Balance sheet & cash flow' && /Balance sheet & cash flow/.test(en.nav), 'Engels: ' + en.h1 + ' · ' + en.nav);
  },
  // Actual 2026 bekeken: alleen de eindbalans per 31-12-2026
  async actual2026(t) {
    const { ev, ok } = t;
    await ev(() => APP.setVer('PY')); await t.go('kas');
    const r = await ev(() => ({ bs: document.querySelectorAll('#view table.balt[data-sheet="bs"]').length, cf: document.querySelectorAll('#view table.balt[data-sheet="cf"]').length, txt: document.querySelector('#view').textContent }));
    ok(r.bs === 1 && r.cf === 0 && /31-12-2026/.test(r.txt) && !/undefined|NaN/.test(r.txt), 'Actual 2026: eindbalans, geen kasstroom');
  },
  // celuitleg: elke cel van de overzichten, met waarde, bron en een opbouw die optelt
  async celuitleg(t) {
    const { ev, ok, p } = t;
    await t.go('kas');
    await t.click('#view [data-bx="cf:other:y"]');
    const o = await panel(p);
    ok(o && /Boekresultaat verkoop Kluut/.test(o.txt), 'other income: boekresultaat verkoop Kluut in de uitleg' + (o ? '' : ' (geen venster)'));
    await p.keyboard.press('Escape');
    for (const per of ['Q', 'M']) {
      await t.click(`#view [data-act="balper"][data-v="${per}"]`);
      const cells = await p.$$('#view td[data-bx][data-act="rcx"]');
      const step = Math.max(1, Math.floor(cells.length / 120));
      let n = 0, tbl = 0; const bad = [];
      for (let i = 0; i < cells.length; i += step) {
        const c = cells[i]; await c.scrollIntoViewIfNeeded(); await c.click();
        const x = await panel(p), ct = (await c.textContent()).trim(), bx = await c.getAttribute('data-bx'); n++;
        if (!x) { bad.push(bx + ': geen venster'); continue; }
        if (x.vs !== ct) bad.push(`${bx}: cel ${ct} ≠ venster ${x.vs}`);
        if (!x.src.trim()) bad.push(bx + ': geen bron');
        if (/undefined|NaN/.test(x.txt)) bad.push(bx + ': undefined/NaN');
        if (x.op) { tbl++; if (!near(x.calc, x.v)) bad.push(`${bx}: opbouw ${x.op} ${x.calc} ≠ ${x.v}`); if (x.tot != null && !near(x.tot, x.v)) bad.push(`${bx}: totaal ${x.tot} ≠ ${x.v}`); }
        await p.keyboard.press('Escape');
      }
      ok(n > 40 && tbl > n / 2 && !bad.length, `celuitleg ${per}: ${n} cellen, ${tbl} met opbouw${bad.length ? '\n     ' + bad.slice(0, 6).join('\n     ') : ''}`);
    }
    // ook op het invoerscherm, alleen de overzichten
    await t.go('bal');
    ok(await ev(() => document.querySelectorAll('#view td[data-bx][data-act="rcx"]').length > 20 && !document.querySelector('#view .grid td[data-act="rcx"]')), 'invoerscherm: overzichtcellen klikbaar, raster niet');
    await t.click('#view [data-act="balper"][data-v="Y"]');
    await t.click('#view [data-bx="bs:fleet:y"]');
    const f = await panel(p);
    ok(f && /Afschrijving schepen en dokkingen/.test(f.txt) && /Boekwaarde verkocht: Kluut/.test(f.txt), 'Fleet 31-12: opbouw met afschrijving en verkochte boekwaarde Kluut');
    await p.keyboard.press('Escape');
    // W&V: other income toont het boekresultaat
    await t.go('pl');
    const oi = await p.$('#view td[data-cx^="mv|oi|all|"][data-cx*="|v|FC|"]');
    ok(!!oi, 'W&V-cel other income gevonden');
    if (oi) {
      await oi.click(); const w = await panel(p);
      const res = await ev(() => APP.B.sales('FC').find(x => x.vid === '6202').res);
      ok(w && /Boekresultaat verkoop Kluut/.test(w.txt) && w.op === 'sum' && near(w.calc, w.v), `W&V other income: boekresultaat verkoop Kluut (${res}) in de opbouw` + (w ? ` · ${w.txt.slice(0, 160)}` : ''));
      await p.keyboard.press('Escape');
    }
  },
  // scenario: laagste vrije kas in de forecastmaanden uit B.bal('FC', sc); bij een lagere utilization lager
  async scenario(t) {
    const { ev, ok } = t;
    await t.go('scenario');
    const tile = () => ev(() => { const k = [...document.querySelectorAll('#view .kpi')].find(x => /Laagste vrije kas/.test(x.querySelector('h3').textContent)); return k ? { v: k.querySelector('.v').textContent.trim(), d: k.querySelector('.d').textContent.trim(), neg: k.querySelector('.d').classList.contains('neg') } : null; });
    const exp = () => ev(() => { const b = APP.B.bal('FC', APP.S.sc), low = b.liq.reduce((a, x, m) => (m > b.am && x.free < a.v ? { v: x.free, m } : a), { v: Infinity, m: 0 }); return { v: APP.F.n(low.v / 1e6, 1), m: APP.B.MND[low.m], raw: low.v, under: low.v < APP.B.data.FC.bal.min }; });
    const a = await tile(), ea = await exp();
    ok(a && a.v.startsWith(ea.v) && a.d.includes(ea.m), `basis: laagste vrije kas ${a && a.v} (verwacht ${ea.v} in ${ea.m})`);
    await ev(() => { APP.S.sc = { ...APP.S.sc, util: -5 }; APP.render(true); }); await t.p.waitForTimeout(200);
    const b = await tile(), eb = await exp();
    ok(b && b.v.startsWith(eb.v) && eb.raw < ea.raw, `utilization −5: ${b && b.v} (verwacht ${eb.v}), lager dan ${ea.v}`);
    // een veel slechter scenario zakt onder het minimum
    await ev(() => { APP.S.sc = { rate: -20, util: -10, opex: 15, ga: 15, fx: 1.25 }; APP.render(true); }); await t.p.waitForTimeout(200);
    const c = await tile(), ec = await exp();
    ok(c && c.v.startsWith(ec.v) && (ec.under ? /onder het minimum/.test(c.d) && c.neg : /boven het minimum/.test(c.d)), `slecht scenario: ${c && c.v} · ${c && c.d}`);
    // ingevulde werkkapitaalstanden blijven, het voorstel volgt het scenario
    const wc = await ev(() => { const B = APP.B, D = B.data.FC.bal; D.wc.stock = D.wc.stock || []; D.wc.stock[6] = 1234567; const x = B.bal('FC', APP.S.sc), y = B.bal('FC'); return { fixed: x.bs[6].stock === 1234567 && y.bs[6].stock === 1234567, prop: x.wc.trrec.prop !== y.wc.trrec.prop, chk: x.bs.every(r => Math.abs(r.chk) < 0.5) }; });
    ok(wc.fixed && wc.prop && wc.chk, `werkkapitaal: ingevulde stand blijft, voorstel Trade receivables volgt het scenario, balans sluit (${JSON.stringify(wc)})`);
  },
  // startpagina: tegel Netto schuld eind jaar met Δ (lager = gunstig) en sparkline
  async startpagina(t) {
    const { ev, ok } = t;
    await t.go('start');
    const r = await ev(() => {
      const B = APP.B, F = APP.F, ver = APP.S.ver, cm = APP.otherVer(), e = B.bal(ver).bs[11], c = B.balClose(cm), nd = x => x.mortgage - x.cash;
      const k = [...document.querySelectorAll('#view .kpi')].find(x => /Netto schuld eind jaar/.test(x.querySelector('h3').textContent));
      return k ? { v: k.querySelector('.v').textContent.trim(), d: k.querySelector('.d').textContent.trim(), cls: k.querySelector('.d').className, svg: !!k.querySelector('svg'), ev: F.n(nd(e) / 1e6, 1), ed: F.dm(nd(e) - nd(c)), good: nd(e) < nd(c) } : null;
    });
    ok(r && r.v.startsWith(r.ev) && r.d.includes(r.ed), `tegel: ${r && r.v} ${r && r.d} (verwacht ${r && r.ev}, ${r && r.ed})`);
    ok(r && r.svg && (r.good ? /pos/.test(r.cls) : /neg/.test(r.cls) || !/pos/.test(r.cls)), `sparkline en kleur (lager = gunstig): ${r && r.cls}`);
    // tegenover Actual 2026: Δ tegenover de stand 31-12-2026
    await ev(() => { APP.S.cmp = 'PY'; APP.render(true); });
    const py = await ev(() => { const k = [...document.querySelectorAll('#view .kpi')].find(x => /Netto schuld eind jaar/.test(x.querySelector('h3').textContent)); return k && k.querySelector('.d').textContent; });
    ok(py && !/undefined|NaN/.test(py), 'tegenover Actual 2026: ' + py);
  },
  // hulp: elke i-knop van Balans & kasstroom opent zijn uitleg, en de begrippen van 5.5 staan in de begrippenlijst
  async hulp(t) {
    const { ev, ok } = t;
    const keys = async () => ev(() => [...document.querySelectorAll('#view button.info')].map(b => b.dataset.k));
    const opens = async k => {
      await t.click(`#view button.info[data-k="${k}"]`);
      const h = await ev(() => { const x = document.querySelector('#hpop:not([hidden]) h2'); return x ? x.textContent.trim() : ''; });
      await t.p.keyboard.press('Escape'); await t.p.waitForTimeout(100);
      return h;
    };
    const want = { bal: ['in.bal', 'bal-kas', 'bal-nd', 'bal-low', 'bal-sale', 'bal-liq', 'bal-up', 'bal-bs', 'bal-cf'], kas: ['r-kas', 'bal-kas', 'bal-liq', 'bal-bs', 'bal-cf'], start: ['st.nd'] };
    for (const [r, ks] of Object.entries(want)) {
      await t.go(r);
      const have = await keys(), miss = ks.filter(k => !have.includes(k));
      ok(!miss.length, `#${r}: i-knoppen ${ks.length - miss.length}/${ks.length}${miss.length ? ' (ontbreekt: ' + miss.join(', ') + ')' : ''}`);
      for (const k of ks.filter(k => have.includes(k))) { const h = await opens(k); ok(h.length > 3, `#${r} ${k}: ${h}`); }
    }
    await t.go('begrippen');
    const txt = await ev(() => document.querySelector('#view').textContent);
    const terms = ['Werkkapitaal', 'Vrije kas', 'Contingency reserve', 'Minimale liquiditeit', 'Netto schuld', 'Boekresultaat verkoop', 'Toewijzing van Fleet', 'Niet verklaard kasverschil'];
    const mt = terms.filter(x => !txt.includes(x));
    ok(!mt.length, `begrippen 5.5: ${terms.length - mt.length}/${terms.length}${mt.length ? ' (ontbreekt: ' + mt.join(', ') + ')' : ''}`);
  }
};

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx);
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('t55r')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); sessionStorage.setItem('t55r', 1); } localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
    const p = await ctx.newPage(), errs = [], res = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(P.url('#start')); await p.waitForTimeout(400);
    const t = {
      p,
      ok: (c, l) => res.push([!!c, l]),
      ev: (f, a) => p.evaluate(f, a),
      go: async r => { await p.evaluate(r => { location.hash = r; }, r); await p.waitForTimeout(350); },
      click: async sel => { await p.click(sel); await p.waitForTimeout(150); }
    };
    console.log(`--- ${name}`);
    try { await fn(t); } catch (e) { res.push([false, 'fout in de sectie: ' + e.message.split('\n')[0]]); }
    res.push([!errs.length, 'geen fouten in de console' + (errs.length ? ': ' + errs.join(' | ').slice(0, 300) : '')]);
    res.forEach(([c, l]) => { console.log((c ? 'OK   ' : 'FOUT ') + l); if (!c) fail++; });
    await ctx.close();
  }
  console.log(fail ? `${fail} FOUT` : 'ALLES OK');
  process.exitCode = fail ? 1 : 0;
  await b.close();
})();
