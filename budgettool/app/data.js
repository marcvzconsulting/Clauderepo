/* Budgettool-prototype: datamodel en rekenkern. Alle namen en cijfers zijn verzonnen. */
'use strict';
window.BT = (() => {
  let seed = 271828;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296, rndG = rnd;
  const jit = a => 1 + (rnd() * 2 - 1) * a;
  const r10 = n => Math.round(n / 10) * 10;
  const r100 = n => Math.round(n / 100) * 100;

  const MND = window.I18N.MND; // maandnamen in de gekozen taal
  const DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const LAST = 2; // maart = laatste maand met actuals
  const M12 = [...Array(12).keys()];
  const Z = () => Array(12).fill(0);
  const sum = (a, idx = M12) => idx.reduce((s, m) => s + (a[m] || 0), 0);

  // Versies. kind: fc (forecast), bu (budget), ac (actual); am = laatste maand met actuals (−1 = geen);
  // st: open (wordt ingevuld), definitief of afgesloten; units: deelnemende onderdelen (null = alle); seed: vaste versie van het prototype.
  const VERS = [
    { id: 'FC', naam: 'FC1 2027', kort: 'FC1', kind: 'fc', jaar: 2027, am: LAST, from: 'BU', st: 'open', start: '2027-04-08', deadline: '2027-04-23', units: null, seed: 1 },
    { id: 'BU', naam: 'Budget 2027', kort: 'Budget', kind: 'bu', jaar: 2027, am: -1, basisN: 'FC3 2026', st: 'definitief', start: '2026-10-01', deadline: '2026-11-13', units: null, seed: 1 },
    { id: 'PY', naam: 'Actual 2026', kort: '2026', kind: 'ac', jaar: 2026, am: 11, basisN: '–', st: 'afgesloten', units: null, seed: 1 }
  ];
  const KINDN = { fc: 'Forecast', bu: 'Budget', ac: 'Actual' }, STN = { open: 'Wordt ingevuld', definitief: 'Definitief', afgesloten: 'Afgesloten' };
  const ver = id => VERS.find(v => v.id === id);
  const vn = id => (ver(id) || { naam: id }).naam;
  const kind = id => (ver(id) || {}).kind;
  const amOf = id => { const v = ver(id); return v ? v.am : -1; };
  const isOpen = id => (ver(id) || {}).st === 'open';
  const isFc = id => kind(id) === 'fc', isBu = id => kind(id) === 'bu', isAc = id => kind(id) === 'ac';
  const short = id => (ver(id) || {}).kort || id;
  // Referentie voor controles en toelichtingen: een forecast tegen het budget, een budget tegen het vorige jaar
  const refOf = id => { const v = ver(id); return v && v.ref && ver(v.ref) ? v.ref : kind(id) === 'bu' ? 'PY' : 'BU'; };
  // Weergavevelden in de gekozen taal; niet opgeslagen (niet opsombaar)
  function deco(v) {
    const g = (k, f) => Object.defineProperty(v, k, { get: f, enumerable: false, configurable: true });
    const t = s => window.I18N.tr(s);
    g('soort', () => t(KINDN[v.kind]));
    g('status', () => t(STN[v.st]));
    g('act', () => t(v.am < 0 ? 'geen' : v.am >= 11 ? 'hele jaar' : `jan t/m ${window.I18N.M.nl[v.am]}`));
    g('basis', () => (v.from ? vn(v.from) : t(v.basisN || '–')));
    return v;
  }
  VERS.forEach(deco);

  const BIZ = [
    { id: 'TNK', naam: 'Tankers' },
    { id: 'OSV', naam: 'Offshore Support' },
    { id: 'ERV', naam: 'Emergency Response' },
    { id: 'CTV', naam: 'Crew Transfer' }
  ];
  const VES = [
    { id: '6101', naam: 'Noordster', biz: 'TNK', type: 'Producttanker', bouw: 2014, rate: 21800, opex: 8600 },
    { id: '6102', naam: 'Poolvos', biz: 'TNK', type: 'Producttanker', bouw: 2011, rate: 20400, opex: 8900 },
    { id: '6103', naam: 'IJsvogel', biz: 'TNK', type: 'Chemicaliëntanker', bouw: 2017, rate: 23600, opex: 9200 },
    { id: '6104', naam: 'Zeemeeuw', biz: 'TNK', type: 'Chemicaliëntanker', bouw: 2027, rate: 25200, opex: 8800, nieuw: 1 },
    { id: '6201', naam: 'Zeearend', biz: 'OSV', type: 'Platform supply', bouw: 2013, rate: 17200, opex: 7400 },
    { id: '6202', naam: 'Kluut', biz: 'OSV', type: 'Platform supply', bouw: 2008, rate: 14100, opex: 7900 },
    { id: '6203', naam: 'Albatros', biz: 'OSV', type: 'Anchor handler', bouw: 2015, rate: 24500, opex: 9800 },
    { id: '6204', naam: 'Stormvogel', biz: 'OSV', type: 'Platform supply', bouw: 2016, rate: 18300, opex: 7600 },
    { id: '6301', naam: 'Scholekster', biz: 'ERV', type: 'Standby-schip', bouw: 2010, rate: 11800, opex: 6200 },
    { id: '6302', naam: 'Meerkoet', biz: 'ERV', type: 'Standby-schip', bouw: 2012, rate: 12300, opex: 6400 },
    { id: '6303', naam: 'Waterhoen', biz: 'ERV', type: 'Standby-schip', bouw: 2019, rate: 13900, opex: 6100 },
    { id: '6304', naam: 'Fuut', biz: 'ERV', type: 'Standby-schip', bouw: 2009, rate: 11200, opex: 6500 },
    // Crew Transfer: dertig kleine schepen voor windparken op zee (verzonnen namen en cijfers)
    ...['Grutto', 'Tureluur', 'Wulp', 'Kievit', 'Kanoet', 'Steenloper', 'Drieteen', 'Zilverplevier', 'Bontbekplevier', 'Lepelaar',
      'Roerdomp', 'Bergeend', 'Smient', 'Wintertaling', 'Krakeend', 'Slobeend', 'Pijlstaart', 'Tafeleend', 'Kuifeend', 'Nonnetje',
      'Dodaars', 'Eidereend', 'Brandgans', 'Rotgans', 'Zilvermeeuw', 'Kokmeeuw', 'Visdief', 'Alk', 'Zeekoet', 'Jan van Gent']
      .map((naam, i) => ({ id: String(6401 + i), naam, biz: 'CTV', type: i < 18 ? 'Crew transfer 27 m' : 'Crew transfer 20 m', bouw: 2022 - (i % 11), rate: (i < 18 ? 3600 : 2900) + ((i * 37) % 9) * 40, opex: (i < 18 ? 1700 : 1350) + ((i * 53) % 7) * 20 }))
  ];
  // Entiteiten (rechtspersonen). De G&A wordt per entiteit aangeleverd (één invuller per entiteit) en daarbinnen per kostenplaats.
  // Codes en namen zijn verzonnen.
  const ENT = [
    { id: 'H10', naam: 'Holding B.V.', wie: 'Mark Jansen' },
    { id: 'S20', naam: 'Shipmanagement B.V.', wie: 'Ruben Peters' },
    { id: 'C30', naam: 'Chartering B.V.', wie: 'Noor Willems' },
    { id: 'P40', naam: 'Crew Services Inc.', wie: 'Iris Koster' }
  ];
  // Kostenplaatsen per entiteit: id = entiteit-kostenplaats; hetzelfde kostenplaatsnummer kan in meer entiteiten voorkomen.
  // own = budgethouder; ext = waarvan inhuur (FTE, inbegrepen in het totaal); hf = factor huisvesting
  const CC = [
    { id: 'H10-0100', code: '0100', naam: 'Directie', ent: 'H10', own: 'Mark Jansen', fte: 4, ext: 0, cpf: 17500, adv: 14000, reis: 6000 },
    { id: 'H10-0300', code: '0300', naam: 'Finance & Control', ent: 'H10', own: 'Sanne Visser', fte: 9, ext: 1, cpf: 8800, adv: 18000, reis: 2000 },
    { id: 'S20-0200', code: '0200', naam: 'HR', ent: 'S20', own: 'Fatima el Idrissi', fte: 6, ext: 0, cpf: 8200, adv: 3000, reis: 2000 },
    { id: 'S20-0300', code: '0300', naam: 'Finance & Control', ent: 'S20', own: 'Thomas de Graaf', fte: 5, ext: 0, cpf: 8400, adv: 4000, reis: 1000 },
    { id: 'S20-0400', code: '0400', naam: 'ICT', ent: 'S20', own: 'Ruben Peters', fte: 7, ext: 2, cpf: 9400, adv: 4000, reis: 2000, ict: 56000 },
    { id: 'S20-0460', code: '0460', naam: 'Crewing', ent: 'S20', own: 'Iris Koster', fte: 5, ext: 0, cpf: 7600, adv: 1000, reis: 3000 },
    { id: 'S20-0500', code: '0500', naam: 'Technical', ent: 'S20', own: 'Daan Bakker', fte: 16, ext: 3, cpf: 9800, adv: 3000, reis: 9000 },
    { id: 'C30-0600', code: '0600', naam: 'Commercial', ent: 'C30', own: 'Noor Willems', fte: 8, ext: 0.5, cpf: 10500, adv: 2000, reis: 12000 },
    { id: 'P40-0300', code: '0300', naam: 'Finance & Control', ent: 'P40', own: 'Iris Koster', fte: 2, ext: 0, cpf: 3100, adv: 2500, reis: 500, hf: 0.4 },
    { id: 'P40-0460', code: '0460', naam: 'Crewing', ent: 'P40', own: 'Iris Koster', fte: 7, ext: 0, cpf: 3400, adv: 1000, reis: 4000, hf: 0.4 }
  ];
  const ccOf = id => CC.find(c => c.id === id);
  const entOf = id => ENT.find(e => e.id === id);
  const entCC = eid => CC.filter(c => c.ent === eid);
  // Naam van een kostenplaats met entiteit, bijvoorbeeld "S20 · 0400 ICT" (nl: voor opslag)
  const ccName = (id, nl) => { const c = ccOf(id); return c ? `${c.ent} · ${c.code} ${nl ? window.I18N.nl(c.naam) : c.naam}` : id; };
  const entName = id => { const e = entOf(id); return e ? `${e.id} ${e.naam}` : id; };

  // Weergavenamen volgen de gekozen taal
  window.I18N.props(VES, 'type'); window.I18N.props(CC, 'naam');

  // Soorten dokking, met de standaardtermijn (maanden) waarover de kosten worden afgeschreven en of een dokking van die soort
  // de vorige vervangt (repl: de afschrijving van de bestaande dokkingen stopt dan, de restwaarde wordt afgeboekt).
  // Per versie kan de beheerder termijn en vervanging aanpassen: data[ver].dset = { ss: { mnd, repl } }.
  const DTYPE = [
    { id: 'ss', naam: 'Special survey', mnd: 60, repl: 1 },
    { id: 'is', naam: 'Intermediate survey', mnd: 30, repl: 1 },
    { id: 'mm', naam: 'Major maintenance', mnd: 60, repl: 1 },
    { id: 'mod', naam: 'Modification', mnd: 120, repl: 0 }
  ];
  window.I18N.props(DTYPE, 'naam');
  const dtype = id => DTYPE.find(t => t.id === id) || DTYPE[0];
  // Instelling van een soort dokking in een versie (D = data[ver]): { mnd, repl } met de standaard als terugval
  const dsetD = (D, id) => { const t = dtype(id), x = ((D || {}).dset || {})[id] || {}; return { mnd: +x.mnd >= 1 ? Math.round(+x.mnd) : t.mnd, repl: x.repl != null ? !!x.repl : !!t.repl }; };

  const SHARE = { crew: .46, tech: .2, stores: .1, ins: .08, mgmt: .09, oth: .07 };
  const OPX = Object.keys(SHARE);
  const SEAS = { TNK: Array(12).fill(1), OSV: [.86, .88, .94, 1, 1.04, 1.08, 1.1, 1.08, 1.02, .96, .9, .86], ERV: Array(12).fill(1), CTV: [.86, .86, .92, 1, 1.05, 1.1, 1.12, 1.12, 1.06, .98, .9, .86] };
  const IDLE = { TNK: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1], OSV: [5, 4, 3, 1, 0, 0, 0, 0, 1, 2, 3, 5], ERV: Z(), CTV: [7, 6, 4, 2, 0, 0, 0, 0, 1, 3, 5, 7] };
  const COMM = { TNK: 1.25, OSV: 2.5, ERV: 0, CTV: 0 };
  const OTHR = { TNK: 18000, OSV: 26000, ERV: 4000, CTV: 1500 };
  const VOY = { TNK: 30000, OSV: 9000, ERV: 0, CTV: 2500 };
  const BF = { TNK: 1.03, OSV: .965, ERV: 1, CTV: 1.02 };
  // Deel van de ingezette dagen dat nog niet vastligt in een contract (unfixed employed days), in de forecast- en budgetmaanden
  const UNFIX = { TNK: 0, OSV: .35, ERV: 0, CTV: .3 };
  const CREWN = { TNK: 22, OSV: 18, ERV: 12, CTV: 4 };

  // Vlootperiode per versie: [eerste maand, laatste maand] of null
  const fleetOf = (ver, v) => {
    if (ver === 'PY') return v.nieuw ? null : [0, 11];
    if (v.id === '6104') return ver === 'BU' ? [5, 11] : [6, 11]; // nieuwbouw: oplevering juni, in FC1 juli
    return [0, 11]; // Kluut (6202) staat in de vlootplanning het hele jaar; de verkoop (SALE) zet het einde
  };
  // Verkoop van schepen per versie (nieuw in 5.5): { vid, m (verkoopmaand = laatste maand in de vloot), opbr, kost (commissie en kosten), afl (aflossing lening), src }.
  // Het boekresultaat (opbrengst − kosten − boekwaarde) gaat naar other income. SALEDOEL: het boekresultaat waarop de scheepsboekwaarde van Kluut
  // per 1 januari is afgestemd, zodat de W&V gelijk blijft aan versie 5.4 (toen stond de boekwinst met de hand bij other income).
  const SALE = {
    FC: { 'sale-6202': { vid: '6202', m: 8, opbr: 5500000, kost: 55000, afl: 3000000, src: 'BU' } },
    BU: { 'sale-6202': { vid: '6202', m: 11, opbr: 6100000, kost: 61000, afl: 3000000, src: 'BU' } }
  };
  const SALEDOEL = { FC: 160000, BU: 420000 };
  // Fictieve scheepsboekwaarde per 1 januari (zonder dokkingen): afschrijving per maand × resterende maanden; Zeemeeuw (6104) is in aanbouw (betaalde termijnen)
  const VBV0 = (v, i) => (v.id === '6104' ? 11860000 : DEPV[v.id] * (96 + ((i * 37) % 72)));
  // Dokregels per versie: { vid, type, src (versie waarin de regel is toegevoegd), d: dokdagen per maand, c: kosten per maand }
  const dkR = (vid, type, src, days, cost, note) => { const d = Z(), c = Z(); Object.entries(days).forEach(([m, x]) => (d[m] = x)); Object.entries(cost).forEach(([m, x]) => (c[m] = x)); return { vid, type, src, d, c, note: note || '' }; };
  const DOCK = {
    PY: { 'dk-6101-26': dkR('6101', 'ss', 'PY', { 6: 16 }, { 6: 1250000 }), 'dk-6201-26': dkR('6201', 'is', 'PY', { 3: 20 }, { 3: 1100000 }), 'dk-6301-26': dkR('6301', 'is', 'PY', { 8: 14 }, { 8: 700000 }) },
    BU: {
      'dk-6102': dkR('6102', 'ss', 'BU', { 4: 18 }, { 4: 1400000 }), 'dk-6201-mod': dkR('6201', 'mod', 'BU', { 5: 4 }, { 4: 150000, 5: 300000 }, 'Ballastwaterinstallatie'),
      'dk-6203': dkR('6203', 'ss', 'BU', { 8: 22 }, { 8: 1900000 }), 'dk-6302': dkR('6302', 'is', 'BU', { 9: 14 }, { 9: 750000 })
    },
    FC: {
      'dk-6102': dkR('6102', 'ss', 'BU', { 4: 24 }, { 4: 1620000 }), 'dk-6201-mod': dkR('6201', 'mod', 'BU', { 5: 4 }, { 4: 150000, 5: 300000 }, 'Ballastwaterinstallatie'),
      'dk-6203': dkR('6203', 'ss', 'BU', { 9: 18, 10: 4 }, { 9: 1200000, 10: 750000 }), 'dk-6302': dkR('6302', 'is', 'BU', { 9: 14 }, { 9: 750000 }),
      'dk-6204': dkR('6204', 'is', 'FC', { 10: 12 }, { 10: 600000 }, 'Klasse-eis, niet in het budget')
    }
  };
  // Afschrijving per schip (USD per maand): het schip zelf en de bestaande (eerdere) dokkingen. Nieuwe dokkingen rekent de tool zelf.
  const DEPV = { '6101': 96800, '6102': 81400, '6103': 107800, '6104': 126500, '6201': 92400, '6202': 57200, '6203': 116600, '6204': 94600, '6301': 50600, '6302': 53900, '6303': 72600, '6304': 45100 };
  VES.filter(v => v.biz === 'CTV').forEach((v, i) => { DEPV[v.id] = (i < 18 ? 27500 : 19800) + (i % 5) * 600; });
  const DEPD = { '6101': 21000, '6102': 18000, '6103': 12000, '6104': 0, '6201': 37000, '6202': 9000, '6203': 22000, '6204': 14000, '6301': 23000, '6302': 11000, '6303': 8000, '6304': 7000 };
  VES.filter(v => v.biz === 'CTV').forEach((v, i) => { DEPD[v.id] = (i < 18 ? 2600 : 1900) + (i % 3) * 200; });
  // Resterende maanden afschrijving van de bestaande dokkingen per 1 januari (boekwaarde = DEPD × maanden). Poolvos, Stormvogel en
  // Pelikaan dokken eerder dan gepland (restwaarde wordt afgeboekt), Albatros precies op schema.
  const DBV = { '6101': 55, '6102': 7, '6103': 20, '6104': 0, '6201': 22, '6202': 26, '6203': 11, '6204': 17, '6301': 27, '6302': 13, '6303': 34, '6304': 40 };
  VES.filter(v => v.biz === 'CTV').forEach((v, i) => { DBV[v.id] = 14 + (i % 6) * 5; });
  // Overige activa: { naam, ent, src, cap: investering per maand, dep: afschrijving per maand }
  const oaR = (naam, ent, dep, cap) => { const c = Z(); Object.entries(cap || {}).forEach(([m, x]) => (c[m] = x)); return { naam, ent, src: 'BU', cap: c, dep: Array(12).fill(dep) }; };
  const OA = {
    BU: { 'oa-kant': oaR('Kantoor en inrichting', 'H10', 12000, { 3: 30000 }), 'oa-huur': oaR('Gebruiksrecht kantoorhuur', 'H10', 41000), 'oa-ict': oaR('ICT-hardware', 'S20', 16000, { 2: 25000, 8: 40000 }), 'oa-erp': oaR('Software planningssysteem', 'S20', 9000, { 5: 120000 }), 'oa-auto': oaR('Bedrijfsauto’s', 'C30', 4500), 'oa-p40': oaR('Kantoor Crew Services', 'P40', 2500, { 9: 15000 }) }
  };
  const CASH = {
    open: { BU: 18.0e6, FC: 17.4e6 }, min: 10e6, repay: 2.45e6,
    nb: { BU: [5, 18.5e6], FC: [6, 18.5e6] }, loan: { BU: [5, 14e6], FC: [6, 14e6] }, sale: { BU: [11, 6.1e6], FC: [8, 5.5e6] }
  };

  let seed2 = 314159;
  const rnd2 = () => (seed2 = (seed2 * 1664525 + 1013904223) % 4294967296) / 4294967296;
  function genV(ver, v) {
    const o = { unpl: [], idle: [], rate: [], othr: [], commp: [], voy: [] };
    OPX.forEach(k => (o[k] = []));
    // Crew Transfer heeft een eigen reeks toevalsgetallen, zodat de andere cijfers van het prototype gelijk blijven
    const rnd = v.biz === 'CTV' ? rnd2 : rndG, jit = a => 1 + (rnd() * 2 - 1) * a;
    for (const m of M12) {
      let rate = v.rate * SEAS[v.biz][m], idle = IDLE[v.biz][m], unpl = m % 5 === 2 ? 1 : 0, f = 1;
      if (ver === 'PY') { rate *= .955 * jit(.03); idle = Math.round(idle * jit(.5)); unpl = rnd() < .25 ? Math.round(rnd() * 3) : 0; }
      if (ver === 'FC') {
        if (m <= LAST) { rate *= BF[v.biz] * jit(.025); idle = Math.max(0, Math.round(idle + (v.biz === 'OSV' ? 2 : 0) + (rnd() - .5) * 2)); unpl = Math.round(rnd() * 2.4); f = jit(.06); }
        else { rate *= BF[v.biz]; idle += v.biz === 'OSV' && (m >= 9 || m <= 4) ? 1 : 0; f = 1.02; }
      }
      o.rate.push(r10(rate)); o.idle.push(idle); o.unpl.push(unpl);
      o.othr.push(r100(OTHR[v.biz] * (ver === 'PY' ? .9 : 1) * (ver === 'FC' && m <= LAST ? jit(.3) : 1)));
      o.commp.push(COMM[v.biz]);
      o.voy.push(r100(VOY[v.biz] * (ver === 'PY' ? .92 : 1) * (ver === 'FC' && m <= LAST ? jit(.4) : 1)));
      for (const k of OPX) {
        let x = v.opex * SHARE[k];
        if (ver === 'PY') x *= .96 * jit(.04);
        if (ver === 'FC') x *= (k === 'crew' ? f * 1.015 : f) * (m > LAST && k === 'tech' ? 1.04 : 1);
        o[k].push(r10(x));
      }
    }
    return o;
  }
  function genCC(ver, c) {
    const o = { fte: [], ext: [], cpf: [], socp: [], othp: [], huis: [], ict: [], adv: [], reis: [], ovk: [] };
    for (const m of M12) {
      let fte = c.fte, cpf = c.cpf;
      if (ver === 'PY') { fte -= c.id === 'H10-0300' ? 1 : 0; cpf *= .965; }
      if (ver === 'FC') { if (c.id === 'S20-0400' && m >= 8) fte += 1; if (c.id === 'H10-0300' && m >= 6) fte += 1; cpf *= m <= LAST ? jit(.02) : 1.012; }
      o.fte.push(fte); o.cpf.push(r10(cpf)); o.socp.push(24.5);
      // inhuur: in 2026 iets minder; in FC1 komt bij ICT vanaf september één extra inhuurkracht (de extra FTE)
      o.ext.push(Math.max(0, c.ext - (ver === 'PY' && c.ext >= 1 ? 0.5 : 0) + (ver === 'FC' && c.id === 'S20-0400' && m >= 8 ? 1 : 0)));
      o.othp.push(r100(fte * 650 * (ver === 'FC' && m <= LAST ? jit(.2) : 1)));
      o.huis.push(r100(c.fte * 1100 * (c.hf || 1)));
      o.ict.push(r100((c.ict || c.fte * 700) * (ver === 'FC' && c.id === 'S20-0400' ? 1.12 : 1) * (ver === 'PY' ? .94 : 1)));
      o.adv.push(r100(c.adv * (m === 2 || m === 3 ? 1.6 : 1) * (ver === 'FC' && m <= LAST ? jit(.25) : 1)));
      o.reis.push(r100(c.reis * (ver === 'FC' && m <= LAST ? jit(.3) : 1)));
      o.ovk.push(r100(3000 * (ver === 'PY' ? .9 : 1)));
    }
    return o;
  }
  function genTop(ver) {
    const o = { oi: [], fi: [], fe: [], fx: [], tax: [] };
    for (const m of M12) {
      o.oi.push(ver === 'PY' && m === 5 ? 90000 : 0); // de boekwinst op Kluut komt sinds 5.5 uit de verkoop (SALE)
      o.fi.push(ver === 'PY' ? 18000 : 24000);
      o.fe.push(r100((ver === 'PY' ? 455000 : 430000) - m * 3200 + (ver !== 'PY' && m >= (ver === 'FC' ? 6 : 5) ? 60000 : 0)));
      o.fx.push(ver === 'FC' && m <= LAST ? [-36000, 19000, -12500][m] : ver === 'PY' ? r100((rnd() - .5) * 50000) : 0);
      o.tax.push(31000);
    }
    return o;
  }

  /* ---------- scheepsinvoer volgens het vessel-template ---------- */
  // Regels en rekenregels volgen het vessel-template van de Fabric-proef (src/model/vessel.ts); regelnamen in het Engels, zoals in het template.
  // t: 'in' = invoer, 'calc' = berekend, 'ratio' = verhouding; u: days | amount | rate | pct | count.
  // tot = (sub)totaal (vet), det = detailregel van het totaal eronder (ingesprongen), ov = berekende regel die met een vast bedrag
  // overschreven kan worden, src = komt uit een ander onderdeel (dock = Dokkingen, afs = Afschrijvingen & activa, fleet = vlootplanning),
  // neg = negatieve invoer toegestaan, f = formule of herkomst (onder de regelnaam).
  const CO_FEE = 2.5; // C&O fee (intern): vast percentage van de gross revenue
  const TSEC = ['Ratios', 'Fleet plan', 'Net revenue', 'OPEX', 'Result', 'Depreciation & amortization', 'Fleet & investments'];
  const TSECTOT = { 'Fleet plan': 'OPEXD', 'Net revenue': 'NR', OPEX: 'OPEX', Result: 'TR', 'Depreciation & amortization': 'DEP', 'Fleet & investments': 'INVTOT' };
  const tl = (s, k, l, t, u, x = {}) => ({ s, k, l, t, u, ...x });
  const TOT = { tot: 1 }, DET = { det: 1 };
  const TL = [
    tl('Ratios', 'TRPCT', '% Trading result of net revenue', 'ratio', 'pct', { f: '= Trading result ÷ Net revenue total' }),
    tl('Ratios', 'UTIL', '% Utilization', 'ratio', 'pct', { f: '= Employed days ÷ Operational days' }),
    tl('Ratios', 'NONOP', '% Non operational', 'ratio', 'pct', { f: '= Non-operational days ÷ OPEX days' }),
    tl('Ratios', 'TCE', 'TCE (per day)', 'ratio', 'rate', { f: '= Net revenue total ÷ Operational days' }),
    tl('Ratios', 'CREWPD', 'Crew expenses per day', 'ratio', 'rate', { f: '= Total crew expenses ÷ OPEX days' }),
    tl('Ratios', 'OOEPD', 'Other operating expenses per day', 'ratio', 'rate', { f: '= (Total operating expenses − Total crew expenses) ÷ OPEX days' }),
    tl('Ratios', 'OPEXPD', 'Operating expenses per day (ex. DD)', 'ratio', 'rate', { f: '= Total operating expenses ÷ OPEX days' }),

    tl('Fleet plan', 'CAL', 'Calendar days', 'calc', 'days', { f: '= Fleet × dagen in de maand' }),
    tl('Fleet plan', 'EMPF', 'Fixed employed days', 'in', 'days', DET),
    tl('Fleet plan', 'EMPU', 'Unfixed employed days', 'in', 'days', DET),
    tl('Fleet plan', 'EMP', 'Employed days', 'calc', 'days', { ...TOT, f: '= Fixed + Unfixed employed days' }),
    tl('Fleet plan', 'UNEMP', 'Regular unemployed days', 'in', 'days'),
    tl('Fleet plan', 'HOT', 'Unemployed hot lay-up days', 'in', 'days'),
    tl('Fleet plan', 'COLD', 'Unemployed cold lay-up days', 'in', 'days'),
    tl('Fleet plan', 'OPD', 'Operational days', 'calc', 'days', { ...TOT, f: '= Employed + Regular unemployed + Hot lay-up + Cold lay-up days' }),
    tl('Fleet plan', 'DD', 'Planned non-operational drydock days', 'calc', 'days', { src: 'dock', f: 'Komt uit Dokkingen' }),
    tl('Fleet plan', 'OPL', 'Planned non-operational days (other)', 'in', 'days'),
    tl('Fleet plan', 'UNPL', 'Unplanned non-operational days', 'in', 'days'),
    tl('Fleet plan', 'NOD', 'Non-operational days', 'calc', 'days', { ...TOT, f: '= Drydock + Other planned + Unplanned non-operational days' }),
    tl('Fleet plan', 'OPEXD', 'OPEX days', 'calc', 'days', { ...TOT, f: '= Operational days + Non-operational days; moet gelijk zijn aan Calendar days' }),

    tl('Net revenue', 'HIRE', 'Hire per day', 'in', 'rate'),
    tl('Net revenue', 'COMMPCT', 'External commissions & fees (%)', 'in', 'pct'),
    tl('Net revenue', 'CH', 'Charter hire', 'calc', 'amount', { ov: 1, f: '= Hire per day × Employed days' }),
    tl('Net revenue', 'CTC', 'Charges to charterer', 'in', 'amount'),
    tl('Net revenue', 'RELREV', 'Relief vessel revenues internal (offshore only)', 'in', 'amount'),
    tl('Net revenue', 'RELEXP', 'Relief vessel expenses internal (offshore only)', 'in', 'amount'),
    tl('Net revenue', 'GR', 'Gross revenue', 'calc', 'amount', { ...TOT, f: '= Charter hire + Charges to charterer + Relief vessel revenues − Relief vessel expenses' }),
    tl('Net revenue', 'COMM', 'Commissions & brokerage fees external', 'calc', 'amount', { ov: 1, f: '= External commissions & fees (%) × Charter hire' }),
    tl('Net revenue', 'CO', 'C&O fee (internal)', 'calc', 'amount', { ov: 1, f: '= 2,5% (vast percentage) × Gross revenue' }),
    tl('Net revenue', 'OVE', 'Other voyage expenses', 'in', 'amount'),
    tl('Net revenue', 'PORT', 'Port expenses', 'in', 'amount'),
    tl('Net revenue', 'BUNK', 'Bunker expenses', 'in', 'amount'),
    tl('Net revenue', 'VRE', 'Voyage related expenses', 'calc', 'amount', { ...TOT, f: '= Commissions + C&O fee + Other voyage + Port + Bunker expenses' }),
    tl('Net revenue', 'VREPCT', '% Voyage related expenses of gross revenue', 'ratio', 'pct', { f: '= Voyage related expenses ÷ Gross revenue' }),
    tl('Net revenue', 'NRF', 'Net revenue fixed', 'calc', 'amount', { f: '= Gross revenue − Voyage related expenses' }),
    tl('Net revenue', 'NRU', 'Net revenue unfixed', 'in', 'amount', { neg: 1 }),
    tl('Net revenue', 'NR', 'NET REVENUE TOTAL', 'calc', 'amount', { ...TOT, f: '= Net revenue fixed + Net revenue unfixed' }),

    tl('OPEX', 'FTE', 'Crewplan in number of FTE', 'in', 'count'),
    tl('OPEX', 'WAGES', 'Wages', 'in', 'amount'),
    tl('OPEX', 'SOC', 'Social security & pension expenses', 'in', 'amount'),
    tl('OPEX', 'VICT', 'Victualling', 'in', 'amount'),
    tl('OPEX', 'TRAV', 'Travel expenses', 'in', 'amount'),
    tl('OPEX', 'CTRAV', 'COVID travel expenses', 'in', 'amount'),
    tl('OPEX', 'TRAIN', 'Training & courses', 'in', 'amount'),
    tl('OPEX', 'MANN', 'Manning agency fees', 'in', 'amount'),
    tl('OPEX', 'OCREW', 'Other crew expenses', 'in', 'amount'),
    tl('OPEX', 'CREW', 'Total crew expenses', 'calc', 'amount', { ...TOT, f: '= Wages + Social security + Victualling + Travel + COVID travel + Training + Manning agency + Other crew' }),
    tl('OPEX', 'CONS', 'Consumables', 'in', 'amount'),
    tl('OPEX', 'HULL', 'Hull', 'in', 'amount', DET),
    tl('OPEX', 'EQUIP', 'Total equipment', 'in', 'amount', DET),
    tl('OPEX', 'MACH', 'Total main machinery', 'in', 'amount', DET),
    tl('OPEX', 'CSS', 'Common ship system', 'in', 'amount', DET),
    tl('OPEX', 'DEDUCT', 'Deductables & claims (refund)', 'in', 'amount', { ...DET, neg: 1 }),
    tl('OPEX', 'MR', 'Total maintenance and repairs', 'calc', 'amount', { ...TOT, f: '= Hull + Equipment + Main machinery + Common ship system + Deductables & claims' }),
    tl('OPEX', 'INSFEE', 'Insurance management fee (intercompany)', 'in', 'amount', DET),
    tl('OPEX', 'INS', 'Insurance expenses', 'in', 'amount', DET),
    tl('OPEX', 'INSTOT', 'Total insurance', 'calc', 'amount', { ...TOT, f: '= Insurance management fee + Insurance expenses' }),
    tl('OPEX', 'SMFE', 'Ship management fees external', 'in', 'amount', DET),
    tl('OPEX', 'SMFI', 'Ship management fees internal', 'in', 'amount', DET),
    tl('OPEX', 'SMFTOT', 'Total shipmanagement fees', 'calc', 'amount', { ...TOT, f: '= Ship management fees external + internal' }),
    tl('OPEX', 'ICT', 'ICT expenses', 'in', 'amount', DET),
    tl('OPEX', 'ICTFEE', 'ICT support fee (vessel) intercompany', 'in', 'amount', DET),
    tl('OPEX', 'ICTTOT', 'Total ICT expenses', 'calc', 'amount', { ...TOT, f: '= ICT expenses + ICT support fee' }),
    tl('OPEX', 'LUB', 'Lub-oil consumption', 'in', 'amount'),
    tl('OPEX', 'OOE', 'Other operating expenses', 'in', 'amount'),
    tl('OPEX', 'OTHER', 'Total other operating expenses', 'calc', 'amount', { ...TOT, f: '= Lub-oil consumption + Other operating expenses' }),
    tl('OPEX', 'OPEX', 'TOTAL OPERATING EXPENSES', 'calc', 'amount', { ...TOT, f: '= Crew + Consumables + Maintenance and repairs + Insurance + Shipmanagement fees + ICT + Other operating expenses' }),

    tl('Result', 'TR', 'TRADING RESULT', 'calc', 'amount', { ...TOT, f: '= Net revenue total − Total operating expenses' }),
    tl('Result', 'TRMARGIN', 'Trading result margin', 'ratio', 'pct', { f: '= Trading result ÷ Net revenue total' }),
    tl('Result', 'NRX', 'Net revenue excl. IC fees', 'calc', 'amount', { ...TOT, f: '= Net revenue total + C&O fee (internal)' }),
    tl('Result', 'OPEXX', 'TOTAL OPERATING EXPENSES (excl. fees)', 'calc', 'amount', { ...TOT, f: '= Total operating expenses − Insurance management fee − Ship management fees internal − ICT support fee' }),
    tl('Result', 'TRX', 'TRADING RESULT (excl. fees)', 'calc', 'amount', { ...TOT, f: '= Net revenue excl. IC fees − Total operating expenses (excl. fees)' }),

    tl('Depreciation & amortization', 'DEPV', 'Depreciation vessel', 'calc', 'amount', { src: 'afs', f: 'Komt uit Afschrijvingen & activa' }),
    tl('Depreciation & amortization', 'DEPDD', 'Depreciation dry dock', 'calc', 'amount', { src: 'afs', f: 'Komt uit Afschrijvingen & activa: bestaande en nieuwe dokkingen' }),
    tl('Depreciation & amortization', 'DEP', 'Total depreciation & amortization', 'calc', 'amount', { ...TOT, f: 'Telt mee in de geconsolideerde W&V, niet in het trading result' }),

    tl('Fleet & investments', 'FLEET', 'Fleet', 'calc', 'count', { src: 'fleet', f: '1 = schip in de vloot; 0 = (nog) niet of niet meer' }),
    tl('Fleet & investments', 'DDEXP', 'Drydock expenses', 'calc', 'amount', { src: 'dock', f: 'Komt uit Dokkingen' }),
    tl('Fleet & investments', 'INVTOT', 'Total investments', 'calc', 'amount', { ...TOT, f: '= Drydock expenses' })
  ];
  const TLK = Object.fromEntries(TL.map(r => [r.k, r]));
  const TIN = TL.filter(r => r.t === 'in').map(r => r.k);
  const TOV = TL.filter(r => r.ov).map(r => r.k);
  // Deelgroepen binnen OPEX die apart inklappen tot hun subtotaal (zoals in de Fabric-proef)
  const TSUB = { CREW: { naam: 'Crew expenses', van: 'FTE' }, OTHER: { naam: 'Other operating expenses', van: 'CONS' } };
  // Rekenregels in rekenvolgorde: sum (p plus, n min), mul (a × b, pct: a%), fix (vast % van), ratio (teller ÷ noemer)
  const SPEC = [
    ['CAL', { t: 'cal' }], ['EMP', { t: 'sum', p: ['EMPF', 'EMPU'] }], ['OPD', { t: 'sum', p: ['EMP', 'UNEMP', 'HOT', 'COLD'] }],
    ['NOD', { t: 'sum', p: ['DD', 'OPL', 'UNPL'] }], ['OPEXD', { t: 'sum', p: ['OPD', 'NOD'] }],
    ['CH', { t: 'mul', a: 'HIRE', b: 'EMP' }], ['GR', { t: 'sum', p: ['CH', 'CTC', 'RELREV'], n: ['RELEXP'] }],
    ['COMM', { t: 'mul', a: 'COMMPCT', b: 'CH', pct: 1 }], ['CO', { t: 'fix', pct: CO_FEE, of: 'GR' }],
    ['VRE', { t: 'sum', p: ['COMM', 'CO', 'OVE', 'PORT', 'BUNK'] }], ['NRF', { t: 'sum', p: ['GR'], n: ['VRE'] }], ['NR', { t: 'sum', p: ['NRF', 'NRU'] }],
    ['CREW', { t: 'sum', p: ['WAGES', 'SOC', 'VICT', 'TRAV', 'CTRAV', 'TRAIN', 'MANN', 'OCREW'] }], ['MR', { t: 'sum', p: ['HULL', 'EQUIP', 'MACH', 'CSS', 'DEDUCT'] }],
    ['INSTOT', { t: 'sum', p: ['INSFEE', 'INS'] }], ['SMFTOT', { t: 'sum', p: ['SMFE', 'SMFI'] }], ['ICTTOT', { t: 'sum', p: ['ICT', 'ICTFEE'] }],
    ['OTHER', { t: 'sum', p: ['LUB', 'OOE'] }], ['OPEX', { t: 'sum', p: ['CREW', 'CONS', 'MR', 'INSTOT', 'SMFTOT', 'ICTTOT', 'OTHER'] }],
    ['TR', { t: 'sum', p: ['NR'], n: ['OPEX'] }], ['NRX', { t: 'sum', p: ['NR', 'CO'] }], ['OPEXX', { t: 'sum', p: ['OPEX'], n: ['INSFEE', 'SMFI', 'ICTFEE'] }],
    ['TRX', { t: 'sum', p: ['NRX'], n: ['OPEXX'] }], ['DEP', { t: 'sum', p: ['DEPV', 'DEPDD'] }], ['INVTOT', { t: 'sum', p: ['DDEXP'] }],
    ['TRPCT', { t: 'ratio', p: ['TR'], den: 'NR', pct: 1 }], ['UTIL', { t: 'ratio', p: ['EMP'], den: 'OPD', pct: 1 }], ['NONOP', { t: 'ratio', p: ['NOD'], den: 'OPEXD', pct: 1 }],
    ['TCE', { t: 'ratio', p: ['NR'], den: 'OPD' }], ['CREWPD', { t: 'ratio', p: ['CREW'], den: 'OPEXD' }], ['OOEPD', { t: 'ratio', p: ['OPEX'], n: ['CREW'], den: 'OPEXD' }],
    ['OPEXPD', { t: 'ratio', p: ['OPEX'], den: 'OPEXD' }], ['VREPCT', { t: 'ratio', p: ['VRE'], den: 'GR', pct: 1 }], ['TRMARGIN', { t: 'ratio', p: ['TR'], den: 'NR', pct: 1 }]
  ];
  const SPECK = Object.fromEntries(SPEC);
  // Jaarwaarde (of kwartaal) van de twee ingevulde tarieven: opnieuw berekend uit de totalen
  const FYR = { HIRE: { t: 'ratio', p: ['CH'], den: 'EMP' }, COMMPCT: { t: 'ratio', p: ['COMM'], den: 'CH', pct: 1 } };
  const dv = (a, b) => (b === 0 ? NaN : a / b);
  function ev(sp, at, days) {
    const ps = () => sp.p.reduce((x, k) => x + at(k), 0) - (sp.n || []).reduce((x, k) => x + at(k), 0);
    if (sp.t === 'cal') return at('FLEET') * days;
    if (sp.t === 'sum') return ps();
    if (sp.t === 'mul') return (sp.pct ? at(sp.a) / 100 : at(sp.a)) * at(sp.b);
    if (sp.t === 'fix') return sp.pct / 100 * at(sp.of);
    return dv(ps(), at(sp.den)) * (sp.pct ? 100 : 1);
  }
  // Waarde van een templateregel over een reeks maanden (kwartaal, jaar): tarieven en verhoudingen opnieuw uit de totalen,
  // FTE als gemiddelde, Fleet alleen per maand.
  function spanT(k, o, idx = M12) {
    const s = x => idx.reduce((a, m) => a + (+o[x][m] || 0), 0);
    const sp = FYR[k] || (SPECK[k] && SPECK[k].t === 'ratio' ? SPECK[k] : null);
    if (sp) return ev(sp, s, 0);
    if (k === 'FLEET') return idx.length === 1 ? o.FLEET[idx[0]] : NaN;
    if (k === 'FTE') return s(k) / idx.length;
    return s(k);
  }
  // Bedragen in de W&V per opex-categorie (voor rapporten): welke templateregels erin vallen
  const OPXT = { crew: ['CREW'], tech: ['MR'], stores: ['CONS', 'LUB'], ins: ['INSTOT'], mgmt: ['SMFTOT'], oth: ['ICTTOT', 'OOE'] };
  // Van de oude drivers naar het template: zo blijven de verzonnen cijfers herkenbaar
  const SPLIT = {
    crew: { WAGES: .62, SOC: .1, VICT: .07, TRAV: .09, TRAIN: .03, MANN: .05, OCREW: .04 },
    tech: { HULL: .14, EQUIP: .26, MACH: .44, CSS: .16 },
    stores: { CONS: .7, LUB: .3 }, ins: { INSFEE: .1, INS: .9 }, mgmt: { SMFE: .25, SMFI: .75 }, oth: { ICT: .3, ICTFEE: .1, OOE: .6 }
  };
  // Invoer van één schip in het template; de dagen sluiten: Fixed employed days = kalender − alle andere dagregels − dokdagen
  function genT(ver, v, g) {
    const D = data[ver], o = { ov: {} }, fl = D.fleet[v.id], am = amOf(ver), dd = Z();
    Object.values(D.dk || {}).forEach(r => { if (r && r.vid === v.id) M12.forEach(m => (dd[m] += +r.d[m] || 0)); }); // tijdens het opbouwen: direct uit de dokregels
    TIN.forEach(k => (o[k] = Z()));
    for (const m of M12) {
      if (!fl || m < fl[0] || m > fl[1]) continue;
      const cal = DIM[m], dock = Math.min(dd[m], cal), unpl = Math.min(g.unpl[m], cal - dock);
      let idle = Math.min(g.idle[m], cal - dock - unpl), hot = 0;
      if (v.biz === 'CTV' && +v.id >= 6429 && m <= 1) { hot = cal - dock - unpl; idle = 0; } // twee oudste schepen in hot lay-up in de winter
      const emp = cal - dock - unpl - idle - hot, fut = ver !== 'PY' && m > am, unf = fut && m >= 6 ? Math.round(emp * UNFIX[v.biz]) : 0;
      Object.assign(o.EMPF, { [m]: emp - unf }); o.EMPU[m] = unf; o.UNEMP[m] = idle; o.HOT[m] = hot; o.UNPL[m] = unpl;
      o.HIRE[m] = g.rate[m]; o.COMMPCT[m] = g.commp[m]; o.CTC[m] = g.othr[m];
      o.OVE[m] = r100(g.voy[m] * .2); o.PORT[m] = r100(g.voy[m] * .3); o.BUNK[m] = g.voy[m] - o.OVE[m] - o.PORT[m];
      o.FTE[m] = CREWN[v.biz];
      OPX.forEach(k => { const a = g[k][m] * cal; Object.entries(SPLIT[k]).forEach(([t, f]) => (o[t][m] = r100(a * f))); });
    }
    return o;
  }
  // Dagen opnieuw sluiten via Fixed employed days (nieuwe versie voor volgend jaar, schip langer in de vloot)
  function balanceDays(ver, vid, from = 0) {
    const i = data[ver].v[vid], fl = data[ver].fleet[vid], dd = dockDays(ver, vid);
    for (let m = from; m < 12; m++) {
      if (!fl || m < fl[0] || m > fl[1]) continue;
      const rest = ['EMPU', 'UNEMP', 'HOT', 'COLD', 'OPL', 'UNPL'].reduce((a, k) => a + (+(i[k] || [])[m] || 0), 0);
      i.EMPF[m] = Math.max(0, DIM[m] - Math.min(dd[m], DIM[m]) - rest);
    }
  }

  const data = {};
  for (const ver of ['PY', 'BU', 'FC']) {
    const D = (data[ver] = { v: {}, ga: {}, top: genTop(ver), fleet: {}, dk: JSON.parse(JSON.stringify(DOCK[ver])), afs: {}, oa: JSON.parse(JSON.stringify(OA.BU)), meth: { v: {}, ga: {} } });
    if (CASH.open[ver]) D.cash = { open: CASH.open[ver], nb: CASH.nb[ver].slice(), loan: CASH.loan[ver].slice(), sale: CASH.sale[ver].slice() };
    const drv = {};
    VES.forEach(v => { drv[v.id] = genV(ver, v); D.fleet[v.id] = fleetOf(ver, v); });
    D.fleet0 = JSON.parse(JSON.stringify(D.fleet)); D.sale = JSON.parse(JSON.stringify(SALE[ver] || {})); D.vbv = {};
    Object.values(D.sale).forEach(x => { const f = D.fleet[x.vid]; if (f) f[1] = Math.min(f[1], x.m); });
    VES.forEach(v => (D.v[v.id] = genT(ver, v, drv[v.id])));
    CC.forEach(c => (D.ga[c.id] = genCC(ver, c)));
    // afschrijving per schip: alleen in de maanden dat het schip in de vloot is; de bestaande dokafschrijving stopt na een nieuwe dokking
    VES.forEach(v => {
      const fl = D.fleet[v.id], f = ver === 'PY' ? 0.97 : 1, inF = m => !!fl && m >= fl[0] && m <= fl[1];
      const nd = Object.values(D.dk).filter(r => r.vid === v.id && r.type !== 'mod').map(r => M12.reduce((e, m) => (r.d[m] > 0 ? m : e), -1)).filter(e => e >= 0);
      const stop = ver === 'PY' || !nd.length ? 99 : Math.min(...nd);
      D.afs[v.id] = { sch: M12.map(m => (inF(m) ? r100(DEPV[v.id] * f) : 0)), dok: M12.map(m => (inF(m) && m <= stop ? DEPD[v.id] : 0)) };
    });
    if (ver === 'PY') Object.values(D.oa).forEach(r => { r.src = 'PY'; r.dep = r.dep.map(x => r100(x * 0.95)); r.cap = Z(); });
    // boekwaarde bestaande dokkingen per 1 januari (nieuw in 5.3): alleen in de forecast; het goedgekeurde budget blijft zoals het was
    if (ver === 'FC') VES.forEach(v => { if (DEPD[v.id]) D.afs[v.id].bv = DEPD[v.id] * DBV[v.id]; });
  }
  // FC1: het nieuwe planningssysteem gaat een maand later live en wordt duurder
  data.FC.oa['oa-erp'].cap = Z(); data.FC.oa['oa-erp'].cap[6] = 140000;
  // Een paar herkenbare verhalen in FC1
  for (let m = 6; m < 12; m++) data.FC.v['6103'].HIRE[m] = r10(data.FC.v['6103'].HIRE[m] * 1.10); // IJsvogel: nieuw contract vanaf juli
  { const p = data.FC.v['6102'], d = 9 - p.UNPL[1]; p.UNPL[1] = 9; p.EMPF[1] -= d; } // Poolvos: motorschade in februari
  data.FC.v['6417'].UNEMP[7] += 2; // Pijlstaart: twee extra dagen zonder werk in augustus, maar de ingezette dagen zijn niet verlaagd (dagen tellen niet op)
  // 0500 Technical: salarissen als bedrag per maand; twee extra FTE vanaf september zonder hogere salarissen (signaal in Checks)
  { const g = data.FC.ga['S20-0500']; g.sal = M12.map(m => r100(16 * g.cpf[m])); for (let m = 8; m < 12; m++) g.fte[m] = 18; data.FC.meth.ga['S20-0500'] = { sal: 'amt' }; }

  const fxf = (fx, share) => 1 - share + share * fx / 1.10;


  /* ---------- dokkingen ---------- */
  // Dokregels van een versie, in vlootvolgorde en daarna op de eerste maand: [{ id, vid, type, src, d, c, note }]
  const firstM = r => { const i = M12.findIndex(m => r.d[m] > 0 || r.c[m] > 0); return i < 0 ? 99 : i; };
  function docks(ver, vid) {
    const D = data[ver];
    if (!D || !D.dk) return [];
    const vi = id => VES.findIndex(v => v.id === id);
    return Object.entries(D.dk).filter(([, r]) => r && (!vid || r.vid === vid)).map(([id, r]) => ({ id, ...r })).sort((a, b) => vi(a.vid) - vi(b.vid) || firstM(a) - firstM(b) || (a.id < b.id ? -1 : 1));
  }
  // Dokdagen per maand voor een schip (som van alle dokregels)
  function dockDays(ver, vid) { const o = Z(); docks(ver, vid).forEach(r => M12.forEach(m => (o[m] += +r.d[m] || 0))); return o; }
  // Samenvatting voor teksten: eerste maand, totaal dagen en kosten, aantal regels; null zonder dokking
  function dockOf(ver, vid) {
    const rs = docks(ver, vid).filter(r => sum(r.d) || sum(r.c));
    if (!rs.length) return null;
    return { m: Math.min(...rs.map(firstM)), d: rs.reduce((s, r) => s + sum(r.d), 0), c: rs.reduce((s, r) => s + sum(r.c), 0), n: rs.length, types: rs.map(r => r.type) };
  }
  // Maand waarin een dokking klaar is: laatste maand met dokdagen (of met kosten als er geen dagen zijn)
  const doneM = r => { let e = -1; M12.forEach(m => { if (r.d[m] > 0) e = m; }); if (e < 0) M12.forEach(m => { if (r.c[m] > 0) e = m; }); return e; };

  /* ---------- afschrijvingen en overige activa ---------- */
  // Afschrijving per schip: schip + bestaande dokkingen (invoer) + nieuwe dokkingen (berekend: kosten ÷ termijn vanaf de maand na de dokking,
  // alleen in de forecast- of budgetmaanden; in de actualmaanden zit alles al in de invoer)
  function nwDock(D, vid, am) {
    const o = Z();
    Object.values(D.dk || {}).filter(r => r && r.vid === vid).forEach(r => {
      const C = sum(r.c), e = doneM(r);
      if (!C || e < 0) return;
      for (let m = Math.max(e + 1, am + 1); m < 12; m++) o[m] += C / dsetD(D, r.type).mnd;
    });
    return o;
  }
  // Uitkomst per schip: sch (invoer), dok (bestaande dokkingen: invoer, na een vervangende dokking 0), dokIn (de invoer zelf),
  // nw (nieuwe dokkingen, berekend), af (afboeking restwaarde bestaande dokkingen), tot; stop = { id, type, m, bv, rest, over } of null.
  // Een dokking die de vorige vervangt (instelling per soort): de afschrijving van de bestaande dokkingen stopt na de maand waarin hij
  // klaar is, en in die maand wordt de restwaarde afgeboekt: boekwaarde 1 januari (bv) − afschrijving bestaande dokkingen t/m die maand.
  // Alleen in de open maanden; in de actualmaanden staat alles al in de administratie. Zonder boekwaarde geen afboeking.
  // Verkocht schip (5.5): na de verkoopmaand (en na de actuals) geen afschrijving meer; sold = { m, id } van de vroegste verkoop, schIn = de invoer zelf.
  const saleOf = (D, vid) => Object.entries(D.sale || {}).filter(([, x]) => x && x.vid === vid).sort((a, b) => a[1].m - b[1].m)[0];
  function afsOf(D, vid, am) {
    const i = (D.afs || {})[vid] || {}, o = { sch: Z(), schIn: Z(), dok: Z(), dokIn: Z(), nw: nwDock(D, vid, am), af: Z(), tot: Z(), fy: {}, bv: +i.bv || 0, stop: null, sold: null };
    M12.forEach(m => { o.schIn[m] = o.sch[m] = +((i.sch || [])[m]) || 0; o.dokIn[m] = o.dok[m] = +((i.dok || [])[m]) || 0; });
    const rp = Object.entries(D.dk || {}).filter(([, r]) => r && r.vid === vid && sum(r.c) && doneM(r) >= 0 && dsetD(D, r.type).repl).sort((a, b) => doneM(a[1]) - doneM(b[1]))[0];
    if (rp) {
      const e = doneM(rp[1]), st = (o.stop = { id: rp[0], type: rp[1].type, m: e, from: Math.max(e + 1, am + 1), bv: o.bv, rest: 0, over: 0 });
      for (let m = st.from; m < 12; m++) o.dok[m] = 0;
      if (o.bv > 0 && e > am) { const r = o.bv - sum(o.dok.slice(0, e + 1)); o.af[e] = st.rest = Math.max(0, r100(r)); st.over = r < 0 ? r100(-r) : 0; }
    }
    const sl = saleOf(D, vid);
    if (sl) { o.sold = { m: sl[1].m, id: sl[0] }; for (let m = Math.max(sl[1].m + 1, am + 1); m < 12; m++) o.sch[m] = o.dok[m] = o.nw[m] = o.af[m] = 0; }
    M12.forEach(m => (o.tot[m] = o.sch[m] + o.dok[m] + o.nw[m] + o.af[m]));
    ['sch', 'schIn', 'dok', 'dokIn', 'nw', 'af', 'tot'].forEach(k => (o.fy[k] = sum(o[k])));
    return o;
  }
  const calcAfs = (ver, vid) => afsOf(data[ver], vid, amOf(ver));
  const dterm = (ver, id) => dsetD(data[ver], id);
  const oas = ver => Object.entries((data[ver] || {}).oa || {}).filter(([, r]) => r).map(([id, r]) => ({ id, ...r }));
  function calcOa(ver, id) {
    const r = ((data[ver] || {}).oa || {})[id] || {}, o = { cap: Z(), dep: Z(), fy: {} };
    M12.forEach(m => { o.cap[m] = +((r.cap || [])[m]) || 0; o.dep[m] = +((r.dep || [])[m]) || 0; });
    o.fy.cap = sum(o.cap); o.fy.dep = sum(o.dep);
    return o;
  }
  // Totale afschrijving per maand: { ves, dok (bestaand + nieuw), oa, tot }
  function depTot(ver) {
    const o = { ves: Z(), dok: Z(), oa: Z(), tot: Z() };
    VES.forEach(v => { const c = calcAfs(ver, v.id); M12.forEach(m => { o.ves[m] += c.sch[m]; o.dok[m] += c.dok[m] + c.nw[m] + c.af[m]; }); });
    oas(ver).forEach(r => { const c = calcOa(ver, r.id); M12.forEach(m => (o.oa[m] += c.dep[m])); });
    M12.forEach(m => (o.tot[m] = o.ves[m] + o.dok[m] + o.oa[m]));
    return o;
  }

  // Uitkomst van een schip: alle templateregels per maand (o.EMPF, o.TR ...) met jaarwaarden in o.fy, plus de korte sleutels
  // die rapporten en de W&V gebruiken (cal, dock, op, emp, util, rate, hire, othr, comm, voy, net, tce, opex, opexd, tr, trm,
  // de opex-categorieën per dag en als bedrag <k>A). sc = scenario (alleen open forecastmaanden).
  const VK = ['cal', 'dock', 'op', 'unpl', 'idle', 'raw', 'emp', 'util', 'rate', 'hire', 'othr', 'commp', 'comm', 'voy', 'net', 'tce', 'opexd', 'opex', 'tr', 'trm', ...OPX, ...OPX.map(k => k + 'A')];
  const methOf = (ver, grp, id) => (((data[ver] || {}).meth || {})[grp] || {})[id] || {};
  const dockCost = (ver, vid) => { const o = Z(); docks(ver, vid).forEach(r => M12.forEach(m => (o[m] += +r.c[m] || 0))); return o; };
  const CREWIN = ['WAGES', 'SOC', 'VICT', 'TRAV', 'CTRAV', 'TRAIN', 'MANN', 'OCREW'];
  const OPXIN = TL.filter(r => r.s === 'OPEX' && r.t === 'in' && r.u === 'amount').map(r => r.k);
  function calcV(ver, vid, sc) {
    const D = data[ver], i = (D.v || {})[vid] || {}, ov = i.ov || {}, fl = D.fleet[vid], am = amOf(ver), o = { inF: Z(), ovr: {} };
    const dd = dockDays(ver, vid), dc = dockCost(ver, vid), af = calcAfs(ver, vid);
    TL.forEach(r => (o[r.k] = Z()));
    TOV.forEach(k => (o.ovr[k] = Z()));
    for (const m of M12) {
      const inF = !!fl && m >= fl[0] && m <= fl[1], x = {};
      o.inF[m] = inF ? 1 : 0;
      TIN.forEach(k => (x[k] = inF ? +((i[k] || [])[m]) || 0 : 0));
      x.FLEET = inF ? 1 : 0; x.DD = inF ? dd[m] : 0; x.DDEXP = dc[m]; x.DEPV = af.sch[m]; x.DEPDD = af.dok[m] + af.nw[m] + af.af[m];
      const S = sc && kind(ver) === 'fc' && m > am ? sc : null;
      if (S && inF) {
        x.HIRE *= 1 + (S.rate || 0) / 100;
        if (S.util) {
          const opd = x.EMPF + x.EMPU + x.UNEMP + x.HOT + x.COLD, e0 = x.EMPF + x.EMPU;
          let d = Math.min(opd, Math.max(0, e0 + S.util / 100 * opd)) - e0;
          x.EMPF += d;
          for (const k of ['UNEMP', 'HOT', 'COLD']) { const t = Math.min(x[k], Math.max(0, d)); x[k] -= t; d -= t; }
          if (d < 0) x.UNEMP -= d;
        }
        const f = 1 + (S.opex || 0) / 100, fc = fxf(S.fx || 1.1, .3);
        OPXIN.forEach(k => (x[k] *= f * (CREWIN.includes(k) ? fc : 1)));
      }
      for (const [k, sp] of SPEC) {
        const fixed = inF && TOV.includes(k) && ov[k] && ov[k][m] != null && ov[k][m] !== '';
        x[k] = fixed ? +ov[k][m] : ev(sp, kk => x[kk], DIM[m]);
        if (fixed) o.ovr[k][m] = 1;
      }
      TL.forEach(r => (o[r.k][m] = x[r.k]));
    }
    o.fy = {};
    TL.forEach(r => (o.fy[r.k] = spanT(r.k, o)));
    shortK(o);
    return o;
  }
  const nz = x => (Number.isFinite(x) ? x : 0);
  // Korte sleutels uit de templateregels (per maand en jaar)
  function shortK(o) {
    VK.forEach(k => (o[k] = Z()));
    for (const m of M12) {
      o.cal[m] = o.CAL[m]; o.dock[m] = o.DD[m]; o.op[m] = o.OPD[m]; o.unpl[m] = o.UNPL[m] + o.OPL[m]; o.idle[m] = o.UNEMP[m] + o.HOT[m] + o.COLD[m];
      o.raw[m] = o.EMP[m]; o.emp[m] = o.EMP[m]; o.util[m] = nz(o.UTIL[m]); o.rate[m] = o.HIRE[m]; o.hire[m] = o.CH[m];
      o.othr[m] = o.CTC[m] + o.RELREV[m] - o.RELEXP[m] + o.NRU[m]; o.comm[m] = o.COMM[m]; o.commp[m] = o.CH[m] ? o.COMM[m] / o.CH[m] * 100 : o.COMMPCT[m];
      o.voy[m] = o.CO[m] + o.OVE[m] + o.PORT[m] + o.BUNK[m]; o.net[m] = o.NR[m]; o.tce[m] = nz(o.TCE[m]);
      o.opex[m] = o.OPEX[m]; o.opexd[m] = nz(o.OPEXPD[m]); o.tr[m] = o.TR[m]; o.trm[m] = nz(o.TRMARGIN[m]);
      OPX.forEach(k => { const a = OPXT[k].reduce((s, t) => s + o[t][m], 0); o[k + 'A'][m] = a; o[k][m] = o.OPEXD[m] ? a / o.OPEXD[m] : 0; });
    }
    const fy = o.fy;
    ['cal', 'dock', 'op', 'unpl', 'idle', 'raw', 'emp', 'hire', 'othr', 'comm', 'voy', 'net', 'opex', 'tr', ...OPX.map(k => k + 'A')].forEach(k => (fy[k] = sum(o[k])));
    fy.util = fy.op ? fy.emp / fy.op * 100 : 0; fy.rate = fy.emp ? fy.hire / fy.emp : 0; fy.commp = fy.hire ? fy.comm / fy.hire * 100 : 0;
    fy.tce = fy.op ? fy.net / fy.op : 0; fy.opexd = fy.OPEXD ? fy.opex / fy.OPEXD : 0; fy.trm = fy.net ? fy.tr / fy.net * 100 : 0;
    OPX.forEach(k => (fy[k] = fy.OPEXD ? fy[k + 'A'] / fy.OPEXD : 0));
    return o;
  }
  // Som van een lijst schepen (Totaal van een business): regels opgeteld, tarieven en verhoudingen uit de totalen
  function sumV(ver, ids, sc) {
    const cs = ids.map(id => calcV(ver, id, sc)), o = { inF: Z(), ovr: {} };
    TL.forEach(r => (o[r.k] = Z()));
    cs.forEach(c => M12.forEach(m => { o.inF[m] = Math.max(o.inF[m], c.inF[m]); TL.forEach(r => (o[r.k][m] += c[r.k][m] || 0)); }));
    for (const m of M12) {
      for (const k of Object.keys(FYR)) o[k][m] = ev(FYR[k], kk => o[kk][m], 0);
      SPEC.filter(([, sp]) => sp.t === 'ratio').forEach(([k, sp]) => (o[k][m] = ev(sp, kk => o[kk][m], 0)));
    }
    o.fy = {};
    TL.forEach(r => (o.fy[r.k] = r.k === 'FLEET' ? NaN : spanT(r.k, o)));
    if (cs.length) o.fy.FTE = sum(o.FTE) / 12;
    return shortK(o);
  }
  // Maanden waarin de dagen niet optellen (OPEX days ≠ Calendar days): verschil per maand, 0 = klopt
  const daysGap = c => M12.map(m => { const g = c.OPEXD[m] - c.CAL[m]; return Math.abs(g) > 0.01 ? g : 0; });

  const GK = ['fte', 'ext', 'own', 'cpf', 'sal', 'socp', 'soc', 'othp', 'pers', 'huis', 'ict', 'adv', 'reis', 'ovk', 'tot', 'gpf'];
  function calcCC(ver, cid, sc) {
    const i = data[ver].ga[cid], mt = methOf(ver, 'ga', cid), am = amOf(ver), o = {};
    GK.forEach(k => (o[k] = Z()));
    for (const m of M12) {
      const S = sc && kind(ver) === 'fc' && m > am ? sc : null;
      const g = S ? 1 + S.ga / 100 : 1, fp = S ? fxf(S.fx, .85) : 1, fo = S ? fxf(S.fx, .7) : 1;
      o.fte[m] = i.fte[m]; o.ext[m] = (i.ext || Z())[m] || 0; o.own[m] = o.fte[m] - o.ext[m];
      if (mt.sal === 'amt') { o.sal[m] = (i.sal || Z())[m] * g * fp; o.cpf[m] = i.fte[m] ? (i.sal || Z())[m] / i.fte[m] : 0; }
      else { o.cpf[m] = i.cpf[m]; o.sal[m] = i.fte[m] * i.cpf[m] * g * fp; }
      if (mt.soc === 'amt') { o.soc[m] = (i.soc || Z())[m] * g * fp; o.socp[m] = o.sal[m] ? o.soc[m] / o.sal[m] * 100 : 0; }
      else { o.socp[m] = i.socp[m]; o.soc[m] = o.sal[m] * i.socp[m] / 100; }
      o.othp[m] = i.othp[m] * g * fp;
      o.pers[m] = o.sal[m] + o.soc[m] + o.othp[m];
      ['huis', 'ict', 'adv', 'reis', 'ovk'].forEach(k => (o[k][m] = i[k][m] * g * fo));
      o.tot[m] = o.pers[m] + o.huis[m] + o.ict[m] + o.adv[m] + o.reis[m] + o.ovk[m];
      o.gpf[m] = i.fte[m] ? o.tot[m] / i.fte[m] : 0;
    }
    const fy = {};
    ['sal', 'soc', 'othp', 'pers', 'huis', 'ict', 'adv', 'reis', 'ovk', 'tot'].forEach(k => (fy[k] = sum(o[k])));
    const fm = sum(o.fte);
    fy.fte = fm / 12; fy.ext = sum(o.ext) / 12; fy.own = fy.fte - fy.ext; fy.cpf = fm ? fy.sal / fm : 0; fy.socp = fy.sal ? fy.soc / fy.sal * 100 : 0; fy.gpf = fm ? fy.tot / fm : 0;
    o.fy = fy;
    return o;
  }
  function calcTop(ver) {
    const i = data[ver].top, o = { fy: {} };
    Object.keys(i).forEach(k => { o[k] = i[k].slice(); o.fy[k] = sum(i[k]); });
    return o;
  }

  const LEAF = ['hire', 'othr', 'comm', 'voy', ...OPX, 'pers', 'huis', 'ict', 'adv', 'reis', 'ovk', 'oi', 'da', 'fi', 'fe', 'fx', 'tax'];
  // Interne (intercompany) fees per opex-categorie; de C&O fee zit in de voyage related expenses
  const ICK = { ins: 'INSFEE', mgmt: 'SMFI', oth: 'ICTFEE' };
  const ICL = ['CO', 'INSFEE', 'SMFI', 'ICTFEE'];
  // Geconsolideerde W&V, op basis van TRX: de interne fees (C&O fee, insurance management fee, ship management fees internal,
  // ICT support fee) zijn geëlimineerd. net = Net revenue excl. IC fees (NRX), opex = excl. fees (OPEXX), tr = TRX.
  // Geheugenposten (niet in de totalen): ic<K> en ic = de geëlimineerde fees als kosten (negatief), trg = trading result incl. fees (TR).
  function pl(ver, flt = 'all', sc = null) {
    const L = {};
    LEAF.forEach(k => (L[k] = Z()));
    ICL.forEach(k => (L['ic' + k] = Z()));
    for (const v of VES.filter(v => flt === 'all' || flt === v.biz || flt === v.id)) {
      const c = calcV(ver, v.id, sc);
      for (const m of M12) {
        L.hire[m] += c.hire[m]; L.othr[m] += c.othr[m]; L.comm[m] -= c.comm[m]; L.voy[m] -= c.voy[m] - c.CO[m];
        OPX.forEach(k => (L[k][m] -= c[k + 'A'][m] - (ICK[k] ? c[ICK[k]][m] : 0)));
        ICL.forEach(k => (L['ic' + k][m] -= c[k][m]));
      }
    }
    if (flt === 'all' || flt === 'grp') {
      for (const cc of CC) {
        const c = calcCC(ver, cc.id, sc);
        for (const m of M12) ['pers', 'huis', 'ict', 'adv', 'reis', 'ovk'].forEach(k => (L[k][m] -= c[k][m]));
      }
      const t = data[ver].top, dp = depTot(ver).tot, sr = saleRes(ver);
      L.oiSale = sr; // geheugenpost: het deel van other income dat boekresultaat op verkochte schepen is
      for (const m of M12) { L.oi[m] += t.oi[m] + sr[m]; L.da[m] -= dp[m]; L.fi[m] += t.fi[m]; L.fe[m] -= t.fe[m]; L.fx[m] += t.fx[m]; L.tax[m] -= t.tax[m]; }
    }
    const add = (...ks) => M12.map(m => ks.reduce((s, k) => s + L[k][m], 0));
    L.net = add('hire', 'othr', 'comm', 'voy'); L.opex = add(...OPX); L.tr = add('net', 'opex');
    L.ic = add(...ICL.map(k => 'ic' + k)); L.trg = add('tr', 'ic');
    L.ga = add('pers', 'huis', 'ict', 'adv', 'reis', 'ovk'); L.ebitda = add('tr', 'ga'); L.ebit = add('ebitda', 'oi', 'da');
    L.fin = add('fi', 'fe', 'fx'); L.ebt = add('ebit', 'fin'); L.nr = add('ebt', 'tax');
    return L;
  }

  /* ---------- verkoop van schepen (5.5) ---------- */
  // Boekwaarde van schip + dokkingen eind maand m (m = -1: 1 januari): scheepsboekwaarde 1 jan − scheepsafschrijving t/m m
  // + dokboekwaarde (bestaande dokkingen 1 jan − afschrijving en afboeking t/m m + dokkosten t/m m − afschrijving nieuwe dokkingen t/m m)
  function bvParts(D, ver, vid, m) {
    const a = afsOf(D, vid, amOf(ver)), dc = Z(), to = Math.min(m, 11);
    docks(ver, vid).forEach(r => M12.forEach(k => (dc[k] += +r.c[k] || 0)));
    const s = k => (to < 0 ? 0 : sum(a[k].slice(0, to + 1)));
    const dcs = to < 0 ? 0 : sum(dc.slice(0, to + 1));
    return { ves: (+(D.vbv || {})[vid] || 0) - s('sch'), dok: a.bv - s('dok') - s('af') + dcs - s('nw') };
  }
  function vesBv(ver, vid, m) { const x = bvParts(data[ver], ver, vid, m); return x.ves + x.dok; }
  // Alle verkopen van een versie met boekwaarde op de verkoopdatum en boekresultaat, gesorteerd op maand
  function sales(ver) {
    const D = data[ver];
    if (!D) return [];
    return Object.entries(D.sale || {}).filter(([, x]) => x && VES.some(v => v.id === x.vid)).map(([id, x]) => {
      const bv = vesBv(ver, x.vid, x.m), opbr = +x.opbr || 0, kost = +x.kost || 0;
      return { id, vid: x.vid, m: +x.m, opbr, kost, afl: +x.afl || 0, src: x.src, bv, res: opbr - kost - bv };
    }).sort((a, b) => a.m - b.m || (a.id < b.id ? -1 : 1));
  }
  function saleRes(ver) { const o = Z(); sales(ver).forEach(x => { if (x.m >= 0 && x.m < 12) o[x.m] += x.res; }); return o; }
  // Vlootperiode bij een verkoop in maand saleM (null = geen verkoop): de vlootplanning (fleet0) met het einde op de verkoopmaand
  function fleetFor(ver, vid, saleM) {
    const f = ((data[ver] || {}).fleet0 || {})[vid];
    if (!f) return null;
    if (saleM == null || saleM === '') return f.slice();
    return +saleM < f[0] ? null : [f[0], Math.min(f[1], +saleM)];
  }
  // Seed scheepsboekwaarden per 1 januari. FC1: VBV0; Budget: VBV0 + de dokboekwaarde (die in het budget 0 is, zoals in 5.3).
  // Kluut: zo gekozen dat het boekresultaat van de verkoop precies SALEDOEL is (de W&V blijft gelijk aan versie 5.4).
  ['FC', 'BU'].forEach(ver => {
    const D = data[ver];
    VES.forEach((v, i) => { D.vbv[v.id] = VBV0(v, i) + (ver === 'BU' ? +(data.FC.afs[v.id] || {}).bv || 0 : 0); });
    Object.values(D.sale).forEach(x => {
      if (SALEDOEL[ver] == null) return;
      D.vbv[x.vid] = 0;
      const p = bvParts(D, ver, x.vid, x.m);
      D.vbv[x.vid] = x.opbr - x.kost - SALEDOEL[ver] - p.ves - p.dok;
    });
  });

  // Kasprognose per kwartaal; null voor een versie zonder kasgegevens (Actual 2026)
  const hasCash = id => !!(data[id] && data[id].cash);
  function cash(ver) {
    const P = hasCash(ver) ? data[ver].cash : null;
    if (!P) return null;
    const L = pl(ver), rows = [];
    let bal = P.open;
    for (let q = 0; q < 4; q++) {
      const ms = [q * 3, q * 3 + 1, q * 3 + 2], hit = x => (x && ms.includes(x[0]) ? x[1] : 0);
      const r = { begin: bal, ebitda: sum(L.ebitda, ms) };
      r.dock = -docks(ver).reduce((s, d) => s + sum(d.c, ms), 0);
      r.oa = -oas(ver).reduce((s, x) => s + sum(x.cap, ms), 0);
      r.nb = -hit(P.nb); r.loan = hit(P.loan); r.sale = hit(P.sale);
      r.int = sum(L.fe, ms) + sum(L.fi, ms); r.rep = -CASH.repay; r.tax = sum(L.tax, ms);
      r.net = r.ebitda + r.dock + r.oa + r.nb + r.loan + r.sale + r.int + r.rep + r.tax;
      bal += r.net; r.end = bal;
      rows.push(r);
    }
    return rows;
  }

  /* ---------- grootboek (Power BI) ---------- */
  // Het grootboek (Power BI-model) heeft de actuals per maand op W&V-regelniveau. De actuals in de ronde zijn op 8 april geladen;
  // daarna zijn er nog een paar boekingen bijgekomen (LATE). Tot de actuals opnieuw geladen zijn, wijken ronde en grootboek daar af.
  // u = onderdeel, o = schip/kostenplaats/'top', k = W&V-regel, m = maand, d = verschil in USD (grootboek − ronde)
  const LATE = [
    { u: 'TNK', o: '6102', k: 'tech', m: 2, d: 18400, note: 'Factuur reparatie motorschade nageboekt' },
    { u: 'OSV', o: '6203', k: 'othr', m: 2, d: -12000, note: 'Creditnota bijkomende opbrengsten' },
    { u: 'OSV', o: '6201', k: 'voy', m: 1, d: 640, note: 'Havengeld nagekomen' },
    { u: 'S20', o: 'S20-0400', k: 'ict', m: 2, d: 6200, note: 'Licenties eerste kwartaal nagekomen' },
    { u: 'H10', o: 'H10-0300', k: 'adv', m: 1, d: -450, note: 'Afrondingsverschil auditfactuur' },
    { u: 'top', o: 'top', k: 'fx', m: 2, d: -3100, note: 'Herwaardering EUR-rekening' }
  ];
  const LEDGER = { late: LATE, synced: false, act: '8 apr 09:00', pbi: '14 apr 06:00' };
  // W&V-regels per soort object; voor schepen zijn opex-regels de bedragen (<k>A)
  const GBK = { v: ['hire', 'othr', 'comm', 'voy', ...OPX.map(k => k + 'A')], cc: ['sal', 'soc', 'othp', 'huis', 'ict', 'adv', 'reis', 'ovk'], top: ['oi', 'fi', 'fe', 'fx', 'tax'], afs: ['sch', 'dok'], oa: ['dep'] };
  const lateK = k => (OPX.includes(k) ? k + 'A' : k);
  const objsOf = (uid, ver) => (BIZ.some(b => b.id === uid) ? VES.filter(v => v.biz === uid).map(v => ['v', v.id]) : ENT.some(e => e.id === uid) ? entCC(uid).map(c => ['cc', c.id]) : uid === 'top' ? [['top', 'top']] : uid === 'afs' ? [...VES.map(v => ['afs', v.id]), ...oas(ver).map(x => ['oa', x.id])] : []);
  // Vergelijk de actualmaanden van een versie met het grootboek: { n: aantal vergeleken cellen, rows: [{u, kind, o, k, m, tool, gb, d, note}] } (alleen verschillen)
  function ledger(uid, ver = ACTSRC) {
    const am = amOf(ver), out = { n: 0, rows: [] };
    if (am < 0 || !data[ver]) return out;
    objsOf(uid, ver).forEach(([kind, o]) => {
      const c = kind === 'v' ? calcV(ver, o) : kind === 'cc' ? calcCC(ver, o) : kind === 'afs' ? calcAfs(ver, o) : kind === 'oa' ? calcOa(ver, o) : calcTop(ver);
      GBK[kind].forEach(k => {
        for (let m = 0; m <= am; m++) {
          if ((kind === 'v' || kind === 'afs') && !inFleet(ver, o, m)) continue;
          out.n++;
          const tool = c[k][m];
          const adj = LEDGER.synced ? 0 : LATE.filter(e => e.o === o && lateK(e.k) === k && e.m === m).reduce((s, e) => s + e.d, 0);
          if (Math.abs(adj) > 0.005) out.rows.push({ u: uid, kind, o, k, m, tool, gb: tool + adj, d: adj, note: (LATE.find(e => e.o === o && lateK(e.k) === k && e.m === m) || {}).note || '' });
        }
      });
    });
    return out;
  }
  const inFleet = (ver, vid, m) => { const f = data[ver].fleet[vid]; return !!f && m >= f[0] && m <= f[1]; };
  // Een nagekomen boeking omzetten naar de invoer: [pad, delta]
  function lateIn(e, ver) {
    // schepen: de nagekomen boeking landt op één invoerregel van het template
    const TGT = { crew: 'WAGES', tech: 'MACH', stores: 'CONS', ins: 'INS', mgmt: 'SMFE', oth: 'OOE', othr: 'CTC', voy: 'PORT' };
    if (VES.some(v => v.id === e.o) && TGT[e.k]) return [['v', e.o, TGT[e.k], e.m], e.d];
    if (e.kind === 'top' || e.o === 'top') return [['top', e.k, e.m], e.d];
    return [['ga', e.o, e.k, e.m], e.d];
  }
  // Invoerwaarde zoals het grootboek hem zou geven (voor de aansluiting van een Excel-upload); pad = ['v', vid, regel, m] enz.
  function ledgerIn(ver, path) {
    const get = p => p.reduce((a, k) => (a == null ? a : a[k]), data[ver]);
    let x = get(path);
    if (x == null) x = 0;
    if (LEDGER.synced || amOf(ver) < path[path.length - 1]) return x;
    LATE.forEach(e => { const [p, d] = lateIn(e, ver); if (p.join(':') === path.join(':')) x += d; });
    return x;
  }
  // Actuals opnieuw laden uit het grootboek: nagekomen boekingen naar de bron, daarna alle open forecasts bijwerken
  function reloadAct() {
    if (LEDGER.synced) return 0;
    const D = data[ACTSRC], W = D.bal && D.bal.wc, am = amOf(ACTSRC);
    LATE.forEach(e => {
      const [p, d] = lateIn(e, ACTSRC), last = p[p.length - 1];
      const e0 = W && e.k !== 'fx' ? pl(ACTSRC).ebitda[e.m] : null;
      const arr = p.slice(0, -1).reduce((a, k) => (a[k] == null ? (a[k] = Z()) : a[k]), D);
      arr[last] = (arr[last] || 0) + d;
      // balans (5.5): de tegenboeking van een nagekomen boeking staat open in de actualmaanden vanaf de boekingsmaand. Opbrengsten op
      // Trade receivables, kosten op Trade payables, precies het EBITDA-effect (dus inclusief commissie). De koersherwaardering zit op de kas.
      if (e0 == null) return;
      const dE = pl(ACTSRC).ebitda[e.m] - e0, k = e.k === 'othr' ? 'trrec' : 'trpay', sg = e.k === 'othr' ? 1 : -1;
      for (let m = e.m; m <= am; m++) W[k][m] = (+W[k][m] || 0) + sg * dE;
    });
    VERS.filter(v => v.kind === 'fc' && v.id !== ACTSRC && v.am >= 0 && data[v.id] && v.st === 'open').forEach(v => syncAct(v.id, v.am));
    LEDGER.synced = true;
    LEDGER.act = '14 apr ' + new Date().toTimeString().slice(0, 5); // prototype: vandaag is 14 april
    return LATE.length;
  }

  /* ---------- versies aanmaken en verwijderen ---------- */
  const ACTSRC = 'FC'; // bron van de actuals jan t/m mrt 2027 (vergrendeld, dus altijd de administratie)
  const clone = x => JSON.parse(JSON.stringify(x));
  let NEXT = 1;
  // Actualmaanden van een nieuwe forecast komen uit de administratie, niet uit de versie waarvan gekopieerd is
  function syncAct(id, am) {
    const D = data[id], A = data[ACTSRC];
    const cp = (dst, src) => Object.keys(src).forEach(k => { if (!Array.isArray(src[k])) return; if (!dst[k]) dst[k] = Z(); for (let m = 0; m <= am; m++) dst[k][m] = src[k][m]; });
    VES.forEach(v => { cp(D.v[v.id], A.v[v.id]); D.v[v.id].ov = D.v[v.id].ov || {}; cp(D.v[v.id].ov, (A.v[v.id] || {}).ov || {}); });
    CC.forEach(c => cp(D.ga[c.id], A.ga[c.id]));
    cp(D.top, A.top);
    if (D.cash && A.cash) D.cash.open = A.cash.open; // beginstand kas is bekend uit de administratie
    // afschrijving, dokregels en overige activa: de actualmaanden komen uit de administratie; regels die daar wel en hier niet bestaan komen erbij
    D.afs = D.afs || {}; VES.forEach(v => { D.afs[v.id] = D.afs[v.id] || { sch: Z(), dok: Z() }; cp(D.afs[v.id], A.afs[v.id] || {}); });
    [['dk', ['d', 'c']], ['oa', ['cap', 'dep']]].forEach(([g, ks]) => {
      D[g] = D[g] || {};
      Object.entries(A[g] || {}).forEach(([id, r]) => { if (!r) return; if (!D[g][id]) { D[g][id] = clone(r); ks.forEach(k => { for (let m = am + 1; m < 12; m++) D[g][id][k][m] = 0; }); } else cp(D[g][id], r); });
      Object.entries(D[g]).forEach(([id, r]) => { if (r && !(A[g] || {})[id]) ks.forEach(k => { for (let m = 0; m <= am; m++) r[k][m] = 0; }); });
    });
    // regels die als bedrag gepland worden: het bedrag in de actualmaanden is de uitkomst van de administratie. Plant de bron als bedrag
    // en deze versie met een tarief (salaris per FTE, sociale lasten in %), dan krijgt deze versie het tarief dat dat bedrag precies oplevert.
    CC.forEach(cc => {
      const mt = methOf(id, 'ga', cc.id), ms = methOf(ACTSRC, 'ga', cc.id);
      if (!Object.keys(mt).length && !Object.keys(ms).length) return;
      const c = calcCC(ACTSRC, cc.id), g = D.ga[cc.id];
      [['sal', 'cpf'], ['soc', 'socp']].forEach(([a, r]) => {
        if (mt[a] !== 'amt' && ms[a] !== 'amt') return;
        const k = mt[a] === 'amt' ? a : r;
        if (!g[k]) g[k] = Z();
        for (let m = 0; m <= am; m++) g[k][m] = c[k][m];
      });
    });
    // balans (5.5, balans.js): beginbalans, boekwaarden 1 januari, invoer en standen in de actualmaanden, kas volgens de administratie
    if (window.BT && window.BT.balSync) window.BT.balSync(D, A, am);
  }
  // Budget voor volgend jaar uit een versie van dit jaar: schepen die eind december in de vloot zijn varen het hele jaar,
  // verkochte schepen vallen weg; dokkingen worden opnieuw gepland (leeg). src = de bronversie: de beginbalans is haar
  // berekende eindbalans (balans.js, balNext), de boekwaarden van de overige activa rollen mee (oaNext).
  function nextYear(D, src) {
    VES.forEach(v => {
      const f = D.fleet[v.id], inN = f && f[1] === 11, a = afsOf(D, v.id, -1);
      const dkC = Object.values(D.dk || {}).filter(r => r && r.vid === v.id).reduce((t, r) => t + sum(r.c), 0);
      // boekwaarde bestaande dokkingen 1 januari volgend jaar: wat van de oude over is (0 na een vervangende dokking) + dokkosten − afschrijving nieuwe dokkingen
      const bv = r100((a.stop ? 0 : Math.max(0, a.bv - a.fy.dok)) + dkC - a.fy.nw);
      D.fleet[v.id] = inN ? [0, 11] : null;
      // afschrijving loopt door op het niveau van december; dokkingen van dit jaar worden bestaande dokkingen
      D.afs[v.id] = inN ? { sch: Array(12).fill(r100(a.sch[11] || 0)), dok: Array(12).fill(r100((a.dok[11] || 0) + a.nw[11])), ...(a.bv || dkC ? { bv: Math.max(0, bv) } : {}) } : { sch: Z(), dok: Z() };
    });
    D.dk = {}; D.sale = {}; D.fleet0 = clone(D.fleet);
    const X = window.BT || {};
    if (X.oaNext) X.oaNext(D);
    Object.values(D.oa || {}).forEach(r => { if (r) { r.dep = Array(12).fill(r.dep[11] || 0); r.cap = Z(); } });
    // schepen die het hele jaar varen: lege maanden krijgen de invoer van december; daarna sluiten de dagen weer (geen dokkingen gepland)
    VES.forEach(v => {
      const i = D.v[v.id];
      if (!i || !D.fleet[v.id]) return;
      TIN.forEach(k => { const a = i[k] || (i[k] = Z()); for (let m = 0; m < 12; m++) if (!(+a[m])) a[m] = +a[11] || 0; });
      const rest = m => ['EMPU', 'UNEMP', 'HOT', 'COLD', 'OPL', 'UNPL'].reduce((s, k) => s + (+i[k][m] || 0), 0);
      M12.forEach(m => (i.EMPF[m] = Math.max(0, DIM[m] - rest(m))));
      i.ov = {};
    });
    if (src && X.balNext) X.balNext(D, src);
    return D;
  }
  // o: { naam, kind: 'fc' | 'bu', from, start, deadline, units, jaar, next (budget volgend jaar), pair, lead, ref }
  function addVer(o) {
    let id;
    do { id = 'V' + NEXT++; } while (ver(id) || data[id]);
    const am = o.kind === 'fc' ? LAST : -1, D = clone(data[o.from]);
    D.meth = D.meth || { v: {}, ga: {} };
    if (!D.cash) D.cash = clone(data[ACTSRC].cash);
    if (o.next) nextYear(D, o.from);
    data[id] = D;
    if (am >= 0) syncAct(id, am);
    const v = deco({ id, naam: o.naam, kort: o.naam.replace(/\s*\d{4}$/, '') || o.naam, kind: o.kind, jaar: o.jaar || 2027, am, from: o.from, st: 'open', start: o.start, deadline: o.deadline, units: o.units || null, seed: 0, pair: o.pair || null, lead: !!o.lead, ref: o.ref || null });
    VERS.push(v);
    return v;
  }
  // Gecombineerde ronde: forecast voor de rest van dit jaar plus het budget voor volgend jaar, één status per onderdeel.
  // De forecast leidt (lead); het budget krijgt de forecast als referentie. Geeft [forecast, budget].
  function addPair(o) {
    const f = addVer({ ...o, kind: 'fc', lead: true });
    const b = addVer({ naam: o.budgetNaam, kind: 'bu', from: f.id, start: o.start, deadline: o.deadline, units: o.units, jaar: (o.jaar || 2027) + 1, next: true, pair: f.id, ref: f.id });
    f.pair = b.id;
    return [f, b];
  }
  // Status- en ronde-sleutel: het budget van een gecombineerde ronde volgt de forecast
  const sid = id => { const v = ver(id); return v && v.pair && !v.lead ? v.pair : id; };
  // Uit de opslag: een eerder aangemaakte versie terugzetten
  function restoreVer(meta, D) {
    if (ver(meta.id)) return ver(meta.id);
    D.meth = D.meth || { v: {}, ga: {} };
    D.dk = D.dk || {}; D.afs = D.afs || {}; D.oa = D.oa || {}; D.sale = D.sale || {}; D.vbv = D.vbv || {}; D.fleet0 = D.fleet0 || clone(D.fleet || {});
    data[meta.id] = D;
    const v = deco({ ...meta, seed: 0 });
    VERS.push(v);
    const n = +String(meta.id).replace(/^V/, '');
    if (n >= NEXT) NEXT = n + 1;
    return v;
  }
  function delVer(id) {
    const i = VERS.findIndex(v => v.id === id);
    if (i < 0 || VERS[i].seed) return false;
    VERS.splice(i, 1);
    delete data[id];
    VERS.forEach(v => { if (v.pair === id) v.pair = null; if (v.ref === id) v.ref = null; });
    return true;
  }

  return { MND, DIM, LAST, M12, Z, sum, VERS, vn, ver, kind, amOf, isOpen, isFc, isBu, isAc, short, refOf, KINDN, STN, BIZ, VES, CC, ENT, ccOf, entOf, entCC, ccName, entName, DTYPE, dtype, dterm, docks, dockDays, dockOf, doneM, calcAfs, calcOa, oas, depTot, OPX, data, methOf, calcV, sumV, daysGap, balanceDays, SPECK, FYR, dockCost, TL, TLK, TIN, TOV, TSEC, TSECTOT, TSUB, CO_FEE, spanT, OPXT, calcCC, calcTop, pl, ICK, ICL, cash, hasCash, CASH, addVer, addPair, sid, restoreVer, delVer, ACTSRC, LEDGER, ledger, ledgerIn, reloadAct, GBK, sales, saleRes, vesBv, fleetFor };
})();
