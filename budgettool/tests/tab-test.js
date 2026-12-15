// Test v5.6: zelf rapporttabellen bouwen (#tabellen, APP.TB) en de tabellen op slides. Elke sectie op een verse pagina.
// Gebruik: node tab-test.js [sectie ...]
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), serve = require('./lib/serve');

const SECTIONS = {
  // waarden: elke cel = mv() of B.bal(), Δ en Δ %, @ver/@cmp, onbekende versie
  async waarden(t) {
    const { ev, ok } = t;
    const r = await ev(() => {
      const TB = APP.TB, d = TB.examples().find(x => x.id === 'vb-wv'), g = TB.resolve(d);
      const ni = g.cols.map((c, i) => (c.kind === 'num' ? i : -1)).filter(i => i >= 0), vi = g.cols.map((c, i) => (c.kind === 'var' ? i : -1)).filter(i => i >= 0);
      const row = g.body.find(b => b.cells[0].t === 'EBITDA'), cols = d.kolommen.filter(k => !k.leeg), col0 = cols[0];
      const a = APP.R.mv('FC', 'ebitda', 'all', TB.months('FY')), b = APP.R.mv('BU', 'ebitda', 'all', TB.months('FY'));
      return { cell: row.cells[ni[0]].t, want: APP.F.n(APP.R.mv(TB.verOf(col0.ver), 'ebitda', 'all', TB.months(col0.per)) / 1000), st: row.st, hr: g.head.length,
        d: row.cells[vi[0]].t, dWant: APP.F.n((a - b) / 1000), dp: row.cells[vi[1]].t, dpWant: APP.F.p(((a - b) / Math.abs(b)) * 100, 1), nr: g.body.find(x => x.cells[0].t === 'Netto resultaat').st };
    });
    ok(r.cell === r.want && r.st === 'sub' && r.hr === 3 && r.nr === 'tot', `W&V: EBITDA ${r.cell} = mv ${r.want}, stijl sub, Netto resultaat tot, 3 kopregels`);
    ok(r.d === r.dWant && r.dp === r.dpWant, `verschil FC1 − Budget: ${r.d} = ${r.dWant}, Δ % ${r.dp} = ${r.dpWant}`);
    // balans: Actual 2026 FY = balClose('PY'), budget = bal('BU').bs[laatste maand]; kasstroom: opening/closing zijn standen, de rest een som
    ok(await ev(() => {
      const TB = APP.TB;
      return TB.value({ bron: 'bs', k: 'cash' }, { ver: 'PY', per: 'FY' }, 'all') === BT.balClose('PY').cash
        && TB.value({ bron: 'bs', k: 'cash' }, { ver: 'BU', per: 'Q2' }, 'all') === BT.bal('BU').bs[5].cash
        && TB.value({ bron: 'bs', k: 'cash' }, { ver: 'PY', per: 'Q2' }, 'all') === null
        && TB.value({ bron: 'cf', k: 'opening' }, { ver: 'FC', per: 'Q2' }, 'all') === BT.bal('FC').cf[3].opening
        && TB.value({ bron: 'cf', k: 'closing' }, { ver: 'FC', per: 'Q2' }, 'all') === BT.bal('FC').cf[5].closing
        && Math.abs(TB.value({ bron: 'cf', k: 'net' }, { ver: 'FC', per: 'Q2' }, 'all') - [3, 4, 5].reduce((s, m) => s + BT.bal('FC').cf[m].net, 0)) < 1e-6
        && TB.value({ bron: 'cf', k: 'net' }, { ver: 'PY', per: 'FY' }, 'all') === null;
    }), 'balans = stand eind periode, kasstroom = som; Actual 2026 alleen FY-balans, geen kasstroom per maand');
    ok(await ev(() => APP.TB.months('YTD').join() === '0,1,2' && APP.TB.months('REST').join() === '3,4,5,6,7,8,9,10,11' && APP.TB.months('m7').join() === '7' && APP.TB.months('Q3').join() === '6,7,8' && APP.TB.months('FY').length === 12), 'perioden: maand, kwartaal, FY, YTD, REST');
    // KPI in eigen opmaak, k USD met "-" onder 0,5k
    const k = await ev(() => { const TB = APP.TB, g = TB.gridOf({ titel: 'T', kop1: '', kop2: '', hr: 2, cols: [{ boven: 'FY', label: 'x', groep: '' }], vTitel: '', vlabels: [], rows: [] });
      return { util: TB.fmt({ bron: 'kpi', k: 'util' }, 91.234), small: TB.fmt({ bron: 'pl', k: 'tr' }, 499), big: TB.fmt({ bron: 'pl', k: 'tr' }, -1234567), nul: TB.fmt({ bron: 'pl', k: 'tr' }, null), g: !!g }; });
    ok(k.util === APP_P(91.234) && k.small === '-' && k.big === '−1.235' && k.nul === '–', 'opmaak: KPI eigen eenheid, k USD zonder decimalen, "-" onder 0,5k, "–" zonder waarde · ' + JSON.stringify(k));
    ok(await ev(() => APP.TB.verOf('@ver') === APP.S.ver && APP.TB.verOf('@cmp') === APP.otherVer() && APP.TB.verOf('V7') === null && APP.TB.verOf('PY') === 'PY'), '@ver, @cmp, vaste en onbekende versie');
    const w = await ev(() => { const d = APP.TB.examples()[0]; d.kolommen[0] = { ver: 'V7', per: 'FY', boven: null, label: null, groep: null }; const g = APP.TB.resolve(d); return { t: g.body.find(b => b.st !== 'kop').cells[2].t, warn: g.warn.join(' ') }; });
    ok(w.t === '–' && /Kolom 1: versie bestaat niet meer, kies een andere/.test(w.warn), 'onbekende versie: – en melding · ' + w.warn);
  },
  // filter: regels die niet bestaan tonen '–'; per object één regel per schip; kopregels volgens §6.5
  async filter(t) {
    const { ev, ok } = t;
    const f = await ev(() => { const TB = APP.TB, v = BT.VES[0].id; return [TB.value({ bron: 'bs', k: 'cash' }, { ver: 'FC', per: 'FY' }, v), TB.value({ bron: 'pl', k: 'ga' }, { ver: 'FC', per: 'FY' }, v), TB.value({ bron: 'pl', k: 'tr' }, { ver: 'FC', per: 'FY' }, v), TB.value({ bron: 'cf', k: 'net' }, { ver: 'FC', per: 'FY' }, 'TNK')]; });
    ok(f[0] === null && f[1] === null && typeof f[2] === 'number' && f[3] === null, 'filter schip: balans en G&A null, trading result een getal; kasstroom per business null');
    ok(await ev(() => { const TB = APP.TB; return /groep/i.test(TB.whyNot({ bron: 'bs', k: 'cash' }, BT.VES[0].id) || '') && /schip/i.test(TB.whyNot({ bron: 'pl', k: 'ga' }, BT.VES[0].id) || '') && TB.whyNot({ bron: 'pl', k: 'tr' }, BT.VES[0].id) === null; }), 'reden bij een regel die niet bestaat');
    const h0 = await ev(() => { const d = APP.TB.examples().find(x => x.id === 'vb-hire'), g = APP.TB.resolve(d); return { n: g.body.filter(b => b.st !== 'sep' && b.st !== 'blank').length, want: BT.VES.filter(v => v.biz === d.filter).length, names: g.body.map(b => b.cells[0].t), ves: BT.VES.filter(v => v.biz === d.filter).map(v => v.naam), c1: g.body[0].cells[2].t,
      w1: APP.R.MM('rate').f(APP.R.mv('FC', 'rate', BT.VES.filter(v => v.biz === d.filter)[0].id, [0, 1, 2])) }; });
    ok(h0.n === h0.want && h0.names.join() === h0.ves.join() && h0.c1 === h0.w1, `Hire per day per schip: één regel per schip van de business (${h0.names.join(', ')}), ${h0.c1} = ${h0.w1}`);
    const h = await ev(() => {
      const g = APP.TB.gridOf({ titel: 'T', kop1: 'a', kop2: 'b', hr: 3, cols: [{ boven: 'Q1', label: 'Budget', groep: '2027' }, { boven: 'Q2', label: 'Budget', groep: '2027' }, { boven: 'FY', label: 'FC1', groep: '2027', gapBefore: true }], vTitel: 'Variance', vlabels: ['FC1 vs Budget'],
        rows: [{ st: 'n', label: 'x', v: ['1', '2', '3'], d: ['4'] }, { st: 'sep', label: '', v: [], d: [] }, { st: 'n', label: 'y', v: ['1', '2', '3'], d: [''] }, { st: 'sep', label: '', v: [], d: [] }, { st: 'n', label: 'z', v: ['1', '2', '3'], d: ['5'] }] });
      const g2 = APP.TB.gridOf({ titel: 'T', kop1: 'a', kop2: 'b', hr: 2, cols: [{ boven: 'FY', label: 'Budget', groep: '2027' }], vTitel: '', vlabels: [], rows: [] });
      return { kinds: g.cols.map(c => c.kind).join(), grp: g.head[0].filter(c => c.kind === 'grp').map(c => c.t + ':' + c.span).join(), vt: g.head[1].find(c => c.kind === 'vt'), blank: g.head[0].find(c => c.kind === 'blank'), k2: g.head[2][0], vl: g.head[2].find(c => c.kind === 'vl'), g2: g2.head.map(r => r[0].t), g2it: g2.head[1][0].it, sep1: g.body[1].sepVar, sep2: g.body[3].sepVar, hv: g.body[1].hasVar };
    });
    ok(h.kinds === 'lab,gap,num,num,gap,num,gap,var' && h.grp === '2027:2,2027:1' && h.vt.span === 1 && h.vt.t === 'Variance' && h.blank && h.k2.it && h.vl.it && h.g2.join() === 'T,a' && h.g2it && h.sep1 === false && h.sep2 === true && h.hv === false, 'kopregels en lege kolommen volgens §6.5 · ' + JSON.stringify(h));
  }
};
// huisstijl (§6.5): kleuren, lettertypen, lege kolommen, regelstijlen; de tabel blijft wit in donkere modus
SECTIONS.huisstijl = async t => {
  const { ev, ok, p } = t;
  const put = (id, g) => ev(([id, g]) => { let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; document.body.append(el); } el.innerHTML = APP.TB.html(g ? APP.TB.gridOf(g) : APP.TB.resolve(APP.TB.examples()[0])).s; }, [id, g]);
  await put('tbx');
  const cs = (q, prop) => ev(([q, prop]) => { const el = document.querySelector(q); return el ? getComputedStyle(el)[prop] : 'GEEN ' + q; }, [q, prop]);
  const s = { head: await cs('#tbx th.tb-title', 'backgroundColor'), headC: await cs('#tbx th.tb-title', 'color'), titleW: await cs('#tbx th.tb-title', 'fontWeight'), sub: await cs('#tbx tr.tb-sub td', 'backgroundColor'), subW: await cs('#tbx tr.tb-sub td', 'fontWeight'),
    tot: await cs('#tbx tr.tb-tot td', 'backgroundColor'), totC: await cs('#tbx tr.tb-tot td', 'color'), gap: await cs('#tbx th.tb-gap', 'backgroundColor'), gapB: await cs('#tbx td.tb-gap', 'borderBottomStyle'), font: await cs('#tbx table.tb', 'fontFamily'), num: await cs('#tbx tr.tb-n td.r', 'fontFamily'), lab: await cs('#tbx tr.tb-n td.l', 'fontFamily'),
    k2: await cs('#tbx th.tb-k2', 'fontStyle'), grpSpan: await ev(() => [...document.querySelectorAll('#tbx th.tb-grp')].map(x => x.colSpan).join()) };
  ok(s.head === 'rgb(31, 112, 193)' && s.headC === 'rgb(255, 255, 255)' && +s.titleW >= 700 && s.sub === 'rgb(189, 215, 238)' && +s.subW >= 700 && s.tot === 'rgb(31, 112, 193)' && s.totC === 'rgb(255, 255, 255)' && /255, 255, 255|rgba\(0, 0, 0, 0\)/.test(s.gap) && s.gapB === 'none' && /Calibri|Carlito/.test(s.font) && /Segoe UI|Selawik/.test(s.num) && /Calibri|Carlito/.test(s.lab) && s.k2 === 'italic' && s.grpSpan === '1,5,5', 'huisstijlkleuren, lettertypen en samengevoegde groepscellen · ' + JSON.stringify(s));
  // regelstijlen band, total, sep (met en zonder verschillen eronder), kop, vet
  await put('tby', { titel: 'T', kop1: 'a', kop2: '', hr: 2, cols: [{ boven: 'FY', label: 'B', groep: '' }, { boven: 'FY', label: 'F', groep: '' }], vTitel: 'Variance', vlabels: ['F vs B'],
    rows: [{ st: 'band', label: 'band', v: ['1', '2'], d: ['1'] }, { st: 'sep', label: '' }, { st: 'total', label: 'tot', v: ['1', '2'], d: ['1'] }, { st: 'sep', label: '' }, { st: 'kop', label: 'Kop', v: ['9', '9'], d: ['9'] }, { st: 'n', b: 1, label: 'vet', v: ['1', '2'], d: [''] }, { st: 'blank', label: '' }] });
  const r = await ev(() => {
    const rows = [...document.querySelectorAll('#tby tbody tr')], g = (i, q) => rows[i].querySelector(q), cs = (el, k) => getComputedStyle(el)[k];
    return { band: cs(g(0, 'td.l'), 'backgroundColor'), bandGap: cs(g(0, 'td.tb-gap'), 'backgroundColor'), sepL: cs(g(1, 'td.l'), 'borderBottomStyle'), sepV1: cs(g(1, 'td.v'), 'borderBottomStyle'), sepGap: cs(g(1, 'td.tb-gap'), 'borderBottomStyle'),
      totT: cs(g(2, 'td.r'), 'borderTopStyle'), totB: cs(g(2, 'td.r'), 'borderBottomStyle'), totW: cs(g(2, 'td.l'), 'fontWeight'), sepV2: cs(g(3, 'td.v'), 'borderBottomStyle'),
      kop: [...rows[4].querySelectorAll('td.r')].map(x => x.textContent).join(''), kopW: cs(g(4, 'td.l'), 'fontWeight'), vet: cs(g(5, 'td.r'), 'fontWeight'), blank: rows[6].textContent.trim(), cls: rows.map(x => x.className).join(' ') };
  });
  ok(r.band === 'rgb(242, 242, 242)' && /255, 255, 255|rgba\(0, 0, 0, 0\)/.test(r.bandGap) && r.sepL === 'dotted' && r.sepV1 === 'dotted' && r.sepGap === 'none' && r.sepV2 === 'none' && r.totT === 'solid' && r.totB === 'double' && +r.totW >= 700 && r.kop === '' && +r.kopW >= 700 && +r.vet >= 700 && r.blank === '', 'regelstijlen band, total, sep, kop, vet en blank · ' + JSON.stringify(r));
  await put('tbz', { titel: 'T', kop1: '', kop2: '', hr: 2, cols: [{ boven: 'FY', label: 'B', groep: '' }], vTitel: 'V', vlabels: ['d'], rows: [{ st: 'sep', label: '' }, { st: 'n', label: 'x', v: ['1'], d: ['5'] }] });
  ok((await ev(() => getComputedStyle(document.querySelector('#tbz tr.tb-sep td.v')).borderBottomStyle)) === 'dotted', 'scheidingslijn loopt door onder het verschilblok als de regel eronder verschillen heeft');
  // donkere modus: de tabel blijft wit met zwarte tekst
  await p.emulateMedia({ colorScheme: 'dark' }); await ev(() => { document.documentElement.dataset.theme = 'dark'; });
  const dk = await ev(() => { const tb = document.querySelector('#tbx table.tb'), td = document.querySelector('#tbx tr.tb-n td.r'); return [getComputedStyle(tb).backgroundColor, getComputedStyle(td).color, getComputedStyle(document.querySelector('#tbx th.tb-title')).backgroundColor]; });
  ok(dk[0] === 'rgb(255, 255, 255)' && dk[1] === 'rgb(0, 0, 0)' && dk[2] === 'rgb(31, 112, 193)', 'donker: tabel blijft wit, tekst zwart, kop blauw · ' + dk.join(' | '));
};
const APP_P = x => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x) + '%';

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch(), srv = await serve();
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); await fontroute(ctx);
    await ctx.addInitScript(() => { try { if (!String(window.name).includes('|t56')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); window.name += '|t56'; } localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
    const p = await ctx.newPage(), errs = [], res = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(srv.url('#start')); await p.waitForTimeout(400);
    const t = {
      p, srv,
      ok: (c, l) => res.push([!!c, l]),
      ev: (f, a) => p.evaluate(f, a),
      go: async r => { await p.evaluate(r => { location.hash = '#' + r; }, r); await p.waitForTimeout(350); },
      click: async sel => { await p.click(sel); await p.waitForTimeout(150); },
      confirm: async () => { await p.click('#dlgf button[value="ok"]'); await p.waitForTimeout(200); },
      cancel: async () => { await p.click('#dlgf button[value="cancel"]'); await p.waitForTimeout(200); }
    };
    console.log(`--- ${name}`);
    try { await fn(t); } catch (e) { res.push([false, 'fout in de sectie: ' + e.message.split('\n')[0]]); }
    res.push([!errs.length, 'geen fouten in de console' + (errs.length ? ': ' + errs.join(' | ').slice(0, 300) : '')]);
    res.forEach(([c, l]) => { console.log((c ? 'OK   ' : 'FOUT ') + l); if (!c) fail++; });
    await ctx.close();
  }
  console.log(fail ? `${fail} FOUT` : 'ALLES OK');
  process.exitCode = fail ? 1 : 0;
  await b.close(); await srv.close();
})();
