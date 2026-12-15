// Test v5.6: zelf rapporttabellen bouwen (#tabellen, APP.TB) en de tabellen op slides. Elke sectie op een verse pagina.
// Gebruik: node tab-test.js [sectie ...]
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), serve = require('./lib/serve');
const fs = require('fs'), path = require('path'), JSZip = require('jszip'), P = require('./lib/paths');
const OUT = P.out('out-tab');
const fresh = re => { fs.readdirSync(OUT).filter(f => re.test(f)).forEach(f => fs.unlinkSync(path.join(OUT, f))); };
const waitFile = async (p, re) => { for (let i = 0; i < 300; i++) { const f = fs.readdirSync(OUT).find(x => re.test(x)); if (f) return path.join(OUT, f); await p.waitForTimeout(50); } return null; };
// alle slide-XML van een pptx, in volgorde
const slidesXml = async file => { const z = await JSZip.loadAsync(fs.readFileSync(file)), n = Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length, out = []; for (let i = 1; i <= n; i++) out.push(await z.file(`ppt/slides/slide${i}.xml`).async('string')); return out; };
const xmlText = x => (x.match(/<a:t>[^<]*<\/a:t>/g) || []).map(y => y.slice(5, -6)).join(' ');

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
// scherm: navigatie, voorbeelden, toevoegen met knoppen, instellen, verplaatsen, verwijderen, toetsenbord, grenzen
const cur = t => t.ev(() => APP.TB.get(APP.S.tb.cur));
SECTIONS.scherm = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  ok(await ev(() => !!document.querySelector('#nav a[href="#tabellen"]') && /Tabellen bouwen/.test(document.querySelector('#view h1').textContent)), 'navigatie onder Rapporten en kop');
  ok(await ev(() => APP.TB.all().map(d => d.id).join() === 'vb-wv,vb-bs,vb-cf,vb-hire' && document.querySelectorAll('#view select[data-chg="tbCur"] option').length === 4 && !!document.querySelector('#view .tb-wrap table.tb')), 'vier voorbeelden bij de eerste keer, de eerste getoond');
  await t.click('#view [data-act="tbNew"]'); await t.confirm();
  let d = await cur(t);
  ok(d && d.naam === 'Nieuwe tabel' && !d.kolommen.length && !d.regels.length && (await ev(() => /Sleep kolommen hierheen/.test(document.querySelector('#view .tb-wrap').textContent))), 'nieuwe lege tabel met sleepzones');
  await t.click('#view .tb-tile[data-kind="col"] [data-act="tbAdd"]');
  await t.click('#view .tb-tile[data-kind="row"][data-k="ebitda"] [data-act="tbAdd"]');
  await t.click('#view .tb-tile[data-kind="row"][data-k="nr"] [data-act="tbAdd"]');
  d = await cur(t);
  ok(d.kolommen.length === 1 && d.kolommen[0].ver === '@ver' && d.kolommen[0].per === 'Q1' && d.regels.map(r => r.k).join() === 'ebitda,nr' && d.regels[1].stijl === 'tot' && d.regels[0].stijl === 'sub', 'toegevoegd met +; standaardstijlen sub en tot');
  ok(await ev(() => { const td = [...document.querySelectorAll('#view tbody tr')][0].querySelector('td.r'); return td && td.textContent === APP.F.n(APP.R.mv(APP.S.ver, 'ebitda', 'all', [0, 1, 2]) / 1000); }), 'cijfer in de tabel = mv() van de bekeken versie');
  await t.click('#view tr[data-ri="1"] [data-act="tbSel"]');
  ok(await ev(() => !!document.querySelector('#view .tb-set select[data-f="stijl"]') && document.querySelector('#view tr[data-ri="1"]').classList.contains('tb-on')), 'regel gekozen: instellingen getoond');
  await t.click('#view [data-act="tbMove"][data-d="-1"]');
  ok((await cur(t)).regels.map(r => r.k).join() === 'nr,ebitda', 'regel omhoog');
  await p.selectOption('#view .tb-set select[data-f="stijl"]', 'band'); await p.waitForTimeout(150);
  await p.fill('#view .tb-set input[data-f="label"]', 'Nettowinst'); await p.press('#view .tb-set input[data-f="label"]', 'Tab'); await p.waitForTimeout(450); // de tabel wordt na typen vertraagd hertekend
  d = await cur(t);
  ok(d.regels[0].stijl === 'band' && d.regels[0].label === 'Nettowinst' && (await ev(() => document.querySelector('#view tr[data-ri="0"]').classList.contains('tb-band') && /Nettowinst/.test(document.querySelector('#view tr[data-ri="0"]').textContent))), 'stijl en eigen label ingesteld');
  await t.click('#view [data-act="tbRem"]');
  ok((await cur(t)).regels.map(r => r.k).join() === 'ebitda', 'regel verwijderd');
  // kolom instellen: periode, kop, lege kolom ervoor; tweede kolom en verschil
  await t.click('#view th[data-ci="0"] [data-act="tbSel"]');
  await p.selectOption('#view .tb-set select[data-f="ver"]', 'BU'); await p.waitForTimeout(150);
  await p.selectOption('#view .tb-set select[data-f="per"]', 'FY'); await p.waitForTimeout(150);
  d = await cur(t);
  ok(d.kolommen[0].ver === 'BU' && d.kolommen[0].per === 'FY' && (await ev(() => [...document.querySelectorAll('#view th.tb-boven')].map(x => x.textContent).join() === 'FY' && [...document.querySelectorAll('#view th.tb-label')].map(x => x.textContent).join() === 'Budget')), 'kolom: versie Budget, periode FY, koppen automatisch');
  await p.selectOption('#view .tb-pal select[data-chg="tbPv"]', 'FC'); await p.waitForTimeout(150);
  await t.click('#view .tb-tile[data-kind="col"][data-per="FY"] [data-act="tbAdd"]');
  await t.click('#view .tb-tile[data-kind="var"][data-soort="d"] [data-act="tbAdd"]');
  d = await cur(t);
  ok(d.kolommen.length === 2 && d.kolommen[1].ver === 'FC' && d.verschillen.length === 1 && d.verschillen[0].a === d.kolommen[0].id && d.verschillen[0].b === d.kolommen[1].id, 'tweede kolom FC1 FY en een verschil, voorgevuld met de eerste twee kolommen');
  await p.selectOption('#view .tb-set select[data-f="a"]', d.kolommen[1].id); await p.selectOption('#view .tb-set select[data-f="b"]', d.kolommen[0].id); await p.waitForTimeout(150);
  const dv = await ev(() => { const td = document.querySelector('#view tbody td.v'); return [td.textContent, APP.F.n((APP.R.mv('FC', 'ebitda', 'all', APP.TB.months('FY')) - APP.R.mv('BU', 'ebitda', 'all', APP.TB.months('FY'))) / 1000)]; });
  ok(dv[0] === dv[1] && (await ev(() => /FC1 vs Budget/.test(document.querySelector('#view th.tb-vl').textContent))), `verschil FC1 − Budget ${dv[0]} = ${dv[1]}, label automatisch`);
  await t.click('#view th[data-ci="1"] [data-act="tbSel"]');
  await p.check('#view .tb-set input[data-f="gap"]'); await p.waitForTimeout(150);
  ok(await ev(() => APP.TB.get(APP.S.tb.cur).kolommen.filter(k => k.leeg).length === 1 && document.querySelectorAll('#view thead tr:nth-child(2) th.tb-gap').length === 3), 'lege kolom ervoor: drie lege kolommen (na het label, ervoor, vóór het verschilblok)');
  // toetsenbord: Enter op een + voegt toe
  await p.focus('#view .tb-tile[data-kind="row"][data-k="tr"] [data-act="tbAdd"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  ok((await cur(t)).regels.map(r => r.k).join() === 'ebitda,tr', 'toetsenbord: Enter op + voegt de regel toe');
  // grens: 40 kolommen
  await ev(() => { const d = APP.TB.get(APP.S.tb.cur); d.kolommen = Array.from({ length: 40 }, (x, i) => ({ id: 'c' + i, ver: 'FC', per: 'FY' })); d.verschillen = []; APP.TB.put(d); APP.render(true); });
  await t.click('#view .tb-tile[data-kind="col"] [data-act="tbAdd"]');
  ok((await cur(t)).kolommen.length === 40 && (await ev(() => /Maximaal 40 kolommen/.test(document.getElementById('toast').textContent))), 'grens: 41e kolom geweigerd met melding');
  // verwijderen vraagt bevestiging
  const id = await ev(() => APP.S.tb.cur);
  await t.click('#view [data-act="tbDel"]'); await t.cancel();
  ok(await ev(id => !!APP.TB.get(id), id), 'verwijderen geannuleerd: tabel blijft');
  await t.click('#view [data-act="tbDel"]'); await t.confirm();
  ok(await ev(id => !APP.TB.get(id) && APP.TB.all().length === 4 && APP.S.tb.cur === 'vb-hire' && !!document.querySelector('#view table.tb'), id), 'verwijderd na bevestiging; de buurtabel is gekozen');
};
// opslag: blijft na herladen; kapotte opslag start met de voorbeelden; Voorbeelden herstellen
SECTIONS.opslag = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await t.click('#view [data-act="tbNew"]'); await t.confirm();
  await t.click('#view .tb-tile[data-kind="col"] [data-act="tbAdd"]');
  const id = await ev(() => APP.S.tb.cur);
  await p.reload(); await p.waitForTimeout(400); await t.go('tabellen');
  ok(await ev(id => APP.S.tb.cur === id && APP.TB.get(id).kolommen.length === 1 && APP.TB.all().length === 5, id), 'na herladen: tabel en keuze bewaard');
  for (const [bad, l] of [['{x', 'geen JSON'], [JSON.stringify({ v: 1, tabellen: 7 }), 'tabellen geen lijst'], [JSON.stringify({ v: 9 }), 'onbekende versie']]) {
    await ev(bad => localStorage.setItem('bt-tab-1', bad), bad); await p.reload(); await p.waitForTimeout(400); await t.go('tabellen');
    ok(await ev(() => APP.TB.all().map(d => d.id).join() === 'vb-wv,vb-bs,vb-cf,vb-hire' && !!document.querySelector('#view table.tb')), `kapotte opslag (${l}): start met de voorbeelden`);
  }
  await ev(() => localStorage.setItem('bt-tab-1', JSON.stringify({ v: 1, cur: 'x1', tabellen: [{ id: 'x1', naam: 'Oud', kolommen: [{ ver: 'FC', per: 'FY' }, { ver: 'BU', per: 'XX' }], verschillen: [{ a: 0, b: 1, soort: 'd' }], regels: [{ k: 'tr' }, { bron: 'pl', k: 'tr', stijl: 'raar' }, { bron: 'pl', k: 'bestaatniet' }, { stijl: 'sep' }, null] }] })));
  await p.reload(); await p.waitForTimeout(400); await t.go('tabellen');
  const d = await cur(t);
  ok(d && d.id === 'x1' && d.regels.length === 2 && d.regels[0].stijl === 'sub' && d.regels[1].stijl === 'sep' && d.kolommen[1].per === 'FY' && d.verschillen[0].a === d.kolommen[0].id && d.verschillen[0].b === d.kolommen[1].id && d.kopRegels === 3, 'oude of halve definitie: kapotte regels overgeslagen, stijl en periode hersteld, verschil met indexen omgezet naar kolommen');
  await ev(() => APP.TB.del('vb-bs'));
  await t.click('#view [data-act="tbReset"]'); await t.confirm();
  ok(await ev(() => ['vb-wv', 'vb-bs', 'vb-cf', 'vb-hire', 'x1'].every(id => APP.TB.get(id))), 'Voorbeelden herstellen: de vier voorbeelden terug, eigen tabel blijft');
};
// taal: automatische koppen volgen de taal, eigen teksten blijven, balansregels blijven Engels
SECTIONS.taal = async t => {
  const { ev, ok } = t;
  await t.go('tabellen');
  await ev(() => { const d = APP.TB.get('vb-wv'); d.kolommen.find(k => k.ver === 'FC' && k.per === 'Q1').label = 'Mijn kop'; APP.TB.put(d); APP.render(true); });
  const nl = await ev(() => ({ vt: document.querySelector('#view th.tb-vt').textContent, lab: [...document.querySelectorAll('#view th.tb-label')].map(x => x.textContent).join('|'), nr: !!document.querySelector('#view tr[data-ri="11"]') && document.querySelector('#view tr[data-ri="11"] td.l').textContent }));
  await ev(() => APP.ACT.lang({ dataset: { v: 'en' } })); await t.p.waitForTimeout(250);
  const en = await ev(() => ({ vt: document.querySelector('#view th.tb-vt').textContent, lab: [...document.querySelectorAll('#view th.tb-label')].map(x => x.textContent).join('|'), nr: document.querySelector('#view tr[data-ri="11"] td.l').textContent, h1: document.querySelector('#view h1').textContent }));
  ok(nl.vt === 'Verschil' && en.vt === 'Variance' && /Mijn kop/.test(en.lab) && /Budget/.test(en.lab) && /Actual/.test(en.lab) && nl.nr === 'Netto resultaat' && en.nr === 'Net result' && /Build tables/.test(en.h1), 'taal: Verschil → Variance, Netto resultaat → Net result, eigen kop blijft · ' + JSON.stringify([nl, en]));
  await ev(() => { APP.S.tb.cur = 'vb-bs'; APP.ACT.lang({ dataset: { v: 'nl' } }); }); await t.p.waitForTimeout(250);
  ok(await ev(() => /Cash at bank/.test(document.querySelector('#view .tb-wrap').textContent) && /TOTAL ASSETS/.test(document.querySelector('#view .tb-wrap').textContent)), 'balansregels blijven Engels in het Nederlands');
};
// smal: 400 px, bouwstenen boven de tabel achter een knop, geen horizontale overloop van de pagina
SECTIONS.smal = async t => {
  const { ev, ok, p } = t;
  await p.setViewportSize({ width: 400, height: 800 }); await t.go('tabellen'); await p.waitForTimeout(200);
  ok(await ev(() => document.documentElement.scrollWidth <= 400), 'geen horizontale overloop op 400 px · ' + (await ev(() => document.documentElement.scrollWidth)));
  ok(!(await p.isVisible('#view .tb-tile[data-kind="col"] [data-act="tbAdd"]')), 'bouwstenen ingeklapt');
  await t.click('#view [data-act="tbPal"]');
  ok(await p.isVisible('#view .tb-tile[data-kind="col"] [data-act="tbAdd"]'), 'knop Bouwstenen opent de tegels');
  const n0 = (await cur(t)).kolommen.length;
  await t.click('#view .tb-tile[data-kind="col"] [data-act="tbAdd"]');
  ok((await cur(t)).kolommen.length === n0 + 1 && (await ev(() => document.documentElement.scrollWidth <= 400)), '+ werkt op 400 px, nog steeds geen overloop');
};
// kopiëren voor Excel: koppen, labels en opgemaakte getallen, gescheiden door tabs
SECTIONS.kopieer = async t => {
  const { ev, ok } = t;
  await t.go('tabellen');
  await ev(() => { window.__cp = null; navigator.clipboard.writeText = async s => { window.__cp = s; }; });
  await t.click('#view [data-act="tbCopy"]');
  const s = await ev(() => window.__cp || '');
  const want = await ev(() => APP.F.n(APP.R.mv('FC', 'ebitda', 'all', APP.TB.months('FY')) / 1000));
  const line = s.split('\n').find(x => x.startsWith('EBITDA\t')) || '';
  ok(/^W&V groep/.test(s) && s.split('\n').length === 15 && line.split('\t').includes(want) && !/\t\t\t/.test(line), 'TSV met 3 kopregels en 12 regels, EBITDA met ' + want + ' · ' + line.slice(0, 120));
};
// slepen: tegels naar de kop- en regelzone, invoegpositie, verkeerde zone geweigerd, herschikken van regels en kolommen
SECTIONS.slepen = async t => {
  const { ev, ok, p } = t;
  const drag = async (from, to, pos) => { await p.dragAndDrop(from, to, pos ? { targetPosition: pos } : {}); await p.waitForTimeout(200); };
  const top = { x: 20, y: 2 };
  await t.go('tabellen'); await t.click('#view [data-act="tbNew"]'); await t.confirm();
  await drag('#view .tb-tile[data-kind="col"] >> nth=0', '#view .tb-hz');
  await drag('#view .tb-tile[data-kind="row"][data-k="ebitda"] >> nth=0', '#view .tb-rz');
  await drag('#view .tb-tile[data-kind="row"][data-k="nr"] >> nth=0', '#view tr[data-ri="0"]', top);
  let d = await cur(t);
  ok(d.kolommen.length === 1 && d.regels.map(r => r.k).join() === 'nr,ebitda', 'kolom en regels gesleept, invoegpositie gerespecteerd · ' + d.kolommen.length + ' · ' + d.regels.map(r => r.k));
  await drag('#view .tb-tile[data-kind="row"][data-k="tr"] >> nth=0', '#view .tb-hz');
  d = await cur(t);
  ok(d.kolommen.length === 1 && d.regels.length === 2, 'regeltegel in de kopzone: geweigerd');
  await drag('#view .tb-tile[data-kind="col"] >> nth=1', '#view .tb-rz');
  ok((await cur(t)).kolommen.length === 1, 'kolomtegel in de regelzone: geweigerd');
  await drag('#view tr[data-ri="1"]', '#view tr[data-ri="0"]', top);
  ok((await cur(t)).regels.map(r => r.k).join() === 'ebitda,nr', 'regels herschikt door te slepen · ' + (await cur(t)).regels.map(r => r.k));
  await drag('#view tr[data-ri="0"]', '#view tr[data-ri="1"]', { x: 20, y: 14 });
  ok((await cur(t)).regels.map(r => r.k).join() === 'nr,ebitda', 'regel naar onder de volgende gesleept');
  // twee kolommen: Q2 achter Q1, dan Q2 naar vóór Q1
  const w0 = (await p.locator('#view th[data-ci="0"].tb-label').boundingBox()).width;
  await drag('#view .tb-tile[data-kind="col"][data-per="Q2"]', '#view th[data-ci="0"].tb-label', { x: w0 - 3, y: 6 });
  d = await cur(t);
  ok(d.kolommen.map(k => k.per).join() === 'Q1,Q2', 'kolom rechts van het midden: erachter · ' + d.kolommen.map(k => k.per));
  await drag('#view th[data-ci="1"].tb-label', '#view th[data-ci="0"].tb-label', { x: 2, y: 6 });
  d = await cur(t);
  ok(d.kolommen.map(k => k.per).join() === 'Q2,Q1', 'kolommen herschikt door te slepen · ' + d.kolommen.map(k => k.per));
  await drag('#view .tb-tile[data-kind="var"] >> nth=0', '#view .tb-hz');
  ok((await cur(t)).verschillen.length === 1, 'verschiltegel in de kopzone: verschil toegevoegd');
  const wv = (await p.locator('#view th[data-vi="0"]').boundingBox()).width;
  await drag('#view .tb-tile[data-kind="var"][data-soort="dp"]', '#view th[data-vi="0"]', { x: wv - 3, y: 6 });
  ok((await cur(t)).verschillen.map(v => v.soort).join() === 'd,dp', 'tweede verschil achteraan');
  await drag('#view th[data-vi="1"]', '#view th[data-vi="0"]', { x: 2, y: 6 });
  ok((await cur(t)).verschillen.map(v => v.soort).join() === 'dp,d', 'verschillen herschikt door te slepen · ' + (await cur(t)).verschillen.map(v => v.soort));
  ok(await ev(() => !document.querySelector('#view .tb-ins, #view .tb-over')), 'geen invoeglijn meer na het loslaten');
};
// presentatie: een eigen-tabelslide toevoegen en een tabel kiezen
const addEigen = async (t, id) => {
  await t.go('presentatie');
  await t.p.selectOption('#pe-addsel', 'eigen'); await t.click('[data-act="peAdd"]');
  if (id) { await t.p.selectOption('#pe-tab', id); await t.p.waitForTimeout(250); }
};
const download = async t => {
  fresh(/\.pptx$/);
  await t.click('#pe-dl');
  await t.p.waitForFunction(() => /\b(ok|err)\b/.test(document.querySelector('#pe-msg').className), null, { timeout: 30000 });
  return { f: await waitFile(t.p, /\.pptx$/), msg: await t.ev(() => document.querySelector('#pe-msg').className + ' · ' + document.querySelector('#pe-msg').textContent) };
};
SECTIONS.slide = async t => {
  const { ev, ok, p } = t;
  await addEigen(t);
  const opts = await ev(() => [...document.querySelectorAll('#pe-tab option')].map(o => o.value).join());
  ok(['vb-wv', 'vb-bs', 'vb-cf', 'vb-hire'].every(x => opts.includes(x)), 'keuzelijst #pe-tab met de vier voorbeelden · ' + opts);
  await p.selectOption('#pe-tab', 'vb-bs'); await p.waitForTimeout(250);
  const r = await ev(() => ({ tb: !!document.querySelector('#pe-prev table.tb'), txt: document.querySelector('#pe-prev').textContent, t: document.querySelector('#pe-prev .ps-t').textContent, link: (document.querySelector('.pe-ed a[href="#tabellen"]') || {}).textContent || '', name: document.querySelector('.pe-it.cur .pe-tx b').textContent }));
  const want = await ev(() => { const d = APP.TB.get('vb-bs'); return d.kop[0] || d.naam; });
  ok(r.tb && /Cash at bank/.test(r.txt) && r.t === want && r.name === 'Eigen tabel', 'voorbeeld toont de tabel in huisstijl met de tabeltitel · ' + r.t);
  ok(/Bewerken in Tabellen bouwen/.test(r.link), 'link Bewerken in Tabellen bouwen');
  ok(await ev(() => JSON.parse(localStorage.getItem('bt-deck-1')).decks.maand.some(s => s.type === 'eigen' && s.tab === 'vb-bs')), 'de slide bewaart de gekozen tabel');
  // toelichting: tabel links, toelichting rechts
  await p.fill('#pe-b', 'Punt een\nPunt twee'); await p.waitForTimeout(250);
  ok(await ev(() => !!document.querySelector('#pe-prev .ps-panel') && document.querySelector('#pe-prev .ps-tbw').getBoundingClientRect().width < document.querySelector('#pe-prev .ps').getBoundingClientRect().width * 0.62), 'met toelichting: tabel links, toelichting rechts');
  await t.click('.pe-ed a[href="#tabellen"]'); await p.waitForTimeout(250);
  ok(await ev(() => APP.S.route === 'tabellen' && APP.S.tb.cur === 'vb-bs'), 'de link opent de gekozen tabel in Tabellen bouwen');
};
SECTIONS.pptx = async t => {
  const { ok } = t;
  await addEigen(t, 'vb-bs');
  await t.p.selectOption('#pe-addsel', 'eigen'); await t.click('[data-act="peAdd"]'); await t.p.selectOption('#pe-tab', 'vb-wv'); await t.p.waitForTimeout(250);
  const { f, msg } = await download(t);
  ok(f && /ok/.test(msg), 'pptx gemaakt · ' + msg);
  if (!f) return;
  const xs = await slidesXml(f), x = xs.find(s => /Cash at bank/.test(xmlText(s)) && /<a:tbl>/.test(s) && /1F70C1/.test(s)) || '';
  ok(x, 'slide met de eigen tabel (Cash at bank) als echte tabel');
  ok(/srgbClr val="1F70C1"/.test(x) && /srgbClr val="BDD7EE"/.test(x), 'kopkleur 1F70C1 en subtotaal BDD7EE');
  const xw = xs.find(s => /<a:tbl>/.test(s) && /Netto resultaat/.test(xmlText(s)) && /1F70C1/.test(s)) || '';
  ok(/gridSpan="\d+"/.test(xw), 'samengevoegde groepskop in de W&V-tabel (gridSpan)');
  ok(/typeface="Calibri"/.test(x), 'Calibri in de tabel');
  ok(!/C4320A/.test(x), 'geen rood in de tabel');
};
SECTIONS.tegroot = async t => {
  const { ev, ok } = t;
  await ev(() => {
    const TB = APP.TB, w = TB.get('vb-wv');
    TB.put({ id: 'breed', naam: 'Breed', kop: ['Breed'], kopRegels: 3, filter: 'all', kolommen: Array.from({ length: 40 }, (_, i) => ({ id: 'c' + i, ver: 'FC', per: 'm' + (i % 12) })), verschillen: [], regels: w.regels.slice(0, 3) });
    TB.put({ id: 'lang', naam: 'Lang', kop: ['Lang'], kopRegels: 2, filter: 'all', kolommen: [{ id: 'a', ver: 'FC', per: 'FY' }], verschillen: [], regels: Array.from({ length: 80 }, () => ({ bron: 'pl', k: 'ebitda' })) });
  });
  await addEigen(t, 'lang');
  let r = await ev(() => ({ w: (document.querySelector('#view .pe-warn') || {}).textContent || '', b: (document.querySelector('.pe-it.cur .pe-badge') || {}).textContent || '' }));
  ok(/past niet/i.test(r.w) && /80 regels/.test(r.w), 'voorbeeld waarschuwt: past niet, 80 regels · ' + r.w);
  ok(/past niet/i.test(r.b), 'badge bij de slide · ' + r.b);
  await t.p.selectOption('#pe-tab', 'breed'); await t.p.waitForTimeout(250);
  r = await ev(() => (document.querySelector('#view .pe-warn') || {}).textContent || '');
  ok(/past niet/i.test(r) && /40 kolommen/.test(r), 'te breed: past niet, 40 kolommen · ' + r);
  const fv = await ev(() => { const g = APP.TB.resolve(APP.TB.get('vb-wv')), f = APP.TB.fit(g, [0.5, 1.75, 12.33, 4.95]); return f; });
  ok(fv.pt <= 9 && fv.pt >= 6 && !fv.over.rows && !fv.over.cols && Math.abs(fv.rowH - (fv.pt * 1.22 + 1.2) / 72) < 1e-9, 'W&V-voorbeeld past op de slide · ' + fv.pt + ' pt');
  const { f, msg } = await download(t);
  ok(f && /ok/.test(msg), 'download lukt toch · ' + msg);
};
SECTIONS.weg = async t => {
  const { ev, ok } = t;
  await addEigen(t, 'vb-cf');
  await ev(() => { APP.TB.del('vb-cf'); APP.render(true); }); await t.p.waitForTimeout(250);
  ok(/Tabel bestaat niet meer/.test(await ev(() => document.querySelector('#pe-prev').textContent)), 'voorbeeld: Tabel bestaat niet meer');
  const nOn = await ev(() => { const x = JSON.parse(localStorage.getItem('bt-deck-1')); return x.decks[x.tpl].filter(s => s.on).length; });
  const { f, msg } = await download(t);
  const n = f ? (await slidesXml(f)).length : -1;
  ok(n === nOn - 1, `pptx zonder de slide: ${n} van ${nOn} · ${msg}`);
};
// slidesstijl: de bestaande tabelslides (rvc) in huisstijl: blauwe kop, k USD zonder decimalen, geen rood/blauw, ondertitel zonder "gunstig"
SECTIONS.slidesstijl = async t => {
  const { ev, ok } = t;
  await t.go('presentatie');
  await t.click('[data-act="peTpl"][data-v="rvc"]');
  for (const type of ['wv', 'vloot', 'balans', 'kasstroom', 'afwijkingen']) {
    const i = await ev(ty => JSON.parse(localStorage.getItem('bt-deck-1')).decks.rvc.findIndex(s => s.type === ty), type);
    await t.click(`.pe-sel[data-i="${i}"]`);
    const s = await ev(() => {
      const tb = document.querySelector('#pe-prev table.tb'); if (!tb) return null;
      const td = [...tb.querySelectorAll('td.r')].map(x => x.textContent).filter(Boolean);
      return { head: getComputedStyle(tb.querySelector('thead th:not(.tb-gap)')).backgroundColor, dec: td.some(x => /,\d$/.test(x)), red: !!tb.querySelector('.neg,.pos'), sub: document.querySelector('#pe-prev').textContent, old: !!document.querySelector('#pe-prev table.ps-tb') };
    });
    ok(s && s.head === 'rgb(31, 112, 193)' && !s.red && !s.old && (type === 'vloot' || !s.dec) && /k USD|USD k/.test(s.sub) && !/gunstig|favourable/.test(s.sub), `${type}: huisstijl, k USD zonder decimalen, geen kleur · ` + JSON.stringify(s && { ...s, sub: s.sub.slice(0, 140) }));
  }
  const i = await ev(() => JSON.parse(localStorage.getItem('bt-deck-1')).decks.rvc.findIndex(s => s.type === 'wv'));
  await t.click(`.pe-sel[data-i="${i}"]`);
  const r = await ev(() => {
    const tr = [...document.querySelectorAll('#pe-prev table.tb tbody tr')].find(x => x.querySelector('td.l').textContent === 'EBITDA');
    return { got: tr && tr.querySelector('td.r').textContent, want: APP.F.n(APP.R.mv(APP.S.ver, 'ebitda', 'all', APP.period().idx) / 1000) };
  });
  ok(r.got === r.want, `W&V-slide: EBITDA kolom 1 = mv() in k USD · ${r.got} / ${r.want}`);
};
// uitleg: celuitleg op een eigen tabel, i-knop bij de kop, release notes 5.6 en de nieuwe begrippen
SECTIONS.uitleg = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await ev(() => { APP.S.tb.cur = 'vb-wv'; APP.render(true); }); await p.waitForTimeout(250);
  const cell = await ev(() => {
    const tr = [...document.querySelectorAll('#view table.tb tbody tr')].find(x => (x.querySelector('td.l') || {}).textContent === 'EBITDA');
    const td = tr && tr.querySelector('td.r[data-act="rcx"]');
    if (td) td.setAttribute('data-testcell', '1');
    return !!td;
  });
  ok(cell, 'EBITDA-cel in de eigen tabel is klikbaar voor de celuitleg');
  if (cell) {
    await t.click('#view td[data-testcell]');
    const box = await ev(() => { const x = document.querySelector('#hpop:not([hidden]) .cxbox'); return x ? document.querySelector('#hpop').textContent : ''; });
    const vn = await ev(() => BT.vn(APP.TB.verOf(APP.TB.get('vb-wv').kolommen[0].ver)));
    ok(/EBITDA/.test(box) && box.includes(vn), `celuitleg noemt EBITDA en de versie (${vn}) · ${box.slice(0, 120)}`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  }
  await t.click('#view h1 button[data-act="info"][data-k="tabellen"]');
  const info = await ev(() => { const x = document.querySelector('#hpop:not([hidden])'); return x ? x.textContent : ''; });
  ok(/Tabellen bouwen/.test(info) && /Lege kolom/.test(info), 'i-knop: uitleg over Tabellen bouwen met begrippen · ' + info.slice(0, 120));
  await p.keyboard.press('Escape');
  await t.go('release');
  const rl = await ev(() => ({ h1: document.querySelector('#view h1').textContent.trim(), v: [...new Set([...document.querySelectorAll('table.relt td .note')].map(x => x.textContent.trim()))].slice(0, 3).join() }));
  ok(rl.h1 === 'Versie 5.6 van 22 april 2027: 3 wijzigingen, alle getest en gecontroleerd' && rl.v === 'versie 5.6,versie 5.5,versie 5.4', `release notes: ${rl.h1} (${rl.v})`);
  await t.go('begrippen');
  const g = await ev(() => ['lege-kolom', 'regelstijl', 'verschilblok'].map(k => { const x = document.querySelector('#g-' + k + ' dt'); return x ? x.textContent.trim() : '–'; }));
  ok(g[0] === 'Lege kolom' && g[1] !== '–' && g[2] !== '–', 'begrippen: ' + g.join(', '));
};
// ---------- eindreview 5.6: één sectie per bevinding ----------
const pick = async (t, id, fn) => { await t.ev(([id, fn]) => { const d = APP.TB.get(id); if (fn) (0, eval)('(' + fn + ')')(d); APP.TB.put(d); APP.S.tb.cur = id; APP.S.tb.sel = null; APP.render(true); }, [id, fn ? String(fn) : '']); await t.p.waitForTimeout(250); };
// fixobj: een regel "per object" zonder objecten binnen het filter blijft één regel met – en een reden; ook een maat die op dat niveau niet bestaat
SECTIONS.fixobj = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await pick(t, 'vb-hire', d => { d.filter = 'cc:' + BT.CC[0].id; });
  const a = await ev(() => ({ n: document.querySelectorAll('#view table.tb tbody tr[data-ri]').length, ph: !!document.querySelector('#view table.tb tbody tr.tb-ph'), v: [...document.querySelectorAll('#view table.tb tbody tr[data-ri] td.r')].map(x => x.textContent) }));
  ok(a.n === 1 && !a.ph && a.v.length && a.v.every(x => x === '–'), 'per schip met een kostenplaatsfilter: één regel met – · ' + JSON.stringify(a).slice(0, 160));
  if (a.n) {
    await t.click('#view table.tb tbody tr[data-ri="0"] [data-act="tbSel"]');
    const w = await ev(() => (document.querySelector('#view .tb-set .tb-warn') || {}).textContent || '');
    ok(/geen schepen/i.test(w), 'reden in het regelpaneel: ' + w);
  }
  await pick(t, 'vb-hire', d => { d.filter = 'all'; d.regels = [{ bron: 'obj', soort: 'cc', m: 'hire', stijl: 'n', vet: false }]; });
  await t.click('#view table.tb tbody tr[data-ri="0"] [data-act="tbSel"]');
  const w2 = await ev(() => (document.querySelector('#view .tb-set .tb-warn') || {}).textContent || '');
  ok(/kostenplaats/i.test(w2), 'hire per day per kostenplaats: reden in het regelpaneel · ' + w2);
};
// fixslide: een verdwenen versie meldt zich op de slide; presenteren en nummeren slaan een verwijderde tabel over
SECTIONS.fixslide = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await pick(t, 'vb-cf', d => { d.kolommen[1].ver = 'V7'; });
  await addEigen(t, 'vb-cf');
  const s = await ev(() => ({ w: (document.querySelector('#view .pe-warn') || {}).textContent || '', b: !!document.querySelector('.pe-sel[aria-current] .pe-fitb .pill.warn') }));
  ok(/bestaat niet meer/.test(s.w) && s.b, 'eigen slide met een verdwenen versie: waarschuwing en badge · ' + JSON.stringify(s));
  await addEigen(t, 'vb-wv');
  await ev(() => { APP.TB.del('vb-wv'); APP.render(true); }); await p.waitForTimeout(250);
  const gi = await ev(() => { const x = JSON.parse(localStorage.getItem('bt-deck-1')); return x.decks[x.tpl].findIndex(s => s.type === 'eigen' && s.tab === 'vb-wv'); });
  await t.click(`.pe-sel[data-i="${gi}"]`);
  const nums = await ev(i => ({ i, n: document.querySelector(`.pe-sel[data-i="${i}"] .pe-n`).textContent, h: document.querySelector('.pe-h1 + p').textContent }), gi);
  await t.click('[data-act="peShow"]');
  const sh = await ev(() => { const o = document.querySelector('.pe-show'); return o ? { cnt: o.querySelector('.pe-cnt').textContent, empty: /Geen slides/.test(o.textContent) } : null; });
  const [k, n] = sh ? sh.cnt.split('/').map(x => +x.trim()) : [0, 0];
  ok(sh && !sh.empty && k >= 1 && k <= n, 'presenteren vanaf een slide met een verwijderde tabel · ' + JSON.stringify(sh));
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  const m = /(\d+) van (\d+) slides/.exec(nums.h);
  ok(nums.n === '–' && m && +m[1] < +m[2], 'de slide zonder tabel telt niet mee in de nummering · ' + JSON.stringify(nums));
};
// fixinvoer: typen in een veld en dan klikken of tabben werkt; de horizontale scroll van de tabel blijft staan
SECTIONS.fixinvoer = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await pick(t, 'vb-wv');
  await t.click('#view table.tb tbody tr[data-ri="0"] [data-act="tbSel"]');
  await p.fill('#view .tb-set input[data-f="label"]', 'Omzet');
  await p.click('#view table.tb tbody tr[data-ri="2"] [data-act="tbSel"]'); await p.waitForTimeout(450);
  const a = await ev(() => ({ sel: APP.S.tb.sel, l: document.querySelector('#view table.tb tbody tr[data-ri="0"] td.l').textContent.trim() }));
  ok(a.sel && a.sel.k === 'row' && a.sel.i === 2 && a.l === 'Omzet', 'typen en dan een andere regel klikken: de klik telt en het label staat · ' + JSON.stringify(a));
  await t.click('#view [data-act="tbSel"][data-s=""]');
  await p.focus('#view .tb-set input[data-f="kop0"]');
  await p.keyboard.type('Titel X'); await p.keyboard.press('Tab'); await p.waitForTimeout(450);
  const b = await ev(() => ({ f: document.activeElement && document.activeElement.dataset.f, t: document.querySelector('#view table.tb thead th.tb-title').textContent.trim() }));
  ok(b.f === 'kop1' && b.t === 'Titel X', 'Tab na typen gaat naar het volgende veld · ' + JSON.stringify(b));
  const sc = await ev(() => { const w = document.querySelector('#view .tb-wrap'); w.scrollLeft = w.scrollWidth; return { max: w.scrollLeft, over: w.scrollWidth > w.clientWidth }; });
  const ths = await ev(() => document.querySelectorAll('#view table.tb thead th.tb-label[data-ci] [data-act="tbSel"]').length);
  await t.click(`#view table.tb thead th.tb-label[data-ci] >> nth=${ths - 1} >> [data-act="tbSel"]`);
  const c = await ev(() => { const w = document.querySelector('#view .tb-wrap'), on = document.querySelector('#view table.tb th.tb-on, #view table.tb [aria-pressed="true"]'); const wr = w.getBoundingClientRect(), r = on && on.getBoundingClientRect(); return { sl: w.scrollLeft, vis: !!r && r.left >= wr.left - 1 && r.right <= wr.right + 1 }; });
  ok(sc.over && c.sl > 0 && c.vis, 'kolom rechts kiezen: de tabel blijft gescrold en de kop is zichtbaar · ' + JSON.stringify({ ...sc, ...c }));
};
// fixexcel: Kopiëren voor Excel met een gewoon minteken; celuitleg noemt het scherm Tabellen bouwen; geen algemene uitleg met verkeerde versies
SECTIONS.fixexcel = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await pick(t, 'vb-wv');
  const s = await ev(() => APP.TB.tsv(APP.TB.resolve(APP.TB.get('vb-wv'))));
  ok(!/−/.test(s) && /\t-\d/.test(s), 'TSV zonder typografisch minteken · ' + s.split('\n')[4]);
  await ev(() => { const tr = [...document.querySelectorAll('#view table.tb tbody tr')].find(x => (x.querySelector('td.l') || {}).textContent === 'EBITDA'); tr.querySelector('td.r[data-act="rcx"]').setAttribute('data-tc', '1'); });
  await t.click('#view td[data-tc]');
  const h = await ev(() => (document.querySelector('#hpop:not([hidden]) .cxbox') || {}).textContent || '');
  ok(/Tabellen bouwen/.test(h) && !/tabellen ·/.test(h), 'celuitleg noemt het scherm · ' + h.slice(0, 80));
  await p.keyboard.press('Escape');
  for (const id of ['vb-wv', 'vb-bs', 'vb-cf']) {
    await pick(t, id);
    const n = await ev(() => document.querySelectorAll('#view table.tb td[data-cx="gen"]').length);
    ok(n === 0, `${id}: geen algemene celuitleg met de bekeken versies (${n} cellen)`);
  }
};
// fixkpi: een verschil met één ontbrekende kant is –, zoals op het scherm Per schip
SECTIONS.fixkpi = async t => {
  const { ev, ok } = t;
  const r = await ev(() => {
    const TB = APP.TB, d = TB.examples().find(x => x.id === 'vb-wv'), miss = [];
    for (const v of BT.VES) {
      d.filter = v.id; d.kolommen = [{ id: 'a', ver: 'FC', per: 'Q2' }, { id: 'b', ver: 'BU', per: 'Q2' }]; d.verschillen = [{ id: 'x', a: 'a', b: 'b', soort: 'd' }];
      d.regels = [{ bron: 'kpi', k: 'hire', stijl: 'n' }, { bron: 'pl', k: 'tr', stijl: 'n' }];
      const g = TB.resolve(TB.norm(d));
      g.body.forEach(b => { const num = b.cells.filter((c, j) => g.cols[j].kind === 'num').map(c => c.t), dv = b.cells.filter((c, j) => g.cols[j].kind === 'var').map(c => c.t); if (num.includes('–')) miss.push([v.naam, b.cells[0].t, ...num, ...dv]); });
      if (miss.length >= 2) break;
    }
    return miss;
  });
  ok(r.length > 0 && r.every(x => x[x.length - 1] === '–'), 'verschil met één ontbrekende kant is – · ' + JSON.stringify(r).slice(0, 200));
};
// fixbreed: kolombreedtes op de slide houden ruimte voor de vaste celmarge van PowerPoint (2 × 0,06 inch), gemeten met Selawik/Carlito
SECTIONS.fixbreed = async t => {
  const { ev, ok } = t;
  await t.go('tabellen');
  const r = await ev(async () => {
    const TB = APP.TB, g = TB.resolve(TB.get('vb-wv')), bad = [];
    for (const box of [[0.5, 1.75, 7.75, 4.95], [0.5, 1.75, 12.33, 4.95]]) {
      const f = TB.fit(g, box);
      await document.fonts.load(`${f.pt}pt Selawik`); await document.fonts.load(`${f.pt}pt Carlito`);
      const sp = document.createElement('span'); sp.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-variant-numeric:tabular-nums'; document.body.appendChild(sp);
      g.cols.forEach((c, j) => {
        if (c.kind !== 'num' && c.kind !== 'var' && c.kind !== 'lab') return;
        sp.style.font = `${f.pt}pt ${c.kind === 'lab' ? 'Carlito' : 'Selawik'}`;
        let need = 0;
        g.body.forEach(b => { if (b.st === 'sep' || !b.cells[j]) return; sp.style.fontWeight = b.b || b.st === 'sub' || b.st === 'total' ? '700' : '400'; sp.textContent = b.cells[j].t; need = Math.max(need, sp.getBoundingClientRect().width * 0.75); });
        const room = f.colW[j] * 72 - 0.12 * 72;
        if (room < need) bad.push(`${box[2]}in ${f.pt}pt kolom ${j}: ${room.toFixed(1)} < ${need.toFixed(1)}`);
      });
      sp.remove();
    }
    return bad;
  });
  ok(!r.length, 'elke cijfer- en labelkolom past met de celmarge · ' + r.slice(0, 4).join(' | '));
};
// fixlimiet: bij 40 kolommen geeft "Lege kolom ervoor" een melding en gaat er geen kolom verloren
SECTIONS.fixlimiet = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await pick(t, 'vb-cf', d => { d.verschillen = []; while (d.kolommen.length + d.verschillen.length < 40) d.kolommen.push({ id: 'z' + d.kolommen.length, ver: 'FC', per: 'FY', boven: null, label: null, groep: null }); });
  const n0 = await ev(() => APP.TB.get('vb-cf').kolommen.filter(k => !k.leeg).length);
  await ev(() => { APP.S.tb.sel = { k: 'col', i: 5 }; APP.render(true); }); await p.waitForTimeout(200);
  await p.click('#view .tb-set input[data-f="gap"]'); await p.waitForTimeout(250);
  const r = await ev(() => ({ n: APP.TB.get('vb-cf').kolommen.filter(k => !k.leeg).length, toast: (document.querySelector('#toast, .toast') || {}).textContent || '' }));
  ok(r.n === n0 && /40 kolommen/.test(r.toast), `geen kolom kwijt bij de limiet (${n0} → ${r.n}) · melding: ${r.toast}`);
};
const APP_P = x => new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x) + '%';

