// Test v5.5: balans en kasstroom per maand in de Excel-export (bladen 'Balans per maand' en 'Kasstroom per maand'), geen
// Excel-sjabloon voor het onderdeel Balans & kasstroom, de presentatiedia's (liquiditeit per maand, Balance Sheet, Cash flow)
// in de decks Kwartaal RvC en Forecastupdate directie, en de oude kasstroom per kwartaal is weg. Elke sectie op een verse pagina.
// Gebruik: node bal-xls-pres-test.js [sectie ...]
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ExcelJS = require('exceljs/dist/exceljs.min.js'), JSZip = require('jszip');
const OUT = P.out('out-balxp');
const near = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;
const fresh = re => { fs.readdirSync(OUT).filter(f => re.test(f)).forEach(f => fs.unlinkSync(path.join(OUT, f))); };
const waitFile = async (p, re) => { for (let i = 0; i < 300; i++) { const f = fs.readdirSync(OUT).find(x => re.test(x)); if (f) return path.join(OUT, f); await p.waitForTimeout(50); } return null; };
// Tekst per dia uit een pptx (a:t-elementen), in volgorde van de dia's
async function pptxText(file) {
  const z = await JSZip.loadAsync(fs.readFileSync(file)), n = Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length, out = [];
  for (let i = 1; i <= n; i++) out.push(((await z.file(`ppt/slides/slide${i}.xml`).async('string')).match(/<a:t>[^<]*<\/a:t>/g) || []).map(x => x.slice(5, -6)).join(' '));
  return out;
}
const OLDRVC = ['titel', 'samenvatting', 'kerncijfers', 'wv', 'vloot', 'kas', 'scenario', 'afwijkingen', 'tekst'];
const OLDFC = ['titel', 'samenvatting', 'kerncijfers', 'brug', 'wv', 'kas', 'scenario', 'tekst'];
const oldDeck = (tpl, types) => types.map((t, i) => ({ id: tpl + i, type: t, on: true, title: null, bullets: null, v: tpl }));

