/* Budgettool-prototype: Excel downloaden en uploaden per onderdeel, Excel-export. Alle namen en cijfers zijn verzonnen.
   - A.xlsTools(uid): knoppen 'Excel downloaden' en 'Excel uploaden' in de unitbalk van elk invoerscherm.
   - Downloaden: sjabloon per onderdeel en versie (ExcelJS, pas geladen als iemand het gebruikt). Een verborgen tabblad
     (state 'veryHidden') bewaart per invoerregel de stand bij het downloaden: de basis voor de driewegvergelijking.
     Business: vooraan een overzicht (één rij per schip), daarna een tabblad per schip met alle regels van het vessel-template
     (B.TL / A.VROWS) in schermvolgorde; berekende regels als Excel-formules volgens B.SPECK, jaarkolom volgens B.spanT,
     een dagencontrole (Days check) en charter hire, commissie en C&O fee als formule of vast bedrag (B.TOV).
     Entiteit: tabblad per kostenplaats. Dokkingen: één tabblad, per dokregel dagen en kosten.
     Afschrijvingen & activa: tabbladen Schepen en Overige activa. Overige posten: één tabblad.
   - Uploaden: controles, vergelijking basis / Excel / tool, voorbeeld met conflicten, toepassen als één stap (A.apply).
     Regels in het bestand die niet (meer) in de tool bestaan, worden gemeld en niet toegepast. Bij schepen ook de vaste
     bedragen (een gewijzigde waarde die afwijkt van de berekening = vast bedrag, een formule = berekend) en een melding als
     de dagen na de upload niet optellen.
   - V.export: gekozen datasets naar één Excel-bestand met een tabblad per dataset.
   Opslag: ST.XL = { hist: [laatste 20 uploads], tr: { logtekst NL: EN } } en ST.STAMP.xls. Keuzes van het exportscherm in S.xe. */