// ---------- kleine punten na 5.6: één sectie per punt ----------
const optTxt = t => t.ev(() => [...document.querySelectorAll('#view select[data-chg="tbCur"] option')].map(o => o.textContent).join('|'));
const actEl = t => t.ev(() => { const a = document.activeElement; return a ? `${a.tagName}|${a.dataset.act || ''}|${a.dataset.s || ''}|${a.dataset.i || ''}` : ''; });
// knaam: de namen van de voorbeelden volgen de taal, ook als de tabellen in een andere taal zijn aangemaakt; een eigen naam blijft
SECTIONS.knaam = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await ev(() => APP.ACT.lang({ dataset: { v: 'en' } })); await p.waitForTimeout(250);
  const en = { opt: await optTxt(t), title: await ev(() => document.querySelector('#view th.tb-title').textContent), nm: await ev(() => document.querySelector('#view .tb-set input[data-f="naam"]').value) };
  ok(en.opt === 'P&L group|Balance sheet|Cash flow statement|Hire per day by vessel' && en.title === 'P&L group' && en.nm === 'P&L group', 'voorbeeldnamen in het Engels na wisselen van taal · ' + JSON.stringify(en));
  await addEigen(t, 'vb-wv');
  ok(await ev(() => document.querySelector('#pe-prev .ps-t').textContent === 'P&L group' && [...document.querySelectorAll('#pe-tab option')].some(o => o.textContent === 'Hire per day by vessel')), 'slide en keuzelijst in de presentatie volgen de taal');
  await t.go('tabellen');
  await p.fill('#view .tb-set input[data-f="naam"]', 'Mijn W&V'); await p.press('#view .tb-set input[data-f="naam"]', 'Tab'); await p.waitForTimeout(450);
  await ev(() => APP.ACT.lang({ dataset: { v: 'nl' } })); await p.waitForTimeout(250);
  const nl = await optTxt(t);
  ok(nl === 'Mijn W&V|Balance sheet|Cash flow statement|Hire per day per schip', 'eigen naam blijft, de andere voorbeelden in het Nederlands · ' + nl);
};
// kleeg: lege kolommen alleen tussen twee kolommen; geen vinkje bij kolom 1; ← en → wisselen met de buurkolom en de lege kolom blijft staan
SECTIONS.kleeg = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await ev(() => { APP.S.tb.sel = { k: 'col', i: 0 }; APP.render(true); }); await p.waitForTimeout(200);
  ok(await ev(() => !document.querySelector('#view .tb-set input[data-f="gap"]') && /Kolom 1/.test(document.querySelector('#view .tb-set h2').textContent)), 'kolom 1: geen vinkje Lege kolom ervoor');
  const d0 = await ev(() => APP.TB.put({ id: 'lk', naam: 'Leeg', kolommen: [{ id: 'g1', leeg: true }, { id: 'a', ver: 'FC', per: 'Q1' }, { id: 'g2', leeg: true }, { id: 'g3', leeg: true }, { id: 'b', ver: 'FC', per: 'Q2' }, { id: 'g4', leeg: true }], verschillen: [], regels: [{ bron: 'pl', k: 'ebitda' }] }));
  ok(d0 && d0.kolommen.map(k => (k.leeg ? '_' : k.id)).join() === 'a,_,b', 'opslag: lege kolom vooraan, achteraan of dubbel valt weg · ' + (d0 && d0.kolommen.map(k => (k.leeg ? '_' : k.id))));
  await ev(() => { APP.S.tb.cur = 'lk'; APP.S.tb.sel = null; APP.render(true); }); await p.waitForTimeout(200);
  await t.click('#view .tb-tile[data-kind="col"][data-per="leeg"] [data-act="tbAdd"]');
  const r1 = await ev(() => ({ k: APP.TB.get('lk').kolommen.map(k => (k.leeg ? '_' : k.id)).join(), toast: document.getElementById('toast').textContent }));
  ok(r1.k === 'a,_,b' && /tussen twee kolommen/.test(r1.toast), 'lege kolom achteraan geweigerd met uitleg · ' + JSON.stringify(r1));
  // ← en → in de W&V: BU Q1 staat na een lege kolom
  await ev(() => { APP.S.tb.cur = 'vb-wv'; APP.render(true); }); await p.waitForTimeout(200);
  const before = await ev(() => APP.TB.get('vb-wv').kolommen.map(k => (k.leeg ? '_' : k.ver + k.per)).join());
  await ev(() => { APP.S.tb.sel = { k: 'col', i: 2 }; APP.render(true); }); await p.waitForTimeout(200);
  await t.click('#view [data-act="tbMove"][data-d="-1"]');
  const after = await ev(() => ({ k: APP.TB.get('vb-wv').kolommen.map(k => (k.leeg ? '_' : k.ver + k.per)).join(), sel: APP.S.tb.sel }));
  ok(before.startsWith('PYFY,_,BUQ1,BUQ2') && after.k.startsWith('BUQ1,_,PYFY,BUQ2') && after.sel.i === 0, '← wisselt BU Q1 met de buurkolom; de lege kolom blijft op zijn plek · ' + after.k);
  await t.click('#view [data-act="tbMove"][data-d="1"]');
  ok((await ev(() => APP.TB.get('vb-wv').kolommen.map(k => (k.leeg ? '_' : k.ver + k.per)).join())) === before, '→ zet hem terug');
  // slepen: de eerste kolom naar achteraan; de lege kolom die dan vooraan staat valt weg en de versleepte kolom blijft gekozen
  await ev(() => { APP.S.tb.cur = 'lk'; APP.S.tb.sel = { k: 'col', i: 0 }; APP.render(true); }); await p.waitForTimeout(200);
  await ev(() => APP.TB.mv('col', 0, 3)); await p.waitForTimeout(200);
  const r2 = await ev(() => ({ k: APP.TB.get('lk').kolommen.map(k => (k.leeg ? '_' : k.id)).join(), sel: APP.S.tb.sel, on: !!document.querySelector('#view th.tb-on') }));
  ok(r2.k === 'b,a' && r2.sel.i === 1 && r2.on, 'kolom achteraan gesleept: lege kolom vooraan weg, kolom blijft gekozen · ' + JSON.stringify(r2));
};
// kvar: een verschil waarvan een kolom verwijderd is, toont "— kies —" en geen bestaande kolom
SECTIONS.kvar = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await ev(() => { const d = APP.TB.put({ id: 'kv', naam: 'Kv', kolommen: [{ id: 'a', ver: 'BU', per: 'FY' }, { id: 'b', ver: 'FC', per: 'FY' }, { id: 'c', ver: 'PY', per: 'FY' }], verschillen: [{ a: 'b', b: 'a', soort: 'd' }], regels: [{ bron: 'pl', k: 'ebitda' }] }); APP.S.tb.cur = d.id; APP.S.tb.sel = { k: 'col', i: 0 }; APP.render(true); }); await p.waitForTimeout(200);
  await t.click('#view [data-act="tbRem"]');
  await t.click('#view th[data-vi="0"] [data-act="tbSel"]');
  const r = await ev(() => { const s = document.querySelector('#view .tb-set select[data-f="b"]'), a = document.querySelector('#view .tb-set select[data-f="a"]'); return { b: s.options[s.selectedIndex].textContent, bv: s.value, a: a.options[a.selectedIndex].textContent, def: APP.TB.get('kv').verschillen[0], warn: document.querySelector('#view .tb-main .tb-warn') && document.querySelector('#view .tb-main .tb-warn').textContent }; });
  ok(r.bv === '' && /kies/.test(r.b) && /^Kolom 1: /.test(r.a) && r.def.b === null && /Verschil 1: kies twee kolommen/.test(r.warn || ''), 'verschil na verwijderen van kolom b: "— kies —", kolom a blijft · ' + JSON.stringify(r));
  // ook een verwijzing die (nog) niet is opgeschoond, toont "— kies —" in plaats van de eerste kolom
  await ev(() => { APP.TB.get('kv').verschillen[0].a = 'weg'; APP.S.tb.sel = { k: 'var', i: 0 }; APP.render(true); }); await p.waitForTimeout(200);
  const r2 = await ev(() => { const a = document.querySelector('#view .tb-set select[data-f="a"]'); return { t: a.options[a.selectedIndex].textContent, v: a.value }; });
  ok(r2.v === '' && /kies/.test(r2.t), 'onbekende kolom in een verschil: "— kies —" · ' + JSON.stringify(r2));
};
// kdrop: een kolom loslaten op de kop van een lege kolom zet hem vóór de volgende kolom, met invoegstreep
SECTIONS.kdrop = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  const gap = '#view thead tr:nth-child(3) th.tb-gap >> nth=1';
  const tile = '#view .tb-tile[data-kind="col"][data-per="Q2"]';
  // invoegstreep: dragover boven de lege kolom (Playwright levert dragover pas bij het loslaten, daarom hier met eigen events)
  const ins = await ev(() => {
    const tl = document.querySelector('#view .tb-tile[data-kind="col"][data-per="Q2"]'), th = document.querySelectorAll('#view thead tr:nth-child(3) th.tb-gap')[1], r = th.getBoundingClientRect();
    const dt = new DataTransfer(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    tl.dispatchEvent(new DragEvent('dragstart', o)); th.dispatchEvent(new DragEvent('dragover', o));
    const out = [...document.querySelectorAll('#view .tb-ins')].map(x => x.dataset.ci + x.className.match(/tb-ins-[ab]/)[0].slice(-1)).join();
    tl.dispatchEvent(new DragEvent('dragend', o));
    return out;
  });
  await p.dragAndDrop(tile, gap); await p.waitForTimeout(250);
  const k = await ev(() => APP.TB.get('vb-wv').kolommen.map(k => (k.leeg ? '_' : k.ver + k.per)));
  ok(ins === '2b,2b' && k.slice(0, 4).join() === 'PYFY,_,@verQ2,BUQ1' && k.length === 14, 'losgelaten op de lege kolom: vóór BU Q1, met invoegstreep · ' + ins + ' · ' + k.slice(0, 5));
};
// kfocus: na Klaar, × Verwijderen, Nieuw en Verwijderen staat de focus weer op een logische plek
SECTIONS.kfocus = async t => {
  const { ev, ok, p } = t;
  await t.go('tabellen');
  await t.click('#view tr[data-ri="3"] [data-act="tbSel"]');
  await t.click('#view .tb-set [data-act="tbSel"][data-s=""]');
  ok((await actEl(t)) === 'BUTTON|tbSel|row|3', 'Klaar: focus terug op de regel · ' + (await actEl(t)));
  await t.click('#view tr[data-ri="3"] [data-act="tbSel"]');
  await t.click('#view [data-act="tbRem"]');
  ok((await actEl(t)) === 'BUTTON|tbSel|row|3', '× Verwijderen: focus op de volgende regel · ' + (await actEl(t)));
  await t.click('#view th[data-vi="1"] [data-act="tbSel"]');
  await t.click('#view [data-act="tbRem"]');
  ok((await actEl(t)) === 'BUTTON|tbSel|var|0', '× Verwijderen van het laatste verschil: focus op het vorige · ' + (await actEl(t)));
  await t.click('#view [data-act="tbNew"]'); await t.confirm();
  ok((await actEl(t)) === 'BUTTON|tbNew||', 'Nieuw: focus terug op de knop · ' + (await actEl(t)));
  await t.click('#view [data-act="tbDel"]'); await t.confirm();
  ok((await actEl(t)) === 'BUTTON|tbDel||', 'Verwijderen: focus terug op de knop · ' + (await actEl(t)));
};
// keenh: naast k USD krijgen KPI-regels in USD hun eenheid in het label
SECTIONS.keenh = async t => {
  const { ev, ok } = t;
  const r = await ev(() => {
    const TB = APP.TB, lab = d => TB.resolve(TB.norm(d)).body.map(b => b.cells[0].t), col = [{ id: 'a', ver: 'FC', per: 'FY' }];
    const mix = TB.norm({ naam: 'M', kolommen: col, filter: 'TNK', regels: [{ bron: 'pl', k: 'tr' }, { bron: 'kpi', k: 'rate' }, { bron: 'kpi', k: 'util' }, { bron: 'kpi', k: 'rate', label: 'Eigen' }, { bron: 'obj', soort: 'v', m: 'rate' }] });
    const g = TB.resolve(mix);
    return { mix: g.body.map(b => b.cells[0].t), k1: g.head[1][0].t, ves: BT.VES.find(v => v.biz === 'TNK').naam, solo: lab({ naam: 'S', kolommen: col, regels: [{ bron: 'kpi', k: 'rate' }] }), solok1: TB.resolve(TB.norm({ naam: 'S', kolommen: col, regels: [{ bron: 'kpi', k: 'rate' }] })).head[1][0].t };
  });
  ok(/^Trading result/.test(r.mix[0]) && r.mix[1] === 'Hire per day (USD)' && r.mix[2] === 'Utilization' && r.mix[3] === 'Eigen' && r.mix[4] === r.ves + ' (USD)' && r.k1 === 'k USD', 'gemengd: KPI in USD krijgt (USD), procent en eigen label niet · ' + JSON.stringify(r.mix));
  ok(r.solo[0] === 'Hire per day' && /USD per employed day/.test(r.solok1), 'alleen KPI: eenheid in de kop, label zonder toevoeging · ' + r.solo + ' · ' + r.solok1);
};
// kpunt: meer dan vier toelichtingspunten bij een eigen tabel: melding en label Controleren
SECTIONS.kpunt = async t => {
  const { ev, ok, p } = t;
  await addEigen(t, 'vb-bs');
  await p.fill('#pe-b', 'een\ntwee\ndrie\nvier'); await p.waitForTimeout(300);
  ok(await ev(() => !document.querySelector('#view .pe-warn')), 'vier punten: geen melding');
  await p.fill('#pe-b', 'een\ntwee\ndrie\nvier\nvijf'); await p.waitForTimeout(300);
  const r = await ev(() => ({ w: (document.querySelector('#view .pe-warn') || {}).textContent || '', b: (document.querySelector('.pe-it.cur .pe-fitb') || {}).textContent || '', n: document.querySelectorAll('#pe-prev .ps-panel li').length }));
  ok(/Alleen de eerste 4 toelichtingspunten staan op de slide/.test(r.w) && /Controleren/.test(r.b) && r.n === 4, 'vijf punten: melding, label Controleren, slide toont er vier · ' + JSON.stringify(r));
};
(async () => {
  const want = process.argv.slice(2), b = await chromium.launch(), srv = await serve();
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); await fontroute(ctx);
    await ctx.addInitScript(() => { try { if (!String(window.name).includes('|t56')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); window.name += '|t56'; } localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
    const p = await ctx.newPage(), errs = [], res = [];
    p.setDefaultTimeout(6000);
    await ctx.addInitScript(() => { window.__btTestSave = async (fn, blob) => { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); await window.__saveNode(fn, btoa(s)); }; });
    await p.exposeFunction('__saveNode', (n, b64) => { fs.writeFileSync(path.join(OUT, n), Buffer.from(b64, 'base64')); return true; });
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