const SECTIONS = {
  // datasets: regels, kolommen, waarden, vergelijking, actualmaanden, lang formaat
  async datasets(t) {
    const { ev, ok } = t;
    const r = await ev(() => {
      const B = APP.B, x = APP.xls, bs = x.dataset('bal', { vers: ['FC', 'BU', 'PY'] }), cf = x.dataset('cf', { vers: ['FC', 'BU', 'PY'] });
      const hd = d => d.cols.map(c => c.h), row = (d, v, l) => d.rows.find(r => r[0] === B.vn(v) && r[2] === l);
      const ci = (d, h) => d.cols.findIndex(c => c.h === h);
      const fc = B.bal('FC'), bu = B.bal('BU'), cfSum = k => fc.cf.reduce((s, c) => s + c[k], 0);
      const long = x.dataset('bal', { vers: ['FC'], lay: 'rows' }), lcf = x.dataset('cf', { vers: ['FC'], lay: 'rows' });
      return {
        names: [bs.name, cf.name], hb: hd(bs), hc: hd(cf), lines: [...new Set(bs.rows.map(r => r[2]))], clines: [...new Set(cf.rows.map(r => r[2]))],
        nBS: B.BSL.filter(r => r.t !== 'g').length, nCF: B.CFL.length,
        cash: row(bs, 'FC', 'Cash at bank'), close: row(cf, 'FC', 'Cash closing balance'), ebitda: row(cf, 'FC', 'EBITDA'), open: row(cf, 'FC', 'Cash opening balance'),
        pyBs: row(bs, 'PY', 'Cash at bank'), pyCf: cf.rows.filter(r => r[0] === B.vn('PY')).length,
        ex: { open: fc.open.cash, dec: fc.bs[11].cash, buDec: bu.bs[11].cash, pyClose: B.balClose('PY').cash, ebitda: cfSum('ebitda'), cOpen: fc.cf[0].opening, cClose: fc.cf[11].closing, buEbitda: bu.cf.reduce((s, c) => s + c.ebitda, 0) },
        idx: { begin: 4, jan: 5, dec: 16, y: 17, vs: 18, cv: 19, d: 20, cjan: 4, cy: 16, cvs: 17, ccv: 18, cd: 19 },
        act: (row(bs, 'FC', 'Cash at bank') || {}).act, actBu: (row(bs, 'BU', 'Cash at bank') || {}).act,
        long: { n: long.rows.filter(r => r[2] === 'Cash at bank').length, soort: long.rows.filter(r => r[2] === 'Cash at bank').map(r => r[ci(long, 'Soort')]), begin: long.rows.find(r => r[2] === 'Cash at bank' && r[ci(long, 'Soort')] === 'Beginbalans'), cols: hd(long), cfn: lcf.rows.filter(r => r[2] === 'EBITDA').length },
        menu: x.dsList ? x.dsList() : null
      };
    });
    ok(r.names[0] === 'Balans per maand' && r.names[1] === 'Kasstroom per maand', 'bladnamen: ' + r.names);
    ok(['Fleet', 'Cash at bank', 'TOTAL ASSETS', 'TOTAL LIABILITIES', 'Mortgage loans'].every(l => r.lines.includes(l)) && r.lines.length === r.nBS, `balansregels letterlijk (${r.lines.length}/${r.nBS}, zonder kopjes)`);
    ok(['EBITDA', 'Total Net Cash Flow', 'Cash opening balance', 'Cash closing balance'].every(l => r.clines.includes(l)) && r.clines.length === r.nCF, `kasstroomregels (${r.clines.length}/${r.nCF})`);
    ok(r.hb[0] === 'Versie' && r.hb[2] === 'Regel' && /^Begin/.test(r.hb[r.idx.begin]) && r.hb[r.idx.jan] === 'jan' && r.hb[r.idx.dec] === 'dec' && r.hb[r.idx.y] === 'Eind jaar' && r.hb[r.idx.vs] === 'Vergeleken met' && r.hb[r.idx.d] === 'Δ jaar', 'kolommen balans: ' + r.hb.join('|'));
    ok(!r.hc.some(h => /^Begin/.test(h)) && r.hc[r.idx.cjan] === 'jan' && r.hc[r.idx.cy] === 'Totaal jaar' && r.hc[r.idx.cvs] === 'Vergeleken met', 'kolommen kasstroom (geen begin): ' + r.hc.join('|'));
    const c = r.cash;
    ok(c && near(c[r.idx.begin], r.ex.open) && Math.round(c[r.idx.dec]) === Math.round(r.ex.dec) && near(c[r.idx.y], r.ex.dec), `Cash at bank FC: begin ${c && c[r.idx.begin]}, dec ${c && c[r.idx.dec]} = ${r.ex.dec}`);
    ok(c && c[r.idx.vs] === 'Budget 2027' && near(c[r.idx.cv], r.ex.buDec) && near(c[r.idx.d], r.ex.dec - r.ex.buDec), `vergelijking Budget: ${c && c[r.idx.cv]}, Δ ${c && c[r.idx.d]}`);
    ok(r.ebitda && near(r.ebitda[r.idx.cy], r.ex.ebitda) && near(r.ebitda[r.idx.ccv], r.ex.buEbitda), 'kasstroom jaar = som, vergelijking = som Budget');
    ok(r.open && near(r.open[r.idx.cy], r.ex.cOpen) && r.close && near(r.close[r.idx.cy], r.ex.cClose), 'jaar: beginstand kas = januari, eindstand = december');
    ok(JSON.stringify(r.act) === JSON.stringify([r.idx.jan, r.idx.jan + 1, r.idx.jan + 2]) && (!r.actBu || !r.actBu.length), 'actualmaanden FC jan–mrt gemarkeerd, Budget niet: ' + JSON.stringify(r.act));
    ok(r.pyBs && r.pyBs[r.idx.begin] == null && r.pyBs[r.idx.jan] == null && near(r.pyBs[r.idx.y], r.ex.pyClose) && r.pyCf === 0, 'Actual 2026: alleen de eindbalans, geen kasstroom');
    ok(r.long.n === 13 && r.long.begin && r.long.soort.filter(x => x === 'Actual').length === 3 && r.long.cfn === 12 && r.long.cols.includes('Waarde vergelijking'), `lang formaat: ${r.long.n} rijen per balansregel (begin + 12), soort ${r.long.soort.slice(0, 5)}`);
  },
  // export via het scherm: bladen, waarden, grijze actualmaanden, Engelse namen, notitie Actual 2026
  async exporteren(t) {
    const { ev, ok, p } = t;
    await t.go('export');
    const ds = await ev(() => [...document.querySelectorAll('#view input[data-f="ds"]')].map(i => i.dataset.v));
    ok(ds.includes('bal') && ds.includes('cf') && !ds.includes('cash'), 'keuzes: ' + ds.join(','));
    // een oude keuze 'cash' wordt balans + kasstroom
    await ev(() => { APP.S.xe = { ds: { cash: 1 }, vers: ['FC', 'BU', 'PY'], unit: 'usd', lay: 'cols' }; APP.render(true); });
    const st = await ev(() => ({ ds: APP.S.xe.ds, sheets: [...document.querySelectorAll('#view .xlprev b')].map(b => b.textContent), note: document.querySelector('#view .xlprev').parentElement.textContent }));
    ok(st.ds.bal && st.ds.cf && !st.ds.cash, 'oude keuze kasstroom → balans en kasstroom: ' + JSON.stringify(st.ds));
    ok(st.sheets.join() === 'Info,Balans per maand,Kasstroom per maand', 'tabbladen: ' + st.sheets);
    ok(/Actual 2026/.test(st.note) && /eindbalans/.test(st.note), 'notitie Actual 2026');
    fresh(/^Budgettool export/);
    await p.click('#xlexp');
    const f = await waitFile(p, /^Budgettool export/);
    ok(f, 'bestand gemaakt');
    if (!f) return;
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(fs.readFileSync(f));
    ok(wb.worksheets.map(w => w.name).join() === 'Info,Balans per maand,Kasstroom per maand', 'werkmap: ' + wb.worksheets.map(w => w.name));
    const ws = wb.getWorksheet('Balans per maand'), want = await ev(() => ({ dec: APP.B.bal('FC').bs[11].cash, vn: APP.B.vn('FC') }));
    let hit = null;
    ws.eachRow((row, n) => { if (row.getCell(1).value === want.vn && row.getCell(3).value === 'Cash at bank') hit = row; });
    const head = ws.getRow(1).values.slice(1), dc = head.indexOf('dec') + 1, jc = head.indexOf('jan') + 1;
    ok(hit && Math.round(hit.getCell(dc).value) === Math.round(want.dec), `Cash at bank dec ${hit && hit.getCell(dc).value} = ${Math.round(want.dec)}`);
    const fill = c => (c.fill && c.fill.fgColor ? c.fill.fgColor.argb : '');
    ok(hit && fill(hit.getCell(jc)) === 'FFE4E7EC' && fill(hit.getCell(jc + 2)) === 'FFE4E7EC' && fill(hit.getCell(jc + 3)) !== 'FFE4E7EC', `actualmaanden grijs: jan ${hit && fill(hit.getCell(jc))}, apr ${hit && fill(hit.getCell(jc + 3))}`);
    let cl = 0; wb.getWorksheet('Kasstroom per maand').eachRow(row => { if (row.getCell(3).value === 'Cash closing balance') cl++; });
    ok(cl === 2, `Cash closing balance voor FC1 en Budget (niet voor Actual 2026): ${cl}`);
    const info = []; wb.getWorksheet('Info').eachRow(row => info.push(String(row.getCell(1).value || '') + ' ' + String(row.getCell(2).value || '')));
    ok(info.some(x => /Vergeleken met/.test(x)) && info.some(x => /Begin/.test(x)), 'Info-blad legt begin en vergelijking uit');
    // Engels
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'lang'; el.dataset.v = 'en'; document.querySelector('#view').appendChild(el); el.click(); }); await p.waitForTimeout(300);
    const en = await ev(() => [APP.xls.dataset('bal').name, APP.xls.dataset('cf').name, APP.xls.dataset('bal').cols.map(c => c.h).join('|')]);
    ok(en[0] === 'Balance sheet by month' && en[1] === 'Cash flow by month' && /Year end/.test(en[2]) && /Compared with/.test(en[2]), 'Engels: ' + en.join(' · '));
  },
  // geen Excel-sjabloon voor Balans & kasstroom
  async sjabloon(t) {
    const { ev, ok } = t;
    await t.go('bal');
    const r = await ev(() => ({ btn: document.querySelectorAll('#view [data-act="xlsdown"][data-u="bal"], #view [data-act="xlsup"][data-u="bal"]').length, txt: document.querySelector('#view').textContent }));
    ok(!r.btn && /Voor Balans & kasstroom is er geen Excel-sjabloon/.test(r.txt), 'invoerscherm: geen Excel-knoppen, wel de melding');
    await ev(() => APP.xls.download('bal'));
    await t.p.waitForTimeout(200);
    ok(/geen Excel-sjabloon/.test(await ev(() => (document.querySelector('#toast') || document.body).textContent)), 'download via de API: melding');
    await t.go('export');
    ok(/Voor Balans & kasstroom is er geen Excel-sjabloon/.test(await ev(() => document.querySelector('#view').textContent)), 'Excel-scherm meldt het ook');
    await t.go('schepen');
    ok(await ev(() => !!document.querySelector('#view [data-act="xlsdown"]')), 'andere onderdelen houden hun Excel-knoppen');
  },
  // presentatie: decks, opgeslagen decks, dia's, pptx
  async presentatie(t) {
    const { ev, ok, p } = t;
    await ev(() => { window.__btTestSave = async (fn, blob) => { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); await window.__saveNode(fn, btoa(s)); }; });
    await t.go('presentatie');
    const types = async tpl => { await t.click(`[data-act="peTpl"][data-v="${tpl}"]`); return ev(() => JSON.parse(localStorage.getItem('bt-deck-1')).decks[JSON.parse(localStorage.getItem('bt-deck-1')).tpl].map(s => s.type)); };
    const rvc = await types('rvc'), fc = await types('fc');
    const after = (a, k) => a.indexOf(k) >= 0 && a[a.indexOf(k) + 1] === 'balans' && a[a.indexOf(k) + 2] === 'kasstroom';
    ok(after(rvc, 'kas') && after(fc, 'kas'), 'Kwartaal RvC en Forecastupdate directie: balans en kasstroom direct na kas · ' + rvc.join(',') + ' / ' + fc.join(','));
    ok(!(await types('maand')).includes('balans'), 'Maandrapportage ongewijzigd');
    // dia's bekijken (rvc)
    await t.click('[data-act="peTpl"][data-v="rvc"]');
    const slide = async type => { const i = await ev(ty => JSON.parse(localStorage.getItem('bt-deck-1')).decks.rvc.findIndex(s => s.type === ty), type); await t.click(`.pe-sel[data-i="${i}"]`); return ev(() => ({ txt: document.querySelector('#pe-prev').textContent.replace(/\s+/g, ' '), svg: document.querySelectorAll('#pe-prev svg').length, rows: document.querySelectorAll('#pe-prev table.ps-tb tbody tr').length, name: document.querySelector('.pe-it.cur .pe-tx b').textContent })); };
    const kas = await slide('kas'), bal = await slide('balans'), kst = await slide('kasstroom');
    const ex = await ev(() => { const B = APP.B, b = B.bal('FC'), am = B.amOf('FC'), fm = b.liq.filter((x, m) => m > am), lo = fm.reduce((a, x) => (x.free < a.free ? x : a)); return { min: APP.F.m(b.liq[0].min), low: APP.F.m(lo.free), mnd: B.MND[b.liq.indexOf(lo)], nBS: B.BSL.filter(r => r.t !== 'g' && r.t !== 'chk').length, nCF: B.CFL.length }; });
    ok(kas.name === 'Liquiditeit' && kas.txt.includes(ex.min) && kas.txt.includes(ex.low) && kas.txt.includes(ex.mnd) && kas.svg, `liquiditeitsdia: minimum ${ex.min}, laagste ${ex.low} in ${ex.mnd}`);
    ok(/jan/.test(kas.txt) && /dec/.test(kas.txt) && !/Q1|Q4/.test(kas.txt), 'liquiditeitsdia per maand, niet per kwartaal');
    ok(bal.name === 'Balance Sheet' && /Balance Sheet/.test(bal.txt) && /Cash at bank/.test(bal.txt) && /Mortgage loans/.test(bal.txt) && bal.rows === ex.nBS, `Balance Sheet-dia: ${bal.rows}/${ex.nBS} regels`);
    ok(kst.name === 'Cash flow' && /Cash flow/.test(kst.txt) && /Q1/.test(kst.txt) && /Q4/.test(kst.txt) && /Total Net Cash Flow/.test(kst.txt) && kst.rows === ex.nCF, `Cash flow-dia: ${kst.rows}/${ex.nCF} regels, kwartalen en jaar`);
    ok(![kas, bal, kst].some(s => /undefined|NaN/.test(s.txt)), "geen undefined/NaN in de dia's");
    // pptx
    fresh(/\.pptx$/);
    await t.click('#pe-dl');
    await p.waitForFunction(() => /\b(ok|err)\b/.test(document.querySelector('#pe-msg').className), null, { timeout: 30000 });
    const f = await waitFile(p, /\.pptx$/);
    ok(f, 'pptx gemaakt: ' + (await ev(() => document.querySelector('#pe-msg').textContent)));
    if (f) {
      const sl = await pptxText(f);
      ok(sl.length === 11, `11 dia's in Kwartaal RvC: ${sl.length}`);
      ok(sl.some(s => /Balance Sheet/.test(s) && /Cash at bank/.test(s)) && sl.some(s => /Cash flow/.test(s) && /Total Net Cash Flow/.test(s)), "pptx bevat de dia's Balance Sheet en Cash flow");
      ok(sl.some(s => s.includes(ex.min) && /minimum/.test(s)), 'pptx: liquiditeitsdia noemt het minimum ' + ex.min);
    }
    // slideteksten kopiëren: de tabellen komen mee
    const out = await ev(async () => { let got = ''; const w = navigator.clipboard; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { got = s; } }, configurable: true }); await APP.ACT.peCopy(); Object.defineProperty(navigator, 'clipboard', { value: w, configurable: true }); return got; });
    ok(/Cash at bank/.test(out) && /Total Net Cash Flow/.test(out), 'kopieer slideteksten bevat de balans- en kasstroomregels');
    // andere versies: Budget en Actual 2026 (terugval naar FC1 voor de kasstroom)
    for (const v of ['BU', 'PY']) {
      await ev(v => APP.setVer(v), v);
      await t.go('presentatie');
      const s = await slide('kas'), b2 = await slide('balans'), k2 = await slide('kasstroom');
      ok(![s, b2, k2].some(x => /undefined|NaN/.test(x.txt)) && (v !== 'PY' || /FC1 2027/.test(s.txt)), `${v}: dia's zonder fouten${v === 'PY' ? ', liquiditeit valt terug op FC1' : ''}`);
    }
  },
  // een opgeslagen deck (5.4) krijgt de nieuwe dia's één keer
  async opgeslagen(t) {
    const { ev, ok, p } = t;
    await ev(d => { localStorage.setItem('bt-deck-1', JSON.stringify(d)); }, { v: 1, tpl: 'rvc', decks: { rvc: oldDeck('rvc', OLDRVC), fc: oldDeck('fc', OLDFC).filter(s => s.type !== 'kas'), maand: oldDeck('maand', ['titel', 'wv']) }, cur: 0 });
    await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(400); // eerst laten bezinken: direct herladen na een schrijfactie verliest in een Playwright-context soms de opslag
    await t.go('presentatie');
    const d1 = await ev(() => JSON.parse(localStorage.getItem('bt-deck-1')));
    const ty = k => d1.decks[k].map(s => s.type);
    ok(d1.v55 === 1, 'vlag v55 gezet');
    ok(ty('rvc').join() === 'titel,samenvatting,kerncijfers,wv,vloot,kas,balans,kasstroom,scenario,afwijkingen,tekst', 'rvc: ' + ty('rvc'));
    ok(ty('fc').slice(-2).join() === 'balans,kasstroom' && !ty('fc').includes('kas'), 'fc zonder kasdia: achteraan · ' + ty('fc'));
    ok(ty('maand').join() === 'titel,wv', 'maand ongewijzigd');
    // daarna weggehaald: blijft weg
    await ev(() => { const d = JSON.parse(localStorage.getItem('bt-deck-1')); d.decks.rvc = d.decks.rvc.filter(s => s.type !== 'balans'); localStorage.setItem('bt-deck-1', JSON.stringify(d)); });
    await p.waitForTimeout(500); await p.reload(); await p.waitForTimeout(400); // eerst laten bezinken: direct herladen na een schrijfactie verliest in een Playwright-context soms de opslag
    await t.go('presentatie');
    ok(await ev(() => !JSON.parse(localStorage.getItem('bt-deck-1')).decks.rvc.some(s => s.type === 'balans')), 'weggehaalde dia komt niet terug');
  },
  // de oude kasstroom per kwartaal is weg
  async oud(t) {
    const { ev, ok } = t;
    let hits = '';
    try { hits = execFileSync('grep', ['-n', 'B\\.cash(\\|hasCash\\|B\\.CASH\\|\\.cash\\.open\\|D\\.cash', ...['data.js', 'balans.js', 'app.js', 'balans-ui.js', 'help.js', 'rapport.js', 'proces.js', 'excel.js', 'present.js', 'boot.js', 'i18n.js'].map(f => path.join(P.APP, f))], { encoding: 'utf8' }); } catch (e) { hits = e.stdout || ''; }
    ok(!hits.trim(), 'grep: geen verwijzingen naar de oude kasstroom' + (hits ? ' · ' + hits.slice(0, 300) : ''));
    ok(await ev(() => BT.cash === undefined && BT.hasCash === undefined && BT.CASH === undefined && !('cash' in BT.data.FC)), 'BT.cash, BT.hasCash, BT.CASH en D.cash bestaan niet meer');
    // een nieuwe forecast heeft een balans (en geen D.cash)
    const r = await ev(() => { const v = BT.addVer({ naam: 'Test FC2 2027', kind: 'fc', from: 'FC', start: '2027-07-01', deadline: '2027-07-20' }); return { bal: BT.hasBal(v.id), cash: 'cash' in BT.data[v.id] }; });
    ok(r.bal && !r.cash, 'nieuwe versie: balans, geen oude kasgegevens');
  }
};

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: false }); await fontroute(ctx);
    await ctx.addInitScript(() => { try { if (!String(window.name).includes('|t55x')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); window.name += '|t55x'; } localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
    await ctx.addInitScript(() => { window.__btTestSave = async (fn, blob) => { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); await window.__saveNode(fn, btoa(s)); }; });
    const p = await ctx.newPage(), errs = [], res = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.exposeFunction('__saveNode', (n, b64) => { fs.writeFileSync(path.join(OUT, n), Buffer.from(b64, 'base64')); return true; });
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