'use strict';
(() => {
  const A = window.APP, B = A.B, { M12, MND, VES, CC, BIZ, OPX } = B;
  const { S, ST, V, ACT, CHGH, H, raw, F, I, L, tr, td, tv, $ } = A;

  // Termen die dit bestand opslaat of toont (logboek, momentopnamen, export)
  I.add({ 'Excel-upload': 'Excel upload', 'Excel-export': 'Excel export', 'Reiskosten en C&O fee': 'Voyage costs and C&O fee' });

  /* ---------- hulpjes ---------- */
  const XURL = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  // Formaat 3 (versie 5.0): schepen volgens het vessel-template. Bestanden van formaat 1 en 2 worden geweigerd.
  const MARK = 'budgettool-template', FORMAT = 3, METAWS = 'bt-meta';
  // Zonder kolommen vooraan: eerste maandkolom C, jaarkolom O, verborgen sleutelkolom P. HR = kopregel van de tabel.
  // Tabbladen met kolommen vooraan (schip, soort, bron …) schuiven op; de kolommen per regel staan in het verborgen tabblad.
  const C0 = 3, CK = 16, HR = 7;
  const lib = () => A.loadScript(XURL, 'ExcelJS');
  const isBiz = uid => A.isBiz(uid), isEnt = uid => A.isEnt(uid);
  const uName = uid => (A.unit(uid) || { naam: uid }).naam;
  const fileSafe = s => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
  const colL = n => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
  const nfmt = d => (d >= 2 ? '#,##0.00' : d === 1 ? '#,##0.0' : '#,##0');
  const rfmt = r => (r.pct ? (r.dec >= 2 ? '0.00' : '0.0') : nfmt(r.dec || 0));
  const eq = (a, b) => { const x = +a || 0, y = +b || 0; return Math.abs(x - y) <= 1e-7 * Math.max(1, Math.abs(x), Math.abs(y)); };
  const same = (a, b) => (a == null || b == null ? a == null && b == null : eq(a, b)); // vast bedrag: null = berekend
  const fin = x => (Number.isFinite(x) ? x : null);
  const rv = x => (Number.isFinite(x) ? x : ''); // uitkomst van een formule; '' als de deler 0 is (zoals de tool: leeg)
  const amp = s => String(s).replace(/&/g, '&&'); // kop- en voettekst van Excel
  const qs = s => `'${String(s).replace(/'/g, "''")}'`; // tabbladnaam in een formule
  const nWord = (n, one, more) => `${F.n(n)} ${n === 1 ? one : more}`;
  const XL = () => (ST.XL && typeof ST.XL === 'object' ? ST.XL : (ST.XL = {}));
  // Regelnaam tonen: namen van het vessel-template (lit) blijven Engels, andere opgeslagen namen via tr()
  const rname = c => (c.lit ? c.regel : tr(c.regel));
  // Bron van een dokregel of activum, zoals in de tool: "uit Budget 2027" of "nieuw in FC1 2027"
  const srcTxt = (src, ver) => (src === ver ? (B.kind(ver) === 'ac' ? '' : L(`nieuw in ${B.vn(ver)}`, `new in ${B.vn(ver)}`)) : L(`uit ${B.vn(src)}`, `from ${B.vn(src)}`));
  // Namen van tabbladen: hoogstens 31 tekens, zonder [ ] : * ? / \ en uniek
  function sheetName(s, used) {
    const base = String(s).replace(/[[\]:*?/\\]/g, '-').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Blad';
    let n = base, i = 2;
    while (used.has(n.toLowerCase())) { const suf = ` (${i++})`; n = base.slice(0, 31 - suf.length) + suf; }
    used.add(n.toLowerCase());
    return n;
  }
  const FILL = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
  const CLR = { in: 'FFFFF2CC', act: 'FFE4E7EC', calc: 'FFFFFFFF', grp: 'FFEEF1F6', info: 'FFF1F3F6', head: 'FF1C1B57', tot: 'FFF3F4F8', line: 'FFD5DAE1', sep: 'FF8A93A3', warn: 'FFB54708', muted: 'FF5F6B7D', white: 'FFFFFFFF',
    ovr: 'FFF9CB9C', ovb: 'FFD9822B', bad: 'FFB42318', badbg: 'FFFAD4D0', link: 'FF2557A7' };
  const thin = { style: 'thin', color: { argb: CLR.line } };
  const BORDER = { top: thin, left: thin, bottom: thin, right: thin };
  const BORDER_TOP = { ...BORDER, top: { style: 'medium', color: { argb: CLR.sep } } }; // eerste rij van een nieuw schip, dokregel of activum
  const dash = { style: 'dashed', color: { argb: CLR.ovb } };
  const BORDER_OV = { top: dash, left: dash, bottom: dash, right: dash }; // berekend, maar met een vast bedrag te overschrijven
  const PROT = { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true, formatRows: true };
  // Celwaarde uit ExcelJS naar een getal: { v } of { empty } of { bad, raw }
  function num(v) {
    if (v == null || v === '') return { empty: true, v: 0 };
    if (typeof v === 'number') return isFinite(v) ? { v } : { bad: true, raw: String(v) };
    if (typeof v === 'string') { if (!v.trim()) return { empty: true, v: 0 }; const p = A.parse(v); return p == null ? { bad: true, raw: v } : { v: p }; }
    if (typeof v === 'boolean') return { bad: true, raw: String(v) };
    if (v instanceof Date) return { bad: true, raw: v.toISOString().slice(0, 10) };
    if (typeof v === 'object') {
      if ('formula' in v || 'sharedFormula' in v || 'result' in v) return v.result == null ? { bad: true, raw: '=' + (v.formula || v.sharedFormula || '') } : num(v.result && v.result.error ? v.result.error : v.result);
      if (Array.isArray(v.richText)) return num(v.richText.map(t => t.text).join(''));
      if (v.error) return { bad: true, raw: String(v.error) };
      if (typeof v.text === 'string') return num(v.text);
    }
    return { bad: true, raw: String(v) };
  }
  const isFx = v => !!v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v);
  const txt = v => (v == null ? '' : typeof v === 'object' ? (Array.isArray(v.richText) ? v.richText.map(t => t.text).join('') : v.text != null ? String(v.text) : v.result != null ? String(v.result) : '') : String(v));
  const jsonOr = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return undefined; } };

  /* ---------- vertalingen van logteksten met een variabel deel ---------- */
  // Opslag in het Nederlands (logboek); de Engelse tekst bewaren we in ST.XL.tr, zodat tr() ze na herladen ook vertaalt
  let trN = 0;
  const regTr = () => { const t = XL().tr || {}, n = Object.keys(t).length; if (n === trN) return false; I.add(t); trN = n; return true; };
  function addTr(nl, en) {
    const t = XL().tr || (XL().tr = {});
    t[nl] = en;
    const ks = Object.keys(t);
    if (ks.length > 80) ks.slice(0, ks.length - 80).forEach(k => delete t[k]);
    regTr();
  }
  A.hooks.push(() => { if (regTr()) setTimeout(() => A.render(true), 0); });

  /* ---------- onderdeel → tabbladen ---------- */
  // Tabblad: { name (tabbladnaam), head (titel in A1), kind, lead: [{h, w}] (informatiekolommen vóór de regel), tail: [{h, w}] (na de jaarkolom),
  //            byKey (invoerregels uit A.unitRows), blocks: [{ kind, sid, rows (regeldefinities), c (rekenkern), lead: [...], tail: [...], na(m, def), info }] }
  // Business: { kind: 'ovz', vs } (overzicht) en per schip { kind: 'v', v (schip), c (B.calcV) }.
  const pathOf = (o, k) => (o.kind === 'top' ? ['top', k] : [o.kind === 'cc' ? 'ga' : o.kind, o.sid, k]);
  const ser = (r, ks) => { const o = { fy: {} }; ks.forEach(k => { o[k] = M12.map(m => +((r[k] || [])[m]) || 0); o.fy[k] = B.sum(o[k]); }); return o; };
  function unitSheets(uid, ver) {
    const D = B.data[ver];
    if (!D) return [];
    const urs = A.unitRows(uid, ver), byKey = new Map(urs.map(r => [r.key, r]));
    const sids = kind => [...new Set(urs.filter(r => r.kind === kind).map(r => r.sid))];
    const inF = vid => m => { const f = D.fleet[vid]; return !!f && m >= f[0] && m <= f[1]; };
    const sheet = (name, head, kind, blocks, lead = [], tail = []) => ({ name, head, kind, blocks, lead, tail, byKey });
    const blk = (kind, sid, rows, c, o = {}) => Object.assign({ kind, sid, rows, c, lead: [], tail: [], na: () => false }, o);
    if (isBiz(uid)) {
      const vs = sids('v').map(id => { const v = A.ves(id); return { name: `${id} ${v.naam}`, head: `${id} ${v.naam}`, kind: 'v', v, c: B.calcV(ver, id), byKey, lead: [], tail: [] }; });
      return vs.length ? [{ name: L('Overzicht', 'Overview'), head: `${uName(uid)} · ${L('overzicht per schip', 'overview by vessel')}`, kind: 'ovz', vs, byKey, lead: [], tail: [] }, ...vs] : [];
    }
    if (isEnt(uid)) return sids('cc').map(id => { const cc = B.ccOf(id); return sheet(`${cc.code} ${cc.naam}`, B.ccName(id), 'cc', [blk('cc', id, A.mRows('cc', id, A.GROWS, ver), B.calcCC(ver, id))]); });
    if (uid === 'top') return [sheet(L('Overige posten', 'Other items'), L('Overige posten', 'Other items'), 'top', [blk('top', 'top', A.TROWS, B.calcTop(ver))])];
    if (uid === 'dock') {
      const ds = B.docks(ver).filter(r => byKey.has(`dk:${r.id}:d`));
      if (!ds.length) return [];
      return [sheet(L('Dokkingen', 'Drydockings'), L('Dokkingen', 'Drydockings'), 'dk', ds.map(r => {
        const c = ser(r, ['d', 'c']), f = inF(r.vid);
        return blk('dk', r.id, A.DKROWS, c, { lead: [A.ves(r.vid).naam, B.dtype(r.type).naam, srcTxt(r.src, ver)], tail: [r.note ? tr(r.note) : ''], na: (m, def) => !f(m) && !c[def.k][m], info: { type: r.type } });
      }), [{ h: L('Schip', 'Vessel'), w: 14 }, { h: L('Soort', 'Type'), w: 19 }, { h: L('Bron', 'Source'), w: 18 }], [{ h: L('Toelichting', 'Explanation'), w: 32 }])];
    }
    if (uid === 'afs') {
      const out = [], vs = sids('afs'), xs = sids('oa');
      if (vs.length) out.push(sheet(L('Schepen', 'Vessels'), L('Afschrijving per schip', 'Depreciation by vessel'), 'afs', vs.map(id => {
        const v = A.ves(id), c = B.calcAfs(ver, id), f = inF(id);
        return blk('afs', id, A.AFROWS, c, { lead: [v.naam, A.bizName(v.biz)], na: (m, def) => !f(m) && !c[def.k][m] });
      }), [{ h: L('Schip', 'Vessel'), w: 14 }, { h: 'Business', w: 19 }]));
      if (xs.length) out.push(sheet(L('Overige activa', 'Other assets'), L('Overige activa', 'Other assets'), 'oa', xs.map(id => {
        const x = D.oa[id];
        return blk('oa', id, A.OAROWS, B.calcOa(ver, id), { lead: [tr(x.naam), B.entName(x.ent), srcTxt(x.src, ver)] });
      }), [{ h: L('Activum', 'Asset'), w: 26 }, { h: L('Entiteit', 'Entity'), w: 24 }, { h: L('Bron', 'Source'), w: 18 }]));
      return out;
    }
    return [];
  }
  const hasCalc = uid => isBiz(uid) || isEnt(uid) || uid === 'afs';

  // Formules per maand voor de berekende regels van kostenplaatsen en afschrijvingen (c = kolomletter, R = regelnummer per sleutel binnen het blok)
  const FX = {
    cc: {
      sal: (c, R) => `${c}${R.fte}*${c}${R.cpf}`,
      cpf: (c, R) => `IF(${c}${R.fte}=0,0,${c}${R.sal}/${c}${R.fte})`,
      soc: (c, R) => `${c}${R.sal}*${c}${R.socp}/100`,
      socp: (c, R) => `IF(${c}${R.sal}=0,0,${c}${R.soc}/${c}${R.sal}*100)`,
      pers: (c, R) => `${c}${R.sal}+${c}${R.soc}+${c}${R.othp}`,
      tot: (c, R) => `${c}${R.pers}+${c}${R.huis}+${c}${R.ict}+${c}${R.adv}+${c}${R.reis}+${c}${R.ovk}`,
      gpf: (c, R) => `IF(${c}${R.fte}=0,0,${c}${R.tot}/${c}${R.fte})`
    },
    afs: {
      tot: (c, R) => `${c}${R.sch}+${c}${R.dok}+${c}${R.nw}+${c}${R.af}`
    }
  };
  // Jaarkolom: som, of gewogen zoals de rekenkern (fy). Y = letter van de jaarkolom, rg(r) = maandbereik van regel r.
  const FY = {
    cc: {
      fte: (R, Y, rg) => `SUM(${rg(R.fte)})/12`,
      ext: (R, Y, rg) => `SUM(${rg(R.ext)})/12`,
      cpf: (R, Y, rg) => `IF(SUM(${rg(R.fte)})=0,0,${Y}${R.sal}/SUM(${rg(R.fte)}))`,
      socp: (R, Y) => `IF(${Y}${R.sal}=0,0,${Y}${R.soc}/${Y}${R.sal}*100)`,
      gpf: (R, Y, rg) => `IF(SUM(${rg(R.fte)})=0,0,${Y}${R.tot}/SUM(${rg(R.fte)}))`
    }
  };

  /* ---------- schepen: het vessel-template ---------- */
  // Kolommen van een scheepsblad: regel A, eenheid B, maanden C–N, jaar O, formule of herkomst P, verborgen sleutel Q.
  const VMC = 3, VYC = VMC + 12, VTC = VYC + 1, VKC = VTC + 1;
  const TOVS = new Set(B.TOV), DCHK = 'DCHK', DCHKL = 'Days check (OPEX days − Calendar days)';
  // Indeling (voor elk schip gelijk): regels in schermvolgorde met sectiekoppen; de dagencontrole direct onder OPEX days
  let VLAY = null;
  function vLayout() {
    if (VLAY) return VLAY;
    const list = [], R = {};
    let rn = HR + 1;
    A.VROWS.forEach(r => {
      if (r.g) { list.push({ t: 'grp', r, rn: rn++ }); return; }
      R[r.k] = rn; list.push({ t: 'row', r, rn: rn++ });
      if (r.k === 'OPEXD') { R[DCHK] = rn; list.push({ t: 'chk', r, rn: rn++ }); }
    });
    return (VLAY = { list, R, last: rn - 1 });
  }
  // Excel-formules volgens de rekenregels B.SPECK (sum: p plus, n min; mul: a × b, pct: a%; fix: vast % van; ratio: teller ÷ noemer; cal: Fleet × dagen)
  const sumF = (sp, c) => sp.p.map(c).join('+') + (sp.n || []).map(x => '-' + c(x)).join('');
  const ratioF = (sp, c) => { const n = sp.p.length + (sp.n || []).length > 1 ? `(${sumF(sp, c)})` : sumF(sp, c); return `IF(${c(sp.den)}=0,"",${n}/${c(sp.den)}${sp.pct ? '*100' : ''})`; };
  function vFx(k, col, R, m) {
    const sp = B.SPECK[k], c = x => `${col}${R[x]}`;
    if (!sp) return null;
    if (sp.t === 'cal') return `${c('FLEET')}*${B.DIM[m]}`;
    if (sp.t === 'sum') return sumF(sp, c);
    if (sp.t === 'mul') return sp.pct ? `${c(sp.a)}/100*${c(sp.b)}` : `${c(sp.a)}*${c(sp.b)}`;
    if (sp.t === 'fix') return `${sp.pct / 100}*${c(sp.of)}`;
    return ratioF(sp, c);
  }
  // Jaarkolom volgens B.spanT: bedragen en dagen opgeteld, tarieven en verhoudingen opnieuw uit de jaartotalen, FTE gemiddeld, Fleet leeg
  function vFy(k, R) {
    const Y = colL(VYC), c = x => `${Y}${R[x]}`, rg = `${colL(VMC)}${R[k]}:${colL(VMC + 11)}${R[k]}`;
    if (k === 'FLEET') return null;
    const sp = B.FYR[k] || (B.SPECK[k] && B.SPECK[k].t === 'ratio' ? B.SPECK[k] : null);
    if (sp) return ratioF(sp, c);
    return k === 'FTE' ? `SUM(${rg})/12` : `SUM(${rg})`;
  }

  /* ---------- sjabloon per onderdeel ---------- */
  // Instructieregel (A5) per soort tabblad
  function intro(sh, cx) {
    const un = uName(cx.uid);
    if (sh.kind === 'v') return cx.formulas
      ? L(`Elk tabblad is een schip van ${un} met alle regels van het template, in dezelfde volgorde als op het scherm Schepen. Vul alleen de gele cellen in; de witte regels zijn Excel-formules. Charter hire, commissie en C&O fee rekent Excel uit: typ in zo’n cel een bedrag voor een vast bedrag (oranje), of zet de formule terug (kopieer de cel uit een maand ernaast) om weer uit te rekenen. De regel Days check (OPEX days − Calendar days) moet elke maand 0 zijn; anders kleurt hij rood en kun je in de tool niet indienen. Dokdagen, dokkosten, afschrijvingen en de vloot komen uit andere schermen en worden niet ingelezen. Upload het hele bestand daarna met ‘Excel uploaden’ op het scherm Schepen.`,
        `Each sheet is a vessel of ${un} with all lines of the template, in the same order as on the Vessels screen. Only fill in the yellow cells; the white lines are Excel formulas. Excel calculates charter hire, commissions and the C&O fee: type an amount in such a cell for a fixed amount (orange), or put the formula back (copy the cell from a neighbouring month) to calculate again. The Days check line (OPEX days − Calendar days) must be 0 in every month; otherwise it turns red and you cannot submit in the tool. Drydock days, drydock costs, depreciation and the fleet come from other screens and are not read in. Then upload the whole file with ‘Upload Excel’ on the Vessels screen.`)
      : L(`Elk tabblad is een schip van ${un} met alle regels van het template, in dezelfde volgorde als op het scherm Schepen. Vul alleen de gele cellen in; de witte regels zijn waarden uit de tool en rekenen in Excel niet mee (de tool rekent na het uploaden zelf). Charter hire, commissie en C&O fee: typ een ander bedrag voor een vast bedrag (oranje); laat je de cel staan of maak je hem leeg, dan rekent de tool. De regel Days check toont de stand bij het downloaden. Dokdagen, dokkosten, afschrijvingen en de vloot komen uit andere schermen en worden niet ingelezen. Upload het hele bestand daarna met ‘Excel uploaden’ op het scherm Schepen.`,
        `Each sheet is a vessel of ${un} with all lines of the template, in the same order as on the Vessels screen. Only fill in the yellow cells; the white lines are values from the tool and do not recalculate in Excel (the tool recalculates after the upload). Charter hire, commissions and the C&O fee: type a different amount for a fixed amount (orange); if you leave the cell or clear it, the tool calculates. The Days check line shows the state at download. Drydock days, drydock costs, depreciation and the fleet come from other screens and are not read in. Then upload the whole file with ‘Upload Excel’ on the Vessels screen.`);
    if (sh.kind === 'dk') return L(`Per dokregel twee rijen: dokdagen en dokkosten per maand. Vul alleen de gele cellen in. Schip, soort en bron zijn alleen informatie en worden niet ingelezen: de soort wijzig je in de tool, en een nieuwe dokregel voeg je toe in de tool met ‘+ Dokking toevoegen’ (regels die je hier toevoegt, neemt de tool niet over). Upload het bestand daarna met ‘Excel uploaden’ op het scherm Dokkingen.`,
      `Two rows per drydock line: drydock days and drydock cost per month. Only fill in the yellow cells. Vessel, type and source are for information only and are not read in: you change the type in the tool, and you add a new drydock line in the tool with ‘+ Add drydocking’ (the tool does not take over lines you add here). Then upload the file with ‘Upload Excel’ on the Drydockings screen.`);
    if (sh.kind === 'afs') return L(`Per schip vul je de afschrijving van het schip en van de bestaande dokkingen per maand in (geel). De afschrijving van nieuwe dokkingen en de afboeking van de restwaarde rekent de tool uit (alleen informatie); na een vervangende dokking staan de bestaande dokkingen vast op 0. De boekwaarde per 1 januari vul je in de tool in. Upload het bestand daarna met ‘Excel uploaden’ op het scherm Afschrijvingen & activa.`,
      `For each vessel, enter the depreciation of the vessel and of existing drydockings per month (yellow). The tool calculates the depreciation of new drydockings and the write-off of the residual value (for information only); after a replacing drydocking the existing drydockings are fixed at 0. You enter the book value at 1 January in the tool. Then upload the file with ‘Upload Excel’ on the Depreciation & assets screen.`);
    if (sh.kind === 'oa') return L(`Per activum vul je de investering en de afschrijving per maand in (geel). Activum, entiteit en bron zijn alleen informatie; een nieuw activum voeg je toe in de tool met ‘+ Activum toevoegen’ (regels die je hier toevoegt, neemt de tool niet over). Upload het bestand daarna met ‘Excel uploaden’ op het scherm Afschrijvingen & activa.`,
      `For each asset, enter the investment and the depreciation per month (yellow). Asset, entity and source are for information only; you add a new asset in the tool with ‘+ Add asset’ (the tool does not take over lines you add here). Then upload the file with ‘Upload Excel’ on the Depreciation & assets screen.`);
    if (sh.kind === 'cc') return L(`Vul alleen de gele cellen in. Elk tabblad is een kostenplaats van ${un}; upload het hele bestand daarna met ‘Excel uploaden’ op het scherm G&A per entiteit. De tool vergelijkt elke cel met de stand bij het downloaden en rekent zelf opnieuw.`,
      `Only fill in the yellow cells. Each sheet is a cost centre of ${un}; then upload the whole file with ‘Upload Excel’ on the G&A by entity screen. The tool compares every cell with the state at download and recalculates itself.`);
    return L(`Vul alleen de gele cellen in. Upload het bestand daarna met ‘Excel uploaden’ op het invoerscherm van ${un}; de tool vergelijkt elke cel met de stand bij het downloaden en rekent zelf opnieuw.`, `Only fill in the yellow cells. Then upload the file with ‘Upload Excel’ on the input screen of ${un}; the tool compares every cell with the state at download and recalculates itself.`);
  }
  // Kop van een tabblad: titel, onderdeel en status, legenda, fictief, instructie (A5, over de volle breedte) en de kopregel van de tabel
  function headBlock(ws, cx, sh, cols, lastCol) {
    const w = A.W(cx.uid, cx.ver), st = A.STP[w.st] ? tr(A.STP[w.st][0]) : w.st, info = sh.lead.length > 0, ves = sh.kind === 'v';
    ws.getCell('A1').value = `${sh.head} · ${B.vn(cx.ver)}`;
    ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF1D2433' } };
    ws.getCell('A2').value = `${L('Onderdeel', 'Unit')}: ${uName(cx.uid)} · ${L('Status', 'Status')}: ${st} · ${L(`Gedownload op ${td(cx.t)} door ${cx.who}`, `Downloaded on ${td(cx.t)} by ${cx.who}`)}`;
    ws.getCell('A2').font = { color: { argb: CLR.muted } };
    const lg = [[L('invoer', 'input'), CLR.in], ['actual', CLR.act], [L('berekend', 'calculated'), CLR.calc], ...(ves ? [[L('vast bedrag', 'fixed amount'), CLR.ovr], [L('ander scherm', 'other screen'), CLR.info]] : info ? [['info', CLR.info]] : [])];
    const a3 = ws.getCell('A3'); a3.value = L('Legenda', 'Key'); a3.font = { bold: true };
    lg.forEach(([v, f], i) => { const c = ws.getCell(3, 2 + i); c.value = v; c.fill = FILL(f); c.border = BORDER; c.alignment = { horizontal: 'center' }; if (f === CLR.info) c.font = { color: { argb: CLR.muted } }; });
    const kt = ws.getCell(3, 2 + lg.length);
    kt.value = ves ? L('geel = invoer, grijs = actual of buiten de vloot (vergrendeld), wit = berekend (stippelrand: met een vast bedrag te overschrijven), oranje = vast bedrag in plaats van de berekening, ander scherm = uit Dokkingen, Afschrijvingen & activa of de vlootplanning (vergrendeld, wordt niet ingelezen)', 'yellow = input, grey = actual or outside the fleet (locked), white = calculated (dashed border: can be overwritten with a fixed amount), orange = fixed amount instead of the calculation, other screen = from Drydockings, Depreciation & assets or the fleet plan (locked, not read in)')
      : info ? L('geel = invoer, grijs = actual of buiten de vloot (vergrendeld), wit = berekend, info = alleen informatie (wordt niet ingelezen)', 'yellow = input, grey = actual or outside the fleet (locked), white = calculated, info = for information only (not read in)')
        : L('geel = invoer, grijs = actual (vergrendeld), wit = berekend', 'yellow = input, grey = actual (locked), white = calculated');
    kt.font = { color: { argb: CLR.muted } };
    ws.getCell('A4').value = L('Fictieve cijfers: alle schepen, mensen en bedragen zijn verzonnen. Het blad is beveiligd zonder wachtwoord, alleen tegen vergissingen.', 'Fictitious figures: all vessels, people and amounts are made up. The sheet is protected without a password, only against mistakes.');
    ws.getCell('A4').font = { bold: true, color: { argb: CLR.warn } };
    // Instructie over de volle breedte, met terugloop
    const tx = intro(sh, cx), width = ws.columns.slice(0, lastCol).filter(c => !c.hidden).reduce((s, c) => s + (c.width || 10), 0);
    ws.mergeCells(5, 1, 5, lastCol);
    const a5 = ws.getCell('A5');
    a5.value = tx; a5.alignment = { wrapText: true, vertical: 'top' };
    ws.getRow(5).height = 15 * Math.max(1, Math.ceil(tx.length / Math.max(40, width * 1.05))) + 3;
    if (cx.lock) { ws.getCell('A6').value = L('Let op: ', 'Note: ') + cx.lock; ws.getCell('A6').font = { italic: true, color: { argb: CLR.warn } }; }
    const hr = ws.getRow(HR);
    hr.values = cols;
    hr.height = 30;
    hr.eachCell(c => { c.font = { bold: true, color: { argb: CLR.white } }; c.fill = FILL(CLR.head); c.border = BORDER; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    for (let i = 1; i <= sh.lead.length + 1; i++) hr.getCell(i).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
  }
  function pageSetup(ws, cx, title, lastCol, lastRow) {
    ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 }, printArea: `A1:${lastCol}${lastRow}`, printTitlesRow: `${HR}:${HR}` };
    ws.headerFooter = { oddFooter: `&L${amp(title)} · ${amp(B.vn(cx.ver))}&C${amp(L('Fictieve cijfers', 'Fictitious figures'))}&R${L('Pagina &P van &N', 'Page &P of &N')}` };
  }
  const DV = (formulae, error) => ({ type: 'decimal', operator: 'between', allowBlank: true, showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Budgettool', error, formulae });
  const DV_POS = () => ({ type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Budgettool', error: L('Vul een getal van 0 of meer in.', 'Enter a number of 0 or more.'), formulae: [0] });
  const DV_ANY = () => DV([-1e12, 1e12], L('Vul een getal in.', 'Enter a number.'));
  const DV_DAYS = m => DV([0, B.DIM[m]], L(`Vul 0 tot en met ${B.DIM[m]} dokdagen in (${MND[m]} telt ${B.DIM[m]} dagen).`, `Enter 0 to ${B.DIM[m]} drydock days (${MND[m]} has ${B.DIM[m]} days).`));
  const dvFor = (bk, def, m) => (def.k === 'fx' && bk.kind === 'top' ? DV_ANY() : bk.kind === 'dk' && def.k === 'd' ? DV_DAYS(m) : DV_POS());
  // Invoer van een schip: dagen hoogstens het aantal dagen in de maand, percentage 0–100, negatief alleen waar het template dat toestaat
  const dvV = (r, m) => (r.u === 'dagen' ? DV([0, B.DIM[m]], L(`Vul 0 tot en met ${B.DIM[m]} dagen in (${MND[m]} telt ${B.DIM[m]} dagen).`, `Enter 0 to ${B.DIM[m]} days (${MND[m]} has ${B.DIM[m]} days).`))
    : r.pct ? DV([0, 100], L('Vul een percentage van 0 tot en met 100 in.', 'Enter a percentage from 0 to 100.')) : r.neg ? DV_ANY() : DV_POS());

  function gridSheet(wb, sh, cx) {
    const nl = sh.lead.length, nt = sh.tail.length, MC = nl + 3, YC = MC + 12, KC = YC + nt + 1, Y = colL(YC), rg = r => `${colL(MC)}${r}:${colL(MC + 11)}${r}`;
    const ws = wb.addWorksheet(sheetName(sh.name, cx.used), { views: [{ state: 'frozen', xSplit: nl + 2, ySplit: HR, topLeftCell: `${colL(MC)}${HR + 1}`, activeCell: `${colL(MC)}${HR + 1}` }] });
    const lw = nl ? Math.min(36, Math.max(14, ...sh.blocks.flatMap(b => b.rows.map(d => tr(d.l || d.g || '').length + 3)))) : 38;
    ws.columns = [...sh.lead.map(x => ({ width: x.w })), { width: lw }, { width: nl ? 9 : 17 }, ...M12.map(() => ({ width: 11.5 })), { width: 13 }, ...sh.tail.map(x => ({ width: x.w })), { width: 24, hidden: true }];
    const am = cx.am, kw = B.isBu(cx.ver) ? 'budget' : 'forecast';
    headBlock(ws, cx, sh, [...sh.lead.map(x => x.h), L('Regel', 'Line'), L('Eenheid', 'Unit'), ...M12.map(m => `${MND[m]}\n${m <= am ? 'actual' : kw}`), L('Jaar', 'Year'), ...sh.tail.map(x => x.h)], YC + nt);
    M12.forEach(m => { if (m <= am) ws.getRow(HR).getCell(MC + m).fill = FILL('FF3A3F6B'); });
    let rn = HR + 1;
    sh.blocks.forEach((bk, bi) => {
      const R = {}, list = bk.rows.map(def => { const x = { def, rn: rn++ }; if (!def.g) R[def.k] = x.rn; return x; });
      list.forEach(({ def, rn: n }, li) => {
        const row = ws.getRow(n), bd = nl && bi && !li ? BORDER_TOP : BORDER;
        const infoCell = (c, v) => { c.value = v; c.font = { color: { argb: CLR.muted } }; c.fill = FILL(CLR.info); c.border = bd; c.alignment = { vertical: 'middle' }; c.protection = { locked: true }; };
        bk.lead.forEach((v, i) => infoCell(row.getCell(1 + i), v));
        bk.tail.forEach((v, i) => infoCell(row.getCell(YC + 1 + i), v));
        if (def.g) {
          row.getCell(nl + 1).value = tr(def.g);
          for (let c = nl + 1; c <= YC; c++) { const cell = row.getCell(c); cell.fill = FILL(CLR.grp); cell.font = { bold: true, color: { argb: CLR.muted } }; cell.border = bd; }
          row.getCell(KC).value = 'grp';
          return;
        }
        const key = pathOf(bk, def.k).join(':'), ur = def.in ? sh.byKey.get(key) : null, bold = !!(def.b || def.t);
        const meth = def.mk ? ` · ${def.meth === 'amt' ? L('bedrag', 'amount') : 'driver'}` : '';
        const lab = row.getCell(nl + 1), un = row.getCell(nl + 2);
        lab.value = tr(def.l); un.value = tr(def.u) + meth;
        [lab, un].forEach(c => { c.border = bd; c.font = c === un ? { bold, color: { argb: CLR.muted } } : { bold }; c.alignment = { vertical: 'middle' }; if (def.t) c.fill = FILL(CLR.tot); });
        for (const m of M12) {
          const cell = row.getCell(MC + m), act = m <= am;
          let v = null, fill = CLR.act, locked = true;
          if (ur) {
            // Invoer: geel in open maanden binnen de vloot, ook als het onderdeel nu vergrendeld is (offline voorbereiden mag)
            const na = ur.na[m];
            v = na && !ur.vals[m] ? null : ur.vals[m]; // dokregel of afschrijving met een bedrag buiten de vloot: tonen (grijs)
            if (!act && !na) { fill = CLR.in; locked = false; }
          } else if (!bk.na(m, def)) {
            const f = cx.formulas && FX[bk.kind] && FX[bk.kind][def.k], res = +((bk.c[def.k] || [])[m]) || 0;
            v = f ? { formula: f(colL(MC + m), R), result: res } : res;
            fill = act ? CLR.act : def.t ? CLR.tot : CLR.calc;
          }
          cell.value = v; cell.numFmt = rfmt(def); cell.fill = FILL(fill); cell.border = bd; cell.protection = { locked };
          if (bold) cell.font = { bold: true };
          if (!locked) cell.dataValidation = dvFor(bk, def, m);
        }
        const yc = row.getCell(YC), fy = +((bk.c.fy || {})[def.k]) || 0, yf = FY[bk.kind] && FY[bk.kind][def.k];
        yc.value = cx.formulas ? { formula: yf ? yf(R, Y, rg) : `SUM(${rg(n)})`, result: fy } : fy;
        yc.numFmt = rfmt(def); yc.fill = FILL(CLR.tot); yc.border = bd; yc.font = { bold: true }; yc.protection = { locked: true };
        if (ur) { row.getCell(KC).value = key; cx.meta.push([ws.name, n, key, JSON.stringify(ur.vals), MC, KC, bk.info ? JSON.stringify(bk.info) : '']); cx.nIn += ur.ed.filter(Boolean).length; }
        else row.getCell(KC).value = `calc:${def.k}`;
      });
    });
    cx.sheets.push({ n: ws.name, k: sh.kind, mc: MC, kc: KC, last: rn - 1 });
    pageSetup(ws, cx, sh.head, colL(YC + nt), rn - 1);
    return ws;
  }

  // Tabblad van één schip: alle templateregels in schermvolgorde, sectiekoppen, eenheid, invoer (geel), formules (wit),
  // vaste bedragen (oranje), regels uit andere schermen (grijs, met herkomst), de dagencontrole en de jaarkolom.
  function vesSheet(wb, sh, cx) {
    const { list, R } = vLayout(), v = sh.v, c = sh.c, am = cx.am, fx = cx.formulas, D = B.data[cx.ver];
    const ws = wb.addWorksheet(sheetName(sh.name, cx.used), { views: [{ state: 'frozen', xSplit: 2, ySplit: HR, topLeftCell: `${colL(VMC)}${HR + 1}`, activeCell: `${colL(VMC)}${HR + 1}` }] });
    sh.ws = ws.name;
    ws.columns = [{ width: 46 }, { width: 9 }, ...M12.map(() => ({ width: 11.5 })), { width: 13 }, { width: 50 }, { width: 24, hidden: true }];
    const kw = B.isBu(cx.ver) ? 'budget' : 'forecast';
    headBlock(ws, cx, sh, [L('Regel', 'Line'), L('Eenheid', 'Unit'), ...M12.map(m => `${MND[m]}\n${m <= am ? 'actual' : kw}`), L('Jaar', 'Year'), L('Formule of herkomst', 'Formula or source')], VTC);
    M12.forEach(m => { if (m <= am) ws.getRow(HR).getCell(VMC + m).fill = FILL('FF3A3F6B'); });
    if (fx && cx.ovz) { const t = L('← Naar het overzicht', '← To the overview'), a = ws.getCell(1, VTC); a.value = { formula: `HYPERLINK("#${qs(cx.ovz)}!A1","${t}")`, result: t }; a.font = { color: { argb: CLR.link }, underline: true }; }
    const vin = (D.v || {})[v.id] || {}, Ycol = colL(VYC);
    list.forEach(it => {
      const row = ws.getRow(it.rn), r = it.r;
      if (it.t === 'grp') {
        row.getCell(1).value = A.rg(r);
        for (let i = 1; i <= VTC; i++) { const cell = row.getCell(i); cell.fill = FILL(CLR.grp); cell.font = { bold: true, color: { argb: CLR.muted } }; cell.border = BORDER_TOP; }
        row.getCell(VKC).value = 'grp';
        return;
      }
      const tcell = row.getCell(VTC);
      tcell.font = { color: { argb: CLR.muted } }; tcell.fill = FILL(CLR.info); tcell.border = BORDER; tcell.protection = { locked: true };
      if (it.t === 'chk') {
        // Dagencontrole: OPEX days − Calendar days per maand, rood (voorwaardelijke opmaak) als het niet 0 is
        const gap = B.daysGap(c), lab = row.getCell(1), un = row.getCell(2);
        lab.value = DCHKL; un.value = tr('dagen');
        [lab, un].forEach(x => { x.border = BORDER; x.font = x === un ? { bold: true, color: { argb: CLR.muted } } : { bold: true }; x.alignment = { vertical: 'middle' }; });
        for (const m of M12) {
          const cell = row.getCell(VMC + m), col = colL(VMC + m), g = Math.round(gap[m] * 100) / 100;
          cell.value = c.inF[m] ? (fx ? { formula: `ROUND(${col}${R.OPEXD}-${col}${R.CAL},2)`, result: g } : g) : null;
          cell.numFmt = '#,##0;-#,##0;0'; cell.fill = FILL(m <= am || !c.inF[m] ? CLR.act : CLR.calc); cell.border = BORDER; cell.protection = { locked: true }; cell.font = { bold: true };
        }
        const yc = row.getCell(VYC), gy = Math.round((c.fy.OPEXD - c.fy.CAL) * 100) / 100;
        yc.value = fx ? { formula: `ROUND(${Ycol}${R.OPEXD}-${Ycol}${R.CAL},2)`, result: gy } : gy;
        yc.numFmt = '#,##0;-#,##0;0'; yc.fill = FILL(CLR.tot); yc.border = BORDER; yc.font = { bold: true }; yc.protection = { locked: true };
        tcell.value = L('= OPEX days − Calendar days; moet elke maand 0 zijn (rood als de dagen niet optellen)', '= OPEX days − Calendar days; must be 0 in every month (red if the days do not add up)');
        const a = `${colL(VMC)}${it.rn}`;
        ws.addConditionalFormatting({ ref: `${a}:${Ycol}${it.rn}`, rules: [{ type: 'expression', priority: 1, formulae: [`AND(ISNUMBER(${a}),${a}<>0)`], style: { font: { bold: true, color: { argb: CLR.bad } }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: CLR.badbg } } } }] });
        row.getCell(VKC).value = `calc:${DCHK}`;
        return;
      }
      const k = r.k, ov = TOVS.has(k), src = !!r.src, bold = !!r.b, nf = rfmt(r);
      const key = r.in ? `v:${v.id}:${k}` : ov ? `v:${v.id}:ov:${k}` : `calc:${k}`, ur = r.in ? sh.byKey.get(key) : null;
      const lab = row.getCell(1), un = row.getCell(2);
      lab.value = A.rl(r); un.value = tr(r.u);
      lab.font = src ? { bold, color: { argb: CLR.muted } } : { bold }; un.font = { bold, color: { argb: CLR.muted } };
      [lab, un].forEach(x => { x.border = BORDER; x.alignment = { vertical: 'middle', indent: x === lab && (r.det || r.sub && !r.subT) ? 1 : 0 }; if (r.t) x.fill = FILL(CLR.tot); });
      const ovS = [], ovD = [];
      for (const m of M12) {
        const cell = row.getCell(VMC + m), inF = !!c.inF[m], act = m <= am, open = inF && !act, x = c[k][m];
        let val = null, fill = CLR.act, locked = true, border = BORDER, font = bold ? { bold: true } : null;
        if (r.in) {
          // Invoer: geel in open maanden binnen de vloot (ook als het onderdeel nu vergrendeld is: offline voorbereiden mag)
          val = inF ? (ur ? ur.vals[m] : +((vin[k] || [])[m]) || 0) : null;
          if (open) { fill = CLR.in; locked = false; }
        } else if (ov) {
          // Charter hire, commissie, C&O fee: formule (berekend) of een vast bedrag (waarde, oranje)
          const fixed = inF && !!(c.ovr[k] && c.ovr[k][m]);
          ovS.push(fixed ? x : null); ovD.push(inF ? x : null);
          if (inF) {
            val = fixed || !fx ? x : { formula: vFx(k, colL(VMC + m), R, m), result: rv(x) };
            fill = fixed && !act ? CLR.ovr : act ? CLR.act : CLR.calc;
            if (fixed) font = { ...(font || {}), color: { argb: CLR.warn } };
            if (open) { locked = false; if (!fixed) border = BORDER_OV; }
          }
        } else if (src) {
          // Uit een ander scherm (Dokkingen, Afschrijvingen & activa, vlootplanning): waarde, vergrendeld
          val = k === 'FLEET' ? x : inF || (Number.isFinite(x) && x) ? fin(x) : null;
          fill = CLR.info; font = { ...(font || {}), color: { argb: CLR.muted } };
        } else {
          const show = inF || (Number.isFinite(x) && x !== 0);
          if (show) val = fx ? { formula: vFx(k, colL(VMC + m), R, m), result: rv(x) } : fin(x);
          fill = act || !show ? CLR.act : r.t ? CLR.tot : CLR.calc;
        }
        cell.value = val; cell.numFmt = nf; cell.fill = FILL(fill); cell.border = border; cell.protection = { locked };
        if (font) cell.font = font;
        if (!locked) cell.dataValidation = r.in ? dvV(r, m) : DV_POS();
      }
      const yc = row.getCell(VYC), fy = c.fy[k], yf = fx ? vFy(k, R) : null;
      yc.value = k === 'FLEET' ? null : yf ? { formula: yf, result: rv(fy) } : fin(fy);
      yc.numFmt = nf; yc.fill = FILL(CLR.tot); yc.border = BORDER; yc.font = { bold: true }; yc.protection = { locked: true };
      tcell.value = r.f ? tr(r.f) : '';
      row.getCell(VKC).value = key;
      if (r.in) { cx.meta.push([ws.name, it.rn, key, JSON.stringify(M12.map(m => (ur ? ur.vals[m] : 0))), VMC, VKC, '']); cx.nIn += M12.filter(m => c.inF[m] && m > am).length; }
      else if (ov) cx.meta.push([ws.name, it.rn, key, JSON.stringify({ s: ovS, d: ovD }), VMC, VKC, 'ov']);
    });
    const last = list[list.length - 1].rn;
    cx.sheets.push({ n: ws.name, k: 'v', mc: VMC, kc: VKC, last });
    pageSetup(ws, cx, sh.head, colL(VYC), last);
    return ws;
  }

  // Overzicht vooraan: één rij per schip met de jaarcijfers (formules naar het tabblad van het schip) en een totaalregel
  const OVZC = [['Schip-id', 'Vessel ID', 10], ['Schip', 'Vessel', 22], ['Operational days', 'Operational days', 13, 'OPD', '#,##0'], ['Net revenue total', 'Net revenue total', 17, 'NR', '#,##0'], ['Total operating expenses', 'Total operating expenses', 17, 'OPEX', '#,##0'], ['Trading result', 'Trading result', 17, 'TR', '#,##0'], ['TCE (per day)', 'TCE (per day)', 13, 'TCE', '#,##0'], ['Days check', 'Days check', 12, DCHK, '#,##0;-#,##0;0']];
  function ovzSheet(ws, sh, cx) {
    const { R } = vLayout(), fx = cx.formulas, am = cx.am, vs = sh.vs, first = HR + 1, last = HR + vs.length, tot = last + 1, nC = OVZC.length;
    ws.columns = OVZC.map(x => ({ width: x[2] }));
    const w = A.W(cx.uid, cx.ver), st = A.STP[w.st] ? tr(A.STP[w.st][0]) : w.st, open = am < 11 ? `${colL(VMC + am + 1)}–${colL(VMC + 11)}` : '';
    const put = (a, v, font) => { const c = ws.getCell(a); c.value = v; if (font) c.font = font; return c; };
    put('A1', `${sh.head} · ${B.vn(cx.ver)}`, { bold: true, size: 14, color: { argb: 'FF1D2433' } });
    put('A2', `${L('Onderdeel', 'Unit')}: ${uName(cx.uid)} · ${L('Status', 'Status')}: ${st} · ${L(`Gedownload op ${td(cx.t)} door ${cx.who}`, `Downloaded on ${td(cx.t)} by ${cx.who}`)} · ${L(nWord(vs.length, 'schip', 'schepen'), nWord(vs.length, 'vessel', 'vessels'))}`, { color: { argb: CLR.muted } });
    put('A4', L('Fictieve cijfers: alle schepen, mensen en bedragen zijn verzonnen. Het blad is beveiligd zonder wachtwoord, alleen tegen vergissingen.', 'Fictitious figures: all vessels, people and amounts are made up. The sheet is protected without a password, only against mistakes.'), { bold: true, color: { argb: CLR.warn } });
    const tx = (fx ? L('Per schip de jaarcijfers uit het tabblad van het schip (formules: wijzig je daar iets, dan rekent dit overzicht mee); klik op de naam van een schip om het tabblad te openen. Het overzicht is alleen informatie en wordt niet ingelezen.', 'For each vessel the full-year figures from the vessel’s sheet (formulas: if you change something there, this overview recalculates); click a vessel name to open its sheet. The overview is for information only and is not read in.')
      : L('Per schip de jaarcijfers uit de tool bij het downloaden (vaste waarden). Het overzicht is alleen informatie en wordt niet ingelezen.', 'For each vessel the full-year figures from the tool at download (fixed values). The overview is for information only and is not read in.'))
      + ' ' + L(`Days check = de som van de verschillen tussen OPEX days en Calendar days in de open maanden${open ? ` (kolommen ${open} van het schip)` : ''}; rood als de dagen niet optellen. Indienen kan pas als elk schip 0 heeft.`, `Days check = the sum of the differences between OPEX days and Calendar days in the open months${open ? ` (columns ${open} of the vessel)` : ''}; red if the days do not add up. You can only submit once every vessel shows 0.`);
    ws.mergeCells(5, 1, 5, nC);
    const a5 = put('A5', tx); a5.alignment = { wrapText: true, vertical: 'top' };
    ws.getRow(5).height = 15 * Math.max(1, Math.ceil(tx.length / 128)) + 3;
    if (cx.lock) put('A6', L('Let op: ', 'Note: ') + cx.lock, { italic: true, color: { argb: CLR.warn } });
    const hr = ws.getRow(HR);
    hr.values = OVZC.map(x => L(x[0], x[1])); hr.height = 30;
    hr.eachCell(c => { c.font = { bold: true, color: { argb: CLR.white } }; c.fill = FILL(CLR.head); c.border = BORDER; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    [1, 2].forEach(i => (hr.getCell(i).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true }));
    const sums = { OPD: 0, NR: 0, OPEX: 0, TR: 0, [DCHK]: 0 };
    vs.forEach((s, i) => {
      const row = ws.getRow(first + i), q = qs(s.ws), ref = k => `${q}!${colL(VYC)}${R[k]}`, c = s.c;
      const gaps = A.vGaps(c, cx.ver).reduce((a, x) => a + Math.abs(x.g), 0);
      const val = { OPD: c.fy.OPD, NR: c.fy.NR, OPEX: c.fy.OPEX, TR: c.fy.TR, TCE: c.fy.TCE, [DCHK]: Math.round(gaps * 100) / 100 };
      Object.keys(sums).forEach(k => (sums[k] += val[k] || 0));
      row.getCell(1).value = s.v.id;
      row.getCell(2).value = fx ? { formula: `HYPERLINK("#${q}!A1","${s.v.naam.replace(/"/g, '""')}")`, result: s.v.naam } : s.v.naam;
      if (fx) row.getCell(2).font = { color: { argb: CLR.link }, underline: true };
      OVZC.slice(2).forEach((x, j) => {
        const k = x[3], cell = row.getCell(3 + j);
        const f = k === DCHK ? (am >= 11 ? null : `SUMPRODUCT(ABS(${q}!${colL(VMC + am + 1)}${R[DCHK]}:${colL(VMC + 11)}${R[DCHK]}))`) : ref(k);
        cell.value = fx && f ? { formula: f, result: rv(val[k]) } : fin(val[k]);
        cell.numFmt = x[4];
      });
      for (let j = 1; j <= nC; j++) { const cell = row.getCell(j); cell.border = BORDER; cell.protection = { locked: true }; }
    });
    const tr_ = ws.getRow(tot), rg = j => `${colL(j)}${first}:${colL(j)}${last}`;
    tr_.getCell(2).value = L('Totaal', 'Total');
    OVZC.slice(2).forEach((x, j) => {
      const k = x[3], col = 3 + j, cell = tr_.getCell(col);
      const v = k === 'TCE' ? (sums.OPD ? sums.NR / sums.OPD : '') : sums[k];
      const f = k === 'TCE' ? `IF(${colL(3)}${tot}=0,"",${colL(4)}${tot}/${colL(3)}${tot})` : `SUM(${rg(col)})`;
      cell.value = fx ? { formula: f, result: v } : v === '' ? null : v;
      cell.numFmt = x[4];
    });
    for (let j = 1; j <= nC; j++) { const cell = tr_.getCell(j); cell.border = BORDER_TOP; cell.font = { bold: true }; cell.fill = FILL(CLR.tot); cell.protection = { locked: true }; }
    const h = `${colL(nC)}${first}`;
    ws.addConditionalFormatting({ ref: `${h}:${colL(nC)}${tot}`, rules: [{ type: 'expression', priority: 1, formulae: [`AND(ISNUMBER(${h}),${h}<>0)`], style: { font: { bold: true, color: { argb: CLR.bad } }, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: CLR.badbg } } } }] });
    ws.autoFilter = { from: { row: HR, column: 1 }, to: { row: last, column: nC } };
    ws.views = [{ state: 'frozen', xSplit: 2, ySplit: HR, topLeftCell: `C${first}`, activeCell: `C${first}` }];
    pageSetup(ws, cx, sh.head, colL(nC), tot);
    return ws;
  }

  async function buildUnit(XLS, uid, ver, formulas) {
    const wb = new XLS.Workbook(), t = A.nowStr(), who = A.U().naam, am = B.amOf(ver);
    wb.creator = 'Budgettool (prototype)'; wb.created = new Date(); wb.title = `${uName(uid)} · ${B.vn(ver)}`;
    wb.calcProperties = { fullCalcOnLoad: true };
    const cx = { uid, ver, am, t, who, formulas: !!formulas && hasCalc(uid), used: new Set([METAWS]), meta: [], sheets: [], nIn: 0, lock: A.canEdit(uid, ver) ? '' : A.lockMsg(uid, ver) };
    const shs = unitSheets(uid, ver), out = [];
    // Het overzicht is het eerste tabblad, maar wordt pas ingevuld als de namen van de scheepsbladen vastliggen
    let ovz = null;
    shs.forEach(sh => {
      if (sh.kind === 'ovz') { const ws = wb.addWorksheet(sheetName(sh.name, cx.used)); cx.ovz = ws.name; ovz = { ws, sh }; out.push(ws); }
      else out.push(sh.kind === 'v' ? vesSheet(wb, sh, cx) : gridSheet(wb, sh, cx));
    });
    if (ovz) ovzSheet(ovz.ws, ovz.sh, cx);
    for (const ws of out) await ws.protect('', ovz && ws === ovz.ws ? { ...PROT, autoFilter: true } : PROT);
    const ms = wb.addWorksheet(METAWS, { state: 'veryHidden' });
    ms.state = 'veryHidden';
    const kv = [['marker', MARK], ['format', FORMAT], ['unit', uid], ['unitName', I.nl(uName(uid))], ['ver', ver], ['verName', B.vn(ver)], ['downloaded', t], ['user', who], ['lang', I.lang], ['am', am], ['formulas', cx.formulas ? 1 : 0], ['sheets', JSON.stringify(cx.sheets)]];
    kv.forEach((x, i) => { ms.getRow(i + 1).values = x; });
    const h0 = kv.length + 2;
    ms.getRow(h0).values = ['sheet', 'row', 'key', 'base', 'monthCol', 'keyCol', 'info'];
    cx.meta.forEach((x, i) => { ms.getRow(h0 + 1 + i).values = x; });
    ms.columns = [{ width: 22 }, { width: 8 }, { width: 22 }, { width: 80 }, { width: 9 }, { width: 9 }, { width: 18 }];
    await ms.protect('', PROT);
    wb.views = [{ x: 0, y: 0, width: 20000, height: 12000, firstSheet: 0, activeTab: 0, visibility: 'visible' }];
    return { wb, n: out.length, names: out.map(s => s.name), nIn: cx.nIn };
  }
  const unitFile = (uid, ver) => fileSafe(`Budgettool ${B.vn(ver)} ${uName(uid)}`) + '.xlsx';
  async function toBlob(wb) { const buf = await wb.xlsx.writeBuffer(); return new Blob([buf], { type: MIME }); }

  let busy = false;
  async function download(uid, ver = S.ver) {
    if (NOXL[uid]) { A.toast(noTpl()); return; }
    if (busy) return;
    const shs = unitSheets(uid, ver), calc = hasCalc(uid), lock = A.canEdit(uid, ver) ? '' : A.lockMsg(uid, ver), un = uName(uid), vn = B.vn(ver), biz = isBiz(uid);
    if (!shs.length) { A.toast(L(`${un} heeft geen invoer in ${vn}.`, `${un} has no input in ${vn}.`)); return; }
    const names = shs.map(o => o.name), n = names.length, k0 = shs[0].kind, nv = biz ? n - 1 : 0;
    const nameList = n > 6 ? `${names.slice(0, 3).join(', ')}, …, ${names[n - 1]}` : names.join(', ');
    const what = biz ? L(`Vooraan het tabblad ${names[0]} met per schip Operational days, Net revenue total, Total operating expenses, Trading result, TCE en de dagencontrole (Days check); daarna een tabblad per schip (${nv}) met alle regels van het template in dezelfde volgorde als op het scherm. De regel Days check (OPEX days − Calendar days) moet elke maand 0 zijn; anders kleurt hij rood.`, `First the sheet ${names[0]} with Operational days, Net revenue total, Total operating expenses, Trading result, TCE and the days check for each vessel; then one sheet per vessel (${nv}) with all lines of the template in the same order as on the screen. The Days check line (OPEX days − Calendar days) must be 0 in every month; otherwise it turns red.`)
      : k0 === 'dk' ? L(`Per dokregel (${shs[0].blocks.length}) twee rijen: dokdagen en dokkosten per maand. Schip, soort en bron staan erbij als informatie: de soort wijzig je in de tool, en een nieuwe dokregel voeg je toe met ‘+ Dokking toevoegen’.`, `Two rows per drydock line (${shs[0].blocks.length}): drydock days and drydock cost per month. Vessel, type and source are included for information: you change the type in the tool, and you add a new drydock line with ‘+ Add drydocking’.`)
        : uid === 'afs' ? L('Schepen: afschrijving van het schip en van bestaande dokkingen per maand; de afschrijving van nieuwe dokkingen rekent de tool uit. Overige activa: investering en afschrijving per activum; een nieuw activum voeg je toe in de tool.', 'Vessels: depreciation of the vessel and of existing drydockings per month; the tool calculates the depreciation of new drydockings. Other assets: investment and depreciation per asset; you add a new asset in the tool.')
          : k0 === 'cc' ? L(`Een tabblad per kostenplaats; je dient ${un} als geheel in.`, `One sheet per cost centre; you submit ${un} as a whole.`) : '';
    const fxTxt = biz ? L('Aan: alle berekende regels van het template zijn Excel-formules (zoals Employed days, Charter hire, Gross revenue, Net revenue total en Trading result) en Excel rekent ze zelf uit als je de gele cellen wijzigt; het overzicht verwijst naar de tabbladen van de schepen. Charter hire, commissie en C&O fee zijn formules, behalve waar een vast bedrag staat (oranje).', 'On: all calculated lines of the template are Excel formulas (such as Employed days, Charter hire, Gross revenue, Net revenue total and Trading result) and Excel recalculates them when you change the yellow cells; the overview refers to the vessel sheets. Charter hire, commissions and the C&O fee are formulas, except where there is a fixed amount (orange).')
      : k0 === 'cc' ? L('Aan: Excel rekent regels zoals salarissen, sociale lasten, personeelskosten en het G&A-totaal zelf uit als je de gele cellen wijzigt.', 'On: Excel calculates lines such as salaries, social charges, personnel costs and the G&A total itself when you change the yellow cells.')
        : L('Aan: Excel telt de afschrijving totaal per schip zelf op als je de gele cellen wijzigt.', 'On: Excel adds up the total depreciation per vessel itself when you change the yellow cells.');
    const offTxt = biz ? L('Uit: vaste waarden uit de tool. Bij het uploaden leest de tool de gele invoercellen en charter hire, commissie en C&O fee (een gewijzigd bedrag dat afwijkt van de berekening wordt een vast bedrag), en rekent zelf opnieuw.', 'Off: fixed values from the tool. On upload, the tool reads the yellow input cells and charter hire, commissions and the C&O fee (a changed amount that differs from the calculation becomes a fixed amount), and recalculates itself.')
      : L('Uit: vaste waarden uit de tool. Bij het uploaden leest de tool alleen de gele invoercellen en rekent zelf opnieuw.', 'Off: fixed values from the tool. On upload, the tool reads only the yellow input cells and recalculates itself.');
    const grey = biz ? L('grijs is actual of buiten de vloot (vergrendeld), oranje is een vast bedrag', 'grey is actual or outside the fleet (locked), orange is a fixed amount')
      : uid === 'dock' || uid === 'afs' ? L('grijs is actual of buiten de vloot (vergrendeld)', 'grey is actual or outside the fleet (locked)') : L('grijs is actual (vergrendeld)', 'grey is actual (locked)');
    const body = H`<p>${L(`Je downloadt de invoer van ${un} voor ${vn}: ${nWord(n, 'tabblad', 'tabbladen')} (${nameList}).`, `You are downloading the input of ${un} for ${vn}: ${nWord(n, 'sheet', 'sheets')} (${nameList}).`)}</p>
      ${what ? H`<p class="note">${what}</p>` : ''}
      ${calc ? H`<label class="chk"><input type="checkbox" name="f" value="1" checked>${L('Berekende regels als formules', 'Calculated lines as formulas')}</label>
        <p class="note">${fxTxt} ${offTxt}</p>`
        : H`<p class="note">${L('Dit onderdeel heeft geen berekende regels; alle regels zijn invoer.', 'This unit has no calculated lines; every line is input.')}</p>`}
      <p class="note">${L(`Gele cellen zijn invoer; ${grey}.${shs.some(s => s.lead.length) ? ' De kolommen links van de regel zijn alleen informatie.' : ''} Het blad is beveiligd zonder wachtwoord, alleen tegen vergissingen. Upload het bestand daarna op dit scherm met ‘Excel uploaden’.`, `Yellow cells are input; ${grey}.${shs.some(s => s.lead.length) ? ' The columns to the left of the line are for information only.' : ''} The sheet is protected without a password, only against mistakes. Then upload the file on this screen with ‘Upload Excel’.`)}</p>
      ${lock ? H`<p class="xlwarn">${L('Let op: ', 'Note: ')}${lock} ${L('Downloaden kan wel; uploaden pas als je het onderdeel weer kunt wijzigen.', 'You can still download; uploading is possible once you can change the unit again.')}</p>` : ''}`;
    const fd = await A.ask(L(`${un}: Excel downloaden`, `${un}: download Excel`), body, L('Downloaden', 'Download'));
    if (!fd) return;
    busy = true;
    try {
      A.toast(L('Excel-bestand wordt gemaakt…', 'Creating the Excel file…'));
      let XLS;
      try { XLS = await lib(); } catch (e) { A.toast(L('De Excel-bibliotheek kon niet worden geladen. Controleer je verbinding en probeer het opnieuw.', 'The Excel library could not be loaded. Check your connection and try again.')); return; }
      const { wb } = await buildUnit(XLS, uid, ver, calc && fd.get('f') === '1');
      const res = await A.saveFile(unitFile(uid, ver), await toBlob(wb));
      A.toast(res.msg);
    } catch (e) {
      A.toast(L('Het Excel-bestand kon niet worden gemaakt.', 'The Excel file could not be created.'));
    } finally { busy = false; }
  }

  /* ---------- uploaden ---------- */
  function readMeta(wb) {
    const ms = wb.getWorksheet(METAWS);
    if (!ms) return null;
    const o = { rows: [] };
    let tbl = false;
    ms.eachRow(row => {
      const a = txt(row.getCell(1).value).trim(), b = row.getCell(2).value;
      if (tbl) {
        if (!a) return;
        o.rows.push({ sheet: a, row: +txt(b), key: txt(row.getCell(3).value), base: jsonOr(txt(row.getCell(4).value), null), mc: +txt(row.getCell(5).value) || C0, kc: +txt(row.getCell(6).value) || CK, info: jsonOr(txt(row.getCell(7).value), null) });
        return;
      }
      if (a === 'sheet' && txt(b) === 'row') { tbl = true; return; }
      if (a) o[a] = txt(b);
    });
    if (o.marker !== MARK) return null;
    o.am = +o.am; o.format = +o.format || 1;
    o.sheets = jsonOr(o.sheets, []) || [];
    return o;
  }
  function findRow(ws, key, kc) {
    let hit = 0;
    ws.eachRow((row, n) => { if (!hit && txt(row.getCell(kc).value) === key) hit = n; });
    return hit;
  }
  // Naam van een W&V-regel uit het grootboek (opslag NL; lit = naam van het vessel-template, blijft Engels)
  const VPL = { hire: ['Charter hire', 1], othr: ['Overige opbrengsten'], comm: ['Commissions & brokerage fees external', 1], voy: ['Reiskosten en C&O fee'] };
  function plName(k, kind) {
    if (kind === 'v') {
      if (VPL[k]) return { l: VPL[k][0], lit: !!VPL[k][1] };
      const o = OPX.find(x => x + 'A' === k);
      return o ? { l: A.OPXL[o], lit: false } : A.VROW[k] ? { l: A.VROW[k].l, lit: true } : { l: k, lit: false };
    }
    const rows = { cc: A.GROWS, top: A.TROWS, afs: A.AFROWS, oa: A.OAROWS }[kind] || [];
    const r = rows.find(x => x.k === k);
    return { l: r ? r.l : k, lit: false };
  }
  // Object van een grootboekregel (opslag NL)
  const ledObj = (x, ver) => (x.kind === 'v' || x.kind === 'afs' ? (A.ves(x.o) || { naam: x.o }).naam : x.kind === 'cc' ? B.ccName(x.o, 1) : x.kind === 'oa' ? (((B.data[ver] || {}).oa || {})[x.o] || A.listMeta('oa', x.o) || { naam: x.o }).naam : 'Overige posten');
  // Actuals van deze regel staan in het grootboek? Dokkingen en investeringen niet (balans), afschrijvingen wel.
  const inLedger = row => row.kind !== 'dk' && (row.kind !== 'afs' && row.kind !== 'oa' ? true : (B.GBK[row.kind] || []).includes(row.r.k));
  const WHY = () => ({ act: L('actualmaand, vergrendeld', 'actual month, locked'), na: L('buiten de vloot', 'outside the fleet'), lock: L('vergrendeld', 'locked') });
  const isOvKey = k => /^v:[^:]+:ov:[^:]+$/.test(k);

  // Rekenkern met andere invoer voor één schip (de invoer uit het bestand): B.calcV op een tijdelijke kopie, daarna terug
  function calcWith(ver, vid, inp) {
    const D = B.data[ver], keep = D.v[vid];
    D.v[vid] = inp;
    try { return B.calcV(ver, vid); } finally { D.v[vid] = keep; }
  }
  // Invoer van een schip met de waarden uit het bestand in de open maanden
  function mergeIn(src, file, am) {
    const o = Object.assign({}, src);
    B.TIN.forEach(k => { const a = M12.map(m => +(((src || {})[k] || [])[m]) || 0), f = (file || {})[k]; if (f) M12.forEach(m => { if (m > am && f[m] != null) a[m] = f[m]; }); o[k] = a; });
    return o;
  }
  // Cel van een vast bedrag: formule of leeg = berekend; waarde = mogelijk een vast bedrag
  function ovCell(v) {
    if (isFx(v)) return { v: null, f: 1 };
    const p = num(v);
    return p.empty ? { v: null, empty: 1 } : p.bad ? { bad: 1, raw: p.raw } : { v: p.v };
  }
  // Vaste bedragen (charter hire, commissie, C&O fee) per schip: driewegvergelijking op de toestand (null = berekend, getal = vast bedrag).
  // Een formule = berekend. Een waarde die sinds het downloaden niet is gewijzigd = de toestand van toen. Een gewijzigde waarde die meer dan
  // 0,5 USD afwijkt van de berekening uit de invoer in het bestand = vast bedrag, anders berekend.
  function ovCompare(wb, rows, uid, ver, out, fileIn, seen) {
    const D = B.data[ver], am = B.amOf(ver), ed = A.canEdit(uid, ver), why = WHY(), byV = new Map();
    rows.forEach(e => { const vid = e.key.split(':')[1]; if (!byV.has(vid)) byV.set(vid, []); byV.get(vid).push(e); });
    byV.forEach((es, vid) => {
      const v = A.ves(vid);
      if (!v || v.biz !== uid || !D.fleet[vid] || !D.v[vid]) return; // schip niet (meer) in de vloot: al gemeld bij de invoerregels
      const cur = B.calcV(ver, vid), cells = {};
      es.forEach(e => {
        const K = e.key.split(':')[3], r = A.VROW[K], at = { obj: v.naam, regel: r ? r.l : K, r, lit: true, key: e.key };
        if (!r || !TOVS.has(K)) return;
        const ws = wb.getWorksheet(e.sheet);
        if (!ws) { out.ign.push({ ...at, m: null, why: L(`tabblad ‘${e.sheet}’ ontbreekt in het bestand`, `sheet ‘${e.sheet}’ is missing from the file`) }); return; }
        let rn = e.row;
        if (txt(ws.getCell(rn, e.kc).value) !== e.key) rn = findRow(ws, e.key, e.kc);
        if (!rn) { out.ign.push({ ...at, m: null, why: L('regel niet gevonden in het tabblad', 'line not found in the sheet') }); return; }
        seen.add(`${e.sheet}|${rn}`);
        cells[K] = { e, at, arr: M12.map(m => ovCell(ws.getCell(rn, e.mc + m).value)) };
      });
      if (!Object.keys(cells).length) return;
      // Berekening zoals de formules in het bestand: invoer uit het bestand, vaste bedragen = de waarden die er nu staan
      const inp = mergeIn(D.v[vid], fileIn[vid], am), tov = D.v[vid].ov || {};
      inp.ov = {};
      B.TOV.forEach(K => {
        const a = (inp.ov[K] = {}), t = tov[K], ce = cells[K];
        M12.forEach(m => { if (ce && m > am) { if (ce.arr[m].v != null) a[m] = ce.arr[m].v; } else if (t && t[m] != null && t[m] !== '') a[m] = +t[m]; });
      });
      const cf = calcWith(ver, vid, inp);
      Object.entries(cells).forEach(([K, { e, at, arr }]) => {
        const base = e.base && Array.isArray(e.base.s) ? e.base : { s: [], d: [] };
        for (const m of M12) {
          const ce = arr[m], b = base.s[m] == null ? null : +base.s[m], d = base.d[m], t = cur.ovr[K][m] ? cur[K][m] : null, it = { ...at, m, dec: 0, ov: 1 };
          out.cells++;
          const untouched = ce.v != null && d != null && eq(ce.v, d);
          if (!cur.inF[m]) { if (ce.v != null && !untouched) out.ign.push({ ...it, why: why.na }); continue; }
          if (ce.bad) { out.rej.push({ ...it, why: L(`geen getal (‘${ce.raw}’)`, `not a number (‘${ce.raw}’)`) }); continue; }
          let x;
          if (ce.v == null) x = null;
          else if (untouched) x = b;
          else if (ce.v < 0) { out.rej.push({ ...it, x: ce.v, why: L(`negatief (${F.n(ce.v)})`, `negative (${F.n(ce.v)})`) }); continue; }
          else x = Math.abs(ce.v - A.vCalc(cf, K, m)) > 0.5 ? ce.v : null;
          if (m <= am) { if (!same(x, b)) out.ign.push({ ...it, why: why.act }); continue; }
          if (!ed) { if (!same(x, b)) out.ign.push({ ...it, why: why.lock }); continue; }
          if (same(x, b)) continue;
          const ch = { ...it, path: ['v', vid, 'ov', K, m], t, x, b, et: cur[K][m], ex: x == null ? A.vCalc(cf, K, m) : x };
          if (same(t, b)) out.ch.push({ ...ch, conf: false });
          else if (same(x, t)) out.same++;
          else out.ch.push({ ...ch, conf: true });
        }
      });
    });
  }
  // Schepen waarvan de dagen na de upload (wijzigingen zonder conflict) niet optellen; was = al zo vóór de upload
  function gapsAfter(ver, vids, chs) {
    const D = B.data[ver], res = [];
    vids.forEach(vid => {
      if (!D.fleet[vid] || !D.v[vid]) return;
      const mine = chs.filter(c => c.path[0] === 'v' && c.path[1] === vid), before = A.vGaps(B.calcV(ver, vid), ver);
      let after = before;
      if (mine.length) {
        const inp = JSON.parse(JSON.stringify(D.v[vid]));
        mine.forEach(c => A.setP(inp, c.path.slice(2), c.x == null ? undefined : c.x));
        after = A.vGaps(calcWith(ver, vid, inp), ver);
      }
      if (after.length) res.push({ vid, naam: A.ves(vid).naam, gs: after, was: !!before.length && A.gapTxt(before) === A.gapTxt(after) });
    });
    return res;
  }

  // Driewegvergelijking: basis (verborgen tabblad), Excel en de tool nu
  function compare(wb, meta, uid, ver) {
    const cur = A.unitRows(uid, ver), byKey = new Map(cur.map(r => [r.key, r])), am = B.amOf(ver), thr = A.recThr(), D = B.data[ver];
    const out = { ch: [], same: 0, ign: [], rej: [], gone: [], extra: [], fresh: [], empty: 0, rec: [], recSmall: 0, cells: 0, gaps: [] };
    const why = WHY();
    const seen = new Set(), inFile = new Set(), goneK = new Set(), typeK = new Set(), ovRows = [], fileIn = {};
    meta.rows.forEach(e => {
      inFile.add(e.key);
      if (isOvKey(e.key)) { ovRows.push(e); return; }
      const row = byKey.get(e.key), rm = A.rowMeta(e.key), r0 = row ? row.r : rm.r, at = { obj: row ? row.obj : rm.obj, regel: row ? row.regel : rm.regel, r: r0, lit: !!(r0 && r0.lit), key: e.key };
      const ws = wb.getWorksheet(e.sheet);
      if (!ws) { out.ign.push({ ...at, m: null, why: L(`tabblad ‘${e.sheet}’ ontbreekt in het bestand`, `sheet ‘${e.sheet}’ is missing from the file`) }); return; }
      let rn = e.row;
      if (txt(ws.getCell(rn, e.kc).value) !== e.key) rn = findRow(ws, e.key, e.kc);
      if (!rn) { out.ign.push({ ...at, m: null, why: L('regel niet gevonden in het tabblad', 'line not found in the sheet') }); return; }
      seen.add(`${e.sheet}|${rn}`);
      if (!row) {
        // Dokregel, activum of schip dat niet (meer) in de vloot is: één melding per regel of schip; andere regels (planningsmethode gewijzigd): per regel
        const one = rm.kind === 'dk' || rm.kind === 'oa' || (rm.kind === 'v' && !(D.fleet || {})[rm.sid]), gk = one ? `${rm.kind}:${rm.sid}` : e.key;
        if (!goneK.has(gk)) { goneK.add(gk); out.gone.push({ obj: at.obj, regel: one ? '' : at.regel, lit: !one && at.lit, kind: rm.kind, key: e.key }); }
        return;
      }
      // De soort van een dokregel staat ter informatie in het bestand; wijzigen kan alleen in de tool
      if (row.kind === 'dk' && e.info && e.info.type && !typeK.has(row.sid)) {
        typeK.add(row.sid);
        const tx = txt(ws.getCell(rn, 2).value).trim();
        if (tx && tx !== B.dtype(e.info.type).naam) out.ign.push({ ...at, regel: 'Soort dokking', lit: false, m: null, why: L(`soort ‘${tx}’ in het bestand; de soort wijzig je in de tool, niet via Excel`, `type ‘${tx}’ in the file; you change the type in the tool, not via Excel`) });
      }
      const dec = row.r.dec || 0, base = Array.isArray(e.base) ? e.base : row.vals, days = row.kind === 'dk' && row.r.k === 'd', vday = row.kind === 'v' && row.r.u === 'dagen', gbOk = inLedger(row);
      for (const m of M12) {
        const p = num(ws.getCell(rn, e.mc + m).value), b = base[m], t = row.vals[m], it = { ...at, m, dec };
        out.cells++;
        if (row.na[m]) { if (!p.empty && (p.bad || !eq(p.v, b))) out.ign.push({ ...it, why: why.na, x: p.bad ? p.raw : p.v }); continue; }
        if (p.bad) { out.rej.push({ ...it, why: L(`geen getal (‘${p.raw}’)`, `not a number (‘${p.raw}’)`) }); continue; }
        const x = p.v;
        if (x < 0 && !row.r.neg && !(row.kind === 'top' && row.r.k === 'fx')) { out.rej.push({ ...it, x, why: L(`negatief (${F.n(x, dec)})`, `negative (${F.n(x, dec)})`) }); continue; }
        if ((days || vday) && !row.act[m] && x > B.DIM[m]) { const nx = F.n(x, Number.isInteger(x) ? 0 : 1); out.rej.push({ ...it, x, why: days ? L(`${nx} dokdagen, maar ${MND[m]} telt ${B.DIM[m]} dagen`, `${nx} drydock days, but ${MND[m]} has ${B.DIM[m]} days`) : L(`${nx} dagen, maar ${MND[m]} telt ${B.DIM[m]} dagen`, `${nx} days, but ${MND[m]} has ${B.DIM[m]} days`) }); continue; }
        if (row.kind === 'v' && row.r.pct && !row.act[m] && x > 100) { out.rej.push({ ...it, x, why: L(`${F.n(x, 2)}% is meer dan 100%`, `${F.n(x, 2)}% is more than 100%`) }); continue; }
        if (p.empty) out.empty++;
        if (row.kind === 'v') { const f = fileIn[row.sid] || (fileIn[row.sid] = {}); (f[row.r.k] || (f[row.r.k] = []))[m] = x; }
        if (row.act[m]) {
          if (!eq(x, b)) out.ign.push({ ...it, x, b, why: why.act });
          // Gelijk aan de tool: een verschil met het grootboek staat dan al in de lijst van de tool (B.ledger)
          if (!gbOk) continue;
          const gb = B.ledgerIn(ver, [...row.path, m]), d = x - gb;
          if (!eq(x, t) && Math.abs(d) > 1e-9) {
            const usd = A.cellUsd(row, m, d, ver);
            if (Math.abs(usd) >= thr) out.rec.push({ src: 'excel', obj: row.obj, regel: row.regel, lit: at.lit, m, x, gb, d, usd, dec, u: row.r.u });
            else out.recSmall++;
          }
          continue;
        }
        if (!row.ed[m]) { if (!eq(x, b)) out.ign.push({ ...it, x, b, why: why.lock }); continue; }
        if (eq(x, b)) continue;
        if (eq(t, b)) out.ch.push({ ...it, path: [...row.path, m], t, x, conf: false });
        else if (eq(x, t)) out.same++;
        else out.ch.push({ ...it, path: [...row.path, m], t, x, b, conf: true });
      }
    });
    if (ovRows.length) ovCompare(wb, ovRows, uid, ver, out, fileIn, seen);
    if (isBiz(uid)) out.gaps = gapsAfter(ver, fileVids(meta), out.ch.filter(c => !c.conf));
    // Regels die in het bestand zijn toegevoegd of gekopieerd (zonder bekende sleutel): melden, niet toepassen
    if (meta.format >= 2) meta.sheets.forEach(s => {
      const ws = wb.getWorksheet(s.n);
      if (!ws) return;
      ws.eachRow((row, n) => {
        if (n <= HR || seen.has(`${s.n}|${n}`)) return;
        const k = txt(row.getCell(s.kc).value).trim();
        if (/^(calc:|grp$)/.test(k)) return;
        const lab = txt(row.getCell(s.mc - 2).value).trim(), hasNum = M12.some(m => { const v = row.getCell(s.mc + m).value; return v != null && v !== ''; });
        if (!lab && !hasNum) return;
        const lead = (s.k === 'dk' ? [1, 2] : [1]).filter(c => c <= s.mc - 3).map(c => txt(row.getCell(c).value).trim()).filter(Boolean).join(' · ');
        out.extra.push({ obj: lead || lab || L(`rij ${n}`, `row ${n}`), regel: lead ? lab : '', lit: true, n, kind: s.k, sheet: s.n, copy: !!k && inFile.has(k) });
      });
    });
    // Dokregels en activa die na het downloaden in de tool zijn toegevoegd: blijven ongewijzigd
    const fk = new Set();
    cur.forEach(r => { if ((r.kind === 'dk' || r.kind === 'oa') && !inFile.has(r.key) && !fk.has(r.sid) && meta.sheets.some(s => s.k === r.kind)) { fk.add(r.sid); out.fresh.push(r.obj); } });
    B.ledger(uid, ver).rows.forEach(x => {
      if (Math.abs(x.d) >= thr) { const pn = plName(x.k, x.kind); out.rec.push({ src: 'tool', obj: ledObj(x, ver), regel: pn.l, lit: pn.lit, m: x.m, x: x.tool, gb: x.gb, d: x.tool - x.gb, usd: x.tool - x.gb, dec: 0, u: 'USD', note: x.note }); }
      else out.recSmall++;
    });
    return out;
  }
  // Schepen in het bestand (uit de sleutels in het verborgen tabblad)
  const fileVids = meta => [...new Set(meta.rows.filter(e => /^v:/.test(e.key)).map(e => e.key.split(':')[1]))];
  const calcTxt = () => L('berekend', 'calculated');
  const fv = (c, x) => (c.ov ? (x == null ? calcTxt() : F.n(x)) : x == null ? '' : A.fmtCell(c.r || {}, x));
  const fd_ = c => (c.ov ? (Number.isFinite(c.ex - c.et) ? F.dn(c.ex - c.et) : '') : F.dn(c.x - c.t, c.dec || 0));
  const where = c => `${tr(c.obj)} · ${rname(c)}${c.m != null ? ' · ' + MND[c.m] : ''}`;

  // Melding over regels die niet in de tool staan (verdwenen of in het bestand toegevoegd)
  function goneBlock(res, ver) {
    const g = res.gone, x = res.extra, n = g.length + x.length;
    if (!n) return '';
    const kinds = new Set([...g.map(e => e.kind), ...x.map(e => e.kind)]);
    const hint = [kinds.has('dk') ? L('Een nieuwe dokregel voeg je toe in de tool: Dokkingen, ‘+ Dokking toevoegen’.', 'You add a new drydock line in the tool: Drydockings, ‘+ Add drydocking’.') : '',
      kinds.has('oa') ? L('Een nieuw activum voeg je toe in de tool: Afschrijvingen & activa, ‘+ Activum toevoegen’.', 'You add a new asset in the tool: Depreciation & assets, ‘+ Add asset’.') : '',
      kinds.has('v') ? L('Is de vloot na het downloaden gewijzigd, download dan een nieuw bestand.', 'If the fleet changed after the download, download a new file.') : '',
      [...kinds].some(k => k === 'cc' || k === 'top' || k === 'afs') ? L('Is de planningsmethode na het downloaden gewijzigd, download dan een nieuw bestand.', 'If the planning method changed after the download, download a new file.') : ''].filter(Boolean).join(' ');
    return H`<div class="xlwarn xlgone"><b>${L(`${nWord(n, 'regel', 'regels')} in je bestand ${n === 1 ? 'staat' : 'staan'} niet in de tool en ${n === 1 ? 'wordt' : 'worden'} niet toegepast`, `${nWord(n, 'line', 'lines')} in your file ${n === 1 ? 'is' : 'are'} not in the tool and ${n === 1 ? 'is' : 'are'} not applied`)}</b>
      <ul>${g.slice(0, 30).map(e => H`<li>${tr(e.obj)}${e.regel ? ' · ' + rname(e) : ''}: ${L(`bestaat niet (meer) in ${B.vn(ver)}`, `does not exist (any more) in ${B.vn(ver)}`)}</li>`)}${x.slice(0, 30).map(e => H`<li>${e.obj}${e.regel ? ' · ' + e.regel : ''} (${L(`tabblad ${e.sheet}, rij ${e.n}`, `sheet ${e.sheet}, row ${e.n}`)}): ${e.copy ? L('kopie van een bestaande regel', 'copy of an existing line') : L('regel toegevoegd in het bestand', 'line added in the file')}</li>`)}</ul>
      ${hint ? H`<span class="note">${hint}</span>` : ''}</div>`;
  }
  // Melding als de dagen na de upload niet optellen (A.vGaps / A.gapTxt)
  function gapBlock(res, nConf) {
    const g = res.gaps || [];
    if (!g.length) return '';
    return H`<div class="xlwarn xlgone xlgap" role="status"><b>${L(`Na deze upload tellen de dagen niet op bij ${nWord(g.length, 'schip', 'schepen')}`, `After this upload the days do not add up for ${nWord(g.length, 'vessel', 'vessels')}`)}</b>
      <ul>${g.slice(0, 30).map(x => H`<li>${x.naam}: ${A.gapTxt(x.gs)}${x.was ? L(' (was al zo)', ' (already the case)') : ''}</li>`)}${g.length > 30 ? H`<li>${L(`en nog ${g.length - 30}`, `and ${g.length - 30} more`)}</li>` : ''}</ul>
      <span class="note">${L('OPEX days moeten per maand gelijk zijn aan Calendar days (de regel Days check in het bestand). Je kunt de upload toepassen, maar indienen kan pas als de dagen kloppen.', 'OPEX days must equal Calendar days in every month (the Days check line in the file). You can apply the upload, but you can only submit once the days add up.')}${nConf ? L(' Bij conflicten is uitgegaan van de waarde uit de tool.', ' For conflicts, the value from the tool is assumed.') : ''}</span></div>`;
  }

  function previewBody(res, meta, file, uid, ver) {
    const ch = res.ch.filter(c => !c.conf), conf = res.ch.filter(c => c.conf), list = [...conf, ...ch], nGone = res.gone.length + res.extra.length;
    const recX = res.rec.filter(r => r.src === 'excel'), recT = res.rec.filter(r => r.src === 'tool'), thr = A.recThr();
    const ovSet = ch.filter(c => c.ov && c.x != null).length, ovClr = ch.filter(c => c.ov && c.x == null).length;
    const lim = (arr, f) => H`${arr.slice(0, 60).map(f)}${arr.length > 60 ? H`<li class="note">${L(`en nog ${arr.length - 60}`, `and ${arr.length - 60} more`)}</li>` : ''}`;
    const pills = H`<p class="xlsum">
      <span class="pill blue">${L(nWord(ch.length, 'wijziging', 'wijzigingen'), nWord(ch.length, 'change', 'changes'))}</span>
      <span class="pill ${conf.length ? 'warn' : ''}">${L(nWord(conf.length, 'conflict', 'conflicten'), nWord(conf.length, 'conflict', 'conflicts'))}</span>
      ${res.same ? H`<span class="pill">${L(`${F.n(res.same)} al gelijk in de tool`, `${F.n(res.same)} already equal in the tool`)}</span>` : ''}
      <span class="pill">${L(`${F.n(res.ign.length)} genegeerd`, `${F.n(res.ign.length)} ignored`)}</span>
      <span class="pill ${res.rej.length ? 'err' : ''}">${L(`${F.n(res.rej.length)} afgewezen`, `${F.n(res.rej.length)} rejected`)}</span>
      ${nGone ? H`<span class="pill warn">${L(nWord(nGone, 'regel niet in de tool', 'regels niet in de tool'), nWord(nGone, 'line not in the tool', 'lines not in the tool'))}</span>` : ''}
      ${(res.gaps || []).length ? H`<span class="pill err">${L(`dagen tellen niet op (${res.gaps.length})`, `days do not add up (${res.gaps.length})`)}</span>` : ''}
      ${res.empty ? H`<span class="pill">${L(`${nWord(res.empty, 'lege cel', 'lege cellen')} als 0 gelezen`, `${nWord(res.empty, 'empty cell', 'empty cells')} read as 0`)}</span>` : ''}</p>`;
    const vNote = ver !== S.ver ? H`<p class="xlwarn">${L(`Je bekijkt nu ${B.vn(S.ver)}; de wijzigingen gaan naar ${B.vn(ver)}, de versie in het bestand.`, `You are now viewing ${B.vn(S.ver)}; the changes go to ${B.vn(ver)}, the version in the file.`)}</p>` : '';
    const how = c => (!c.ov ? L('uit Excel', 'from Excel') : c.x == null ? L('weer berekend', 'calculated again') : c.t == null ? L('vast bedrag uit Excel', 'fixed amount from Excel') : L('vast bedrag gewijzigd', 'fixed amount changed'));
    const tbl = list.length ? H`<div class="scroll xlpv" tabindex="0" role="region" aria-label="${L('Wijzigingen uit het bestand', 'Changes from the file')}"><table class="xlt-t xlc"><thead><tr><th class="tl">${L('Object', 'Object')}</th><th class="tl">${L('Regel', 'Line')}</th><th class="tl">${L('Maand', 'Month')}</th><th>${L('In de tool', 'In the tool')}</th><th>${L('In Excel', 'In Excel')}</th><th>Δ</th><th class="tl">${L('Keuze', 'Choice')}</th></tr></thead><tbody>
      ${list.map((c, i) => H`<tr class="${c.conf ? 'xlconf' : ''}"><th scope="row" class="tl xlk">${tr(c.obj)}</th><td class="tl xlk">${rname(c)}</td><td class="tl xlk">${MND[c.m]}</td><td class="xlv" data-l="${L('In de tool', 'In the tool')}">${fv(c, c.t)}</td><td class="xlv" data-l="${L('In Excel', 'In Excel')}">${fv(c, c.x)}</td><td class="xlv" data-l="Δ">${fd_(c)}</td><td class="tl xlc2${c.conf ? '' : ' n'}">${c.conf
        ? H`<span class="xlch" role="radiogroup" aria-label="${L(`Keuze voor ${where(c)}`, `Choice for ${where(c)}`)}"><label><input type="radio" name="c${i}" value="tool" checked>${L('Tool', 'Tool')}</label><label><input type="radio" name="c${i}" value="excel">Excel</label></span>`
        : H`<span class="note">${how(c)}</span>`}</td></tr>`)}</tbody></table></div>` : res.ign.length || res.rej.length || nGone
      ? H`<p>${L('Er zijn geen wijzigingen die de tool kan overnemen; hieronder staat wat er is afgewezen of genegeerd.', 'There are no changes the tool can take over; what was rejected or ignored is listed below.')}</p>`
      : H`<p>${L('Je bestand bevat geen wijzigingen ten opzichte van de stand bij het downloaden.', 'Your file contains no changes compared with the state at download.')}</p>`;
    const ovNote = ovSet || ovClr ? H`<p class="note">${L(`Vaste bedragen (charter hire, commissie, C&O fee): ${ovSet} ingevuld, ${ovClr} gewist. Een waarde die je in zo’n cel typt en die meer dan 0,5 USD afwijkt van de berekening, wordt een vast bedrag; een formule of een lege cel betekent: weer berekenen.`, `Fixed amounts (charter hire, commissions, C&O fee): ${ovSet} entered, ${ovClr} cleared. A value you type in such a cell that differs from the calculation by more than USD 0.50 becomes a fixed amount; a formula or an empty cell means: calculate again.`)}</p>` : '';
    const fresh = res.fresh.length ? H`<p class="note">${L(`Na het downloaden in de tool toegevoegd en dus niet in je bestand (blijft ongewijzigd): ${res.fresh.map(tr).join(', ')}.`, `Added in the tool after the download, so not in your file (stays unchanged): ${res.fresh.map(tr).join(', ')}.`)}</p>` : '';
    const recRow = (a, r, nt) => H`<tr><th scope="row" class="tl xlk">${tr(r.obj)}</th><td class="tl xlk">${rname(r)}</td><td class="tl xlk">${MND[r.m]}</td><td class="xlv" data-l="${a}">${F.n(r.x, r.dec)}</td><td class="xlv" data-l="${L('Grootboek', 'Ledger')}">${F.n(r.gb, r.dec)}</td><td class="xlv" data-l="Δ USD">${F.dn(r.usd)}</td>${nt ? H`<td class="tl xlnt">${r.note ? H`<span class="note">${tr(r.note)}</span>` : ''}</td>` : ''}</tr>`;
    const recHead = (a, nt) => H`<thead><tr><th class="tl">${L('Object', 'Object')}</th><th class="tl">${L('Regel', 'Line')}</th><th class="tl">${L('Maand', 'Month')}</th><th>${a}</th><th>${L('Grootboek', 'Ledger')}</th><th>Δ USD</th>${nt ? H`<th class="tl">${L('Toelichting', 'Note')}</th>` : ''}</tr></thead>`;
    const rec = uid === 'dock'
      ? H`<h3>${L('Aansluiting actuals met het grootboek (Power BI)', 'Reconciliation of actuals with the ledger (Power BI)')}</h3><p class="note">${L('Dokkosten staan niet in de W&V van het grootboek (ze worden geactiveerd en afgeschreven onder Afschrijvingen & activa). Actuals worden nooit uit Excel overgenomen.', 'Drydock costs are not in the P&L of the ledger (they are capitalised and depreciated under Depreciation & assets). Actuals are never taken over from Excel.')}</p>`
      : H`<h3>${L('Aansluiting actuals met het grootboek (Power BI)', 'Reconciliation of actuals with the ledger (Power BI)')}</h3>
      <p class="note">${L(`Verschillen vanaf ${F.n(thr)} USD${res.recSmall ? `; ${nWord(res.recSmall, 'kleiner verschil is', 'kleinere verschillen zijn')} genegeerd` : ''}. Actuals worden nooit uit Excel overgenomen.`, `Differences from USD ${F.n(thr)}${res.recSmall ? `; ${nWord(res.recSmall, 'smaller difference was', 'smaller differences were')} ignored` : ''}. Actuals are never taken over from Excel.`)}</p>
      ${recX.length ? H`<p><b>${L('Actuals in je bestand die afwijken van de tool, tegenover het grootboek', 'Actuals in your file that differ from the tool, against the ledger')}</b></p><div class="scroll xlpv sm"><table class="xlt-t xlc">${recHead(L('In Excel', 'In Excel'), recX.some(r => r.note))}<tbody>${recX.slice(0, 60).map(r => recRow(L('In Excel', 'In Excel'), r, recX.some(y => y.note)))}</tbody></table></div>` : H`<p class="note">${L('De actuals in je bestand wijken niet af van de tool en het grootboek.', 'The actuals in your file do not differ from the tool and the ledger.')}</p>`}
      ${recT.length ? H`<p><b>${L('Actuals in de tool tegenover het grootboek', 'Actuals in the tool against the ledger')}</b> · <a href="#checks" data-act="xlgo">${L('Bekijk in Checks', 'View in Checks')}</a></p><div class="scroll xlpv sm"><table class="xlt-t xlc">${recHead(L('In de tool', 'In the tool'), recT.some(r => r.note))}<tbody>${recT.map(r => recRow(L('In de tool', 'In the tool'), r, recT.some(y => y.note)))}</tbody></table></div>` : H`<p class="note">${L('De actuals van dit onderdeel in de tool sluiten aan op het grootboek.', 'The actuals of this unit in the tool match the ledger.')}</p>`}`;
    return H`<p class="note">${L(`${file} · ${uName(uid)} · ${B.vn(ver)} · gedownload op ${td(meta.downloaded)} door ${meta.user}`, `${file} · ${uName(uid)} · ${B.vn(ver)} · downloaded on ${td(meta.downloaded)} by ${meta.user}`)}</p>
      ${vNote}${pills}
      ${conf.length ? H`<p class="note">${L('Conflict: de cel is na het downloaden ook in de tool gewijzigd. Standaard blijft de waarde uit de tool staan; kies ‘Excel’ om de waarde uit je bestand te gebruiken.', 'Conflict: the cell was also changed in the tool after the download. By default the value from the tool stays; choose ‘Excel’ to use the value from your file.')}</p>` : ''}
      ${tbl}${ovNote}
      ${gapBlock(res, conf.length)}
      ${goneBlock(res, ver)}${fresh}
      ${res.rej.length ? H`<details class="xld" open><summary>${L(`Afgewezen (${res.rej.length}): geen geldig getal`, `Rejected (${res.rej.length}): not a valid number`)}</summary><ul>${lim(res.rej, c => H`<li>${where(c)}: ${c.why}</li>`)}</ul></details>` : ''}
      ${res.ign.length ? H`<details class="xld" ${list.length ? '' : raw('open')}><summary>${L(`Genegeerd (${res.ign.length}): actualmaanden, buiten de vloot, vergrendeld of alleen informatie`, `Ignored (${res.ign.length}): actual months, outside the fleet, locked or information only`)}</summary><ul>${lim(res.ign, c => H`<li>${where(c)}: ${c.why}</li>`)}</ul></details>` : ''}
      ${res.empty ? H`<p class="note">${L(`${nWord(res.empty, 'lege cel is', 'lege cellen zijn')} als 0 gelezen.`, `${nWord(res.empty, 'empty cell was', 'empty cells were')} read as 0.`)}</p>` : ''}
      ${rec}`;
  }

  async function fail(msg, file) {
    await A.ask(L('Uploaden niet mogelijk', 'Upload not possible'), H`<p class="xlerr">${msg}</p>${file ? H`<p class="note">${L('Bestand', 'File')}: ${file}</p>` : ''}`, null);
  }
  const okLabel = n => (n === 1 ? L('1 wijziging toepassen', 'Apply 1 change') : L(`${F.n(n)} wijzigingen toepassen`, `Apply ${F.n(n)} changes`));
  // Wijziging voor A.apply; vaste bedragen zoals de kern bij het intypen (commitCell): van/naar 'berekend' en een eigen notitie
  function toChange(c, uid) {
    if (!c.ov) return { path: c.path, v: c.x, unit: uid, obj: c.obj, regel: c.regel, m: c.m, fmt: x => F.n(x, c.dec || 0) };
    const o = { path: c.path, v: c.x == null ? undefined : c.x, unit: uid, obj: c.obj, regel: c.regel, m: c.m, fmt: x => (x == null ? 'berekend' : F.n(x)) };
    if (c.x == null) Object.assign(o, { van: F.n(c.t), naar: 'berekend', ovNote: 'Vast bedrag gewist' });
    else if (c.t == null) Object.assign(o, { van: `${F.n(c.et)} (berekend)`, ovNote: 'Vast bedrag ingevuld' });
    return o;
  }

  async function upload(uid, file) {
    if (busy) return;
    const name = file && file.name ? file.name : 'bestand.xlsx';
    if (!/\.xlsx$/i.test(name)) return fail(L('Kies een Excel-bestand (.xlsx) dat je met ‘Excel downloaden’ uit de tool hebt gehaald.', 'Choose an Excel file (.xlsx) that you got from the tool with ‘Download Excel’.'), name);
    if (file.size > 15e6) return fail(L('Het bestand is groter dan 15 MB; dat is geen sjabloon uit de tool.', 'The file is larger than 15 MB; that is not a template from the tool.'), name);
    busy = true;
    let res, meta, ver;
    try {
      let XLS;
      try { XLS = await lib(); } catch (e) { busy = false; return fail(L('De Excel-bibliotheek kon niet worden geladen. Controleer je verbinding en probeer het opnieuw.', 'The Excel library could not be loaded. Check your connection and try again.'), name); }
      const wb = new XLS.Workbook();
      try { await wb.xlsx.load(await file.arrayBuffer()); } catch (e) { busy = false; return fail(L('Dit bestand kan niet worden gelezen. Is het een Excel-bestand (.xlsx)?', 'This file cannot be read. Is it an Excel file (.xlsx)?'), name); }
      meta = readMeta(wb);
      busy = false;
      if (!meta) return fail(L('Dit is geen Excel-bestand uit de budgettool: het verborgen tabblad met de gegevens van het downloaden ontbreekt. Download eerst een bestand met ‘Excel downloaden’ en vul dat in.', 'This is not an Excel file from the budgeting tool: the hidden sheet with the download data is missing. First download a file with ‘Download Excel’ and fill that in.'), name);
      if (meta.format !== FORMAT) return fail(L('Dit bestand komt uit een eerdere versie van de tool en past niet meer bij de invoerschermen. Download een nieuw bestand met ‘Excel downloaden’.', 'This file comes from an earlier version of the tool and no longer matches the input screens. Download a new file with ‘Download Excel’.'), name);
      if (meta.unit !== uid) return fail(L(`Dit bestand hoort bij ${A.unit(meta.unit) ? uName(meta.unit) : tr(meta.unitName || meta.unit)}, maar je zit op het scherm van ${uName(uid)}. Open ${A.unit(meta.unit) ? uName(meta.unit) : 'het juiste onderdeel'} en upload het bestand daar.`, `This file belongs to ${A.unit(meta.unit) ? uName(meta.unit) : tr(meta.unitName || meta.unit)}, but you are on the screen of ${uName(uid)}. Open ${A.unit(meta.unit) ? uName(meta.unit) : 'the right unit'} and upload the file there.`), name);
      ver = meta.ver;
      if (!B.ver(ver) || !B.data[ver]) return fail(L(`De versie ${meta.verName || ver} uit dit bestand bestaat niet meer. Download een nieuw bestand voor de versie waarin je werkt.`, `Version ${meta.verName || ver} from this file no longer exists. Download a new file for the version you are working in.`), name);
      if (!B.isOpen(ver)) { const v = B.ver(ver), st = String(v.status || v.st).toLowerCase(); return fail(L(`${B.vn(ver)} is ${v.kind === 'ac' ? 'een actualversie' : st}: de ronde is niet open, dus uploaden kan niet. Download een nieuw bestand voor de versie waarin je werkt.`, `${B.vn(ver)} is ${v.kind === 'ac' ? 'an actuals version' : st}: the cycle is not open, so you cannot upload. Download a new file for the version you are working in.`), name); }
      if (!A.canEdit(uid, ver)) return fail(A.lockMsg(uid, ver), name);
      res = compare(wb, meta, uid, ver);
    } catch (e) { busy = false; return fail(L('Het bestand kon niet worden verwerkt.', 'The file could not be processed.'), name); }
    const n0 = res.ch.filter(c => !c.conf).length, nc = res.ch.length - n0, d = $('#dlg'), nGone = res.gone.length + res.extra.length;
    d.classList.add('xlwide');
    const p = A.ask(L(`Excel-upload: ${uName(uid)}`, `Excel upload: ${uName(uid)}`), previewBody(res, meta, name, uid, ver), n0 + nc ? okLabel(n0) : null, { disabled: !n0 });
    const f = $('#dlgf'), ok = f.querySelector('button[value=ok]');
    const upd = () => { if (!ok) return; const n = n0 + f.querySelectorAll('input[type=radio][value=excel]:checked').length; ok.textContent = okLabel(n); ok.disabled = !n; };
    f.querySelectorAll('input[type=radio]').forEach(r => r.addEventListener('change', upd));
    const fd = await p;
    d.classList.remove('xlwide');
    if (!fd) { if (n0 + nc) A.toast(L('Upload geannuleerd; er is niets gewijzigd.', 'Upload cancelled; nothing was changed.')); return; }
    const list = [...res.ch.filter(c => c.conf), ...res.ch.filter(c => !c.conf)];
    const pick = list.filter((c, i) => !c.conf || fd.get('c' + i) === 'excel');
    const confExcel = pick.filter(c => c.conf).length;
    const chs = pick.map(c => toChange(c, uid));
    const note = `Excel-upload ${name}`;
    addTr(note, `Excel upload ${name}`);
    const applied = A.apply(chs, L(`Excel-upload ${uName(uid)}`, `Excel upload ${uName(uid)}`), note, ver);
    if (!applied) { A.toast(L('Er is niets gewijzigd: de waarden waren al gelijk.', 'Nothing was changed: the values were already equal.')); return; }
    // Vaste bedragen: dezelfde notitie als bij het intypen ('Vast bedrag ingevuld' / 'Vast bedrag gewist'), in dezelfde stap ongedaan te maken
    const ovn = chs.filter(c => c.ovNote);
    if (ovn.length) { const top = ST.LOG.slice(0, chs.length); ovn.forEach(c => { const e = top.find(x => x.note === note && x.obj === I.nl(c.obj) && (x.regel === c.regel || x.regel === I.nl(c.regel)) && x.m === I.M.nl[c.m]); if (e) e.note = c.ovNote; }); }
    const n = chs.length, wie = A.U().naam, t = A.nowStr();
    A.snap.take(uid, ver, 'excel', name);
    ST.STAMP.xls = { t, wie, unit: uid, ver, file: name };
    const gNow = isBiz(uid) ? fileVids(meta).filter(vid => B.data[ver].fleet[vid]).map(vid => ({ naam: A.ves(vid).naam, gs: A.vGaps(B.calcV(ver, vid), ver) })).filter(x => x.gs.length) : [];
    const recS = res.rec.slice(0, 50).map(r => ({ src: r.src, obj: I.nl(r.obj), regel: r.lit ? r.regel : I.nl(r.regel), lit: r.lit ? 1 : 0, m: r.m, x: r.x, gb: r.gb, usd: Math.round(r.usd), dec: r.dec }));
    const h = XL().hist || (XL().hist = []);
    h.unshift({ t, wie, unit: uid, ver, file: name, n, conf: nc, confExcel, ign: res.ign.length + nGone, rej: res.rej.length, gone: nGone, rec: recS, gaps: gNow.length });
    if (h.length > 20) h.length = 20;
    const nl = [`${n} ${n === 1 ? 'wijziging' : 'wijzigingen'} uit ${name}`, nc ? `${nc} ${nc === 1 ? 'conflict' : 'conflicten'} (${confExcel} uit Excel)` : '', res.ign.length ? `${res.ign.length} genegeerd` : '', res.rej.length ? `${res.rej.length} afgewezen` : '', nGone ? `${nGone} ${nGone === 1 ? 'regel' : 'regels'} niet in de tool` : '', res.rec.length ? `${res.rec.length} ${res.rec.length === 1 ? 'verschil' : 'verschillen'} met het grootboek` : '', gNow.length ? `dagen tellen niet op bij ${gNow.length} ${gNow.length === 1 ? 'schip' : 'schepen'}` : ''].filter(Boolean).join('; ');
    const en = [`${n} ${n === 1 ? 'change' : 'changes'} from ${name}`, nc ? `${nc} ${nc === 1 ? 'conflict' : 'conflicts'} (${confExcel} from Excel)` : '', res.ign.length ? `${res.ign.length} ignored` : '', res.rej.length ? `${res.rej.length} rejected` : '', nGone ? `${nGone} ${nGone === 1 ? 'line' : 'lines'} not in the tool` : '', res.rec.length ? `${res.rec.length} ${res.rec.length === 1 ? 'difference' : 'differences'} with the ledger` : '', gNow.length ? `days do not add up for ${gNow.length} ${gNow.length === 1 ? 'vessel' : 'vessels'}` : ''].filter(Boolean).join('; ');
    addTr(nl, en);
    A.logEvt({ unit: uid, obj: I.nl(uName(uid)), regel: 'Excel-upload', soort: 'Invoer', note: nl, ver });
    S.nextFocus = { k: 'xls', m: 'up', d: '' };
    A.changed();
    const gl = gNow.length ? (gNow.length > 3 ? `${gNow.slice(0, 3).map(x => x.naam).join(', ')} ${L(`en nog ${gNow.length - 3}`, `and ${gNow.length - 3} more`)}` : gNow.map(x => `${x.naam} (${A.gapTxt(x.gs)})`).join(', ')) : '';
    A.toast(L(`Excel-upload verwerkt: ${nWord(n, 'wijziging', 'wijzigingen')} toegepast${nc ? `, ${confExcel} van ${nc} conflicten uit Excel` : ''}. Ongedaan maken kan in één stap.${gl ? ` Let op: de dagen tellen niet op bij ${gl}.` : ''}`, `Excel upload processed: ${nWord(n, 'change', 'changes')} applied${nc ? `, ${confExcel} of ${nc} conflicts from Excel` : ''}. You can undo it in one step.${gl ? ` Note: the days do not add up for ${gl}.` : ''}`));
  }

  // Verborgen bestandskiezer buiten #view, zodat hij een nieuwe weergave overleeft
  let pend = null;
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx,' + MIME; inp.hidden = true; inp.id = 'xlsin'; inp.tabIndex = -1; inp.setAttribute('aria-hidden', 'true');
  document.body.appendChild(inp);
  inp.addEventListener('change', () => { const f = inp.files && inp.files[0], uid = pend; pend = null; inp.value = ''; if (f && uid) upload(uid, f); });
  inp.addEventListener('cancel', () => { pend = null; inp.value = ''; });

  // Onderdelen zonder Excel-sjabloon: hun kaarten vul je op het scherm in
  const NOXL = { bal: 1 };
  const noTpl = () => L('Voor Balans & kasstroom is er geen Excel-sjabloon.', 'There is no Excel template for Balance sheet & cash flow.');
  A.xlsTools = uid => {
    if (NOXL[uid]) return H`<span class="note xlnone">${noTpl()}</span>`;
    const ed = A.canEdit(uid), lock = ed ? '' : A.lockMsg(uid);
    return H`<span class="xltools" role="group" aria-label="Excel"><button type="button" class="btn sm" data-act="xlsdown" data-u="${uid}" data-k="xls" data-m="down" data-tip="${L('De invoer van dit onderdeel als Excel-bestand, om offline in te vullen', 'The input of this unit as an Excel file, to fill in offline')}">${A.ico('download')}<span>${L('Excel downloaden', 'Download Excel')}</span></button><button type="button" class="btn sm" data-act="xlsup" data-u="${uid}" data-k="xls" data-m="up" ${ed ? '' : raw('aria-disabled="true"')} data-tip="${ed ? L('Een ingevuld Excel-bestand inlezen; je ziet eerst wat er verandert', 'Read in a filled-in Excel file; you see what changes first') : lock}">${A.ico('upload')}<span>${L('Excel uploaden', 'Upload Excel')}</span></button></span>`;
  };
  ACT.xlsdown = el => download(el.dataset.u);
  ACT.xlsup = el => {
    const uid = el.dataset.u;
    if (NOXL[uid]) { A.toast(noTpl()); return; }
    if (!A.canEdit(uid)) { A.toast(A.lockMsg(uid)); return; }
    if (busy) return;
    pend = uid; inp.value = ''; inp.click();
  };
  ACT.xlgo = () => { const d = $('#dlg'); if (d && d.open) d.close('cancel'); A.go('checks'); };

  /* ---------- Excel-export ---------- */
  const DS = [
    ['pl', ['W&V per maand (totaal en per business)', 'P&L by month (total and by business)'], ['W&V', 'P&L']],
    ['vres', ['Trading result per schip (alle bedragregels van het template)', 'Trading result by vessel (all amount lines of the template)'], ['Trading result', 'Trading result']],
    ['kpi', ["KPI's per schip: dagen en verhoudingen (o.a. Calendar days, Operational days, Utilization, TCE, Hire per day, Operating expenses per day)", 'KPIs by vessel: days and ratios (incl. Calendar days, Operational days, Utilization, TCE, Hire per day, Operating expenses per day)'], ["Vloot-KPI's", 'Fleet KPIs']],
    ['ga', ['G&A per entiteit en kostenplaats', 'G&A by entity and cost centre'], ['G&A', 'G&A']],
    ['fte', ['FTE per entiteit en kostenplaats (totaal, eigen, inhuur)', 'FTE by entity and cost centre (total, employees, contractors)'], ['FTE', 'FTE']],
    ['dock', ['Dokkingen per dokregel en maand (schip, soort, bron, dagen, kosten)', 'Drydockings by drydock line and month (vessel, type, source, days, cost)'], ['Dokkingen', 'Drydockings']],
    ['afs', ['Afschrijvingen per schip (schip, bestaande en nieuwe dokkingen) en overige activa (investering, afschrijving)', 'Depreciation by vessel (vessel, existing and new drydockings) and other assets (investment, depreciation)'], ['Afschrijvingen', 'Depreciation']],
    ['bal', ['Balans per maand: Balance Sheet met begin, stand eind maand, eind jaar en vergelijking', 'Balance sheet by month: Balance Sheet with opening balance, month-end balances, year end and comparison'], ['Balans per maand', 'Balance sheet by month']],
    ['cf', ['Kasstroom per maand: cash flow statement per maand, jaar en vergelijking', 'Cash flow by month: cash flow statement by month, year and comparison'], ['Kasstroom per maand', 'Cash flow by month']],
    ['inv', ['Invoer (alle invoerregels in lang formaat)', 'Input (all input lines in long format)'], ['Invoer', 'Input']],
    ['cm', ['Toelichtingen', 'Explanations'], ['Toelichtingen', 'Explanations']],
    ['log', ['Logboek', 'Change log'], ['Logboek', 'Change log']]
  ];
  const LONG = { dock: 1, inv: 1, cm: 1, log: 1 }; // altijd één regel per gegeven
  const UNITSEL = { usd: [1, 'USD', 'USD'], k: [1e3, 'k USD', 'k USD'], m: [1e6, 'mln USD', 'USD m'] };
  const xe = () => {
    if (!S.xe) S.xe = { ds: { pl: 1, vres: 1, ga: 1 }, vers: [...new Set([S.ver, A.otherVer()])], unit: 'usd', lay: 'cols' };
    S.xe.vers = B.VERS.map(v => v.id).filter(id => S.xe.vers.includes(id));
    if (S.xe.ds.cash) { delete S.xe.ds.cash; S.xe.ds.bal = 1; S.xe.ds.cf = 1; } // de kasstroom per kwartaal (vóór 5.5) is balans + kasstroom per maand geworden
    return S.xe;
  };
  // W&V-regels (B.pl): [sleutel, naam (opslag), alleen totaal, naam van het template (blijft Engels)]
  // Geconsolideerde W&V (basis TRX): interne fees geëlimineerd; de twee geheugenposten tellen niet mee in de totalen
  const PLL = [['hire', 'Charter hire', 0, 1], ['othr', 'Overige opbrengsten'], ['comm', 'Commissions & brokerage fees external', 0, 1], ['voy', 'Voyage, port & bunker expenses', 0, 1], ['net', 'Net revenue excl. IC fees', 0, 1],
    ...OPX.map(k => [k, A.OPXL[k]]), ['opex', 'Operating expenses excl. fees', 0, 1], ['tr', 'Trading result excl. fees', 0, 1],
    ['ic', 'Geheugenpost: intercompany fees'], ['trg', 'Geheugenpost: trading result incl. fees'],
    ['pers', 'Personeelskosten', 1], ['huis', 'Huisvesting', 1], ['ict', 'ICT en licenties', 1], ['adv', 'Advies en audit', 1], ['reis', 'Reizen', 1], ['ovk', 'Overige kosten', 1], ['ga', 'G&A', 1],
    ['ebitda', 'EBITDA', 1], ['oi', 'Overige bedrijfsopbrengsten', 1], ['da', 'Afschrijvingen', 1], ['ebit', 'EBIT', 1], ['fi', 'Financiële baten', 1], ['fe', 'Rentelasten', 1], ['fx', 'Koersverschillen', 1], ['fin', 'Financieel resultaat', 1], ['ebt', 'Resultaat vóór belasting', 1], ['tax', 'Belastingen', 1], ['nr', 'Netto resultaat', 1]];
  // Scheepsresultaat = de bedragregels van het template; KPI's = de dagen, tarieven, verhoudingen en FTE (in schermvolgorde)
  const VRL = () => A.VROWS.filter(r => r.k && r.u === 'USD');
  const KPL = () => A.VROWS.filter(r => r.k && ['dagen', 'USD/dag', '%', 'fte'].includes(r.u));
  const VUN = { dagen: 'days', 'USD/dag': 'rate', USD: 'usd', '%': 'pct', fte: 'fte', aantal: 'count' };
  const GAL = ['sal', 'soc', 'othp', 'pers', 'huis', 'ict', 'adv', 'reis', 'ovk', 'tot'];
  const ccDims = cc => [cc.ent, (B.entOf(cc.ent) || { naam: '' }).naam, cc.code, cc.naam];
  const kindOf = (ver, m) => (m <= B.amOf(ver) ? 'Actual' : tr(B.KINDN[B.kind(ver)] || ''));
  const yearOf = ver => (B.ver(ver) || {}).jaar || 2027;
  const rowL = (rows, k) => tr((rows.find(r => r.k === k) || { l: k }).l);

  // Reeksen: { d: [dimensies], u: 'usd'|'rate'|'days'|'pct'|'fte', v: [12 of 4], fy, ver, na: [bool], f (getalnotatie, optioneel) }
  function series(id, vers) {
    const out = [];
    if (id === 'pl') vers.forEach(ver => [['all', L('Totaal', 'Total')], ...BIZ.map(b => [b.id, b.naam])].forEach(([f, sl]) => {
      const P = B.pl(ver, f);
      PLL.forEach(([k, l, g, lit]) => { if (g && f !== 'all') return; out.push({ ver, d: [B.vn(ver), sl, k, lit ? l : tr(l)], u: 'usd', v: P[k].slice(), fy: B.sum(P[k]) }); });
    }));
    if (id === 'vres' || id === 'kpi') {
      const rows = id === 'vres' ? VRL() : KPL();
      vers.forEach(ver => VES.forEach(v => {
        if (!B.data[ver].fleet[v.id]) return;
        const c = B.calcV(ver, v.id), na = M12.map(m => !c.inF[m]);
        rows.forEach(r => out.push({ ver, na, d: [B.vn(ver), A.bizName(v.biz), v.id, v.naam, r.k, A.rl(r)], u: VUN[r.u] || 'usd', f: r.pct ? rfmt(r) : r.dec ? nfmt(r.dec) : null, v: M12.map(m => (na[m] ? null : fin(c[r.k][m]))), fy: fin(c.fy[r.k]) }));
      }));
    }
    if (id === 'ga') vers.forEach(ver => CC.forEach(cc => {
      const c = B.calcCC(ver, cc.id);
      GAL.forEach(k => out.push({ ver, d: [B.vn(ver), ...ccDims(cc), k, tr(A.GROWS.find(r => r.k === k && r.u === 'USD').l)], u: 'usd', v: c[k].slice(), fy: c.fy[k] }));
    }));
    if (id === 'fte') vers.forEach(ver => CC.forEach(cc => {
      const c = B.calcCC(ver, cc.id);
      [['fte', L('Totaal', 'Total')], ['own', L('Eigen personeel', 'Employees')], ['ext', L('Inhuur', 'Contractors')]].forEach(([k, l]) => out.push({ ver, d: [B.vn(ver), ...ccDims(cc), k, l], u: 'fte', v: c[k].slice(), fy: c.fy[k] }));
    }));
    if (id === 'afs') vers.forEach(ver => {
      const D = B.data[ver];
      VES.forEach(v => {
        const c = B.calcAfs(ver, v.id);
        if (!D.fleet[v.id] && !B.sum(c.tot)) return;
        ['sch', 'dok', 'nw', 'af', 'tot'].forEach(k => out.push({ ver, d: [B.vn(ver), L('Schepen', 'Vessels'), A.bizName(v.biz), v.id, v.naam, k, rowL(A.AFROWS, k)], u: 'usd', v: c[k].slice(), fy: c.fy[k] }));
      });
      B.oas(ver).forEach(x => {
        const c = B.calcOa(ver, x.id);
        ['cap', 'dep'].forEach(k => out.push({ ver, d: [B.vn(ver), L('Overige activa', 'Other assets'), B.entName(x.ent), x.id, tr(x.naam), k, rowL(A.OAROWS, k)], u: 'usd', v: c[k].slice(), fy: c.fy[k] }));
      });
    });
    return out;
  }
  const CCDIMS = [['Entiteit', 'Entity', 9], ['Naam entiteit', 'Entity name', 22], ['Kostenplaats', 'Cost centre', 12], ['Naam kostenplaats', 'Cost centre name', 20]];
  const DIMS = {
    pl: [['Versie', 'Version', 16], ['Scope', 'Scope', 20], ['Code', 'Code', 9], ['Regel', 'Line', 34]],
    vres: [['Versie', 'Version', 16], ['Business', 'Business', 20], ['Schip-id', 'Vessel ID', 10], ['Schip', 'Vessel', 16], ['Code', 'Code', 10], ['Regel', 'Line', 44]],
    kpi: [['Versie', 'Version', 16], ['Business', 'Business', 20], ['Schip-id', 'Vessel ID', 10], ['Schip', 'Vessel', 16], ['Code', 'Code', 10], ['KPI', 'KPI', 40]],
    ga: [['Versie', 'Version', 16], ...CCDIMS, ['Code', 'Code', 9], ['Regel', 'Line', 26]],
    fte: [['Versie', 'Version', 16], ...CCDIMS, ['Code', 'Code', 9], ['Soort', 'Type', 18]],
    afs: [['Versie', 'Version', 16], ['Groep', 'Group', 14], ['Business of entiteit', 'Business or entity', 24], ['Id', 'ID', 10], ['Schip of activum', 'Vessel or asset', 24], ['Code', 'Code', 9], ['Regel', 'Line', 30]]
  };
  function fmtOf(u, unit) { return u === 'usd' ? (unit === 'm' ? '#,##0.00' : unit === 'k' ? '#,##0.0' : '#,##0') : u === 'pct' || u === 'fte' ? '0.0' : '#,##0'; }
  const uLab = (u, unit) => (u === 'usd' ? L(UNITSEL[unit][1], UNITSEL[unit][2]) : u === 'rate' ? tr('USD/dag') : u === 'days' ? tr('dagen') : u === 'pct' ? '%' : u === 'count' ? tr('aantal') : 'FTE');
  // Tabel per dataset: { name, cols: [{h, w, t: 'txt'|'v'|'int'|'date', f}], rows: [[...]] met row.f = getalnotatie (c.f gaat voor) }
  function dataset(id, o) {
    const vers = o.vers, div = UNITSEL[o.unit][0], sc = (x, u) => (x == null ? null : u === 'usd' ? x / div : x);
    const nm = L(...DS.find(d => d[0] === id)[2]);
    if (id === 'bal' || id === 'cf') return balSet(id, o, nm, x => sc(x, 'usd'));
    if (DIMS[id]) {
      const ss = series(id, vers), dims = DIMS[id].map(([nl, en, w]) => ({ h: L(nl, en), w, t: 'txt' }));
      const rf = s => (s.u === 'usd' ? fmtOf(s.u, o.unit) : s.f || fmtOf(s.u, o.unit));
      if (o.lay === 'cols') {
        const cols = [...dims, { h: L('Eenheid', 'Unit'), w: 10, t: 'txt' }, ...M12.map(m => ({ h: MND[m], w: 12, t: 'v' })), { h: L('Totaal jaar', 'Full year'), w: 14, t: 'v' }];
        const rows = ss.map(s => { const r = [...s.d, uLab(s.u, o.unit), ...s.v.map(x => sc(x, s.u)), sc(s.fy, s.u)]; r.f = rf(s); return r; });
        return { id, name: nm, cols, rows };
      }
      const cols = [...dims, { h: L('Eenheid', 'Unit'), w: 10, t: 'txt' }, { h: L('Jaar', 'Year'), w: 7, t: 'int' }, { h: L('Maand', 'Month'), w: 8, t: 'int' }, { h: L('Periode', 'Period'), w: 10, t: 'date' }, { h: L('Soort', 'Type'), w: 10, t: 'txt' }, { h: L('Waarde', 'Value'), w: 14, t: 'v' }];
      const rows = [];
      ss.forEach(s => s.v.forEach((x, i) => {
        if (s.na && s.na[i]) return;
        const y = yearOf(s.ver), r = [...s.d, uLab(s.u, o.unit), y, i + 1, new Date(Date.UTC(y, i, 1)), kindOf(s.ver, i), sc(x, s.u)];
        r.f = rf(s); rows.push(r);
      }));
      return { id, name: nm, cols, rows };
    }
    if (id === 'dock') {
      // Eén rij per dokregel per maand met dagen of kosten
      const cols = [[L('Versie', 'Version'), 16], [L('Dokregel', 'Drydock line'), 14], ['Business', 20], [L('Schip-id', 'Vessel ID'), 10], [L('Schip', 'Vessel'), 14], [L('Soort dokking', 'Drydock type'), 20], [L('Bron', 'Source'), 20], [L('Jaar', 'Year'), 7, 'int'], [L('Maand', 'Month'), 8, 'int'], [L('Periode', 'Period'), 10, 'date'], [L('Soort', 'Type'), 10], [L('Dagen', 'Days'), 8, 'v', '#,##0'], [L(`Kosten (${UNITSEL[o.unit][1]})`, `Cost (${UNITSEL[o.unit][2]})`), 16, 'v'], [L('Toelichting', 'Explanation'), 34]].map(([h, w, t, f]) => ({ h, w, t: t || 'txt', f }));
      const rows = [];
      vers.forEach(ver => { const y = yearOf(ver); B.docks(ver).forEach(r => { const v = A.ves(r.vid) || { naam: r.vid, biz: '' }; M12.forEach(m => {
        const d = +r.d[m] || 0, c = +r.c[m] || 0;
        if (!d && !c) return;
        const row = [B.vn(ver), r.id, A.bizName(v.biz), r.vid, v.naam, B.dtype(r.type).naam, srcTxt(r.src, ver), y, m + 1, new Date(Date.UTC(y, m, 1)), kindOf(ver, m), d, c / div, r.note ? tr(r.note) : ''];
        row.f = fmtOf('usd', o.unit); rows.push(row);
      }); }); });
      return { id, name: nm, cols, rows };
    }
    if (id === 'inv') {
      const cols = [[L('Versie', 'Version'), 16], [L('Onderdeel', 'Unit'), 22], [L('Object', 'Object'), 26], [L('Sleutel', 'Key'), 20], [L('Regel', 'Line'), 30], [L('Eenheid', 'Unit of measure'), 11], [L('Methode', 'Method'), 16], [L('Jaar', 'Year'), 7, 'int'], [L('Maand', 'Month'), 8, 'int'], [L('Periode', 'Period'), 10, 'date'], [L('Soort', 'Type'), 10], [L('Waarde', 'Value'), 14, 'v']].map(([h, w, t]) => ({ h, w, t: t || 'txt' }));
      const rows = [];
      vers.forEach(ver => { const y = yearOf(ver); A.UNITS.forEach(u => A.unitRows(u.id, ver).forEach(r => {
        const meth = r.r.meth === 'amt' ? tr('Bedrag per maand') : r.r.meth === 'drv' ? 'driver' : '', rl = r.r.lit ? A.rl(r.r) : tr(r.regel);
        M12.forEach(m => { if (r.na[m]) return; const row = [B.vn(ver), u.naam, tr(r.obj), r.key, rl, tr(r.unit), meth, y, m + 1, new Date(Date.UTC(y, m, 1)), kindOf(ver, m), r.vals[m]]; row.f = rfmt(r.r); rows.push(row); });
      })); });
      return { id, name: nm, cols, rows };
    }
    if (id === 'cm') {
      const cols = [[L('Versie', 'Version'), 16], [L('Sleutel', 'Key'), 20], [L('Object', 'Object'), 26], [L('Regel', 'Line'), 26], [L('Toelichting', 'Explanation'), 70], [L('Door', 'By'), 18], [L('Op', 'On'), 13]].map(([h, w]) => ({ h, w, t: 'txt' }));
      const rows = [];
      Object.entries(ST.CM).forEach(([key, cm]) => {
        const ver = key.includes('/') ? key.split('/')[0] : 'FC';
        if (!vers.includes(ver) || !cm || !cm.t) return;
        const base = A.cmBase(key), p = base.split(':'), line = p[0] === 'top' ? p.length > 1 : p.length > 2;
        const meta = A.rowMeta(p[0] === 'cc' ? ['ga', ...p.slice(1)].join(':') : base);
        rows.push([B.vn(ver), base, tr(meta.obj), line ? (meta.r && meta.r.lit ? A.rl(meta.r) : tr(meta.regel)) : L('Toelichting afwijking (totaal)', 'Variance explanation (total)'), tr(cm.t), cm.wie || '', td(cm.op || '')]);
      });
      return { id, name: nm, cols, rows };
    }
    if (id === 'log') {
      const cols = [[L('Tijd', 'Time'), 13], [L('Wie', 'Who'), 18], [L('Versie', 'Version'), 16], [L('Onderdeel', 'Unit'), 22], [L('Object', 'Object'), 22], [L('Regel', 'Line'), 24], [L('Maand', 'Month'), 8], [L('Van', 'From'), 18], [L('Naar', 'To'), 18], [L('Soort', 'Type'), 11], [L('Opmerking', 'Note'), 50]].map(([h, w]) => ({ h, w, t: 'txt' }));
      const rows = ST.LOG.filter(e => vers.includes(e.ver || 'FC')).map(e => [td(e.t), e.wie || '', B.vn(e.ver || 'FC'), e.unit && A.unit(e.unit) ? uName(e.unit) : '', tr(e.obj) || '', tr(e.regel) || '', tr(e.m) || '', A.logV(e.van, e.lg) || '', A.logV(e.naar, e.lg) || '', tr(e.soort) || '', tr(e.note) || '']);
      return { id, name: nm, cols, rows };
    }
    return { id, name: nm, cols: [], rows: [] };
  }
  // Balans en kasstroom per maand (5.5): de regels van het Balance Sheet en het cash flow statement, met hun Engelse namen; zonder kopjes.
  // Maanden als kolommen: begin (alleen balans), jan–dec, jaar (balans: stand 31-12; kasstroom: som, met de beginstand van januari en
  // de eindstand van december), dan de vergelijkingsversie (B.refOf) met haar jaarwaarde en Δ. Rij.act = kolommen van de actualmaanden.
  // Maanden als rijen: begin als rij van december vorig jaar (soort Beginbalans), en per rij de waarde van de vergelijking in dezelfde maand.
  function balSet(id, o, nm, sc) {
    const bs = id === 'bal', lines = (bs ? B.BSL : B.CFL).filter(r => r.t !== 'g'), un = uLab('usd', o.unit), f = fmtOf('usd', o.unit);
    const dims = [['Versie', 'Version', 16], ['Code', 'Code', 10], ['Regel', 'Line', 40]].map(([nl, en, w]) => ({ h: L(nl, en), w, t: 'txt' }));
    const agg = (b, k) => (k === 'opening' ? b.cf[0].opening : k === 'closing' ? b.cf[11].closing : B.sum(b.cf.map(c => c[k])));
    const sets = o.vers.map(ver => {
      const b = B.bal(ver), close = b ? b.bs[11] : B.balClose(ver), c = B.refOf(ver), bc = c !== ver && B.hasBal(c) ? B.bal(c) : null, cc = c !== ver ? B.balClose(c) : null;
      return { ver, b, close, c, bc, cc };
    }).filter(x => (bs ? x.close : x.b));
    const sub = d => (d.a == null || d.b == null ? null : d.a - d.b);
    if (o.lay === 'cols') {
      const cols = [...dims, { h: L('Eenheid', 'Unit'), w: 10, t: 'txt' }, ...(bs ? [{ h: L('Begin (31-12 vorig jaar)', 'Opening (31-12 previous year)'), w: 14, t: 'v' }] : []), ...M12.map(m => ({ h: MND[m], w: 12, t: 'v' })),
        { h: bs ? L('Eind jaar', 'Year end') : L('Totaal jaar', 'Full year'), w: 14, t: 'v' }, { h: L('Vergeleken met', 'Compared with'), w: 16, t: 'txt' }, { h: L('Vergelijking jaar', 'Comparison year'), w: 14, t: 'v' }, { h: L('Δ jaar', 'Δ year'), w: 14, t: 'v' }];
      const m0 = dims.length + 1 + (bs ? 1 : 0), rows = [];
      sets.forEach(({ ver, b, close, c, bc, cc }) => lines.forEach(r => {
        const yv = bs ? close[r.k] : agg(b, r.k), cv = bs ? (cc ? cc[r.k] : null) : bc ? agg(bc, r.k) : null;
        const row = [B.vn(ver), r.k, r.l, un, ...(bs ? [b ? sc(b.open[r.k]) : null] : []), ...M12.map(m => (b ? sc(bs ? b.bs[m][r.k] : b.cf[m][r.k]) : null)), sc(yv), cv == null ? '' : B.vn(c), sc(cv), sc(sub({ a: yv, b: cv }))];
        row.f = f; row.act = b ? M12.filter(m => m <= b.am).map(m => m0 + m) : [];
        rows.push(row);
      }));
      return { id, name: nm, cols, rows };
    }
    const cols = [...dims, { h: L('Eenheid', 'Unit'), w: 10, t: 'txt' }, { h: L('Jaar', 'Year'), w: 7, t: 'int' }, { h: L('Maand', 'Month'), w: 8, t: 'int' }, { h: L('Periode', 'Period'), w: 10, t: 'date' }, { h: L('Soort', 'Type'), w: 14, t: 'txt' },
      { h: L('Waarde', 'Value'), w: 14, t: 'v' }, { h: L('Vergeleken met', 'Compared with'), w: 16, t: 'txt' }, { h: L('Waarde vergelijking', 'Comparison value'), w: 14, t: 'v' }, { h: 'Δ', w: 14, t: 'v' }];
    const rows = [];
    sets.forEach(({ ver, b, close, c, bc, cc }) => {
      const y = yearOf(ver), put = (r, yy, m, soort, a, cv) => { const row = [B.vn(ver), r.k, r.l, un, yy, m + 1, new Date(Date.UTC(yy, m, 1)), soort, sc(a), cv == null ? '' : B.vn(c), sc(cv), sc(sub({ a, b: cv }))]; row.f = f; rows.push(row); };
      lines.forEach(r => {
        if (!b) { put(r, y, 11, kindOf(ver, 11), close[r.k], cc ? cc[r.k] : null); return; } // alleen de eindbalans (Actual 2026)
        if (bs) put(r, y - 1, 11, L('Beginbalans', 'Opening balance'), b.open[r.k], bc ? bc.open[r.k] : null);
        M12.forEach(m => put(r, y, m, kindOf(ver, m), bs ? b.bs[m][r.k] : b.cf[m][r.k], bc ? (bs ? bc.bs[m][r.k] : bc.cf[m][r.k]) : bs && m === 11 && cc ? cc[r.k] : null));
      });
    });
    return { id, name: nm, cols, rows };
  }
  const selDs = o => DS.filter(d => o.ds[d[0]]).map(d => d[0]);
  function plan(o) { return selDs(o).map(id => dataset(id, o)); }
  const expFile = o => fileSafe(`Budgettool export ${o.vers.map(v => B.vn(v)).join(', ')}`) + '.xlsx';
  const COLX = () => [
    [L('Versie', 'Version'), L('Naam van de versie (forecast, budget of actual).', 'Name of the version (forecast, budget or actual).')],
    [L('Scope, Business, Entiteit', 'Scope, Business, Entity'), L('Totaal of business (W&V), business van het schip, rechtspersoon (entiteit) van de kostenplaats of het activum.', 'Total or business (P&L), business of the vessel, legal entity of the cost centre or the asset.')],
    [L('Kostenplaats', 'Cost centre'), L('Code van de kostenplaats binnen de entiteit. Dezelfde code komt in meer entiteiten voor (bijvoorbeeld 0300 Finance & Control), dus filter of koppel op entiteit én kostenplaats.', 'Code of the cost centre within the entity. The same code appears in more than one entity (for example 0300 Finance & Control), so filter or join on entity and cost centre.')],
    [L('Code, Sleutel, Dokregel, Id', 'Code, Key, Drydock line, ID'), L('Vaste technische sleutel van de regel, dokregel of het activum; bij schepen de sleutel uit het vessel-template (bijvoorbeeld CH = Charter hire, TCE, OPEXPD = Operating expenses per day). Handig om op te filteren of te koppelen.', 'Fixed technical key of the line, drydock line or asset; for vessels the key from the vessel template (for example CH = Charter hire, TCE, OPEXPD = Operating expenses per day). Useful to filter on or to join.')],
    [L('Regel, KPI (schepen)', 'Line, KPI (vessels)'), L('Regelnamen van het vessel-template blijven in beide talen Engels, zoals op het scherm Schepen. Trading result = Net revenue total − Total operating expenses; afschrijvingen tellen daar niet in mee.', 'Line names of the vessel template stay in English in both languages, as on the Vessels screen. Trading result = Net revenue total − Total operating expenses; depreciation does not count in it.')],
    [L('Soort dokking, Bron', 'Drydock type, Source'), L('Dokkingen: special survey, intermediate survey, major maintenance of modification, en de versie waarin de dokregel ontstond (uit het budget of nieuw in deze versie).', 'Drydockings: special survey, intermediate survey, major maintenance or modification, and the version in which the drydock line was created (from the budget or new in this version).')],
    [L('Eenheid', 'Unit'), L('Eenheid van de waarden in die rij. De gekozen eenheid geldt alleen voor bedragen; tarieven per dag, dagen, % en FTE blijven in hun eigen eenheid.', 'Unit of the values in that row. The chosen unit only applies to amounts; rates per day, days, % and FTE keep their own unit.')],
    [L('Regel (balans en kasstroom)', 'Line (balance sheet and cash flow)'), L('De regels van het Balance Sheet en het cash flow statement met hun Engelse namen, zoals op het scherm Balans & kasstroom; kopjes zoals Fixed assets staan er niet als aparte rij in. De regel check is TOTAL ASSETS − TOTAL LIABILITIES en hoort 0 te zijn.', 'The lines of the Balance Sheet and the cash flow statement with their English names, as on the Balance sheet & cash flow screen; headings such as Fixed assets are not separate rows. The check line is TOTAL ASSETS − TOTAL LIABILITIES and should be 0.')],
    [L('Begin (31-12 vorig jaar)', 'Opening (31-12 previous year)'), L('Balans per maand: de beginbalans, de stand op 31 december van het vorige jaar.', 'Balance sheet by month: the opening balance, the balance at 31 December of the previous year.')],
    [L('jan … dec', 'Jan … Dec'), L('Waarde per maand (maanden als kolommen); op Balans per maand de stand eind maand. Leeg = schip niet in de vloot, of een verhouding waarvan de deler 0 is. Op Balans per maand en Kasstroom per maand zijn de actualmaanden grijs.', 'Value per month (months as columns); on Balance sheet by month the balance at month end. Empty = vessel not in the fleet, or a ratio whose divisor is 0. On Balance sheet by month and Cash flow by month the actual months are grey.')],
    [L('Totaal jaar, Eind jaar', 'Full year, Year end'), L('Som over het jaar; tarieven en verhoudingen (zoals Hire per day, TCE en Utilization) opnieuw berekend uit de jaartotalen, FTE als gemiddelde, zoals in de tool. Kasstroom: de beginstand kas is die van januari en de eindstand die van december. Balans: Eind jaar is de stand op 31 december.', 'Sum for the year; rates and ratios (such as Hire per day, TCE and Utilization) recalculated from the full-year totals, FTE as an average, as in the tool. Cash flow: the cash opening balance is January’s and the closing balance December’s. Balance sheet: Year end is the balance at 31 December.')],
    [L('Vergeleken met, Vergelijking jaar, Δ jaar', 'Compared with, Comparison year, Δ year'), L('Balans en kasstroom: de vergelijkingsversie van die versie (bij een forecast het budget, bij een budget de actuals van het jaar ervoor), haar jaarwaarde en het verschil. Leeg als de vergelijkingsversie die regel niet heeft: Actual 2026 heeft alleen een eindbalans. In lang formaat: de waarde van de vergelijking in dezelfde maand.', 'Balance sheet and cash flow: the comparison version of that version (for a forecast the budget, for a budget the actuals of the year before), its full-year value and the difference. Empty if the comparison version does not have that line: Actual 2026 only has a closing balance. In long format: the value of the comparison in the same month.')],
    [L('Jaar, Maand, Periode', 'Year, Month, Period'), L('Maanden als rijen (lang formaat): één rij per maand, met de eerste dag als datum. Geschikt voor draaitabellen en Power BI. Bij Balans per maand is de beginbalans de rij van december van het vorige jaar, met soort Beginbalans.', 'Months as rows (long format): one row per month, with the first day as a date. Suitable for pivot tables and Power BI. On Balance sheet by month the opening balance is the row for December of the previous year, with type Opening balance.')],
    [L('Soort', 'Type'), L('Actual (vergrendeld, uit de administratie) of forecast/budget (ingevuld).', 'Actual (locked, from the accounting system) or forecast/budget (entered).')],
    [L('Teken', 'Sign'), L('W&V en Kasstroom per maand: opbrengsten en ontvangsten positief, kosten, investeringen en uitgaven negatief. Balans per maand: activa en passiva positief, zoals het Balance Sheet. Trading result per schip, G&A, Dokkingen en Afschrijvingen: kosten positief, zoals op de invoerschermen.', 'P&L and Cash flow by month: revenue and receipts positive, costs, investments and payments negative. Balance sheet by month: assets and liabilities positive, as on the Balance Sheet. Trading result by vessel, G&A, Drydockings and Depreciation: costs positive, as on the input screens.')]
  ];
  async function buildExport(XLS, o, specs) {
    const wb = new XLS.Workbook(), used = new Set(), t = A.nowStr(), u = A.U();
    wb.creator = 'Budgettool (prototype)'; wb.created = new Date(); wb.title = L('Excel-export', 'Excel export');
    const info = wb.addWorksheet(sheetName('Info', used));
    info.columns = [{ width: 30 }, { width: 70 }, { width: 12 }];
    const put = (r, a, b, c) => { const row = info.getRow(r); row.values = [a, b, c].filter(x => x !== undefined); return row; };
    let r = 1;
    put(r++, L('Budgettool – Excel-export', 'Budgeting tool – Excel export')).getCell(1).font = { bold: true, size: 16 };
    put(r++, L('Fictieve cijfers: alle schepen, mensen en bedragen in dit prototype zijn verzonnen.', 'Fictitious figures: all vessels, people and amounts in this prototype are made up.')).getCell(1).font = { bold: true, color: { argb: CLR.warn } };
    r++;
    const vs = o.vers.map(v => { const x = B.ver(v); return `${x.naam} (${x.soort}, ${x.status.toLowerCase()}, actuals: ${x.act})`; }).join('; ');
    const tt = td(t), mt = /^(\d+ \S+) (\d+:\d+)$/.exec(tt);
    const kv = [[L('Gemaakt op', 'Created on'), mt ? `${mt[1]} 2027, ${mt[2]}` : tt], [L('Door', 'By'), `${u.naam} (${u.rol})`], [L('Versies', 'Versions'), vs], [L('Eenheid', 'Unit'), `${L(UNITSEL[o.unit][1], UNITSEL[o.unit][2])} ${L('(geldt voor bedragen)', '(applies to amounts)')}`],
      [L('Indeling', 'Layout'), o.lay === 'cols' ? L('Maanden als kolommen', 'Months as columns') : L('Maanden als rijen (lang formaat, voor draaitabellen en Power BI)', 'Months as rows (long format, for pivot tables and Power BI)')], [L('Valuta', 'Currency'), 'USD'], [L('Stand', 'As of'), L('14 april 2027, actuals t/m maart', '14 April 2027, actuals to March')]];
    kv.forEach(([a, b]) => { const row = put(r++, a, b); row.getCell(1).font = { bold: true }; row.getCell(2).alignment = { wrapText: true, vertical: 'top' }; });
    r++;
    const hd = (row, n) => { for (let c = 1; c <= n; c++) { const cell = row.getCell(c); cell.font = { bold: true, color: { argb: CLR.white } }; cell.fill = FILL(CLR.head); cell.border = BORDER; } };
    put(r++, L('Datasets', 'Datasets')).getCell(1).font = { bold: true, size: 13 };
    hd(put(r++, L('Tabblad', 'Sheet'), L('Inhoud', 'Contents'), L('Rijen', 'Rows')), 3);
    specs.forEach(s => { const row = put(r++, s.sheet, L(...DS.find(d => d[0] === s.id)[1]) + (LONG[s.id] ? L(' (altijd één rij per gegeven)', ' (always one row per item)') : ''), s.rows.length); for (let c = 1; c <= 3; c++) row.getCell(c).border = BORDER; row.getCell(2).alignment = { wrapText: true, vertical: 'top' }; row.getCell(3).numFmt = '#,##0'; });
    r++;
    put(r++, L('Kolommen', 'Columns')).getCell(1).font = { bold: true, size: 13 };
    hd(put(r++, L('Kolom', 'Column'), L('Betekenis', 'Meaning')), 2);
    COLX().forEach(([a, b]) => { const row = put(r++, a, b); row.getCell(2).alignment = { wrapText: true, vertical: 'top' }; row.getCell(1).border = BORDER; row.getCell(2).border = BORDER; });
    specs.forEach(s => {
      const ws = wb.addWorksheet(s.sheet, { views: [{ state: 'frozen', xSplit: 0, ySplit: 1, activeCell: 'A2' }] });
      ws.columns = s.cols.map(c => ({ width: c.w || 12 }));
      const hr = ws.getRow(1);
      hr.values = s.cols.map(c => c.h);
      hr.eachCell(c => { c.font = { bold: true, color: { argb: CLR.white } }; c.fill = FILL(CLR.head); c.alignment = { vertical: 'middle', wrapText: true }; });
      hr.height = 30;
      s.rows.forEach(rw => {
        const row = ws.addRow(rw);
        s.cols.forEach((c, i) => {
          if (c.t === 'v') row.getCell(i + 1).numFmt = c.f || rw.f || '#,##0';
          else if (c.t === 'int') row.getCell(i + 1).numFmt = '0';
          else if (c.t === 'date') row.getCell(i + 1).numFmt = 'yyyy-mm';
        });
        (rw.act || []).forEach(i => (row.getCell(i + 1).fill = FILL(CLR.act))); // actualmaanden grijs, zoals in de sjablonen per onderdeel
      });
      if (s.cols.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, s.rows.length + 1), column: s.cols.length } };
      ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' };
      ws.headerFooter = { oddFooter: `&L${amp(s.sheet)}&C${amp(L('Fictieve cijfers', 'Fictitious figures'))}&R${L('Pagina &P van &N', 'Page &P of &N')}` };
    });
    return wb;
  }
  function withSheets(specs) { const used = new Set(['info']); specs.forEach(s => (s.sheet = sheetName(s.name, used))); return specs; }

  let ebusy = false;
  ACT.xlexp = async () => {
    const o = xe();
    if (ebusy) return;
    if (!selDs(o).length || !o.vers.length) { A.toast(L('Kies minstens één dataset en één versie.', 'Choose at least one dataset and one version.')); return; }
    ebusy = true;
    const btn = $('#xlexp'); if (btn) btn.setAttribute('aria-busy', 'true');
    try {
      A.toast(L('Excel-bestand wordt gemaakt…', 'Creating the Excel file…'));
      let XLS;
      try { XLS = await lib(); } catch (e) { A.toast(L('De Excel-bibliotheek kon niet worden geladen. Controleer je verbinding en probeer het opnieuw.', 'The Excel library could not be loaded. Check your connection and try again.')); return; }
      const specs = withSheets(plan(o)), wb = await buildExport(XLS, o, specs);
      const res = await A.saveFile(expFile(o), await toBlob(wb));
      A.toast(res.msg);
    } catch (e) {
      A.toast(L('Het Excel-bestand kon niet worden gemaakt.', 'The Excel file could not be created.'));
    } finally { ebusy = false; const b2 = $('#xlexp'); if (b2) b2.removeAttribute('aria-busy'); }
  };
  ACT.xlall = el => { const o = xe(); DS.forEach(d => (o.ds[d[0]] = +el.dataset.v)); A.render(true); };
  CHGH.xl = el => {
    const o = xe(), f = el.dataset.f, v = el.dataset.v;
    if (f === 'ds') o.ds[v] = el.checked ? 1 : 0;
    else if (f === 'ver') o.vers = el.checked ? [...o.vers, v] : o.vers.filter(x => x !== v);
    else if (f === 'unit') o.unit = el.value;
    else if (f === 'lay') o.lay = el.value;
    A.render(true);
  };
  const chk = (f, v, on, label, extra) => H`<label class="chk"><input type="checkbox" data-chg="xl" data-f="${f}" data-v="${v}" data-k="xl" data-m="${f}-${v}" ${on ? raw('checked') : ''}><span>${label}${extra || ''}</span></label>`;
  const rad = (name, f, v, on, label, dis) => H`<label class="chk${dis ? ' dis' : ''}"><input type="radio" name="${name}" value="${v}" data-chg="xl" data-f="${f}" data-k="xl" data-m="${f}-${v}" ${on ? raw('checked') : ''} ${dis ? raw('disabled') : ''}><span>${label}</span></label>`;

  function histCard() {
    const h = (XL().hist || []);
    return H`<section class="card"><h2>${L('Excel per onderdeel: downloaden en uploaden', 'Excel per unit: download and upload')}${A.info('xl.rt')}</h2>
      <p class="sub">${L('Op elk invoerscherm staan ‘Excel downloaden’ en ‘Excel uploaden’ naast de indienknop. De tool blijft leidend: bij het uploaden zie je eerst wat er verandert.', 'Every input screen has ‘Download Excel’ and ‘Upload Excel’ next to the submit button. The tool stays leading: when you upload, you first see what changes.')}</p>
      <p class="xllinks">${[['schepen', L('Schepen', 'Vessels')], ['ga', L('G&A per entiteit', 'G&A by entity')], ['dokken', L('Dokkingen', 'Drydockings')], ['afs', L('Afschrijvingen & activa', 'Depreciation & assets')], ['overig', L('Overige posten', 'Other items')]].map(([r, l], i) => H`${i ? ' · ' : ''}<a href="#${r}">${l}</a>`)}</p>
      <p class="note">${noTpl()} ${L('Vul de kaarten in op het scherm Balans & kasstroom; voor analyse in Excel gebruik je de export Balans per maand en Kasstroom per maand.', 'Fill in the cards on the Balance sheet & cash flow screen; for analysis in Excel use the export Balance sheet by month and Cash flow by month.')}</p>
      <h3 class="xlh3">${L('Laatste uploads', 'Latest uploads')}${A.info('xl.hist')}</h3>
      ${h.length ? H`<div class="scroll"><table class="wrap xlhist"><thead><tr><th class="tl">${L('Wanneer', 'When')}</th><th class="tl">${L('Wie', 'Who')}</th><th class="tl">${L('Onderdeel', 'Unit')}</th><th class="tl">${L('Bestand', 'File')}</th><th>${L('Wijzigingen', 'Changes')}</th><th>${L('Conflicten', 'Conflicts')}</th><th>${L('Genegeerd', 'Ignored')}</th><th>${L('Afgewezen', 'Rejected')}</th><th>${L('Grootboek', 'Ledger')}</th></tr></thead><tbody>
        ${h.map(x => H`<tr><td class="tl">${td(x.t)}</td><td class="tl">${x.wie}</td><td class="tl">${A.unit(x.unit) ? uName(x.unit) : x.unit}<br><span class="note">${B.vn(x.ver)}</span></td><td class="tl xlfn">${x.file}${x.gaps ? H`<br><span class="note xlbad">${L(`dagen tellen niet op bij ${nWord(x.gaps, 'schip', 'schepen')}`, `days do not add up for ${nWord(x.gaps, 'vessel', 'vessels')}`)}</span>` : ''}</td><td>${F.n(x.n)}</td><td>${x.conf ? L(`${x.conf} (${x.confExcel} uit Excel)`, `${x.conf} (${x.confExcel} from Excel)`) : '0'}</td><td>${F.n(x.ign)}</td><td>${F.n(x.rej)}</td><td>${(x.rec || []).length ? H`<a href="#checks" data-tip="${(x.rec || []).slice(0, 8).map(r => `${tr(r.obj)} · ${r.lit ? r.regel : tr(r.regel)} · ${MND[r.m]}: ${F.dn(r.usd)} USD`).join('\n')}">${F.n(x.rec.length)}</a>` : '0'}</td></tr>`)}</tbody></table></div>`
        : H`<p class="note">${L('Nog geen Excel-uploads in deze browser.', 'No Excel uploads in this browser yet.')}</p>`}</section>`;
  }

  V.export = {
    render() {
      const o = xe(), specs = withSheets(plan(o)), tot = specs.reduce((s, x) => s + x.rows.length, 0), none = !specs.length || !o.vers.length;
      const lay = o.lay === 'cols' ? L('maanden als kolommen', 'months as columns') : L('maanden als rijen', 'months as rows');
      return H`<div class="vh"><div><h1>${L('Excel-export', 'Excel export')}${A.info('xl.export')}</h1><p>${L(`Datasets uit de tool in één Excel-bestand, met een tabblad per dataset · ${o.vers.length} ${o.vers.length === 1 ? 'versie' : 'versies'} · ${lay}`, `Datasets from the tool in one Excel file, with a sheet per dataset · ${o.vers.length} ${o.vers.length === 1 ? 'version' : 'versions'} · ${lay}`)}</p></div></div>
        ${A.uitleg(L('Kies wat je wilt hebben, voor welke versies en in welke vorm; je krijgt één Excel-bestand met eerst een Info-tabblad en daarna een tabblad per dataset.', 'Choose what you want, for which versions and in which form; you get one Excel file with an Info sheet first and then a sheet per dataset.'), L('Maanden als rijen (lang formaat) is het handigst voor draaitabellen en Power BI: één rij per maand met jaar, maand, periode (datum) en soort (actual of forecast/budget). Maanden als kolommen lijkt op de rapporten in de tool. Elk tabblad heeft een vaste kopregel en een filter. Schepen volgen het vessel-template: Trading result per schip met alle bedragregels, en de KPI’s (dagen, Utilization, TCE, Hire per day, Operating expenses per day) met de Engelse regelnamen. Wil je cijfers voor één onderdeel invullen in Excel, gebruik dan ‘Excel downloaden’ op het invoerscherm; die bestanden kun je weer uploaden. Alle cijfers zijn fictief.', 'Months as rows (long format) works best for pivot tables and Power BI: one row per month with year, month, period (date) and type (actual or forecast/budget). Months as columns looks like the reports in the tool. Every sheet has a frozen header row and a filter. Vessels follow the vessel template: Trading result by vessel with all amount lines, and the KPIs (days, Utilization, TCE, Hire per day, Operating expenses per day) with the template line names. To fill in figures for one unit in Excel, use ‘Download Excel’ on the input screen; you can upload those files again. All figures are fictitious.'))}
        <div class="xlx">
          <div class="xlcol">
            <section class="card"><div class="figbar"><div><h2>${L('Datasets', 'Datasets')}${A.info('xl.ds')}</h2><p class="sub">${L('Elke dataset wordt een eigen tabblad.', 'Every dataset becomes its own sheet.')}</p></div><div class="acts"><button type="button" class="btn sm" data-act="xlall" data-v="1">${L('Alles', 'All')}</button><button type="button" class="btn sm" data-act="xlall" data-v="0">${L('Niets', 'None')}</button></div></div>
              <div class="xlds">${DS.map(([id, l]) => chk('ds', id, !!o.ds[id], L(...l)))}</div></section>
            <section class="card"><h2>${L('Versies', 'Versions')}</h2><p class="sub">${L('Elke versie komt als eigen rijen in dezelfde tabbladen, met de versienaam in de eerste kolom.', 'Every version appears as its own rows in the same sheets, with the version name in the first column.')}</p>
              <div class="xlds">${B.VERS.map(v => chk('ver', v.id, o.vers.includes(v.id), v.naam, H` <span class="note">${v.soort} · ${v.status.toLowerCase()}</span>`))}</div></section>
            <section class="card"><h2>${L('Weergave', 'Format')}${A.info('xl.lay')}</h2>
              <fieldset class="xlfs"><legend>${L('Eenheid voor bedragen', 'Unit for amounts')}</legend><div class="xlrad">${Object.keys(UNITSEL).map(k => rad('xlunit', 'unit', k, o.unit === k, L(UNITSEL[k][1], UNITSEL[k][2])))}</div></fieldset>
              <fieldset class="xlfs"><legend>${L('Maanden', 'Months')}</legend><div class="xlrad">${rad('xllay', 'lay', 'cols', o.lay === 'cols', L('Als kolommen', 'As columns'))}${rad('xllay', 'lay', 'rows', o.lay === 'rows', L('Als rijen (lang formaat, voor draaitabellen en Power BI)', 'As rows (long format, for pivot tables and Power BI)'))}</div></fieldset>
              <fieldset class="xlfs"><legend>${L('Valuta', 'Currency')}</legend><div class="xlrad">${rad('xlcur', 'cur', 'USD', true, 'USD')}${rad('xlcur', 'cur', 'EUR', false, L('EUR (volgt later)', 'EUR (coming later)'), true)}</div></fieldset>
            </section>
          </div>
          <div class="xlcol">
            <section class="card"><h2>${L('Tabbladen in het bestand', 'Sheets in the file')}${A.info('xl.prev')}</h2><p class="sub xlfn">${none ? L('Kies minstens één dataset en één versie.', 'Choose at least one dataset and one version.') : expFile(o)}</p>
              <ol class="xlprev"><li><span><b>Info</b><span class="note">${L('wat, wanneer, wie, keuzes en uitleg per kolom', 'what, when, who, choices and an explanation per column')}</span></span><span class="num"></span></li>
                ${specs.map(s => H`<li><span><b>${s.sheet}</b><span class="note">${L(...DS.find(d => d[0] === s.id)[1])}${LONG[s.id] ? L(' · altijd één rij per gegeven', ' · always one row per item') : ''}</span></span><span class="num">${L(nWord(s.rows.length, 'rij', 'rijen'), nWord(s.rows.length, 'row', 'rows'))}</span></li>`)}</ol>
              ${specs.some(s => s.id === 'bal' || s.id === 'cf') && o.vers.some(v => !B.hasBal(v)) ? H`<p class="note">${L(`${o.vers.filter(v => !B.hasBal(v)).map(v => B.vn(v)).join(', ')}: alleen de eindbalans, geen balans en kasstroom per maand.`, `${o.vers.filter(v => !B.hasBal(v)).map(v => B.vn(v)).join(', ')}: closing balance only, no monthly balance sheet and cash flow.`)}</p>` : ''}
              <div class="xlgo"><button type="button" class="btn pri" id="xlexp" data-act="xlexp" ${none ? raw('disabled') : ''}>${A.ico('download')}${L('Excel downloaden', 'Download Excel')}</button><span class="note">${L(`${F.n(tot)} rijen in ${specs.length + 1} tabbladen`, `${F.n(tot)} rows in ${specs.length + 1} sheets`)}</span></div></section>
            ${histCard()}
          </div>
        </div>
        ${A.statusbar()}`;
    }
  };

  /* ---------- uitleg ---------- */
  if (A.help) {
    A.help.add({
      'xl.rt': { t: ['Excel downloaden en uploaden', 'Downloading and uploading Excel'], what: ['Per onderdeel download je de invoer als Excel-bestand, vult het offline in en uploadt het weer op hetzelfde invoerscherm. Een business krijgt vooraan een overzicht (per schip Net revenue total, Total operating expenses, Trading result, TCE en de dagencontrole) en daarna een tabblad per schip met alle regels van het vessel-template in schermvolgorde; ook met dertig schepen blijft het één bestand. Een entiteit krijgt een tabblad per kostenplaats, Dokkingen per dokregel de dagen en kosten per maand, Afschrijvingen & activa de tabbladen Schepen en Overige activa. De tool blijft leidend: hij leest alleen de invoer en rekent zelf opnieuw.', 'For each unit you download the input as an Excel file, fill it in offline and upload it again on the same input screen. A business gets an overview first (Net revenue total, Total operating expenses, Trading result, TCE and the days check for each vessel) and then a sheet per vessel with all lines of the vessel template in screen order; even with thirty vessels it stays one file. An entity gets a sheet per cost centre, Drydockings the days and costs per month for each drydock line, Depreciation & assets the sheets Vessels and Other assets. The tool stays leading: it only reads the input and recalculates itself.'], how: ['Berekende regels zijn echte Excel-formules volgens de rekenregels van de tool (sommen, Hire per day × Employed days, C&O fee 2,5% van Gross revenue, verhoudingen opnieuw uit de totalen in de jaarkolom). Charter hire, commissie en C&O fee zijn een formule of een vast bedrag (oranje): typ je een bedrag dat meer dan 0,5 USD van de berekening afwijkt, dan wordt het bij het uploaden een vast bedrag; een formule of een lege cel wist een vast bedrag. De regel Days check (OPEX days − Calendar days) kleurt rood als de dagen niet optellen, en het uploadresultaat meldt het ook. Een verborgen tabblad onthoudt de stand van elke invoercel bij het downloaden. Bij het uploaden vergelijkt de tool per cel die stand, je Excel en de tool nu: wat alleen in Excel veranderd is, wordt een wijziging; is dezelfde cel intussen ook in de tool gewijzigd, dan is het een conflict en kies je zelf (standaard de tool). Actualmaanden en maanden buiten de vloot worden nooit overschreven; de actuals in je bestand worden wel vergeleken met het grootboek (Power BI). Regels uit andere schermen (dokdagen, dokkosten, afschrijvingen, vloot) en kolommen als schip, soort dokking en bron zijn alleen informatie. Toepassen is één stap die je in één keer ongedaan maakt, en elke cel komt in het logboek.', 'Calculated lines are real Excel formulas following the calculation rules of the tool (sums, Hire per day × Employed days, C&O fee 2.5% of Gross revenue, ratios recalculated from the totals in the year column). Charter hire, commissions and the C&O fee are a formula or a fixed amount (orange): if you type an amount that differs from the calculation by more than USD 0.50, it becomes a fixed amount on upload; a formula or an empty cell clears a fixed amount. The Days check line (OPEX days − Calendar days) turns red if the days do not add up, and the upload result reports it too. A hidden sheet remembers the state of every input cell at download. On upload the tool compares that state, your Excel and the tool now for each cell: what changed only in Excel becomes a change; if the same cell has also been changed in the tool since, it is a conflict and you choose (the tool by default). Actual months and months outside the fleet are never overwritten; the actuals in your file are compared with the ledger (Power BI). Lines from other screens (drydock days, drydock costs, depreciation, fleet) and columns such as vessel, type of drydocking and source are for information only. Applying is one step that you undo at once, and every cell goes into the change log.'], good: ['Geen conflicten, geen afgewezen cellen, geen regels die niet in de tool staan, overal een Days check van 0 en geen verschillen met het grootboek boven de drempel.', 'No conflicts, no rejected cells, no lines that are not in the tool, a days check of 0 everywhere and no differences with the ledger above the threshold.'] },
      'xl.export': { t: ['Excel-export', 'Excel export'], what: ['Eén Excel-bestand met de gekozen datasets en versies, met eerst een Info-tabblad (wat, wanneer, wie, keuzes, kolommen).', 'One Excel file with the chosen datasets and versions, starting with an Info sheet (what, when, who, choices, columns).'], how: ['De cijfers komen rechtstreeks uit de rekenkern van de tool, in de taal die je gekozen hebt; regelnamen van het vessel-template blijven Engels. Elk tabblad heeft een vaste, vetgedrukte kopregel, een filter en getalnotaties per eenheid.', 'The figures come straight from the calculation engine of the tool, in the language you chose; line names of the vessel template stay in English. Every sheet has a frozen bold header row, a filter and number formats per unit.'], good: ['Het aantal rijen in Excel is gelijk aan het voorbeeld op dit scherm.', 'The number of rows in Excel equals the preview on this screen.'] },
      'xl.ds': { t: ['Datasets', 'Datasets'], what: ['Welke cijfers in het bestand komen: W&V, Trading result en KPI’s per schip, G&A en FTE per entiteit en kostenplaats, dokkingen per dokregel, afschrijvingen per schip en overige activa, balans en kasstroom per maand, alle invoer, toelichtingen en het logboek.', 'Which figures go into the file: P&L, trading result and KPIs by vessel, G&A and FTE by entity and cost centre, drydockings by drydock line, depreciation by vessel and other assets, balance sheet and cash flow by month, all input, explanations and the change log.'], how: ['Trading result per schip bevat alle bedragregels van het template (van Charter hire en Gross revenue via Voyage related expenses, Net revenue total en Total operating expenses tot Trading result en de variant zonder interne fees); de KPI’s zijn de dagen, Hire per day, TCE, Operating expenses per day, de percentages en FTE. W&V en kasstroom volgen het W&V-teken (kosten en investeringen negatief), de balans toont activa en passiva positief met de actualmaanden grijs; Trading result, G&A, dokkingen en afschrijvingen tonen kosten positief, zoals op de invoerschermen. De W&V-regel Afschrijvingen is het totaal van Afschrijvingen & activa. Dokkingen en invoer zijn altijd lang formaat; invoer in de eenheid van de invoerregel.', 'Trading result by vessel contains all amount lines of the template (from Charter hire and Gross revenue via Voyage related expenses, Net revenue total and Total operating expenses to Trading result and the version without internal fees); the KPIs are the days, Hire per day, TCE, Operating expenses per day, the percentages and FTE. P&L and cash flow follow the P&L sign (costs and investments negative), the balance sheet shows assets and liabilities positive with the actual months in grey; trading result, G&A, drydockings and depreciation show costs as positive, as on the input screens. The P&L line Depreciation is the total of Depreciation & assets. Drydockings and input are always long format; input in the unit of the input line.'], good: ['Alleen wat je nodig hebt: een kleiner bestand is sneller te controleren.', 'Only what you need: a smaller file is quicker to check.'] },
      'xl.lay': { t: ['Eenheid, maanden en valuta', 'Unit, months and currency'], what: ['Eenheid voor bedragen (USD, k USD of mln USD), de indeling van de maanden en de valuta.', 'Unit for amounts (USD, k USD or USD m), the layout of the months and the currency.'], how: ['Maanden als kolommen: één rij per regel met jan … dec en het jaar. Maanden als rijen: één rij per regel per maand, met jaar, maand, periode (datum) en soort, klaar voor een draaitabel of Power BI. Tarieven per dag (zoals Hire per day en TCE), dagen, % en FTE blijven in hun eigen eenheid. EUR volgt later.', 'Months as columns: one row per line with Jan … Dec and the year. Months as rows: one row per line per month, with year, month, period (date) and type, ready for a pivot table or Power BI. Rates per day (such as Hire per day and TCE), days, % and FTE keep their own unit. EUR comes later.'], good: ['Lang formaat voor verdere analyse, kolommen om te lezen of te printen.', 'Long format for further analysis, columns to read or print.'] },
      'xl.prev': { t: ['Tabbladen in het bestand', 'Sheets in the file'], what: ['Voorbeeld van de tabbladen met het aantal rijen per tabblad.', 'Preview of the sheets with the number of rows per sheet.'], how: ['Het aantal rijen volgt je keuzes: versies × regels (× maanden bij lang formaat). Schepen die in een versie niet in de vloot zijn, tellen niet mee; bij Dokkingen telt alleen een maand met dagen of kosten.', 'The number of rows follows your choices: versions × lines (× months in long format). Vessels that are not in the fleet in a version are left out; for Drydockings only a month with days or costs counts.'], good: ['Geen lege tabbladen: kies alleen datasets met gegevens voor de gekozen versies.', 'No empty sheets: only choose datasets with data for the chosen versions.'] },
      'xl.hist': { t: ['Laatste Excel-uploads', 'Latest Excel uploads'], what: ['De laatste twintig uploads in deze browser: wie, welk onderdeel en bestand, hoeveel wijzigingen, conflicten, genegeerde en afgewezen cellen, verschillen met het grootboek, en of de dagen daarna nog ergens niet optellen.', 'The last twenty uploads in this browser: who, which unit and file, how many changes, conflicts, ignored and rejected cells, differences with the ledger, and whether the days still do not add up somewhere afterwards.'], how: ['Elke upload is ook een momentopname (Status & verschillen), met de vaste bedragen, en staat cel voor cel in het logboek; een vast bedrag met de notitie ‘Vast bedrag ingevuld’ of ‘Vast bedrag gewist’. Genegeerd telt ook regels die niet in de tool staan.', 'Every upload is also a snapshot (Status & differences), including the fixed amounts, and is in the change log cell by cell; a fixed amount with the note ‘Fixed amount entered’ or ‘Fixed amount cleared’. Ignored also counts lines that are not in the tool.'], good: ['Weinig genegeerde of afgewezen cellen: het sjabloon wordt goed gebruikt.', 'Few ignored or rejected cells: the template is used well.'] },
      'xl.rec': { t: ['Aansluiting met het grootboek', 'Reconciliation with the ledger'], what: ['Bij een upload vergelijkt de tool de actuals in je bestand en in de tool met het grootboek (Power BI).', 'On upload the tool compares the actuals in your file and in the tool with the ledger (Power BI).'], how: ['Een verschil in een invoercel wordt omgerekend naar USD (bijvoorbeeld Hire per day × Employed days). Verschillen onder de drempel tellen niet mee. Dokkosten en investeringen staan niet in de W&V van het grootboek en worden niet aangesloten; afschrijvingen wel. Actuals worden nooit uit Excel overgenomen.', 'A difference in an input cell is converted to USD (for example Hire per day × Employed days). Differences below the threshold are ignored. Drydock costs and investments are not in the P&L of the ledger and are not reconciled; depreciation is. Actuals are never taken over from Excel.'], good: ['Geen verschillen boven de drempel.', 'No differences above the threshold.'] }
    });
    if (A.help.term) A.help.term({
      driewegvergelijking: { t: ['Driewegvergelijking', 'Three-way comparison'], d: ['Bij een Excel-upload vergelijkt de tool per cel drie waarden: de stand bij het downloaden, het Excel-bestand en de tool nu. Zo zie je wat jij in Excel hebt gewijzigd en wat iemand intussen in de tool heeft gewijzigd (een conflict). Bij een vast bedrag gaat het om de toestand: berekend of een vast bedrag.', 'On an Excel upload the tool compares three values for each cell: the state at download, the Excel file and the tool now. This shows what you changed in Excel and what someone changed in the tool in the meantime (a conflict). For a fixed amount it is about the state: calculated or a fixed amount.'], w: ['export', 'schepen'] }
    });
  }

  // Voor tests en andere bestanden
  A.xls = { download, upload, buildUnit, readMeta, compare, sheets: unitSheets, dataset: (id, o) => dataset(id, Object.assign({ vers: [S.ver], unit: 'usd', lay: 'cols' }, o)), lib, layout: vLayout };
})();
