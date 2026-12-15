// Test van excel.js (versie 5.0, formaat 3): schepen volgens het vessel-template.
// Business: overzicht + tabblad per schip, formules volgens B.SPECK, vaste bedragen (charter hire, commissie, C&O fee), dagencontrole.
// Ook: CTV (30 schepen, snelheid), formules uit, conflict op een vast bedrag, oud formaat geweigerd, Engels, en kort de andere onderdelen.
// Gebruik: node xls6-test.js   (bestanden in out-xls6/; terugleescontrole met ExcelJS in node, naberekening met LibreOffice)
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ExcelJS = require('exceljs/dist/exceljs.min.js');
const OUT = require('./lib/paths').out('out-xls6');
const URL = require('./lib/paths').url('');
const LOPROF = '-env:UserInstallation=file://' + require('./lib/paths').out('lo-prof');
fs.mkdirSync(path.join(OUT, 'lo', 'rc'), { recursive: true });
const res = [];
const T = (name, ok, extra) => { res.push([!!ok, name]); console.log(`${ok ? 'OK  ' : 'FOUT'} ${name}${extra != null ? ' · ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 400) : ''}`); };
function loCalc(file, name) {
  fs.copyFileSync(file, path.join(OUT, 'lo', name));
  execFileSync('soffice', [LOPROF, '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', path.join(OUT, 'lo', 'rc'), path.join(OUT, 'lo', name)], { stdio: 'ignore', timeout: 180000 });
  return execFileSync('python3', ['-I', path.join(__dirname, 'xlscripts/cmpcalc.py'), path.join(OUT, 'lo', name), path.join(OUT, 'lo', 'rc', name)], { encoding: 'utf8' }).trim().split('\n').pop();
}
const readWb = async f => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(fs.readFileSync(f)); return wb; };
const argb = c => (c.fill && c.fill.fgColor ? c.fill.fgColor.argb : '');
const isF = v => !!v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v);
const open = c => !!c.protection && c.protection.locked === false;
const fOf = v => (isF(v) ? v.formula || v.sharedFormula : null);
// Rij van een sleutel (kolom Q) in een scheepsblad
const rowOf = (ws, key) => { let n = 0; ws.eachRow((row, r) => { if (!n && row.getCell(17).value === key) n = r; }); return n; };
const COL = m => String.fromCharCode(67 + m); // maand 0 = C

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: false }); await fontroute(ctx);
  await ctx.addInitScript(() => { try { if (!String(window.name).includes('|bt-init')) { localStorage.removeItem('bt-proto-3'); localStorage.setItem('bt-lang', 'nl'); window.name += '|bt-init'; } } catch (e) {} });
  await ctx.addInitScript(() => { window.__btTestSave = async (fn, blob) => { const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); await window.__saveNode(fn, btoa(s)); }; });
  const p = await ctx.newPage(), errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.exposeFunction('__saveNode', (name, b64) => { fs.writeFileSync(path.join(OUT, name), Buffer.from(b64, 'base64')); return true; });
  await p.goto(URL + '#schepen'); await p.waitForTimeout(300);

  const go = async r => { await p.evaluate(r => { location.hash = r; }, r); await p.waitForTimeout(200); };
  const toast = () => p.textContent('#toast');
  const dlgText = () => p.textContent('#dlgf');
  const closeDlg = async (v = 'cancel') => { await p.click(`#dlgf button[value=${v}]`); await p.waitForFunction(() => !document.querySelector('#dlg').open); await p.waitForTimeout(250); };
  let lastDlg = '', lastMs = 0;
  async function download(fn, { formulas = true, as } = {}) {
    const f = path.join(OUT, fn); if (fs.existsSync(f)) fs.unlinkSync(f);
    await p.click('[data-act=xlsdown]'); await p.waitForSelector('#dlg[open]');
    lastDlg = await dlgText();
    if (!formulas) await p.uncheck('#dlgf input[name=f]');
    const t0 = Date.now();
    await p.click('#dlgf button[value=ok]');
    for (let i = 0; i < 300 && !fs.existsSync(f); i++) await p.waitForTimeout(25);
    lastMs = Date.now() - t0;
    await p.waitForTimeout(150);
    if (!fs.existsSync(f)) return null;
    if (as) { const g = path.join(OUT, as); fs.renameSync(f, g); return g; }
    return f;
  }
  // Bestand wijzigen in de browser met ExcelJS: {key, m, v} (maandcel van een regel uit het verborgen tabblad; v mag {formula} zijn), {s, a, v}; opt.meta, opt.noMeta
  async function modify(file, edits, opt = {}) {
    const b64 = fs.readFileSync(file).toString('base64');
    const out = await p.evaluate(async ({ b64, edits, opt }) => {
      const X = await APP.xls.lib(), wb = new X.Workbook();
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      await wb.xlsx.load(u.buffer);
      const ms = wb.getWorksheet('bt-meta'), idx = {};
      let tbl = false;
      ms.eachRow(row => { const a = row.getCell(1).value; if (tbl && a) idx[row.getCell(3).value] = { s: a, r: +row.getCell(2).value, mc: +row.getCell(5).value }; if (a === 'sheet') tbl = true; });
      for (const e of edits) {
        if (e.key) { const x = idx[e.key]; if (!x) throw new Error('key ' + e.key); wb.getWorksheet(x.s).getCell(x.r, e.c || x.mc + e.m).value = e.v; continue; }
        const ws = typeof e.s === 'number' ? wb.worksheets[e.s] : wb.getWorksheet(e.s);
        ws.getCell(e.a).value = e.v;
      }
      if (opt.meta) ms.eachRow(row => { const k = row.getCell(1).value; if (k in opt.meta) row.getCell(2).value = opt.meta[k]; });
      if (opt.noMeta) wb.removeWorksheet(ms.id);
      const buf = new Uint8Array(await wb.xlsx.writeBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return btoa(s);
    }, { b64, edits, opt });
    return Buffer.from(out, 'base64');
  }
  async function upload(name, buffer) {
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 3000 }), p.click('[data-act=xlsup]')]);
    const t0 = Date.now();
    await fc.setFiles({ name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer });
    await p.waitForSelector('#dlg[open]', { timeout: 20000 });
    lastMs = Date.now() - t0;
    await p.waitForTimeout(100);
  }
  const val = (pth, ver = 'FC') => p.evaluate(({ pth, ver }) => pth.reduce((a, k) => (a == null ? a : a[k]), APP.B.data[ver]), { pth, ver });
  const calc = (vid, k, m) => p.evaluate(({ vid, k, m }) => APP.B.calcV('FC', vid)[k][m], { vid, k, m });
  const tbl = () => p.$$eval('#dlgf .xlpv:not(.sm) tbody tr', trs => trs.map(t => [...t.children].map(c => c.textContent.trim()).join(' | ')));

  /* ---------- 1. Tankers: sjabloon met overzicht en tabblad per schip ---------- */
  T('knoppen in de unitbalk', (await p.$$eval('.xltools .btn', x => x.map(e => e.textContent))).join() === 'Excel downloaden,Excel uploaden');
  const fT0 = await download('Budgettool FC1 2027 Tankers.xlsx', { formulas: false, as: 'tnk-nofx.xlsx' });
  const fT = await download('Budgettool FC1 2027 Tankers.xlsx', { as: 'tnk.xlsx' });
  T('download Tankers (met en zonder formules)', !!fT && !!fT0, await toast());
  T('dialoog: overzicht, tabblad per schip, Days check, vaste bedragen', /5 tabbladen \(Overzicht, 6101 Noordster, 6102 Poolvos, 6103 IJsvogel, 6104 Zeemeeuw\)/.test(lastDlg) && /Days check \(OPEX days − Calendar days\)/.test(lastDlg) && /vast bedrag staat \(oranje\)/.test(lastDlg) && /Trading result/.test(lastDlg), lastDlg.slice(0, 400));
  {
    const wb = await readWb(fT), wb0 = await readWb(fT0);
    T('tabbladen: Overzicht, 4 schepen, verborgen meta', wb.worksheets.map(w => `${w.name}:${w.state}`).join() === 'Overzicht:visible,6101 Noordster:visible,6102 Poolvos:visible,6103 IJsvogel:visible,6104 Zeemeeuw:visible,bt-meta:veryHidden', wb.worksheets.map(w => w.name));
    const ms = wb.getWorksheet('bt-meta'), meta = {}; ms.eachRow(r => { if (r.number < 13) meta[r.getCell(1).value] = r.getCell(2).value; });
    let nIn = 0, nOv = 0; ms.eachRow(r => { if (r.number > 14) { if (r.getCell(7).value === 'ov') nOv++; else nIn++; } });
    T('meta: formaat 3, TNK, FC, invoer- en vaste-bedragregels', meta.format === 3 && meta.unit === 'TNK' && meta.ver === 'FC' && nOv === 12 && nIn > 150, { meta: meta.format, nIn, nOv });
    T('alle tabbladen beveiligd zonder wachtwoord', wb.worksheets.every(w => w.sheetProtection && w.sheetProtection.sheet && !w.sheetProtection.algorithmName && !w.sheetProtection.password), wb.worksheets.map(w => !!w.sheetProtection));
    const ws = wb.getWorksheet('6101 Noordster'), ws0 = wb0.getWorksheet('6101 Noordster');
    const lab = [], keys = [];
    ws.eachRow((row, r) => { if (r > 7) { lab.push(row.getCell(1).value); keys.push(row.getCell(17).value); } });
    const vrows = await p.evaluate(() => APP.VROWS.map(r => (r.g ? APP.rg(r) : APP.rl(r))));
    const labNoChk = lab.filter(l => l !== 'Days check (OPEX days − Calendar days)');
    T('alle templateregels in schermvolgorde met sectiekoppen (Engels)', JSON.stringify(labNoChk) === JSON.stringify(vrows), { n: lab.length, first: lab.slice(0, 4) });
    const R = k => rowOf(ws, k);
    T('dagencontrole direct onder OPEX days', R('calc:DCHK') === R('calc:OPEXD') + 1 && ws.getCell(`A${R('calc:DCHK')}`).value === 'Days check (OPEX days − Calendar days)');
    const f = (k, m) => fOf(ws.getCell(`${COL(m)}${R(k)}`).value);
    T('formules: sum, mul, fix (2,5% van Gross revenue), ratio met IF, cal = Fleet × dagen', f('calc:GR', 6) === `I${R('v:6101:ov:CH')}+I${R('v:6101:CTC')}+I${R('v:6101:RELREV')}-I${R('v:6101:RELEXP')}` && f('v:6101:ov:CH', 6) === `I${R('v:6101:HIRE')}*I${R('calc:EMP')}` && f('v:6101:ov:COMM', 6) === `I${R('v:6101:COMMPCT')}/100*I${R('v:6101:ov:CH')}` && f('v:6101:ov:CO', 6) === `0.025*I${R('calc:GR')}` && f('calc:TCE', 6) === `IF(I${R('calc:OPD')}=0,"",I${R('calc:NR')}/I${R('calc:OPD')})` && f('calc:CAL', 1) === `D${R('calc:FLEET')}*28` && f('calc:DCHK', 6) === `ROUND(I${R('calc:OPEXD')}-I${R('calc:CAL')},2)`, [f('calc:GR', 6), f('v:6101:ov:CH', 6), f('v:6101:ov:CO', 6), f('calc:TCE', 6), f('calc:CAL', 1)]);
    const y = k => fOf(ws.getCell(`O${R(k)}`).value);
    T('jaarkolom: som, tarief uit totalen (Hire per day, commissie-%), FTE gemiddeld, Fleet leeg', y('calc:TR') === `SUM(C${R('calc:TR')}:N${R('calc:TR')})` && y('v:6101:HIRE') === `IF(O${R('calc:EMP')}=0,"",O${R('v:6101:ov:CH')}/O${R('calc:EMP')})` && y('v:6101:COMMPCT') === `IF(O${R('v:6101:ov:CH')}=0,"",O${R('v:6101:ov:COMM')}/O${R('v:6101:ov:CH')}*100)` && y('v:6101:FTE') === `SUM(C${R('v:6101:FTE')}:N${R('v:6101:FTE')})/12` && ws.getCell(`O${R('calc:FLEET')}`).value == null && y('calc:UTIL') === `IF(O${R('calc:OPD')}=0,"",O${R('calc:EMP')}/O${R('calc:OPD')}*100)`, [y('v:6101:HIRE'), y('v:6101:FTE'), y('calc:UTIL')]);
    const c = (k, m) => ws.getCell(`${COL(m)}${R(k)}`);
    T('kleuren: invoer geel en open, actual grijs en dicht, berekend wit, ander scherm grijsblauw', argb(c('v:6101:HIRE', 6)) === 'FFFFF2CC' && open(c('v:6101:HIRE', 6)) && argb(c('v:6101:HIRE', 1)) === 'FFE4E7EC' && !open(c('v:6101:HIRE', 1)) && argb(c('calc:GR', 6)) === 'FFFFFFFF' && argb(c('calc:DEPV', 6)) === 'FFF1F3F6' && !open(c('calc:DEPV', 6)) && ws.getCell(`P${R('calc:DD')}`).value === 'Komt uit Dokkingen');
    T('vaste-bedragcel zonder vast bedrag: formule, open, stippelrand', isF(c('v:6101:ov:CH', 6).value) && open(c('v:6101:ov:CH', 6)) && c('v:6101:ov:CH', 6).border.top.style === 'dashed' && !open(c('v:6101:ov:CH', 1)));
    T('validatie: dagen 0 t/m dagen in de maand, percentage 0–100', JSON.stringify(c('v:6101:UNPL', 3).dataValidation.formulae) === '[0,30]' && JSON.stringify(c('v:6101:COMMPCT', 3).dataValidation.formulae) === '[0,100]', [c('v:6101:UNPL', 3).dataValidation, c('v:6101:COMMPCT', 3).dataValidation]);
    const cf = ws.conditionalFormattings || [];
    T('dagencontrole: voorwaardelijke opmaak rood als ≠ 0', cf.length === 1 && cf[0].ref === `C${R('calc:DCHK')}:O${R('calc:DCHK')}` && /AND\(ISNUMBER\(C\d+\),C\d+<>0\)/.test(cf[0].rules[0].formulae[0]) && cf[0].rules[0].style.font.color.argb === 'FFB42318', cf);
    T('blokkeren, afdrukbereik, terug naar overzicht', ws.views[0].state === 'frozen' && ws.views[0].xSplit === 2 && ws.views[0].ySplit === 7 && /A1:O\d+$/.test(ws.pageSetup.printArea) && /HYPERLINK\("#'Overzicht'!A1"/.test(fOf(ws.getCell('P1').value)), ws.pageSetup.printArea);
    let nf = 0, nf0 = 0;
    wb.worksheets.forEach(w => w.eachRow(r => r.eachCell(x => { if (isF(x.value)) nf++; })));
    wb0.worksheets.forEach(w => w.eachRow(r => r.eachCell(x => { if (isF(x.value)) nf0++; })));
    T('formules alleen met de optie', nf > 1500 && nf0 === 0, { nf, nf0 });
    T('zonder formules: berekende waarden en vaste-bedragcel als waarde', typeof ws0.getCell(`I${R('v:6101:ov:CH')}`).value === 'number' && Math.abs(ws0.getCell(`I${R('v:6101:ov:CH')}`).value - await calc('6101', 'CH', 6)) < 1e-6);
    const z = wb.getWorksheet('6104 Zeemeeuw'), Rz = k => rowOf(z, k), f0 = await p.evaluate(() => Array.from(APP.B.calcV('FC', '6104').inF).findIndex(Boolean)), a = COL(f0 - 1), i = COL(f0);
    T(`6104 buiten de vloot (tot ${a}) leeg en grijs; vanaf kolom ${i} geel`, f0 > 3 && z.getCell(`${a}${Rz('v:6104:HIRE')}`).value == null && argb(z.getCell(`${a}${Rz('v:6104:HIRE')}`)) === 'FFE4E7EC' && !open(z.getCell(`${a}${Rz('v:6104:HIRE')}`)) && argb(z.getCell(`${i}${Rz('v:6104:HIRE')}`)) === 'FFFFF2CC' && open(z.getCell(`${i}${Rz('v:6104:HIRE')}`)) && z.getCell(`${a}${Rz('calc:FLEET')}`).value === 0 && z.getCell(`${i}${Rz('calc:FLEET')}`).value === 1 && z.getCell(`${a}${Rz('v:6104:ov:CH')}`).value == null, f0);
    const ov = wb.getWorksheet('Overzicht');
    const hdr = ov.getRow(7).values.slice(1);
    T('overzicht: kolommen, rij per schip met formules naar het scheepsblad, totaal', JSON.stringify(hdr) === '["Schip-id","Schip","Operational days","Net revenue total","Total operating expenses","Trading result","TCE (per day)","Days check"]' && fOf(ov.getCell('F8').value) === `'6101 Noordster'!O${R('calc:TR')}` && /HYPERLINK\("#'6101 Noordster'!A1","Noordster"\)/.test(fOf(ov.getCell('B8').value)) && ov.getCell('B12').value === 'Totaal' && fOf(ov.getCell('F12').value) === 'SUM(F8:F11)' && /SUMPRODUCT\(ABS\('6101 Noordster'!F\d+:N\d+\)\)/.test(fOf(ov.getCell('H8').value)), [hdr, fOf(ov.getCell('H8').value)]);
    T('overzicht: trading result = rekenkern', Math.abs(ov.getCell('F8').value.result - (await p.evaluate(() => APP.B.calcV('FC', '6101').fy.TR))) < 1e-6);
    T('overzicht: filter en rode opmaak voor Days check', ov.autoFilter === 'A7:H11' && (ov.conditionalFormattings || []).length === 1, ov.autoFilter);
  }
  try { const o = loCalc(fT, 'tnk.xlsx'); T('LibreOffice rekent dezelfde uitkomsten (Tankers)', /mismatches 0$/.test(o), o); } catch (e) { T('LibreOffice-naberekening Tankers', false, e.message); }

  /* ---------- 2. Ongewijzigd uploaden: 0 wijzigingen ---------- */
  for (const [f, n] of [[fT, 'met formules'], [fT0, 'zonder formules']]) {
    await upload(`Tankers ongewijzigd ${n}.xlsx`, fs.readFileSync(f));
    const txt = await dlgText();
    T(`ongewijzigd uploaden (${n}): 0 wijzigingen, niets genegeerd of afgewezen, geen OK-knop`, /0 wijzigingen/.test(txt) && /0 genegeerd/.test(txt) && /0 afgewezen/.test(txt) && /geen wijzigingen ten opzichte van de stand bij het downloaden/.test(txt) && !(await p.$('#dlgf button[value=ok]')) && !/dagen tellen niet op/.test(txt), txt.slice(0, 300));
    await closeDlg();
  }

  /* ---------- 3. Invoer, vast bedrag, dagen: uploaden en toepassen ---------- */
  const hire0 = await val(['v', '6101', 'HIRE', 6]), unpl0 = await val(['v', '6103', 'UNPL', 8]), co5 = await calc('6101', 'CO', 5), ch7 = await calc('6102', 'CH', 7);
  let buf = await modify(fT, [
    { key: 'v:6101:HIRE', m: 6, v: 25000 },
    { key: 'v:6102:ov:CH', m: 7, v: 700000 },
    { key: 'v:6103:UNPL', m: 8, v: unpl0 + 2 },
    { key: 'v:6101:ov:CO', m: 5, v: Math.round(co5 * 100) / 100 + 0.3 },
    { key: 'v:6104:ov:COMM', m: 2, v: 12345 }
  ]);
  await upload('Tankers ingevuld.xlsx', buf);
  let txt = await dlgText(), rows = await tbl();
  T('voorbeeld: 3 wijzigingen, 0 conflicten, 1 genegeerd (buiten de vloot)', /3 wijzigingen/.test(txt) && /0 conflicten/.test(txt) && /1 genegeerd/.test(txt) && /Zeemeeuw · Commissions & brokerage fees external · mrt: buiten de vloot/.test(txt), rows);
  T('voorbeeld: vast bedrag met "berekend" en keuze "vast bedrag uit Excel"', rows.some(r => /^Poolvos \| Charter hire \| aug \| berekend \| 700\.000 \| /.test(r) && /vast bedrag uit Excel$/.test(r)), rows);
  T('voorbeeld: C&O fee binnen 0,5 USD van de berekening is geen vast bedrag', !rows.some(r => /C&O fee/.test(r)), rows);
  T('voorbeeld: Hire per day en Unplanned non-operational days (Engelse regelnamen)', rows.some(r => /^Noordster \| Hire per day \| jul \| .* \| 25\.000 \| /.test(r)) && rows.some(r => /^IJsvogel \| Unplanned non-operational days \| sep/.test(r)), rows);
  T('melding: dagen tellen niet op bij IJsvogel (sep, 2 te veel)', /Na deze upload tellen de dagen niet op bij 1 schip/.test(txt) && /IJsvogel: sep \(2 te veel\)/.test(txt) && !/was al zo/.test(txt) && /dagen tellen niet op \(1\)/.test(txt), txt.match(/Na deze upload[^]*?indienen kan pas/) && txt.match(/Na deze upload[^]*?indienen kan pas/)[0]);
  T('notitie vaste bedragen: 1 ingevuld, 0 gewist', /Vaste bedragen \(charter hire, commissie, C&O fee\): 1 ingevuld, 0 gewist/.test(txt));
  await p.screenshot({ path: path.join(OUT, 'preview-tnk-1440.png') });
  T('OK-knop "3 wijzigingen toepassen"', (await p.textContent('#dlgf button[value=ok]')) === '3 wijzigingen toepassen');
  await closeDlg('ok');
  T('toegepast in B.data: invoer, vast bedrag, dagen', (await val(['v', '6101', 'HIRE', 6])) === 25000 && (await val(['v', '6102', 'ov', 'CH', 7])) === 700000 && (await val(['v', '6103', 'UNPL', 8])) === unpl0 + 2 && (await val(['v', '6101', 'ov', 'CO', 5])) == null, [hire0, unpl0]);
  T('rekenkern: charter hire Poolvos aug = vast bedrag', (await calc('6102', 'CH', 7)) === 700000 && (await p.evaluate(() => APP.B.calcV('FC', '6102').ovr.CH[7])), ch7);
  T('toast: verwerkt + dagen tellen niet op bij IJsvogel', /Excel-upload verwerkt: 3 wijzigingen toegepast/.test(await toast()) && /de dagen tellen niet op bij IJsvogel \(sep \(2 te veel\)\)/.test(await toast()), await toast());
  let st = await p.evaluate(() => ({ h: APP.ST.XL.hist[0], snap: APP.ST.SNAP[0], log: APP.ST.LOG.slice(0, 4).map(x => ({ regel: x.regel, obj: x.obj, m: x.m, van: x.van, naar: x.naar, note: x.note })) }));
  const lCH = st.log.find(x => x.regel === 'Charter hire'), lH = st.log.find(x => x.regel === 'Hire per day');
  T('logboek: samenvatting, vast bedrag met notitie "Vast bedrag ingevuld" en "(berekend)"', st.log[0].regel === 'Excel-upload' && /dagen tellen niet op bij 1 schip/.test(st.log[0].note) && lCH && lCH.note === 'Vast bedrag ingevuld' && lCH.obj === 'Poolvos' && lCH.m === 'aug' && /\(berekend\)$/.test(lCH.van) && lCH.naar === '700.000' && lH && lH.note === 'Excel-upload Tankers ingevuld.xlsx', st.log);
  T('momentopname "excel" met het vaste bedrag', st.snap.kind === 'excel' && st.snap.unit === 'TNK' && st.snap.note === 'Tankers ingevuld.xlsx' && st.snap.d['v:6102:ov:CH'] && st.snap.d['v:6102:ov:CH'][7] === 700000 && st.snap.d['v:6102:ov:CH'][6] === null, st.snap.d['v:6102:ov:CH']);
  T('historie: 3 wijzigingen, 1 genegeerd, dagen bij 1 schip', st.h.n === 3 && st.h.ign === 1 && st.h.gaps === 1, st.h);
  T('focus terug op de uploadknop', await p.evaluate(() => document.activeElement && document.activeElement.dataset.act) === 'xlsup');

  /* ---------- 4. Vast bedrag in het bestand, en wissen door de formule terug te zetten ---------- */
  const fT2 = await download('Budgettool FC1 2027 Tankers.xlsx', { as: 'tnk-2.xlsx' });
  {
    const wb = await readWb(fT2), ws = wb.getWorksheet('6102 Poolvos'), r = rowOf(ws, 'v:6102:ov:CH'), cell = ws.getCell(`J${r}`);
    T('download: vast bedrag als waarde, oranje, open', cell.value === 700000 && argb(cell) === 'FFF9CB9C' && open(cell) && isF(ws.getCell(`K${r}`).value), [cell.value, argb(cell)]);
    const w3 = wb.getWorksheet('6103 IJsvogel'), d = rowOf(w3, 'calc:DCHK');
    T('download: dagencontrole IJsvogel sep = 2 (rood via opmaak)', w3.getCell(`K${d}`).value.result === 2 && (w3.getCell(`J${d}`).value.result || 0) === 0, w3.getCell(`K${d}`).value);
    const ov = wb.getWorksheet('Overzicht');
    T('overzicht: Days check IJsvogel 2', ov.getCell('H10').value.result === 2 && ov.getCell('H12').value.result === 2, ov.getCell('H10').value);
  }
  // Formule terugzetten (dezelfde formule als in de buurmaand: kolom K = sep, J = aug) en de dagen van IJsvogel rechtzetten
  {
    const wb = await readWb(fT2), ws = wb.getWorksheet('6102 Poolvos');
    const fK = fOf(ws.getCell(`K${rowOf(ws, 'v:6102:ov:CH')}`).value).replace(/K/g, 'J');
    buf = await modify(fT2, [{ key: 'v:6102:ov:CH', m: 7, v: { formula: fK } }, { key: 'v:6103:UNPL', m: 8, v: unpl0 }]);
  }
  await upload('Tankers formule terug.xlsx', buf);
  txt = await dlgText(); rows = await tbl();
  T('voorbeeld: 2 wijzigingen, vast bedrag "weer berekend", geen dagenmelding', /2 wijzigingen/.test(txt) && rows.some(r => /^Poolvos \| Charter hire \| aug \| 700\.000 \| berekend \| /.test(r) && /weer berekend$/.test(r)) && !/tellen de dagen niet op/.test(txt) && /0 ingevuld, 1 gewist/.test(txt), rows);
  await closeDlg('ok');
  st = await p.evaluate(() => APP.ST.LOG.slice(0, 3).map(x => ({ regel: x.regel, m: x.m, van: x.van, naar: x.naar, note: x.note })));
  const lC = st.find(x => x.regel === 'Charter hire');
  T('vast bedrag gewist: B.data en logboek "Vast bedrag gewist" (naar: berekend)', (await val(['v', '6102', 'ov', 'CH', 7])) == null && Math.abs((await calc('6102', 'CH', 7)) - ch7) < 1e-6 && lC && lC.note === 'Vast bedrag gewist' && lC.van === '700.000' && lC.naar === 'berekend', st);
  T('dagen kloppen weer', (await p.evaluate(() => APP.vGaps(APP.B.calcV('FC', '6103'), 'FC').length)) === 0);
  await p.evaluate(() => APP.undo()); await p.waitForTimeout(150);
  T('ongedaan maken (1 stap): vast bedrag en dagen terug', (await val(['v', '6102', 'ov', 'CH', 7])) === 700000 && (await val(['v', '6103', 'UNPL', 8])) === unpl0 + 2);
  await p.evaluate(() => APP.undo()); await p.waitForTimeout(150);
  T('ongedaan maken (2e stap): eerste upload helemaal terug', (await val(['v', '6101', 'HIRE', 6])) === hire0 && (await val(['v', '6102', 'ov', 'CH', 7])) == null && (await val(['v', '6103', 'UNPL', 8])) === unpl0);

  /* ---------- 5. Zonder formules: vergelijken met de berekening uit de geüploade invoer ---------- */
  const emp9 = await calc('6101', 'EMP', 9), comm10 = await calc('6103', 'COMM', 10);
  buf = await modify(fT0, [
    { key: 'v:6101:HIRE', m: 9, v: 30000 },
    { key: 'v:6101:ov:CH', m: 9, v: 30000 * emp9 },
    { key: 'v:6103:ov:COMM', m: 10, v: 999 },
    { key: 'v:6102:ov:CO', m: 4, v: null }
  ]);
  await upload('Tankers zonder formules.xlsx', buf);
  txt = await dlgText(); rows = await tbl();
  T('zonder formules: charter hire = nieuwe berekening is geen vast bedrag; commissie wel; lege cel = berekend', /2 wijzigingen/.test(txt) && rows.some(r => /^IJsvogel \| Commissions & brokerage fees external \| nov \| berekend \| 999 \| /.test(r)) && !rows.some(r => /Charter hire|C&O fee/.test(r)) && /0 afgewezen/.test(txt), rows);
  await closeDlg('ok');
  T('toegepast: Hire per day okt en vast bedrag commissie nov', (await val(['v', '6101', 'HIRE', 9])) === 30000 && (await val(['v', '6101', 'ov', 'CH', 9])) == null && (await val(['v', '6103', 'ov', 'COMM', 10])) === 999, comm10);
  const fT3 = await download('Budgettool FC1 2027 Tankers.xlsx', { formulas: false, as: 'tnk-3-nofx.xlsx' });
  await upload('Tankers leeg vast bedrag.xlsx', await modify(fT3, [{ key: 'v:6103:ov:COMM', m: 10, v: null }]));
  rows = await tbl();
  T('zonder formules: cel leegmaken wist het vaste bedrag', rows.length === 1 && /^IJsvogel \| Commissions & brokerage fees external \| nov \| 999 \| berekend/.test(rows[0]), rows);
  await closeDlg('ok');
  T('vast bedrag commissie gewist', (await val(['v', '6103', 'ov', 'COMM', 10])) == null && Math.abs((await calc('6103', 'COMM', 10)) - comm10) < 1e-6);

  /* ---------- 6. Conflict op een vast bedrag ---------- */
  const fC = await download('Budgettool FC1 2027 Tankers.xlsx', { as: 'tnk-c.xlsx' });
  await p.evaluate(() => APP.apply([8, 10].map(m => ({ path: ['v', '6101', 'ov', 'CO', m], v: 5000, unit: 'TNK', obj: 'Noordster', regel: 'C&O fee (internal)', m, fmt: x => String(x) })), 'test', 'collega', 'FC'));
  await upload('Tankers conflict.xlsx', await modify(fC, [{ key: 'v:6101:ov:CO', m: 8, v: 6000 }]));
  txt = await dlgText(); rows = await tbl();
  T('conflict: in de tool vast bedrag 5.000, in Excel 6.000; ongewijzigde cel blijft de tool', /1 conflict\b/.test(txt) && /0 wijzigingen/.test(txt) && rows.length === 1 && /^Noordster \| C&O fee \(internal\) \| sep \| 5\.000 \| 6\.000 \| \+1\.000/.test(rows[0]), rows);
  await p.check('#dlgf .xlconf input[value=excel]');
  await closeDlg('ok');
  T('Excel gekozen: 6.000; okt blijft 5.000 uit de tool', (await val(['v', '6101', 'ov', 'CO', 8])) === 6000 && (await val(['v', '6101', 'ov', 'CO', 10])) === 5000);
  await p.evaluate(() => APP.undo()); await p.waitForTimeout(120); await p.evaluate(() => APP.undo()); await p.waitForTimeout(120);
  T('twee keer ongedaan: geen vaste bedragen meer', (await val(['v', '6101', 'ov', 'CO', 8])) == null && (await val(['v', '6101', 'ov', 'CO', 10])) == null);

  /* ---------- 7. Afgewezen: negatief vast bedrag, te veel dagen, percentage > 100 ---------- */
  await upload('Tankers fouten.xlsx', await modify(fC, [{ key: 'v:6102:ov:COMM', m: 6, v: -5 }, { key: 'v:6102:UNPL', m: 3, v: 31 }, { key: 'v:6102:COMMPCT', m: 4, v: 120 }, { key: 'v:6102:ov:CH', m: 5, v: 'abc' }]));
  txt = await dlgText();
  T('afgewezen: negatief, 31 dagen in april, 120%, geen getal', /4 afgewezen/.test(txt) && /negatief/.test(txt) && /31 dagen, maar apr telt 30 dagen/.test(txt) && /120,00% is meer dan 100%/.test(txt) && /geen getal \(‘abc’\)/.test(txt), txt.match(/Afgewezen[^]*?(Genegeerd|Aansluiting)/) && txt.match(/Afgewezen[^]*?(Genegeerd|Aansluiting)/)[0]);
  await closeDlg();

  /* ---------- 8. Oud formaat geweigerd ---------- */
  await upload('oud.xlsx', await modify(fC, [], { meta: { format: 2 } }));
  T('formaat 2 geweigerd met de bestaande melding', /Uploaden niet mogelijk/.test(await dlgText()) && /eerdere versie van de tool/.test(await dlgText()), (await dlgText()).slice(0, 160));
  await closeDlg();
  await upload('leeg.xlsx', await modify(fC, [], { noMeta: true }));
  T('geen sjabloon', /geen Excel-bestand uit de budgettool/.test(await dlgText()));
  await closeDlg();

  /* ---------- 9. Crew Transfer: 30 schepen, overzicht, snelheid ---------- */
  await p.evaluate(() => APP.ACT.biz({ dataset: { v: 'CTV' } })); await p.waitForTimeout(200);
  const fV = await download('Budgettool FC1 2027 Crew Transfer.xlsx', { as: 'ctv.xlsx' });
  const msDown = lastMs;
  T('CTV: download (31 tabbladen) binnen 3 s', !!fV && msDown < 3000 && /31 tabbladen \(Overzicht, 6401 Grutto, 6402 [^,]+, …, 6430 [^)]+\)/.test(lastDlg), { ms: msDown, dlg: lastDlg.slice(0, 160) });
  await upload('CTV ongewijzigd.xlsx', fs.readFileSync(fV));
  const msUp = lastMs;
  txt = await dlgText();
  T('CTV: ongewijzigd uploaden binnen 3 s: 0 wijzigingen, Pijlstaart al niet in orde', msUp < 3000 && /0 wijzigingen/.test(txt) && /0 afgewezen/.test(txt) && /Pijlstaart: aug \(2 te veel\) \(was al zo\)/.test(txt), { ms: msUp });
  await closeDlg();
  {
    const wb = await readWb(fV), ov = wb.getWorksheet('Overzicht');
    T('CTV: overzicht + 30 scheepsbladen + meta', wb.worksheets.length === 32 && wb.worksheets[0].name === 'Overzicht' && ov.getCell('B38').value === 'Totaal', wb.worksheets.length);
    let pij = 0; for (let r = 8; r <= 37; r++) if (ov.getCell(`A${r}`).value === '6417') pij = r;
    T('CTV: overzicht Days check Pijlstaart 2, totaal 2, formules naar de bladen', pij && ov.getCell(`H${pij}`).value.result === 2 && ov.getCell('H38').value.result === 2 && /'6417 Pijlstaart'!/.test(fOf(ov.getCell(`H${pij}`).value)), pij && ov.getCell(`H${pij}`).value);
    const sheets = wb.worksheets.slice(1, 31);
    T('CTV: elk scheepsblad heeft de dagencontrole met rode opmaak en is beveiligd', sheets.every(w => (w.conditionalFormattings || []).length === 1 && w.sheetProtection && w.sheetProtection.sheet && rowOf(w, 'calc:DCHK') > 0));
    const w = wb.getWorksheet('6417 Pijlstaart'), d = rowOf(w, 'calc:DCHK');
    T('CTV: Pijlstaart aug = 2 in de dagencontrole', w.getCell(`J${d}`).value.result === 2);
    // Pijlstaart rechtzetten: een dagregel in aug 2 lager
    const fix = await p.evaluate(() => { const v = APP.B.data.FC.v['6417']; return ['UNPL', 'OPL', 'UNEMP', 'EMPU', 'EMPF'].find(k => (v[k] || [])[7] >= 2); });
    const old = await val(['v', '6417', fix, 7]);
    await upload('CTV Pijlstaart.xlsx', await modify(fV, [{ key: `v:6417:${fix}`, m: 7, v: old - 2 }]));
    txt = await dlgText();
    T(`CTV: dagen rechtgezet (${fix} aug −2): 1 wijziging, geen dagenmelding meer`, /1 wijziging\b/.test(txt) && !/tellen de dagen niet op/.test(txt), (await tbl()));
    await closeDlg('ok');
    T('CTV: Pijlstaart zonder open dagen', (await p.evaluate(() => APP.vGaps(APP.B.calcV('FC', '6417'), 'FC').length)) === 0);
  }
  try { const o = loCalc(fV, 'ctv.xlsx'); T('LibreOffice rekent dezelfde uitkomsten (CTV, 30 schepen)', /mismatches 0$/.test(o), o); } catch (e) { T('LibreOffice-naberekening CTV', false, e.message); }
  const tm = await p.evaluate(async () => { const X = await APP.xls.lib(), t0 = performance.now(); const { wb } = await APP.xls.buildUnit(X, 'CTV', 'FC', true); const t1 = performance.now(); await wb.xlsx.writeBuffer(); return [Math.round(t1 - t0), Math.round(performance.now() - t1)]; });
  T('CTV: opbouwen en wegschrijven (ms)', tm[0] + tm[1] < 2500, tm);
  await p.evaluate(() => APP.ACT.biz({ dataset: { v: 'TNK' } })); await p.waitForTimeout(150);

  /* ---------- 10. Engels ---------- */
  await p.evaluate(() => APP.ACT.lang({ dataset: { v: 'en' } }));
  const fE = await download('Budgettool FC1 2027 Tankers.xlsx', { as: 'tnk-en.xlsx' });
  {
    const wb = await readWb(fE), ws = wb.getWorksheet('6101 Noordster'), ov = wb.worksheets[0];
    T('EN: Overview, Vessel ID, Line/Unit, templateregels Engels, eenheid days', ov.name === 'Overview' && ov.getCell('A7').value === 'Vessel ID' && ws.getCell('A7').value === 'Line' && ws.getCell('B7').value === 'Unit' && ws.getCell(`A${rowOf(ws, 'v:6101:ov:CH')}`).value === 'Charter hire' && ws.getCell(`B${rowOf(ws, 'calc:CAL')}`).value === 'days' && /^Fictitious figures/.test(ws.getCell('A4').value) && /= Fleet × days in the month/i.test(ws.getCell(`P${rowOf(ws, 'calc:CAL')}`).value), [ov.name, ws.getCell(`B${rowOf(ws, 'calc:CAL')}`).value, ws.getCell(`P${rowOf(ws, 'calc:CAL')}`).value]);
  }
  await upload('Tankers EN.xlsx', await modify(fE, [{ key: 'v:6102:ov:CH', m: 11, v: 650000 }]));
  txt = await dlgText(); rows = await tbl();
  T('EN: voorbeeld met "calculated" en "fixed amount from Excel"', /1 change\b/.test(txt) && rows.some(r => /^Poolvos \| Charter hire \| Dec \| calculated \| 650,000 \| .* \| fixed amount from Excel$/.test(r)) && (await p.textContent('#dlgf button[value=ok]')) === 'Apply 1 change', rows);
  await closeDlg('ok');
  st = await p.evaluate(() => APP.ST.LOG.slice(0, 2).map(x => ({ regel: x.regel, note: x.note, m: x.m })));
  T('EN: logboek bewaart NL (dec, Vast bedrag ingevuld)', st[1].regel === 'Charter hire' && st[1].note === 'Vast bedrag ingevuld' && st[1].m === 'dec', st);
  await go('log');
  T('EN: logboek toont "Fixed amount entered"', /Fixed amount entered/.test(await p.textContent('#view')));
  await p.evaluate(() => APP.ACT.lang({ dataset: { v: 'nl' } }));
  await go('schepen');

  /* ---------- 11. Andere onderdelen blijven werken ---------- */
  await go('ga'); await p.evaluate(() => APP.ACT.ent({ dataset: { v: 'S20' } })); await p.waitForTimeout(150);
  const fS = await download('Budgettool FC1 2027 S20 Shipmanagement B.V.xlsx', { as: 's20.xlsx' });
  const ict6 = await val(['ga', 'S20-0400', 'ict', 6]);
  await upload('S20.xlsx', await modify(fS, [{ key: 'ga:S20-0400:ict', m: 6, v: ict6 + 1500 }]));
  T('S20: 1 wijziging', /1 wijziging\b/.test(await dlgText()), await tbl());
  await closeDlg('ok');
  T('S20: toegepast', (await val(['ga', 'S20-0400', 'ict', 6])) === ict6 + 1500);
  try { const o = loCalc(fS, 's20.xlsx'); T('LibreOffice rekent dezelfde uitkomsten (S20)', /mismatches 0$/.test(o), o); } catch (e) { T('LibreOffice S20', false, e.message); }
  await go('dokken');
  const fD = await download('Budgettool FC1 2027 Dokkingen.xlsx', { as: 'dock.xlsx' });
  await upload('Dokkingen.xlsx', await modify(fD, [{ key: 'dk:dk-6204:c', m: 10, v: 650000 }]));
  T('Dokkingen: 1 wijziging', /1 wijziging\b/.test(await dlgText()), await tbl());
  await closeDlg('ok');
  await go('afs');
  const fF = await download('Budgettool FC1 2027 Afschrijvingen & activa.xlsx', { as: 'afs.xlsx' });
  const sch5 = await val(['afs', '6101', 'sch', 5]);
  await upload('Afs.xlsx', await modify(fF, [{ key: 'afs:6101:sch', m: 5, v: sch5 + 100 }]));
  T('Afschrijvingen: 1 wijziging', /1 wijziging\b/.test(await dlgText()), await tbl());
  await closeDlg('ok');
  await go('overig');
  const fX = await download('Budgettool FC1 2027 Overige posten.xlsx', { as: 'top.xlsx' });
  await upload('Overig.xlsx', await modify(fX, [{ key: 'top:fx', m: 6, v: -4321 }]));
  T('Overige posten: 1 wijziging (negatief koersverschil)', /1 wijziging\b/.test(await dlgText()), await tbl());
  await closeDlg('ok');

  /* ---------- 12. Excel-export: Trading result en KPI's volgens het template ---------- */
  const ex = await p.evaluate(() => { const v = APP.xls.dataset('vres'), k = APP.xls.dataset('kpi'), pl = APP.xls.dataset('pl'); return { vn: v.name, vr: v.rows.filter(r => r[2] === '6101').map(r => r[5]), kn: k.name, kr: k.rows.filter(r => r[2] === '6101').map(r => r[5] + '|' + r[6]), pl: pl.rows.filter(r => r[1] === 'Totaal').map(r => r[3]), led: APP.xls.compare ? 1 : 0 }; });
  T('export: tabblad Trading result met bedragregels (Charter hire … Trading result)', ex.vn === 'Trading result' && ex.vr.includes('Charter hire') && ex.vr.includes('Gross revenue') && ex.vr.includes('Voyage related expenses') && ex.vr.includes('NET REVENUE TOTAL') && ex.vr.includes('TOTAL OPERATING EXPENSES') && ex.vr.includes('TRADING RESULT') && !ex.vr.includes('Hire per day'), ex.vr.slice(0, 8));
  T("export: Vloot-KPI's met dagen en verhoudingen", ex.kn === "Vloot-KPI's" && ['Calendar days', 'Operational days', 'Employed days', 'Non-operational days', 'OPEX days', '% Utilization', 'TCE (per day)', 'Hire per day', 'Operating expenses per day (ex. DD)'].every(x => ex.kr.some(r => r.startsWith(x + '|'))), ex.kr.slice(0, 6));
  T('export W&V: Charter hire, OPEX-categorieën, Trading result', ['Charter hire', 'Net revenue excl. IC fees', 'Bemanning', 'Technisch onderhoud', 'Operating expenses excl. fees', 'Trading result excl. fees', 'Geheugenpost: intercompany fees'].every(x => ex.pl.includes(x)), ex.pl.slice(0, 12));
  await go('export');
  await p.click('[data-act=xlall][data-v="1"]'); await p.waitForTimeout(200);
  const fx0 = fs.readdirSync(OUT).filter(f => /^Budgettool export/.test(f)); fx0.forEach(f => fs.unlinkSync(path.join(OUT, f)));
  await p.click('#xlexp');
  for (let i = 0; i < 200 && !fs.readdirSync(OUT).some(f => /^Budgettool export/.test(f)); i++) await p.waitForTimeout(50);
  const fExp = fs.readdirSync(OUT).find(f => /^Budgettool export/.test(f));
  if (fExp) { const wb = await readWb(path.join(OUT, fExp)); T('export: alle datasets in één bestand', wb.worksheets.map(w => w.name).join() === "Info,W&V,Trading result,Vloot-KPI's,G&A,FTE,Dokkingen,Afschrijvingen,Balans per maand,Kasstroom per maand,Invoer,Toelichtingen,Logboek", wb.worksheets.map(w => w.name)); }
  else T('export: bestand gemaakt', false, await toast());

  T('geen consolefouten', !errs.length, errs.slice(0, 5));
  const bad = res.filter(r => !r[0]);
  console.log(bad.length ? `\n${bad.length} van ${res.length} controles mislukt` : `\nAlle ${res.length} controles geslaagd`);
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
