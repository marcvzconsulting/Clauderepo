/* Budgettool-prototype: kern, schil, start en invoerschermen. Alle namen en cijfers zijn verzonnen. */
'use strict';
window.APP = (() => {
  const B = window.BT, { MND, LAST, M12, sum, VES, CC, BIZ, OPX } = B;
  const I = window.I18N, { L, tr, td, tv } = I;
  I.add({
    'Geplakt uit Excel': 'Pasted from Excel', Ronde: 'Cycle', Herinnering: 'Reminder',
    'Herinnering aan open onderdelen': 'Reminder about open units',
    // planningsmethode (opslag in het Nederlands)
    'Doet niet mee': 'Not taking part', 'Bedrag per maand': 'Amount per month', 'Planningsmethode gewijzigd': 'Planning method changed',
    'Driver (USD per dag)': 'Driver (USD per day)', 'Driver (% van charterhuur)': 'Driver (% of charter hire)',
    'Driver (FTE × loonkosten per FTE)': 'Driver (FTE × salary cost per FTE)', 'Driver (% van salarissen)': 'Driver (% of salaries)',
    Salarissen: 'Salaries', Opex: 'Opex', 'commissie ÷ charterhuur': 'commission ÷ charter hire', 'salarissen ÷ FTE': 'salaries ÷ FTE',
    'sociale lasten ÷ salarissen': 'social charges ÷ salaries', 'Bedrag per maand; per dag = bedrag ÷ kalenderdagen': 'Amount per month; per day = amount ÷ calendar days',
    'waarvan inhuur': 'of which contractors', 'Inhuur en uitzendkrachten, onderdeel van de FTE hierboven': 'Contractors and temporary staff, included in the FTE above',
    'Ronde geopend': 'Cycle opened', Dokking: 'Drydocking', 'Overige posten': 'Other items'
  });
  // Soort momentopname (opgeslagen als sleutel) in de gekozen taal
  const SNAPK = { indiening: ['Indiening', 'Submission'], excel: ['Excel-upload', 'Excel upload'], herstel: ['Herstel', 'Restore'], start: ['Begin van de ronde', 'Start of cycle'], nu: ['Nu', 'Now'] };
  const snapKind = k => L(...(SNAPK[k] || [k, k]));
  // Afwijking t.o.v. de referentie van een versie (forecast: budget; budget: vorig jaar)
  const refW = ref => (ref === 'BU' ? L('budget', 'budget') : B.vn(ref));
  const vsr = (x, ref) => L(`${x} t.o.v. ${refW(ref)}`, `${x} vs ${refW(ref)}`);

  /* ---------- hulpjes ---------- */
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const raw = s => new Raw(s);
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
  const val = v => (v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : esc(v));
  // Ja/nee in een aria-attribuut wordt "true"/"false" (anders zou false leeg worden); verder geldt val()
  const H = (s, ...v) => raw(s.reduce((a, x, i) => a + x + (i < v.length ? (typeof v[i] === 'boolean' && /aria-[a-z]+="$/.test(x) ? String(v[i]) : val(v[i])) : ''), ''));
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MIN = '−';
  const NF = {};
  const nf = d => NF[I.lang + d] || (NF[I.lang + d] = new Intl.NumberFormat(I.loc(), { minimumFractionDigits: d, maximumFractionDigits: d }));
  const F = {
    n(x, d = 0) { const p = 10 ** d, r = Math.round((+x || 0) * p) / p || 0; return nf(d).format(r).replace('-', MIN); },
    k: x => F.n(x / 1000),
    m: (x, u = L(' mln', ' m')) => F.n(x / 1e6, 1) + u,
    p: (x, d = 1) => F.n(x, d) + '%',
    s: (str, x) => (x > 0 ? '+' : '') + str,
    dk: x => F.s(F.k(x), Math.round(x / 1000)),
    dm: x => F.s(F.n(x / 1e6, 1), Math.round(x / 1e5)) + L(' mln', ' m'),
    dp: (x, d = 1) => F.s(F.n(x, d), Math.round(x * 10 ** d)) + '%',
    dpp: x => F.s(F.n(x, 1), Math.round(x * 10)) + ' pp',
    dn: (x, d = 0) => F.s(F.n(x, d), Math.round(x * 10 ** d))
  };
  const cls = (d, eps = 0.5) => (d > eps ? 'pos' : d < -eps ? 'neg' : '');
  const parse = s => {
    let t = String(s).trim().replace(/[\s %]/g, '').replace(/−/g, '-');
    if (t === '' || t === '-' || t === '–') return null;
    if (I.lang === 'en') t = t.replace(/,/g, '');
    else if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) || t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    const n = Number(t);
    return isFinite(n) ? n : null;
  };
  const nowStr = () => '14 apr ' + new Date().toTimeString().slice(0, 5); // opslag in het Nederlands, tonen via td()
  // Deadlines en startdata van rondes staan als ISO-datum (2027-04-23); tonen kort (23 apr) of lang (23 april)
  const MLONG = { nl: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  const dparts = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? [+m[1], +m[2] - 1, +m[3]] : null; };
  const fdate = iso => { const d = dparts(iso); return d ? `${d[2]} ${MND[d[1]]}` : '–'; };
  const fdateL = iso => { const d = dparts(iso); return d ? `${d[2]} ${MLONG[I.lang][d[1]]}` : '–'; };
  const PER = {
    FY: ['Jaar', M12], YTD: ['YTD jan–mrt', [0, 1, 2]], REST: ['Rest apr–dec', [3, 4, 5, 6, 7, 8, 9, 10, 11]],
    Q1: ['Q1', [0, 1, 2]], Q2: ['Q2', [3, 4, 5]], Q3: ['Q3', [6, 7, 8]], Q4: ['Q4', [9, 10, 11]]
  };
  PER.M = ['Laatste maand (mrt)', [LAST]];
  I.add({ 'Laatste maand (mrt)': 'Last month (Mar)', 'Geheugenpost: intercompany fees': 'Memo: intercompany fees', 'Geheugenpost: trading result incl. fees': 'Memo: trading result incl. fees' });
  // versie 6: schepen volgens het template (regelnamen blijven Engels; de uitleg eronder wordt vertaald)
  I.add({
    aantal: 'number', berekend: 'calculated', Bemanning: 'Crew', Verzekeringen: 'Insurance', 'Vast bedrag ingevuld': 'Fixed amount entered', 'Vast bedrag gewist': 'Fixed amount cleared', 'Vaste bedragen gewist': 'Fixed amounts cleared',
    'Fixed employed days met één dag verlaagd': 'Fixed employed days lowered by one day',
    '= Fleet × dagen in de maand': '= Fleet × days in the month',
    '= Operational days + Non-operational days; moet gelijk zijn aan Calendar days': '= Operational days + Non-operational days; must equal Calendar days',
    '= 2,5% (vast percentage) × Gross revenue': '= 2.5% (fixed percentage) × Gross revenue',
    'Komt uit Afschrijvingen & activa': 'Comes from Depreciation & assets',
    'Komt uit Afschrijvingen & activa: bestaande en nieuwe dokkingen': 'Comes from Depreciation & assets: existing and new drydockings',
    'Telt mee in de geconsolideerde W&V, niet in het trading result': 'Counts in the consolidated P&L, not in the trading result',
    '1 = schip in de vloot; 0 = (nog) niet of niet meer': '1 = vessel in the fleet; 0 = not (yet, or no longer)'
  });
  Object.values(PER).forEach(a => { const nl = a[0]; Object.defineProperty(a, 0, { get: () => tr(nl) }); });
  const bizName = id => (BIZ.find(b => b.id === id) || {}).naam || id;
  const ves = id => VES.find(v => v.id === id);
  const TLBL = new Set(B.TL.map(r => r.l)); // regelnamen van het vessel-template: in het logboek letterlijk (Engels) bewaren

  /* ---------- gebruikers, onderdelen, toestand ---------- */
  const USERS = {
    beheer: { id: 'beheer', naam: 'Sanne Visser', rol: 'Beheerder', team: 'Group Control', edit: 'all', approve: true, admin: true },
    tnk: { id: 'tnk', naam: 'Anna de Wit', rol: 'Invuller', team: 'Tankers', edit: ['TNK'] },
    dir: { id: 'dir', naam: 'Joost Mulder', rol: 'Directie', team: 'alleen lezen', edit: [] }
  };
  I.props(Object.values(USERS), 'rol', 'team');
  // Budgethouder per kostenplaats (de invuller is de controller van de entiteit, B.ENT[].wie)
  const CCW = Object.fromEntries(CC.map(c => [c.id, c.own]));
  const ENT = B.ENT, isEnt = id => ENT.some(e => e.id === id), isBiz = id => BIZ.some(b => b.id === id);
  const UNITS = [
    { id: 'TNK', naam: 'Tankers', soort: 'Business', wie: 'Anna de Wit', go: 'schepen' },
    { id: 'OSV', naam: 'Offshore Support', soort: 'Business', wie: 'Pieter Hoekstra', go: 'schepen' },
    { id: 'ERV', naam: 'Emergency Response', soort: 'Business', wie: 'Lotte Smit', go: 'schepen' },
    { id: 'CTV', naam: 'Crew Transfer', soort: 'Business', wie: 'Bas Willemsen', go: 'schepen' },
    ...ENT.map(e => ({ id: e.id, naam: `${e.id} ${e.naam}`, soort: 'Entiteit', wie: e.wie, go: 'ga' })),
    { id: 'dock', naam: 'Dokkingen', soort: 'Groep', wie: 'Erik Bos', go: 'dokken' },
    { id: 'afs', naam: 'Afschrijvingen & activa', soort: 'Groep', wie: 'Thomas de Graaf', go: 'afs' },
    { id: 'top', naam: 'Overige posten', soort: 'Groep', wie: 'Sanne Visser', go: 'overig' },
    { id: 'bal', naam: 'Balans & kasstroom', soort: 'Groep', wie: 'Thomas de Graaf', go: 'bal' }
  ];
  I.add({
    Entiteit: 'Entity', Dokkingen: 'Drydockings', 'Afschrijvingen & activa': 'Depreciation & assets', 'Balans & kasstroom': 'Balance sheet & cash flow',
    // dokkingen, afschrijvingen en overige activa (regelnamen en logboek, opslag in het Nederlands)
    Dokkosten: 'Drydock cost', 'Dokdagen totaal': 'Drydock days total', 'Dokkosten totaal': 'Drydock cost total', 'Komt uit Dokkingen': 'Comes from Drydockings',
    'Soort dokking': 'Type of drydocking', 'Dokregel toegevoegd': 'Drydock line added', 'Dokregel verwijderd': 'Drydock line deleted', 'Dokregel teruggezet': 'Drydock line restored',
    'Afschrijving schip': 'Vessel depreciation', 'Afschrijving bestaande dokkingen': 'Depreciation of existing drydockings', 'Afschrijving nieuwe dokkingen': 'Depreciation of new drydockings',
    'Afboeking restwaarde dokkingen': 'Write-off of residual value of drydockings', 'boekwaarde 1 jan − afschrijving t/m de vervangende dokking': 'book value 1 Jan − depreciation up to the replacing drydocking',
    'schip + bestaande + nieuwe dokkingen + afboeking': 'vessel + existing + new drydockings + write-off', 'Dokkingen van vóór dit jaar; stopt na een vervangende dokking': 'Drydockings from before this year; stops after a replacing drydocking',
    'Boekwaarde bestaande dokkingen 1 jan': 'Book value of existing drydockings 1 Jan', Afschrijvingstermijn: 'Depreciation period', 'Vervangt vorige dokking': 'Replaces previous drydocking',
    'Afschrijving totaal': 'Total depreciation', 'Dokkingen van vóór dit jaar': 'Drydockings from before this year', 'kosten ÷ termijn, na de dokking': 'cost ÷ term, after the drydocking',
    'schip + bestaande + nieuwe dokkingen': 'vessel + existing + new drydockings', Investering: 'Investment', Afschrijving: 'Depreciation', 'Gaat naar de kasstroom': 'Goes to cash flow',
    'Investeringen totaal': 'Investments total', 'Activum toegevoegd': 'Asset added', 'Activum verwijderd': 'Asset deleted', 'Activum teruggezet': 'Asset restored', 'Overige activa': 'Other assets',
    // voorbeeldregels
    'Klasse-eis, niet in het budget': 'Class requirement, not in the budget',
    'ICT-licenties staan ook op 0300 Finance & Control. Graag corrigeren.': 'IT licences are also on 0300 Finance & Control. Please correct.', Ballastwaterinstallatie: 'Ballast water treatment system',
    'Kantoor en inrichting': 'Office and fittings', 'Gebruiksrecht kantoorhuur': 'Right of use, office lease', 'ICT-hardware': 'IT hardware',
    'Software planningssysteem': 'Planning system software', 'Bedrijfsauto’s': 'Company cars', 'Kantoor Crew Services': 'Crew Services office'
  });
  // Kostenplaats met entiteit ("S20 · 0400 ICT") in beide talen
  CC.forEach(c => I.add({ [B.ccName(c.id, 1)]: `${c.ent} · ${c.code} ${I.en(I.nl(c.naam))}` }));
  I.props(UNITS, 'naam', 'soort');
  const unit = id => UNITS.find(u => u.id === id);
  const ST = {
    // Status per onderdeel, per versie: ST.W[versie][onderdeel]. Lezen via A.W(uid, ver).
    W: { FC: {
      TNK: { st: 'open' }, OSV: { st: 'ingediend', t: '12 apr 11:10', wie: 'Pieter Hoekstra' }, ERV: { st: 'goedgekeurd', t: '10 apr 11:30', wie: 'Sanne Visser' }, CTV: { st: 'open' },
      H10: { st: 'goedgekeurd', t: '9 apr 14:00', wie: 'Sanne Visser' },
      S20: { st: 'teruggestuurd', t: '12 apr 15:30', wie: 'Sanne Visser', note: 'ICT-licenties staan ook op 0300 Finance & Control. Graag corrigeren.' },
      C30: { st: 'open' }, P40: { st: 'ingediend', t: '10 apr 10:02', wie: 'Iris Koster' }, dock: { st: 'open' }, afs: { st: 'open' }, top: { st: 'open' }, bal: { st: 'open' }
    }, BU: Object.fromEntries(UNITS.map(u => [u.id, { st: 'goedgekeurd', t: '11 dec 16:20', wie: 'Sanne Visser' }])), PY: {} },
    CM: {
      'v:6201': { t: 'Charter liep eind januari af; tot juni spotinzet tegen een lager tarief en meer idle-dagen in de winter.', wie: 'Pieter Hoekstra', op: '12 apr 10:40' },
      'v:6202': { t: 'Verkoop vervroegd naar eind september (koper akkoord). Boekwinst van 160k staat onder overige bedrijfsopbrengsten.', wie: 'Pieter Hoekstra', op: '12 apr 10:44' },
      'v:6203': { t: 'Dokking schuift van september naar oktober (22 dagen, duurder door staalwerk). Winterseizoen geeft extra idle.', wie: 'Pieter Hoekstra', op: '12 apr 10:49' },
      'v:6204': { t: 'Extra dokking in november (12 dagen, klasse-eis) die niet in het budget zat.', wie: 'Pieter Hoekstra', op: '12 apr 10:55' },
      'v:6102:UNPL': { t: 'Motorschade in februari: 9 dagen off-hire. Verzekering dekt het deel boven het eigen risico.', wie: 'Anna de Wit', op: '13 apr 16:05' }
    },
    LOG: [
      { t: '13 apr 17:42', wie: 'Anna de Wit', unit: 'TNK', obj: 'IJsvogel', regel: 'Hire per day', m: 'jul', van: '24.310', naar: '26.740', soort: 'Invoer', note: 'Nieuw contract vanaf juli; aug–dec op dezelfde manier aangepast' },
      { t: '13 apr 16:05', wie: 'Anna de Wit', unit: 'TNK', obj: 'Poolvos', regel: 'Unplanned non-operational days', m: '', van: '', naar: '', soort: 'Opmerking', note: 'Motorschade in februari: 9 dagen off-hire' },
      { t: '12 apr 15:30', wie: 'Sanne Visser', unit: 'S20', obj: 'S20 Shipmanagement B.V.', regel: 'Status', m: '', van: 'ingediend', naar: 'teruggestuurd', soort: 'Status', note: 'ICT-licenties dubbel geteld met 0300' },
      { t: '12 apr 11:10', wie: 'Pieter Hoekstra', unit: 'OSV', obj: 'Offshore Support', regel: 'Status', m: '', van: 'open', naar: 'ingediend', soort: 'Status', note: '' },
      { t: '12 apr 10:55', wie: 'Pieter Hoekstra', unit: 'OSV', obj: 'Stormvogel', regel: 'Toelichting afwijking', m: '', van: '', naar: '', soort: 'Opmerking', note: 'Extra dokking in november (klasse-eis)' },
      { t: '12 apr 09:30', wie: 'Thomas de Graaf', unit: 'afs', obj: 'Software planningssysteem', regel: 'Investering', m: 'jul', van: '0', naar: '140.000', soort: 'Invoer', note: 'Livegang een maand later (juli); licenties duurder' },
      { t: '11 apr 16:40', wie: 'Erik Bos', unit: 'dock', obj: 'Stormvogel · Intermediate survey', regel: 'Dokregel toegevoegd', m: 'nov', van: '–', naar: '12 dagen · 600.000', soort: 'Invoer', note: 'Klasse-eis, niet in het budget' },
      { t: '11 apr 15:12', wie: 'Ruben Peters', unit: 'S20', obj: 'S20 Shipmanagement B.V.', regel: 'Status', m: '', van: 'open', naar: 'ingediend', soort: 'Status', note: '' },
      { t: '11 apr 14:20', wie: 'Pieter Hoekstra', unit: 'OSV', obj: 'Albatros', regel: 'Regular unemployed days', m: 'okt', van: '2', naar: '3', soort: 'Invoer', note: 'Fixed employed days met één dag verlaagd' },
      { t: '10 apr 11:30', wie: 'Sanne Visser', unit: 'ERV', obj: 'Emergency Response', regel: 'Status', m: '', van: 'ingediend', naar: 'goedgekeurd', soort: 'Status', note: '' },
      { t: '10 apr 10:02', wie: 'Iris Koster', unit: 'P40', obj: 'P40 Crew Services Inc.', regel: 'Status', m: '', van: 'open', naar: 'ingediend', soort: 'Status', note: '' },
      { t: '9 apr 15:20', wie: 'Lotte Smit', unit: 'ERV', obj: 'Emergency Response', regel: 'Status', m: '', van: 'open', naar: 'ingediend', soort: 'Status', note: '' },
      { t: '9 apr 14:00', wie: 'Sanne Visser', unit: 'H10', obj: 'H10 Holding B.V.', regel: 'Status', m: '', van: 'ingediend', naar: 'goedgekeurd', soort: 'Status', note: '' },
      { t: '9 apr 11:20', wie: 'Mark Jansen', unit: 'H10', obj: 'H10 Holding B.V.', regel: 'Status', m: '', van: 'open', naar: 'ingediend', soort: 'Status', note: '' },
      { t: '8 apr 09:05', wie: 'Sanne Visser', unit: '', obj: 'FC1 2027', regel: 'Ronde geopend', m: '', van: '', naar: '', soort: 'Beheer', note: 'Deadline invullers 23 april' },
      { t: '8 apr 09:00', wie: 'Sanne Visser', unit: '', obj: 'FC1 2027', regel: 'Versie aangemaakt', m: '', van: '', naar: '', soort: 'Beheer', note: 'Kopie van Budget 2027; actuals jan–mrt geladen en vergrendeld' }
    ],
    // Gewijzigde cellen in deze ronde (bij de voorbeeldregels in het logboek)
    CHG: Object.fromEntries(['v:6103:HIRE:6', 'v:6103:HIRE:7', 'v:6103:HIRE:8', 'v:6103:HIRE:9', 'v:6103:HIRE:10', 'v:6103:HIRE:11', 'v:6203:UNEMP:9', 'v:6203:EMPF:9'].map(k => ['FC:' + k, 1])), THR: { pct: 10, abs: 100, opex: 5, rec: 1000 }, SCN: [],
    // Momentopnamen per onderdeel (A.snap), tijdstempels (A.stamp), procesgegevens (proces.js) en Excel-historie (excel.js)
    SNAP: [], STAMP: { xls: null }, PROC: {}, XL: {}
  };
  const S = {
    role: 'beheer', ver: 'FC', cmp: 'BU', per: 'FY', uitleg: true, cmpRows: false, biz: 'TNK', vid: '6103', cc: 'S20-0400', route: 'start', afsTab: 'v', afsBiz: 'TNK', balPer: 'Q',
    tbl: {}, saved: null, gctx: null, nextFocus: null,
    vview: 'ov', vtot: false, vq: '', vflag: false, vsort: { k: 'id', d: 1 } // schepen: overzicht of één schip, Totaal, zoeken, sorteren
  };
  const UNDO = [];
  // Afspraken tussen de bestanden: gebruik altijd deze twee in plaats van ST.W of een eigen periodekeuze
  // Een ronde hoort bij een versie (forecast of budget); onderdelen die niet meedoen hebben status 'nvt'
  const inRound = (uid, ver = S.ver) => { const v = B.ver(ver); return !!v && v.kind !== 'ac' && (!v.units || v.units.includes(uid)); };
  const rUnits = (ver = S.ver) => UNITS.filter(u => inRound(u.id, ver));
  // Status van een onderdeel in de ronde van een versie; in een gecombineerde ronde deelt het budget de status van de forecast (B.sid)
  const W = (uid, ver = S.ver) => { const w = ST.W[B.sid(ver)]; return (w && w[uid]) || { st: inRound(uid, ver) ? 'open' : 'nvt' }; };
  const setW = (uid, ver, w) => { const k = B.sid(ver); (ST.W[k] || (ST.W[k] = {}))[uid] = w; };
  const recThr = () => (ST.THR.rec == null ? 1000 : ST.THR.rec); // aansluiting met het grootboek: kleinere verschillen negeren
  // Toelichtingen en opmerkingen per versie; FC1 houdt de sleutels zonder voorvoegsel (die lezen ook de rapporten)
  const cmKey = (key, ver = S.ver) => (ver === 'FC' ? key : `${ver}/${key}`);
  const cmBase = key => String(key).replace(/^[^/]*\//, '');
  const period = () => { const k = PER[S.per] ? S.per : 'FY'; return { k, l: PER[k][0], idx: PER[k][1] }; }; // globale periode
  const U = () => USERS[S.role];

  // Opslag v2: alle versies (vaste en zelf aangemaakte) met hun invoer, status per versie, toelichtingen en logboek.
  // Versie 1 (alleen FC1) wordt bij het laden omgezet.
  const KEY = 'bt-proto-3'; // versie 6: schepen volgens het template (regels uit de Fabric-proef) en de business Crew Transfer; oude opslag wordt niet meer gelezen
  const VMETA = ['id', 'naam', 'kort', 'kind', 'jaar', 'am', 'from', 'basisN', 'st', 'start', 'deadline', 'units', 'seed', 'pair', 'lead', 'ref'];
  function save() {
    try {
      const vers = B.VERS.map(v => Object.fromEntries(VMETA.map(k => [k, v[k]])));
      const data = {};
      B.VERS.forEach(v => { if (v.kind !== 'ac') data[v.id] = B.data[v.id]; });
      localStorage.setItem(KEY, JSON.stringify({ v: 2, vers, data, W: ST.W, CM: ST.CM, LOG: ST.LOG, CHG: ST.CHG, THR: ST.THR, SCN: ST.SCN, SNAP: ST.SNAP, STAMP: ST.STAMP, PROC: ST.PROC, XL: ST.XL, sync: B.LEDGER.synced, actT: B.LEDGER.synced ? B.LEDGER.act : null, role: S.role, uitleg: S.uitleg, ver: S.ver, cmp: S.cmp }));
      S.saved = new Date().toTimeString().slice(0, 5);
    } catch (e) { S.saved = null; }
  }
  function migrate(x) {
    if (!x || x.v !== 1) return x;
    const CHG = {};
    Object.keys(x.CHG || {}).forEach(k => (CHG['FC:' + k] = 1));
    return { ...x, v: 2, data: { FC: x.fc }, W: { FC: x.W || {} }, CHG };
  }
  function load() {
    try {
      const x = migrate(JSON.parse(localStorage.getItem(KEY) || 'null'));
      if (!x || x.v !== 2) return;
      // balans (5.5): opslag zonder balans is van vóór 5.5; de overige activa van de seed bewaren voor hun balansregel en boekwaarde
      const old = {}, seedOa = {};
      Object.values(x.data || {}).forEach(d => { if (d) delete d.cash; }); // de kasprognose per kwartaal van vóór 5.5 vervalt
      Object.keys(x.data || {}).forEach(id => { old[id] = !(x.data[id] || {}).bal; if (B.data[id]) seedOa[id] = JSON.parse(JSON.stringify(B.data[id].oa || {})); });
      (x.vers || []).forEach(m => {
        const v = B.ver(m.id);
        if (v) { if (v.seed) Object.assign(v, { st: m.st, deadline: m.deadline, units: m.units || null }); }
        else if (x.data && x.data[m.id]) B.restoreVer(m, x.data[m.id]);
      });
      Object.keys(x.data || {}).forEach(id => { const v = B.ver(id); if (v && v.seed) Object.assign(B.data[id], x.data[id]); });
      if (x.W) Object.assign(ST.W, x.W);
      ['CM', 'CHG', 'THR', 'STAMP', 'PROC', 'XL'].forEach(k => x[k] && (ST[k] = x[k]));
      if (Array.isArray(x.LOG)) ST.LOG = x.LOG;
      if (Array.isArray(x.SCN)) ST.SCN = x.SCN;
      if (Array.isArray(x.SNAP)) ST.SNAP = x.SNAP;
      if (x.sync) { B.LEDGER.synced = true; if (x.actT) B.LEDGER.act = x.actT; }
      B.VERS.forEach(v => { if (x.data && x.data[v.id]) B.balMigrate(v.id, { old: old[v.id], seedOa: seedOa[v.id], synced: B.LEDGER.synced }); });
      // opslag van vóór 5.5: Balans & kasstroom krijgt de beginopname van de ronde (de balans is dan nog die uit de seed)
      if (ST.SNAP.length && B.hasBal('FC') && inRound('bal', 'FC') && !ST.SNAP.some(s => s.unit === 'bal' && s.ver === 'FC')) {
        ST.SNAP.push({ id: 'seed-s-bal', ver: 'FC', unit: 'bal', t: '8 apr 09:00', wie: 'Sanne Visser', kind: 'start', note: 'Ronde geopend', ...snapData('bal', 'FC') });
        ST.SNAP.sort((a, b) => tkey(b.t) - tkey(a.t));
      }
      if (USERS[x.role]) S.role = x.role;
      S.uitleg = x.uitleg !== false;
      if (B.ver(x.ver)) S.ver = x.ver;
      if (B.ver(x.cmp) && x.cmp !== S.ver) S.cmp = x.cmp;
    } catch (e) { /* geen opslag beschikbaar: begintoestand */ }
  }

  /* ---------- rechten en controles ---------- */
  function lockMsg(uid, ver = S.ver) {
    const v = B.ver(ver), vn = B.vn(ver);
    if (!v) return L('Deze versie bestaat niet meer.', 'This version no longer exists.');
    if (v.kind === 'ac') return L(`Je bekijkt ${vn}: actuals uit de administratie, alleen te lezen.`, `You are viewing ${vn}: actuals from the accounting system, read-only.`);
    if (v.st !== 'open') return L(`Je bekijkt ${vn}. Deze versie is ${v.st} en alleen te lezen.`, `You are viewing ${vn}. This version is ${v.st === 'definitief' ? 'final' : 'closed'} and read-only.`) + (U().admin ? L(' Heropenen kan onder Ronde & goedkeuring.', ' You can reopen it under Cycle & approval.') : '');
    if (!inRound(uid, ver)) return L(`${unit(uid).naam} doet niet mee aan ronde ${vn}.`, `${unit(uid).naam} is not taking part in cycle ${vn}.`);
    const w = W(uid, ver), u = U();
    if (!(u.edit === 'all' || u.edit.includes(uid))) return L(`Alleen lezen: als ${u.rol.toLowerCase()} (${u.team}) kun je ${unit(uid).naam} niet wijzigen.`, `Read-only: as ${u.rol.toLowerCase()} (${u.team}) you cannot change ${unit(uid).naam}.`);
    if (w.st === 'ingediend') return L(`Ingediend op ${td(w.t)} door ${w.wie}. Wijzigen kan weer als de beheerder het onderdeel terugstuurt.`, `Submitted on ${td(w.t)} by ${w.wie}. You can make changes again once the administrator returns the unit.`);
    if (w.st === 'goedgekeurd') return L(`Goedgekeurd op ${td(w.t)}. Dit onderdeel is vergrendeld.`, `Approved on ${td(w.t)}. This unit is locked.`);
    return '';
  }
  const canEdit = (uid, ver = S.ver) => !lockMsg(uid, ver);
  const material = (d, base) => Math.abs(d) > Math.max(ST.THR.pct / 100 * Math.abs(base), ST.THR.abs * 1000);
  const hasText = key => !!(ST.CM[key] && ST.CM[key].t && ST.CM[key].t.trim());

  // Dagen die niet optellen in de open maanden: [{ m, g }] (g > 0 = te veel)
  const vGaps = (c, ver = S.ver) => { const gap = B.daysGap(c), am = B.amOf(ver); return M12.filter(m => m > am && c.inF[m] && gap[m]).map(m => ({ m, g: gap[m] })); };
  const gapTxt = gs => gs.map(x => `${MND[x.m]} (${F.n(Math.abs(x.g))} ${x.g > 0 ? L('te veel', 'too many') : L('te weinig', 'too few')})`).join(', ');
  function checkVessel(vid, ver = S.ver) {
    const ref = B.refOf(ver), am = B.amOf(ver), v = ves(vid), c = B.calcV(ver, vid), b = B.calcV(ref, vid), err = [], warn = [];
    const gs = vGaps(c, ver);
    if (gs.length) err.push({ t: L(`${v.naam}: dagen tellen niet op in ${gapTxt(gs)}; OPEX days moeten gelijk zijn aan Calendar days`, `${v.naam}: days do not add up in ${gapTxt(gs)}; OPEX days must equal Calendar days`), go: 'schepen', vid, kind: 'dagen' });
    const noHire = M12.filter(m => m > am && c.inF[m] && c.EMP[m] > 0 && !(c.HIRE[m] > 0) && !c.ovr.CH[m]);
    if (noHire.length) err.push({ t: L(`${v.naam}: hire per day ontbreekt in ${noHire.map(m => MND[m]).join(', ')}`, `${v.naam}: hire per day missing in ${noHire.map(m => MND[m]).join(', ')}`), go: 'schepen', vid, kind: 'hire' });
    const d = c.fy.tr - b.fy.tr, mat = material(d, b.fy.tr);
    if (mat && !hasText(cmKey('v:' + vid, ver))) err.push({ t: L(`${v.naam}: toelichting ontbreekt bij afwijking van ${F.dk(d)}k op het trading result`, `${v.naam}: explanation missing for a variance of ${F.dk(d)}k on the trading result`), go: 'schepen', vid, kind: 'toel' });
    if (b.fy.opexd && c.fy.opexd > b.fy.opexd * (1 + ST.THR.opex / 100)) warn.push({ t: vsr(L(`${v.naam}: operating expenses per dag ${F.dp((c.fy.opexd / b.fy.opexd - 1) * 100)}`, `${v.naam}: operating expenses per day ${F.dp((c.fy.opexd / b.fy.opexd - 1) * 100)}`), ref), go: 'schepen', vid, kind: 'opex' });
    return { err, warn, d, mat, gs };
  }
  function checkCC(cid, ver = S.ver) {
    const ref = B.refOf(ver), c = B.calcCC(ver, cid), b = B.calcCC(ref, cid), nm = B.ccName(cid), err = [], warn = [];
    const d = b.fy.tot - c.fy.tot, mat = material(d, b.fy.tot);
    if (mat && !hasText(cmKey('cc:' + cid, ver))) err.push({ t: L(`${nm}: toelichting ontbreekt bij afwijking van ${F.dk(d)}k`, `${nm}: explanation missing for a variance of ${F.dk(d)}k`), go: 'ga', cc: cid, kind: 'toel' });
    if (b.fy.gpf && c.fy.gpf > b.fy.gpf * (1 + ST.THR.opex / 100)) warn.push({ t: vsr(`${nm}: G&A per FTE ${F.dp((c.fy.gpf / b.fy.gpf - 1) * 100)}`, ref), go: 'ga', cc: cid, kind: 'opex' });
    return { err, warn, d, mat };
  }
  const dkObj = (r, nl) => `${(ves(r.vid) || {}).naam || r.vid} · ${nl ? I.nl(B.dtype(r.type).naam) : B.dtype(r.type).naam}`;
  // Datakwaliteit: signalen los van de afwijkingsdrempel (lege invoer, FTE en salarissen die niet bij elkaar passen, inhuur).
  // Elk punt heeft dq: 1, zodat Checks ze apart kan tonen; err blokkeert indienen, warn niet.
  function dqUnit(uid, ver = S.ver) {
    const out = { err: [], warn: [] }, v = B.ver(ver);
    if (!v || v.kind === 'ac' || !inRound(uid, ver) || !B.data[ver]) return out;
    const ref = B.refOf(ver), am = B.amOf(ver), open = M12.filter(m => m > am);
    if (!open.length) return out;
    const bu = v.kind === 'bu', lvl = bu ? 'err' : 'warn', LG = bu ? ['Budget leeg', 'Budget empty'] : ['Forecast leeg', 'Forecast empty'];
    const push = (lv, o) => out[lv].push(Object.assign({ dq: 1 }, o));
    const per = idx => (idx.length ? `${MND[idx[0]]}–${MND[idx[idx.length - 1]]}` : '');
    const empty = (cur, rf, idx) => idx.length && Math.abs(sum(cur, idx)) < 0.5 && Math.abs(sum(rf, idx)) >= 0.5;
    if (BIZ.some(b => b.id === uid)) {
      VES.filter(x => x.biz === uid && B.data[ver].fleet[x.id]).forEach(x => {
        const c = B.calcV(ver, x.id), r = B.calcV(ref, x.id), idx = open.filter(m => c.inF[m]);
        if (empty(c.opex, r.opex, idx)) push(lvl, { t: L(`${LG[0]}: ${x.naam} heeft geen opex voor ${per(idx)}`, `${LG[1]}: ${x.naam} has no opex for ${per(idx)}`), go: 'schepen', vid: x.id, kind: 'leeg' });
        else if (empty(c.othr, r.othr, idx)) push('warn', { t: L(`${LG[0]}: ${x.naam} heeft geen overige opbrengsten voor ${per(idx)}`, `${LG[1]}: ${x.naam} has no other revenue for ${per(idx)}`), go: 'schepen', vid: x.id, kind: 'leeg' });
      });
    } else if (isEnt(uid)) B.entCC(uid).forEach(cc => {
      const cid = cc.id, nm = B.ccName(cid), c = B.calcCC(ver, cid), r = B.calcCC(ref, cid), mt = B.methOf(ver, 'ga', cid), base = { go: 'ga', cc: cid };
      if (empty(c.tot, r.tot, open)) push(lvl, { ...base, kind: 'leeg', t: L(`${LG[0]}: ${nm} heeft geen kosten voor ${per(open)}`, `${LG[1]}: ${nm} has no costs for ${per(open)}`) });
      else ['huis', 'ict'].forEach(k => { if (empty(c[k], r[k], open)) push('warn', { ...base, kind: 'leeg', t: L(`${LG[0]}: ${nm} heeft geen ${k === 'huis' ? 'huisvestingskosten' : 'ICT-kosten'} voor ${per(open)}`, `${LG[1]}: ${nm} has no ${k === 'huis' ? 'housing' : 'ICT'} costs for ${per(open)}`) }); });
      const mx = open.find(m => c.ext[m] > c.fte[m] + 1e-9);
      if (mx != null) push('err', { ...base, kind: 'fte', t: L(`${nm}: inhuur (${F.n(c.ext[mx], 1)}) is meer dan het totaal aantal FTE (${F.n(c.fte[mx], 1)}) in ${MND[mx]}`, `${nm}: contractors (${F.n(c.ext[mx], 1)}) exceed the total FTE (${F.n(c.fte[mx], 1)}) in ${MND[mx]}`) });
      const z1 = open.find(m => c.fte[m] > 0 && !(c.sal[m] > 0)), z2 = open.find(m => !(c.fte[m] > 0) && c.sal[m] > 0);
      let jm = null;
      if (mt.sal === 'amt') jm = open.find(m => m > 0 && Math.abs(c.fte[m] - c.fte[m - 1]) >= 0.5 && Math.abs(c.sal[m] - c.sal[m - 1]) < Math.abs(c.fte[m] - c.fte[m - 1]) * c.cpf[m - 1] * 0.25);
      const SF = ['salarissen en FTE passen niet bij elkaar', 'salaries and FTE do not match'];
      if (z1 != null) push('err', { ...base, kind: 'fte', t: L(`${nm}: ${SF[0]}: ${F.n(c.fte[z1], 1)} FTE in ${MND[z1]} maar geen salarissen`, `${nm}: ${SF[1]}: ${F.n(c.fte[z1], 1)} FTE in ${MND[z1]} but no salaries`) });
      else if (z2 != null) push('warn', { ...base, kind: 'fte', t: L(`${nm}: ${SF[0]}: salarissen in ${MND[z2]} maar geen FTE`, `${nm}: ${SF[1]}: salaries in ${MND[z2]} but no FTE`) });
      else if (jm != null) push('warn', { ...base, kind: 'fte', t: L(`${nm}: ${SF[0]}: FTE gaat in ${MND[jm]} van ${F.n(c.fte[jm - 1], 1)} naar ${F.n(c.fte[jm], 1)}, de salarissen (bedrag per maand) blijven vrijwel gelijk`, `${nm}: ${SF[1]}: FTE goes from ${F.n(c.fte[jm - 1], 1)} to ${F.n(c.fte[jm], 1)} in ${MND[jm]}, while salaries (amount per month) stay almost the same`) });
      else {
        const fo = sum(c.fte, open), co = fo ? sum(c.sal, open) / fo : 0, cr = r.fy.cpf;
        if (co && cr && Math.abs(co / cr - 1) > 0.2) push('warn', { ...base, kind: 'fte', t: vsr(L(`${nm}: loonkosten per FTE ${F.dp((co / cr - 1) * 100)} (${F.n(co)} tegen ${F.n(cr)} USD per maand)`, `${nm}: salary cost per FTE ${F.dp((co / cr - 1) * 100)} (${F.n(co)} against ${F.n(cr)} USD per month)`), ref) });
      }
    });
    else if (uid === 'top') {
      const c = B.calcTop(ver), r = B.calcTop(ref);
      [['fe', 'rentelasten', 'interest expense'], ['tax', 'belastingen', 'taxes']].forEach(([k, nl, en]) => { if (empty(c[k], r[k], open)) push('warn', { go: 'overig', kind: 'leeg', t: L(`${LG[0]}: geen ${nl} voor ${per(open)}`, `${LG[1]}: no ${en} for ${per(open)}`) }); });
    } else if (uid === 'dock') {
      const D = B.data[ver];
      B.docks(ver).forEach(r => {
        const fl = D.fleet[r.vid], nm = dkObj(r), base = { go: 'dokken', dk: r.id };
        const out1 = open.find(m => r.d[m] > 0 && (!fl || m < fl[0] || m > fl[1])), big = open.find(m => r.d[m] > B.DIM[m]);
        if (out1 != null) push('err', { ...base, kind: 'dok', t: L(`${nm}: dokdagen in ${MND[out1]}, maar het schip is dan niet in de vloot`, `${nm}: drydock days in ${MND[out1]}, but the vessel is not in the fleet then`) });
        if (big != null) push('err', { ...base, kind: 'dok', t: L(`${nm}: ${F.n(r.d[big])} dokdagen in ${MND[big]}, meer dan de maand telt`, `${nm}: ${F.n(r.d[big])} drydock days in ${MND[big]}, more than the month has`) });
        const dd = sum(r.d), cc = sum(r.c);
        if (r.src === ver && !dd && !cc) push('warn', { ...base, kind: 'leeg', t: L(`${nm}: nieuwe dokregel zonder dagen en kosten`, `${nm}: new drydock line without days and costs`) });
        else if (cc && !dd && r.type !== 'mod') push('warn', { ...base, kind: 'dok', t: L(`${nm}: dokkosten zonder dokdagen`, `${nm}: drydock costs without drydock days`) });
        else if (dd && !cc) push('warn', { ...base, kind: 'dok', t: L(`${nm}: dokdagen zonder kosten`, `${nm}: drydock days without costs`) });
      });
    } else if (uid === 'afs') {
      const D = B.data[ver];
      VES.forEach(x => {
        const fl = D.fleet[x.id], c = B.calcAfs(ver, x.id), r = B.calcAfs(ref, x.id), idx = open.filter(m => fl && m >= fl[0] && m <= fl[1]), base = { go: 'afs', vid: x.id };
        if (idx.length && empty(c.sch, r.sch, idx)) push(lvl, { ...base, kind: 'leeg', t: L(`${LG[0]}: ${x.naam} heeft geen afschrijving voor ${per(idx)}`, `${LG[1]}: ${x.naam} has no depreciation for ${per(idx)}`) });
        const out1 = open.find(m => (c.sch[m] || c.dok[m]) && (!fl || m < fl[0] || m > fl[1]));
        if (out1 != null) push('warn', { ...base, kind: 'afs', t: L(`${x.naam}: afschrijving in ${MND[out1]}, maar het schip is dan niet (meer) in de vloot`, `${x.naam}: depreciation in ${MND[out1]}, but the vessel is not in the fleet then`) });
        const st = c.stop;
        if (st && st.m >= open[0] && st.over) push('warn', { ...base, kind: 'afs', t: L(`${x.naam}: afschrijving bestaande dokkingen t/m ${MND[st.m]} is ${F.n(st.over)} hoger dan de boekwaarde 1 jan (${F.n(c.bv)})`, `${x.naam}: depreciation of existing drydockings up to ${MND[st.m]} is ${F.n(st.over)} higher than the book value at 1 Jan (${F.n(c.bv)})`) });
        else if (st && st.m >= open[0] && !c.bv && sum(c.dok.slice(0, st.m + 1))) push('warn', { ...base, kind: 'afs', t: L(`${x.naam}: ${B.dtype(st.type).naam} in ${MND[st.m]} vervangt de bestaande dokkingen, maar er is geen boekwaarde 1 jan ingevuld; de restwaarde wordt niet afgeboekt`, `${x.naam}: ${B.dtype(st.type).naam} in ${MND[st.m]} replaces the existing drydockings, but no book value at 1 Jan is entered; the residual value is not written off`) });
        const ign = st ? open.filter(m => m >= st.from && c.dokIn[m]) : [];
        if (ign.length) push('warn', { ...base, kind: 'afs', t: L(`${x.naam}: afschrijving bestaande dokkingen ingevuld voor ${per(ign)}, na de vervangende dokking; die telt niet mee`, `${x.naam}: depreciation of existing drydockings entered for ${per(ign)}, after the replacing drydocking; it does not count`) });
      });
      B.oas(ver).forEach(x => { if (x.src === ver && !sum(x.cap) && !sum(x.dep)) push('warn', { go: 'afs', oa: x.id, kind: 'leeg', t: L(`${x.naam}: nieuw activum zonder investering en afschrijving`, `${x.naam}: new asset without investment and depreciation`) }); });
    }
    return out;
  }
  function checkOne(uid, ver) {
    const out = { err: [], warn: [] };
    const add = r => { out.err.push(...r.err); out.warn.push(...r.warn); };
    if (isBiz(uid)) VES.filter(v => v.biz === uid && B.data[ver].fleet[v.id]).forEach(v => add(checkVessel(v.id, ver)));
    else if (isEnt(uid)) B.entCC(uid).forEach(c => add(checkCC(c.id, ver)));
    else if (uid === 'bal' && window.APP && window.APP.checkBal) { const r = window.APP.checkBal(ver); add({ err: r.err, warn: r.warn.concat(r.info.map(x => ({ ...x, info: 1 }))) }); }
    add(dqUnit(uid, ver));
    return out;
  }
  // Controles van een onderdeel; in een gecombineerde ronde ook die van de andere versie (met de versienaam ervoor, ver = waar het speelt)
  function checkUnit(uid, ver = S.ver) {
    if (!inRound(uid, ver) || !B.data[ver]) return { err: [], warn: [] };
    const v = B.ver(ver), pv = v && v.pair && B.ver(v.pair) ? v.pair : null;
    if (!pv) return checkOne(uid, ver);
    const out = { err: [], warn: [] }, tag = (x, id) => ({ ...x, ver: id, t: `${B.vn(id)} · ${x.t}` });
    [B.sid(ver), B.sid(ver) === ver ? pv : ver].forEach(id => { const r = checkOne(uid, id); out.err.push(...r.err.map(x => tag(x, id))); out.warn.push(...r.warn.map(x => tag(x, id))); });
    return out;
  }
  // Afwijking per onderdeel t.o.v. de referentie van de versie (positief = gunstig)
  function unitDelta(uid, ver = S.ver) {
    const ref = B.refOf(ver);
    if (isBiz(uid)) return sum(B.pl(ver, uid).trg) - sum(B.pl(ref, uid).trg); // trading result incl. fees, zoals de business hem invult
    if (isEnt(uid)) return B.entCC(uid).reduce((s, c) => s + B.calcCC(ref, c.id).fy.tot - B.calcCC(ver, c.id).fy.tot, 0);
    if (uid === 'dock') { const t = x => B.docks(x).reduce((a, d) => a + sum(d.c), 0); return t(ref) - t(ver); }
    if (uid === 'afs') { const t = x => sum(B.depTot(x).tot); return t(ref) - t(ver); }
    if (uid === 'bal') { const t = x => (B.balClose(x) || { cash: 0 }).cash; return t(ver) - t(ref); } // kas eind jaar
    const t = x => { const o = B.data[x].top; return sum(o.oi) + sum(o.fi) - sum(o.fe) + sum(o.fx) - sum(o.tax); };
    return t(ver) - t(ref);
  }

  /* ---------- wijzigen, ongedaan maken, logboek ---------- */
  const Z = () => Array(12).fill(0);
  const getP = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
  const setP = (o, p, v) => { const last = p[p.length - 1]; p.slice(0, -1).reduce((a, k) => (a[k] == null ? (a[k] = {}) : a[k]), o)[last] = v; };
  // Wijzigingen in de invoer van een versie (standaard de bekeken versie). c.quiet: wel ongedaan te maken, niet apart gelogd.
  function apply(chs, label, note, ver = S.ver) {
    const D = B.data[ver], grp = [];
    chs.forEach(c => {
      const old = getP(D, c.path);
      if (old === c.v || (typeof old === 'number' && typeof c.v === 'number' && Math.abs(old - c.v) < 1e-9)) return;
      setP(D, c.path, c.v);
      grp.push({ path: c.path, old, v: c.v });
      if (c.quiet) return;
      ST.CHG[[ver, ...c.path].join(':')] = 1;
      ST.LOG.unshift({ t: nowStr(), wie: U().naam, unit: c.unit, obj: I.nl(c.obj), regel: TLBL.has(c.regel) ? c.regel : I.nl(c.regel), m: c.m == null ? '' : I.M.nl[c.m], van: c.van != null ? c.van : c.fmt(old), naar: c.naar != null ? c.naar : c.fmt(c.v), soort: 'Invoer', note: I.nl(c.note || note || ''), ver, lg: I.lang });
    });
    if (!grp.length) return false;
    UNDO.push({ label, ch: grp, ver });
    if (UNDO.length > 60) UNDO.shift();
    changed();
    return true;
  }
  function undo() {
    const g = UNDO.pop();
    if (!g) { toast(L('Er is niets om ongedaan te maken', 'There is nothing to undo')); return; }
    const gv = B.data[g.ver] ? g.ver : null;
    if (!gv) { toast(L('Deze versie bestaat niet meer; niets ongedaan gemaakt', 'This version no longer exists; nothing undone')); return; }
    g.ch.slice().reverse().forEach(c => setP(B.data[gv], c.path, c.old));
    ST.LOG.unshift({ t: nowStr(), wie: U().naam, unit: '', obj: '', regel: g.label, m: '', van: '', naar: '', soort: 'Invoer', note: 'Ongedaan gemaakt', ver: gv, lg: I.lang });
    toast(L('Ongedaan gemaakt: ', 'Undone: ') + g.label + (gv !== S.ver ? ` (${B.vn(gv)})` : ''));
    changed();
  }
  function logEvt(e) {
    const x = Object.assign({ t: nowStr(), wie: U().naam, unit: '', obj: '', regel: '', m: '', van: '', naar: '', soort: 'Beheer', note: '', ver: S.ver, lg: I.lang }, e);
    ['obj', 'regel', 'm', 'van', 'naar', 'note'].forEach(k => { if (!(k === 'regel' && TLBL.has(x[k]))) x[k] = I.nl(x[k]); });
    ST.LOG.unshift(x);
  }
  /* ---------- invoer per onderdeel: rijen, momentopnamen, verschillen ---------- */
  // Alle invoerregels van een onderdeel in een versie, in de volgorde van het invoerscherm (met de planningsmethode van dat moment).
  // Rij: { key ('v:6101:rate'), path, kind ('v' | 'cc' | 'top' | 'dk' | 'afs' | 'oa'), sid (schip, kostenplaats, dokregel of activum), obj (naam, opslag NL),
  //        r (regeldefinitie: k, l, u, dec ...), regel (NL), unit, vals[12], act[12], na[12], ed[12], rm (bij dokregels en activa: de regelgegevens) }
  // Een entiteit heeft de regels van al haar kostenplaatsen; Dokkingen per dokregel twee rijen (dagen, kosten);
  // Afschrijvingen & activa per schip (schip, bestaande dokkingen) en per overig activum (investering, afschrijving).
  const inFl = (D, vid) => m => { const f = D.fleet[vid]; return !!f && m >= f[0] && m <= f[1]; };
  const RMK = { dk: ['vid', 'type', 'src', 'note'], oa: ['naam', 'ent', 'src'] };
  function unitRows(uid, ver = S.ver) {
    const D = B.data[ver], am = B.amOf(ver), ed = !!D && canEdit(uid, ver), out = [];
    if (!D) return out;
    const mk = (kind, sid, obj, r, path, inF, rm) => {
      const arr = getP(D, path) || [];
      out.push({ key: path.join(':'), path, kind, sid, obj, r, regel: r.l, unit: r.u, vals: M12.map(m => +(arr[m] || 0)), act: M12.map(m => m <= am), na: M12.map(m => !inF(m)), ed: M12.map(m => ed && m > am && inF(m)), rm });
    };
    const meta = (g, x) => Object.fromEntries(RMK[g].map(k => [k, x[k]]));
    if (isBiz(uid)) VES.filter(v => v.biz === uid && D.fleet[v.id]).forEach(v => { const c = B.calcV(ver, v.id); mRows('v', v.id, VROWS, ver).filter(r => r.in).forEach(r => mk('v', v.id, v.naam, r, ['v', v.id, r.k], m => !!c.inF[m])); });
    else if (isEnt(uid)) B.entCC(uid).forEach(cc => mRows('cc', cc.id, GROWS, ver).filter(r => r.in).forEach(r => mk('cc', cc.id, B.ccName(cc.id, 1), r, ['ga', cc.id, r.k], () => true)));
    else if (uid === 'top') TROWS.filter(r => r.in).forEach(r => mk('top', 'top', 'Overige posten', r, ['top', r.k], () => true));
    else if (uid === 'dock') B.docks(ver).forEach(d => DKROWS.forEach(r => mk('dk', d.id, dkObj(d, 1), r, ['dk', d.id, r.k], inFl(D, d.vid), meta('dk', d))));
    else if (uid === 'afs') {
      // na een vervangende dokking is de afschrijving van de bestaande dokkingen geen invoer meer (de tool zet hem op 0)
      VES.filter(v => D.fleet[v.id] || sum(B.calcAfs(ver, v.id).tot)).forEach(v => { const st = B.calcAfs(ver, v.id).stop; AFROWS.filter(r => r.in).forEach(r => { mk('afs', v.id, v.naam, r, ['afs', v.id, r.k], inFl(D, v.id)); if (r.k === 'dok' && st) for (let m = st.from; m < 12; m++) out[out.length - 1].ed[m] = false; }); });
      B.oas(ver).forEach(x => OAROWS.forEach(r => mk('oa', x.id, x.naam, r, ['oa', x.id, r.k], () => true, meta('oa', x))));
    } else if (uid === 'bal' && D.bal && D.bal.open) {
      // invoer per maand (kaarten 2, 3, 5, 6) en de standen van het werkkapitaal (kaart 4: null = berekend)
      B.FLOWK.forEach(k => mk('bal', 'bal', 'Balans & kasstroom', BALROW[k], ['bal', k], () => true));
      B.WCK.forEach(k => {
        const a = (D.bal.wc || {})[k] || [], path = ['bal', 'wc', k];
        out.push({ key: path.join(':'), path, kind: 'bal', sid: 'bal', obj: 'Balans & kasstroom', r: BALROW['wc:' + k], regel: BALROW['wc:' + k].l, unit: 'USD', ov: 1, vals: M12.map(m => (a[m] == null || a[m] === '' ? null : +a[m])), act: M12.map(m => m <= am), na: M12.map(() => false), ed: M12.map(m => ed && m > am) });
      });
    }
    return out;
  }
  // Regels van Balans & kasstroom (invoer); de regelnamen van het werkkapitaal zijn de Engelse balansregels. st = stand (jaar = december)
  const BALROW = {
    capex: { k: 'capex', l: 'Nieuwbouw en overige vlootinvesteringen', u: 'USD' }, repay: { k: 'repay', l: 'Aflossing', u: 'USD' }, loan: { k: 'loan', l: 'Nieuwe leningen', u: 'USD' },
    div: { k: 'div', l: 'Dividend', u: 'USD' }, eqo: { k: 'eqo', l: 'Overige mutaties eigen vermogen', u: 'USD', neg: 1 }, restr: { k: 'restr', l: 'Niet vrij beschikbare kas', u: 'USD', st: 1 }, cont: { k: 'cont', l: 'Contingency reserve', u: 'USD', st: 1 }
  };
  B.WCK.forEach(k => { BALROW['wc:' + k] = { k, l: (B.BSL.find(r => r.k === k) || {}).l || k, u: 'USD', lit: 1, ov: 1 }; });
  // Gegevens van een dokregel of activum, ook als hij in de bekeken versie niet (meer) bestaat
  function listMeta(g, id) {
    const hit = [S.ver, ...B.VERS.map(v => v.id)].map(v => ((B.data[v] || {})[g] || {})[id]).find(Boolean);
    if (hit) return hit;
    const sn = ST.SNAP.find(x => x.rm && x.rm[`${g}:${id}`]);
    return sn ? sn.rm[`${g}:${id}`] : null;
  }
  // Regelgegevens bij een sleutel, ook als de regel in de huidige planningsmethode niet meer bestaat
  function rowMeta(key) {
    const p = key.split(':'), kind = p[0] === 'ga' ? 'cc' : p[0];
    if (kind === 'v' && p[2] === 'ov') { const r = VROW[p[3]] || { k: p[3], l: p[3], u: 'USD' }; return { kind, sid: p[1], obj: (ves(p[1]) || {}).naam || p[1], regel: r.l, r, path: ['v', p[1], 'ov', p[3]], ov: 1 }; }
    if (kind === 'sale') { const x = listMeta('sale', p[1]), k = p[2] || 'naam', regel = SCREG[k] || k; return { kind, sid: p[1], obj: x ? (ves(x.vid) || {}).naam || x.vid : p[1], regel, r: { k, l: regel, u: k === 'm' ? '' : 'USD' }, path: ['sale', p[1], k] }; }
    if (kind === 'bal') { const wc = p[1] === 'wc', r = BALROW[wc ? 'wc:' + p[2] : p[1]] || { k: p[p.length - 1], l: p[p.length - 1], u: 'USD' }; return { kind, sid: 'bal', obj: 'Balans & kasstroom', regel: r.l, r, path: p.slice(), ...(wc ? { ov: 1 } : {}) }; }
    const sid = kind === 'top' ? 'top' : p[1], k = kind === 'top' ? p[1] : p[2];
    const rows = { v: VROWS, cc: GROWS, top: TROWS, dk: DKROWS, afs: AFROWS, oa: OAROWS }[kind] || [];
    let r = rows.find(x => x.k === k);
    if (!r && MDEF[kind]) { const d = Object.values(MDEF[kind]).find(x => x.amtK === k); if (d) r = { k, l: d.l, u: 'USD', amt: 1 }; }
    if (!r && kind === 'dk' && k === 'type') r = { k, l: 'Soort dokking', u: '' };
    r = r || { k, l: k, u: '' };
    let obj = 'Overige posten';
    if (kind === 'v' || kind === 'afs') obj = (ves(sid) || {}).naam || sid;
    else if (kind === 'cc') obj = B.ccName(sid, 1);
    else if (kind === 'dk') { const x = listMeta('dk', sid); obj = x ? dkObj(x, 1) : sid; }
    else if (kind === 'oa') { const x = listMeta('oa', sid); obj = x ? x.naam : sid; }
    return { kind, sid, obj, regel: r.l, r, path: kind === 'top' ? ['top', k] : [p[0], sid, k] };
  }
  const methFor = (uid, ver) => {
    const M = (B.data[ver] || {}).meth || { v: {}, ga: {} }, o = {};
    if (isBiz(uid)) VES.filter(v => v.biz === uid).forEach(v => { if (M.v && M.v[v.id]) o['v:' + v.id] = { ...M.v[v.id] }; });
    else if (isEnt(uid)) B.entCC(uid).forEach(c => { if (M.ga && M.ga[c.id]) o['ga:' + c.id] = { ...M.ga[c.id] }; });
    return o;
  };
  // Momentopname-gegevens: d = waarden per regel, mt = planningsmethode, rm = gegevens van dokregels en activa (soort, schip, naam ...)
  const snapData = (uid, ver) => {
    const d = {}, rm = {};
    unitRows(uid, ver).forEach(r => { d[r.key] = r.vals.slice(); if (r.rm) rm[`${r.kind}:${r.sid}`] = { ...r.rm }; });
    // vaste bedragen (charter hire, commissie, C&O fee): sleutel 'v:<schip>:ov:<regel>', null = berekend
    const D = B.data[ver];
    if (D && isBiz(uid)) VES.filter(v => v.biz === uid && D.fleet[v.id]).forEach(v => {
      const ov = ((D.v || {})[v.id] || {}).ov || {};
      B.TOV.forEach(K => { const a = ov[K]; if (a && M12.some(m => a[m] != null && a[m] !== '')) d[`v:${v.id}:ov:${K}`] = M12.map(m => (a[m] == null || a[m] === '' ? null : +a[m])); });
    });
    const o = { d, mt: methFor(uid, ver), rm };
    if (uid === 'afs' && D) o.sc = scData(ver);
    if (uid === 'bal' && D && D.bal) {
      o.sc = { 'bal:min': +D.bal.min || 0 };
      Object.entries(D.sale || {}).forEach(([id, x]) => {
        if (!x) return;
        rm[`sale:${id}`] = { vid: x.vid, m: +x.m, opbr: +x.opbr || 0, kost: +x.kost || 0, afl: +x.afl || 0, src: x.src };
        SALEK.forEach(k => (o.sc[`sale:${id}:${k}`] = k === 'm' ? +x.m : +x[k] || 0));
      });
    }
    return o;
  };
  const SALEK = ['m', 'opbr', 'kost', 'afl'];
  // Instellingen van Afschrijvingen & activa in een momentopname (sc): boekwaarde bestaande dokkingen per schip ('afs:<schip>:bv')
  // en per soort dokking de termijn ('dset:<soort>:mnd') en of hij de vorige dokking vervangt ('dset:<soort>:repl', 1/0)
  function scData(ver) {
    const D = B.data[ver], o = {};
    VES.filter(v => D.fleet[v.id] || sum(B.calcAfs(ver, v.id).tot)).forEach(v => (o[`afs:${v.id}:bv`] = +((D.afs || {})[v.id] || {}).bv || 0));
    B.DTYPE.forEach(t => { const x = B.dterm(ver, t.id); o[`dset:${t.id}:mnd`] = +x.mnd; o[`dset:${t.id}:repl`] = x.repl ? 1 : 0; });
    return o;
  }
  // Een instelling als tekstregel: objectnaam, regel (opslag NL) en de waarde als tekst
  const SCREG = { bv: 'Boekwaarde bestaande dokkingen 1 jan', mnd: 'Afschrijvingstermijn', repl: 'Vervangt vorige dokking',
    min: 'Minimale liquiditeit', m: 'Verkoopmaand', opbr: 'Opbrengst', kost: 'Commissie en kosten', afl: 'Aflossing bij verkoop' };
  const scMeta = key => {
    const [g, id, k] = key.split(':'), regel = SCREG[k] || k;
    if (g === 'bal') return { kind: 'bal', sid: 'bal', obj: 'Balans & kasstroom', regel: SCREG[id] || id, r: { k: id, l: SCREG[id] || id, u: 'USD' }, path: ['bal', id] };
    if (g === 'sale') return rowMeta(key);
    return { kind: g, sid: id, obj: g === 'afs' ? (ves(id) || {}).naam || id : B.dtype(id).naam, regel, r: { k, l: regel, u: '' }, path: [g, id, k] };
  };
  const scTxt = (key, v) => { const k = key.split(':').pop(); return v == null ? '–' : k === 'm' ? I.M.nl[+v] || '–' : SCNUM.includes(k) ? F.n(+v || 0) : k === 'mnd' ? `${v} maanden` : v ? 'ja' : 'nee'; };
  const SCNUM = ['bv', 'min', 'opbr', 'kost', 'afl'];
  // Korte omschrijving van een verkoop (opslag in het Nederlands): schip · maand · opbrengst
  const saleDesc = x => `${(ves(x.vid) || {}).naam || x.vid} · ${I.M.nl[+x.m] || ''} · ${F.n(+x.opbr || 0)}`;
  // Wijziging om een instelling terug te zetten (voor herstel); null als hij al gelijk is
  function scChange(ver, key, v, uid) {
    const D = B.data[ver], m = scMeta(key), k = m.r.k;
    if (m.kind === 'bal') { const cur = +((D.bal || {})[k]) || 0; return cur === +v ? null : { path: ['bal', k], v: +v || 0, unit: uid, obj: m.obj, regel: m.regel, m: null, fmt: n => F.n(+n || 0) }; }
    if (m.kind === 'sale') {
      const x = (D.sale || {})[m.sid]; // een verkoop die nu niet bestaat komt als geheel terug (rm)
      if (!x || (k === 'm' ? +x.m : +x[k] || 0) === +v) return null;
      return k === 'm' ? { path: ['sale', m.sid, 'm'], v: +v, unit: uid, obj: m.obj, regel: m.regel, m: +v, van: scTxt(key, +x.m), naar: scTxt(key, +v) }
        : { path: ['sale', m.sid, k], v: +v || 0, unit: uid, obj: m.obj, regel: m.regel, m: +x.m, fmt: n => F.n(+n || 0) };
    }
    if (k === 'bv') { const cur = +((D.afs || {})[m.sid] || {}).bv || 0; return cur === +v ? null : { path: ['afs', m.sid, 'bv'], v: Math.round(+v || 0), unit: uid, obj: m.obj, regel: m.regel, m: null, fmt: n => F.n(+n || 0) }; }
    const x = B.dterm(ver, m.sid), cur = k === 'mnd' ? +x.mnd : x.repl ? 1 : 0;
    if (cur === +v) return null;
    return { path: ['dset', m.sid, k], v: k === 'mnd' ? +v : !!v, unit: uid, obj: m.obj, regel: m.regel, m: null, van: scTxt(key, cur), naar: scTxt(key, +v) };
  }
  const tkey = t => { const m = /^(\d+) (\w+) (\d+):(\d+)/.exec(t || ''); return m ? (I.M.nl.indexOf(m[2]) * 31 + +m[1]) * 1440 + +m[3] * 60 + +m[4] : 0; };
  let SNO = 0;
  // Momentopnamen: bij indienen ('indiening'), Excel-upload ('excel'), herstel ('herstel') en bij het openen van de ronde ('start').
  // ST.SNAP, nieuwste eerst: { id, ver, unit, t, wie, kind, note, d: {sleutel: [12] of dokking}, mt: {planningsmethode} }
  const snap = {
    take(uid, ver = S.ver, kind = 'indiening', note = '', extra) {
      const x = Object.assign({ id: 's' + Date.now().toString(36) + (SNO++), ver, unit: uid, t: nowStr(), wie: U().naam, kind, note: I.nl(note || '') }, snapData(uid, ver), extra || {});
      ST.SNAP.unshift(x);
      const mine = ST.SNAP.filter(s => s.unit === uid && s.ver === ver);
      if (mine.length > 15) { const drop = mine.filter(s => s.kind !== 'start').pop(); if (drop) ST.SNAP.splice(ST.SNAP.indexOf(drop), 1); }
      if (ST.SNAP.length > 200) ST.SNAP.length = 200;
      return x;
    },
    list: (uid, ver = S.ver) => ST.SNAP.filter(s => s.unit === uid && s.ver === ver),
    get: id => ST.SNAP.find(s => s.id === id),
    // De huidige invoer als momentopname (niet opgeslagen)
    cur: (uid, ver = S.ver) => Object.assign({ id: 'cur', ver, unit: uid, t: nowStr(), wie: U().naam, kind: 'nu', note: '' }, snapData(uid, ver)),
    // Verschillen van a naar b (momentopnamen of snap.cur): per cel { key, kind, sid, obj, regel, r, m, old, nu, d } (dokking: m = null)
    diff(a, b) {
      const out = [], keys = [...new Set([...Object.keys(a.d || {}), ...Object.keys(b.d || {})])];
      keys.forEach(key => {
        const meta = rowMeta(key), x = (a.d || {})[key], y = (b.d || {})[key];
        if (!Array.isArray(x || []) || !Array.isArray(y || [])) return; // oude vorm (versie 4.0)
        const nv = (arr, m) => (!arr ? null : meta.ov ? (arr[m] == null ? null : +arr[m]) : +arr[m] || 0);
        for (const m of M12) {
          const o = nv(x, m), n = nv(y, m);
          if (o === n || (o != null && n != null && Math.abs(o - n) < 1e-9)) continue;
          if (!meta.ov && (o == null || n == null) && !(o || n)) continue; // regel ontbreekt aan één kant en is 0
          out.push({ key, ...meta, m, old: o, nu: n, d: (n || 0) - (o || 0) });
        }
      });
      // dokregels en activa: toegevoegd, verwijderd of andere soort dokking; één regel met m = null en tekst (txt: 1), vóór de bedragen
      const head = [];
      Object.keys({ ...(a.rm || {}), ...(b.rm || {}) }).forEach(k => {
        const x = (a.rm || {})[k], y = (b.rm || {})[k], g = k.split(':')[0], meta = rowMeta(k + ':' + (g === 'dk' ? 'type' : 'naam'));
        const desc = r => (g === 'dk' ? `${I.nl(B.dtype(r.type).naam)}${r.note ? ' · ' + r.note : ''}` : g === 'sale' ? saleDesc(r) : `${r.naam} · ${r.ent}`);
        const RG = { dk: ['Dokregel toegevoegd', 'Dokregel verwijderd'], oa: ['Activum toegevoegd', 'Activum verwijderd'], sale: ['Verkoop toegevoegd', 'Verkoop verwijderd'] }[g] || ['Toegevoegd', 'Verwijderd'];
        if (x && y && g === 'dk' && x.type !== y.type) head.push({ key: k + ':type', ...meta, m: null, old: I.nl(B.dtype(x.type).naam), nu: I.nl(B.dtype(y.type).naam), d: 0, txt: 1 });
        else if (!x && y && a.rm) head.push({ key: k + ':add', ...meta, regel: RG[0], m: null, old: '–', nu: desc(y), d: 0, txt: 1 });
        else if (x && !y && b.rm) head.push({ key: k + ':del', ...meta, regel: RG[1], m: null, old: desc(x), nu: '–', d: 0, txt: 1 });
      });
      // instellingen (boekwaarde, termijn, vervanging): alleen als beide momentopnamen ze hebben (vanaf versie 5.4)
      if (a.sc && b.sc) Object.keys({ ...a.sc, ...b.sc }).forEach(key => {
        const x = a.sc[key], y = b.sc[key];
        if (x === y || x == null || y == null) return;
        head.push({ key, ...scMeta(key), m: null, old: scTxt(key, x), nu: scTxt(key, y), d: 0, txt: 1, sc: 1 });
      });
      return head.concat(out);
    },
    // Een momentopname terugzetten via apply (één stap ongedaan te maken, gelogd); actualmaanden en vergrendelde cellen blijven staan
    restore(id) {
      const s = snap.get(id);
      if (!s) return 0;
      const lock = lockMsg(s.unit, s.ver);
      if (lock) { toast(lock); return 0; }
      const D = B.data[s.ver], am = B.amOf(s.ver), ch = [];
      Object.entries(s.mt || {}).concat(Object.keys(methFor(s.unit, s.ver)).filter(k => !(s.mt || {})[k]).map(k => [k, undefined])).forEach(([k, mt]) => {
        const [g, oid] = k.split(':'), cur = getP(D, ['meth', g, oid]);
        if (JSON.stringify(cur || {}) !== JSON.stringify(mt || {})) ch.push({ path: ['meth', g, oid], v: mt ? { ...mt } : undefined, quiet: 1 });
      });
      // dokregels en activa: regels die er toen wel waren en nu niet komen terug; regels die er toen niet waren verdwijnen
      // (of worden in de open maanden 0 als ze al actuals hebben); een andere soort dokking wordt teruggezet
      const rmS = s.rm || {}, made = {};
      ['dk', 'oa'].forEach(g => {
        const cur = D[g] || {}, ks = g === 'dk' ? ['d', 'c'] : ['cap', 'dep'];
        Object.entries(rmS).filter(([k]) => k.startsWith(g + ':')).forEach(([k, x]) => {
          const id = k.slice(g.length + 1);
          if (cur[id]) { if (g === 'dk' && cur[id].type !== x.type) ch.push({ path: ['dk', id, 'type'], v: x.type, unit: s.unit, obj: dkObj(cur[id], 1), regel: 'Soort dokking', m: null, van: I.nl(B.dtype(cur[id].type).naam), naar: I.nl(B.dtype(x.type).naam), fmt: String }); return; }
          const o = { ...x }; ks.forEach(kk => (o[kk] = (s.d[`${g}:${id}:${kk}`] || Z()).slice()));
          made[id] = 1;
          ch.push({ path: [g, id], v: o, unit: s.unit, obj: g === 'dk' ? dkObj(o, 1) : o.naam, regel: g === 'dk' ? 'Dokregel teruggezet' : 'Activum teruggezet', m: null, van: '–', naar: 'teruggezet', fmt: String });
        });
        if (!s.rm) return; // momentopname uit versie 4.0 zonder regelgegevens: niets verwijderen
        Object.entries(cur).forEach(([id, r]) => {
          if (!r || rmS[`${g}:${id}`] || !inRoundUnit(s.unit, g)) return;
          const hasAct = ks.some(kk => r[kk].some((x, m) => m <= am && x));
          const obj = g === 'dk' ? dkObj(r, 1) : r.naam;
          if (hasAct) ks.forEach(kk => M12.forEach(m => { if (m > am && r[kk][m]) ch.push({ path: [g, id, kk, m], v: 0, unit: s.unit, obj, regel: (g === 'dk' ? DKROWS : OAROWS).find(x => x.k === kk).l, m, fmt: x => F.n(x) }); }));
          else ch.push({ path: [g, id], v: undefined, unit: s.unit, obj, regel: g === 'dk' ? 'Dokregel verwijderd' : 'Activum verwijderd', m: null, van: 'aanwezig', naar: '–', fmt: String });
        });
      });
      Object.entries(s.d || {}).forEach(([key, val]) => {
        const meta = rowMeta(key);
        if (!Array.isArray(val) || ((meta.kind === 'dk' || meta.kind === 'oa') && (made[meta.sid] || !getP(D, [meta.path[0], meta.sid])))) return;
        const fvid = meta.kind === 'v' || meta.kind === 'afs' ? meta.sid : meta.kind === 'dk' ? (listMeta('dk', meta.sid) || {}).vid : null;
        const fl = fvid ? B.data[s.ver].fleet[fvid] : [0, 11];
        M12.forEach(m => {
          if (m <= am || !fl || m < fl[0] || m > fl[1]) return;
          if (meta.ov) ch.push({ path: [...meta.path, m], v: val[m] == null ? (meta.kind === 'bal' ? null : undefined) : +val[m], unit: s.unit, obj: meta.obj, regel: meta.regel, m, fmt: x => (x == null ? 'berekend' : F.n(x)) });
          else ch.push({ path: [...meta.path, m], v: +val[m] || 0, unit: s.unit, obj: meta.obj, regel: meta.regel, m, fmt: x => F.n(x, meta.r.dec || 0) });
        });
      });
      // vaste bedragen die er nu wel zijn en in de momentopname niet: wissen (terug naar berekend)
      if (isBiz(s.unit)) VES.filter(v => v.biz === s.unit && D.fleet[v.id]).forEach(v => {
        const ov = ((D.v || {})[v.id] || {}).ov || {}, fl = D.fleet[v.id];
        B.TOV.forEach(K => {
          if ((s.d || {})[`v:${v.id}:ov:${K}`] || !ov[K]) return;
          M12.forEach(m => { if (m > am && m >= fl[0] && m <= fl[1] && ov[K][m] != null && ov[K][m] !== '') ch.push({ path: ['v', v.id, 'ov', K, m], v: undefined, unit: s.unit, obj: v.naam, regel: VROW[K].l, m, fmt: x => (x == null ? 'berekend' : F.n(x)) }); });
        });
      });
      // verkopen (Balans & kasstroom): die er toen wel waren en nu niet komen terug; die er toen niet waren verdwijnen (niet in de actuals)
      if (s.unit === 'bal' && s.rm) {
        const cur = D.sale || {};
        Object.entries(rmS).filter(([k]) => k.startsWith('sale:')).forEach(([k, x]) => {
          const id = k.slice(5);
          if (cur[id] || +x.m <= am) return;
          ch.push({ path: ['sale', id], v: { vid: x.vid, m: +x.m, opbr: +x.opbr || 0, kost: +x.kost || 0, afl: +x.afl || 0, src: x.src }, unit: 'bal', obj: (ves(x.vid) || {}).naam || x.vid, regel: 'Verkoop teruggezet', m: +x.m, van: '–', naar: saleDesc(x), fmt: String });
        });
        Object.entries(cur).forEach(([id, x]) => {
          if (!x || rmS[`sale:${id}`] || +x.m <= am) return;
          ch.push({ path: ['sale', id], v: undefined, unit: 'bal', obj: (ves(x.vid) || {}).naam || x.vid, regel: 'Verkoop verwijderd', m: +x.m, van: saleDesc(x), naar: '–', fmt: String });
        });
      }
      Object.entries(s.sc || {}).forEach(([key, v]) => { if (key.startsWith('dset:') && !USERS[S.role].admin) return; const c = scChange(s.ver, key, v, s.unit); if (c) ch.push(c); });
      // de vlootperiode volgt de verkopen na herstel: einde op de vroegste verkoopmaand, zonder verkoop de vlootplanning
      if (s.unit === 'bal') {
        const fin = { sale: JSON.parse(JSON.stringify(D.sale || {})) };
        ch.filter(c => c.path[0] === 'sale').forEach(c => setP(fin, c.path, c.v));
        const vids = new Set([...Object.values(D.sale || {}), ...Object.values(fin.sale)].filter(Boolean).map(x => x.vid));
        vids.forEach(vid => { const ms = Object.values(fin.sale).filter(x => x && x.vid === vid).map(x => +x.m); ch.push({ path: ['fleet', vid], v: B.fleetFor(s.ver, vid, ms.length ? Math.min(...ms) : null), quiet: 1 }); });
      }
      const same = (a, b) => JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b) || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 1e-9);
      const real = ch.filter(c => !same(getP(D, c.path), c.v)), n = real.filter(c => !c.quiet).length;
      if (!real.length) { toast(L('Deze momentopname is gelijk aan de huidige invoer', 'This snapshot equals the current input')); return 0; }
      const ok = apply(real, L(`${unit(s.unit).naam} hersteld naar ${td(s.t)}`, `${unit(s.unit).naam} restored to ${td(s.t)}`), `Hersteld naar momentopname van ${s.t}`, s.ver);
      if (!ok) return 0;
      snap.take(s.unit, s.ver, 'herstel', `Momentopname van ${s.t}`);
      save();
      return n || 1;
    }
  };
  // welke lijsten bij een onderdeel horen (voor herstel)
  const inRoundUnit = (uid, g) => (g === 'dk' ? uid === 'dock' : g === 'oa' ? uid === 'afs' : false);
  // Korte omschrijving van een dokking (oude vorm { m, d, c } of een dokregel), opslag in het Nederlands
  const dockDesc = d => {
    if (!d) return '–';
    if (Array.isArray(d.d)) { const m = M12.findIndex(x => d.d[x] > 0 || d.c[x] > 0); return `${m >= 0 ? I.M.nl[m] + ' · ' : ''}${sum(d.d)} dagen · ${F.n(sum(d.c))}`; }
    return `${I.M.nl[d.m]} · ${d.d} dagen · ${F.n(d.c)}`;
  };
  // Beginstand van de momentopnamen in FC1: bij het openen van de ronde (zonder de wijzigingen uit het logboek) en bij elke indiening
  function seedSnaps() {
    const start = {};
    rUnits('FC').forEach(u => (start[u.id] = snapData(u.id, 'FC')));
    const r = start.TNK && start.TNK.d['v:6103:HIRE'];
    if (r) for (let m = 6; m < 12; m++) r[m] = Math.round(r[m] / 1.1 / 10) * 10; // IJsvogel: tarief vóór het nieuwe contract
    const ue = start.OSV && start.OSV.d['v:6203:UNEMP'], fe = start.OSV && start.OSV.d['v:6203:EMPF'];
    if (ue && fe && ue[9] > 0) { ue[9] -= 1; fe[9] += 1; } // Albatros: één regular unemployed day in oktober minder (de dagen blijven optellen)
    if (start.dock) { delete start.dock.d['dk:dk-6204:d']; delete start.dock.d['dk:dk-6204:c']; delete start.dock.rm['dk:dk-6204']; } // Stormvogel: extra dokking nog niet gepland
    const erp = start.afs && start.afs.d['oa:oa-erp:cap'];
    if (erp) { erp[5] = 120000; erp[6] = 0; } // planningssysteem: nog volgens het budget (juni, 120.000)
    const subs = { OSV: ['12 apr 11:10', 'Pieter Hoekstra'], ERV: ['9 apr 15:20', 'Lotte Smit'], H10: ['9 apr 11:20', 'Mark Jansen'], S20: ['11 apr 15:12', 'Ruben Peters'], P40: ['10 apr 10:02', 'Iris Koster'] };
    const list = [];
    Object.keys(start).forEach(uid => {
      list.push({ id: 'seed-s-' + uid, ver: 'FC', unit: uid, t: '8 apr 09:00', wie: 'Sanne Visser', kind: 'start', note: 'Ronde geopend', ...start[uid] });
      if (subs[uid]) list.push({ id: 'seed-i-' + uid, ver: 'FC', unit: uid, t: subs[uid][0], wie: subs[uid][1], kind: 'indiening', note: '', ...snapData(uid, 'FC') });
    });
    ST.SNAP = list.sort((a, b) => tkey(b.t) - tkey(a.t));
  }
  // Ongeveer welk bedrag (USD) een verschil in een invoercel vertegenwoordigt; voor de drempel van de aansluiting
  function cellUsd(row, m, delta, ver = S.ver) {
    const u = row.unit || (row.r && row.r.u), k = row.r ? row.r.k : '';
    if (u === 'USD') return delta;
    if (row.kind === 'v') {
      const c = B.calcV(ver, row.sid);
      if (k === 'HIRE') return delta * c.EMP[m];
      if (k === 'COMMPCT') return delta / 100 * c.CH[m];
      if (k === 'FTE') return c.FTE[m] ? delta * c.CREW[m] / c.FTE[m] : 0;
      if (u === 'dagen') return delta * c.HIRE[m];
    }
    if (row.kind === 'dk') { const x = listMeta('dk', row.sid); if (x && k === 'd') return delta * (B.calcV(ver, x.vid).rate[m] || 0); }
    if (row.kind === 'cc') {
      const c = B.calcCC(ver, row.sid);
      if (k === 'fte') return delta * c.cpf[m];
      if (k === 'ext') return 0;
      if (k === 'cpf') return delta * c.fte[m];
      if (k === 'socp') return delta / 100 * c.sal[m];
    }
    return delta;
  }
  // Hoe actueel zijn de cijfers: tijdstempels (opslag in het Nederlands, tonen via td())
  function stamp() {
    const inv = ST.LOG.find(e => e.soort === 'Invoer'), sub = ST.LOG.find(e => e.soort === 'Status' && e.naar === 'ingediend');
    return { act: B.LEDGER.act, pbi: B.LEDGER.pbi, synced: B.LEDGER.synced, inv, sub, xls: ST.STAMP.xls || null };
  }
  // Verschillen tussen de actuals in de ronde en het grootboek, boven de drempel, voor alle onderdelen van een versie
  function ledgerDiffs(ver = B.ACTSRC) {
    const thr = recThr(), out = { n: 0, rows: [], small: 0 };
    UNITS.forEach(u => { const r = B.ledger(u.id, ver); out.n += r.n; r.rows.forEach(x => (Math.abs(x.d) >= thr ? out.rows.push(x) : out.small++)); });
    return out;
  }

  /* ---------- bestanden downloaden en bibliotheken laden ---------- */
  // De downloads-capability van claude.ai; null buiten claude.ai. In tests vangt window.__btTestSave(bestandsnaam, data) het bestand op.
  let DLP = null;
  const dlCap = () => DLP || (DLP = (async () => { try { const cl = window.claude; if (!cl || typeof cl.use !== 'function') return null; return (await cl.use('downloads')) || null; } catch (e) { return null; } })());
  function dlErr(e) {
    const code = e && e.code;
    if (code === 'declined') return L('Download geannuleerd.', 'Download cancelled.');
    if (code === 'rate_limited') return L('Te veel downloads kort na elkaar. Wacht even en probeer het dan opnieuw.', 'Too many downloads in a short time. Please wait a moment and try again.');
    if (code === 'too_large') return L('Het bestand is te groot om te downloaden.', 'The file is too large to download.');
    if (code === 'rejected_extension' || code === 'extension_not_enabled') return L('Dit soort bestand mag hier niet worden gedownload.', 'This type of file cannot be downloaded here.');
    if (code) return L(`Downloaden is mislukt (${code}). Probeer het later opnieuw.`, `Download failed (${code}). Please try again later.`);
    return L('Downloaden is mislukt.', 'Download failed.');
  }
  // Bestand aanbieden: geeft { ok, declined, msg } (msg in de gekozen taal, klaar voor een toast of melding)
  async function saveFile(fn, data) {
    const ts = typeof window.__btTestSave === 'function' ? window.__btTestSave : null;
    try {
      if (ts) { await ts(fn, data); return { ok: true, msg: L(`Opgeslagen: ${fn}`, `Saved: ${fn}`) }; }
      const d = await Promise.race([dlCap(), new Promise(r => setTimeout(() => r(undefined), 15000))]);
      if (!d) return { ok: false, msg: d === null ? L('Downloaden werkt in de gepubliceerde versie op claude.ai.', 'Downloading works in the published version on claude.ai.') : L('Downloaden reageert niet. Probeer het zo opnieuw.', 'Downloading is not responding. Please try again shortly.') };
      await d.save({ filename: fn, data });
      return { ok: true, msg: L(`Opgeslagen: ${fn}`, `Saved: ${fn}`) };
    } catch (e) { return { ok: false, declined: !!(e && e.code === 'declined'), msg: dlErr(e) }; }
  }
  // Een script van een CDN één keer laden; resolve met window[glob]
  const LIBS = {};
  function loadScript(url, glob) {
    if (window[glob]) return Promise.resolve(window[glob]);
    if (!LIBS[url]) LIBS[url] = new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = url; el.async = true;
      el.onload = () => (window[glob] ? res(window[glob]) : rej(new Error('nolib')));
      el.onerror = () => { delete LIBS[url]; el.remove(); rej(new Error('nolib')); };
      document.head.appendChild(el);
    });
    return LIBS[url];
  }

  /* ---------- weergave per gebruiker: grootte en uitleg ---------- */
  const ZOOMS = [80, 90, 100, 110, 125];
  let PREF = {};
  try { PREF = JSON.parse(localStorage.getItem('bt-pref') || '{}') || {}; } catch (e) { PREF = {}; }
  const pref = () => Object.assign({ z: 100, u: true }, PREF[S.role] || {});
  function applyPref() {
    const p = pref();
    S.uitleg = p.u !== false;
    S.zoom = ZOOMS.includes(p.z) ? p.z : 100;
    document.documentElement.style.setProperty('--zoom', String(S.zoom / 100));
  }
  function setPref(o) {
    PREF[S.role] = Object.assign(pref(), o);
    try { localStorage.setItem('bt-pref', JSON.stringify(PREF)); } catch (e) { /* geen opslag */ }
    applyPref();
  }

  let rq = 0;
  const queueRender = () => { if (!rq) rq = setTimeout(() => render(true), 0); };
  function changed() { B.balReset(); save(); queueRender(); }

  /* ---------- ui-onderdelen ---------- */
  const STP = { open: ['Open', ''], ingediend: ['Ingediend', 'blue'], goedgekeurd: ['Goedgekeurd', 'ok'], teruggestuurd: ['Teruggestuurd', 'err'], nvt: ['Doet niet mee', 'nvt'] };
  // Versiestatus: open (wordt ingevuld), definitief, afgesloten
  const VSP = { open: 'blue', definitief: 'ok', afgesloten: '' };
  const vpill = ver => { const v = B.ver(ver); return v ? H`<span class="pill ${VSP[v.st]}">${v.status}</span>` : ''; };
  const pill = st => H`<span class="pill ${STP[st][1]}">${tr(STP[st][0])}</span>`;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600);
  }
  async function copyText(txt, msg) {
    const okMsg = msg || L('Gekopieerd. Plak het in Excel.', 'Copied. Paste it into Excel.');
    try { await navigator.clipboard.writeText(txt); toast(okMsg); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
      ta.remove(); toast(ok ? okMsg : L('Kopiëren lukt niet in deze browser', 'Copying does not work in this browser'));
    }
  }
  function ask(title, body, okLabel = L('Opslaan', 'Save'), opts = {}) {
    const d = $('#dlg'), f = $('#dlgf');
    f.innerHTML = H`<h2>${title}</h2>${body}<div class="row"><button class="btn" value="cancel" formnovalidate>${okLabel ? L('Annuleren', 'Cancel') : L('Sluiten', 'Close')}</button>${okLabel ? H`<button class="btn pri" value="ok"${opts.disabled ? raw(' disabled') : ''}>${okLabel}</button>` : ''}</div>`.s;
    d.returnValue = '';
    d.showModal();
    const first = f.querySelector('textarea, input:not([type=radio]), select');
    if (first) first.focus();
    return new Promise(res => d.addEventListener('close', () => res(d.returnValue === 'ok' ? new FormData(f) : null), { once: true }));
  }
  // Grafieken worden na het plaatsen op de echte breedte getekend
  let CH = {};
  const chart = fn => { const id = 'c' + Object.keys(CH).length; CH[id] = fn; return H`<div class="chart" data-ch="${id}"></div>`; };
  function drawCharts() { $$('[data-ch]').forEach(el => { const fn = CH[el.dataset.ch]; if (fn) el.innerHTML = fn(Math.max(280, el.clientWidth || 600)); }); }
  function figure(id, title, sub, body, table, tools) {
    const on = !!S.tbl[id];
    return H`<section class="card"><div class="figbar"><div><h2>${title}</h2>${sub ? H`<p class="sub">${sub}</p>` : ''}</div><div class="acts">${tools || ''}<button class="btn sm" data-act="tbl" data-id="${id}" aria-pressed="${on}">${L('Tabel', 'Table')}</button></div></div>${on ? H`<div class="scroll figtbl">${table}</div>` : body}</section>`;
  }
  function spark(a, b, split = LAST) {
    const all = a.concat(b || []), lo = Math.min(...all), hi = Math.max(...all);
    const sx = i => 2 + i * (116 / (a.length - 1)), sy = y => 31 - (hi === lo ? 14 : ((y - lo) / (hi - lo)) * 28);
    const pts = arr => arr.map((y, i) => `${sx(i).toFixed(1)},${sy(y).toFixed(1)}`);
    const pa = pts(a), ln = (p, st, extra = '') => `<polyline points="${p.join(' ')}" fill="none" stroke="${st}" stroke-width="2" vector-effect="non-scaling-stroke" ${extra}/>`;
    return raw(`<svg viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">${b ? ln(pts(b), 'var(--py)', 'stroke-width="1.5"') : ''}${ln(pa.slice(0, split + 1), 'var(--ink)')}${ln(pa.slice(split), 'var(--ink)', 'stroke-dasharray="4 3"')}</svg>`);
  }
  // Afwijkingsstaven rond nul: positief = gunstig (blauw), negatief = ongunstig (rood)
  function hbars(items, unitFmt = F.dk) {
    const mx = Math.max(1, ...items.map(i => Math.abs(i.v)));
    return H`<div class="hbars">${items.map(i => {
      const w = (Math.abs(i.v) / mx) * 100, side = i.v >= 0 ? 1 : 0;
      return H`<div class="hb ${i.act ? 'click' : ''}" ${i.act ? raw(`data-act="${esc(i.act)}" data-v="${esc(i.val)}" data-go="${esc(i.go || '')}" role="button" tabindex="0"`) : ''} data-tip="${i.tip || i.l + ': ' + unitFmt(i.v)}"><span>${i.l}</span><span class="tr2"><span>${side ? '' : raw(`<i style="width:${w}%;background:var(--bad)"></i>`)}</span><span>${side ? raw(`<i style="width:${w}%;background:var(--good)"></i>`) : ''}</span></span><span class="val ${cls(i.v, 500)}">${unitFmt(i.v)}</span></div>`;
    })}</div>`;
  }
  function kpi(title, value, unitTxt, delta, deltaCls, sp) {
    return H`<div class="kpi"><h3>${title}</h3><p class="v">${value}<span>${unitTxt}</span></p><p class="d ${deltaCls}">${delta}</p>${sp || ''}</div>`;
  }
  function fleetAgg(ver, flt = 'all', idx = M12, sc) {
    const a = { emp: 0, op: 0, cal: 0, OPEXD: 0, hire: 0, net: 0, opex: 0, tr: 0, dock: 0, unpl: 0, idle: 0 };
    VES.filter(v => flt === 'all' || v.biz === flt || v.id === flt).forEach(v => {
      const c = B.calcV(ver, v.id, sc);
      Object.keys(a).forEach(k => (a[k] += sum(c[k], idx)));
    });
    a.util = a.op ? (a.emp / a.op) * 100 : 0; a.tce = a.op ? a.net / a.op : 0; // TCE = netto omzet ÷ operationele dagen (template)
    a.opexd = a.OPEXD ? a.opex / a.OPEXD : 0; // operating expenses per OPEX day (template) a.rate = a.emp ? a.hire / a.emp : 0;
    return a;
  }
  const otherVer = () => (S.cmp === S.ver || !B.ver(S.cmp) ? (S.ver === 'BU' ? 'FC' : 'BU') : S.cmp);

  /* ---------- schil ---------- */
  // Navigatie. Groep: [id, label [nl, en], icoon, items, onderaan]. Item: [route, label, icoon, kort label voor de tabrij].
  // Een nieuw scherm: voeg het item hier toe en zet V.<route> = { render, after } in je eigen bestand.
  // Zolang V.<route> ontbreekt, toont de schil een nette 'wordt gebouwd'-pagina (tekst in SOON).
  const NAV = [
    ['start', ['Start', 'Home'], 'home', [['start', ['Start', 'Home'], 'home']]],
    ['plan', ['Plannen', 'Plan'], 'edit', [['schepen', ['Schepen', 'Vessels'], 'ship'], ['ga', ['G&A per entiteit', 'G&A by entity'], 'people', ['G&A', 'G&A']], ['dokken', ['Dokkingen', 'Drydockings'], 'wrench', ['Dokken', 'Drydocks']], ['afs', ['Afschrijvingen & activa', 'Depreciation & assets'], 'dep', ['Afschrijving', 'Depreciation']], ['overig', ['Overige posten', 'Other items'], 'list', ['Overig', 'Other']], ['bal', ['Balans & kasstroom', 'Balance sheet & cash flow'], 'scale', ['Balans', 'Balance']]]],
    ['rap', ['Rapporten', 'Reports'], 'table', [['pl', ['Winst & verlies', 'Profit & loss'], 'table', ['W&V', 'P&L']], ['kpi', ["Vloot-KPI's", 'Fleet KPIs'], 'gauge'], ['kas', ['Balans & kasstroom', 'Balance sheet & cash flow'], 'cash', ['Balans & kas', 'BS & cash']], ['schip', ['Per schip', 'By vessel'], 'ship'], ['kostenplaats', ['Per kostenplaats', 'By cost centre'], 'people'], ['fte', ['FTE', 'FTE'], 'badge'], ['tabellen', ['Tabellen bouwen', 'Build tables'], 'table', ['Tabellen', 'Tables']]]],
    ['ana', ['Analyseren', 'Analyse'], 'bars', [['afwijking', ['Afwijkingen', 'Variances'], 'bars'], ['verkenner', ['Verkenner', 'Explorer'], 'search'], ['scenario', ["Scenario's", 'Scenarios'], 'sliders'], ['trend', ['Trend & nauwkeurigheid', 'Trend & accuracy'], 'trend', ['Trend', 'Trend']]]],
    ['pres', ['Presenteren & export', 'Present & export'], 'slides', [['presentatie', ['Presentatie maken', 'Build a presentation'], 'slides', ['Presentatie', 'Presentation']], ['export', ['Excel-export', 'Excel export'], 'download', ['Excel', 'Excel']]]],
    ['pro', ['Proces', 'Process'], 'flow', [['ronde', ['Ronde & goedkeuring', 'Cycle & approval'], 'flow', ['Ronde', 'Cycle']], ['proces', ['Proces & checklist', 'Process & checklist'], 'check', ['Checklist', 'Checklist']], ['checks', ['Checks', 'Checks'], 'shield'], ['status', ['Status & verschillen', 'Status & differences'], 'layers', ['Verschillen', 'Differences']], ['log', ['Logboek', 'Change log'], 'history']]],
    ['adm', ['Beheer', 'Admin'], 'gear', [['beheer', ['Beheer', 'Admin'], 'gear']], 1],
    ['hulp', ['Hulp', 'Help'], 'help', [['begrippen', ['Begrippenlijst', 'Glossary'], 'book'], ['release', ['Wijzigingen in de tool', 'Changes to the tool'], 'note', ['Release notes', 'Release notes']], ['principes', ['Over dit prototype', 'About this prototype'], 'info', ['Over', 'About']]], 1]
  ];
  const GRP = {}, ITEM = {}, LASTIN = {};
  NAV.forEach(g => g[3].forEach(it => { GRP[it[0]] = g; ITEM[it[0]] = it; }));
  const routeLabel = r => (ITEM[r] ? L(...ITEM[r][1]) : r);
  const shortLabel = r => (ITEM[r] ? L(...(ITEM[r][3] || ITEM[r][1])) : r);
  const SOON = {
    verkenner: [['Draai en filter alle cijfers zelf: kies regels, versies, periodes en een indeling naar business, schip, kostenplaats of maand, en kopieer het resultaat naar Excel.', 'Pivot and filter all figures yourself: choose lines, versions, periods and a breakdown by business, vessel, cost centre or month, and copy the result to Excel.'], ['pl', 'afwijking']],
    schip: [['Eén schip van alle kanten: trading result, dagen, hire per day, operating expenses per day en dokkingen tegenover de vergelijkingsversie, met de toelichtingen van de invuller.', 'One vessel from every angle: trading result, days, hire per day, operating expenses per day and drydockings against the comparison version, with the contributor’s explanations.'], ['kpi', 'schepen']],
    kostenplaats: [['Eén kostenplaats: FTE, loonkosten en overige kosten per maand tegenover de vergelijkingsversie, met de toelichtingen.', 'One cost centre: FTE, salary costs and other costs by month against the comparison version, with the explanations.'], ['ga', 'pl']],
    presentatie: [['Stel een presentatie samen uit grafieken en tabellen van dit prototype en download hem als PowerPoint.', 'Put together a presentation from charts and tables in this prototype and download it as PowerPoint.'], ['pl', 'afwijking']],
    begrippen: [['Alle begrippen uit budget, forecast en scheepvaart op één plek.', 'All budgeting, forecasting and shipping terms in one place.'], ['start']],
    fte: [['FTE per kostenplaats en entiteit, eigen personeel tegenover inhuur, per maand, kwartaal of jaar.', 'FTE by cost centre and entity, employees against contractors, by month, quarter or year.'], ['ga', 'kostenplaats']],
    export: [['Exporteer datasets naar één Excel-bestand met een tabblad per dataset.', 'Export datasets to one Excel file with a sheet per dataset.'], ['verkenner']],
    proces: [['De fases en stappen van de ronde met eigenaar, deadline en afvinklijst, het team en de overleggen.', 'The phases and steps of the cycle with owner, deadline and checklist, the team and the meetings.'], ['ronde']],
    checks: [['Aansluiting van de actuals met het grootboek en signalen over de datakwaliteit.', 'Reconciliation of the actuals with the ledger and data-quality signals.'], ['ronde']],
    status: [['Momentopnamen per onderdeel en de verschillen sinds de vorige indiening.', 'Snapshots per unit and the differences since the previous submission.'], ['log']],
    release: [['Wat er in de tool is veranderd, wie het vroeg en wie het testte.', 'What has changed in the tool, who asked for it and who tested it.'], ['principes']]
  };
  const ICON = {
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
    edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    ship: 'M3 16l2 5h14l2-5-9-3-9 3zM6 13.5V8h12v5.5M10 8V4h4v4',
    people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a7 7 0 0 1 14 0v1M16 3.2a4 4 0 0 1 0 7.6M22 21v-1a6 6 0 0 0-4-5.6',
    wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
    dep: 'M3 6l7 7 4-4 7 7M21 10v6h-6',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
    gauge: 'M12 14l4-4M3.5 18a9 9 0 1 1 17 0',
    cash: 'M2 7h20v10H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    scale: 'M12 3v18M7 21h10M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z',
    bars: 'M4 20V10M9 20V6M14 20v-8M19 20V4',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
    sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    slides: 'M3 4h18v12H3zM12 16v4M8 20h8M7 12l3-3 2 2 4-4',
    flow: 'M4 6h6v4H4zM14 14h6v4h-6zM10 8h4a2 2 0 0 1 2 2v4',
    history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l4 2',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
    book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
    help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4M12 17.5h.01',
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-5M12 8h.01',
    more: 'M6 12a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0zM13.5 12a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0zM21 12a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0z',
    chevl: 'M15 6l-6 6 6 6M20 4v16',
    chevr: 'M9 6l6 6-6 6M4 4v16',
    down: 'M6 9l6 6 6-6',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    badge: 'M4 4h16v16H4zM9 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 16a3 3 0 0 1 6 0M14 9h4M14 13h4',
    download: 'M12 3v12M7 10l5 5 5-5M4 19h16',
    upload: 'M12 15V3M7 8l5-5 5 5M4 19h16',
    check: 'M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17',
    shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
    note: 'M5 3h10l4 4v14H5zM15 3v4h4M8 11h8M8 15h8M8 19h5',
    cal: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4',
    mail: 'M3 5h18v14H3zM3 6l9 7 9-7'
  };
  const ico = (n, c = '') => raw(`<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n] || ICON.info}"/></svg>`);
  const ini = n => n.split(' ').filter(w => /^[A-Z]/.test(w)).map(w => w[0]).slice(0, 2).join('');

  // Weergave per breedte: ≥1200 zijbalk (in te klappen tot rail), 600–1199 rail met tabrij, <600 onderbalk met tabrij
  let NAVCOL = false;
  try { NAVCOL = localStorage.getItem('bt-nav') === 'smal'; } catch (e) { /* geen opslag */ }
  const MQ = window.matchMedia ? { bar: window.matchMedia('(max-width: 599.98px)'), wide: window.matchMedia('(min-width: 1200px)') } : null;
  const navMode = () => (!MQ ? 'full' : MQ.bar.matches ? 'bar' : MQ.wide.matches && !NAVCOL ? 'full' : 'rail');
  function layout() {
    const m = navMode(), b = document.body;
    ['full', 'rail', 'bar'].forEach(x => b.classList.toggle('nav-' + x, x === m));
    b.classList.toggle('wide', !!MQ && MQ.wide.matches);
    return m;
  }
  const visNav = () => NAV.filter(g => g[0] !== 'adm' || U().admin);
  const gHref = g => (g[3].some(it => it[0] === LASTIN[g[0]]) ? LASTIN[g[0]] : g[3][0][0]);
  // Tellers in het menu volgen de ronde van de bekeken versie
  function badges() {
    const u = U(), out = {}, open = B.isOpen(S.ver);
    const wait = open ? rUnits().filter(x => W(x.id).st === 'ingediend').length : 0;
    if (u.approve && wait) out.ronde = { n: wait, c: '', t: L(`${wait} ${wait === 1 ? 'onderdeel wacht' : 'onderdelen wachten'} op goedkeuring in ${B.vn(S.ver)}`, `${wait} ${wait === 1 ? 'unit awaits' : 'units await'} approval in ${B.vn(S.ver)}`) };
    const myErr = open && u.edit !== 'all' ? u.edit.filter(id => ['open', 'teruggestuurd'].includes(W(id).st)).reduce((s, id) => s + checkUnit(id).err.length, 0) : 0;
    if (myErr) out.schepen = { n: myErr, c: 'r', t: L(`${myErr} ${myErr === 1 ? 'punt' : 'punten'} op te lossen vóór indienen`, `${myErr} ${myErr === 1 ? 'issue' : 'issues'} to resolve before submitting`) };
    if (u.admin) { const nl = ledgerDiffs().rows.length; if (nl) out.checks = { n: nl, c: '', t: L(`${nl} ${nl === 1 ? 'verschil' : 'verschillen'} tussen de actuals in de ronde en het grootboek`, `${nl} ${nl === 1 ? 'difference' : 'differences'} between the actuals in the cycle and the ledger`) }; }
    return out;
  }
  const sumB = xs => (xs.length ? { n: xs.reduce((s, x) => s + x.n, 0), c: xs.some(x => x.c === 'r') ? 'r' : '', t: xs.map(x => x.t).join(' · ') } : null);
  const grpB = (g, bd) => sumB(g[3].map(it => bd[it[0]]).filter(Boolean));
  const cntH = b => (b ? H`<span class="cnt ${b.c}" data-tip="${b.t}"><span aria-hidden="true">${b.n}</span><span class="sr">, ${b.t}</span></span>` : '');

  function navH(bd) {
    const cur = (GRP[S.route] || NAV[0])[0], vis = visNav();
    const grp = g => {
      const [gid, gl, gic, items] = g, plain = gid === 'start' || gid === 'adm';
      return H`<div class="ng" data-g="${gid}">
        <a class="gb" href="#${gHref(g)}" data-tour="g-${gid}" ${cur === gid ? raw('aria-current="true"') : ''}>${ico(gic)}<span>${L(...gl)}</span>${cntH(grpB(g, bd))}</a>
        ${plain ? '' : H`<h4 id="nh-${gid}">${L(...gl)}</h4>`}
        <ul ${plain ? '' : raw(`aria-labelledby="nh-${gid}"`)}>${items.map(([id, l, ic]) => H`<li><a href="#${id}" data-tour="r-${id}" ${S.route === id ? raw('aria-current="page"') : ''}>${ico(ic)}<span class="lb">${L(...l)}</span>${cntH(bd[id])}${V[id] ? '' : H`<span class="soon">${L('binnenkort', 'soon')}</span>`}</a></li>`)}</ul></div>`;
    };
    return H`<div class="nmain">${vis.filter(g => !g[4]).map(grp)}</div>
      <div class="nfoot">${vis.filter(g => g[4]).map(grp)}<button type="button" class="ncol" id="ncol" data-act="navcol" aria-expanded="${!NAVCOL}" aria-label="${NAVCOL ? L('Menu uitklappen', 'Expand menu') : L('Menu inklappen', 'Collapse menu')}">${ico(NAVCOL ? 'chevr' : 'chevl')}<span>${L('Menu inklappen', 'Collapse menu')}</span></button></div>`;
  }
  function subH(bd) {
    const g = GRP[S.route];
    if (!g || g[3].length < 2) return '';
    const gl = L(...g[1]);
    return H`<nav class="subnav" aria-label="${L(`Pagina's in ${gl}`, `Pages in ${gl}`)}"><ul>${g[3].map(([id]) => H`<li><a href="#${id}" ${S.route === id ? raw('aria-current="page"') : ''}>${shortLabel(id)}${cntH(bd[id])}</a></li>`)}</ul></nav>`;
  }
  const BMAIN = ['start', 'plan', 'rap', 'ana'];
  function bnavH(bd) {
    const cur = (GRP[S.route] || NAV[0])[0], more = visNav().filter(g => !BMAIN.includes(g[0])), moreOn = more.some(g => g[0] === cur);
    return H`${BMAIN.map(id => { const g = NAV.find(x => x[0] === id); return H`<a href="#${gHref(g)}" data-tour="g-${id}" class="${cur === id ? 'on' : ''}" ${cur === id ? raw('aria-current="true"') : ''}>${ico(g[2])}<span>${L(...g[1])}</span>${cntH(grpB(g, bd))}</a>`; })}
      <button type="button" id="bmore" data-tour="g-more" class="${moreOn ? 'on' : ''}" data-act="lay" data-v="more" aria-expanded="${OPEN === 'more'}" aria-controls="moresheet">${ico('more')}<span>${L('Meer', 'More')}</span>${cntH(sumB(more.map(g => grpB(g, bd)).filter(Boolean)))}</button>
      <div id="moresheet" class="lay sheet" role="dialog" aria-label="${L('Meer pagina’s', 'More pages')}" ${OPEN === 'more' ? '' : raw('hidden')}>${more.map(g => H`<h4>${L(...g[1])}</h4><ul>${g[3].map(([id, l, ic]) => H`<li><a href="#${id}" ${S.route === id ? raw('aria-current="page"') : ''}>${ico(ic)}<span>${L(...l)}</span>${cntH(bd[id])}</a></li>`)}</ul>`)}</div>`;
  }

  // Contextregel: wat je bekijkt (versie, vergelijking, periode), status van de ronde, label fictief en gebruikersmenu
  function topH() {
    const u = U(), p = period(), ru = rUnits(), n = ru.length, c = st => ru.filter(x => W(x.id).st === st).length, cmp = otherVer(), rv = B.ver(S.ver), vn = B.vn(S.ver);
    const rtip = rv.kind === 'ac' ? L(`${vn}: actuals uit de administratie, geen planningsronde.`, `${vn}: actuals from the accounting system, no planning cycle.`)
      : rv.st === 'open' ? L(`Ronde ${vn}: ${c('goedgekeurd')} van ${n} onderdelen goedgekeurd, ${c('ingediend')} ingediend. Invullen kan tot ${fdateL(rv.deadline)}.`, `Cycle ${vn}: ${c('goedgekeurd')} of ${n} units approved, ${c('ingediend')} submitted. Input is open until ${fdateL(rv.deadline)}.`)
        : L(`Ronde ${vn} is ${rv.st}: alle cijfers zijn vergrendeld.`, `Cycle ${vn} is ${rv.st === 'definitief' ? 'final' : 'closed'}: all figures are locked.`);
    const chipL = rv.st === 'open' && rv.kind !== 'ac' ? [L(`Invullen tot ${fdate(rv.deadline)}`, `Input until ${fdate(rv.deadline)}`), fdate(rv.deadline)] : [rv.status, rv.status];
    return H`<button type="button" class="ctxb" id="ctxb" data-act="lay" data-v="ctx" aria-haspopup="dialog" aria-expanded="${OPEN === 'ctx'}" aria-controls="ctxp" data-tour="ctx"><span class="ct"><b>${B.vn(S.ver)}</b> <span class="c2"><span class="muted">${L('t.o.v.', 'vs')}</span> ${B.vn(cmp)}</span><span class="c3"> · ${p.l}</span></span>${ico('down', 'dn')}<span class="sr">${L(': versie, vergelijking en periode wijzigen', ': change version, comparison and period')}</span></button>
      <a class="chip" href="#ronde" data-tour="round" data-tip="${rtip}" aria-label="${rtip}">${ico('clock')}<span class="lg">${chipL[0]}</span><span class="sm">${chipL[1]}</span></a>
      <span class="sp"></span>
      <span class="pill warn fict" data-tip="${L('Alle schepen, mensen en bedragen in dit prototype zijn verzonnen.', 'All vessels, people and amounts in this prototype are made up.')}">${L('Fictieve cijfers', 'Fictitious figures')}</span>
      <button type="button" class="avatar" id="ub" data-act="lay" data-v="user" aria-haspopup="dialog" aria-expanded="${OPEN === 'user'}" aria-controls="userp" data-tour="user" aria-label="${L('Gebruikersmenu', 'User menu')}: ${u.naam}, ${u.rol.toLowerCase()}">${ini(u.naam)}</button>
      ${ctxP(cmp, p)}${userP(u)}`;
  }
  function ctxP(cmp, p) {
    const btn = (id, act, v, on, l) => H`<button type="button" id="${id}" data-act="${act}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
    return H`<div id="ctxp" class="lay ctxp" role="dialog" aria-labelledby="ctxp-h" ${OPEN === 'ctx' ? '' : raw('hidden')}>
      <h2 id="ctxp-h">${L('Wat je bekijkt', 'What you are viewing')}</h2>
      <div class="lgrp"><span class="ll" id="cv-l">${L('Versie', 'Version')}</span><div class="seg" role="group" aria-labelledby="cv-l">${B.VERS.map(v => btn('cv-' + v.id, 'ver', v.id, S.ver === v.id, v.naam))}</div></div>
      <div class="lgrp"><span class="ll" id="cc-l">${L('Vergelijken met', 'Compare with')}</span><div class="seg" role="group" aria-labelledby="cc-l">${B.VERS.filter(v => v.id !== S.ver).map(v => btn('cc-' + v.id, 'cmp', v.id, cmp === v.id, v.naam))}</div></div>
      <div class="lgrp"><span class="ll" id="cp-l">${L('Periode', 'Period')}</span><div class="seg pers" role="group" aria-labelledby="cp-l">${Object.keys(PER).map(k => btn('cp-' + k, 'per', k, p.k === k, PER[k][0]))}</div></div>
      <p class="note">${L('Geldt voor alle rapporten en analyses. De invoerschermen tonen altijd alle maanden. Stand 14 april 2027, actuals t/m maart.', 'Applies to all reports and analyses. The input screens always show every month. As of 14 April 2027, actuals to March.')}</p>
      <div class="lrow"><button type="button" class="btn sm pri" data-act="lay" data-v="">${L('Klaar', 'Done')}</button></div></div>`;
  }
  function userP(u) {
    return H`<div id="userp" class="lay userp" role="dialog" aria-labelledby="userp-h" ${OPEN === 'user' ? '' : raw('hidden')}>
      <div class="uhead"><span class="avatar lg" aria-hidden="true">${ini(u.naam)}</span><div><b id="userp-h">${u.naam}</b><span class="note">${u.rol} · ${u.team}</span></div></div>
      <div class="usec"><h3>${L('Bekijk als', 'View as')} <span class="pill">prototype</span></h3>
        <div class="roles">${Object.values(USERS).map(x => H`<button type="button" id="role-${x.id}" data-act="role" data-v="${x.id}" aria-pressed="${S.role === x.id}"><span class="avatar sm" aria-hidden="true">${ini(x.naam)}</span><span><b>${x.naam}</b><small>${x.rol}${x.id === 'tnk' ? ' · Tankers' : ''}</small></span></button>`)}</div>
        <p class="note">${L('In de echte tool log je in met je eigen account en heb je één vaste rol.', 'In the real tool you sign in with your own account and have one fixed role.')}</p></div>
      <div class="usec">
        <div class="urow"><span id="lang-l">${L('Taal', 'Language')}</span><div class="seg lang" role="group" aria-labelledby="lang-l"><button type="button" id="lang-nl" data-act="lang" data-v="nl" aria-pressed="${I.lang === 'nl'}" lang="nl">NL</button><button type="button" id="lang-en" data-act="lang" data-v="en" aria-pressed="${I.lang === 'en'}" lang="en">EN</button></div></div>
        <div class="urow"><span id="zoom-l">${L('Weergavegrootte', 'Display size')}</span><div class="seg zoom" role="group" aria-labelledby="zoom-l"><button type="button" id="zoom-dn" data-act="zoom" data-v="-1" aria-label="${L('Kleiner', 'Smaller')}" ${S.zoom <= ZOOMS[0] ? raw('disabled') : ''}>A−</button><button type="button" id="zoom-0" data-act="zoom" data-v="0" aria-label="${L(`Nu ${S.zoom}%; terug naar 100%`, `Now ${S.zoom}%; back to 100%`)}">${S.zoom}%</button><button type="button" id="zoom-up" data-act="zoom" data-v="1" aria-label="${L('Groter', 'Larger')}" ${S.zoom >= ZOOMS[ZOOMS.length - 1] ? raw('disabled') : ''}>A+</button></div></div>
        <div class="urow"><span id="uitl-l">${L('Uitleg op de schermen', 'Explanations on screens')}</span><button type="button" class="switch" id="uitl" role="switch" aria-checked="${S.uitleg}" aria-labelledby="uitl-l" data-act="uitleg"><i></i></button></div>
        <p class="note">${L('Grootte en uitleg onthoudt de tool per gebruiker.', 'Size and explanations are remembered per user.')}</p>
        <a class="uitem" href="#begrippen">${ico('book')}<span>${L('Begrippenlijst', 'Glossary')}</span></a>
        <button type="button" class="uitem" id="tourb" data-act="tour">${ico('help')}<span>${L('Rondleiding starten', 'Start the tour')}</span></button></div>
      <div class="usec"><h3>Prototype</h3><p class="note">${L('Alle schepen, mensen en bedragen zijn verzonnen. Je wijzigingen blijven alleen in deze browser bewaard.', 'All vessels, people and amounts are made up. Your changes are only kept in this browser.')}</p><button type="button" class="btn sm" data-act="reset">${L('Prototype terugzetten', 'Reset prototype')}</button></div></div>`;
  }
  // Lagen (contextpaneel, gebruikersmenu, 'Meer'): open/dicht zonder alles opnieuw te tekenen
  let OPEN = null;
  const LAYS = { ctx: ['#ctxp', '#ctxb'], user: ['#userp', '#ub'], more: ['#moresheet', '#bmore'] };
  function setLayer(v, back) {
    const prev = OPEN;
    OPEN = v || null;
    Object.entries(LAYS).forEach(([k, [p, b]]) => { const pe = $(p), be = $(b); if (pe) pe.hidden = OPEN !== k; if (be) be.setAttribute('aria-expanded', String(OPEN === k)); });
    if (OPEN) { const pe = $(LAYS[OPEN][0]), f = pe && (pe.querySelector('[aria-pressed=true]') || pe.querySelector('a[aria-current], button, a')); if (f) f.focus(); }
    else if (back && prev && $(LAYS[prev][1])) $(LAYS[prev][1]).focus();
  }
  function subScroll() {
    const ul = $('#subnav ul');
    if (!ul) return;
    const a = ul.querySelector('[aria-current]');
    if (a && (a.offsetLeft < ul.scrollLeft || a.offsetLeft + a.offsetWidth > ul.scrollLeft + ul.clientWidth)) ul.scrollLeft = a.offsetLeft - 32;
    const upd = () => { ul.classList.toggle('fl', ul.scrollLeft > 2); ul.classList.toggle('fr', ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 2); };
    ul.onscroll = upd; upd();
  }
  function soonH(r) {
    const d = SOON[r] || [['', ''], []];
    return H`<div class="vh"><div><h1>${routeLabel(r)}</h1><p>${L('Dit scherm wordt gebouwd', 'This screen is being built')}</p></div></div>
      <section class="card soonc"><span class="soonic" aria-hidden="true">${ico(ITEM[r][2])}</span><div><h2>${L('Komt in de volgende versie van het prototype', 'Coming in the next version of the prototype')}</h2><p>${L(...d[0])}</p>${d[1].length ? H`<p class="note">${L('Tot die tijd vind je verwante cijfers hier:', 'Until then, related figures are here:')} ${d[1].map((x, i) => H`${i ? ' · ' : ''}<a href="#${x}">${routeLabel(x)}</a>`)}</p>` : ''}</div></section>`;
  }

  const V = {}, ACT = {}, CHGH = {}, HOOKS = [];
  // Tekenen binnen B.balScope: de balans per versie wordt één keer per scherm berekend
  function render(keep) { return B.balScope(() => draw(keep)); }
  function draw(keep) {
    clearTimeout(rq); rq = 0;
    const ae = document.activeElement;
    let foc = S.nextFocus;
    if (!foc && keep && ae && ae.closest && ae.closest('#view') && ae.dataset && ae.dataset.k) foc = { k: ae.dataset.k, m: ae.dataset.m, d: ae.dataset.dock || '' };
    const shellFoc = ae && ae.id && ae.closest && ae.closest('#side, #top, #bnav, #subnav') ? ae.id : null;
    const navFoc = !keep && !shellFoc && ae && ae.closest && !!ae.closest('#nav, #bnav, #subnav, .lay');
    S.nextFocus = null;
    const gw = $('.grid-wrap'), gs = keep && gw ? [gw.scrollLeft, gw.scrollTop] : null, ws = window.scrollY;
    CH = {};
    if (!V[S.route] && !ITEM[S.route]) S.route = 'start';
    if (S.route === 'beheer' && !U().admin) S.route = 'start';
    LASTIN[(GRP[S.route] || NAV[0])[0]] = S.route;
    layout();
    const bd = badges();
    $('#side').setAttribute('aria-label', L('Hoofdmenu', 'Main menu'));
    $('#bnav').setAttribute('aria-label', L('Hoofdmenu', 'Main menu'));
    $('.brand small').textContent = L('prototype voor budget en forecast', 'budget and forecast prototype');
    $('#nav').innerHTML = navH(bd).s;
    $('#top').innerHTML = topH().s;
    $("#subnav").innerHTML = String(subH(bd));
    $('#bnav').innerHTML = bnavH(bd).s;
    $('#view').innerHTML = (V[S.route] ? V[S.route].render() : soonH(S.route)).s;
    drawCharts();
    subScroll();
    if (keep) {
      const g2 = $('.grid-wrap');
      if (g2 && gs) { g2.scrollLeft = gs[0]; g2.scrollTop = gs[1]; }
      window.scrollTo(0, ws);
      if (foc) {
        const el = $(`#view [data-k="${foc.k}"][data-m="${foc.m}"]${foc.d ? `[data-dock="${foc.d}"]` : ''}`);
        if (el) el.focus({ preventScroll: true });
      }
    } else window.scrollTo(0, 0);
    if (shellFoc) { const el = document.getElementById(shellFoc); if (el && el.getClientRects().length) el.focus({ preventScroll: true }); }
    else if (navFoc) $('#view').focus({ preventScroll: true });
    if (V[S.route] && V[S.route].after) V[S.route].after();
    HOOKS.forEach(f => f());
  }
  function go(route) { if (location.hash !== '#' + route) location.hash = route; else { S.route = route; render(); } }

  // Uitleg bovenaan een scherm: één zin plus 'Meer'. A.uitleg(kort, meer); de oude vorm A.uitleg(tekst) werkt nog
  // (een lange tekst wordt dan zelf na de eerste zin gesplitst).
  const UM = {};
  function split1(t) {
    const re = /[.!?](?=\s+[A-Z0-9“‘"'(])/g;
    let m;
    while ((m = re.exec(t))) {
      const i = m.index + 1, w = t.slice(0, i).split(/\s/).pop().toLowerCase();
      if (i < 30 || /^(t\.o\.v|bijv|o\.a|incl|excl|ca|resp|e\.g|i\.e|vs|etc|nr|max|min|t\/m)\.$/.test(w)) continue;
      return [t.slice(0, i), t.slice(i).trim()];
    }
    return [t, ''];
  }
  function uitleg(short, more) {
    if (!S.uitleg) return '';
    if (more == null && typeof short === 'string' && short.length > 150) [short, more] = split1(short);
    const open = !!UM[S.route];
    return H`<div class="uitleg"><div><p>${short}${more ? H` <button type="button" class="umore" data-act="uitmore" aria-expanded="${open}">${open ? L('Minder', 'Less') : L('Meer', 'More')}</button>` : ''}</p>${more ? H`<p class="more" ${open ? '' : raw('hidden')}>${more}</p>` : ''}</div></div>`;
  }
  ACT.uitmore = () => {
    const open = !UM[S.route];
    UM[S.route] = open;
    $$('#view .uitleg').forEach(u => {
      const b = u.querySelector('[data-act=uitmore]'), m = u.querySelector('.more');
      if (b) { b.setAttribute('aria-expanded', String(open)); b.textContent = open ? L('Minder', 'Less') : L('Meer', 'More'); }
      if (m) m.hidden = !open;
    });
  };

  /* ---------- invoerraster ---------- */
  // Schepen: de regels van het template (B.TL, zoals in de Fabric-proef). Regelnamen in het Engels, in beide talen.
  // Rij: sec = blok, secT = totaal van het blok (blijft staan bij inklappen), sub = deelgroep (klapt in tot subT), ov = vast bedrag mogelijk,
  // neg = negatief toegestaan, ratio = verhouding (jaar en kwartaal opnieuw uit de totalen), src = komt van een ander scherm.
  const VUNIT = { days: 'dagen', rate: 'USD/dag', amount: 'USD', pct: '%', count: 'aantal' };
  const VPOS = ['TRPCT', 'UTIL', 'TCE', 'EMPF', 'EMPU', 'EMP', 'OPD', 'HIRE', 'CH', 'CTC', 'RELREV', 'GR', 'NRF', 'NRU', 'NR', 'TR', 'TRMARGIN', 'NRX', 'TRX'];
  const VZERO = ['CAL', 'OPEXD', 'FLEET'];
  // Deelgroepen in OPEX: elk subtotaal klapt zijn eigen regels in (de Fabric-proef heeft er twee: Crew en Other)
  const VSUB = { CREW: ['FTE', 'WAGES', 'SOC', 'VICT', 'TRAV', 'CTRAV', 'TRAIN', 'MANN', 'OCREW'], MR: ['HULL', 'EQUIP', 'MACH', 'CSS', 'DEDUCT'], INSTOT: ['INSFEE', 'INS'], SMFTOT: ['SMFE', 'SMFI'], ICTTOT: ['ICT', 'ICTFEE'], OTHER: ['LUB', 'OOE'] };
  const VDAYS = ['EMPF', 'EMPU', 'UNEMP', 'HOT', 'COLD', 'OPL', 'UNPL', 'OPEXD'];
  const VROWS = [];
  B.TSEC.forEach(s => {
    VROWS.push({ g: s, sec: s, lit: 1 });
    B.TL.filter(r => r.s === s).forEach(r => VROWS.push({
      k: r.k, l: r.l, lit: 1, u: r.k === 'FTE' ? 'fte' : VUNIT[r.u], in: r.t === 'in' ? 1 : 0, ov: r.ov ? 1 : 0, neg: r.neg ? 1 : 0, f: r.f, src: r.src, sec: s,
      secT: B.TSECTOT[s] === r.k ? 1 : 0, sub: Object.keys(VSUB).find(g => VSUB[g].includes(r.k)) || null, subT: VSUB[r.k] ? 1 : 0,
      t: ['NR', 'OPEX', 'TR'].includes(r.k) ? 1 : 0, b: r.tot ? 1 : 0, det: r.det ? 1 : 0, ratio: r.t === 'ratio' ? 1 : 0, day: VDAYS.includes(r.k) ? 1 : 0,
      pct: r.u === 'pct' ? 1 : 0, dec: r.k === 'COMMPCT' ? 2 : r.k === 'FTE' ? 1 : 0, fav: VPOS.includes(r.k) ? 1 : VZERO.includes(r.k) ? 0 : -1,
      spread: r.t === 'in' && r.u === 'amount' ? 1 : 0
    }));
  });
  const VROW = Object.fromEntries(VROWS.filter(r => r.k).map(r => [r.k, r]));
  // Opex-categorieën in de W&V en rapporten; welke templateregels erin vallen staat in B.OPXT. Opslag in het Nederlands, tonen via tr().
  const OPXL = { crew: 'Bemanning', tech: 'Technisch onderhoud', stores: 'Stores & smeerolie', ins: 'Verzekeringen', mgmt: 'Management fee', oth: 'Overige opex' };
  // Formule van een berekende scheepscel met de getallen van die maand
  function vForm(c, k, m) {
    const sp = B.SPECK[k], val = x => fmtCell(VROW[x] || {}, c[x][m]);
    if (!sp) return '';
    if (sp.t === 'cal') return L(`Fleet ${F.n(c.FLEET[m])} × ${B.DIM[m]} dagen = ${val(k)}`, `Fleet ${F.n(c.FLEET[m])} × ${B.DIM[m]} days = ${val(k)}`);
    if (sp.t === 'sum') return sp.p.map(val).join(' + ') + (sp.n || []).map(x => ' − ' + val(x)).join('') + ' = ' + val(k);
    if (sp.t === 'mul') return `${val(sp.a)} × ${val(sp.b)} = ${val(k)}`;
    if (sp.t === 'fix') return `${F.n(sp.pct, 1)}% × ${val(sp.of)} = ${val(k)}`;
    if (!Number.isFinite(c[k][m])) return L('niet te berekenen: de deler is 0', 'cannot be calculated: the divisor is 0');
    const num = sp.n ? `(${sp.p.map(val).join(' + ')} − ${sp.n.map(val).join(' − ')})` : sp.p.map(val).join(' + ');
    return `${num} ÷ ${val(sp.den)} = ${val(k)}`;
  }
  // Afschrijving van nieuwe dokkingen in maand m, als tekst: kosten ÷ termijn van de soort, vanaf de maand na de dokking (dezelfde regel als B.calcAfs)
  function nwDockTxt(ver, vid, m) {
    if (m <= B.amOf(ver)) return L('In de actualmaanden zit de afschrijving van nieuwe dokkingen al in de invoer', 'In the actual months, depreciation of new drydockings is already in the input');
    const parts = B.docks(ver, vid).filter(r => sum(r.c) && B.doneM(r) < m).map(r => { const t = B.dtype(r.type), n = B.dterm(ver, r.type).mnd; return `${t.naam} ${F.n(sum(r.c))} ÷ ${n} = ${F.n(sum(r.c) / n)}`; });
    return parts.length ? parts.join(' + ') + L(' (vanaf de maand na de dokking)', ' (from the month after the drydocking)') : L('geen nieuwe dokking afgerond vóór deze maand', 'no new drydocking completed before this month');
  }
  // Vervangende dokking van een schip (B.calcAfs().stop) als tekst: wat er stopt en wat er wordt afgeboekt
  function stopTxt(a) {
    const st = a.stop; if (!st) return '';
    const nm = B.dtype(st.type).naam, rest = st.rest ? L(`afboeking restwaarde ${F.n(st.rest)} in ${MND[st.m]}`, `write-off of residual value ${F.n(st.rest)} in ${MND[st.m]}`) : st.over ? L(`geen restwaarde: al ${F.n(st.over)} meer afgeschreven dan de boekwaarde`, `no residual value: already ${F.n(st.over)} more depreciated than the book value`) : a.bv ? L('geen restwaarde over', 'no residual value left') : L('geen boekwaarde 1 jan ingevuld, dus geen afboeking', 'no book value at 1 Jan entered, so no write-off');
    return L(`${nm} klaar in ${MND[st.m]} vervangt de bestaande dokkingen: hun afschrijving stopt na ${MND[st.m]}; ${rest}`, `${nm} completed in ${MND[st.m]} replaces the existing drydockings: their depreciation stops after ${MND[st.m]}; ${rest}`);
  }
  // Verkocht schip (5.5): afschrijving en vloot stoppen na de verkoopmaand (kaart 1 van Balans & kasstroom)
  const saleStopTxt = a => (a.sold ? L(`Verkocht: afschrijving gestopt na verkoop in ${MND[a.sold.m]}`, `Sold: depreciation stopped after the sale in ${MND[a.sold.m]}`) : '');
  // Regels op Schepen die uit een ander scherm komen: waarheen de link gaat, en de opbouw van een maand
  const SRCGO = { afs: 'afs', dock: 'dokken' };
  const srcName = go => (go === 'afs' ? L('Afschrijvingen & activa', 'Depreciation & assets') : L('Dokkingen', 'Drydockings'));
  function srcForm(ver, vid, k, m) {
    if (!vid) return L('som van de schepen; per schip overgenomen', 'sum of the vessels; taken over per vessel');
    if (k === 'DEPV') return L(`afschrijving van het schip, per maand ingevuld = ${F.n(B.calcAfs(ver, vid).sch[m])}`, `depreciation of the vessel, entered by month = ${F.n(B.calcAfs(ver, vid).sch[m])}`);
    if (k === 'DEPDD') {
      const a = B.calcAfs(ver, vid);
      const af = a.af[m] ? L(` + afboeking restwaarde ${F.n(a.af[m])}`, ` + write-off of residual value ${F.n(a.af[m])}`) : '', st = a.stop && m >= a.stop.m && m > B.amOf(ver) ? ' · ' + stopTxt(a) : '';
      return L(`bestaande dokkingen ${F.n(a.dok[m])} (ingevuld) + nieuwe dokkingen ${F.n(a.nw[m])} (berekend)${af} = ${F.n(a.dok[m] + a.nw[m] + a.af[m])} · nieuwe dokkingen: ${nwDockTxt(ver, vid, m)}${st}`,
        `existing drydockings ${F.n(a.dok[m])} (entered) + new drydockings ${F.n(a.nw[m])} (calculated)${af} = ${F.n(a.dok[m] + a.nw[m] + a.af[m])} · new drydockings: ${nwDockTxt(ver, vid, m)}${st}`);
    }
    if (k === 'DDEXP') {
      const ds = B.docks(ver, vid).filter(r => +r.c[m]);
      return ds.length ? ds.map(r => `${B.dtype(r.type).naam} ${F.n(+r.c[m])}`).join(' + ') + (ds.length > 1 ? ` = ${F.n(ds.reduce((a, r) => a + +r.c[m], 0))}` : '') : L('geen dokkosten in deze maand', 'no drydock costs this month');
    }
    return '';
  }
  // Wat de berekening zou geven zonder vast bedrag (charter hire, commissie, C&O fee)
  const vCalc = (c, k, m) => { const sp = B.SPECK[k]; return sp.t === 'mul' ? (sp.pct ? c[sp.a][m] / 100 : c[sp.a][m]) * c[sp.b][m] : sp.t === 'fix' ? sp.pct / 100 * c[sp.of][m] : c[k][m]; };
  const GROWS = [
    { g: 'Personeel' },
    { k: 'fte', l: 'FTE', u: 'fte', in: 1, dec: 1, fav: -1 },
    { k: 'ext', l: 'waarvan inhuur', u: 'fte', in: 1, dec: 1, fav: -1, f: 'Inhuur en uitzendkrachten, onderdeel van de FTE hierboven' },
    { k: 'cpf', l: 'Loonkosten per FTE', u: 'USD/maand', in: 1, fav: -1 },
    { k: 'sal', l: 'Salarissen', u: 'USD', f: 'FTE × loonkosten per FTE', fav: -1 },
    { k: 'socp', l: 'Sociale lasten', u: '%', in: 1, dec: 1, fav: -1 },
    { k: 'soc', l: 'Sociale lasten', u: 'USD', f: 'salarissen × sociale lasten %', fav: -1 },
    { k: 'othp', l: 'Overige personeelskosten', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'pers', l: 'Personeelskosten', u: 'USD', f: 'salarissen + sociale lasten + overige', b: 1, fav: -1 },
    { g: 'Overige kosten' },
    { k: 'huis', l: 'Huisvesting', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'ict', l: 'ICT en licenties', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'adv', l: 'Advies en audit', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'reis', l: 'Reizen', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'ovk', l: 'Overige kosten', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'tot', l: 'Totaal G&A', u: 'USD', f: 'personeelskosten + overige kosten', t: 1, fav: -1 },
    { k: 'gpf', l: 'G&A per FTE', u: 'USD/maand', f: 'totaal G&A ÷ FTE', fav: -1 }
  ];
  const TROWS = [
    { g: 'Onder het EBITDA' },
    { k: 'oi', l: 'Overige bedrijfsopbrengsten', u: 'USD', in: 1, fav: 1, spread: 1, f: 'Bijvoorbeeld boekwinst bij verkoop van een schip' },
    { k: 'fi', l: 'Financiële baten', u: 'USD', in: 1, fav: 1, spread: 1 },
    { k: 'fe', l: 'Rentelasten', u: 'USD', in: 1, fav: -1, spread: 1 },
    { k: 'fx', l: 'Koersverschillen', u: 'USD', in: 1, fav: 1, spread: 1, f: 'Positief = winst' },
    { k: 'tax', l: 'Belastingen', u: 'USD', in: 1, fav: -1, spread: 1, f: 'Vooral tonnageheffing' }
  ];
  // Dokkingen: per dokregel; Afschrijvingen & activa: per schip en per overig activum
  const DKROWS = [
    { k: 'd', l: 'Dokdagen', u: 'dagen', in: 1, fav: -1 },
    { k: 'c', l: 'Dokkosten', u: 'USD', in: 1, spread: 1, fav: -1 }
  ];
  const AFROWS = [
    { k: 'sch', l: 'Afschrijving schip', u: 'USD', in: 1, spread: 1, fav: -1 },
    { k: 'dok', l: 'Afschrijving bestaande dokkingen', u: 'USD', in: 1, spread: 1, fav: -1, f: 'Dokkingen van vóór dit jaar; stopt na een vervangende dokking' },
    { k: 'nw', l: 'Afschrijving nieuwe dokkingen', u: 'USD', fav: -1, f: 'kosten ÷ termijn, na de dokking' },
    { k: 'af', l: 'Afboeking restwaarde dokkingen', u: 'USD', fav: -1, f: 'boekwaarde 1 jan − afschrijving t/m de vervangende dokking' },
    { k: 'tot', l: 'Afschrijving totaal', u: 'USD', b: 1, fav: -1, f: 'schip + bestaande + nieuwe dokkingen + afboeking' }
  ];
  const OAROWS = [
    { k: 'cap', l: 'Investering', u: 'USD', in: 1, spread: 1, fav: -1, f: 'Gaat naar de kasstroom' },
    { k: 'dep', l: 'Afschrijving', u: 'USD', in: 1, spread: 1, fav: -1 }
  ];
  const fmtCell = (r, x) => (x == null || isNaN(x) ? '' : r.pct ? F.n(x, r.dec || 1) + '%' : F.n(x, r.dec || 0));
  const fmtIn = r => x => F.n(x, r.dec || 0);
  const FORM = {
    cc: {
      sal: (c, m) => `${F.n(c.fte[m], 1)} FTE × ${F.n(c.cpf[m])} = ${F.n(c.sal[m])}`,
      cpf: (c, m) => `${F.n(c.sal[m])} ÷ ${F.n(c.fte[m], 1)} FTE = ${F.n(c.cpf[m])}`,
      socp: (c, m) => `${F.n(c.soc[m])} ÷ ${F.n(c.sal[m])} = ${F.n(c.socp[m], 1)}%`,
      soc: (c, m) => `${F.n(c.sal[m])} × ${F.n(c.socp[m], 1)}% = ${F.n(c.soc[m])}`,
      pers: (c, m) => `${F.n(c.sal[m])} + ${F.n(c.soc[m])} + ${F.n(c.othp[m])} = ${F.n(c.pers[m])}`,
      tot: (c, m) => `${F.n(c.pers[m])} + ${['huis', 'ict', 'adv', 'reis', 'ovk'].map(k => F.n(c[k][m])).join(' + ')} = ${F.n(c.tot[m])}`,
      gpf: (c, m) => `${F.n(c.tot[m])} ÷ ${F.n(c.fte[m], 1)} FTE = ${F.n(c.gpf[m])}`
    }
  };
  // Planningsmethode per regel: driver (standaard) of bedrag per maand. mk = sleutel van de methode in B.data[versie].meth,
  // drvK = de driverregel, amtK = de bedragregel (zelfde sleutel in de opslag en in de uitkomst van de rekenkern).
  // one: driver en bedrag delen één regel in het raster (opex); anders wordt de driverregel berekend (calcF).
  const MDEF = { // schepen plannen sinds versie 6 volgens het template, zonder wisselbare methode
    cc: {
      sal: { drvK: 'cpf', amtK: 'sal', l: 'Salarissen', drv: 'Driver (FTE × loonkosten per FTE)', calcF: 'salarissen ÷ FTE' },
      soc: { drvK: 'socp', amtK: 'soc', l: 'Sociale lasten', drv: 'Driver (% van salarissen)', calcF: 'sociale lasten ÷ salarissen' }
    }
  };
  const mGrp = kind => (kind === 'v' ? 'v' : 'ga');
  function mRows(kind, id, rows, ver = S.ver) {
    const D = MDEF[kind];
    if (!D) return rows;
    const mt = B.methOf(ver, mGrp(kind), id);
    return rows.map(r => {
      if (r.g) return r;
      for (const mk in D) {
        const d = D[mk], amt = mt[mk] === 'amt';
        if (r.k === d.drvK) {
          if (!amt) return { ...r, mk, meth: 'drv' };
          if (d.one) return { ...r, k: d.amtK, u: 'USD', spread: 1, mk, meth: 'amt', f: 'Bedrag per maand; per dag = bedrag ÷ kalenderdagen' };
          const { in: _in, ...rest } = r;
          return { ...rest, f: d.calcF };
        }
        if (r.k === d.amtK && amt) { const { f: _f, ...rest } = r; return { ...rest, in: 1, spread: 1, mk, meth: 'amt' }; }
      }
      return r;
    });
  }
  const mName = (d, x) => (x === 'amt' ? tr('Bedrag per maand') : tr(d.drv));
  async function setMeth(mk) {
    const o = S.gctx, d = o && MDEF[o.kind] && MDEF[o.kind][mk];
    $('#pop').hidden = true;
    if (!d) return;
    if (!canEdit(o.unitId)) { toast(lockMsg(o.unitId)); return; }
    const ver = S.ver, grp = mGrp(o.kind), mt = B.methOf(ver, grp, o.id), cur = mt[mk] === 'amt' ? 'amt' : 'drv', nu = cur === 'amt' ? 'drv' : 'amt';
    const calc = () => (o.kind === 'v' ? B.calcV(ver, o.id) : B.calcCC(ver, o.id));
    const c = calc(), nowY = c.fy[d.amtK];
    let thenY = nowY;
    if (nu === 'drv') { const M = B.data[ver].meth[grp][o.id]; delete M[mk]; thenY = calc().fy[d.amtK]; M[mk] = 'amt'; }
    const lab = tr(d.l), ctx = tr(o.ctx), drv = mName(d, 'drv');
    const body = nu === 'amt'
      ? H`<p>${L(`Je plant ${lab.toLowerCase()} voor ${ctx} voortaan als bedrag per maand, in plaats van met de driver: ${drv.replace(/^Driver \(|\)$/g, '')}.`, `You will plan ${lab.toLowerCase()} for ${ctx} as an amount per month instead of with the driver: ${drv.replace(/^Driver \(|\)$/g, '')}.`)}</p><p>${L('De huidige uitkomst wordt als bedrag ingevuld, dus de cijfers veranderen niet. De drivers blijven bewaard, zodat je later terug kunt. Kerncijfers zoals opex per dag, commissie % en loonkosten per FTE rekent de tool voortaan uit het bedrag.', 'The current outcome is filled in as the amount, so the figures do not change. The drivers are kept, so you can switch back later. Key figures such as opex per day, commission % and salary cost per FTE are then calculated from the amount.')}</p>`
      : H`<p>${L(`Je plant ${lab.toLowerCase()} voor ${ctx} weer met de driver: ${drv.replace(/^Driver \(|\)$/g, '')}.`, `You will plan ${lab.toLowerCase()} for ${ctx} with the driver again: ${drv.replace(/^Driver \(|\)$/g, '')}.`)}</p><p>${L('De drivers van vóór de omschakeling gelden weer. De bedragen per maand blijven bewaard, maar tellen niet meer mee.', 'The drivers from before the switch apply again. The amounts per month are kept but no longer count.')}</p><p class="note">${L(`Jaarbedrag nu ${F.n(nowY)} USD, met de driver ${F.n(thenY)} USD (Δ ${F.dn(thenY - nowY)}).`, `Annual amount now USD ${F.n(nowY)}, with the driver USD ${F.n(thenY)} (Δ ${F.dn(thenY - nowY)}).`)}</p>`;
    const fd = await ask(L(`${lab}: planningsmethode`, `${lab}: planning method`), body, nu === 'amt' ? L('Bedrag per maand gebruiken', 'Use amount per month') : L('Terug naar de driver', 'Back to the driver'));
    if (!fd) return;
    const ch = [{ path: ['meth', grp, o.id, mk], v: nu === 'amt' ? 'amt' : undefined, quiet: 1 }];
    if (nu === 'amt') ch.push({ path: [grp, o.id, d.amtK], v: c[d.amtK].slice(), quiet: 1 });
    logEvt({ unit: o.unitId, obj: o.ctx, regel: d.l, van: cur === 'amt' ? 'Bedrag per maand' : d.drv, naar: nu === 'amt' ? 'Bedrag per maand' : d.drv, soort: 'Invoer', note: 'Planningsmethode gewijzigd' });
    apply(ch, `${ctx} · ${lab}: ${mName(d, nu)}`);
    toast(L(`${lab}: ${mName(d, nu).toLowerCase()}`, `${lab}: ${mName(d, nu).toLowerCase()}`));
  }

  const isAct = m => m <= B.amOf(S.ver);
  // Eigenschappen die per rij kunnen afwijken van het raster (Dokkingen, Afschrijvingen & activa: groepen met elk hun eigen gegevens).
  // Rij: r.id = unieke sleutel in het raster (standaard r.k), r.cur / r.cmp = { k: [12], fy: { k } } (r.cmp: null = geen vergelijking),
  // r.p = pad naar de maandreeks, r.ed(m) / r.na(m), r.ctx = object voor logboek en celbalk, r.ck = sleutel van de opmerking,
  // r.gh = eigen kop van een groep (H-inhoud), r.gt = platte tekst van die kop (kopiëren), r.fx(m) = formuletekst van een berekende cel.
  const gRk = r => r.id || r.k;
  const gCur = (o, r) => r.cur || o.cur;
  const gCmp = (o, r) => ('cmp' in r ? r.cmp : o.cmp);
  const gPath = (o, r) => r.p || [...o.path, r.k];
  const gEd = (o, r, m) => (r.ed ? r.ed(m) : o.editable(m));
  const gNa = (o, r, m) => (r.na ? r.na(m) : !!(o.na && o.na(m)));
  const gCtx = (o, r) => r.ctx || o.ctx;
  const gCk = (o, r) => r.ck || cmKey(`${o.kind}:${o.id}:${r.k}`);
  const gRow = (o, k) => o.rows.find(x => !x.g && !x.gh && gRk(x) === k);
  const rl = r => (r.lit ? r.l : tr(r.l)), rg = r => (r.lit ? r.g : tr(r.g)); // lit: regelnamen van het template blijven Engels
  // Extra opties (schepen): o.pre = kolommen van de vergelijking vóór de maanden [{ l, idx }] met o.preVal(r, cp, idx);
  // o.fold = { sec(blok), sub(subtotaal) } → ingeklapt?; o.gap = verschil in dagen per maand (rood als ≠ 0); o.tcls = extra klassen van de tabel;
  // o.lgx = extra legenda (H). Rijen met r.ov krijgen een invoercel voor een vast bedrag (oranje als het is ingevuld).
  function grid(o) {
    S.gctx = o;
    const vlab = B.short(S.ver), pre = o.pre || [], noCf = pre.some(c => c.idx.length === 12), info = k => (window.APP.info ? window.APP.info(k) : '');
    const ncol = 14 + pre.length + (o.cmp ? (noCf ? 1 : 2) : 0), yrL = L('jaar', 'year'), gap = o.gap || [], fo = o.fold, cpAll = o.cmp;
    const offTip = m => L(`Dagen tellen niet op: OPEX days zijn ${F.n(Math.abs(gap[m]))} ${gap[m] > 0 ? 'meer' : 'minder'} dan Calendar days`, `Days do not add up: OPEX days are ${F.n(Math.abs(gap[m]))} ${gap[m] > 0 ? 'more' : 'fewer'} than calendar days`);
    const head = H`<thead><tr><th class="rl" scope="col">${L('Regel', 'Line')}</th>${pre.map((c, i) => H`<th scope="col" class="pv${i === pre.length - 1 ? ' pvl' : ''}">${c.l}<small>${o.cmpLabel}</small></th>`)}${M12.map(m => H`<th scope="col" class="${isAct(m) ? 'act' : ''}${gap[m] ? ' off' : ''}" ${gap[m] ? raw(`data-tip="${esc(offTip(m))}"`) : ''}>${MND[m]}<small>${isAct(m) ? 'actual' : B.isBu(S.ver) ? 'budget' : 'forecast'}</small></th>`)}<th scope="col">${vlab}<small>${yrL}</small></th>${o.cmp ? H`${noCf ? '' : H`<th scope="col">${o.cmpLabel}<small>${yrL}</small></th>`}<th scope="col">Δ<small>${yrL}</small></th>` : ''}</tr></thead>`;
    const vis = !fo ? o.rows : o.rows.filter(r => (r.g || r.gh ? true : fo.sec(r.sec) ? !!r.secT : !(r.sub && fo.sub(r.sub))));
    o.vis = vis;
    const rows = vis.map(r => {
      if (r.g || r.gh) {
        if (!(fo && r.sec)) return H`<tr class="g${r.gc ? ' ' + r.gc : ''}"><th class="rl" colspan="${ncol}" scope="rowgroup">${r.gh || rg(r)}</th></tr>`;
        const f = fo.sec(r.sec), nm = rg(r);
        return H`<tr class="g sec"><th class="rl" colspan="${ncol}" scope="rowgroup"><button type="button" class="fold" data-act="vfold" data-v="${r.sec}" aria-expanded="${!f}" data-tip="${f ? L('Uitklappen', 'Expand') : L('Inklappen', 'Collapse')}"><span class="fbox" aria-hidden="true">${f ? '+' : '−'}</span>${nm}</button>${f ? H`<span class="fnote">${L('ingeklapt', 'collapsed')}${o.rows.some(x => x.sec === r.sec && x.secT) ? L(' · alleen het totaal', ' · total only') : ''}</span>` : ''}</th></tr>`;
      }
      const ckey = gCk(o, r), cm = ST.CM[ckey], ovr = r.ov && !r.ro, anyEd = (r.in || ovr) && M12.some(m => gEd(o, r, m) && !gNa(o, r, m)), lab = rl(r), rk = gRk(r), cur = gCur(o, r), cp = gCmp(o, r);
      const md = r.mk && MDEF[o.kind] && MDEF[o.kind][r.mk], mtxt = r.meth === 'amt' ? L('bedrag', 'amount') : 'driver';
      const mtip = md ? L(`Planningsmethode: ${mName(md, r.meth).toLowerCase()}`, `Planning method: ${mName(md, r.meth).toLowerCase()}`) : '';
      const mchip = !md ? '' : anyEd ? H`<button type="button" class="meth ${r.meth}" data-act="meth" data-k="${r.mk}" data-tip="${mtip}. ${L('Klik om te wisselen.', 'Click to switch.')}" aria-label="${mtip}. ${L(`Wisselen naar ${r.meth === 'amt' ? 'driver' : 'bedrag per maand'}`, `Switch to ${r.meth === 'amt' ? 'driver' : 'amount per month'}`)}">${mtxt}</button>` : H`<span class="meth ${r.meth}" tabindex="0" data-tip="${mtip}">${mtxt}</span>`;
      const sf = fo && r.subT ? fo.sub(r.k) : null;
      const fbtn = sf == null ? '' : H`<button type="button" class="fold sm" data-act="vsub" data-v="${r.k}" aria-expanded="${!sf}" aria-label="${sf ? L(`${lab}: regels uitklappen`, `${lab}: expand lines`) : L(`${lab}: regels inklappen`, `${lab}: collapse lines`)}" data-tip="${sf ? L('Regels uitklappen', 'Expand lines') : L('Regels inklappen', 'Collapse lines')}"><span class="fbox" aria-hidden="true">${sf ? '+' : '−'}</span></button>`;
      const label = H`<th class="rl" scope="row">${anyEd ? H`<button class="rowm" data-act="rowmenu" data-k="${rk}" aria-label="${L(`Acties voor ${lab}`, `Actions for ${lab}`)}" data-tip="${r.ov ? L('Vaste bedragen wissen, opmerking, historie', 'Clear fixed amounts, comment, history') : L('Verdelen, kopiëren, overnemen, methode, opmerking', 'Spread, copy, take over, method, comment')}">⋯</button>` : ''}<span class="ln">${fbtn}${lab}<em>${tr(r.u)}</em>${mchip}${cm ? H`<span class="flag" tabindex="0" data-tip="${cm.wie} (${td(cm.op)}): ${tr(cm.t)}" aria-label="${L('Opmerking', 'Comment')}"></span>` : ''}</span>${r.go ? H`<small class="srcl"><button type="button" class="lnk" data-act="task" data-a="${r.go}" data-v="${r.gov}" data-tip="${L(`Hier alleen te lezen; invullen op ${srcName(r.go)}`, `Read-only here; fill in on ${srcName(r.go)}`)}">${tr(r.f)} →</button></small>` : r.f ? H`<small>${tr(r.f)}</small>` : ''}</th>`;
      const ariaL = r.ctx && r.ctx !== o.ctx ? `${tr(r.ctx)} · ${lab}` : lab;
      const pv = pre.map((c, i) => H`<td class="pv${i === pre.length - 1 ? ' pvl' : ''}">${cp ? fmtCell(r, o.preVal(r, cp, c.idx)) : '–'}</td>`);
      const cells = M12.map(m => {
        if (gNa(o, r, m)) return H`<td class="na" data-k="${rk}" data-m="${m}" tabindex="-1">–</td>`;
        const x = cur[r.k][m], sus = gap[m] && r.day ? ' sus' : '', isOv = !!(cur.ovr && cur.ovr[r.k] && cur.ovr[r.k][m]);
        if ((r.in || ovr) && gEd(o, r, m)) {
          const chg = ST.CHG[[S.ver, ...gPath(o, r), m].join(':')];
          return H`<td class="i${r.ov ? ' ov' : ''}${isOv ? ' set' : ''}${sus}"><input class="c${chg ? ' chg' : ''}" inputmode="decimal" autocomplete="off" data-k="${rk}" data-m="${m}" value="${fmtIn(r)(x)}" aria-label="${ariaL} ${MND[m]}${isOv ? L(' (vast bedrag)', ' (fixed amount)') : ''}"></td>`;
        }
        return H`<td class="${isAct(m) ? 'act' : ''}${r.go && !isAct(m) ? 'src' : ''}${r.lk && !isAct(m) && r.lk(m) ? 'lkd' : ''}${isOv ? ' ovr' : ''}${sus}" data-k="${rk}" data-m="${m}" tabindex="-1">${fmtCell(r, x)}</td>`;
      });
      let tail = H`<td class="fy" data-k="${rk}" data-m="fy" tabindex="-1">${fmtCell(r, cur.fy[r.k])}</td>`;
      if (cpAll) {
        if (cp) {
          const cv = cp.fy[r.k], d = cur.fy[r.k] - cv, fav = (r.fav || 0) * d;
          const eps = r.pct ? 0.05 : (r.dec ? 0.005 : 0.5);
          tail = H`${tail}${noCf ? '' : H`<td>${fmtCell(r, cv)}</td>`}<td class="${cls(fav, eps)}">${Number.isFinite(d) ? (r.pct ? F.dpp(d) : F.dn(d, r.dec || 0)) : ''}</td>`;
        } else tail = H`${tail}${noCf ? '' : H`<td class="muted" data-tip="${L(`Niet in ${o.cmpLabel}`, `Not in ${o.cmpLabel}`)}">–</td>`}<td class="${cls((r.fav || 0) * cur.fy[r.k], 0.5)}">${F.dn(cur.fy[r.k], r.dec || 0)}</td>`;
      }
      const rc = [r.t ? 't' : r.b ? 'b' : '', r.sub && !r.subT ? 'ind' : '', r.det ? 'det' : ''].filter(Boolean).join(' ');
      const row = H`<tr class="${rc}">${label}${pv}${cells}${tail}</tr>`;
      if (!(S.cmpRows && !o.noCmpRows && o.cmp && cp)) return row;
      return H`${row}<tr class="cmpr"><th class="rl" scope="row">↳ ${o.cmpLabel}</th>${M12.map(m => H`<td>${gNa(o, r, m) && !(o.cmpIn && o.cmpIn(m)) ? '–' : fmtCell(r, cp[r.k][m])}</td>`)}<td class="fy">${fmtCell(r, cp.fy[r.k])}</td><td></td><td></td></tr>`;
    });
    return H`<div class="celbar" id="celbar" aria-live="polite"><span class="ref">${L('Cel', 'Cell')}</span><span>${L('Klik op een cel om de formule, de herkomst en de vergelijking te zien.', 'Click a cell to see its formula, source and comparison.')}</span></div>
      <div class="grid-wrap" role="region" aria-label="${L(`Invoerraster ${tr(o.ctx)}`, `Input grid ${tr(o.ctx)}`)}" tabindex="0"><table class="gt${o.tcls ? ' ' + o.tcls : ''}">${head}<tbody>${rows}</tbody></table></div>
      <div class="legend"><span class="lgi">${info('in.grid')}${L('Over het raster', 'About the grid')}</span><span><i style="background:var(--in);border-color:var(--in-line)"></i>${L('Invoer', 'Input')}</span><span><i style="background:var(--act)"></i>${L('Actual, vergrendeld', 'Actual, locked')}</span><span><i style="background:var(--card)"></i>${L('Berekend', 'Calculated')}</span><span><i style="background:var(--card);box-shadow:inset 3px 0 0 var(--blue)"></i>${L('Gewijzigd in deze ronde', 'Changed in this cycle')}</span><span><span class="flag" style="margin:0 6px 0 0"></span>${L('Opmerking', 'Comment')}</span>${o.lgx || ''}${o.rows.some(r => r.mk) ? H`<span class="lgi"><span class="meth drv" aria-hidden="true">driver</span><span class="meth amt" aria-hidden="true">${L('bedrag', 'amount')}</span>${L('Planningsmethode', 'Planning method')}${info('in.meth')}</span>` : ''}<span>${L('Enter = cel omlaag · plak een blok uit Excel · Ctrl+Z = ongedaan maken', 'Enter = cell down · paste a block from Excel · Ctrl+Z = undo')}</span></div>`;
  }
  function celInfo(k, m) {
    const o = S.gctx, bar = $('#celbar');
    if (!o || !bar) return;
    const r = gRow(o, k);
    if (!r) return;
    k = r.k;
    const c = gCur(o, r), cp = gCmp(o, r), ctx = gCtx(o, r), fy = m === 'fy', mm = +m, x = fy ? c.fy[k] : c[k][mm];
    const yr = (B.ver(S.ver) || {}).jaar || 2027;
    const ref = `${tr(ctx)} · ${rl(r)} · ${fy ? L('jaar ', 'year ') + yr : MND[mm] + ' ' + yr}`;
    let what;
    if (!fy && gNa(o, r, mm)) what = L('Het schip is in deze maand niet in de vloot', 'The vessel is not in the fleet this month');
    else if (fy) what = r.ratio || r.pct || /\/dag|\/maand|%|fte/.test(r.u) ? (r.ratio ? L('Jaarwaarde, opnieuw berekend uit de jaartotalen', 'Annual value, recalculated from the annual totals') : r.k === 'FTE' ? L('Gemiddelde over de maanden', 'Average over the months') : L('Jaarwaarde, gewogen over de maanden', 'Annual value, weighted over the months')) : r.k === 'FLEET' ? L('Per maand: 1 = in de vloot', 'By month: 1 = in the fleet') : L('Som van de twaalf maanden', 'Sum of the twelve months');
    else if (r.ov && c.ovr && c.ovr[k] && c.ovr[k][mm]) what = L(`Vast bedrag, ingevuld in plaats van de berekening (berekend zou ${F.n(r.vc ? r.vc(mm) : vCalc(c, k, mm))} zijn)`, `Fixed amount, entered instead of the calculation (calculated would be ${F.n(r.vc ? r.vc(mm) : vCalc(c, k, mm))})`) + (gEd(o, r, mm) ? L(' · maak de cel leeg om weer uit te rekenen', ' · clear the cell to calculate again') : '');
    else if (mm <= B.amOf(S.ver) && r.in) what = L('Actual uit de administratie, vergrendeld', 'Actual from the accounting system, locked');
    else if (r.lk && r.lk(mm)) what = L('Vergrendeld: ', 'Locked: ') + r.lk(mm);
    else if (r.in) {
      const h = ST.LOG.find(e => e.soort === 'Invoer' && (e.ver || 'FC') === S.ver && I.nl(e.obj) === I.nl(ctx) && I.nl(e.regel) === I.nl(r.l) && I.nl(e.m) === I.M.nl[mm]);
      let mt = '';
      if (r.meth === 'amt') {
        const per = { comm: () => L(`${F.n(c.commp[mm], 2)}% van de charterhuur`, `${F.n(c.commp[mm], 2)}% of charter hire`), sal: () => L(`${F.n(c.cpf[mm])} per FTE`, `${F.n(c.cpf[mm])} per FTE`), soc: () => L(`${F.n(c.socp[mm], 1)}% van de salarissen`, `${F.n(c.socp[mm], 1)}% of salaries`) }[r.mk];
        mt = L(' · bedrag per maand', ' · amount per month') + ' = ' + (per ? per() : L(`${F.n(c[r.mk][mm])} USD per dag (÷ ${c.cal[mm]} kalenderdagen)`, `USD ${F.n(c[r.mk][mm])} per day (÷ ${c.cal[mm]} calendar days)`));
      } else if (r.meth === 'drv') mt = L(' · driver', ' · driver');
      if (r.mk && gEd(o, r, mm)) mt += L(' · methode wijzigen via ⋯', ' · change the method via ⋯');
      what = (gEd(o, r, mm) ? L('Invoer', 'Input') : L('Invoer, alleen lezen', 'Input, read-only')) + mt + (h ? L(` · gewijzigd door ${h.wie} op ${td(h.t)} (was ${tv(h.van, h.lg)})`, ` · changed by ${h.wie} on ${td(h.t)} (was ${tv(h.van, h.lg)})`) : L(' · niet gewijzigd in deze ronde', ' · not changed in this cycle'));
    } else if (r.go) what = L(`Uit ${srcName(r.go)}, hier alleen lezen: `, `From ${srcName(r.go)}, read-only here: `) + (r.fx(mm) || tr(r.f));
    else what = L('Berekend: ', 'Calculated: ') + ((!fy && r.fx && r.fx(mm)) || (FORM[o.kind] && FORM[o.kind][k] && FORM[o.kind][k](c, mm)) || tr(r.f) || '') + (r.ov && !fy && gEd(o, r, mm) ? L(' · je kunt hier een vast bedrag invullen', ' · you can enter a fixed amount here') : '');
    const cv = cp ? (fy ? cp.fy[k] : cp[k][mm]) : null;
    bar.innerHTML = H`<span class="ref">${ref}</span><span><b>${fmtCell(r, x)}${r.u === '%' ? '' : ' ' + tr(r.u)}</b> · ${what}${o.cmp ? (cp ? H` · ${o.cmpLabel}: ${fmtCell(r, cv)}` : H` · ${L(`niet in ${o.cmpLabel}`, `not in ${o.cmpLabel}`)}`) : ''}${r.go ? H` · <button type="button" class="lnk" data-act="task" data-a="${r.go}" data-v="${r.gov}">${L(`Naar ${srcName(r.go)}`, `Go to ${srcName(r.go)}`)} →</button>` : ''}</span>`.s;
  }
  function commitCell(inp) {
    const o = S.gctx, m = +inp.dataset.m, r = gRow(o, inp.dataset.k), v = parse(inp.value);
    if (!r) return;
    const k = r.k;
    const c0 = gCur(o, r), isOv = !!(r.ov && c0.ovr && c0.ovr[k] && c0.ovr[k][m]);
    if (v == null && r.ov && !inp.value.trim()) { // vast bedrag wissen: de cel rekent weer
      if (!isOv) { inp.value = inp.defaultValue; return; }
      apply([{ path: [...gPath(o, r), m], v: r.ovNull ? null : undefined, unit: o.unitId, obj: gCtx(o, r), regel: r.l, m, van: F.n(c0[k][m]), naar: 'berekend' }], L(`${tr(gCtx(o, r))} · ${rl(r)} · ${MND[m]}: weer berekend`, `${tr(gCtx(o, r))} · ${rl(r)} · ${MND[m]}: calculated again`), 'Vast bedrag gewist');
      return;
    }
    if (v == null) { inp.value = inp.defaultValue; toast(L('Geen geldig getal. Gebruik een komma voor decimalen.', 'Not a valid number. Use a full stop for decimals.')); return; }
    if (v < 0 && k !== 'fx' && !r.neg) { inp.value = inp.defaultValue; toast(L('Negatieve waarden zijn hier niet toegestaan', 'Negative values are not allowed here')); return; }
    apply([{ path: [...gPath(o, r), m], v, unit: o.unitId, obj: gCtx(o, r), regel: r.l, m, fmt: fmtIn(r), van: r.ov && !isOv ? `${F.n(c0[k][m])} (berekend)` : undefined }], `${tr(gCtx(o, r))} · ${rl(r)} · ${MND[m]}`, r.ov && !isOv ? 'Vast bedrag ingevuld' : undefined);
  }
  function pasteCells(inp, text) {
    const o = S.gctx, eds = (o.vis || o.rows).filter(r => (r.in || r.ov) && !r.g && !r.gh), i0 = eds.findIndex(r => gRk(r) === inp.dataset.k), m0 = +inp.dataset.m;
    const lines = text.replace(/\r/g, '').replace(/\n$/, '').split('\n'), ch = [];
    let skipped = 0;
    lines.forEach((line, li) => {
      const r = eds[i0 + li];
      if (!r) { skipped += line.split('\t').length; return; }
      line.split('\t').forEach((cell, ci) => {
        const m = m0 + ci, v = parse(cell);
        if (m > 11 || !gEd(o, r, m) || gNa(o, r, m) || v == null || (v < 0 && r.k !== 'fx' && !r.neg)) { skipped++; return; }
        ch.push({ path: [...gPath(o, r), m], v, unit: o.unitId, obj: gCtx(o, r), regel: r.l, m, fmt: fmtIn(r) });
      });
    });
    const n = ch.length, ctx = tr(o.ctx);
    const ok = apply(ch, L(`Geplakt: ${n} ${n === 1 ? 'cel' : 'cellen'} in ${ctx}`, `Pasted: ${n} ${n === 1 ? 'cell' : 'cells'} in ${ctx}`), 'Geplakt uit Excel');
    toast(ok ? L(`${n} ${n === 1 ? 'cel' : 'cellen'} geplakt${skipped ? `, ${skipped} overgeslagen (vergrendeld of geen getal)` : ''}`, `${n} ${n === 1 ? 'cell' : 'cells'} pasted${skipped ? `, ${skipped} skipped (locked or not a number)` : ''}`) : L('Niets geplakt: geen wijzigingen of alle cellen vergrendeld', 'Nothing pasted: no changes or all cells locked'));
  }
  async function rowMenu(btn) {
    const k = btn.dataset.k, o = S.gctx, r = gRow(o, k), pop = $('#pop');
    if (!r) return;
    const items = r.ov ? [] : [['right', L('Eerste open maand naar rechts kopiëren', 'Copy first open month to the right')], ['pct', L('Open maanden met een percentage aanpassen…', 'Adjust open months by a percentage…')]];
    const cr = gCur(o, r);
    if (r.ov && M12.some(m => cr.ovr && cr.ovr[r.k] && cr.ovr[r.k][m] && gEd(o, r, m))) items.push(['clrov', L('Vaste bedragen wissen (weer uitrekenen)', 'Clear fixed amounts (calculate again)')]);
    if (gCmp(o, r) && !r.ov) items.push(['cmp', L(`${o.cmpLabel} overnemen voor open maanden`, `Take over ${o.cmpLabel} for open months`)]);
    if (r.spread) items.unshift(['spread', L('Jaarbedrag verdelen…', 'Spread an annual amount…')]);
    if (r.mk) items.push(['meth', r.meth === 'amt' ? L(`Terug naar de driver (${tr(MDEF[o.kind][r.mk].drv).replace(/^Driver \(|\)$/g, '')})…`, `Back to the driver (${tr(MDEF[o.kind][r.mk].drv).replace(/^Driver \(|\)$/g, '')})…`) : L('Plannen als bedrag per maand…', 'Plan as an amount per month…')]);
    items.push(['note', ST.CM[gCk(o, r)] ? L('Opmerking bewerken…', 'Edit comment…') : L('Opmerking toevoegen…', 'Add comment…')], ['hist', L('Historie van deze regel', 'History of this line')]);
    pop.innerHTML = H`${items.map(([a, l]) => H`<button data-act="rm" data-a="${a}" data-k="${k}">${l}</button>`)}`.s;
    const b = btn.getBoundingClientRect();
    pop.hidden = false;
    pop.style.left = Math.min(b.left, window.innerWidth - pop.offsetWidth - 8) + 'px';
    pop.style.top = Math.min(b.bottom + 4, window.innerHeight - pop.offsetHeight - 8) + 'px';
    pop.querySelector('button').focus();
  }
  async function rowAction(a, k) {
    $('#pop').hidden = true;
    const o = S.gctx, r = gRow(o, k);
    if (!r) return;
    k = r.k;
    const open = M12.filter(m => gEd(o, r, m) && !gNa(o, r, m)), cur = gCur(o, r), cp = gCmp(o, r), obj = gCtx(o, r);
    const mk = (m, v) => ({ path: [...gPath(o, r), m], v, unit: o.unitId, obj, regel: r.l, m, fmt: fmtIn(r) });
    const round = v => Math.round(v * 10 ** (r.dec || 0)) / 10 ** (r.dec || 0);
    const ctx = tr(obj), lab = rl(r);
    if (a === 'hist') { S.logF = { q: `${I.nl(obj)} ${r.l}`, ver: S.ver }; go('log'); return; } // zoekt in de opslagvorm
    if (a === 'meth') { setMeth(r.mk); return; }
    if (a === 'note') {
      const key = gCk(o, r), cm = ST.CM[key];
      const fd = await ask(L(`Opmerking bij ${lab}`, `Comment on ${lab}`), H`<p class="note">${L(`${ctx}. De opmerking is zichtbaar voor iedereen die dit onderdeel bekijkt.`, `${ctx}. The comment is visible to everyone who views this unit.`)}</p><label>${L('Opmerking', 'Comment')}<textarea name="t" maxlength="500">${cm ? tr(cm.t) : ''}</textarea></label>`);
      if (!fd) return;
      const t = String(fd.get('t') || '').trim();
      if (t) ST.CM[key] = { t, wie: U().naam, op: nowStr() }; else delete ST.CM[key];
      logEvt({ unit: o.unitId, obj, regel: r.l, soort: 'Opmerking', note: t || 'Opmerking verwijderd' });
      changed(); return;
    }
    if (!open.length) { toast(L('Geen open maanden in deze regel', 'No open months in this line')); return; }
    if (a === 'clrov') { const ms = open.filter(m => cur.ovr && cur.ovr[k] && cur.ovr[k][m]); apply(ms.map(m => ({ path: [...gPath(o, r), m], v: r.ovNull ? null : undefined, unit: o.unitId, obj, regel: r.l, m, van: F.n(cur[k][m]), naar: 'berekend' })), L(`${ctx} · ${lab}: vaste bedragen gewist`, `${ctx} · ${lab}: fixed amounts cleared`), 'Vaste bedragen gewist'); return; }
    if (a === 'right') { const v = cur[k][open[0]]; apply(open.slice(1).map(m => mk(m, v)), L(`${ctx} · ${lab} naar rechts gekopieerd`, `${ctx} · ${lab} copied to the right`)); return; }
    if (a === 'cmp') { if (!cp) return; apply(open.map(m => mk(m, round(cp[k][m]))), L(`${ctx} · ${lab} uit ${o.cmpLabel}`, `${ctx} · ${lab} from ${o.cmpLabel}`), L(`Overgenomen uit ${o.cmpLabel}`, `Taken over from ${o.cmpLabel}`)); return; }
    if (a === 'pct') {
      const per = `${MND[open[0]]}–${MND[open[open.length - 1]]}`;
      const fd = await ask(L(`${lab} aanpassen`, `Adjust ${lab}`), H`<p class="note">${L(`Past ${open.length} open ${open.length === 1 ? 'maand' : 'maanden'} (${per}) aan met hetzelfde percentage.`, `Adjusts ${open.length} open ${open.length === 1 ? 'month' : 'months'} (${per}) by the same percentage.`)}</p><label>${L('Percentage (bijvoorbeeld 3 of −2,5)', 'Percentage (for example 3 or −2.5)')}<input type="text" name="p" required inputmode="decimal" autocomplete="off"></label>`, L('Toepassen', 'Apply'));
      if (!fd) return;
      const p = parse(fd.get('p'));
      if (p == null) { toast(L('Geen geldig percentage', 'Not a valid percentage')); return; }
      apply(open.map(m => mk(m, round(cur[k][m] * (1 + p / 100)))), `${ctx} · ${lab} ${F.dp(p)}`, L(`Aangepast met ${F.dp(p)}`, `Adjusted by ${F.dp(p)}`)); return;
    }
    if (a === 'spread') {
      const tot = open.reduce((s, m) => s + cur[k][m], 0);
      const per = `${MND[open[0]]}–${MND[open[open.length - 1]]}`;
      const fd = await ask(L(`${lab}: jaarbedrag verdelen`, `${lab}: spread annual amount`), H`<p class="note">${L(`Verdeelt een bedrag over de open maanden ${per}. Nu staat er ${F.n(tot)} USD.`, `Spreads an amount over the open months ${per}. Currently ${F.n(tot)} USD.`)}</p><label>${L('Bedrag voor deze maanden (USD)', 'Amount for these months (USD)')}<input type="text" name="v" required inputmode="decimal" value="${F.n(tot)}" autocomplete="off"></label><div class="radio" role="radiogroup" aria-label="${L('Verdeling', 'Distribution')}"><label><input type="radio" name="w" value="eq" checked>${L('Gelijk per maand', 'Equal per month')}</label><label><input type="radio" name="w" value="days">${L('Naar kalenderdagen', 'By calendar days')}</label>${cp ? H`<label><input type="radio" name="w" value="cmp">${L(`Patroon ${o.cmpLabel}`, `${o.cmpLabel} pattern`)}</label>` : ''}</div>`, L('Verdelen', 'Spread'));
      if (!fd) return;
      const v = parse(fd.get('v')), w = fd.get('w');
      if (v == null) { toast(L('Geen geldig bedrag', 'Not a valid amount')); return; }
      const wt = open.map(m => (w === 'days' ? B.DIM[m] : w === 'cmp' && cp ? Math.max(0, cp[k][m]) : 1));
      const ws = wt.reduce((s, x) => s + x, 0) || 1;
      let rest = v;
      const ch = open.map((m, i) => { const x = i === open.length - 1 ? rest : Math.round((v * wt[i]) / ws / 100) * 100; rest -= x; return mk(m, x); });
      apply(ch, L(`${ctx} · ${lab} verdeeld`, `${ctx} · ${lab} spread`), L(`Jaarbedrag ${F.n(v)} verdeeld (${w === 'days' ? 'naar dagen' : w === 'cmp' ? 'patroon ' + o.cmpLabel : 'gelijk'})`, `Annual amount ${F.n(v)} spread (${w === 'days' ? 'by days' : w === 'cmp' ? o.cmpLabel + ' pattern' : 'equally'})`));
    }
  }
  // key: sleutel van de toelichting in de bekeken versie (al via cmKey)
  function toelCard(key, label, cur, base, baseLabel, unitId) {
    const d = cur - base, mat = material(d, base), ed = canEdit(unitId), cm = ST.CM[key], info = k => (window.APP.info ? window.APP.info(k) : '');
    const pctTxt = base ? ` (${F.dp((d / Math.abs(base)) * 100)})` : '';
    return H`<section class="card"><div class="figbar"><div><h2>${L(`Toelichting bij de afwijking op ${label}`, `Explanation of the variance on ${label}`)}${info('in.toel')}</h2><p class="sub">${B.vn(S.ver)}: ${F.k(cur)}k · ${baseLabel}: ${F.k(base)}k · Δ <b class="${cls(d, 500)}">${F.dk(d)}k${pctTxt}</b> · ${L(`drempel ${ST.THR.pct}% of ${ST.THR.abs}k`, `threshold ${ST.THR.pct}% or ${ST.THR.abs}k`)}</p></div>${mat ? (hasText(key) ? H`<span class="pill ok">${L('Toegelicht', 'Explained')}</span>` : H`<span class="pill err">${L('Verplicht vóór indienen', 'Required before submitting')}</span>`) : H`<span class="pill">${L('Niet materieel, optioneel', 'Not material, optional')}</span>`}</div>
      ${ed ? H`<textarea data-chg="toel" data-key="${key}" data-unit="${unitId}" placeholder="${L('Wat is de oorzaak, is het eenmalig of structureel, en welk effect heeft het op de rest van het jaar?', 'What is the cause, is it one-off or structural, and what is the effect on the rest of the year?')}" aria-label="${L('Toelichting', 'Explanation')}">${cm ? tr(cm.t) : ''}</textarea>${cm ? H`<p class="note">${L(`Laatst bewerkt door ${cm.wie} op ${td(cm.op)}`, `Last edited by ${cm.wie} on ${td(cm.op)}`)}</p>` : ''}` : H`<p>${cm ? tr(cm.t) : L('Nog geen toelichting.', 'No explanation yet.')}</p>${cm ? H`<p class="note">${cm.wie} · ${td(cm.op)}</p>` : ''}`}</section>`;
  }
  function unitBar(uid) {
    const w = W(uid), u = unit(uid), lock = lockMsg(uid), me = U();
    const chk = checkUnit(uid), nErr = chk.err.length, nW = chk.warn.length;
    let acts = '';
    if (B.isOpen(S.ver) && me.approve && w.st === 'ingediend') acts = H`<button class="btn sm pri" data-act="approve" data-u="${uid}">${L('Goedkeuren', 'Approve')}</button><button class="btn sm" data-act="return" data-u="${uid}">${L('Terugsturen', 'Return')}</button>`;
    else if (canEdit(uid)) acts = H`<button class="btn sm pri" data-act="submit" data-u="${uid}" data-tip="${nErr ? L(`${nErr} ${nErr === 1 ? 'punt moet' : 'punten moeten'} eerst opgelost worden`, `${nErr} ${nErr === 1 ? 'issue' : 'issues'} to resolve first`) : L('Klaar om in te dienen', 'Ready to submit')}">${L(`${u.naam} indienen`, `Submit ${u.naam}`)}</button>`;
    const xls = window.APP.xlsTools ? window.APP.xlsTools(uid) : '';
    return H`${pairSw()}<div class="selrow" style="justify-content:space-between"><div class="acts">${pill(w.st)}<span class="note">${L(`${u.naam} · invuller ${u.wie} · ronde ${B.vn(B.sid(S.ver))}`, `${u.naam} · contributor ${u.wie} · cycle ${B.vn(B.sid(S.ver))}`)}</span>${nErr ? H`<span class="pill err" data-tip="${chk.err.map(e => e.t).join('\n')}">${L(`${nErr} op te lossen`, `${nErr} to resolve`)}</span>` : ''}${nW ? H`<span class="pill warn" data-tip="${chk.warn.map(e => e.t).join('\n')}">${nW} ${nW === 1 ? L('waarschuwing', 'warning') : L('waarschuwingen', 'warnings')}</span>` : ''}</div><div class="acts">${xls}${acts}</div></div>
      ${w.st === 'teruggestuurd' && w.note ? H`<p class="uitleg" style="background:var(--err-soft)">${L(`Teruggestuurd door ${w.wie} op ${td(w.t)}: ${tr(w.note)}`, `Returned by ${w.wie} on ${td(w.t)}: ${tr(w.note)}`)}</p>` : ''}
      ${lock ? H`<p class="note" style="margin:-4px 0 12px">${lock}</p>` : ''}`;
  }
  // Gecombineerde ronde: wisselen tussen de forecast en het budget van volgend jaar; één status en één keer indienen
  function pairSw() {
    const v = B.ver(S.ver);
    if (!v || !v.pair || !B.ver(v.pair)) return '';
    const ids = [B.sid(S.ver), B.sid(S.ver) === S.ver ? v.pair : S.ver];
    return H`<div class="pairsw"><div class="seg" role="group" aria-label="${L('Versie in deze gecombineerde ronde', 'Version in this combined cycle')}">${ids.map(id => H`<button type="button" data-act="ver" data-v="${id}" aria-pressed="${S.ver === id}">${B.vn(id)}</button>`)}</div><span class="note">${L('Gecombineerde ronde: je vult beide versies in en dient ze samen in.', 'Combined cycle: you fill in both versions and submit them together.')}</span></div>`;
  }
  function actTxt(ver = S.ver) {
    const am = B.amOf(ver);
    return am < 0 ? L('Geen actuals: alle maanden zijn budget', 'No actuals: every month is budget') : am >= 11 ? L('Actuals: het hele jaar', 'Actuals: the full year') : H`${L('Actuals t/m', 'Actuals to')} <b>${MLONG[I.lang][am]}</b> ${L('(vergrendeld)', '(locked)')}`;
  }
  // Terug naar de analyse als je via een doorklik (A.R.go2) op een invoerscherm bent gekomen
  function backH() {
    const t = (S.trail || [])[(S.trail || []).length - 1];
    if (!t || t.to !== S.route || !ACT.rback) return '';
    return H`<nav class="crumbs" aria-label="${L('Kruimelpad', 'Breadcrumb')}"><button type="button" class="btn sm" data-act="rback">← ${L('Terug naar analyse', 'Back to analysis')}</button><span>${t.label}</span></nav>`;
  }
  function statusbar(extra) {
    const n = ST.LOG.filter(e => e.t.startsWith('14 apr')).length;
    return H`<div class="statusbar"><span><span class="dot"></span>${S.saved ? L(`Opgeslagen in deze browser om ${S.saved}`, `Saved in this browser at ${S.saved}`) : L('Wijzigingen worden in deze browser bewaard', 'Changes are kept in this browser')}</span><span><b>${n}</b> ${n === 1 ? L('wijziging vandaag', 'change today') : L('wijzigingen vandaag', 'changes today')}</span><span>${actTxt()}</span><span>${L('Bedragen in', 'Amounts in')} <b>USD</b></span>${extra || ''}</div>`;
  }

  /* ---------- start ---------- */
  V.start = {
    render() {
      const X = window.APP, info = k => (X.info ? X.info(k) : '');
      const u = U(), ver = S.ver, cmp = otherVer(), p = period(), idx = p.idx;
      const fc = B.pl(ver), bu = B.pl(cmp);
      const t = k => [sum(fc[k], idx), sum(bu[k], idx)];
      const [nr, nrB] = t('nr'), [eb, ebB] = t('ebitda'), [vr, vrB] = t('tr');
      const fa = fleetAgg(ver, 'all', idx), fb = fleetAgg(cmp, 'all', idx);
      const utilM = v => M12.map(m => fleetAgg(v, 'all', [m]).util);
      const rv = B.ver(ver), ru = rUnits(ver), openV = rv.st === 'open' && rv.kind !== 'ac', dl = fdateL(rv.deadline);
      const cnt = st => ru.filter(x => W(x.id).st === st);
      const done = cnt('goedgekeurd').length + cnt('ingediend').length;
      const vn = B.vn(ver), cvn = B.vn(cmp), isBu = cmp === 'BU';
      const cn = isBu ? L('budget', 'budget') : cvn;
      const vs = x => L(`${x} t.o.v. ${cn}`, `${x} vs ${cn}`);
      const perT = p.k === 'FY' ? '' : ` (${p.l})`;
      const split = B.isFc(ver) ? B.amOf(ver) : 11;
      const d = nr - nrB;
      const title = L(`Netto resultaat ${vn}${perT} ${F.m(nr)}: ${F.m(Math.abs(d))} ${d < 0 ? 'onder' : 'boven'} ${cn}`, `Net result ${vn}${perT} ${F.m(nr)}: ${F.m(Math.abs(d))} ${d < 0 ? 'below' : 'above'} ${cn}`);
      // andere rondes die nog lopen (voor wie een afgesloten versie bekijkt)
      const others = B.VERS.filter(x => x.id !== ver && x.st === 'open' && x.kind !== 'ac').map(x => { const xu = rUnits(x.id), ok = xu.filter(y => W(y.id, x.id).st === 'goedgekeurd').length; return { x, xu, ok }; });
      const otherTasks = mine => others.filter(o => !mine || o.xu.some(y => mine.includes(y.id))).map(o => ({ ic: 'blue', s: '→', t: L(`Ronde ${o.x.naam} loopt: ${o.ok} van ${o.xu.length} onderdelen goedgekeurd`, `Cycle ${o.x.naam} is running: ${o.ok} of ${o.xu.length} units approved`), d: L(`Invullen tot ${fdateL(o.x.deadline)}.`, `Input until ${fdateL(o.x.deadline)}.`), b: [L('Naar deze ronde', 'Go to this cycle'), 'ronde', o.x.id] }));
      const stTask = { ic: '', s: 'i', t: rv.kind === 'ac' ? L(`${vn} bevat de actuals van vorig jaar`, `${vn} holds last year’s actuals`) : L(`${vn} is ${rv.st}`, `${vn} is ${rv.st === 'definitief' ? 'final' : 'closed'}`), d: rv.kind === 'ac' ? L('Alleen te lezen; geen planningsronde.', 'Read-only; no planning cycle.') : L('Alle onderdelen zijn vergrendeld; je kunt alleen lezen.', 'All units are locked; you can only read.') };
      // taken per rol
      let tasks = [];
      if (u.approve && openV) {
        const sub = cnt('ingediend');
        const n1 = sub.length;
        if (n1) tasks.push({ ic: 'blue', s: '→', t: L(`${n1} ${n1 === 1 ? 'onderdeel wacht' : 'onderdelen wachten'} op je goedkeuring`, `${n1} ${n1 === 1 ? 'unit is' : 'units are'} waiting for your approval`), d: sub.map(x => x.naam).join(', '), b: [L('Naar de ronde', 'Go to the cycle'), 'ronde'] });
        cnt('teruggestuurd').forEach(x => tasks.push({ ic: 'err', s: '!', t: L(`${x.naam} is teruggestuurd`, `${x.naam} has been returned`), d: `${tr(W(x.id).note) || ''} ${L(`Wacht op ${x.wie}.`, `Waiting for ${x.wie}.`)}`, b: [L('Bekijken', 'View'), x.go, x.id] }));
        const miss = ru.filter(x => W(x.id).st === 'open' && checkUnit(x.id).err.length);
        miss.forEach(x => { const ne = checkUnit(x.id).err.length; tasks.push({ ic: 'warn', s: '!', t: L(`${x.naam}: ${ne} ${ne === 1 ? 'punt' : 'punten'} open vóór indienen`, `${x.naam}: ${ne} ${ne === 1 ? 'issue' : 'issues'} open before submitting`), d: checkUnit(x.id).err.map(e => e.t).join(' · '), b: [L('Bekijken', 'View'), x.go, x.id] }); });
        const open = cnt('open'), no = open.length;
        if (no) tasks.push({ ic: '', s: 'i', t: L(`${no} ${no === 1 ? 'onderdeel staat' : 'onderdelen staan'} nog open, deadline ${dl}`, `${no} ${no === 1 ? 'unit is' : 'units are'} still open, deadline ${dl}`), d: open.map(x => `${x.naam} (${x.wie})`).join(', '), b: [L('Herinnering sturen', 'Send reminder'), 'remind'] });
        if (ru.length && cnt('goedgekeurd').length === ru.length) tasks.push({ ic: 'ok', s: '✓', t: L(`Alle ${ru.length} onderdelen van ${vn} zijn goedgekeurd`, `All ${ru.length} units of ${vn} are approved`), d: L('Je kunt de ronde afsluiten; de versie wordt dan definitief.', 'You can close the cycle; the version then becomes final.'), b: [L('Ronde afsluiten', 'Close cycle'), 'ronde'] });
        tasks.push(...otherTasks());
      } else if (u.approve) {
        tasks = [stTask, ...otherTasks()];
        if (!others.length) tasks.push({ ic: 'blue', s: '+', t: L('Er loopt geen ronde', 'No cycle is running'), d: L('Maak een nieuwe forecast- of budgetronde aan onder Ronde & goedkeuring.', 'Create a new forecast or budget cycle under Cycle & approval.'), b: [L('Nieuwe ronde', 'New cycle'), 'ronde'] });
      } else if (u.edit.length && openV) {
        u.edit.forEach(uid => {
          const w = W(uid), ch = checkUnit(uid), x = unit(uid);
          if (w.st === 'nvt') tasks.push({ ic: '', s: 'i', t: L(`${x.naam} doet niet mee aan ${vn}`, `${x.naam} is not taking part in ${vn}`), d: L('Er is in deze ronde niets voor je te doen.', 'There is nothing for you to do in this cycle.') });
          else if (w.st === 'open' || w.st === 'teruggestuurd') {
            const ne = ch.err.length;
            ch.err.forEach(e => tasks.push({ ic: 'err', s: '!', t: e.t, d: L('Los dit op vóór je indient.', 'Resolve this before you submit.'), b: [L('Openen', 'Open'), 'schepen', e.vid] }));
            ch.warn.forEach(e => tasks.push({ ic: 'warn', s: '!', t: e.t, d: L('Controleer of dit klopt; indienen kan wel.', 'Check whether this is right; you can still submit.'), b: [L('Openen', 'Open'), 'schepen', e.vid] }));
            tasks.push({ ic: ne ? '' : 'ok', s: ne ? 'i' : '✓', t: L(`${x.naam} indienen vóór ${dl}`, `Submit ${x.naam} before ${dl}`), d: ne ? L(`Kan nadat ${ne} ${ne === 1 ? 'punt is' : 'punten zijn'} opgelost.`, `Possible once ${ne} ${ne === 1 ? 'issue is' : 'issues are'} resolved.`) : L('Alles is ingevuld en toegelicht.', 'Everything is filled in and explained.'), b: [L('Indienen', 'Submit'), 'submit', uid] });
          } else tasks.push({ ic: 'ok', s: '✓', t: `${x.naam} is ${tr(STP[w.st][0]).toLowerCase()}`, d: L(`Op ${td(w.t)} door ${w.wie}.`, `On ${td(w.t)} by ${w.wie}.`), b: [L('Bekijken', 'View'), x.go] });
        });
        tasks.push(...otherTasks(u.edit));
      } else if (u.edit.length) {
        tasks = [stTask, ...otherTasks(u.edit)];
      } else {
        tasks = [
          { ic: 'blue', s: '→', t: L('Bekijk de winst-en-verliesrekening', 'View the profit and loss account'), d: L(`${vn} naast ${cvn}, per business of per maand.`, `${vn} next to ${cvn}, by business or by month.`), b: [L('Openen', 'Open'), 'pl'] },
          { ic: 'blue', s: '→', t: L(`Waarom wijkt ${B.short(ver)} af van ${cn}?`, `Why does ${B.short(ver)} differ from ${cn}?`), d: L('Brug van vergelijking naar bekeken versie, heatmap per schip en de toelichtingen.', 'Bridge from the comparison to the viewed version, heatmap by vessel and the explanations.'), b: [L('Openen', 'Open'), 'afwijking'] },
          rv.kind === 'ac' ? stTask : { ic: '', s: 'i', t: L(`Ronde ${vn}: ${cnt('goedgekeurd').length} van ${ru.length} onderdelen goedgekeurd`, `Cycle ${vn}: ${cnt('goedgekeurd').length} of ${ru.length} units approved`), d: openV ? L('De definitieve cijfers volgen na consolidatie.', 'The final figures follow after consolidation.') : L(`Deze versie is ${rv.st}.`, `This version is ${rv.st === 'definitief' ? 'final' : 'closed'}.`), b: [L('Ronde bekijken', 'View cycle'), 'ronde'] }
        ];
      }
      // Netto schuld eind jaar = Mortgage loans − Cash at bank (balans per maand; Actual 2026 alleen de eindbalans); lager = gunstig
      const ndTile = () => {
        const bv = B.hasBal(ver) ? B.bal(ver) : null, bc = B.hasBal(cmp) ? B.bal(cmp) : null, e = bv ? bv.bs[11] : B.balClose(ver), c = B.balClose(cmp), nd = x => x.mortgage - x.cash;
        if (!e) return '';
        return kpi(H`${L('Netto schuld eind jaar', 'Net debt at year end')}${info('st.nd')}`, F.n(nd(e) / 1e6, 1), L('mln USD', 'USD m'), c ? vs(F.dm(nd(e) - nd(c))) : '–', c ? cls(nd(c) - nd(e), 5e4) : '', bv ? spark(bv.bs.map(nd), bc ? bc.bs.map(nd) : null, split) : '');
      };
      const vd = VES.map(v => ({ v, d: sum(B.calcV(ver, v.id).tr, idx) - sum(B.calcV(cmp, v.id).tr, idx) })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 7);
      // Hoe actueel zijn de cijfers
      const sp = stamp(), ld = ledgerDiffs(), xl = sp.xls, nld = ld.rows.length;
      const fr = (l, v, n, tip) => H`<div><dt>${l}</dt><dd class="num" ${tip ? raw(`data-tip="${esc(tip)}" tabindex="0"`) : ''}>${v}</dd><dd class="note">${n}</dd></div>`;
      const fresh = H`<section class="card fresh" data-tour="fresh"><h2>${L('Hoe actueel zijn de cijfers', 'How up to date are the figures')}${info('st.fresh')}</h2>
        <dl class="frl">
          ${fr(L('Actuals geladen', 'Actuals loaded'), td(sp.act), L('jan t/m mrt, in de ronde', 'Jan to Mar, in the cycle'))}
          ${fr(L('Power BI-model ververst', 'Power BI model refreshed'), td(sp.pbi), nld ? H`<a href="#checks">${L(`${nld} nagekomen ${nld === 1 ? 'boeking' : 'boekingen'}`, `${nld} late ${nld === 1 ? 'posting' : 'postings'}`)}</a>` : L('sluit aan op de ronde', 'matches the cycle'))}
          ${fr(L('Laatste invoer', 'Last input'), sp.inv ? td(sp.inv.t) : '–', sp.inv ? `${sp.inv.wie} · ${tr(sp.inv.obj) || tr(sp.inv.regel)}` : '')}
          ${fr(L('Laatste indiening', 'Last submission'), sp.sub ? td(sp.sub.t) : '–', sp.sub ? `${sp.sub.wie} · ${tr(sp.sub.obj)}` : '')}
          ${fr(L('Laatste Excel-upload', 'Last Excel upload'), xl ? td(xl.t) : L('nog geen', 'none yet'), xl ? `${xl.wie} · ${unit(xl.unit) ? unit(xl.unit).naam : ''}` : L('per onderdeel op de invoerschermen', 'per unit on the input screens'))}
        </dl></section>`;
      const n = ru.length, seg = (st, col) => { const c = cnt(st).length; return c ? H`<i style="width:${(c / n) * 100}%;background:${col}" data-tip="${tr(STP[st][0])}: ${c}"></i>` : ''; };
      const mu = L('mln USD', 'USD m');
      const perL = p.k === 'FY' ? L('over het jaar', 'for the year') : p.l;
      const sub = openV ? L(`Stand 14 april 2027 · actuals t/m maart · ${done} van ${n} onderdelen ingediend of goedgekeurd · deadline invullers ${dl}`, `As of 14 April 2027 · actuals to March · ${done} of ${n} units submitted or approved · deadline for contributors ${dl}`)
        : L(`Stand 14 april 2027 · actuals t/m maart · ${vn}: ${rv.status.toLowerCase()}`, `As of 14 April 2027 · actuals to March · ${vn}: ${rv.status.toLowerCase()}`);
      const prog = rv.kind === 'ac'
        ? H`<section class="card" data-tour="prog"><h2>${L('Rondes', 'Cycles')}${info('st.prog')}</h2><p class="sub">${L(`${vn} heeft geen ronde. Kies een planningsversie om de voortgang te zien.`, `${vn} has no cycle. Choose a planning version to see its progress.`)}</p>
            <table class="wrap"><tbody>${B.VERS.filter(x => x.kind !== 'ac').map(x => { const xu = rUnits(x.id), ok = xu.filter(y => W(y.id, x.id).st === 'goedgekeurd').length; return H`<tr class="click" data-act="task" data-a="ronde" data-v="${x.id}"><th scope="row" class="tl">${x.naam}</th><td class="tl muted">${L(`${ok} van ${xu.length} goedgekeurd`, `${ok} of ${xu.length} approved`)}</td><td>${vpill(x.id)}</td></tr>`; })}</tbody></table></section>`
        : H`<section class="card" data-tour="prog"><h2>${L(`Voortgang ronde ${vn}`, `Progress of cycle ${vn}`)}${info('st.prog')}</h2><p class="sub">${cnt('goedgekeurd').length} ${tr('goedgekeurd')} · ${cnt('ingediend').length} ${tr('ingediend')} · ${cnt('teruggestuurd').length} ${tr('teruggestuurd')} · ${cnt('open').length} ${tr('open')}${ru.length < UNITS.length ? L(` · ${UNITS.length - ru.length} doen niet mee`, ` · ${UNITS.length - ru.length} not taking part`) : ''}</p>
            <div class="stbar">${seg('goedgekeurd', 'var(--ok)')}${seg('ingediend', 'var(--blue)')}${seg('teruggestuurd', 'var(--bad)')}</div>
            <table class="wrap"><tbody>${ru.map(x => H`<tr class="click" data-act="task" data-a="${x.go}" data-v="${x.id}"><th scope="row" class="tl">${x.naam}</th><td class="tl muted">${x.wie}</td><td>${pill(W(x.id).st)}</td></tr>`)}</tbody></table></section>`;
      return H`<div class="vh"><div><h1>${title}</h1><p>${sub}</p></div></div>
        ${X.tourOffer ? X.tourOffer() : ''}
        ${uitleg(L('Je startpagina: wat er voor jouw rol te doen is en hoe de cijfers ervoor staan.', 'Your home page: what there is to do for your role and how the figures stand.'), L('Wissel in je gebruikersmenu rechtsboven van rol om te zien wat een beheerder, een invuller of de directie ziet. Bovenin kies je welke versie je bekijkt, waarmee je vergelijkt en over welke periode. Een i-knop legt een cijfer of grafiek uit. Alle cijfers zijn verzonnen.', 'Switch role in your user menu at the top right to see what an administrator, a contributor or management sees. At the top you choose which version you view, what you compare it with and for which period. An i button explains a figure or chart. All figures are made up.'))}
        <div class="kpis k5" data-tour="kpis">
          ${kpi(H`${L('Netto resultaat', 'Net result')}${info('st.nr')}`, F.n(nr / 1e6, 1), mu, vs(F.dm(nr - nrB)), cls(nr - nrB, 5e4), spark(fc.nr, bu.nr, split))}
          ${kpi(H`EBITDA${info('st.ebitda')}`, F.n(eb / 1e6, 1), mu, vs(F.dm(eb - ebB)), cls(eb - ebB, 5e4), spark(fc.ebitda, bu.ebitda, split))}
          ${kpi(H`Trading result excl. fees${info('st.vr')}`, F.n(vr / 1e6, 1), mu, vs(F.dm(vr - vrB)), cls(vr - vrB, 5e4), spark(fc.tr, bu.tr, split))}
          ${kpi(H`${L('Utilization vloot', 'Fleet utilization')}${info('st.util')}`, F.n(fa.util, 1), '%', vs(F.dpp(fa.util - fb.util)), cls(fa.util - fb.util, 0.05), spark(utilM(ver), utilM(cmp), split))}
          ${ndTile()}
        </div>
        <p class="note" style="margin:-8px 0 16px">${B.isFc(ver) ? L(`Lijntjes per maand: zwart = ${vn} (doorgetrokken actual, gestippeld forecast), grijs = ${cvn}.`, `Lines by month: black = ${vn} (solid actual, dashed forecast), grey = ${cvn}.`) : L(`Lijntjes per maand: zwart = ${vn}, grijs = ${cvn}.`, `Lines by month: black = ${vn}, grey = ${cvn}.`)}</p>
        ${fresh}
        <div class="cols">
          <section class="card" data-tour="tasks"><h2>${u.approve ? L('Jouw taken als beheerder', 'Your tasks as administrator') : u.edit.length ? L(`Jouw taken, ${u.naam.split(' ')[0]}`, `Your tasks, ${u.naam.split(' ')[0]}`) : L('Voor de directie', 'For management')}${info('st.tasks')}</h2><p class="sub">${rv.kind === 'ac' ? vn : L(`Ronde ${vn}`, `Cycle ${vn}`)} · ${tasks.length} ${tasks.length === 1 ? L('punt', 'item') : L('punten', 'items')}</p>
            <ul class="tasks">${tasks.map(x => H`<li><span class="ic ${x.ic}" aria-hidden="true">${x.s}</span><div class="grow"><b>${x.t}</b><span class="note">${x.d}</span></div>${x.b ? H`<button class="btn sm" data-act="task" data-a="${x.b[1]}" data-v="${x.b[2] || ''}">${x.b[0]}</button>` : ''}</li>`)}</ul></section>
          ${prog}
        </div>
        <div class="cols" style="margin-top:16px">
          <section class="card" data-tour="bars"><h2>${isBu ? L(`Waar ${vn} het meest afwijkt van het budget`, `Where ${vn} differs most from the budget`) : L(`Waar ${vn} het meest afwijkt van ${cvn}`, `Where ${vn} differs most from ${cvn}`)}${info('st.bars')}</h2><p class="sub">${L(`Trading result per schip zoals ingevuld (incl. fees), Δ in k USD ${perL}. Blauw = gunstig, rood = ongunstig. Klik voor het schip.`, `Trading result by vessel as entered (incl. fees), Δ in k USD ${perL}. Blue = favourable, red = unfavourable. Click to open the vessel.`)}</p>
            ${hbars(vd.map(x => ({ l: x.v.naam, v: x.d, act: 'set', val: x.v.id, go: 'schepen', tip: `${x.v.naam} (${bizName(x.v.biz)}): ${F.dk(x.d)}k${ST.CM[cmKey('v:' + x.v.id, ver)] ? '\n' + tr(ST.CM[cmKey('v:' + x.v.id, ver)].t) : ''}` })))}</section>
          <section class="card"><h2>${L('Laatste wijzigingen', 'Latest changes')}${info('st.log')}</h2><p class="sub">${L('Uit het logboek', 'From the change log')}</p>
            <ul class="tasks">${ST.LOG.slice(0, 5).map(e => H`<li><div class="grow"><b>${tr(e.obj) || tr(e.regel)}${e.obj && e.regel ? ' · ' + tr(e.regel) : ''}${e.m ? ' · ' + tr(e.m) : ''}</b><span class="note">${e.wie} · ${td(e.t)}${e.van || e.naar ? ` · ${tv(e.van, e.lg)} → ${tv(e.naar, e.lg)}` : ''}${e.note ? ' · ' + tr(e.note) : ''}</span></div></li>`)}</ul>
            <p style="margin:10px 0 0"><a href="#log">${L('Alle wijzigingen', 'Full change log')}</a></p></section>
        </div>`;
    }
  };

  /* ---------- schepen ---------- */
  // Gemeenschappelijk voor de invoerschermen: welke maanden open zijn en de knoppen rechtsboven
  const openRange = () => { const am = B.amOf(S.ver); return am >= 11 ? '' : `${MND[am + 1]}–${MND[11]}`; };
  const gridActs = (cid, noRows) => H`<div class="acts"><button class="btn" data-act="undo" ${UNDO.length ? '' : raw('disabled')}>${L('Ongedaan maken', 'Undo')}</button>${noRows ? '' : H`<button class="btn" data-act="cmprows" aria-pressed="${S.cmpRows}">${L(`${B.vn(cid)} per maand`, `${B.vn(cid)} by month`)}</button>`}<button class="btn" data-act="copygrid">${L('Kopiëren', 'Copy')}</button></div>`;
  const showToel = key => B.ver(S.ver).kind !== 'ac' && (B.isOpen(S.ver) || hasText(key));
  // Schepen (zoals de Fabric-proef): eerst een overzicht per business (tegels of tabel), daarna per schip invullen
  // met een zoekbare keuzelijst, vorig/volgend en Totaal. Weergave-instellingen per gebruiker in pref(): vt (tegels/tabel),
  // vprev (m/q/y/n: vergelijking per maand/kwartaal/jaar/niet), vsz (s/n/l tekstgrootte), vf (formules onder de regelnaam), vfold (ingeklapt).
  const vp = () => Object.assign({ vt: 'tegels', vprev: 'q', vsz: 'n', vf: true, vfold: [] }, pref());
  const bizVes = biz => VES.filter(x => x.biz === biz);
  function vStat(vid, ver = S.ver) {
    const D = B.data[ver], inF = !!(D && D.fleet[vid]), c = B.calcV(ver, vid), open = B.isOpen(ver) && inRound(ves(vid).biz, ver);
    const chk = open && inF ? checkVessel(vid, ver) : { err: [], warn: [], gs: [] };
    const nChg = Object.keys(ST.CHG).filter(k => k.startsWith(`${ver}:v:${vid}:`)).length;
    return { inF, c, chk, nChg, gs: chk.gs || [], st: !inF ? 'na' : chk.err.length ? 'err' : chk.warn.length ? 'warn' : 'ok' };
  }
  const VSTL = { ok: ['in orde', 'all fine'], warn: ['waarschuwing', 'warning'], err: ['moet nog worden opgelost', 'still to be resolved'], na: ['niet in de vloot', 'not in the fleet'] };
  const sdot = st => H`<span class="dot st-${st}" role="img" aria-label="${L(...VSTL[st])}"></span>`;
  const vFlags = s => {
    if (!s.inF) return [H`<span class="pill">${L('Niet actief', 'Not active')}</span>`];
    const out = [];
    if (s.gs.length) out.push(H`<span class="pill err">${L('Dagen tellen niet op', 'Days do not add up')}</span>`);
    const ne = s.chk.err.length - (s.gs.length ? 1 : 0);
    if (ne > 0) out.push(H`<span class="pill err">${L(`${ne} op te lossen`, `${ne} to resolve`)}</span>`);
    else if (s.chk.warn.length) out.push(H`<span class="pill warn">${s.chk.warn.length} ${s.chk.warn.length === 1 ? L('waarschuwing', 'warning') : L('waarschuwingen', 'warnings')}</span>`);
    if (s.nChg) out.push(H`<span class="pill blue">${L(`${s.nChg} ${s.nChg === 1 ? 'cel' : 'cellen'} gewijzigd`, `${s.nChg} ${s.nChg === 1 ? 'cell' : 'cells'} changed`)}</span>`);
    return out;
  };
  const vMatch = (x, q) => !q || `${x.id} ${x.naam}`.toLowerCase().includes(q.trim().toLowerCase());
  const VCOLS = [
    ['id', ['Schip', 'Vessel']], ['st', ['Status', 'Status']], ['chg', ['Gewijzigde cellen', 'Changed cells']], ['NR', ['Net revenue', 'Net revenue']],
    ['OPEX', ['Operating expenses', 'Operating expenses']], ['TR', ['Trading result', 'Trading result']], ['TCE', ['TCE per dag', 'TCE per day']], ['d', ['Result t.o.v. ', 'Result vs ']]
  ];
  function vOverview() {
    const u = U(), ver = S.ver, cid = otherVer(), biz = S.biz, uid = biz, list = bizVes(biz), p = vp(), ed = canEdit(uid), info = k => (window.APP.info ? window.APP.info(k) : '');
    const ids = list.map(x => x.id), T = B.sumV(ver, ids), TC = B.sumV(cid, ids);
    const rows = list.map(x => { const st = vStat(x.id), cc = B.calcV(cid, x.id); return { x, s: st, c: st.c, cc, d: st.c.fy.TR - cc.fy.TR }; });
    const shown = rows.filter(r => vMatch(r.x, S.vq) && (!S.vflag || r.s.st === 'err' || r.s.st === 'warn' || r.s.gs.length));
    const nAct = rows.filter(r => r.s.inF).length, nErr = rows.filter(r => r.s.st === 'err').length, cvn = B.short(cid);
    const mk = (t, cur, cmp, fav, u1, dv = 1e6, dec = 1) => kpi(t, F.n(cur / dv, dec), u1, H`${dv === 1 ? F.dn(cur - cmp) : F.dm(cur - cmp)} ${L('t.o.v.', 'vs')} ${cvn}`, cls(fav * (cur - cmp), dv === 1 ? 50 : 5e4));
    const kpis = H`<div class="kpis">${mk('Net revenue', T.fy.NR, TC.fy.NR, 1, L('mln USD', 'm USD'))}${mk('Operating expenses', T.fy.OPEX, TC.fy.OPEX, -1, L('mln USD', 'm USD'))}${mk('Trading result', T.fy.TR, TC.fy.TR, 1, L('mln USD', 'm USD'))}${mk(L('TCE per dag', 'TCE per day'), T.fy.TCE, TC.fy.TCE, 1, 'USD', 1, 0)}</div>`;
    const tone = r => (!r.s.inF ? 'na' : Math.abs(r.d) < Math.max(5e4, Math.abs(r.cc.fy.TR) * .02) ? 'eq' : r.d > 0 ? 'up' : 'dn');
    const tiles = H`<div class="vtiles">${shown.map(r => H`<article class="vtile${r.s.inF ? '' : ' off'}" data-q="${`${r.x.id} ${r.x.naam}`.toLowerCase()}">
        <div class="vt-h"><span class="vic ${tone(r)}">${ico('ship')}</span><div><b>${r.x.naam}</b><small>${r.x.id} · ${r.x.type}</small></div>${sdot(r.s.st)}</div>
        <p class="vt-v"><span class="num">${F.k(r.c.fy.TR)}k</span><small>Trading result</small></p>
        <p class="vt-d ${cls(r.d, 5e4)}">${F.dk(r.d)}k ${L('t.o.v.', 'vs')} ${cvn}</p>
        <dl class="vt-m"><div><dt>NR</dt><dd>${F.k(r.c.fy.NR)}k</dd></div><div><dt>Opex</dt><dd>${F.k(r.c.fy.OPEX)}k</dd></div><div><dt>TCE</dt><dd>${F.n(r.c.fy.TCE)}</dd></div></dl>
        <div class="vt-f">${vFlags(r.s)}<button class="btn sm" data-act="vopen" data-v="${r.x.id}" aria-label="${ed ? L(`${r.x.naam} invullen`, `Fill in ${r.x.naam}`) : L(`${r.x.naam} bekijken`, `View ${r.x.naam}`)}">${ed ? L('Invullen', 'Fill in') : L('Bekijken', 'View')} ›</button></div></article>`)}</div>`;
    const sk = S.vsort.k, sd = S.vsort.d, sv = r => (sk === 'id' ? r.x.id : sk === 'st' ? ['err', 'warn', 'ok', 'na'].indexOf(r.s.st) : sk === 'chg' ? r.s.nChg : sk === 'd' ? r.d : r.c.fy[sk]);
    const sorted = shown.slice().sort((a, b) => { const x = sv(a), y = sv(b); return (x < y ? -1 : x > y ? 1 : 0) * sd; });
    const stTxt = r => (!r.s.inF ? L('Niet actief', 'Not active') : r.s.gs.length ? L('Dagen tellen niet op', 'Days do not add up') : r.s.st === 'err' ? L('Op te lossen', 'To resolve') : r.s.st === 'warn' ? L('Waarschuwing', 'Warning') : L('Dagen kloppen', 'Days add up'));
    const th = ([k, l]) => H`<th scope="col" class="${k === 'id' || k === 'st' ? 'tl' : ''}" aria-sort="${sk === k ? (sd > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="sorth" data-act="vsort" data-v="${k}">${L(...l)}${k === 'd' ? cvn : ''}${sk === k ? (sd > 0 ? ' ▲' : ' ▼') : ''}</button></th>`;
    const table = H`<div class="scroll"><table class="vtab"><caption class="sr">${L(`Schepen van ${bizName(biz)}, bedragen in k USD over het jaar`, `Vessels of ${bizName(biz)}, amounts in k USD for the year`)}</caption><thead><tr>${VCOLS.map(th)}</tr></thead><tbody>${sorted.map(r => H`<tr data-q="${`${r.x.id} ${r.x.naam}`.toLowerCase()}" class="${r.s.inF ? '' : 'off'}">
        <td class="tl"><button type="button" class="lnk" data-act="vopen" data-v="${r.x.id}">${r.x.naam}</button> <small class="muted">${r.x.id}</small></td>
        <td class="tl">${sdot(r.s.st)}${stTxt(r)}</td><td>${r.s.nChg || '–'}</td><td>${F.k(r.c.fy.NR)}</td><td>${F.k(r.c.fy.OPEX)}</td><td><b>${F.k(r.c.fy.TR)}</b></td><td>${F.n(r.c.fy.TCE)}</td><td class="${cls(r.d, 5e4)}">${F.dk(r.d)}</td></tr>`)}</tbody>
        <tfoot><tr><th scope="row" class="tl">${L('Totaal', 'Total')}</th><td class="tl">${nErr ? H`<span class="pill err">${L(`${nErr} op te lossen`, `${nErr} to resolve`)}</span>` : ''}</td><td>${rows.reduce((a, r) => a + r.s.nChg, 0) || '–'}</td><td>${F.k(T.fy.NR)}</td><td>${F.k(T.fy.OPEX)}</td><td><b>${F.k(T.fy.TR)}</b></td><td>${F.n(T.fy.TCE)}</td><td class="${cls(T.fy.TR - TC.fy.TR, 5e4)}">${F.dk(T.fy.TR - TC.fy.TR)}</td></tr></tfoot></table></div>`;
    return H`${backH()}<div class="vh"><div><h1>${L('Schepen', 'Vessels')} · ${bizName(biz)}${info('in.vov')}</h1><p>${L(`${list.length} schepen, ${nAct} in de vloot in ${B.vn(ver)} · invuller ${unit(uid).wie}`, `${list.length} vessels, ${nAct} in the fleet in ${B.vn(ver)} · contributor ${unit(uid).wie}`)}</p></div>
        <div class="acts"><button class="btn" data-act="vtot1">${L('Totaal', 'Total')} ${bizName(biz)}</button></div></div>
      ${uitleg(L('Eerst het overzicht van de business, daarna vul je per schip in.', 'First the overview of the business, then you fill in each vessel.'), L(`Elke tegel of rij is één schip, met het trading result over het jaar en de afwijking van ${B.vn(cid)}. De rode markering ‘Dagen tellen niet op’ betekent dat de dagregels in een maand niet optellen tot de kalenderdagen; zo’n schip kan pas worden ingediend als dat klopt. Zoek op nummer of naam, of toon alleen de schepen met meldingen. Klik op Invullen om het schip te openen; daar wissel je met de keuzelijst of ‹ › naar een ander schip.`, `Each tile or row is one vessel, with the trading result for the year and the variance against ${B.vn(cid)}. The red flag ‘Days do not add up’ means the day lines in a month do not add up to the calendar days; such a vessel can only be submitted once they do. Search by number or name, or show only vessels with flags. Click Fill in to open the vessel; there you switch to another vessel with the picker or ‹ ›.`))}
      <div class="selrow"><div class="seg" role="group" aria-label="Business">${BIZ.map(b => H`<button data-act="biz" data-v="${b.id}" aria-pressed="${b.id === biz}">${b.naam}</button>`)}</div></div>
      ${unitBar(uid)}
      ${kpis}
      <section class="card"><div class="vfilt"><div class="seg" role="group" aria-label="${L('Weergave van het overzicht', 'Overview layout')}"><button type="button" data-act="vpref" data-k="vt" data-v="tegels" aria-pressed="${p.vt !== 'tabel'}">${L('Tegels', 'Tiles')}</button><button type="button" data-act="vpref" data-k="vt" data-v="tabel" aria-pressed="${p.vt === 'tabel'}">${L('Tabel', 'Table')}</button></div>
        <input type="search" class="vq" data-inp="vq" value="${S.vq}" placeholder="${L('Zoek op nummer of naam', 'Search by number or name')}" aria-label="${L('Zoek een schip op nummer of naam', 'Search a vessel by number or name')}">
        <label class="chk"><input type="checkbox" data-chg="vflag" ${S.vflag ? raw('checked') : ''}>${L('Alleen met meldingen', 'Only with flags')}</label>
        <span class="note" id="vcount" aria-live="polite">${L(`${shown.length} van ${list.length} schepen`, `${shown.length} of ${list.length} vessels`)}</span></div>
        ${shown.length ? (p.vt === 'tabel' ? table : tiles) : H`<p class="note">${L('Geen schepen die aan de zoekopdracht voldoen.', 'No vessels match the search.')}</p>`}
      </section>
      ${statusbar()}`;
  }
  function vView() {
    const ver = S.ver, cid = otherVer(), ref = B.refOf(ver), am = B.amOf(ver), p = vp(), list = bizVes(S.biz), tot = !!S.vtot;
    const v = ves(S.vid), uid = S.biz, ed = !tot && canEdit(uid), i = list.indexOf(v), info = k => (window.APP.info ? window.APP.info(k) : '');
    const ids = list.map(x => x.id), c = tot ? B.sumV(ver, ids) : B.calcV(ver, v.id), cc = tot ? B.sumV(cid, ids) : B.calcV(cid, v.id);
    const st = tot ? null : vStat(v.id), gap = tot ? [] : B.daysGap(c).map((g, m) => (c.inF[m] ? g : 0)), gs = tot ? [] : vGaps(c);
    const fl = tot ? null : B.data[ver].fleet[v.id], dk = tot ? null : B.dockOf(ver, v.id), key = tot ? '' : cmKey('v:' + v.id);
    const flTxt = !fl ? L('niet in de vloot in deze versie', 'not in the fleet in this version') : fl[0] === 0 && fl[1] === 11 ? L('hele jaar in de vloot', 'in the fleet all year') : L(`in de vloot ${MND[fl[0]]}–${MND[fl[1]]}${v.nieuw ? ' (nieuwbouw)' : ' (verkoop)'}`, `in the fleet ${MND[fl[0]]}–${MND[fl[1]]}${v.nieuw ? ' (newbuild)' : ' (sale)'}`);
    const meta = tot ? L(`Som van ${list.length} schepen · alleen te lezen; invullen doe je per schip`, `Sum of ${list.length} vessels · read-only; you fill in each vessel`) : H`${v.id} · ${v.type} · ${L('bouwjaar', 'built')} ${v.bouw} · ${bizName(v.biz)} · ${flTxt} · ${dk ? L(`${dk.n > 1 ? `${dk.n} dokkingen vanaf` : 'dokking'} ${MND[dk.m]} (${dk.d} dagen)`, `${dk.n > 1 ? `${dk.n} drydockings from` : 'drydocking'} ${MND[dk.m]} (${dk.d} days)`) : L('geen dokking', 'no drydocking')}`;
    const pm = ['m', 'q', 'y', 'n'].includes(p.vprev) ? p.vprev : 'q';
    const pre = pm === 'n' ? [] : [...(pm === 'm' ? M12.map(m => ({ l: MND[m], idx: [m] })) : pm === 'q' ? [0, 1, 2, 3].map(q => ({ l: 'Q' + (q + 1), idx: [q * 3, q * 3 + 1, q * 3 + 2] })) : []), { l: L('Jaar', 'Year'), idx: M12 }];
    const folds = new Set(p.vfold || []), allF = B.TSEC.every(sx => folds.has(sx));
    const rows = VROWS.map(r => (r.g ? r : SRCGO[r.src] ? { ...r, go: SRCGO[r.src], gov: S.vid, fx: m => srcForm(ver, tot ? null : v.id, r.k, m), ro: 1 } : { ...r, fx: m => vForm(c, r.k, m), p: r.ov ? ['v', S.vid, 'ov', r.k] : undefined, ro: tot ? 1 : 0 }));
    const pick = H`<div class="vtool" role="toolbar" aria-label="${L('Schip kiezen', 'Choose a vessel')}">
        <button type="button" class="btn" data-act="vov">▦ ${L('Overzicht schepen', 'Vessel overview')}</button>
        <div class="vnav"><button type="button" class="btn ic" data-act="vstep" data-v="-1" aria-label="${L('Vorig schip', 'Previous vessel')}" ${!tot && i > 0 ? '' : raw('disabled')}>‹</button>
          <button type="button" class="btn vpick" id="vpick" data-act="vpick" aria-haspopup="listbox" aria-expanded="false">${tot ? H`<b>${L('Totaal', 'Total')}</b> ${bizName(S.biz)}` : H`${sdot(st.st)}<b>${v.id}</b> ${v.naam}`} <span aria-hidden="true">▾</span></button>
          <button type="button" class="btn ic" data-act="vstep" data-v="1" aria-label="${L('Volgend schip', 'Next vessel')}" ${!tot && i < list.length - 1 ? '' : raw('disabled')}>›</button>
          <span class="note">${tot ? L(`${list.length} schepen`, `${list.length} vessels`) : L(`schip ${i + 1} van ${list.length}`, `vessel ${i + 1} of ${list.length}`)}</span></div>
        <button type="button" class="btn" data-act="vtot" aria-pressed="${tot}">${L('Totaal', 'Total')}</button>
        <button type="button" class="btn" data-act="vmenu" aria-haspopup="true">${L('Weergave', 'Display')} ▾</button></div>`;
    const rng = openRange();
    const gapBox = gs.length ? H`<div class="vgap" role="alert"><b>${L('Dagen tellen niet op', 'Days do not add up')}</b>${info('in.vdays')} ${L(`in ${gapTxt(gs)}. OPEX days (operationele plus niet-operationele dagen) moeten per maand gelijk zijn aan Calendar days. De maand staat rood en de dagregels hebben een rode rand; pas ze aan. Indienen kan pas als de dagen kloppen.`, `in ${gapTxt(gs)}. OPEX days (operational plus non-operational days) must equal calendar days in every month. The month is red and the day lines have a red border; adjust them. You can only submit once the days add up.`)}</div>` : '';
    const ctl = H`<div class="selrow vctl"><div class="acts"><span class="note">${info('in.vview')}${L(`${B.vn(cid)} tonen per`, `Show ${B.vn(cid)} by`)}</span><div class="seg" role="group" aria-label="${L(`${B.vn(cid)} tonen per`, `Show ${B.vn(cid)} by`)}">${[['m', 'Maand', 'Month'], ['q', 'Kwartaal', 'Quarter'], ['y', 'Jaar', 'Year'], ['n', 'Niet', 'None']].map(([k, nl, en]) => H`<button type="button" data-act="vpref" data-k="vprev" data-v="${k}" aria-pressed="${pm === k}">${L(nl, en)}</button>`)}</div>
        <button type="button" class="btn" data-act="vfoldall" data-v="${allF ? 'open' : 'fold'}">${allF ? L('Alle blokken uitklappen', 'Expand all blocks') : L('Alle blokken inklappen', 'Collapse all blocks')}</button></div>${gridActs(cid, 1)}</div>`;
    const lgx = H`<span><i style="background:var(--warn-soft);box-shadow:inset 0 -2px 0 var(--warn)"></i>${L('Vast bedrag (in plaats van de berekening)', 'Fixed amount (instead of the calculation)')}${info('in.vfix')}</span><span><i style="background:var(--card);outline:2px solid var(--bad);outline-offset:-2px"></i>${L('Dagen tellen niet op', 'Days do not add up')}</span><span><i class="lg-src"></i>${L('Uit een ander scherm, hier alleen lezen', 'From another screen, read-only here')}</span>`;
    const tcls = [p.vsz === 's' ? 'sz-s' : p.vsz === 'l' ? 'sz-l' : '', p.vf === false ? 'nof' : ''].filter(Boolean).join(' ');
    return H`${backH()}${pick}<div class="vh"><div><h1>${tot ? H`${L('Totaal', 'Total')} ${bizName(S.biz)}` : v.naam}${info('in.ves')}</h1><p>${meta}</p></div></div>
      ${uitleg(tot ? L('Het totaal van de business: de regels van alle schepen opgeteld; tarieven en verhoudingen opnieuw uit de totalen.', 'The total of the business: the lines of all vessels added up; rates and ratios recalculated from the totals.') : L('Per schip vul je de gele regels in volgens het template; de tool rekent de rest uit.', 'For each vessel you fill in the yellow lines of the template; the tool calculates the rest.'), tot ? L('Invullen doe je per schip: kies een schip in de keuzelijst of ga terug naar het overzicht.', 'You fill in each vessel: choose a vessel in the picker or go back to the overview.') : L(`Gele cellen zijn invoer${am >= 0 ? `; ${am >= 11 ? 'alle maanden' : `januari t/m ${MLONG.nl[am]}`} zijn actuals en staan vast` : ''}. De dagen moeten per maand optellen: operationele plus niet-operationele dagen (OPEX days) = Calendar days. Dokdagen en dokkosten komen uit Dokkingen, de afschrijvingen uit Afschrijvingen & activa. Charter hire, commissie en C&O fee rekent de tool uit; wil je een vast bedrag, typ het dan in de cel (oranje), en maak de cel leeg om weer uit te rekenen. Met de vakjes + en − klap je blokken en subtotalen in. Met ⋯ verdeel je een jaarbedrag, kopieer je naar rechts of neem je de vergelijking over. Elke wijziging komt in het logboek.`, `Yellow cells are input${am >= 0 ? `; ${am >= 11 ? 'every month is' : `January to ${MLONG.en[am]} are`} actuals and locked` : ''}. The days must add up in every month: operational plus non-operational days (OPEX days) = calendar days. Drydock days and costs come from Drydockings, depreciation from Depreciation & assets. Charter hire, commissions and the C&O fee are calculated; for a fixed amount, type it in the cell (orange), and clear the cell to calculate again. Use the + and − boxes to collapse blocks and subtotals. Use ⋯ to spread an annual amount, copy to the right or take over the comparison. Every change goes into the change log.`))}
      ${unitBar(uid)}
      ${ed && rng ? H`<p class="note" style="margin:-4px 0 10px"><b>${L('Nodig:', 'Needed:')}</b> ${L(`dagen, hire per day en operating expenses voor ${rng}, dagen die per maand optellen, en een toelichting als het trading result meer dan ${ST.THR.pct}% of ${ST.THR.abs}k van ${refW(ref)} afwijkt.`, `days, hire per day and operating expenses for ${rng}, days that add up in every month, and an explanation if the trading result differs from ${refW(ref)} by more than ${ST.THR.pct}% or ${ST.THR.abs}k.`)}</p>` : ''}
      ${gapBox}${ctl}
      ${grid({ rows, cur: c, cmp: cc, cmpLabel: B.short(cid), path: ['v', S.vid], kind: 'v', id: tot ? 'tot-' + S.biz : v.id, ctx: tot ? L(`Totaal ${bizName(S.biz)}`, `Total ${bizName(S.biz)}`) : v.naam, unitId: uid, editable: m => ed && m > am && !!c.inF[m], na: m => !c.inF[m], cmpIn: m => !!cc.inF[m],
        pre, preVal: (r, cp, idx) => (idx.length === 12 ? cp.fy[r.k] : B.spanT(r.k, cp, idx)), fold: { sec: sx => folds.has(sx), sub: g => folds.has('sub:' + g) }, gap, tcls, lgx, noCmpRows: 1 })}
      <div style="margin-top:16px">${!tot && showToel(key) ? toelCard(key, L('het trading result', 'the trading result'), c.fy.tr, B.calcV(ref, v.id).fy.tr, B.vn(ref), uid) : ''}</div>
      ${statusbar()}`;
  }
  V.schepen = {
    render() {
      const u = U();
      if (u.edit !== 'all' && u.edit.length && !S.vidSet) { S.biz = u.edit[0]; if (ves(S.vid).biz !== S.biz) S.vid = bizVes(S.biz)[0].id; }
      if (S.vidSet === 1) { S.vview = 'v'; S.vtot = false; S.vidSet = 2; S.biz = ves(S.vid).biz; } // via een doorklik of controle naar één schip
      if (!BIZ.some(b => b.id === S.biz)) S.biz = ves(S.vid).biz;
      if (ves(S.vid).biz !== S.biz) S.vid = bizVes(S.biz)[0].id;
      return S.vview === 'v' ? vView() : vOverview();
    }
  };
  // Keuzelijst met zoeken (popover) en het menu Weergave
  function vPicker(btn) {
    const pop = $('#pop'), list = bizVes(S.biz);
    pop.innerHTML = H`<div class="vpk"><input type="search" data-inp="vpick" placeholder="${L('Zoek op nummer of naam', 'Search by number or name')}" aria-label="${L('Zoek een schip op nummer of naam', 'Search a vessel by number or name')}" autocomplete="off">
      <div class="vpl" role="listbox" aria-label="${L('Schepen', 'Vessels')}"><button type="button" role="option" data-act="vgo" data-v="tot" data-q="totaal total" aria-selected="${!!S.vtot}"><b>${L('Totaal', 'Total')}</b> ${bizName(S.biz)}</button>${list.map(x => H`<button type="button" role="option" data-act="vgo" data-v="${x.id}" data-q="${`${x.id} ${x.naam}`.toLowerCase()}" aria-selected="${!S.vtot && x.id === S.vid}">${sdot(vStat(x.id).st)}<b>${x.id}</b> ${x.naam}</button>`)}</div></div>`.s;
    vPlace(pop, btn);
    pop.querySelector('input').focus();
  }
  function vPlace(pop, btn) {
    const b = btn.getBoundingClientRect();
    pop.hidden = false;
    pop.style.left = Math.max(8, Math.min(b.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
    pop.style.top = Math.min(b.bottom + 4, window.innerHeight - pop.offsetHeight - 8) + 'px';
  }
  function vMenu(btn) {
    const pop = $('#pop'), p = vp();
    pop.innerHTML = H`<div class="vmn" role="group" aria-label="${L('Weergave', 'Display')}"><p class="note">${L('Tekstgrootte', 'Text size')}</p><div class="seg">${[['s', 'Klein', 'Small'], ['n', 'Normaal', 'Normal'], ['l', 'Groot', 'Large']].map(([k, nl, en]) => H`<button type="button" data-act="vpref" data-k="vsz" data-v="${k}" aria-pressed="${(p.vsz || 'n') === k}">${L(nl, en)}</button>`)}</div>
      <button type="button" class="vmt" data-act="vpref" data-k="vf" data-v="${p.vf === false ? '1' : '0'}" aria-pressed="${p.vf !== false}">${p.vf !== false ? '☑' : '☐'} ${L('Formules onder de regelnaam', 'Formulas below the line name')}</button></div>`.s;
    vPlace(pop, btn);
    pop.querySelector('button').focus();
  }
  /* ---------- overige posten ---------- */
  V.overig = {
    render() {
      const cid = otherVer(), am = B.amOf(S.ver), c = B.calcTop(S.ver), cc = B.calcTop(cid), ed = canEdit('top');
      return H`${backH()}<div class="vh"><div><h1>${L('Overige posten', 'Other items')}</h1><p>${L('Posten onder het EBITDA, op groepsniveau · invuller Sanne Visser', 'Items below EBITDA, at group level · contributor Sanne Visser')}</p></div>
          ${gridActs(cid)}</div>
        ${uitleg(L('Overige bedrijfsopbrengsten, rente, koersverschillen en belastingen worden op groepsniveau gepland, als bedrag per maand. Afschrijvingen plan je onder Afschrijvingen & activa.', 'Other operating income, interest, FX results and taxes are planned at group level, as an amount per month. Depreciation is planned under Depreciation & assets.'), L('Alle bedragen zijn positief ingevuld; de W&V zet kosten zelf negatief. Koersverschillen mogen negatief zijn (een verlies). Met ⋯ verdeel je een jaarbedrag over de open maanden.', 'All amounts are entered as positive; the P&L turns costs negative itself. FX results may be negative (a loss). Use ⋯ to spread an annual amount over the open months.'))}
        ${unitBar('top')}
        ${grid({ rows: TROWS, cur: c, cmp: cc, cmpLabel: B.vn(cid), path: ['top'], kind: 'top', id: 'grp', ctx: 'Overige posten', unitId: 'top', editable: m => ed && m > am })}
        ${statusbar()}`;
    }
  };

  /* ---------- G&A per entiteit ---------- */
  // Eén invuller per entiteit (de controller); binnen de entiteit plant de budgethouder per kostenplaats.
  V.ga = {
    render() {
      const u = U();
      if (!S.ccSet && u.edit !== 'all' && u.edit.length) { const e0 = u.edit.find(isEnt); if (e0 && (B.ccOf(S.cc) || {}).ent !== e0) S.cc = B.entCC(e0)[0].id; }
      const k = B.ccOf(S.cc) || CC[0], eid = k.ent, e = B.entOf(eid), ccs = B.entCC(eid);
      S.cc = k.id; S.ent = eid;
      const cid = otherVer(), ref = B.refOf(S.ver), am = B.amOf(S.ver), c = B.calcCC(S.ver, k.id), cc = B.calcCC(cid, k.id), uid = eid, ed = canEdit(uid), key = cmKey('cc:' + k.id);
      const open = B.isOpen(S.ver), dq = open ? dqUnit(eid) : { err: [], warn: [] };
      const dot = (ne, nw) => (ne ? H`<span class="dot" style="background:var(--bad)" aria-label="${L('moet nog worden opgelost', 'still to be resolved')}"></span>` : nw ? H`<span class="dot" style="background:var(--warn)" aria-label="${L('waarschuwing', 'warning')}"></span>` : '');
      const ccChk = id => { if (!open) return [0, 0]; const a = checkCC(id); return [a.err.length + dq.err.filter(x => x.cc === id).length, a.warn.length + dq.warn.filter(x => x.cc === id).length]; };
      const entChk = id => { if (!open || !inRound(id)) return [0, 0]; const a = checkUnit(id); return [a.err.length, a.warn.length]; };
      const fyE = (ver, id) => B.entCC(id).reduce((s, x) => s + B.calcCC(ver, x.id).fy.tot, 0);
      const fteE = (ver, id) => B.entCC(id).reduce((s, x) => s + B.calcCC(ver, x.id).fy.fte, 0);
      const gb = B.calcCC(ref, k.id).fy.gpf, gf = c.fy.gpf, warn = open && gb && gf > gb * (1 + ST.THR.opex / 100);
      const sc = B.short(S.ver), sb = B.short(cid);
      const ovRows = ccs.map(x => { const a = B.calcCC(S.ver, x.id), b = B.calcCC(cid, x.id), d = b.fy.tot - a.fy.tot; return H`<tr${x.id === k.id ? raw(' class="sel"') : ''}><th class="tl" scope="row"><button class="lnk" data-act="set" data-k="cc" data-v="${x.id}">${x.code} ${x.naam}</button></th><td class="tl hs">${x.own}</td><td>${F.n(a.fy.fte, 1)}</td><td>${F.k(a.fy.tot)}</td><td>${F.k(b.fy.tot)}</td><td class="${cls(d, 500)}">${F.dk(d)}</td></tr>`; });
      const tA = fyE(S.ver, eid), tB = fyE(cid, eid);
      const info = x => (window.APP.info ? window.APP.info(x) : '');
      return H`${backH()}<div class="vh"><div><h1>${eid} ${e.naam}${info('in.ga')}</h1><p>${L(`Entiteit · invuller ${e.wie} · ${ccs.length} kostenplaatsen · gemiddeld ${F.n(fteE(S.ver, eid), 1)} FTE · G&A ${F.m(tA)} USD`, `Entity · contributor ${e.wie} · ${ccs.length} cost centres · average ${F.n(fteE(S.ver, eid), 1)} FTE · G&A USD ${F.m(tA)}`)}</p></div>
          ${gridActs(cid)}</div>
        ${uitleg(L('G&A wordt per entiteit geladen en ingediend. Binnen de entiteit plan je per kostenplaats: FTE en loonkosten per FTE bepalen de salarissen, de overige kosten vul je als bedrag per maand in.', 'G&A is loaded and submitted per entity. Within the entity you plan per cost centre: FTE and salary cost per FTE determine salaries; other costs are entered as an amount per month.'), L('De controller van de entiteit dient alle kostenplaatsen in één keer in; de budgethouder staat bij elke kostenplaats. Salarissen en sociale lasten kun je ook als bedrag per maand plannen: klik op ‘driver’ in de regel of kies het via ⋯. De tool waarschuwt als de kosten per FTE meer dan de ingestelde drempel boven de vergelijking liggen.', 'The entity controller submits all cost centres in one go; the budget holder is shown for each cost centre. Salaries and social charges can also be planned as an amount per month: click ‘driver’ in the line or choose it via ⋯. The tool warns when the cost per FTE exceeds the comparison by more than the set threshold.'))}
        <div class="selrow"><div class="seg" role="group" aria-label="${L('Entiteit', 'Entity')}">${ENT.map(x => { const [ne, nw] = entChk(x.id); return H`<button data-act="ent" data-v="${x.id}" aria-pressed="${x.id === eid}">${dot(ne, nw)}${x.id} ${x.naam}</button>`; })}</div></div>
        ${unitBar(uid)}
        <section class="card"><div class="figbar"><div><h2>${L(`Kostenplaatsen van ${eid}`, `Cost centres of ${eid}`)}</h2><p class="sub">${L(`G&A in duizenden USD, ${sc} tegenover ${sb}. Kies een kostenplaats om hem hieronder in te vullen.`, `G&A in thousands of USD, ${sc} against ${sb}. Choose a cost centre to fill it in below.`)}</p></div></div>
          <div class="scroll"><table class="ovt"><thead><tr><th class="tl">${L('Kostenplaats', 'Cost centre')}</th><th class="tl hs">${L('Budgethouder', 'Budget holder')}</th><th>FTE</th><th>${sc}</th><th>${sb}</th><th>Δ</th></tr></thead><tbody>${ovRows}<tr class="t"><th class="tl" scope="row">${L('Totaal', 'Total')} ${eid}</th><td class="hs"></td><td>${F.n(fteE(S.ver, eid), 1)}</td><td>${F.k(tA)}</td><td>${F.k(tB)}</td><td class="${cls(tB - tA, 500)}">${F.dk(tB - tA)}</td></tr></tbody></table></div></section>
        <div class="selrow" style="margin-top:12px"><div class="acts" role="group" aria-label="${L('Kostenplaats', 'Cost centre')}">${ccs.map(x => { const [ne, nw] = ccChk(x.id); return H`<button class="btn sm" data-act="set" data-k="cc" data-v="${x.id}" aria-pressed="${x.id === k.id}">${dot(ne, nw)}${x.code} ${x.naam}</button>`; })}</div></div>
        <h2 class="gh2">${B.ccName(k.id)} <span class="note">${L(`budgethouder ${k.own} · gemiddeld ${F.n(c.fy.fte, 1)} FTE · G&A per FTE ${F.n(gf)} USD per maand`, `budget holder ${k.own} · average ${F.n(c.fy.fte, 1)} FTE · G&A per FTE USD ${F.n(gf)} per month`)}</span></h2>
        ${warn ? H`<p class="uitleg" style="background:var(--warn-soft)">${L(`G&A per FTE ligt ${F.dp((gf / gb - 1) * 100)} boven ${refW(ref)} (${F.n(gf)} tegen ${F.n(gb)} USD per maand). Controleer FTE en loonkosten.`, `G&A per FTE is ${F.dp((gf / gb - 1) * 100)} above ${refW(ref)} (${F.n(gf)} against ${F.n(gb)} USD per month). Check FTE and salary costs.`)}</p>` : ''}
        ${grid({ rows: mRows('cc', k.id, GROWS), cur: c, cmp: cc, cmpLabel: B.vn(cid), path: ['ga', k.id], kind: 'cc', id: k.id, ctx: B.ccName(k.id, 1), unitId: uid, editable: m => ed && m > am })}
        <div style="margin-top:16px">${showToel(key) ? toelCard(key, L(`de G&A-kosten van ${k.code} ${k.naam}`, `G&A costs of ${k.code} ${k.naam}`), -c.fy.tot, -B.calcCC(ref, k.id).fy.tot, B.vn(ref), uid) : ''}</div>
        ${statusbar()}`;
    }
  };

  /* ---------- dokkingen ---------- */
  // Per dokregel: dagen en kosten per maand, met de soort dokking. Regels uit het budget of een eerdere forecast blijven staan
  // (op 0 zetten kan); regels die in deze versie zijn toegevoegd kun je verwijderen.
  const ser = (r, ks) => { const o = { fy: {} }; ks.forEach(k => { o[k] = M12.map(m => +(r[k] || [])[m] || 0); o.fy[k] = sum(o[k]); }); return o; };
  const srcPill = (r, cur) => (r.src === cur ? (B.ver(cur).kind === 'ac' ? '' : H`<span class="pill blue">${L(`nieuw in ${B.vn(cur)}`, `new in ${B.vn(cur)}`)}</span>`) : H`<span class="pill">${L(`uit ${B.vn(r.src)}`, `from ${B.vn(r.src)}`)}</span>`);
  const hasActRow = (r, ks, am) => ks.some(k => (r[k] || []).some((x, m) => m <= am && +x));
  // Dokdagen komen in de dagen van het schip: tellen ze daardoor niet meer op, dan moet de invuller van de business de dagen aanpassen
  function dkGap(ver) {
    const list = VES.filter(v => B.docks(ver, v.id).length && B.data[ver].fleet[v.id]).map(v => ({ v, gs: vGaps(B.calcV(ver, v.id), ver) })).filter(x => x.gs.length);
    if (!list.length) return '';
    return H`<div class="vgap" role="status"><b>${L('Dagen tellen niet op', 'Days do not add up')}</b> ${L('bij', 'for')} ${list.map((x, i) => H`${i ? '; ' : ''}<button type="button" class="lnk" data-act="task" data-a="schepen" data-v="${x.v.id}">${x.v.naam}</button>: ${gapTxt(x.gs)}`)}. ${L('De dokdagen tellen mee in de dagen van het schip; de invuller van de business past de employed of unemployed days aan, anders kan die business niet indienen.', 'Drydock days count in the vessel’s days; the business contributor adjusts the employed or unemployed days, otherwise that business cannot submit.')}</div>`;
  }
  V.dokken = {
    render() {
      const cur = S.ver, cv = otherVer(), am = B.amOf(cur), ed = canEdit('dock'), D = B.data[cur], sc = B.short(cur), sb = B.short(cv);
      const info = k => (window.APP.info ? window.APP.info(k) : '');
      const rs = B.docks(cur), rb = B.docks(cv), cm = Object.fromEntries(rb.map(r => [r.id, r]));
      const only = rb.filter(r => !(D.dk || {})[r.id]);
      const tot = (list, k) => list.reduce((s, r) => s + sum(r[k]), 0), cnt = list => list.filter(r => sum(r.d) || sum(r.c)).length;
      const rows = [];
      rs.forEach(r => {
        const v = ves(r.vid), fl = D.fleet[r.vid], inF = m => !!fl && m >= fl[0] && m <= fl[1], nm = dkObj(r, 1), b = cm[r.id];
        const del = ed && r.src === cur && !hasActRow(r, ['d', 'c'], am);
        const tsel = ed ? H`<select class="dktype" data-chg="dktype" data-id="${r.id}" aria-label="${L(`Soort dokking ${v.naam}`, `Type of drydocking ${v.naam}`)}">${B.DTYPE.map(t => H`<option value="${t.id}" ${t.id === r.type ? raw('selected') : ''}>${t.naam}</option>`)}</select>` : H`<span>${B.dtype(r.type).naam}</span>`;
        const chg = b && b.type !== r.type ? H`<span class="note">${L(`was ${B.dtype(b.type).naam} in ${sb}`, `was ${B.dtype(b.type).naam} in ${sb}`)}</span>` : '';
        // afschrijving van deze dokregel: termijn van de soort (instelling van de versie) en of hij de bestaande dokkingen vervangt
        const dt = B.dterm(cur, r.type), e = B.doneM(r), C = sum(r.c), af = B.calcAfs(cur, r.vid), isStop = af.stop && af.stop.id === r.id;
        const depT = !C || e < 0 ? '' : e >= 11 ? L(`afschrijving over ${dt.mnd} maanden, vanaf januari volgend jaar`, `depreciated over ${dt.mnd} months, from January next year`)
          : L(`afschrijving ${F.n(C / dt.mnd)} per maand vanaf ${MND[e + 1]} (${F.n(C)} ÷ ${dt.mnd} maanden)`, `depreciation ${F.n(C / dt.mnd)} per month from ${MND[e + 1]} (${F.n(C)} ÷ ${dt.mnd} months)`);
        const rpT = isStop ? (af.stop.m > am ? stopTxt(af) : L('vervangt de bestaande dokkingen', 'replaces the existing drydockings')) : dt.repl && C && af.stop ? L(`vervangt niets: ${B.dtype(af.stop.type).naam} in ${MND[af.stop.m]} deed dat al`, `replaces nothing: ${B.dtype(af.stop.type).naam} in ${MND[af.stop.m]} already did`) : !dt.repl && C ? L('vervangt de vorige dokking niet', 'does not replace the previous drydocking') : '';
        const depH = depT || rpT ? H`<span class="note stopn">${[depT, rpT].filter(Boolean).join(' · ')}</span>` : '';
        rows.push({ gc: 'gx', gt: dkObj(r), gh: H`<span class="gxi"><b>${v.naam}</b>${tsel}${srcPill(r, cur)}${chg}${r.note ? H`<span class="note">${tr(r.note)}</span>` : ''}${del ? H`<button class="btn sm" data-act="dkdel" data-id="${r.id}">${L('Verwijderen', 'Delete')}</button>` : ''}${depH}</span>` });
        const c = ser(r, ['d', 'c']), cb = b ? ser(b, ['d', 'c']) : null;
        DKROWS.forEach(d => rows.push({ ...d, id: `${r.id}:${d.k}`, cur: c, cmp: cb, p: ['dk', r.id, d.k], ctx: nm, ck: cmKey(`dk:${r.id}:${d.k}`), ed: m => ed && m > am && inF(m), na: m => !inF(m) && !c[d.k][m] }));
      });
      const agg = list => { const o = { d: Z(), c: Z(), fy: {} }; list.forEach(r => M12.forEach(m => { o.d[m] += +r.d[m] || 0; o.c[m] += +r.c[m] || 0; })); o.fy.d = sum(o.d); o.fy.c = sum(o.c); return o; };
      if (rs.length) {
        const ta = agg(rs), tb = agg(rb);
        rows.push({ g: L('Totaal dokkingen', 'Total drydockings') });
        DKROWS.forEach(d => rows.push({ k: d.k, l: d.k === 'd' ? 'Dokdagen totaal' : 'Dokkosten totaal', u: d.u, fav: d.fav, t: d.k === 'c' ? 1 : 0, b: d.k === 'd' ? 1 : 0, id: `tot:${d.k}`, cur: ta, cmp: tb, ctx: 'Dokkingen' }));
      }
      const vesL = L('Schip', 'Vessel'), dL = L('dagen', 'days');
      const gv = VES.filter(v => rs.some(r => r.vid === v.id) || rb.some(r => r.vid === v.id));
      const dd = (list, vid, m) => list.filter(r => r.vid === vid).reduce((s, r) => s + (+r.d[m] || 0), 0);
      const tip = (list, vid, m, lab) => list.filter(r => r.vid === vid && +r.d[m]).map(r => `${lab}: ${B.dtype(r.type).naam}, ${r.d[m]} ${dL}`).join('\n');
      const gantt = H`<table class="heat" style="min-width:640px"><thead><tr><th class="tl">${vesL}</th>${M12.map(m => H`<th>${MND[m]}</th>`)}</tr></thead><tbody>${gv.map(v => H`<tr><th scope="row" class="tl" style="padding:0 8px">${v.naam}</th>${M12.map(m => {
        const f = dd(rs, v.id, m), b = dd(rb, v.id, m);
        const st = f && b ? 'background:var(--navy);color:#fff;outline:2px solid var(--py);outline-offset:-4px' : f ? 'background:var(--navy);color:#fff' : b ? 'box-shadow:inset 0 0 0 2px var(--py)' : '';
        const t = [tip(rs, v.id, m, sc), tip(rb, v.id, m, sb)].filter(Boolean).join('\n');
        return H`<td style="${st}" data-tip="${t}">${f ? f + 'd' : b ? raw('<span class="muted">B</span>') : ''}</td>`;
      })}</tr>`)}</tbody></table>`;
      const gtab = H`<table><thead><tr><th class="tl">${vesL}</th><th class="tl">${L('Soort', 'Type')}</th><th>${sc} ${dL}</th><th>${sb} ${dL}</th></tr></thead><tbody>${[...rs, ...only].map(r => { const b = cm[r.id], a = (D.dk || {})[r.id]; return H`<tr><th class="tl">${ves(r.vid).naam}</th><td class="tl">${B.dtype(r.type).naam}</td><td>${a ? sum(a.d) : '–'}</td><td>${b ? sum(b.d) : '–'}</td></tr>`; })}</tbody></table>`;
      return H`${backH()}<div class="vh"><div><h1>${L('Dokkingen', 'Drydockings')}${info('in.dock')}</h1><p>${L(`${sc}: ${cnt(rs)} dokkingen, ${tot(rs, 'd')} dokdagen, ${F.m(tot(rs, 'c'))} USD · ${sb}: ${cnt(rb)} dokkingen, ${tot(rb, 'd')} dagen, ${F.m(tot(rb, 'c'))}`, `${sc}: ${cnt(rs)} drydockings, ${tot(rs, 'd')} drydock days, USD ${F.m(tot(rs, 'c'))} · ${sb}: ${cnt(rb)} drydockings, ${tot(rb, 'd')} days, ${F.m(tot(rb, 'c'))}`)}</p></div>
          <div class="acts">${ed ? H`<button class="btn pri" data-act="dkadd">${L('+ Dokking toevoegen', '+ Add drydocking')}</button>` : ''}<button class="btn" data-act="undo" ${UNDO.length ? '' : raw('disabled')}>${L('Ongedaan maken', 'Undo')}</button><button class="btn" data-act="cmprows" aria-pressed="${S.cmpRows}">${L(`${B.vn(cv)} per maand`, `${B.vn(cv)} by month`)}</button><button class="btn" data-act="copygrid">${L('Kopiëren', 'Copy')}</button></div></div>
        ${uitleg(L('Je vult per dokking de dagen en de kosten per maand in, net als bij de schepen. De soort dokking kies je in de kop van de regel.', 'For each drydocking you enter the days and the costs per month, just like for the vessels. You choose the type of drydocking in the header of the line.'), L(`De dokdagen gaan van de operationele dagen van het schip af; de kosten gaan via de kasstroom en worden na de dokking afgeschreven (special survey en major maintenance in 60 maanden, intermediate survey in 30, modification in 120). Regels uit het budget of een eerdere forecast blijven staan: zet ze op 0 als een dokking vervalt. Is er een dokking nodig die nergens in stond, voeg dan zelf een regel toe; die kun je ook weer verwijderen.`, `The drydock days are deducted from the vessel's operating days; the costs go through cash flow and are depreciated after the drydocking (special survey and major maintenance over 60 months, intermediate survey over 30, modification over 120). Lines from the budget or an earlier forecast stay: set them to 0 if a drydocking is cancelled. If you need a drydocking that was not included anywhere, add a line yourself; you can delete it again.`))}
        ${unitBar('dock')}
        ${dkGap(cur)}
        ${rs.length ? grid({ rows, cur: { fy: {} }, cmp: { fy: {} }, cmpLabel: B.vn(cv), path: ['dk'], kind: 'dk', id: 'dock', ctx: 'Dokkingen', unitId: 'dock', editable: () => false }) : H`<p class="note">${L(`Geen dokkingen in ${B.vn(cur)}.`, `No drydockings in ${B.vn(cur)}.`)}</p>`}
        ${only.length ? H`<p class="note" style="margin-top:8px">${L(`Alleen in ${B.vn(cv)}: `, `Only in ${B.vn(cv)}: `)}${only.map(r => `${dkObj(r)} (${sum(r.d)} ${dL}, ${F.k(sum(r.c))}k)`).join(' · ')}</p>` : ''}
        <div style="margin-top:16px">${figure('gantt', L('Dokplanning over het jaar', 'Drydock schedule for the year'), L(`Gevuld = ${sc}, omlijnd = ${sb}. Zo zie je in één oogopslag wat er verschoven is.`, `Filled = ${sc}, outlined = ${sb}. This shows at a glance what has moved.`), H`<div class="scroll">${gantt}</div>`, gtab)}</div>
        ${statusbar()}`;
    }
  };
  ACT.dkadd = async () => {
    if (!canEdit('dock')) { toast(lockMsg('dock')); return; }
    const cur = S.ver, am = B.amOf(cur), D = B.data[cur], open = M12.filter(m => m > am);
    const vs = VES.filter(v => D.fleet[v.id] && D.fleet[v.id][1] > am);
    if (!open.length || !vs.length) { toast(L('Geen open maanden om een dokking in te plannen', 'No open months to plan a drydocking in')); return; }
    const fd = await ask(L('Dokking toevoegen', 'Add drydocking'), H`<p class="note">${L(`Voor een dokking die niet in het budget of een eerdere forecast staat. De regel komt in ${B.vn(cur)}; de dagen en kosten kun je daarna per maand aanpassen of over meer maanden verdelen.`, `For a drydocking that is not in the budget or an earlier forecast. The line goes into ${B.vn(cur)}; you can then adjust the days and costs per month or spread them over more months.`)}</p>
      <div class="fgrid"><label>${L('Schip', 'Vessel')}<select name="v">${vs.map(v => H`<option value="${v.id}">${v.naam} (${bizName(v.biz)})</option>`)}</select></label>
      <label>${L('Soort dokking', 'Type of drydocking')}<select name="t">${B.DTYPE.map(t => H`<option value="${t.id}">${t.naam}</option>`)}</select></label>
      <label>${L('Maand', 'Month')}<select name="m">${open.map(m => H`<option value="${m}">${MLONG[I.lang][m]}</option>`)}</select></label>
      <label>${L('Dokdagen', 'Drydock days')}<input type="text" name="d" inputmode="decimal" autocomplete="off" value="0"></label>
      <label>${L('Dokkosten (USD)', 'Drydock cost (USD)')}<input type="text" name="c" inputmode="decimal" autocomplete="off" value="0"></label>
      <label>${L('Toelichting', 'Explanation')}<input type="text" name="n" maxlength="120" autocomplete="off" placeholder="${L('Bijvoorbeeld: klasse-eis', 'For example: class requirement')}"></label></div>`, L('Toevoegen', 'Add'));
    if (!fd) return;
    const vid = String(fd.get('v')), type = String(fd.get('t')), m = +fd.get('m'), d = parse(fd.get('d')), c = parse(fd.get('c')), note = String(fd.get('n') || '').trim();
    const fl = D.fleet[vid];
    if (d == null || c == null || d < 0 || c < 0) { toast(L('Vul geldige, positieve getallen in', 'Enter valid, positive numbers')); return; }
    if (!fl || m < fl[0] || m > fl[1]) { toast(L(`${ves(vid).naam} is in ${MLONG.nl[m]} niet in de vloot`, `${ves(vid).naam} is not in the fleet in ${MLONG.en[m]}`)); return; }
    if (d > B.DIM[m]) { toast(L(`${MLONG.nl[m]} telt ${B.DIM[m]} dagen; verdeel de dokdagen over meer maanden in het raster`, `${MLONG.en[m]} has ${B.DIM[m]} days; spread the drydock days over more months in the grid`)); return; }
    const id = newId('dk', `dk-${vid}-${cur.toLowerCase()}`), o = { vid, type, src: cur, d: Z(), c: Z(), note };
    o.d[m] = d; o.c[m] = c;
    apply([{ path: ['dk', id], v: o, unit: 'dock', obj: dkObj(o, 1), regel: 'Dokregel toegevoegd', m, van: '–', naar: `${F.n(d)} dagen · ${F.n(c)}`, fmt: String }], L(`Dokking toegevoegd: ${dkObj(o)}`, `Drydocking added: ${dkObj(o)}`), note);
    toast(L(`Dokking toegevoegd: ${dkObj(o)}, ${MLONG.nl[m]}`, `Drydocking added: ${dkObj(o)}, ${MLONG.en[m]}`));
  };
  ACT.dkdel = async el => {
    const id = el.dataset.id, r = (B.data[S.ver].dk || {})[id], am = B.amOf(S.ver);
    if (!r) return;
    if (!canEdit('dock')) { toast(lockMsg('dock')); return; }
    if (r.src !== S.ver) { toast(L(`Deze dokking komt uit ${B.vn(r.src)}. Zet de dagen en kosten op 0 als hij vervalt.`, `This drydocking comes from ${B.vn(r.src)}. Set the days and costs to 0 if it is cancelled.`)); return; }
    if (hasActRow(r, ['d', 'c'], am)) { toast(L('Deze dokking heeft actuals; zet de open maanden op 0.', 'This drydocking has actuals; set the open months to 0.')); return; }
    const fd = await ask(L('Dokregel verwijderen', 'Delete drydock line'), H`<p>${L(`${dkObj(r)} (${dockDesc(r)}) verwijderen uit ${B.vn(S.ver)}?`, `Delete ${dkObj(r)} (${dockDesc(r)}) from ${B.vn(S.ver)}?`)}</p><p class="note">${L('Met Ongedaan maken zet je hem terug.', 'You can bring it back with Undo.')}</p>`, L('Verwijderen', 'Delete'));
    if (!fd) return;
    apply([{ path: ['dk', id], v: undefined, unit: 'dock', obj: dkObj(r, 1), regel: 'Dokregel verwijderd', m: null, van: dockDesc(r), naar: '–', fmt: String }], L(`Dokregel verwijderd: ${dkObj(r)}`, `Drydock line deleted: ${dkObj(r)}`));
    toast(L(`Verwijderd: ${dkObj(r)}`, `Deleted: ${dkObj(r)}`));
  };
  CHGH.dktype = el => {
    const id = el.dataset.id, r = (B.data[S.ver].dk || {})[id];
    if (!r || !canEdit('dock')) { if (!canEdit('dock')) toast(lockMsg('dock')); render(true); return; }
    const nu = el.value, old = r.type;
    if (nu === old || !B.DTYPE.some(t => t.id === nu)) return;
    apply([{ path: ['dk', id, 'type'], v: nu, unit: 'dock', obj: dkObj(r, 1), regel: 'Soort dokking', m: null, van: I.nl(B.dtype(old).naam), naar: I.nl(B.dtype(nu).naam), fmt: String }], L(`${ves(r.vid).naam}: soort dokking ${B.dtype(nu).naam}`, `${ves(r.vid).naam}: type of drydocking ${B.dtype(nu).naam}`));
  };
  // Nieuwe sleutel voor een dokregel of activum die in geen enkele versie of momentopname voorkomt
  function newId(g, base) {
    const used = id => B.VERS.some(v => ((B.data[v.id] || {})[g] || {})[id] !== undefined) || ST.SNAP.some(s => s.rm && s.rm[`${g}:${id}`]);
    let i = 1, id;
    do id = `${base}-${i++}`; while (used(id));
    return id;
  }

  /* ---------- afschrijvingen & activa ---------- */
  V.afs = {
    render() {
      const cur = S.ver, cv = otherVer(), am = B.amOf(cur), ed = canEdit('afs'), D = B.data[cur], sc = B.short(cur), sb = B.short(cv);
      const info = k => (window.APP.info ? window.APP.info(k) : '');
      const tA = B.depTot(cur), tB = B.depTot(cv), tab = S.afsTab === 'oa' ? 'oa' : 'v';
      const kpi3 = (lab, a, b) => H`<span>${lab} <b>${F.m(sum(a))}</b> <span class="muted">(${sb} ${F.m(sum(b))})</span></span>`;
      let body;
      if (tab === 'v') {
        if (!BIZ.some(b => b.id === S.afsBiz)) S.afsBiz = BIZ[0].id;
        const vs = VES.filter(v => v.biz === S.afsBiz && (D.fleet[v.id] || sum(B.calcAfs(cur, v.id).tot)));
        const AK = ['sch', 'dok', 'nw', 'af', 'tot'], rows = [], agg = { sch: Z(), dok: Z(), nw: Z(), af: Z(), tot: Z(), fy: {} }, aggB = { sch: Z(), dok: Z(), nw: Z(), af: Z(), tot: Z(), fy: {} };
        let anyAf = false, anySold = false;
        vs.forEach(v => {
          const fl = D.fleet[v.id], inF = m => !!fl && m >= fl[0] && m <= fl[1], c = B.calcAfs(cur, v.id), cb = B.calcAfs(cv, v.id), ds = B.docks(cur, v.id).filter(r => sum(r.c));
          AK.forEach(k => M12.forEach(m => { agg[k][m] += c[k][m]; aggB[k][m] += cb[k][m]; }));
          const showAf = !!(c.stop || cb.stop || c.fy.af || cb.fy.af); anyAf = anyAf || showAf; anySold = anySold || !!(c.sold && c.sold.m < 11 && c.sold.m >= am);
          const bvH = ed ? H`<label class="bvin">${L('Boekwaarde bestaande dokkingen 1 jan', 'Book value of existing drydockings 1 Jan')}<input type="text" class="num" inputmode="decimal" autocomplete="off" data-chg="afsbv" data-v="${v.id}" value="${F.n(c.bv)}" aria-label="${L(`${v.naam}: boekwaarde bestaande dokkingen 1 januari (USD)`, `${v.naam}: book value of existing drydockings 1 January (USD)`)}"></label>`
            : H`<span class="note">${L('Boekwaarde bestaande dokkingen 1 jan', 'Book value of existing drydockings 1 Jan')} ${c.bv ? F.n(c.bv) : '–'}</span>`;
          const stH = H`${c.stop && c.stop.m > am ? H`<span class="note stopn">${stopTxt(c)}</span>` : ''}${c.sold && c.sold.m < 11 && c.sold.m >= am ? H`<span class="note stopn">${saleStopTxt(c)}</span>` : ''}`;
          const flTxt = !fl ? L('niet in de vloot', 'not in the fleet') : fl[0] === 0 && fl[1] === 11 ? '' : L(`in de vloot ${MND[fl[0]]}–${MND[fl[1]]}`, `in the fleet ${MND[fl[0]]}–${MND[fl[1]]}`);
          rows.push({ gc: 'gx', gt: v.naam, gh: H`<span class="gxi" data-afsv="${v.id}"><b>${v.naam}</b><span class="note">${[v.type, flTxt, ds.length ? L(`${ds.length} ${ds.length === 1 ? 'dokking' : 'dokkingen'} dit jaar`, `${ds.length} ${ds.length === 1 ? 'drydocking' : 'drydockings'} this year`) : ''].filter(Boolean).join(' · ')}</span>${bvH}${stH}</span>` });
          const nwTxt = m => nwDockTxt(cur, v.id, m);
          const stp = m => !!(c.stop && m >= c.stop.from && m > am);
          const afTxt = m => (c.stop && m === c.stop.m && m > am ? (c.bv ? L(`boekwaarde 1 jan ${F.n(c.bv)} − afschrijving bestaande dokkingen jan–${MND[m]} ${F.n(sum(c.dok.slice(0, m + 1)))} = ${F.n(c.af[m])}`, `book value 1 Jan ${F.n(c.bv)} − depreciation of existing drydockings Jan–${MND[m]} ${F.n(sum(c.dok.slice(0, m + 1)))} = ${F.n(c.af[m])}`) : L('geen boekwaarde 1 jan ingevuld, dus geen afboeking', 'no book value at 1 Jan entered, so no write-off'))
            : c.stop ? L(`alleen in de maand van de vervangende dokking (${MND[c.stop.m]})${c.stop.m <= am ? ', die al in de actuals zit' : ''}`, `only in the month of the replacing drydocking (${MND[c.stop.m]})${c.stop.m <= am ? ', which is already in the actuals' : ''}`) : L('geen vervangende dokking dit jaar', 'no replacing drydocking this year'));
          const sld = m => !!(c.sold && m > c.sold.m && m > am);
          AFROWS.filter(r => r.k !== 'af' || showAf).forEach(r => rows.push({ ...r, id: `${v.id}:${r.k}`, cur: c, cmp: cb, p: ['afs', v.id, r.k], ctx: v.naam, ck: cmKey(`afs:${v.id}:${r.k}`), ed: m => ed && m > am && inF(m) && !(r.k === 'dok' && stp(m)), na: m => !inF(m) && !c[r.k][m] && !sld(m),
            lk: m => (sld(m) ? saleStopTxt(c) : r.k === 'dok' && stp(m) ? stopTxt(c) + (c.dokIn[m] ? L(`. De ingevulde ${F.n(c.dokIn[m])} telt niet mee.`, `. The entered ${F.n(c.dokIn[m])} does not count.`) : '') : null),
            fx: r.k === 'nw' ? nwTxt : r.k === 'af' ? afTxt : r.k === 'tot' ? m => `${F.n(c.sch[m])} + ${F.n(c.dok[m])} + ${F.n(c.nw[m])}${c.af[m] ? ' + ' + F.n(c.af[m]) : ''} = ${F.n(c.tot[m])}` : null }));
        });
        AK.forEach(k => { agg.fy[k] = sum(agg[k]); aggB.fy[k] = sum(aggB[k]); });
        rows.push({ g: L(`Totaal ${bizName(S.afsBiz)}`, `Total ${bizName(S.afsBiz)}`) });
        AFROWS.filter(r => r.k !== 'af' || anyAf).forEach(r => rows.push({ k: r.k, l: r.l, u: r.u, fav: r.fav, t: r.k === 'tot' ? 1 : 0, id: `tot:${r.k}`, cur: agg, cmp: aggB, ctx: `Totaal ${bizName(S.afsBiz)}` }));
        body = H`<div class="selrow"><div class="seg" role="group" aria-label="Business">${BIZ.map(b => H`<button data-act="set" data-k="afsBiz" data-v="${b.id}" aria-pressed="${b.id === S.afsBiz}">${b.naam}</button>`)}</div></div>
          ${grid({ rows, cur: { fy: {} }, cmp: { fy: {} }, cmpLabel: B.vn(cv), path: ['afs'], kind: 'afs', id: S.afsBiz, ctx: 'Afschrijvingen', unitId: 'afs', editable: () => false, lgx: anyAf || anySold ? H`<span><i class="lg-src"></i>${anyAf && anySold ? L('Gestopt na een vervangende dokking of een verkoop', 'Stopped after a replacing drydocking or a sale') : anySold ? L('Gestopt na een verkoop', 'Stopped after a sale') : L('Gestopt na een vervangende dokking', 'Stopped after a replacing drydocking')}</span>` : '' })}
          <p class="note balink" style="margin-top:12px">${L('Investeringen en desinvesteringen in schepen (nieuwbouw, verkoop, leningen) plan je op', 'Investments and divestments in vessels (newbuilds, sales, loans) are planned on')} <a href="#bal">${L('Balans & kasstroom', 'Balance sheet & cash flow')} →</a></p>`;
      } else {
        const xs = B.oas(cur), bm = Object.fromEntries(B.oas(cv).map(x => [x.id, x])), only = B.oas(cv).filter(x => !(D.oa || {})[x.id]);
        const rows = [], agg = { cap: Z(), dep: Z(), fy: {} }, aggB = { cap: Z(), dep: Z(), fy: {} };
        xs.forEach(x => {
          const c = B.calcOa(cur, x.id), b = bm[x.id] ? B.calcOa(cv, x.id) : null, del = ed && x.src === cur && !hasActRow(x, ['cap', 'dep'], am);
          M12.forEach(m => { agg.cap[m] += c.cap[m]; agg.dep[m] += c.dep[m]; });
          rows.push({ gc: 'gx', gt: tr(x.naam), gh: H`<span class="gxi"><b>${tr(x.naam)}</b><span class="pill">${x.ent}</span>${srcPill(x, cur)}${del ? H`<button class="btn sm" data-act="oadel" data-id="${x.id}">${L('Verwijderen', 'Delete')}</button>` : ''}</span>` });
          OAROWS.forEach(r => rows.push({ ...r, id: `${x.id}:${r.k}`, cur: c, cmp: b, p: ['oa', x.id, r.k], ctx: x.naam, ck: cmKey(`oa:${x.id}:${r.k}`), ed: m => ed && m > am }));
        });
        B.oas(cv).forEach(x => { const c = B.calcOa(cv, x.id); M12.forEach(m => { aggB.cap[m] += c.cap[m]; aggB.dep[m] += c.dep[m]; }); });
        ['cap', 'dep'].forEach(k => { agg.fy[k] = sum(agg[k]); aggB.fy[k] = sum(aggB[k]); });
        rows.push({ g: L('Totaal overige activa', 'Total other assets') });
        OAROWS.forEach(r => rows.push({ k: r.k, l: r.k === 'cap' ? 'Investeringen totaal' : 'Afschrijving totaal', u: r.u, fav: r.fav, t: r.k === 'dep' ? 1 : 0, b: r.k === 'cap' ? 1 : 0, id: `tot:${r.k}`, cur: agg, cmp: aggB, ctx: 'Overige activa' }));
        body = H`<div class="selrow"><span class="note">${L(`${xs.length} activa · investeringen ${F.m(agg.fy.cap)} · afschrijving ${F.m(agg.fy.dep)} USD`, `${xs.length} assets · investments ${F.m(agg.fy.cap)} · depreciation USD ${F.m(agg.fy.dep)}`)}</span>${ed ? H`<div class="acts"><button class="btn sm pri" data-act="oaadd">${L('+ Activum toevoegen', '+ Add asset')}</button></div>` : ''}</div>
          ${xs.length ? grid({ rows, cur: { fy: {} }, cmp: { fy: {} }, cmpLabel: B.vn(cv), path: ['oa'], kind: 'oa', id: 'oa', ctx: 'Overige activa', unitId: 'afs', editable: () => false }) : H`<p class="note">${L('Geen overige activa in deze versie.', 'No other assets in this version.')}</p>`}
          ${only.length ? H`<p class="note" style="margin-top:8px">${L(`Alleen in ${B.vn(cv)}: `, `Only in ${B.vn(cv)}: `)}${only.map(x => tr(x.naam)).join(' · ')}</p>` : ''}`;
      }
      return H`${backH()}<div class="vh"><div><h1>${L('Afschrijvingen & activa', 'Depreciation & assets')}${info(tab === 'oa' ? 'in.oa' : 'in.afs')}</h1><p class="kv">${kpi3(L('Afschrijving totaal', 'Total depreciation'), tA.tot, tB.tot)} · ${kpi3(L('schepen', 'vessels'), tA.ves, tB.ves)} · ${kpi3(L('dokkingen', 'drydockings'), tA.dok, tB.dok)} · ${kpi3(L('overige activa', 'other assets'), tA.oa, tB.oa)}</p></div>
          <div class="acts"><button class="btn" data-act="undo" ${UNDO.length ? '' : raw('disabled')}>${L('Ongedaan maken', 'Undo')}</button><button class="btn" data-act="cmprows" aria-pressed="${S.cmpRows}">${L(`${B.vn(cv)} per maand`, `${B.vn(cv)} by month`)}</button><button class="btn" data-act="copygrid">${L('Kopiëren', 'Copy')}</button></div></div>
        ${uitleg(L('Per schip vul je de afschrijving van het schip en van de bestaande dokkingen per maand in; de afschrijving van nieuwe dokkingen rekent de tool uit. Overige activa, zoals kantoor, ICT en software, plan je met investering en afschrijving per maand.', 'For each vessel you enter the depreciation of the vessel and of existing drydockings per month; the tool calculates the depreciation of new drydockings. Other assets, such as office, IT and software, are planned with investment and depreciation per month.'), L('Nieuwe dokkingen worden afgeschreven vanaf de maand na de dokking: special survey en major maintenance in 60 maanden, intermediate survey in 30, modification in 120. De afschrijving gaat naar de W&V (onder het EBITDA); investeringen in overige activa gaan naar de kasstroom. Met ⋯ verdeel je een jaarbedrag, kopieer je naar rechts of neem je de vergelijking over.', 'New drydockings are depreciated from the month after the drydocking: special survey and major maintenance over 60 months, intermediate survey over 30, modification over 120. Depreciation goes to the P&L (below EBITDA); investments in other assets go to cash flow. Use ⋯ to spread an annual amount, copy to the right or take over the comparison.'))}
        <div class="selrow"><div class="seg" role="group" aria-label="${L('Onderdeel', 'Section')}"><button data-act="set" data-k="afsTab" data-v="v" aria-pressed="${tab === 'v'}">${L('Schepen', 'Vessels')}</button><button data-act="set" data-k="afsTab" data-v="oa" aria-pressed="${tab === 'oa'}">${L('Overige activa', 'Other assets')}</button></div></div>
        ${unitBar('afs')}
        ${body}
        ${statusbar()}`;
    }
  };
  ACT.oaadd = async () => {
    if (!canEdit('afs')) { toast(lockMsg('afs')); return; }
    const cur = S.ver, am = B.amOf(cur), open = M12.filter(m => m > am);
    if (!open.length) { toast(L('Geen open maanden in deze versie', 'No open months in this version')); return; }
    const fd = await ask(L('Activum toevoegen', 'Add asset'), H`<p class="note">${L(`Een investering of activum dat nog niet in de lijst staat. Het komt in ${B.vn(cur)}; de bedragen kun je daarna per maand aanpassen.`, `An investment or asset that is not in the list yet. It goes into ${B.vn(cur)}; you can then adjust the amounts per month.`)}</p>
      <div class="fgrid"><label>${L('Omschrijving', 'Description')}<input type="text" name="n" required maxlength="60" autocomplete="off"></label>
      <label>${L('Entiteit', 'Entity')}<select name="e">${ENT.map(e => H`<option value="${e.id}">${e.id} ${e.naam}</option>`)}</select></label>
      <label>${L('Balansregel', 'Balance sheet line')}<select name="cls"><option value="tang" selected>Other tangible fixed assets</option><option value="intang">Other intangible fixed assets</option></select></label>
      <label>${L('Investering (USD)', 'Investment (USD)')}<input type="text" name="c" inputmode="decimal" autocomplete="off" value="0"></label>
      <label>${L('Maand van de investering', 'Month of the investment')}<select name="m">${open.map(m => H`<option value="${m}">${MLONG[I.lang][m]}</option>`)}</select></label>
      <label>${L('Afschrijving per maand (USD), vanaf de maand erna', 'Depreciation per month (USD), from the following month')}<input type="text" name="d" inputmode="decimal" autocomplete="off" value="0"></label></div>`, L('Toevoegen', 'Add'));
    if (!fd) return;
    const naam = String(fd.get('n') || '').trim(), ent = String(fd.get('e')), c = parse(fd.get('c')), m = +fd.get('m'), d = parse(fd.get('d')), kl = fd.get('cls') === 'intang' ? 'intang' : 'tang';
    if (!naam) { toast(L('Geef het activum een omschrijving', 'Give the asset a description')); return; }
    if (c == null || d == null || c < 0 || d < 0) { toast(L('Vul geldige, positieve getallen in', 'Enter valid, positive numbers')); return; }
    const id = newId('oa', `oa-${cur.toLowerCase()}`), o = { naam, ent, src: cur, cap: Z(), dep: Z(), cls: kl, bv: 0 };
    o.cap[m] = c; M12.forEach(x => { if (x > m) o.dep[x] = d; });
    apply([{ path: ['oa', id], v: o, unit: 'afs', obj: naam, regel: 'Activum toegevoegd', m, van: '–', naar: `${F.n(c)} · ${F.n(d)} per maand`, fmt: String }], L(`Activum toegevoegd: ${naam}`, `Asset added: ${naam}`));
    S.afsTab = 'oa';
    toast(L(`Activum toegevoegd: ${naam}`, `Asset added: ${naam}`));
  };
  ACT.oadel = async el => {
    const id = el.dataset.id, x = (B.data[S.ver].oa || {})[id], am = B.amOf(S.ver);
    if (!x) return;
    if (!canEdit('afs')) { toast(lockMsg('afs')); return; }
    if (x.src !== S.ver) { toast(L(`Dit activum komt uit ${B.vn(x.src)}. Zet de bedragen op 0 als het vervalt.`, `This asset comes from ${B.vn(x.src)}. Set the amounts to 0 if it is cancelled.`)); return; }
    if (hasActRow(x, ['cap', 'dep'], am)) { toast(L('Dit activum heeft actuals; zet de open maanden op 0.', 'This asset has actuals; set the open months to 0.')); return; }
    const fd = await ask(L('Activum verwijderen', 'Delete asset'), H`<p>${L(`${tr(x.naam)} verwijderen uit ${B.vn(S.ver)}?`, `Delete ${tr(x.naam)} from ${B.vn(S.ver)}?`)}</p><p class="note">${L('Met Ongedaan maken zet je het terug.', 'You can bring it back with Undo.')}</p>`, L('Verwijderen', 'Delete'));
    if (!fd) return;
    apply([{ path: ['oa', id], v: undefined, unit: 'afs', obj: x.naam, regel: 'Activum verwijderd', m: null, van: `${F.n(sum(x.cap))} · ${F.n(sum(x.dep))}`, naar: '–', fmt: String }], L(`Activum verwijderd: ${tr(x.naam)}`, `Asset deleted: ${tr(x.naam)}`));
    toast(L(`Verwijderd: ${tr(x.naam)}`, `Deleted: ${tr(x.naam)}`));
  };
  ACT.ent = el => { const v = el.dataset.v; if (!isEnt(v)) return; if ((B.ccOf(S.cc) || {}).ent !== v) S.cc = B.entCC(v)[0].id; S.ent = v; S.ccSet = 1; render(true); };

  /* ---------- acties ---------- */
  ACT.uitleg = () => { setPref({ u: !S.uitleg }); save(); render(true); };
  ACT.zoom = el => {
    const d = +el.dataset.v, i = ZOOMS.indexOf(S.zoom), z = d === 0 ? 100 : ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? 2 : i) + d))];
    setPref({ z }); render(true); toast(L(`Weergavegrootte ${z}%`, `Display size ${z}%`));
  };
  ACT.lay = el => setLayer(OPEN === el.dataset.v ? null : el.dataset.v, !el.dataset.v);
  ACT.ver = el => setVer(el.dataset.v);
  ACT.cmp = el => { S.cmp = el.dataset.v; render(true); };
  ACT.per = el => { S.per = el.dataset.v; render(true); };
  ACT.role = el => { setLayer(null); setRole(el.dataset.v); const b = $('#ub'); if (b) b.focus(); };
  ACT.navcol = () => { NAVCOL = !NAVCOL; try { localStorage.setItem('bt-nav', NAVCOL ? 'smal' : 'breed'); } catch (e) { /* geen opslag */ } render(true); };
  ACT.lang = el => { if (el.dataset.v === I.lang) return; I.set(el.dataset.v); render(true); toast(L('Taal: Nederlands', 'Language: English')); };
  ACT.tbl = el => { S.tbl[el.dataset.id] = !S.tbl[el.dataset.id]; render(true); };
  ACT.set = el => { S[el.dataset.k] = el.dataset.v; if (el.dataset.k === 'vid') S.vidSet = 1; if (el.dataset.k === 'cc') S.ccSet = 1; if (el.dataset.go && el.dataset.go !== S.route) go(el.dataset.go); else render(true); };
  ACT.biz = el => { S.biz = el.dataset.v; S.vid = VES.find(v => v.biz === S.biz).id; S.vview = 'ov'; S.vtot = false; S.vidSet = 2; render(true); };
  // schepen: overzicht ↔ schip, vorig/volgend, Totaal, keuzelijst, weergave, blokken in- en uitklappen, sorteren
  const refocus = sel => { const el = $(`#view ${sel}`); if (el) el.focus(); return !!el; };
  const vTop = () => { const b = $('#vpick'); if (b && b.getBoundingClientRect().top < 0) b.scrollIntoView({ block: 'start' }); };
  ACT.vopen = el => { S.vid = el.dataset.v; S.vview = 'v'; S.vtot = false; S.vidSet = 2; render(true); window.scrollTo(0, 0); refocus('#vpick'); };
  ACT.vov = () => { S.vview = 'ov'; render(true); window.scrollTo(0, 0); };
  ACT.vstep = el => { const list = VES.filter(x => x.biz === S.biz), i = list.findIndex(x => x.id === S.vid) + +el.dataset.v; if (!list[i]) return; S.vid = list[i].id; S.vtot = false; render(true); vTop(); refocus(`[data-act="vstep"][data-v="${el.dataset.v}"]:not([disabled])`) || refocus('#vpick'); };
  ACT.vtot = () => { S.vtot = !S.vtot; S.vview = 'v'; render(true); refocus('[data-act="vtot"]'); };
  ACT.vtot1 = () => { S.vtot = true; S.vview = 'v'; render(true); window.scrollTo(0, 0); refocus('#vpick'); };
  ACT.vpick = el => { const pop = $('#pop'); if (!pop.hidden && pop.querySelector('.vpk')) { pop.hidden = true; return; } vPicker(el); };
  ACT.vgo = el => { $('#pop').hidden = true; if (el.dataset.v === 'tot') S.vtot = true; else { S.vid = el.dataset.v; S.vtot = false; } S.vview = 'v'; render(true); vTop(); refocus('#vpick'); };
  ACT.vmenu = el => { const pop = $('#pop'); if (!pop.hidden && pop.querySelector('.vmn')) { pop.hidden = true; return; } vMenu(el); };
  ACT.vpref = el => {
    const k = el.dataset.k, v = el.dataset.v, inMenu = !!el.closest('#pop');
    setPref({ [k]: k === 'vf' ? v === '1' : v }); render(true);
    if (inMenu) { const b = $('#view [data-act="vmenu"]'); if (b) { vMenu(b); const f = $(`#pop [data-k="${k}"][aria-pressed="true"]`) || $(`#pop [data-k="${k}"]`); if (f) f.focus(); } }
    else refocus(`[data-act="vpref"][data-k="${k}"][data-v="${v}"]`);
  };
  const vFoldSet = (keys, on) => { const f = new Set(vp().vfold || []); keys.forEach(k => (on ? f.add(k) : f.delete(k))); setPref({ vfold: [...f] }); };
  ACT.vfold = el => { const k = el.dataset.v; vFoldSet([k], !(vp().vfold || []).includes(k)); render(true); refocus(`[data-act="vfold"][data-v="${k}"]`); };
  ACT.vsub = el => { const k = 'sub:' + el.dataset.v; vFoldSet([k], !(vp().vfold || []).includes(k)); render(true); refocus(`[data-act="vsub"][data-v="${el.dataset.v}"]`); };
  ACT.vfoldall = el => { const fold = el.dataset.v === 'fold'; vFoldSet(fold ? B.TSEC : [...B.TSEC, ...Object.keys(VSUB).map(g => 'sub:' + g)], fold); render(true); refocus('[data-act="vfoldall"]'); };
  ACT.vsort = el => { const k = el.dataset.v; S.vsort = S.vsort.k === k ? { k, d: -S.vsort.d } : { k, d: k === 'id' ? 1 : -1 }; render(true); refocus(`[data-act="vsort"][data-v="${k}"]`); };
  CHGH.vq = el => {
    S.vq = el.value;
    const q = el.value.trim().toLowerCase(), all = $$('#view .vtiles [data-q], #view .vtab tbody [data-q]');
    let n = 0;
    all.forEach(t => { const ok = !q || t.dataset.q.includes(q); t.hidden = !ok; if (ok) n++; });
    const c = $('#vcount'), tot = VES.filter(x => x.biz === S.biz).length;
    if (c) c.textContent = L(`${n} van ${tot} schepen`, `${n} of ${tot} vessels`);
  };
  CHGH.vpick = el => { const q = el.value.trim().toLowerCase(); $$('#pop .vpl [data-q]').forEach(b => (b.hidden = !!q && !b.dataset.q.includes(q))); };
  CHGH.afsbv = el => {
    const vid = el.dataset.v, x = ves(vid);
    if (!x) return;
    if (!canEdit('afs')) { toast(lockMsg('afs')); render(true); return; }
    const v = el.value.trim() === '' ? 0 : parse(el.value);
    if (v == null || v < 0) { toast(L('Geen geldig bedrag. Vul een positief getal in.', 'Not a valid amount. Enter a positive number.')); render(true); return; }
    if (!apply([{ path: ['afs', vid, 'bv'], v: Math.round(v), unit: 'afs', obj: x.naam, regel: 'Boekwaarde bestaande dokkingen 1 jan', m: null, fmt: n => F.n(+n || 0) }], L(`${x.naam}: boekwaarde bestaande dokkingen ${F.n(v)}`, `${x.naam}: book value of existing drydockings ${F.n(v)}`))) render(true);
    refocus(`[data-chg="afsbv"][data-v="${vid}"]`);
  };
  CHGH.vflag = el => { S.vflag = el.checked; render(true); refocus('[data-chg="vflag"]'); };
  ACT.undo = () => undo();
  ACT.cmprows = () => { S.cmpRows = !S.cmpRows; render(true); };
  ACT.rowmenu = el => rowMenu(el);
  ACT.rm = el => rowAction(el.dataset.a, el.dataset.k);
  ACT.meth = el => setMeth(el.dataset.k);
  ACT.copygrid = () => {
    const o = S.gctx; if (!o) return;
    const lines = [[L('Regel', 'Line'), L('Eenheid', 'Unit'), ...MND, L('Jaar', 'Year')].join('\t')];
    o.rows.forEach(r => {
      if (r.g || r.gh) { lines.push(r.gt || rg(r)); return; }
      const c = gCur(o, r);
      lines.push([rl(r), tr(r.u), ...M12.map(m => (gNa(o, r, m) ? '' : fmtCell(r, c[r.k][m]).replace(MIN, '-'))), fmtCell(r, c.fy[r.k]).replace(MIN, '-')].join('\t'));
    });
    copyText(`${tr(o.ctx)} · ${B.vn(S.ver)}\n` + lines.join('\n'));
  };
  ACT.task = el => {
    const a = el.dataset.a, v = el.dataset.v;
    if (a === 'remind' && ACT.premall && B.isOpen(S.ver)) { ACT.premall(); return; }
    if (a === 'remind') { toast(L('Herinnering klaargezet voor de open onderdelen (in het prototype wordt niets verstuurd)', 'Reminder prepared for the open units (nothing is sent in the prototype)')); logEvt({ obj: 'Ronde', regel: 'Herinnering', note: 'Herinnering aan open onderdelen' }); save(); return; }
    if (a === 'submit') { submitUnit(v); return; }
    if (a === 'ronde' && v && B.ver(v)) { S.ver = v; if (S.cmp === v) S.cmp = v === 'BU' ? 'FC' : 'BU'; save(); }
    if (a === 'schepen' && v) { if (ves(v)) { S.vid = v; S.vidSet = 1; } else { S.biz = v; S.vid = VES.find(x => x.biz === v).id; S.vview = 'ov'; S.vtot = false; S.vidSet = 2; } }
    if (a === 'ga' && v) { if (B.ccOf(v)) S.cc = v; else if (isEnt(v) && (B.ccOf(S.cc) || {}).ent !== v) S.cc = B.entCC(v)[0].id; S.ccSet = 1; }
    if (a === 'afs' && v && ves(v)) { S.afsTab = 'v'; S.afsBiz = ves(v).biz; }
    go(a);
    if (a === 'afs' && v && ves(v)) { let n = 0; const t = () => { const el = $(`#view [data-afsv="${v}"]`); if (el) el.scrollIntoView({ block: 'center' }); else if (n++ < 20) setTimeout(t, 30); }; setTimeout(t, 30); }
  };
  // Naar het scherm waar een controlepunt speelt ({ go, vid, cc, dk, oa })
  function goFix(f) {
    if (f.ver && f.ver !== S.ver && B.ver(f.ver)) { S.ver = f.ver; if (S.cmp === S.ver || !B.ver(S.cmp)) S.cmp = S.ver === 'BU' ? 'FC' : 'BU'; }
    if (f.go === 'afs') { if (f.vid && ves(f.vid)) { S.afsTab = 'v'; S.afsBiz = ves(f.vid).biz; } else if (f.oa) S.afsTab = 'oa'; go('afs'); }
    else if (f.go === 'dokken') go('dokken');
    else if (f.vid) { S.vid = f.vid; S.vidSet = 1; go('schepen'); }
    else if (f.cc) { S.cc = f.cc; S.ccSet = 1; go('ga'); }
    else if (f.go) go(f.go);
  }
  ACT.submit = el => submitUnit(el.dataset.u);
  ACT.approve = el => setStatus(el.dataset.u, 'goedgekeurd');
  ACT.return = el => returnUnit(el.dataset.u);
  async function submitUnit(uid) {
    const x = unit(uid), ch = checkUnit(uid), lock = lockMsg(uid);
    if (lock) { toast(lock); return; }
    if (ch.err.length) {
      const ne = ch.err.length, nw = ch.warn.length;
      await ask(L(`${x.naam} kan nog niet worden ingediend`, `${x.naam} cannot be submitted yet`), H`<p>${L(`Los eerst ${ne === 1 ? 'dit punt' : `deze ${ne} punten`} op:`, `First resolve ${ne === 1 ? 'this issue' : `these ${ne} issues`}:`)}</p><ul>${ch.err.map(e => H`<li>${e.t}</li>`)}</ul>${nw ? H`<p class="note">${L(`Daarnaast ${nw} ${nw === 1 ? 'waarschuwing' : 'waarschuwingen'}; die blokkeren het indienen niet.`, `In addition ${nw} ${nw === 1 ? 'warning; it does' : 'warnings; these do'} not block submitting.`)}</p>` : ''}`, null);
      const f = ch.err[0];
      goFix(f);
      return;
    }
    const fd = await ask(L(`${x.naam} indienen`, `Submit ${x.naam}`), H`<p>${L(`Na indienen kun je ${x.naam} niet meer wijzigen. De beheerder keurt het goed of stuurt het terug met een reden.`, `After submitting you can no longer change ${x.naam}. The administrator approves it or returns it with a reason.`)}</p>${ch.warn.length ? H`<p><b>${L('Waarschuwingen', 'Warnings')}</b> ${L('(indienen kan wel):', '(you can still submit):')}</p><ul>${ch.warn.map(e => H`<li>${e.t}</li>`)}</ul>` : H`<p class="note">${L('Alle controles zijn in orde.', 'All checks passed.')}</p>`}<label>${L('Bericht aan de beheerder (optioneel)', 'Message to the administrator (optional)')}<textarea name="t" maxlength="400"></textarea></label>`, L('Indienen', 'Submit'));
    if (!fd) return;
    setStatus(uid, 'ingediend', String(fd.get('t') || '').trim());
  }
  async function returnUnit(uid) {
    const x = unit(uid);
    const fd = await ask(L(`${x.naam} terugsturen`, `Return ${x.naam}`), H`<p>${L(`${x.wie} krijgt het onderdeel terug om aan te passen. Geef aan wat er moet gebeuren.`, `${x.wie} gets the unit back to adjust it. Say what needs to happen.`)}</p><label>${L('Reden', 'Reason')}<textarea name="t" required maxlength="400"></textarea></label>`, L('Terugsturen', 'Return'));
    if (!fd) return;
    setStatus(uid, 'teruggestuurd', String(fd.get('t') || '').trim());
  }
  function setStatus(uid, st, note, ver = S.ver) {
    const x = unit(uid), old = W(uid, ver).st, pv = (B.ver(ver) || {}).pair;
    setW(uid, ver, { st, t: nowStr(), wie: U().naam, note: st === 'teruggestuurd' ? note : '' });
    if (st === 'ingediend') { snap.take(uid, ver, 'indiening', note); if (pv && B.ver(pv)) snap.take(uid, pv, 'indiening', note); }
    logEvt({ unit: uid, obj: x.naam, regel: 'Status', van: old, naar: st, soort: 'Status', note: note || '', ver });
    toast(`${x.naam}: ${tr(STP[st][0]).toLowerCase()}`);
    changed();
  }

  /* ---------- gebeurtenissen ---------- */
  function setVer(v) { if (!B.ver(v)) return; S.ver = v; if (S.cmp === S.ver || !B.ver(S.cmp)) S.cmp = S.ver === 'BU' ? 'FC' : 'BU'; save(); render(true); }
  function setRole(r) { S.role = r; S.vidSet = 0; S.ccSet = 0; applyPref(); save(); render(); toast(L(`Je kijkt nu als ${U().naam} (${U().rol.toLowerCase()})`, `You are now viewing as ${U().naam} (${U().rol.toLowerCase()})`)); }
  CHGH.ver = el => setVer(el.value);
  CHGH.cmp = el => { S.cmp = el.value; render(true); };
  CHGH.role = el => setRole(el.value);
  CHGH.toel = el => {
    const key = el.dataset.key, t = el.value.trim(), old = ST.CM[key];
    if ((old ? old.t : '') === t) return;
    if (t) ST.CM[key] = { t, wie: U().naam, op: nowStr() }; else delete ST.CM[key];
    const [kind, id] = cmBase(key).split(':');
    logEvt({ unit: el.dataset.unit, obj: kind === 'v' ? ves(id).naam : `${id} ${CC.find(c => c.id === id).naam}`, regel: 'Toelichting afwijking', soort: 'Opmerking', note: t ? t.slice(0, 80) : 'Toelichting verwijderd' });
    changed();
  };


  function start() {
    load();
    if (!PREF[S.role] && S.uitleg === false) PREF[S.role] = { u: false }; // oude opslag: uitleg stond voor iedereen uit
    applyPref();
    if (!ST.SNAP.length) seedSnaps();
    if (window.APP.help) window.APP.help.add({
      'st.fresh': { t: ['Hoe actueel zijn de cijfers', 'How up to date are the figures'], what: ['Wanneer de actuals in de ronde zijn geladen, wanneer het Power BI-model voor het laatst is ververst en wanneer er voor het laatst is ingevoerd, ingediend of een Excel-bestand is geüpload.', 'When the actuals were loaded into the cycle, when the Power BI model was last refreshed and when the last input, submission or Excel upload happened.'], how: ['Is het Power BI-model ververst na het laden van de actuals, dan kunnen er nagekomen boekingen zijn. Checks laat ze per maand zien; verschillen onder de drempel (standaard 1.000 USD) tellen niet mee.', 'If the Power BI model was refreshed after the actuals were loaded, there may be late postings. Checks shows them by month; differences below the threshold (1,000 USD by default) are ignored.'], good: ['Geen nagekomen boekingen boven de drempel, en de laatste indiening ná de laatste Excel-upload.', 'No late postings above the threshold, and the last submission after the last Excel upload.'] }
    });
    document.addEventListener('click', e => {
      const pop = $('#pop');
      if (!pop.hidden && !e.target.closest('#pop') && !e.target.closest('.rowm, #vpick, [data-act="vmenu"]')) pop.hidden = true;
      if (OPEN && !e.target.closest('.lay') && !e.target.closest('[data-act="lay"]')) setLayer(null);
      const el = e.target.closest('[data-act]');
      if (el && ACT[el.dataset.act] && !el.disabled) { e.preventDefault(); ACT[el.dataset.act](el, e); }
      const cell = e.target.closest('.gt td[data-k]');
      if (cell) cell.focus();
    });
    document.addEventListener('change', e => {
      const el = e.target;
      if (el.matches('input.c')) { commitCell(el); return; }
      if (el.dataset.chg && CHGH[el.dataset.chg]) CHGH[el.dataset.chg](el, e);
    });
    document.addEventListener('input', e => { const el = e.target; if (el.dataset.inp && CHGH[el.dataset.inp]) CHGH[el.dataset.inp](el, e); });
    document.addEventListener('focusin', e => {
      const el = e.target;
      if (el.closest('.gt') && el.dataset.k && (el.tagName === 'TD' || el.matches('input.c'))) {
        $$('.gt td.sel').forEach(x => x.classList.remove('sel'));
        if (el.tagName === 'TD') el.classList.add('sel'); else el.select();
        celInfo(el.dataset.k, el.dataset.m);
      }
      tipOn(el);
    });
    document.addEventListener('focusout', () => tipOff());
    document.addEventListener('keydown', e => {
      const el = e.target;
      if (e.key === 'Escape') { const vk = el.closest && el.closest('.vpk, .vmn'); if (OPEN) setLayer(null, true); $('#pop').hidden = true; tipOff(); if (el.matches && el.matches('input.c')) { el.value = el.defaultValue; el.blur(); } if (vk) { const b = vk.matches('.vpk') ? $('#vpick') : $('#view [data-act="vmenu"]'); if (b) b.focus(); } }
      if (el.closest && el.closest('.vpk')) { // keuzelijst: Enter kiest het eerste schip, pijltjes lopen door de lijst
        const opts = $$('#pop .vpl button').filter(b => !b.hidden);
        if (e.key === 'Enter' && el.matches('input')) { e.preventDefault(); if (opts[0]) opts[0].click(); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const i = opts.indexOf(el), nx = e.key === 'ArrowDown' ? opts[i + 1] || opts[0] : i <= 0 ? $('#pop .vpk input') : opts[i - 1]; if (nx) nx.focus(); }
      }
      if ((e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') && el.closest && el.closest('.gt') && el.dataset.k) {
        const up = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey);
        const sel = e.key === 'Enter' ? `input.c[data-m="${el.dataset.m}"]` : `[data-k][data-m="${el.dataset.m}"]`;
        const all = $$(`.gt ${sel}`), i = all.indexOf(el), nx = all[i + (up ? -1 : 1)];
        if (nx) { e.preventDefault(); nx.focus(); if (nx.scrollIntoView) nx.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
        else if (e.key === 'Enter' && el.matches('input.c')) { e.preventDefault(); el.blur(); }
      }
      if (el.matches && el.matches('[role=button][data-act]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(el.matches && el.matches('input:not(.c), textarea'))) {
        if (el.matches && el.matches('input.c') && el.value !== el.defaultValue) return;
        e.preventDefault(); undo();
      }
    });
    document.addEventListener('paste', e => {
      const el = e.target;
      if (!el.matches || !el.matches('input.c')) return;
      const txt = (e.clipboardData || window.clipboardData).getData('text');
      if (/[\t\n]/.test(txt.replace(/\n$/, ''))) { e.preventDefault(); pasteCells(el, txt); }
    });
    // tooltips
    const tip = $('#tip');
    function tipOn(el) {
      const t = el && el.closest && el.closest('[data-tip]');
      if (!t || !t.dataset.tip) return;
      tip.textContent = t.dataset.tip; tip.hidden = false;
      const r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      let x = r.left + r.width / 2 - w / 2, y = r.top - h - 8;
      if (y < 4) y = r.bottom + 8;
      tip.style.left = Math.max(4, Math.min(x, window.innerWidth - w - 4)) + 'px';
      tip.style.top = y + 'px';
    }
    function tipOff() { tip.hidden = true; }
    document.addEventListener('mouseover', e => { if (e.target.closest('[data-tip]')) tipOn(e.target); else tipOff(); });
    window.addEventListener('scroll', tipOff, { passive: true });
    window.addEventListener('hashchange', () => { S.route = (location.hash || '#start').slice(1); $('#pop').hidden = true; OPEN = null; render(); });
    if (MQ) [MQ.bar, MQ.wide].forEach(q => q.addEventListener('change', () => { if (OPEN === 'more') OPEN = null; render(true); }));
    let rz = 0;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(drawCharts, 150); });
    S.route = (location.hash || '#start').slice(1);
    render();
  }

  return { W, setW, inRound, rUnits, cmKey, cmBase, period, I, L, tr, td, tv, B, S, ST, V, ACT, CHGH, UNITS, USERS, CCW, PER, H, raw, esc, F, cls, parse, $, $$, MIN, unit, ves, bizName, render, go, save, changed, toast, copyText, ask, chart, figure, spark, hbars, kpi, fleetAgg, otherVer, setVer, pill, STP, vpill, VSP, fdate, fdateL, MLONG, uitleg, routeLabel, NAV, ico, setLayer, hooks: HOOKS, statusbar, actTxt, checkUnit, checkVessel, checkCC, unitDelta, material, hasText, lockMsg, canEdit, setStatus, returnUnit, submitUnit, logEvt, nowStr, MDEF, setMeth, start, tip: null,
    // versie 4: invoer per onderdeel, momentopnamen, grootboek, datakwaliteit, weergave
    unitRows, rowMeta, snap, snapKind, cellUsd, stamp, ledgerDiffs, recThr, dqUnit, apply, undo, getP, setP, fmtCell, mRows, VROWS, GROWS, TROWS, unitBar, pairSw, dockDesc, tkey, ZOOMS, pref, setPref, BIZ, VES, CC, M12, MND, sum, U, saveFile, dlCap, loadScript, toelCard,
    // versie 4.1: entiteiten, dokregels, afschrijvingen en overige activa
    ENT, isEnt, isBiz, DKROWS, AFROWS, OAROWS, dkObj, listMeta, newId, goFix, grid, KEY,
    // versie 6: scheepsregels volgens het vessel-template
    VROW, VSUB, vForm, vCalc, vGaps, gapTxt, rl, rg, OPXL,
    // versie 5.3: vervangende dokkingen
    stopTxt, nwDockTxt,
    // versie 5.5: balans en kasstroom
    gridActs, backH, saleStopTxt, BALROW };
})();
