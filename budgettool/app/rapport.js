/* Budgettool-prototype: rapportages en analyses. Alle namen en cijfers zijn verzonnen.
   Schermtekst via L(nl, en); opgeslagen termen (regelnamen, logboek, toelichtingen) via tr().
   Alles volgt de globale context: S.ver (bekeken versie), A.otherVer() (vergelijking) en A.period().
   Voor de presentatiemodule: A.R (zie onderaan). */
'use strict';
(() => {
  const A = window.APP, B = A.B, { MND, LAST, M12, sum, VES, CC, BIZ, OPX } = B;
  const { S, ST, V, ACT, CHGH, H, raw, esc, F, cls, $, PER, I, L, tr, td } = A;
  const MIN = A.MIN;
  // Termen die dit bestand in het logboek of de status vastlegt (opslag in het Nederlands)
  I.add({
    'Heropend door beheerder': 'Reopened by administrator', Herinnering: 'Reminder', 'Herinnering gestuurd': 'Reminder sent',
    Regels: 'Rules', 'Drempel %': 'Threshold %', 'Drempel k USD': 'Threshold k USD', 'Waarschuwing %': 'Warning %',
    'Nieuwe versie (proef)': 'New version (trial)', Alles: 'All', 'jan t/m sep': 'Jan to Sep', 'jan t/m jun': 'Jan to Jun',
    'Toelichting rapport': 'Report comment', 'Toelichting verwijderd': 'Comment removed'
  });
  Object.assign(S, {
    plFlt: 'all', plMode: 'cmp', plOpen: {}, plDelta: '0', kpiFlt: 'all', kpiSort: 'tr:-1', kpiAll: '0', kpiBar: '0', sRank: '0',
    afFlt: 'all', afL: 'all', afD: 'all', afC: '0', afMore: '0', afHeat: '0',
    sc: { rate: 0, util: 0, opex: 0, ga: 0, fx: 1.1 }, trM: 'tr', trCum: '0', logF: {}, bt: 'versies',
    dr: null, trail: [], rNav: null, restoreY: null, drFocus: 0,
    vx: { m: 'tr', r: 'v', c: 'q', q: 'val', v3: '0', biz: 'all', sort: '' }
  });

  /* ---------- hulpjes ---------- */
  const seg = (name, cur, opts, label) => H`<div class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => H`<button data-act="rseg" data-k="${name}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`)}</div>`;
  const bizSeg = (name, cur) => seg(name, cur, [['all', L('Groep', 'Group')], ...BIZ.map(b => [b.id, b.naam])], L('Onderdeel', 'Unit'));
  // Eigen actienamen (r…) zodat andere bestanden ze niet overschrijven
  ACT.rseg = el => { const k = el.dataset.k; if (k.startsWith('vx.')) S.vx[k.slice(3)] = el.dataset.v; else S[k] = el.dataset.v; A.render(true); };
  ACT.seg = ACT.seg || ACT.rseg;
  CHGH.setS = CHGH.setS || (el => { S[el.dataset.k] = el.value; A.render(true); });
  CHGH.rset = el => { const k = el.dataset.k; S[k] = el.value; if (k === 'vid') { S.vidSet = 1; const v = A.ves(el.value); if (v) S.biz = v.biz; } if (k === 'cc') S.ccSet = 1; A.render(true); };
  const fk = x => F.k(x);
  const mk = t => H`<span class="mk ${t}" aria-hidden="true"></span>`;
  const fcMark = idx => (idx.every(m => m <= LAST) ? 'ac' : idx.every(m => m > LAST) ? 'fc' : 'af');
  const perLow = s => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
  const MLN = () => L('mln USD', 'USD m');
  function nice(lo, hi, n = 4) {
    if (hi === lo) hi = lo + 1;
    const r = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(r)), st = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= r);
    return { lo: Math.floor(lo / st) * st, hi: Math.ceil(hi / st) * st, st };
  }
  let pid = 0;
  const hatchDef = () => { const id = 'h' + ++pid; return [id, `<defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" style="fill:var(--card)"/><line x1="0" y1="0" x2="0" y2="5" style="stroke:var(--ink);stroke-width:2.2"/></pattern></defs>`]; };
  const wrap = (s, n = 13) => s.split(' ').reduce((a, w) => { const l = a[a.length - 1]; if (l && (l + ' ' + w).length <= n) a[a.length - 1] = l + ' ' + w; else a.push(w); return a; }, []);
  const cut = (s, n) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s);

  // Versies: bekeken (cur), vergelijking (cmp) en de derde als referentie
  const ALLV = () => B.VERS.map(v => v.id); // FC, BU, PY en zelf aangemaakte versies
  const cmp = () => A.otherVer();
  const third = () => ALLV().find(v => v !== S.ver && v !== A.otherVer());
  const per = () => A.period();
  const vmk = (ver, idx = M12) => (B.isAc(ver) ? 'py' : B.isBu(ver) ? 'bu' : fcMark(idx));
  const sv = id => B.short(id);                                                                       // kort, voor kolomkoppen
  const vw = id => ({ BU: L('budget', 'budget'), PY: L('vorig jaar', 'last year') })[id] || B.short(id); // in zinnen
  const vsW = id => L(`t.o.v. ${vw(id)}`, `vs ${vw(id)}`);
  const dTxt = (d, id) => L(`${F.m(Math.abs(d))} ${d < 0 ? 'onder' : 'boven'} ${vw(id)}`, `${F.m(Math.abs(d))} ${d < 0 ? 'below' : 'above'} ${vw(id)}`);
  const splitOf = ver => (B.isFc(ver) ? LAST : B.isAc(ver) ? 11 : 0);
  // Kostenplaats = entiteit × kostenplaats ('S20-0400'); label "S20 · 0400 ICT" in de gekozen taal
  const ccName = id => B.ccName(id);
  const ENTS = () => B.ENT || [];
  const entLbl = id => B.entName(id);                                                 // "S20 Shipmanagement B.V."
  const entCCs = eid => B.entCC(eid).map(c => c.id);
  const ccEnt = id => (B.ccOf(id) || {}).ent;
  // Kostenplaatsen achter een filter: 'cc:<id>', 'ent:<entiteit>', 'all' of 'grp' (alle); null = geen kostenplaatsfilter
  const ccsOf = f => (f.startsWith('cc:') ? [f.slice(3)] : f.startsWith('ent:') ? entCCs(f.slice(4)) : f === 'all' || f === 'grp' ? CC.map(c => c.id) : null);
  const fname = f => (f === 'all' ? L('Groep', 'Group') : f === 'grp' ? L('Groep (G&A, overig)', 'Group (G&A, other)') : f === 'top' ? L('Overige posten en afschrijvingen', 'Other items and depreciation') : f.startsWith('cc:') ? ccName(f.slice(3)) : f.startsWith('ent:') ? entLbl(f.slice(4)) : A.ves(f) ? A.ves(f).naam : A.bizName(f));
  const ROUTEN = { pl: ['Winst & verlies', 'Profit & loss'], kpi: ["Vloot-KPI's", 'Fleet KPIs'], kas: ['Kasstroom', 'Cash flow'], afwijking: ['Afwijkingen', 'Variances'], verkenner: ['Verkenner', 'Explorer'], schip: ['Scheepsanalyse', 'Vessel analysis'], kostenplaats: ['Kostenplaatsanalyse', 'Cost centre analysis'], scenario: ["Scenario's", 'Scenarios'], trend: ['Trend & nauwkeurigheid', 'Trend & accuracy'] };
  const routeName = r => (ROUTEN[r] ? L(...ROUTEN[r]) : r);

  // Rekenresultaten per tekenbeurt bewaren (de rekenkern rekent elke keer alles door)
  let MEMO = {};
  const memo = (k, f) => (k in MEMO ? MEMO[k] : (MEMO[k] = f()));
  const fresh = () => { MEMO = {}; };
  const CV = (ver, id) => memo('v' + ver + id, () => B.calcV(ver, id));
  const vesOf = f => VES.filter(v => f === 'all' || v.biz === f || v.id === f);
  // Geconsolideerde W&V van B.pl (basis TRX: interne fees geëlimineerd). vex = voyage, port & bunker expenses (voy, zonder C&O fee).
  // Geheugenposten: co = −C&O fee, ic = alle geëlimineerde interne fees (negatief), trg = trading result incl. fees (zoals ingevuld)
  const PL = (ver, f) => memo('p' + ver + f, () => { const p = B.pl(ver, f); return { ...p, co: p.icCO, vex: p.voy }; });
  const CCc = (ver, id) => memo('c' + ver + id, () => B.calcCC(ver, id));
  // Templateregels van één schip, een business of de hele vloot (B.sumV: bedragen opgeteld, verhoudingen uit de totalen)
  const TA = (ver, f) => memo('t' + ver + f, () => (A.ves(f) ? CV(ver, f) : B.sumV(ver, vesOf(f).map(v => v.id))));
  const nz = x => (Number.isFinite(x) ? x : 0);
  // Vlootkengetallen volgens het template over maanden idx: dagen opgeteld, verhoudingen uit de totalen
  // util = EMP ÷ OPD, tce = NR ÷ OPD, opexd = OPEX ÷ OPEX days, rate = CH ÷ EMP (Hire per day), cfte = gemiddeld Crewplan FTE
  const FA = (ver, f, idx) => memo('a' + ver + f + idx.join(','), () => {
    const t = TA(ver, f), s = k => sum(t[k], idx), a = {};
    a.cal = s('CAL'); a.emp = s('EMP'); a.empf = s('EMPF'); a.empu = s('EMPU'); a.op = s('OPD'); a.nod = s('NOD'); a.opxd = s('OPEXD');
    a.dock = s('DD'); a.unpl = s('UNPL') + s('OPL'); a.idle = s('UNEMP') + s('HOT') + s('COLD');
    a.hire = s('CH'); a.net = s('NR'); a.opex = s('OPEX'); a.tr = s('TR'); a.co = s('CO');
    a.util = a.op ? (a.emp / a.op) * 100 : 0; a.tce = a.op ? a.net / a.op : 0; a.opexd = a.opxd ? a.opex / a.opxd : 0; a.rate = a.emp ? a.hire / a.emp : 0;
    a.cfte = s('FTE') / idx.length; a.tpd = a.cal ? a.tr / a.cal : 0;
    return a;
  });
  // Waarde van een templateregel (B.spanT) voor een schip, business of vloot; NaN (noemer 0) wordt 0
  const TV = (ver, k, f, idx) => nz(B.spanT(k, TA(ver, f), idx));
  const inFleet = (ver, vid, idx) => idx.some(m => CV(ver, vid).inF[m]);

  /* ---------- W&V-regels en maatstaven ---------- */
  // Regelnamen: lit = naam uit het vessel-template (Engels in beide talen, nooit via tr()); de rest in de opslagvorm (Nederlands), tonen via tr()
  const OPXL = A.OPXL || { crew: 'Bemanning', tech: 'Technisch onderhoud', stores: 'Stores & smeerolie', ins: 'Verzekeringen', mgmt: 'Management fee', oth: 'Overige opex' };
  const PLR = [
    { k: 'net', l: 'Net revenue excl. IC fees', lit: 1, kids: [['hire', 'Charter hire', 1], ['othr', 'Overige opbrengsten'], ['comm', 'Commissions & brokerage fees external', 1], ['vex', 'Voyage, port & bunker expenses', 1]] },
    { k: 'opex', l: 'Operating expenses excl. fees', lit: 1, kids: OPX.map(k => [k, OPXL[k]]) },
    { k: 'tr', l: 'Trading result excl. fees', lit: 1, t: 1 },
    { k: 'ga', l: 'G&A', g: 1, kids: [['pers', 'Personeelskosten'], ['huis', 'Huisvesting'], ['ict', 'ICT en licenties'], ['adv', 'Advies en audit'], ['reis', 'Reizen'], ['ovk', 'Overige kosten']] },
    { k: 'ebitda', l: 'EBITDA', t: 1, g: 1 },
    { k: 'oi', l: 'Overige bedrijfsopbrengsten', g: 1 },
    { k: 'da', l: 'Afschrijvingen', g: 1 },
    { k: 'ebit', l: 'EBIT', t: 1, g: 1 },
    { k: 'fin', l: 'Financieel resultaat', g: 1, kids: [['fi', 'Financiële baten'], ['fe', 'Rentelasten'], ['fx', 'Koersverschillen']] },
    { k: 'ebt', l: 'Resultaat vóór belasting', t: 1, g: 1 },
    { k: 'tax', l: 'Belastingen', g: 1 },
    { k: 'nr', l: 'Netto resultaat', t: 2, g: 1 }
  ];
  const PLN = {}, LEAFN = {}, PLIT = {};
  PLR.forEach(r => { PLN[r.k] = r.l; if (r.lit) PLIT[r.k] = 1; (r.kids || []).forEach(([k, l, lit]) => { PLN[k] = l; if (lit) PLIT[k] = 1; }); (r.kids || [[r.k, r.l]]).forEach(([k, l]) => (LEAFN[k] = l)); });
  // Geheugenposten bij de consolidatie (niet in de W&V-totalen): de geëlimineerde interne fees en het trading result zoals ingevuld
  const ICL = B.ICL || ['CO', 'INSFEE', 'SMFI', 'ICTFEE'], ICM = ICL.map(k => 'ic' + k);
  Object.assign(PLN, { co: 'C&O fee (internal)', ic: 'Intercompany fees', trg: 'Trading result' });
  ICL.forEach(k => (PLN['ic' + k] = (B.TLK[k] || {}).l || k));
  ['co', 'ic', 'trg', ...ICM].forEach(k => (PLIT[k] = 1));
  const icNote = () => L('Geconsolideerd: zonder de interne fees (C&O fee, insurance management fee, ship management fees internal en ICT support fee); die blijven binnen de groep.', 'Consolidated: without the internal fees (C&O fee, insurance management fee, ship management fees internal and ICT support fee); they stay within the group.');
  const pn = k => (PLIT[k] ? PLN[k] : tr(PLN[k] || k));          // naam van een W&V-regel in de gekozen taal
  const rn = r => (r.lit ? r.l : tr(r.l));                         // naam van een rij {l, lit}
  const PLALL = []; PLR.forEach(r => { PLALL.push({ k: r.k, l: r.l, lit: r.lit, t: r.t, g: r.g, grp: !!r.kids }); (r.kids || []).forEach(([k, l, lit]) => PLALL.push({ k, l, lit: lit || 0, kid: 1, g: r.g })); });
  const VL = ['net', 'hire', 'othr', 'comm', 'co', 'vex', 'opex', ...OPX, 'tr', 'ic', 'trg', ...ICM];   // bestaan per schip
  const GL = ['ga', 'pers', 'huis', 'ict', 'adv', 'reis', 'ovk'];           // bestaan per kostenplaats
  const COMP = ['ebitda', 'ebit', 'ebt', 'nr'];                               // schepen + groep
  // Vlootkengetallen: namen uit het template (Engels in beide talen)
  const KPIM = {
    emp: { l: ['Employed days', 'Employed days'], lvl: 'v', fav: 1, f: x => F.n(x), df: x => F.dn(x), eps: 0.5, u: ['dagen', 'days'] },
    util: { l: ['Utilization', 'Utilization'], lvl: 'v', fav: 1, f: x => F.p(x), df: x => F.dpp(x), eps: 0.05, pct: 1, u: ['%', '%'] },
    rate: { l: ['Hire per day', 'Hire per day'], lvl: 'v', fav: 1, f: x => F.n(x), df: x => F.dn(x), eps: 0.5, u: ['USD per employed day', 'USD per employed day'] },
    tce: { l: ['TCE (per day)', 'TCE (per day)'], lvl: 'v', fav: 1, f: x => F.n(x), df: x => F.dn(x), eps: 0.5, u: ['USD per operational day', 'USD per operational day'] },
    opexd: { l: ['Operating expenses per day', 'Operating expenses per day'], lvl: 'v', fav: -1, f: x => F.n(x), df: x => F.dn(x), eps: 0.5, u: ['USD per OPEX day', 'USD per OPEX day'] },
    cfte: { l: ['Crewplan (FTE, gemiddeld)', 'Crew plan (FTE, average)'], lvl: 'v', fav: 0, f: x => F.n(x, 1), df: x => F.dn(x, 1), eps: 0.05, u: ['FTE aan boord', 'FTE on board'] },
    fte: { l: ['G&A FTE (gemiddeld)', 'G&A FTE (average)'], lvl: 'cc', fav: -1, f: x => F.n(x, 1), df: x => F.dn(x, 1), eps: 0.05, u: ['FTE', 'FTE'] },
    gpf: { l: ['G&A per FTE per maand', 'G&A per FTE per month'], lvl: 'cc', fav: -1, f: x => F.n(x), df: x => F.dn(x), eps: 0.5, u: ['USD', 'USD'] }
  };
  const lvlOf = m => (KPIM[m] ? KPIM[m].lvl : VL.includes(m) ? 'v' : GL.includes(m) ? 'cc' : COMP.includes(m) ? 'both' : 'grp');
  function MM(m) {
    const K = KPIM[m];
    if (K) return { ...K, l: L(...K.l), u: L(...K.u), kpi: 1 };
    return { l: pn(m), lvl: lvlOf(m), fav: 1, f: x => F.k(x), df: x => F.dk(x), eps: 500, u: 'k USD', pl: 1 };
  }
  // Waarde van maatstaf m voor versie ver, filter f ('all' | business | schip | 'grp' | 'top' | 'ent:<entiteit>' | 'cc:<id>'), maanden idx. null = bestaat niet.
  function mv(ver, m, f, idx) {
    const K = KPIM[m], isCC = f.startsWith('cc:') || f.startsWith('ent:');
    if (K && K.lvl === 'v') {
      if (f === 'grp' || f === 'top' || isCC) return null;
      if (A.ves(f) && !inFleet(ver, f, idx)) return null;
      const a = FA(ver, f, idx);
      return a.cal ? a[m] : null;
    }
    if (K) {
      const ids = ccsOf(f);
      if (!ids) return null;
      let fte = 0, tot = 0;
      ids.forEach(id => { const c = CCc(ver, id); fte += sum(c.fte, idx); tot += sum(c.tot, idx); });
      return m === 'fte' ? fte / idx.length : fte ? tot / fte : 0;
    }
    const lv = lvlOf(m);
    if (isCC) { if (lv !== 'cc' && lv !== 'both') return null; return -ccsOf(f).reduce((s, id) => { const c = CCc(ver, id); return s + sum(m === 'ga' || lv === 'both' ? c.tot : c[m], idx); }, 0); }
    if (f === 'top') { const g = PL(ver, 'grp'); return lv === 'grp' ? sum(g[m], idx) : lv === 'both' ? sum(g[m], idx) - sum(g.ga, idx) : null; }
    if (f !== 'all' && f !== 'grp' && (lv === 'cc' || lv === 'grp')) return null;
    if (f === 'grp' && lv === 'v') return null;
    if (A.ves(f) && !inFleet(ver, f, idx)) return null;
    return sum(PL(ver, f)[m], idx);
  }
  const dpct = (a, b, M) => (a == null || b == null || !b || (M && M.pct) ? null : ((a - b) / Math.abs(b)) * 100);

  /* ---------- toelichtingen bij rapportcijfers (ST.CM, sleutel r:…) ---------- */
  const rkey = (m, f, p = per().k) => `r:${KPIM[m] ? 'kpi' : 'pl'}:${m}:${f.replace(':', '')}:${p}`;
  const who = () => (A.USERS[S.role] || {}).naam || '';
  function cmMark(key) {
    const c = ST.CM[key];
    return c && c.t ? H`<span class="cmk" data-tip="${tr(c.t)}\n— ${c.wie}${c.ver ? ` · ${B.vn(c.ver)} ${L('t.o.v.', 'vs')} ${B.vn(c.cmp)}` : ''}" aria-label="${L('Heeft een toelichting', 'Has a comment')}"></span>` : '';
  }
  const cmBtn = (key, lbl) => H`<button class="cmb" data-act="rcm" data-key="${key}" data-lbl="${lbl}" aria-pressed="${!!(ST.CM[key] && ST.CM[key].t)}" aria-label="${L('Toelichting bij', 'Comment on')} ${lbl}" data-tip="${ST.CM[key] && ST.CM[key].t ? tr(ST.CM[key].t) : L('Toelichting toevoegen', 'Add a comment')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg></button>`;
  ACT.rcm = async el => {
    const key = el.dataset.key, lbl = el.dataset.lbl, c = ST.CM[key];
    const fd = await A.ask(L(`Toelichting bij ${lbl}`, `Comment on ${lbl}`), H`<p class="note">${per().l} · ${B.vn(S.ver)} ${L('t.o.v.', 'vs')} ${B.vn(cmp())}. ${L('De toelichting is zichtbaar voor iedereen die dit rapport bekijkt en staat in de lijst met afwijkingen.', 'The comment is visible to everyone who views this report and appears in the list of variances.')}</p><label>${L('Toelichting', 'Comment')}<textarea name="t" maxlength="500">${c ? c.t : ''}</textarea></label><p class="note">${L('Laat leeg om de toelichting te verwijderen.', 'Leave empty to remove the comment.')}</p>`, L('Opslaan', 'Save'));
    if (!fd) return;
    const t = String(fd.get('t') || '').trim();
    if (t) ST.CM[key] = { t, wie: who(), op: A.nowStr(), ver: S.ver, cmp: cmp() }; else delete ST.CM[key];
    A.logEvt({ obj: lbl, regel: 'Toelichting rapport', soort: 'Opmerking', note: t ? t.slice(0, 80) : 'Toelichting verwijderd' });
    A.toast(t ? L('Toelichting opgeslagen', 'Comment saved') : L('Toelichting verwijderd', 'Comment removed'));
    A.changed();
  };

  /* ---------- doorklikken: paneel, kruimelpad en terug ---------- */
  // Groep → business → schip; G&A: groep → entiteit → kostenplaats (G&A wordt per entiteit ingediend)
  function members(m, node) {
    const lv = lvlOf(m);
    const ents = () => ENTS().filter(e => entCCs(e.id).length).map(e => ({ f: 'ent:' + e.id, kind: 'ent', id: e.id, name: entLbl(e.id) }));
    if (node === 'all') {
      if (lv === 'cc') return ents();
      if (lv === 'grp') return [];
      return [...BIZ.map(b => ({ f: b.id, kind: 'biz', name: b.naam })), ...(lv === 'both' ? [{ f: 'grp', kind: 'grp', name: fname('grp') }] : [])];
    }
    if (node === 'grp') return lv === 'both' ? [...ents(), { f: 'top', kind: 'top', name: fname('top') }] : lv === 'cc' ? ents() : [];
    if (node.startsWith('ent:') && (lv === 'cc' || lv === 'both')) return entCCs(node.slice(4)).map(id => ({ f: 'cc:' + id, kind: 'cc', id, name: ccName(id) }));
    if (BIZ.some(b => b.id === node) && lv !== 'cc' && lv !== 'grp') return VES.filter(v => v.biz === node).map(v => ({ f: v.id, kind: 'v', id: v.id, name: v.naam }));
    return [];
  }
  function drOpen(m, f) { S.dr = { m, f0: f || 'all', path: [], y: window.scrollY, route: S.route }; S.drFocus = 1; A.render(true); }
  ACT.rdr = el => drOpen(el.dataset.m, el.dataset.f);
  ACT.rdrv = el => { const [m, f] = el.dataset.v.split('|'); if (m === 'go') { const [, to, k, v] = el.dataset.v.split('|'); go2(to, k, v); } else drOpen(m, f); };
  ACT.rdrin = el => { S.dr.path.push(el.dataset.f); S.drFocus = 1; A.render(true); };
  ACT.rdrup = el => { S.dr.path = S.dr.path.slice(0, +el.dataset.i); S.drFocus = 1; A.render(true); };
  ACT.rdrback = () => { if (S.dr && S.dr.path.length) { S.dr.path.pop(); S.drFocus = 1; A.render(true); } else drClose(); };
  ACT.rdrx = () => drClose();
  function drClose() { const y = S.dr ? S.dr.y : null; S.dr = null; A.render(true); if (y != null) window.scrollTo(0, y); }
  // Naar een ander scherm, met een spoor terug
  function go2(to, k, val) {
    const here = S.route, dr = S.dr ? JSON.parse(JSON.stringify(S.dr)) : null, lab = [routeName(here)];
    if (dr) { lab.push(MM(dr.m).l); if (dr.f0 !== 'all') lab.push(fname(dr.f0)); dr.path.forEach(f => lab.push(fname(f))); }
    else if (here === 'schip' && A.ves(S.vid)) lab.push(A.ves(S.vid).naam);
    else if (here === 'kostenplaats') lab.push(ccName(S.cc));
    S.trail.push({ route: here, to, dr, y: window.scrollY, label: lab.join(' › '), k, prev: k ? S[k] : null });
    if (S.trail.length > 12) S.trail.shift();
    if (k) { S[k] = val; if (k === 'vid') { S.vidSet = 1; const v = A.ves(val); if (v) S.biz = v.biz; } if (k === 'cc') S.ccSet = 1; }
    S.dr = null;
    if (to !== (location.hash || '#start').slice(1)) S.rNav = to;
    A.go(to);
  }
  ACT.rgo = el => go2(el.dataset.to, el.dataset.k, el.dataset.v);
  ACT.rback = () => {
    const t = S.trail.pop(); if (!t) return;
    if (t.k) S[t.k] = t.prev;
    S.dr = t.dr; S.restoreY = t.y;
    if (t.route !== (location.hash || '#start').slice(1)) S.rNav = t.route;
    A.go(t.route);
  };
  // Handmatig naar een ander scherm: spoor en paneel vervallen
  window.addEventListener('hashchange', () => {
    const r = (location.hash || '#start').slice(1);
    if (S.rNav && S.rNav === r) { S.rNav = null; return; }
    S.rNav = null; S.trail.length = 0; S.dr = null;
  });
  function after() {
    if (S.restoreY != null) { const y = S.restoreY; S.restoreY = null; window.scrollTo(0, y); }
    if (S.drFocus) {
      S.drFocus = 0;
      const d = $('#drill');
      if (d) { window.scrollTo(0, Math.max(0, d.getBoundingClientRect().top + window.scrollY - 76)); const h = d.querySelector('h2'); if (h) h.focus({ preventScroll: true }); }
    }
  }
  function crumbs() {
    const t = S.trail[S.trail.length - 1];
    if (!t || t.to !== S.route) return '';
    return H`<nav class="crumbs" aria-label="${L('Kruimelpad', 'Breadcrumb')}"><button class="btn sm" data-act="rback">← ${L('Terug', 'Back')}</button><span>${t.label}</span></nav>`;
  }
  const srcBtns = (kind, id) => (kind === 'v'
    ? H`<button class="btn sm" data-act="rgo" data-to="schip" data-k="vid" data-v="${id}">${L('Analyse', 'Analysis')}</button><button class="btn sm" data-act="rgo" data-to="schepen" data-k="vid" data-v="${id}">${L('Bron', 'Source')}</button>`
    : kind === 'cc' ? H`<button class="btn sm" data-act="rgo" data-to="kostenplaats" data-k="cc" data-v="${id}">${L('Analyse', 'Analysis')}</button><button class="btn sm" data-act="rgo" data-to="ga" data-k="cc" data-v="${id}">${L('Bron', 'Source')}</button>`
      : kind === 'ent' ? H`<button class="btn sm" data-act="rgo" data-to="ga" data-k="cc" data-v="${entCCs(id)[0]}">${L('Bron', 'Source')}</button>`
        : kind === 'top' ? H`<button class="btn sm" data-act="rgo" data-to="overig">${A.routeLabel('overig')}</button><button class="btn sm" data-act="rgo" data-to="afs">${A.routeLabel('afs')}</button>`
          : kind === 'afs' ? H`<button class="btn sm" data-act="rgo" data-to="afs">${L('Bron', 'Source')}: ${A.routeLabel('afs')}</button>`
            : kind === 'ovp' ? H`<button class="btn sm" data-act="rgo" data-to="overig">${L('Bron', 'Source')}: ${A.routeLabel('overig')}</button>` : '');
  const KINDN = { biz: () => 'Business', v: () => L('Schip', 'Vessel'), ent: () => L('Entiteit', 'Entity'), cc: () => L('Kostenplaats', 'Cost centre'), grp: () => 'Business' };
  function drillCard() {
    const d = S.dr;
    if (!d || d.route !== S.route) return '';
    const P = per(), idx = P.idx, cu = S.ver, cm = cmp(), M = MM(d.m), node = d.path.length ? d.path[d.path.length - 1] : d.f0;
    const rowOf = x => {
      const a = mv(cu, d.m, x.f, idx), b = mv(cm, d.m, x.f, idx);
      const ms = idx.length > 1 ? idx.map(m => { const p = mv(cu, d.m, x.f, [m]), q = mv(cm, d.m, x.f, [m]); return p != null && q != null ? p - q : null; }) : [];
      return { ...x, a, b, d: a != null && b != null ? a - b : null, ms };
    };
    const mem = members(d.m, node), rows = mem.map(rowOf).filter(r => (r.a != null && Math.abs(r.a) > 0.5) || (r.b != null && Math.abs(r.b) > 0.5));
    rows.sort((p, q) => (p.d == null ? 1e18 : p.d * M.fav) - (q.d == null ? 1e18 : q.d * M.fav));
    const tot = rowOf({ f: node, name: L('Totaal', 'Total'), kind: 'tot' });
    const val = x => (x == null ? '–' : M.f(x)), dv = x => (x == null ? '–' : M.df(x));
    const cr = [{ l: `${M.l}${d.f0 !== 'all' ? ' · ' + fname(d.f0) : ''}` }, ...d.path.map(f => ({ l: fname(f) }))];
    const crumbH = H`<nav class="crumbs" aria-label="${L('Kruimelpad', 'Breadcrumb')}"><span>${routeName(d.route)}</span>${cr.map((c, i) => (i < cr.length - 1 ? H`<span aria-hidden="true">›</span><button class="lnk" data-act="rdrup" data-i="${i}">${c.l}</button>` : H`<span aria-hidden="true">›</span><b>${c.l}</b>`))}</nav>`;
    const kindL = mem.length ? KINDN[mem[0].kind]() : '';
    const head = H`<thead><tr><th class="tl">${kindL || L('Totaal', 'Total')}</th>${idx.length > 1 ? idx.map(m => H`<th>Δ ${MND[m]}</th>`) : ''}<th>${mk(vmk(cm, idx))}${sv(cm)}</th><th>${mk(vmk(cu, idx))}${sv(cu)}</th><th>Δ</th><th>Δ %</th><th><span class="sr">${L('Acties', 'Actions')}</span></th></tr></thead>`;
    const tr1 = (r, isTot) => {
      const p = M.pct ? null : dpct(r.a, r.b, M);
      const drillable = r.kind === 'biz' || r.kind === 'grp' || r.kind === 'ent';
      const ixs = ix(idx), cx = (q, va, vb, ok, ii = ixs) => (ok ? cxa('mv', d.m, r.f, ii, q, va, vb) : '');
      return H`<tr class="${isTot ? 'tot' : drillable ? 'click' : ''}" ${drillable ? raw(`data-act="rdrin" data-f="${esc(r.f)}"`) : ''}><th scope="row" class="tl">${drillable ? H`<button class="lnk" data-act="rdrin" data-f="${r.f}">${r.name} ›</button>` : r.name}</th>${r.ms.map((x, i) => H`<td class="${x == null ? 'muted' : cls(x * M.fav, M.eps)}"${cx('d', cu, cm, x != null, idx[i])}>${dv(x)}</td>`)}<td${cx('v', cm, cu, r.b != null)}>${val(r.b)}</td><td${cx('v', cu, cm, r.a != null)}><b>${val(r.a)}</b></td><td class="${r.d == null ? '' : cls(r.d * M.fav, M.eps)}"${cx('d', cu, cm, r.d != null)}>${dv(r.d)}</td><td class="${r.d == null ? '' : cls(r.d * M.fav, M.eps)}"${cx('p', cu, cm, p != null)}>${p == null ? '–' : F.dp(p)}</td><td class="acts2">${isTot ? '' : srcBtns(r.kind, r.id)}</td></tr>`;
    };
    const empty = !mem.length;
    const lv = M.lvl;
    return H`<section class="card drill" id="drill" aria-labelledby="drh">
      <div class="figbar"><div>${crumbH}<h2 id="drh" tabindex="-1">${L('Uitsplitsing', 'Breakdown')}: ${M.l}${node !== 'all' ? ' · ' + fname(node) : ''}${A.info('r-drill')}</h2><p class="sub">${P.l} · ${B.vn(cu)} ${L('t.o.v.', 'vs')} ${B.vn(cm)} · ${M.u}${rows.length > 1 ? ' · ' + L('gesorteerd op Δ, ongunstigste eerst', 'sorted by Δ, least favourable first') : ''}</p></div>
      <div class="acts"><button class="btn sm" data-act="rdrback">← ${L('Terug', 'Back')}</button><button class="btn sm" data-act="rdrx">${L('Sluiten', 'Close')}</button></div></div>
      <div class="scroll"><table class="drt">${head}<tbody>${rows.map(r => tr1(r))}${tr1(tot, true)}</tbody></table></div>
      ${empty ? H`<p class="note" style="margin-top:10px">${d.m === 'da' ? L('De afschrijvingen komen uit Afschrijvingen & activa: per schip (schip, bestaande en nieuwe dokkingen) en de overige activa. Klik op een getal voor de opbouw.', 'Depreciation comes from Depreciation & assets: per vessel (vessel, existing and new drydockings) and other assets. Click a number for the build-up.') : lv === 'grp' ? L('Deze post wordt op groepsniveau gepland; verder uitsplitsen kan niet.', 'This item is planned at group level; it cannot be broken down further.') : L('Dit is het laagste niveau.', 'This is the lowest level.')} ${d.m === 'da' ? srcBtns('afs') : lv === 'grp' ? srcBtns('ovp') : ''}</p>` : H`<p class="note" style="margin-top:10px">${L('Klik op een business of entiteit om verder in te zoomen. Bij een schip of kostenplaats opent Analyse de analysepagina en Bron het invoerscherm; met Terug kom je hier weer uit.', 'Click a business or entity to zoom in further. For a vessel or cost centre, Analysis opens the analysis page and Source the input screen; Back brings you here again.')}</p>`}
    </section>`;
  }
  const dl = (m, f, text, name) => H`<button class="dl" data-act="rdr" data-m="${m}" data-f="${f}" aria-label="${L('Uitsplitsing', 'Breakdown')} ${name}: ${text}">${text}</button>`;

  /* ---------- winst & verlies ---------- */
  function plLines(flt) {
    const out = [];
    PLR.forEach(r => {
      if (r.g && flt !== 'all') return;
      out.push({ k: r.k, l: r.l, lit: r.lit, t: r.t, grp: !!r.kids });
      if (r.kids && S.plOpen[r.k]) r.kids.forEach(([k, l, lit]) => out.push({ k, l, lit, kid: 1 }));
    });
    return out;
  }
  const rowCls = r => (r.t === 2 ? 'tot2' : r.t ? 'tot' : r.kid ? 'kid' : '');
  const rowHead = (r, extra) => H`<th scope="row" class="tl">${r.grp ? H`<button class="tgl" data-act="plx" data-k="${r.k}" aria-expanded="${!!S.plOpen[r.k]}">${rn(r)}</button>` : rn(r)}${extra || ''}</th>`;
  ACT.plx = el => { S.plOpen[el.dataset.k] = !S.plOpen[el.dataset.k]; A.render(true); };
  ACT.plall = () => { const open = !PLR.filter(r => r.kids).every(r => S.plOpen[r.k]); PLR.forEach(r => r.kids && (S.plOpen[r.k] = open)); A.render(true); };
  ACT.plcopy = () => A.copyText(S.plTSV || '');
  const tsvN = s => String(s).replace(/−/g, '-');
  // Voetnoot bij de geconsolideerde W&V: hoeveel interne fees er in de periode zijn geëlimineerd
  const icFoot = (ver, flt, idx) => { const x = -sum(PL(ver, flt).ic, idx); return L(`Geconsolideerd op basis van het trading result excl. fees (TRX): de interne fees (C&O fee, insurance management fee, ship management fees internal en ICT support fee) zijn geëlimineerd, ${F.m(x)} in ${B.vn(ver)}. Het trading result zoals de businesses het invullen (incl. fees) staat onder Geheugenpost.`, `Consolidated on trading result excl. fees (TRX): the internal fees (C&O fee, insurance management fee, ship management fees internal and ICT support fee) are eliminated, ${F.m(x)} in ${B.vn(ver)}. The trading result as the businesses enter it (incl. fees) is under Memo.`); };
  V.pl = {
    render() {
      fresh();
      const P = per(), idx = P.idx, cu = S.ver, cm = cmp(), t3 = third();
      const mode = S.plMode, flt = mode === 'biz' ? 'all' : S.plFlt, lines = plLines(flt);
      const v = (ver, k, ix = idx) => mv(ver, k, flt, ix);
      const key = flt === 'all' ? 'nr' : 'tr', kl = flt === 'all' ? L('Netto resultaat', 'Net result') : `${pn('tr')} ${A.bizName(flt)}`;
      const d = v(cu, key) - v(cm, key), pl = perLow(P.l);
      const title = L(`${kl} ${pl} ${F.m(v(cu, key))}, ${dTxt(d, cm)}`, `${kl}, ${pl}: ${F.m(v(cu, key))}, ${dTxt(d, cm)}`);
      const RG = L('Regel', 'Line');
      const tsv = [];
      let table;
      if (mode === 'cmp') {
        const mx = Math.max(1, ...lines.map(r => Math.abs(v(cu, r.k) - v(cm, r.k))));
        tsv.push([RG, B.vn(t3), B.vn(cm), B.vn(cu), `Δ ${sv(cm)}`, `Δ % ${sv(cm)}`, `Δ ${sv(t3)}`].join('\t'));
        const body = lines.map(r => {
          const a3 = v(t3, r.k), b = v(cm, r.k), a = v(cu, r.k), db = a - b, d3 = a - a3, w = (Math.abs(db) / mx) * 100, pct = dpct(a, b);
          const k = rkey(r.k, flt), nm = rn(r);
          tsv.push(tsvN([nm, fk(a3), fk(b), fk(a), F.dk(db), pct == null ? '' : F.dp(pct), F.dk(d3)].join('\t')));
          const cx = (q, va, vb) => cxa('mv', r.k, flt, ix(idx), q, va, vb);
          return H`<tr class="${rowCls(r)}">${rowHead(r, cmMark(k))}<td class="c3 muted"${cx('v', t3, cu)}>${fk(a3)}</td><td${cx('v', cm, cu)}>${fk(b)}</td><td${cx('v', cu, cm)}><b>${fk(a)}</b></td><td class="${cls(db, 500)}">${dl(r.k, flt, F.dk(db), nm)}</td><td class="cdp ${cls(db, 500)}"${pct == null ? '' : cx('p', cu, cm)}>${pct == null ? '–' : F.dp(pct)}</td><td class="cd3 ${cls(d3, 500)}"${cx('d', cu, t3)}>${F.dk(d3)}</td><td class="cbar"><div class="vbar" data-tip="${nm}: ${F.dk(db)}k ${vsW(cm)}"><span>${db < 0 ? raw(`<i style="width:${w}%"></i>`) : ''}</span><span>${db > 0 ? raw(`<i style="width:${w}%"></i>`) : ''}</span></div></td><td class="ccm">${cmBtn(k, nm)}</td></tr>`;
        });
        const kp = ['emp', 'util', 'rate', 'tce', 'opexd', ...(flt === 'all' ? ['fte'] : [])];
        const krow = m => {
          const M = MM(m), a3 = v(t3, m), b = v(cm, m), a = v(cu, m), dd = a - b, de = a - a3, p = dpct(a, b, M);
          tsv.push(tsvN([M.l, M.f(a3), M.f(b), M.f(a), M.df(dd), p == null ? '' : F.dp(p), M.df(de)].join('\t')));
          const cx = (q, va, vb) => cxa('mv', m, flt, ix(idx), q, va, vb);
          return H`<tr><th scope="row" class="tl">${M.l}</th><td class="c3 muted"${cx('v', t3, cu)}>${M.f(a3)}</td><td${cx('v', cm, cu)}>${M.f(b)}</td><td${cx('v', cu, cm)}><b>${M.f(a)}</b></td><td class="${cls(dd * M.fav, M.eps)}">${dl(m, flt, M.df(dd), M.l)}</td><td class="cdp ${cls(dd * M.fav, M.eps)}"${p == null ? '' : cx('p', cu, cm)}>${p == null ? '' : F.dp(p)}</td><td class="cd3 ${cls(de * M.fav, M.eps)}"${cx('d', cu, t3)}>${M.df(de)}</td><td class="cbar"></td><td class="ccm"></td></tr>`;
        };
        table = H`<table class="plt"><thead><tr><th class="tl">k USD</th><th class="c3">${mk(vmk(t3, idx))}${B.vn(t3)}</th><th>${mk(vmk(cm, idx))}${B.vn(cm)}</th><th>${mk(vmk(cu, idx))}${B.vn(cu)}</th><th>Δ ${sv(cm)}</th><th class="cdp">Δ %</th><th class="cd3">Δ ${sv(t3)}</th><th class="cbar"><span class="sr">${L('Afwijking', 'Variance')}</span></th><th class="ccm"><span class="sr">${L('Toelichting', 'Comment')}</span></th></tr></thead><tbody>${body}</tbody>
          <tbody><tr class="g"><th class="tl" colspan="9" style="padding-top:18px;font-size:12px;color:var(--muted)">${L('Geheugenpost: geëlimineerde interne fees', 'Memo: eliminated internal fees')}${A.info('r-ic')}</th></tr>${['ic', 'trg'].map(krow)}</tbody>
          <tbody><tr class="g"><th class="tl" colspan="9" style="padding-top:18px;font-size:12px;color:var(--muted)">${L('Kerncijfers', 'Key figures')}${A.info('r-kern')}</th></tr>${kp.map(krow)}</tbody></table>`;
      } else if (mode === 'mnd') {
        const dlt = S.plDelta === '1';
        tsv.push([RG, ...idx.map(m => MND[m]), P.l].join('\t'));
        table = H`<table class="plt"><thead><tr><th class="tl">k USD${dlt ? ` · Δ ${sv(cm)}` : ''}</th>${idx.map(m => H`<th>${mk(vmk(cu, [m]))}${MND[m]}</th>`)}<th>${P.l}</th><th class="ccm"><span class="sr">${L('Toelichting', 'Comment')}</span></th></tr></thead><tbody>${lines.map(r => {
          const vals = idx.map(m => (dlt ? v(cu, r.k, [m]) - v(cm, r.k, [m]) : v(cu, r.k, [m]))), fy = vals.reduce((s, x) => s + x, 0), k = rkey(r.k, flt), nm = rn(r);
          tsv.push(tsvN([nm, ...vals.map(fk), fk(fy)].join('\t')));
          return H`<tr class="${rowCls(r)}">${rowHead(r, cmMark(k))}${vals.map((x, i) => H`<td class="${dlt ? cls(x, 500) : ''}"${cxa('mv', r.k, flt, idx[i], dlt ? 'd' : 'v', cu, cm)}>${dlt ? F.dk(x) : fk(x)}</td>`)}<td class="${dlt ? cls(fy, 500) : ''}"><b>${dl(r.k, flt, dlt ? F.dk(fy) : fk(fy), nm)}</b></td><td class="ccm">${cmBtn(k, nm)}</td></tr>`;
        })}</tbody></table>`;
      } else {
        const dlt = S.plDelta === '1', cols = [...BIZ.map(b => [b.id, b.naam]), ['grp', L('Groep (G&A, overig)', 'Group (G&A, other)')], ['all', L('Totaal', 'Total')]];
        const cv = (ver, k, id) => sum(PL(ver, id)[k], idx);
        tsv.push([RG, ...cols.map(c => c[1])].join('\t'));
        table = H`<table class="plt"><thead><tr><th class="tl">k USD${dlt ? ` · Δ ${sv(cm)}` : ''}</th>${cols.map(([, l]) => H`<th>${l}</th>`)}</tr></thead><tbody>${lines.map(r => {
          const vals = cols.map(([id]) => (dlt ? cv(cu, r.k, id) - cv(cm, r.k, id) : cv(cu, r.k, id))), nm = rn(r);
          tsv.push(tsvN([nm, ...vals.map(fk)].join('\t')));
          return H`<tr class="${rowCls(r)}">${rowHead(r)}${vals.map((x, i) => H`<td class="${dlt ? cls(x, 500) : ''}">${Math.abs(x) < 500 && i < cols.length - 1 ? raw('<span class="muted">–</span>') : dl(r.k, cols[i][0], dlt ? F.dk(x) : fk(x), `${nm} · ${cols[i][1]}`)}</td>`)}</tr>`;
        })}</tbody></table>`;
      }
      S.plTSV = `${L('Winst & verlies', 'Profit & loss')} · ${P.l} · ${flt === 'all' ? L('Groep', 'Group') : A.bizName(flt)} · ${B.vn(cu)} ${L('t.o.v.', 'vs')} ${B.vn(cm)}\n` + tsv.join('\n');
      const sub = L(`${B.vn(cu)}${B.isFc(cu) ? ' (actuals jan–mrt, forecast apr–dec)' : ''} naast ${B.vn(cm)} en ${B.vn(t3)} · duizenden USD · kosten negatief`, `${B.vn(cu)}${B.isFc(cu) ? ' (actuals Jan–Mar, forecast Apr–Dec)' : ''} alongside ${B.vn(cm)} and ${B.vn(t3)} · thousands of USD · costs negative`);
      return H`<div class="rp"><div class="vh"><div><h1>${title}</h1><p>${sub}</p></div>
          <div class="acts"><button class="btn" data-act="plall">${L('Alles uit- of inklappen', 'Expand or collapse all')}</button><button class="btn" data-act="plcopy">${L('Kopiëren voor Excel', 'Copy for Excel')}</button></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`De kolomkoppen volgen de ${A.term('ibcs', 'IBCS-notatie')}: grijs vlak = vorig jaar, open kader = budget, zwart = actual, gearceerd = forecast. Kleur alleen voor ${A.term('delta', 'afwijkingen')}: blauw is gunstig, rood ongunstig. Klik op een Δ voor de uitsplitsing naar business, schip of kostenplaats en maand; met het tekstballonnetje zet je een toelichting bij een regel. Klik op een ander getal (of ga erheen met Tab en druk op Enter) voor de uitleg: periode en versie, de opbouw en de bron.${A.info('r-cx')}`, H`Column headers follow ${A.term('ibcs', 'IBCS notation')}: grey fill = previous year, outline = budget, black = actual, hatched = forecast. Colour is used only for ${A.term('delta', 'variances')}: blue is favourable, red unfavourable. Click a Δ for the breakdown by business, vessel or cost centre and month; use the speech bubble to add a comment to a line. Click any other number (or move to it with Tab and press Enter) for its explanation: period and version, build-up and source.${A.info('r-cx')}`))}
        <div class="selrow">${seg('plMode', mode, [['cmp', L('Vergelijking', 'Comparison')], ['mnd', L('Per maand', 'By month')], ['biz', L('Per onderdeel', 'By unit')]], L('Weergave', 'View'))}${mode !== 'biz' ? bizSeg('plFlt', S.plFlt) : ''}${mode !== 'cmp' ? seg('plDelta', S.plDelta, [['0', L('Waarden', 'Values')], ['1', `Δ ${sv(cm)}`]], L('Waarden of afwijking', 'Values or variance')) : ''}</div>
        ${drillCard()}
        <section class="card"><div class="figbar"><div><h2>${L('Winst-en-verliesrekening', 'Profit and loss account')} · ${P.l}${A.info('r-pl')}</h2></div></div><div class="scroll">${table}</div></section>
        <p class="note">${flt === 'all' ? L('Groep = alle businesses plus G&A en de posten onder het EBITDA.', 'Group = all businesses plus G&A and the items below EBITDA.') : L('Per business tonen we de W&V tot en met het trading result; G&A en de posten eronder worden op groepsniveau gepland.', 'Per business we show the P&L down to trading result; G&A and the items below it are planned at group level.')} ${icFoot(cu, flt, idx)} ${L('Regelnamen uit het vessel-template blijven Engels.', 'Line names from the vessel template stay in English.')} ${L('Op smalle schermen vallen de kolommen met de derde versie en de balkjes weg; de afwijking blijft staan.', 'On narrow screens the third-version columns and the bars are hidden; the variance stays.')}</p></div>`;
    },
    after
  };

  /* ---------- vloot-KPI's ---------- */
  ACT.kpisort = el => { const [k, d] = S.kpiSort.split(':'); S.kpiSort = el.dataset.k + ':' + (k === el.dataset.k ? -d : el.dataset.k === 'naam' || el.dataset.k === 'biz' ? 1 : -1); A.render(true); };
  // Kleine balk met streepje voor de vergelijking (IBCS: één kleur voor de waarde, streepje = vergelijkingsversie)
  const pc100 = (x, mx) => Math.max(0, Math.min(100, (x / mx) * 100));
  const bul = (a, b, mx, tip) => H`<span class="bul" data-tip="${tip}"><i style="width:${pc100(a || 0, mx)}%"></i>${b != null ? raw(`<b style="left:${pc100(b, mx)}%"></b>`) : ''}</span>`;
  const KB = ['util', 'tce', 'opexd'];                         // kengetallen per business
  // Lange lijsten schepen (Crew Transfer heeft er 30): de bovenste en onderste n, met een rij voor wat ertussen valt
  function topBottom(list, n, all) {
    if (all || list.length <= 2 * n + 4) return { rows: list, gap: 0 };
    return { rows: [...list.slice(0, n), null, ...list.slice(-n)], gap: list.length - 2 * n };
  }
  const gapRow = (gap, cls2) => H`<div class="${cls2}" aria-hidden="true"><span></span><span class="note">${L(`… ${gap} schepen ertussen`, `… ${gap} vessels in between`)}</span></div>`;
  V.kpi = {
    render() {
      fresh();
      const P = per(), idx = P.idx, flt = S.kpiFlt, cu = S.ver, cm = cmp(), ixs = ix(idx);
      const ixF = (k, f, x, q = 'v') => (x == null ? '' : cxa('fa', k, f, ixs, q, cu, cm));
      // per business (en de hele vloot): utilization, TCE (per day), operating expenses per day en trading result
      const bz = [...BIZ.map(b => ({ f: b.id, naam: b.naam })), { f: 'all', naam: L('Totaal vloot', 'Total fleet'), tot: 1 }].map(x => {
        const a = FA(cu, x.f, idx), z = FA(cm, x.f, idx);
        return { ...x, a, z, n: VES.filter(v => (x.f === 'all' || v.biz === x.f) && inFleet(cu, v.id, idx)).length, on: !!a.cal, zon: !!z.cal };
      });
      const bzb = bz.filter(x => !x.tot && x.on);
      const kd = (x, k) => (x.on && x.zon ? x.a[k] - x.z[k] : null);
      const bth = (k, l) => H`<th>${l}${A.info('r-def-' + k)}</th>`;
      const btd = (x, k, f, df) => { const M = MM(k), dd = kd(x, k); return H`<td${ixF(k, x.f, x.on ? 1 : null)}>${x.on ? f(x.a[k]) : '–'}</td><td class="${dd == null ? '' : cls(dd * M.fav, M.eps)}"${ixF(k, x.f, dd, 'd')}>${dd == null ? '–' : df(dd)}</td>`; };
      const brow = x => H`<tr class="${x.tot ? 'tot' : ''} ${flt === x.f ? 'sel' : ''}"><th scope="row" class="tl"><button class="lnk" data-act="rseg" data-k="kpiFlt" data-v="${x.f}" aria-current="${flt === x.f}">${x.naam}</button></th><td>${F.n(x.n)}</td>${btd(x, 'util', v => F.p(v), F.dpp)}${btd(x, 'tce', F.n, F.dn)}${btd(x, 'opexd', F.n, F.dn)}<td${ixF('tr', x.f, 1)}><b>${fk(x.a.tr)}</b></td><td class="${cls(x.a.tr - x.z.tr, 500)}"${ixF('tr', x.f, 1, 'd')}>${F.dk(x.a.tr - x.z.tr)}</td></tr>`;
      const bizTbl = H`<table class="kbt"><thead><tr><th class="tl">Business</th><th>${L('Schepen', 'Vessels')}</th>${bth('util', 'Utilization')}<th>Δ ${sv(cm)}</th>${bth('tce', 'TCE (per day)')}<th>Δ</th>${bth('opexd', 'Operating expenses per day')}<th>Δ</th><th>Trading result k${A.info('r-def-tr')}</th><th>Δ k</th></tr></thead><tbody>${bz.map(brow)}</tbody></table>`;
      // kleine veelvouden: per kengetal een balk per business met de vergelijking als streepje
      const KBL = { util: 'Utilization', tce: 'TCE (per day)', opexd: 'Operating expenses per day' };
      const panel = k => {
        const M = MM(k), mx = Math.max(1, ...bzb.map(x => Math.max(x.a[k], x.zon ? x.z[k] : 0))) * 1.08;
        return H`<div class="kbp"><h3>${KBL[k]}${A.info('r-def-' + k)}</h3><p class="note">${M.u}</p>${bzb.map(x => { const dd = kd(x, k); return H`<div class="kbr"><span>${x.naam}</span>${bul(x.a[k], x.zon ? x.z[k] : null, mx, `${x.naam} · ${KBL[k]}: ${M.f(x.a[k])} · ${sv(cm)} ${x.zon ? M.f(x.z[k]) : '–'}`)}<span class="val">${M.f(x.a[k])}</span><span class="val ${dd == null ? '' : cls(dd * M.fav, M.eps)}">${dd == null ? '–' : M.df(dd)}</span></div>`; })}</div>`;
      };
      const ub = bzb.slice().sort((p, q) => q.a.util - p.a.util)[0];
      const opc = bzb.filter(x => x.zon && x.z.opexd).map(x => ({ x, p: (x.a.opexd / x.z.opexd - 1) * 100 })).sort((p, q) => q.p - p.p)[0];
      const kbT = ub ? L(`${ub.naam} heeft de hoogste utilization (${F.p(ub.a.util)})${opc ? (opc.p > 0.05 ? `; operating expenses per day stijgen het meest bij ${opc.x.naam} (${F.dp(opc.p)})` : '; operating expenses per day dalen bij elke business') : ''}`, `${ub.naam} has the highest utilization (${F.p(ub.a.util)})${opc ? (opc.p > 0.05 ? `; operating expenses per day rise most at ${opc.x.naam} (${F.dp(opc.p)})` : '; operating expenses per day fall at every business') : ''}`) : L('Kengetallen per business', 'KPIs by business');
      const kbTbl = H`<table><thead><tr><th class="tl">Business</th>${KB.map(k => H`<th>${KBL[k]} ${sv(cu)}</th><th>${sv(cm)}</th>`)}</tr></thead><tbody>${bzb.map(x => H`<tr><th class="tl">${x.naam}</th>${KB.map(k => H`<td>${MM(k).f(x.a[k])}</td><td>${x.zon ? MM(k).f(x.z[k]) : '–'}</td>`)}</tr>`)}</tbody></table>`;
      // per schip
      let rows = VES.filter(v => flt === 'all' || v.biz === flt).map(v => {
        const f = FA(cu, v.id, idx), b = FA(cm, v.id, idx), on = !!f.cal;
        return { v, f, b, on, naam: v.naam, biz: v.biz, emp: on ? f.emp : null, util: on ? f.util : null, dutil: on && b.cal ? f.util - b.util : null, rate: on ? f.rate : null, tce: on ? f.tce : null, opexd: on ? f.opexd : null, tpd: on ? f.tpd : null, tr: f.tr, dtr: f.tr - b.tr };
      }).filter(r => r.f.cal || r.b.cal);
      const [sk, sd] = S.kpiSort.split(':');
      const nv = x => (x == null ? -1e15 : x);
      rows.sort((a, b) => (typeof a[sk] === 'string' ? a[sk].localeCompare(b[sk]) : nv(a[sk]) - nv(b[sk])) * +sd);
      const T = FA(cu, flt, idx), TB = FA(cm, flt, idx), on = rows.filter(r => r.on);
      const omx = Math.max(1, ...rows.map(r => Math.max(r.f.opexd, r.b.opexd))) * 1.1;
      const COLS = [['naam', L('Schip', 'Vessel'), 'tl'], ['emp', 'Employed days'], ['util', 'Utilization'], ['dutil', `Δ ${sv(cm)}`], ['rate', 'Hire per day'], ['tce', 'TCE (per day)'], ['opexd', 'Operating expenses per day'], ['tpd', L('Trading result per kalenderdag', 'Trading result per calendar day')], ['tr', 'Trading result k'], ['dtr', `Δ ${sv(cm)} k`]];
      const th = ([k, l, c]) => H`<th class="${c || ''}" aria-sort="${sk === k ? (sd > 0 ? 'ascending' : 'descending') : 'none'}"><button class="sortb" data-act="kpisort" data-k="${k}">${l}${sk === k ? (sd > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
      const n0 = (x, f) => (x == null ? '–' : f(x));
      const fx = (k, f, x, q = 'v') => (x == null ? '' : cxa('fa', k, f, ixs, q, cu, cm));
      const tdr = r => H`<tr class="click" data-act="rgo" data-to="schip" data-k="vid" data-v="${r.v.id}"><th scope="row" class="tl"><button class="lnk" data-act="rgo" data-to="schip" data-k="vid" data-v="${r.v.id}">${r.naam}</button><br><span class="note">${A.bizName(r.biz)}</span></th><td${fx('emp', r.v.id, r.emp)}>${n0(r.emp, F.n)}</td><td${fx('util', r.v.id, r.util)}>${n0(r.util, F.p)}</td><td class="${r.dutil == null ? '' : cls(r.dutil, 0.05)}"${fx('util', r.v.id, r.dutil, 'd')}>${n0(r.dutil, F.dpp)}</td><td${fx('rate', r.v.id, r.rate)}>${n0(r.rate, F.n)}</td><td${fx('tce', r.v.id, r.tce)}>${n0(r.tce, F.n)}</td>
        <td${fx('opexd', r.v.id, r.opexd)}><div class="bulw"><span>${n0(r.opexd, F.n)}</span>${bul(r.f.opexd, r.b.opexd || null, omx, `Operating expenses per day ${sv(cu)} ${F.n(r.f.opexd)} · ${sv(cm)} ${F.n(r.b.opexd)} (${r.b.opexd ? F.dp((r.f.opexd / r.b.opexd - 1) * 100) : '–'})`)}</div></td>
        <td${fx('tpd', r.v.id, r.tpd)}>${n0(r.tpd, F.n)}</td><td${fx('tr', r.v.id, r.tr)}><b>${fk(r.tr)}</b></td><td class="${cls(r.dtr, 500)}"${fx('tr', r.v.id, r.dtr, 'd')}>${F.dk(r.dtr)}</td></tr>`;
      const LIM = 15, many = rows.length > LIM + 5, allR = S.kpiAll === '1', shown = many && !allR ? rows.slice(0, LIM) : rows;
      const tpdMax = Math.max(1, ...on.map(r => Math.max(r.tpd, r.b.cal ? r.b.tpd : 0))), tpdMin = Math.min(0, ...on.map(r => Math.min(r.tpd, r.b.cal ? r.b.tpd : 0)));
      const span = tpdMax - tpdMin || 1, pos = x => ((x - tpdMin) / span) * 100;
      const srt = on.slice().sort((a, b) => b.tpd - a.tpd);
      const tb = topBottom(srt, 8, S.kpiBar === '1');
      const bars = tb.rows.map(r => {
        if (!r) return gapRow(tb.gap, 'hb gap');
        const bt = r.b.cal ? r.b.tpd : null, z = pos(0), p = pos(r.tpd);
        return H`<div class="hb click" data-act="rgo" data-to="schip" data-k="vid" data-v="${r.v.id}" role="button" tabindex="0" data-tip="${r.naam} (${A.bizName(r.biz)}): ${F.n(r.tpd)} ${L('USD per kalenderdag', 'USD per calendar day')}${bt != null ? `\n${B.vn(cm)}: ${F.n(bt)}` : ''}"><span>${r.naam}</span><span style="position:relative;height:18px;border-left:1px solid var(--line)">${raw(`<i style="position:absolute;top:3px;bottom:3px;left:${Math.min(z, p)}%;width:${Math.abs(p - z)}%;background:var(--ink);opacity:.82;border-radius:3px"></i>`)}${bt != null ? raw(`<b style="position:absolute;top:0;bottom:0;width:2px;left:${pos(bt)}%;background:var(--muted)"></b>`) : ''}</span><span class="val">${F.n(r.tpd)}</span></div>`;
      });
      const best = srt[0], worst = srt[srt.length - 1];
      let h1;
      if (flt === 'all') {
        const wb = bzb.filter(x => x.zon).map(x => ({ x, d: x.a.tr - x.z.tr })).sort((p, q) => p.d - q.d)[0];
        h1 = L(`Utilization vloot ${F.p(T.util)} (${F.dpp(T.util - TB.util)} ${vsW(cm)})${wb && wb.d < -5e4 ? `; ${wb.x.naam} blijft het verst achter in trading result (${F.dm(wb.d)})` : ''}`, `Fleet utilization ${F.p(T.util)} (${F.dpp(T.util - TB.util)} ${vsW(cm)})${wb && wb.d < -5e4 ? `; ${wb.x.naam} lags furthest behind on trading result (${F.dm(wb.d)})` : ''}`);
      } else h1 = L(`Utilization ${A.bizName(flt)} ${F.p(T.util)} (${F.dpp(T.util - TB.util)} ${vsW(cm)})${worst ? `; ${worst.naam} verdient het minst per dag` : ''}`, `Utilization ${A.bizName(flt)} ${F.p(T.util)} (${F.dpp(T.util - TB.util)} ${vsW(cm)})${worst ? `; ${worst.naam} earns the least per day` : ''}`);
      const tc = (m, txt, dd) => H`<td class="${dd == null ? '' : cls(dd * MM(m).fav, MM(m).eps)}">${dl(m, flt, txt, MM(m).l)}</td>`;
      const fltN = flt === 'all' ? L('alle businesses', 'all businesses') : A.bizName(flt);
      return H`<div class="rp"><div class="vh"><div><h1>${h1}</h1><p>${P.l} · ${L(`${B.vn(cu)} tegen ${B.vn(cm)} · ${T.cal ? VES.filter(v => (flt === 'all' || v.biz === flt) && inFleet(cu, v.id, idx)).length : 0} schepen in de vloot · klik op een business om te filteren, op een schip voor de analyse`, `${B.vn(cu)} against ${B.vn(cm)} · ${T.cal ? VES.filter(v => (flt === 'all' || v.biz === flt) && inFleet(cu, v.id, idx)).length : 0} vessels in the fleet · click a business to filter, a vessel for its analysis`)}</p></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`Scheepvaartkengetallen volgens het vessel-template, per business en per schip. ${A.term('bezetting', 'Utilization')} = ${A.term('ingezet', 'Employed days')} ÷ ${A.term('operationeel', 'Operational days')}. ${A.term('tce', 'TCE (per day)')} = Net revenue ÷ Operational days. ${A.term('opexdag', 'Operating expenses per day')} = Operating expenses ÷ ${A.term('opexdagen', 'OPEX days')} (operationele plus niet-operationele dagen, dus ook dok). Verhoudingen van een business rekenen we uit de totalen, niet als gemiddelde van de schepen. Het streepje in een balk is de vergelijkingsversie.`, H`Shipping KPIs following the vessel template, by business and by vessel. ${A.term('bezetting', 'Utilization')} = ${A.term('ingezet', 'Employed days')} ÷ ${A.term('operationeel', 'Operational days')}. ${A.term('tce', 'TCE (per day)')} = Net revenue ÷ Operational days. ${A.term('opexdag', 'Operating expenses per day')} = Operating expenses ÷ ${A.term('opexdagen', 'OPEX days')} (operational plus non-operational days, so drydock included). Ratios for a business are calculated from the totals, not as an average of the vessels. The tick in a bar is the comparison version.`))}
        <div class="selrow">${seg('kpiFlt', flt, [['all', L('Alle', 'All')], ...BIZ.map(b => [b.id, b.naam])], 'Business')}</div>
        ${drillCard()}
        <section class="card"><div class="figbar"><div><h2>${L('Kengetallen per business', 'KPIs by business')}${A.info('r-kpibiz')}</h2><p class="sub">${P.l} · ${B.vn(cu)}, Δ ${vsW(cm)} · ${L('Trading result in duizenden USD', 'Trading result in thousands of USD')}</p></div></div><div class="scroll">${bizTbl}</div></section>
        ${A.figure('kpibiz', H`${kbT}${A.info('r-kpibm')}`, L(`Per business: balk = ${B.vn(cu)}, streepje = ${B.vn(cm)}; rechts de waarde en Δ.`, `By business: bar = ${B.vn(cu)}, tick = ${B.vn(cm)}; value and Δ on the right.`), H`<div class="kbm">${KB.map(panel)}</div>`, kbTbl)}
        <section class="card"><div class="figbar"><div><h2>${L(`Kengetallen per schip · ${fltN}`, `KPIs by vessel · ${fltN}`)}${A.info('r-kpitab')}</h2><p class="sub">${many && !allR ? L(`De eerste ${LIM} van ${rows.length} schepen in deze sortering; het totaal telt alle schepen.`, `The first ${LIM} of ${rows.length} vessels in this sort order; the total includes all vessels.`) : L(`${rows.length} schepen`, `${rows.length} vessels`)}</p></div></div><div class="scroll"><table class="kpt"><thead><tr>${COLS.map(th)}</tr></thead><tbody>${shown.map(tdr)}</tbody>
          <tbody><tr class="tot"><th class="tl">${L('Totaal', 'Total')} ${flt === 'all' ? '' : A.bizName(flt)}</th>${tc('emp', F.n(T.emp))}${tc('util', F.p(T.util))}<td class="${cls(T.util - TB.util, 0.05)}"${fx('util', flt, 0, 'd')}>${F.dpp(T.util - TB.util)}</td>${tc('rate', F.n(T.rate))}${tc('tce', F.n(T.tce))}${tc('opexd', F.n(T.opexd))}<td${fx('tpd', flt, 0)}>${F.n(T.tpd)}</td>${tc('tr', fk(T.tr))}<td class="${cls(T.tr - TB.tr, 500)}">${dl('trg', flt, F.dk(T.tr - TB.tr), 'Trading result')}</td></tr></tbody></table></div>
          ${many ? H`<p style="margin-top:10px"><button class="btn sm" data-act="rseg" data-k="kpiAll" data-v="${allR ? '0' : '1'}" aria-expanded="${allR}">${allR ? L(`Toon de eerste ${LIM}`, `Show the first ${LIM}`) : L(`Toon alle ${rows.length} schepen`, `Show all ${rows.length} vessels`)}</button></p>` : ''}</section>
        ${A.figure('kpibar', H`${best && worst ? L(`${best.naam} verdient het meest per kalenderdag, ${worst.naam} het minst`, `${best.naam} earns the most per calendar day, ${worst.naam} the least`) : L('Trading result per kalenderdag', 'Trading result per calendar day')}${A.info('r-kpibar')}`, L(`Trading result per kalenderdag in USD, ${B.vn(cu)}, ${fltN}. Het grijze streepje is ${B.vn(cm)}.${tb.gap ? ` De beste en slechtste 8 van ${srt.length}; de tabelweergave toont alle schepen.` : ''}`, `Trading result per calendar day in USD, ${B.vn(cu)}, ${fltN}. The grey tick is ${B.vn(cm)}.${tb.gap ? ` The best and worst 8 of ${srt.length}; the table view shows every vessel.` : ''}`), H`<div class="hbars">${bars}</div>${tb.gap || S.kpiBar === '1' ? H`<p style="margin-top:8px"><button class="btn sm" data-act="rseg" data-k="kpiBar" data-v="${S.kpiBar === '1' ? '0' : '1'}">${S.kpiBar === '1' ? L('Toon de beste en slechtste 8', 'Show the best and worst 8') : L(`Toon alle ${srt.length} schepen`, `Show all ${srt.length} vessels`)}</button></p>` : ''}`, H`<table><thead><tr><th class="tl">${L('Schip', 'Vessel')}</th><th class="tl">Business</th><th>${sv(cu)}</th><th>${sv(cm)}</th></tr></thead><tbody>${srt.map(r => H`<tr><th class="tl">${r.naam}</th><td class="tl">${A.bizName(r.biz)}</td><td>${F.n(r.tpd)}</td><td>${r.b.cal ? F.n(r.b.tpd) : '–'}</td></tr>`)}</tbody></table>`)}</div>`;
    },
    after
  };

  /* ---------- kasstroom ---------- */
  const KR = [['begin', 'Beginstand', 'Opening balance'], ['ebitda', 'EBITDA', 'EBITDA'], ['dock', 'Dokkingen', 'Drydockings'], ['nb', 'Nieuwbouw', 'Newbuilding'], ['oa', 'Investeringen overige activa', 'Investments in other assets'], ['loan', 'Opname lening', 'Loan drawdown'], ['sale', 'Verkoop schip', 'Vessel sale'], ['int', 'Rente (netto)', 'Interest (net)'], ['rep', 'Aflossing', 'Repayment'], ['tax', 'Belastingen', 'Taxes'], ['net', 'Netto kasstroom', 'Net cash flow', 1], ['end', 'Eindstand', 'Closing balance', 2]];
  // Kasprognose bestaat voor FC1 en budget; staat de context op Actual 2026, dan valt het scherm terug op FC1 tegen budget
  const cashVers = () => { const ok = v => B.hasCash(v), cu = ok(S.ver) ? S.ver : 'FC', c0 = cmp(), cm = ok(c0) && c0 !== cu ? c0 : cu === 'BU' ? 'FC' : 'BU'; return [cu, cm]; };
  const barStyle = (ver, q, hid) => (B.isBu(ver) ? 'fill:var(--card);stroke:var(--ink);stroke-width:1.5' : B.isAc(ver) ? 'fill:var(--py);stroke:var(--py)' : q === 0 && B.isFc(ver) ? 'fill:var(--ink);stroke:var(--ink);stroke-width:1.5' : `fill:url(#${hid});stroke:var(--ink);stroke-width:1.5`);
  V.kas = {
    render() {
      fresh();
      const [cu, cm] = cashVers(), rf = B.cash(cu), rb = B.cash(cm), mn = B.CASH.min;
      const fy = (rows, k) => (k === 'begin' ? rows[0].begin : k === 'end' ? rows[3].end : rows.reduce((s, r) => s + r[k], 0));
      const low = rf.reduce((a, r, i) => (r.end < a.v ? { v: r.end, q: i } : a), { v: Infinity, q: 0 }), lowB = Math.min(...rb.map(r => r.end));
      const de = rf[3].end - rb[3].end, fell = S.ver === 'PY' || cmp() === 'PY';
      const qn = (ver, i) => (B.isFc(ver) ? (i === 0 ? ' (actual)' : '') : '');
      const chartFn = w => {
        const h = 240, pl = 46, pr = 16, pt = 24, pb = 34, pw = w - pl - pr, ph = h - pt - pb;
        const sc = nice(0, Math.max(...rf.map(r => r.end), ...rb.map(r => r.end), mn) * 1.08);
        const y = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph, slot = pw / 4, bw = Math.min(50, slot * 0.3);
        const [hid, defs] = hatchDef();
        let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${esc(L(`Kaspositie per kwartaal, ${B.vn(cu)} tegen ${B.vn(cm)}`, `Cash position per quarter, ${B.vn(cu)} against ${B.vn(cm)}`))}">${defs}`;
        for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${esc(F.n(t / 1e6, 0))}</text>`;
        rf.forEach((r, i) => {
          const cx = pl + slot * (i + 0.5), b = rb[i];
          s += `<rect x="${cx - bw * 0.85}" y="${y(b.end)}" width="${bw}" height="${y(0) - y(b.end)}" style="${barStyle(cm, i, hid)}" rx="2" data-tip="${esc(`Q${i + 1} ${B.vn(cm)}: ${F.m(b.end)}`)}"/>`;
          s += `<rect x="${cx - bw * 0.15}" y="${y(r.end)}" width="${bw}" height="${y(0) - y(r.end)}" style="${barStyle(cu, i, hid)}" rx="2" data-tip="${esc(`Q${i + 1} ${B.vn(cu)}: ${F.m(r.end)}\n${B.vn(cm)}: ${F.m(b.end)} (Δ ${F.dm(r.end - b.end)})`)}"/>`;
          s += `<text class="lab" x="${cx + bw * 0.35}" y="${Math.min(y(r.end), y(b.end)) - 6}" text-anchor="middle">${esc(F.n(r.end / 1e6, 1))}</text>`;
          s += `<text x="${cx}" y="${h - 12}" text-anchor="middle">Q${i + 1}${qn(cu, i)}</text>`;
        });
        s += `<line class="axis" x1="${pl}" x2="${w - pr}" y1="${y(0)}" y2="${y(0)}"/>`;
        s += `<line x1="${pl}" x2="${w - pr}" y1="${y(mn)}" y2="${y(mn)}" style="stroke:var(--bad);stroke-width:1.5;stroke-dasharray:5 4"/><text x="${w - pr}" y="${y(mn) - 6}" text-anchor="end" style="fill:var(--bad)">${esc(L('Convenant', 'Covenant'))}</text>`;
        return s + '</svg>';
      };
      const qmk = i => (B.isFc(cu) ? (i === 0 ? 'ac' : 'fc') : vmk(cu));
      const tbl = H`<table><thead><tr><th class="tl">k USD</th>${rf.map((r, i) => H`<th>${mk(qmk(i))}Q${i + 1}</th>`)}<th>${mk(vmk(cu))}${sv(cu)} ${L('jaar', 'year')}</th><th>${mk(vmk(cm))}${sv(cm)} ${L('jaar', 'year')}</th><th>Δ</th></tr></thead><tbody>${KR.map(([k, ln, le, t]) => { const f = fy(rf, k), b = fy(rb, k), cx = c => cxa('kas', k, c, cu, cm); return H`<tr class="${t === 2 ? 'tot2' : t ? 'tot' : ''}"><th class="tl" scope="row">${L(ln, le)}</th>${rf.map((r, i) => H`<td${cx('q' + i)}>${fk(r[k])}</td>`)}<td${cx('fy')}><b>${fk(f)}</b></td><td${cx('fyb')}>${fk(b)}</td><td class="${cls(f - b, 500)}"${cx('d')}>${F.dk(f - b)}</td></tr>`; })}</tbody></table>`;
      const h1 = L(`Kas eind 2027 ${F.m(rf[3].end)}, ${F.m(Math.abs(de))} ${de < 0 ? 'lager' : 'hoger'} dan ${vw(cm)}; laagste stand ${F.m(low.v)} in Q${low.q + 1}`, `Cash at end of 2027 ${F.m(rf[3].end)}, ${F.m(Math.abs(de))} ${de < 0 ? 'lower' : 'higher'} than ${vw(cm)}; lowest balance ${F.m(low.v)} in Q${low.q + 1}`);
      const below = rf.some(r => r.end < mn);
      return H`<div class="rp"><div class="vh"><div><h1>${h1}</h1><p>${L(`${B.vn(cu)} tegen ${B.vn(cm)} · kwartaalprognose vanuit EBITDA, dokkingen, investeringen en financiering · convenant minimum ${F.m(mn)}`, `${B.vn(cu)} against ${B.vn(cm)} · quarterly forecast from EBITDA, drydockings, capex and financing · covenant minimum ${F.m(mn)}`)}</p></div></div>
        ${fell ? H`<p class="uitleg">${L('Voor Actual 2026 is in het prototype geen kasprognose beschikbaar; dit scherm toont daarom FC1 2027 tegen Budget 2027.', 'The prototype has no cash forecast for Actual 2026; this screen therefore shows FC1 2027 against Budget 2027.')}</p>` : ''}
        ${A.uitleg(L(H`Indirecte kasprognose per kwartaal. De EBITDA komt uit de W&V, de ${A.term('dokking', 'dokkingen')} uit Dokkingen, nieuwbouw, lening, verkoop en de investeringen in ${A.term('overigeactiva', 'overige activa')} uit Afschrijvingen & activa, rente en belastingen uit Overige posten. Afschrijvingen kosten geen kas en staan hier dus niet. De kasstroom staat altijd per kwartaal over het hele jaar, los van de gekozen periode. De rode lijn is het ${A.term('convenant', 'convenant')}.`, H`Indirect cash forecast per quarter. EBITDA comes from the P&L, ${A.term('dokking', 'drydockings')} from Drydockings, newbuilding, loan, sale and the investments in ${A.term('overigeactiva', 'other assets')} from Depreciation & assets, interest and taxes from Other items. Depreciation is not a cash item, so it does not appear here. Cash flow is always shown per quarter for the full year, regardless of the selected period. The red line is the ${A.term('convenant', 'covenant')}.`))}
        <div class="kpis">
          ${A.kpi(H`${L('Kas eind 2027', 'Cash at end of 2027')}${A.info('r-kas-end')}`, F.n(rf[3].end / 1e6, 1), MLN(), `${F.dm(de)} ${vsW(cm)}`, cls(de, 5e4))}
          ${A.kpi(H`${L('Laagste kwartaalstand', 'Lowest quarter-end balance')}${A.info('r-kas-low')}`, F.n(low.v / 1e6, 1), MLN(), L(`Q${low.q + 1} · ${F.m(Math.abs(low.v - mn))} ${low.v < mn ? 'onder' : 'boven'} convenant`, `Q${low.q + 1} · ${F.m(Math.abs(low.v - mn))} ${low.v < mn ? 'below' : 'above'} covenant`), low.v - mn < 2e6 ? 'neg' : '')}
          ${A.kpi(H`${L('Netto kasstroom', 'Net cash flow')}${A.info('r-kas-net')}`, F.n((rf[3].end - rf[0].begin) / 1e6, 1), MLN(), `${sv(cm)} ${F.m(rb[3].end - rb[0].begin)}`, '')}
          ${A.kpi(H`${L('Dokkingen', 'Drydockings')}${A.info('r-kas-dock')}`, F.n(-fy(rf, 'dock') / 1e6, 1), MLN(), `${F.dm(fy(rf, 'dock') - fy(rb, 'dock'))} ${vsW(cm)}`, cls(fy(rf, 'dock') - fy(rb, 'dock'), 5e4))}
        </div>
        ${A.figure('kas', H`${below ? L('De kas zakt in minstens één kwartaal onder het convenant', 'Cash falls below the covenant in at least one quarter') : L(`De kas blijft elk kwartaal boven het convenant; de krapste stand is Q${low.q + 1}`, `Cash stays above the covenant every quarter; the tightest point is Q${low.q + 1}`)}${A.info('r-kas-chart')}`, L(`Eindstand per kwartaal in mln USD. Links ${B.vn(cm)}, rechts ${B.vn(cu)}. Open kader = budget, zwart = actual, gearceerd = forecast. Rode stippellijn = convenant minimum.`, `Closing balance per quarter in USD m. Left ${B.vn(cm)}, right ${B.vn(cu)}. Outline = budget, black = actual, hatched = forecast. Red dashed line = covenant minimum.`), A.chart(chartFn), tbl)}
        <section class="card"><h2>${L('Kasstroomoverzicht', 'Cash flow statement')}</h2><p class="sub">${L(`Duizenden USD · ${B.isFc(cu) ? 'Q1 = actual, Q2–Q4 = forecast · ' : ''}laagste stand ${B.vn(cm)} ${F.m(lowB)}`, `Thousands of USD · ${B.isFc(cu) ? 'Q1 = actual, Q2–Q4 = forecast · ' : ''}lowest balance ${B.vn(cm)} ${F.m(lowB)}`)}</p><div class="scroll">${tbl}</div></section></div>`;
    },
    after
  };

  /* ---------- brug tussen twee versies ---------- */
  // Van versie `from` naar versie `to`; stappen: vlootwijzigingen per schip, dokkingen, volume, tarief, overig, opex (+ G&A en onder EBITDA voor de groep)
  function bridge(from = cmp(), to = S.ver, flt = 'all', idx = per().idx) {
    let vol = 0, rate = 0, oth = 0, dock = 0, opx = 0;
    const fleet = [];
    VES.filter(v => flt === 'all' || v.biz === flt).forEach(v => {
      const t = B.calcV(to, v.id), f = B.calcV(from, v.id);
      let fl = 0, fm = 0;
      idx.forEach(m => {
        const it = t.inF[m], iF = f.inF[m];
        if (it && iF) {
          const rb = f.rate[m] || t.rate[m], dd = t.dock[m] - f.dock[m];
          const dk = -dd * rb, vl = (t.emp[m] - f.emp[m] + dd) * rb;
          dock += dk; vol += vl; rate += (t.hire[m] - f.hire[m]) - dk - vl;
          oth += (t.othr[m] - t.comm[m] - t.voy[m] + t.CO[m]) - (f.othr[m] - f.comm[m] - f.voy[m] + f.CO[m]); // zonder C&O fee (geconsolideerd)
          opx += -(t.OPEXX[m] - f.OPEXX[m]);                                                                 // zonder interne fees
        } else if (it || iF) { fl += (it ? t.TRX[m] : 0) - (iF ? f.TRX[m] : 0); fm += (it ? 1 : 0) - (iF ? 1 : 0); }
      });
      if (Math.abs(fl) >= 1 || fm) fleet.push({ v, val: fl, fm });
    });
    const pf = B.pl(to, flt), pb = B.pl(from, flt), d = k => sum(pf[k], idx) - sum(pb[k], idx);
    const k0 = flt === 'all' ? 'nr' : 'tr', rsn = flt === 'all' ? L('netto resultaat', 'net result') : 'trading result excl. fees';
    const steps = [{ l: `${B.vn(from)}: ${rsn}`, m: B.vn(from), sh: sv(from), v: sum(pb[k0], idx), type: 'start', ver: from }];
    fleet.forEach(x => {
      const nb = !!x.v.nieuw, lab = nb ? L(`Nieuwbouw ${x.v.naam}`, `Newbuild ${x.v.naam}`) : L(`Verkoop ${x.v.naam}`, `Sale ${x.v.naam}`);
      steps.push({ l: lab, m: lab, sh: x.v.naam.slice(0, 6), v: x.val, kind: 'fleet', vid: x.v.id, kort: [lab.toLowerCase(), lab.toLowerCase()].map(s => s.replace(x.v.naam.toLowerCase(), x.v.naam)), tip: L(`${Math.abs(x.fm)} ${Math.abs(x.fm) === 1 ? 'maand' : 'maanden'} ${x.fm > 0 ? 'langer' : 'korter'} in de vloot dan in ${B.vn(from)}; trading result van die maanden`, `${Math.abs(x.fm)} ${Math.abs(x.fm) === 1 ? 'month' : 'months'} ${x.fm > 0 ? 'longer' : 'shorter'} in the fleet than in ${B.vn(from)}; trading result of those months`), act: `go|schip|vid|${x.v.id}` });
    });
    if (Math.abs(dock) >= 1) steps.push({ l: L('Dokkingen (minder employed days)', 'Drydockings (fewer employed days)'), m: L('Dokkingen', 'Drydockings'), sh: L('Dok', 'Dock'), v: dock, kort: L(['meer dokdagen', 'minder dokdagen'], ['more drydock days', 'fewer drydock days']), tip: L(`Verschil in planned non-operational drydock days × hire per day ${B.vn(from)}`, `Difference in planned non-operational drydock days × hire per day ${B.vn(from)}`), act: 'go|dokken||' });
    steps.push(
      { l: 'Volume (employed days)', m: 'Volume', sh: 'Vol.', v: vol, kort: L(['minder employed days', 'meer employed days'], ['fewer employed days', 'more employed days']), tip: L(`Verschil in employed days (zonder dok) × hire per day ${B.vn(from)}`, `Difference in employed days (excluding drydock) × hire per day ${B.vn(from)}`), act: `emp|${flt}` },
      { l: 'Hire per day', m: 'Hire per day', sh: 'Hire', v: rate, kort: L(['lagere hire per day', 'hogere hire per day'], ['lower hire per day', 'higher hire per day']), tip: L(`Employed days ${B.vn(to)} × verschil in hire per day (inclusief vaste bedragen voor charter hire)`, `Employed days ${B.vn(to)} × difference in hire per day (including fixed amounts for charter hire)`), act: `rate|${flt}` },
      { l: L('Overige omzet en voyage related expenses', 'Other revenue and voyage related expenses'), m: L('Overig', 'Other'), sh: L('Overig', 'Other'), v: oth, kort: L(['overige omzet en voyage related expenses', 'overige omzet en voyage related expenses'], ['other revenue and voyage related expenses', 'other revenue and voyage related expenses']), tip: L('Overige opbrengsten − commissions − voyage, port & bunker expenses (zonder C&O fee, geconsolideerd)', 'Other revenue − commissions − voyage, port & bunker expenses (without the C&O fee, consolidated)'), act: `net|${flt}` },
      { l: 'Operating expenses excl. fees', m: 'Operating expenses', sh: 'Opex', v: opx, kort: L(['hogere operating expenses', 'lagere operating expenses'], ['higher operating expenses', 'lower operating expenses']), tip: L('Operating expenses in de maanden dat het schip in beide versies in de vloot is', 'Operating expenses in the months the vessel is in the fleet in both versions'), act: `opex|${flt}` }
    );
    if (flt === 'all') steps.push({ l: 'G&A', m: 'G&A', sh: 'G&A', v: d('ga'), kort: L(['hogere G&A', 'lagere G&A'], ['higher G&A', 'lower G&A']), tip: L('Kantoorkosten', 'Office costs'), act: 'ga|all' }, { l: L('Onder EBITDA', 'Below EBITDA'), m: L('Onder EBITDA', 'Below EBITDA'), sh: L('Onder', 'Below'), v: d('nr') - d('ebitda'), kort: L(['posten onder het EBITDA', 'posten onder het EBITDA'], ['items below EBITDA', 'items below EBITDA']), tip: L('Overige bedrijfsopbrengsten (o.a. boekwinst), afschrijving, rente, koers en belasting', 'Other operating income (incl. book gains), depreciation, interest, FX and tax'), act: 'go|overig||' });
    steps.push({ l: `${B.vn(to)}: ${rsn}`, m: B.vn(to), sh: sv(to), v: sum(pf[k0], idx), type: 'end', ver: to });
    steps.idx = idx;
    return steps;
  }
  const verStyle = (ver, idx, hid) => (B.isBu(ver) ? 'fill:var(--card);stroke:var(--ink);stroke-width:1.5' : B.isAc(ver) ? 'fill:var(--py);stroke:var(--py);stroke-width:1.5' : idx.every(m => m <= LAST) ? 'fill:var(--ink);stroke:var(--ink);stroke-width:1.5' : `fill:url(#${hid});stroke:var(--ink);stroke-width:1.5`);
  // Watervaldiagram: staand op brede schermen, liggend als de kolommen te smal worden (mobiel, 720 px)
  function waterfall(steps, o = {}) {
    const idx = steps.idx || M12;
    return w => {
      const n = steps.length;
      let run = 0;
      const bars = steps.map(s => { let a, b; if (s.type) { a = 0; b = s.v; run = s.v; } else { a = run; b = run + s.v; run = b; } return { ...s, a, b }; });
      const sc = nice(Math.min(0, ...bars.map(x => Math.min(x.a, x.b))), Math.max(...bars.map(x => Math.max(x.a, x.b))));
      const [hid, defs] = hatchDef();
      const st = x => (x.type ? verStyle(x.ver, idx, hid) : `fill:${x.v >= 0 ? 'var(--good)' : 'var(--bad)'}`);
      const tipOf = x => `${x.l}: ${x.type ? F.m(x.v) : F.dk(x.v) + 'k'}${x.tip ? '\n' + x.tip : ''}${x.act && !o.noAct ? '\n' + L('Klik voor details', 'Click for details') : ''}`;
      const actA = x => (x.act && !o.noAct ? ` data-act="rdrv" data-v="${esc(x.act)}" style="cursor:pointer"` : '');
      const lab = x => (x.type ? F.n(x.v / 1e6, 1) : F.dk(x.v));
      const aria = esc(L(`Brug van ${B.vn(steps[0].ver)} naar ${B.vn(steps[n - 1].ver)}`, `Bridge from ${B.vn(steps[0].ver)} to ${B.vn(steps[n - 1].ver)}`));
      if (w / n < 64) {
        const rh = 30, pt = 6, lw = Math.min(170, Math.round(w * 0.36)), pl = lw + 10, pr = 62, pw = w - pl - pr, h = pt + n * rh + 26;
        const x = v => pl + ((v - sc.lo) / (sc.hi - sc.lo)) * pw;
        let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${aria}">${defs}`;
        for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${x(t)}" x2="${x(t)}" y1="${pt}" y2="${h - 22}"/><text x="${x(t)}" y="${h - 6}" text-anchor="middle">${esc(F.n(t / 1e6, 0))}</text>`;
        bars.forEach((b, i) => {
          const y0 = pt + i * rh, x0 = x(Math.min(b.a, b.b)), ww = Math.max(1.5, Math.abs(x(b.a) - x(b.b)));
          s += `<text x="${lw}" y="${y0 + rh / 2 + 4}" text-anchor="end"${b.type ? ' class="lab"' : ''}>${esc(cut(b.m || b.l, Math.floor(lw / 6.6)))}</text>`;
          s += `<rect x="${x0}" y="${y0 + 6}" width="${ww}" height="${rh - 12}" rx="2" style="${st(b)}"${actA(b)} data-tip="${esc(tipOf(b))}"/>`;
          s += `<text class="lab" x="${w - 2}" y="${y0 + rh / 2 + 4}" text-anchor="end" style="${b.type ? '' : `fill:${b.v >= 0 ? 'var(--good)' : 'var(--bad)'}`}">${esc(lab(b))}</text>`;
          if (i < n - 1) s += `<line x1="${x(b.b)}" x2="${x(b.b)}" y1="${y0 + rh - 6}" y2="${y0 + rh + 6}" style="stroke:var(--muted);stroke-dasharray:2 2"/>`;
        });
        s += `<line class="axis" x1="${x(0)}" x2="${x(0)}" y1="${pt}" y2="${h - 22}"/>`;
        return s + '</svg>';
      }
      const h = 290, pl = 54, pr = 10, pt = 26, pb = 58, pw = w - pl - pr, ph = h - pt - pb;
      const y = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph, slot = pw / n, bw = Math.min(70, slot * 0.62);
      let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${aria}">${defs}`;
      for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${esc(F.n(t / 1e6, 1))}</text>`;
      bars.forEach((x, i) => {
        const cx = pl + slot * (i + 0.5), top = y(Math.max(x.a, x.b)), hh = Math.max(1, Math.abs(y(x.a) - y(x.b)));
        s += `<rect x="${cx - bw / 2}" y="${top}" width="${bw}" height="${hh}" rx="3" style="${st(x)}"${actA(x)} data-tip="${esc(tipOf(x))}"/>`;
        const ly = x.type || x.v >= 0 ? top - 6 : top + hh + 14;
        s += `<text class="lab" x="${cx}" y="${ly}" text-anchor="middle">${esc(lab(x))}</text>`;
        if (i < n - 1) s += `<line x1="${cx + bw / 2}" x2="${pl + slot * (i + 1.5) - bw / 2}" y1="${y(x.b)}" y2="${y(x.b)}" style="stroke:var(--muted);stroke-dasharray:2 3"/>`;
        if (slot < 80) s += `<text x="${cx}" y="${h - pb + 18}" text-anchor="middle" style="font-size:11px">${esc(x.sh || x.l)}</text>`;
        else wrap(x.l, Math.max(8, Math.floor(slot / 7))).slice(0, 3).forEach((ln, j) => (s += `<text x="${cx}" y="${h - pb + 18 + j * 14}" text-anchor="middle">${esc(ln)}</text>`));
      });
      s += `<line class="axis" x1="${pl}" x2="${w - pr}" y1="${y(0)}" y2="${y(0)}"/>`;
      return s + '</svg>';
    };
  }
  const bridgeTitle = (steps, flt) => {
    const from = steps[0].ver, tot = steps[steps.length - 1].v - steps[0].v, mid = steps.filter(s => !s.type), main = mid.filter(s => s.v * tot > 0).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 2);
    const why = main.map(s => s.kort[s.v < 0 ? 0 : 1]).join(L(' en ', ' and '));
    const nm = flt === 'all' ? L('Netto resultaat', 'Net result') : `${pn('tr')} ${A.bizName(flt)}`;
    return L(`${nm} ${F.m(Math.abs(tot))} ${tot < 0 ? 'onder' : 'boven'} ${vw(from)}${why ? ', vooral door ' + why : ''}`, `${nm} ${F.m(Math.abs(tot))} ${tot < 0 ? 'below' : 'above'} ${vw(from)}${why ? ', mainly due to ' + why : ''}`);
  };

  /* ---------- afwijkingen ---------- */
  // Alle materiële afwijkingen: W&V-regels × groep, business, schip en kostenplaats
  function variances(idx, flt) {
    const out = [], cu = S.ver, cm = cmp();
    const add = (lvl, f, k, name, sub, uid, kind, id) => {
      const a = mv(cu, k, f, idx), b = mv(cm, k, f, idx);
      if (a == null || b == null) return;
      const d = a - b, key = rkey(k, f), mat = A.material(d, b);
      // Onder de drempel alleen tonen als er een rapporttoelichting bij staat
      if (!mat && !(ST.CM[key] && ST.CM[key].t)) return;
      out.push({ lvl, f, k, name, sub, a, b, d, p: dpct(a, b), key, uid, kind, id, mat });
    };
    const vl = PLALL.filter(r => VL.includes(r.k)), gl = PLALL.filter(r => GL.includes(r.k));
    if (flt === 'all') PLALL.forEach(r => add('grp', 'all', r.k, rn(r), L('Groep', 'Group'), null, 'grp'));
    BIZ.filter(b => flt === 'all' || b.id === flt).forEach(b => vl.forEach(r => add('biz', b.id, r.k, `${b.naam} · ${rn(r)}`, 'Business', b.id, 'biz')));
    VES.filter(v => flt === 'all' || v.biz === flt).forEach(v => vl.forEach(r => add('v', v.id, r.k, `${v.naam} · ${rn(r)}`, `${L('Schip', 'Vessel')} · ${A.bizName(v.biz)}`, v.biz, 'v', v.id)));
    if (flt === 'all') ENTS().forEach(e => gl.forEach(r => add('ent', 'ent:' + e.id, r.k, `${entLbl(e.id)} · ${rn(r)}`, L('Entiteit', 'Entity'), e.id, 'ent', e.id)));
    if (flt === 'all') CC.forEach(c => gl.forEach(r => add('cc', 'cc:' + c.id, r.k, `${ccName(c.id)} · ${rn(r)}`, `${L('Kostenplaats', 'Cost centre')} · ${L('budgethouder', 'budget holder')} ${A.CCW[c.id] || '–'}`, c.ent, 'cc', c.id)));
    return out;
  }
  const LVLN = () => ({ grp: L('Groep', 'Group'), biz: 'Business', v: L('Schip', 'Vessel'), ent: L('Entiteit', 'Entity'), cc: L('Kostenplaats', 'Cost centre') });
  function varList(idx, flt) {
    const all = variances(idx, flt), cu = S.ver, cm = cmp();
    let xs = all.filter(x => (S.afL === 'all' || x.lvl === S.afL) && (S.afD === 'all' || (S.afD === 'neg' ? x.d < 0 : x.d > 0)) && (S.afC !== '1' || !(ST.CM[x.key] && ST.CM[x.key].t)));
    xs.sort((a, b) => (S.afD === 'pos' ? b.d - a.d : a.d - b.d));
    const n = xs.length, show = S.afMore === '1' ? xs : xs.slice(0, 20), lvN = LVLN(), nMat = all.filter(x => x.mat).length, nLow = all.length - nMat;
    const ctb = x => { // toelichting van de invuller bij het trading result of de G&A
      const k = x.kind === 'v' && x.k === 'tr' ? 'v:' + x.id : x.kind === 'cc' && x.k === 'ga' ? 'cc:' + x.id : null;
      return k && ST.CM[k] && ST.CM[k].t ? ST.CM[k] : null;
    };
    const det = x => (x.kind === 'v' ? H`<button class="btn sm" data-act="rgo" data-to="schip" data-k="vid" data-v="${x.id}">${L('Analyse', 'Analysis')}</button>` : x.kind === 'cc' ? H`<button class="btn sm" data-act="rgo" data-to="kostenplaats" data-k="cc" data-v="${x.id}">${L('Analyse', 'Analysis')}</button>` : H`<button class="btn sm" data-act="rdr" data-m="${x.k}" data-f="${x.f}">${L('Uitsplitsen', 'Break down')}</button>`);
    const li = x => {
      const rc = ST.CM[x.key] && ST.CM[x.key].t ? ST.CM[x.key] : null, ic = ctb(x), w = x.uid ? A.W(x.uid) : null;
      return H`<li><span class="ic ${rc || ic ? (x.d < 0 ? 'err' : 'blue') : 'warn'}" aria-hidden="true">${x.d < 0 ? MIN : '+'}</span><div class="grow"><b>${x.name} <span class="${cls(x.d, 500)}">${F.dk(x.d)}k</span>${x.p != null ? H` <span class="note">(${F.dp(x.p)})</span>` : ''}</b><span class="note">${x.sub} · ${sv(cm)} ${fk(x.b)} → ${sv(cu)} ${fk(x.a)}${x.mat ? '' : L(' · onder de drempel', ' · below threshold')}</span>${w && w.st ? H` ${A.pill(w.st)}` : ''}
        ${rc ? H`<p class="cmt"><span class="cmk"></span>${tr(rc.t)} <span class="note">· ${rc.wie}, ${td(rc.op)}</span></p>` : ''}${ic ? H`<p class="cmt">${tr(ic.t)} <span class="note">· ${L('invuller', 'contributor')} ${ic.wie}</span></p>` : ''}${!rc && !ic ? H`<span class="pill err">${L('Geen toelichting', 'No comment')}</span>` : ''}</div>
        <div class="acts">${cmBtn(x.key, x.name)}${det(x)}</div></li>`;
    };
    return H`<section class="card" id="varlist"><div class="figbar"><div><h2>${L(`${nMat} materiële afwijkingen op alle niveaus`, `${nMat} material variances at every level`)}${A.info('r-lijst')}</h2><p class="sub">${per().l} · ${B.vn(cu)} ${L('t.o.v.', 'vs')} ${B.vn(cm)} · ${L(`${A.term('materieel', 'materieel')}: boven ${ST.THR.pct}% of ${ST.THR.abs}k`, `${A.term('materieel', 'material')}: above ${ST.THR.pct}% or ${ST.THR.abs}k`)} ${nLow ? L(` · plus ${nLow} toegelicht onder de drempel`, ` · plus ${nLow} commented below the threshold`) : ''}${n !== all.length ? L(` · ${n} met deze filters`, ` · ${n} with these filters`) : ''}</p></div></div>
      <div class="selrow">${seg('afL', S.afL, [['all', L('Alle niveaus', 'All levels')], ...Object.entries(lvN)], L('Niveau', 'Level'))}${seg('afD', S.afD, [['all', L('Alle', 'All')], ['neg', L('Ongunstig', 'Unfavourable')], ['pos', L('Gunstig', 'Favourable')]], L('Richting', 'Direction'))}${seg('afC', S.afC, [['0', L('Alle', 'All')], ['1', L('Zonder toelichting', 'Without comment')]], L('Toelichting', 'Comment'))}</div>
      ${show.length ? H`<ul class="tasks vlist">${show.map(li)}</ul>${n > 20 ? H`<p style="margin-top:10px"><button class="btn sm" data-act="rseg" data-k="afMore" data-v="${S.afMore === '1' ? '0' : '1'}">${S.afMore === '1' ? L('Toon de eerste 20', 'Show the first 20') : L(`Toon alle ${n}`, `Show all ${n}`)}</button></p>` : ''}` : H`<p class="muted">${L('Geen materiële afwijkingen met deze filters.', 'No material variances with these filters.')}</p>`}
    </section>`;
  }
  V.afwijking = {
    render() {
      fresh();
      const P = per(), idx = P.idx, flt = S.afFlt, cu = S.ver, cm = cmp(), steps = bridge(cm, cu, flt, idx);
      const title = bridgeTitle(steps, flt);
      const pf = PL(cu, flt), pb = PL(cm, flt);
      const leaves = Object.keys(LEAFN).filter(k => !['tr', 'ebitda', 'ebit', 'ebt', 'nr'].includes(k) && (flt === 'all' || VL.includes(k))).map(k => ({ k, l: pn(k), v: sum(pf[k], idx) - sum(pb[k], idx) })).filter(x => Math.abs(x.v) >= 500).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 10);
      const vl = VES.filter(v => (flt === 'all' || v.biz === flt) && (inFleet(cu, v.id, M12) || inFleet(cm, v.id, M12)));
      const obj = [...vl.map(v => ({ l: v.naam, v: sum(PL(cu, v.id).tr, idx) - sum(PL(cm, v.id).tr, idx), act: 'rdrv', val: `go|schip|vid|${v.id}`, m: 'tr', f: v.id })), ...(flt === 'all' ? CC.map(c => ({ l: ccName(c.id), v: mv(cu, 'ga', 'cc:' + c.id, idx) - mv(cm, 'ga', 'cc:' + c.id, idx), act: 'rdrv', val: `go|kostenplaats|cc|${c.id}`, m: 'ga', f: 'cc:' + c.id })) : [])].filter(x => Math.abs(x.v) >= 500).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 10);
      const cell = {}; let mx = 1;
      vl.forEach(v => { const f = PL(cu, v.id), b = PL(cm, v.id); cell[v.id] = M12.map(m => f.tr[m] - b.tr[m]); cell[v.id].forEach(x => (mx = Math.max(mx, Math.abs(x)))); });
      const hcol = x => { const p = Math.round(Math.min(1, Math.sqrt(Math.abs(x) / mx)) * 100); return Math.abs(x) < 1000 ? 'var(--neutral)' : `color-mix(in oklab, ${x > 0 ? 'var(--good)' : 'var(--bad)'} ${Math.max(10, p)}%, var(--neutral))`; };
      const SHIP = L('Schip', 'Vessel');
      // Veel schepen (46, waarvan 30 bij Crew Transfer): standaard de 12 met de grootste afwijking in de periode; de tabelweergave toont ze allemaal
      const vtot = v => sum(cell[v.id], idx), HN = 12, bigH = vl.length > HN + 3, allH = S.afHeat === '1';
      const hv = bigH && !allH ? vl.slice().sort((p, q) => Math.abs(vtot(q)) - Math.abs(vtot(p))).slice(0, HN) : vl;
      const heat = H`<table class="heat"><thead><tr><th class="tl">${SHIP}</th>${M12.map(m => H`<th class="${idx.includes(m) ? '' : 'off'}">${MND[m]}${B.isFc(cu) && m <= LAST ? raw('<br><span class="note">A</span>') : ''}</th>`)}<th>${P.l}</th></tr></thead><tbody>${hv.map(v => { const tot = vtot(v); return H`<tr><th scope="row" class="tl"><button class="lnk" data-act="rgo" data-to="schip" data-k="vid" data-v="${v.id}">${v.naam}</button>${flt === 'all' ? H` <span class="note">${v.biz}</span>` : ''}</th>${M12.map(m => { const x = cell[v.id][m], strong = Math.sqrt(Math.abs(x) / mx) > 0.62; return H`<td class="click ${idx.includes(m) ? '' : 'off'}" data-act="rgo" data-to="schip" data-k="vid" data-v="${v.id}" style="background:${hcol(x)};color:${strong ? '#fff' : 'var(--ink)'}" data-tip="${v.naam} · ${MND[m]}: ${F.dk(x)}k${ST.CM['v:' + v.id] && Math.abs(x) > mx * 0.3 ? '\n' + tr(ST.CM['v:' + v.id].t) : ''}\n${L('Klik voor de scheepsanalyse', 'Click for the vessel analysis')}">${Math.abs(x) >= mx * 0.3 ? F.dk(x) : ''}</td>`; })}<td class="${cls(tot, 500)}" style="padding:0 8px;text-align:right;font-weight:600"${cxa('mv', 'tr', v.id, ix(idx), 'd', cu, cm)}>${F.dk(tot)}</td></tr>`; })}</tbody></table>`;
      const heatMore = bigH ? H`<p style="margin-top:8px"><button class="btn sm" data-act="rseg" data-k="afHeat" data-v="${allH ? '0' : '1'}" aria-expanded="${allH}">${allH ? L(`Toon de ${HN} grootste afwijkingen`, `Show the ${HN} largest variances`) : L(`Toon alle ${vl.length} schepen`, `Show all ${vl.length} vessels`)}</button></p>` : '';
      const legend = H`<div class="legend" style="align-items:center"><span>${L('ongunstig', 'unfavourable')}</span><span style="display:inline-block;width:160px;max-width:40vw;height:10px;border-radius:5px;background:linear-gradient(90deg,var(--bad),var(--neutral),var(--good))"></span><span>${L('gunstig', 'favourable')}</span><span>${L('Getallen alleen bij de grootste afwijkingen; maanden buiten de gekozen periode zijn lichter.', 'Numbers only on the largest variances; months outside the selected period are lighter.')}</span></div>`;
      const ixs = ix(idx);
      const stepsTbl = H`<table><thead><tr><th class="tl">${L('Stap', 'Step')}</th><th>k USD</th><th></th></tr></thead><tbody>${steps.map((s, i) => H`<tr class="${s.type ? 'tot' : ''}"><th class="tl">${s.l}${s.tip ? H`<br><span class="note">${s.tip}</span>` : ''}</th><td class="${s.type ? '' : cls(s.v, 500)}"${cxa('brug', i, flt, ixs, cm, cu)}>${s.type ? fk(s.v) : F.dk(s.v)}</td><td>${s.act ? H`<button class="btn sm" data-act="rdrv" data-v="${s.act}">${L('Details', 'Details')}</button>` : ''}</td></tr>`)}</tbody></table>`;
      return H`<div class="rp"><div class="vh"><div><h1>${title}</h1><p>${L(`Van ${B.vn(cm)} naar ${B.vn(cu)}`, `From ${B.vn(cm)} to ${B.vn(cu)}`)} · ${P.l} · ${L('bedragen in USD', 'amounts in USD')}</p></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`Eerst het totaalbeeld (de ${A.term('brug', 'brug')}), dan per W&V-regel en per schip of kostenplaats, dan per maand, en tot slot alle materiële afwijkingen met hun toelichting. ${A.term('volume', 'Volume')} = verschil in employed days × hire per day van de vergelijkingsversie; ${A.term('tarief', 'Hire per day')} = employed days × verschil in hire per day. Nieuwbouw, verkoop en ${A.term('dokking', 'dokkingen')} staan apart. Klik op een staaf voor de details.`, H`First the overall picture (the ${A.term('brug', 'bridge')}), then by P&L line and by vessel or cost centre, then by month, and finally all material variances with their comments. ${A.term('volume', 'Volume')} = difference in employed days × hire per day of the comparison version; ${A.term('tarief', 'Hire per day')} = employed days × difference in hire per day. Newbuilds, sales and ${A.term('dokking', 'drydockings')} are shown separately. Click a bar for details.`))}
        <div class="selrow">${bizSeg('afFlt', flt)}</div>
        ${drillCard()}
        ${A.figure('brug', H`${L(`Van ${B.vn(cm)} naar ${B.vn(cu)}`, `From ${B.vn(cm)} to ${B.vn(cu)}`)}${A.info('r-brug')}`, L('Mln USD voor de totalen, k USD voor de stappen. Blauw = gunstig, rood = ongunstig. Klik op een staaf voor de uitsplitsing.', 'USD m for the totals, k USD for the steps. Blue = favourable, red = unfavourable. Click a bar for the breakdown.'), A.chart(waterfall(steps)), stepsTbl)}
        <div class="cols2">
          ${A.figure('regels', H`${L('Afwijking per W&V-regel', 'Variance by P&L line')}${A.info('r-regels')}`, L('Top 10, k USD. Kosten zijn negatief, dus positief is gunstig. Klik voor de uitsplitsing.', 'Top 10, k USD. Costs are negative, so positive is favourable. Click for the breakdown.'), A.hbars(leaves.map(x => ({ l: x.l, v: x.v, act: 'rdrv', val: `${x.k}|${flt}` }))), H`<table><thead><tr><th class="tl">${L('Regel', 'Line')}</th><th>Δ k USD</th></tr></thead><tbody>${leaves.map(x => H`<tr><th class="tl"><button class="lnk" data-act="rdr" data-m="${x.k}" data-f="${flt}">${x.l}</button></th><td class="${cls(x.v, 500)}"${cxa('mv', x.k, flt, ixs, 'd', cu, cm)}>${F.dk(x.v)}</td></tr>`)}</tbody></table>`)}
          ${A.figure('objecten', H`${L('Afwijking per schip en kostenplaats', 'Variance by vessel and cost centre')}${A.info('r-objecten')}`, L('Top 10, k USD: trading result excl. fees per schip, G&A per kostenplaats. Klik voor de analyse.', 'Top 10, k USD: trading result excl. fees per vessel, G&A per cost centre. Click for the analysis.'), A.hbars(obj), H`<table><thead><tr><th class="tl">${L('Schip of kostenplaats', 'Vessel or cost centre')}</th><th>Δ k USD</th></tr></thead><tbody>${obj.map(x => H`<tr><th class="tl">${x.l}</th><td class="${cls(x.v, 500)}"${cxa('mv', x.m, x.f, ixs, 'd', cu, cm)}>${F.dk(x.v)}</td></tr>`)}</tbody></table>`)}
        </div>
        <div style="margin-top:16px">${A.figure('heat', H`${L('Waar en wanneer het trading result excl. fees afwijkt', 'Where and when the trading result excl. fees deviates')}${A.info('r-heat')}`, L(`Δ ${B.vn(cu)} − ${B.vn(cm)} per schip en maand, k USD.${B.isFc(cu) ? ' A = actual.' : ''}${bigH && !allH ? ` De ${HN} schepen met de grootste afwijking van ${vl.length}, gesorteerd op Δ; de tabelweergave toont ze allemaal.` : ''} Klik op een cel voor de scheepsanalyse.`, `Δ ${B.vn(cu)} − ${B.vn(cm)} by vessel and month, k USD.${B.isFc(cu) ? ' A = actual.' : ''}${bigH && !allH ? ` The ${HN} vessels with the largest variance out of ${vl.length}, sorted by Δ; the table view shows them all.` : ''} Click a cell for the vessel analysis.`), H`<div class="scroll">${heat}</div>${legend}${heatMore}`, H`<table><thead><tr><th class="tl">${SHIP}</th>${M12.map(m => H`<th>${MND[m]}</th>`)}</tr></thead><tbody>${vl.map(v => H`<tr><th class="tl">${v.naam}</th>${cell[v.id].map((x, m) => H`<td${cxa('mv', 'tr', v.id, m, 'd', cu, cm)}>${F.dk(x)}</td>`)}</tr>`)}</tbody></table>`)}</div>
        ${varList(idx, flt)}</div>`;
    },
    after
  };

  /* ---------- verkenner (draaitabel) ---------- */
  const VXK = 'bt-vx-1';
  let VXS = [];
  try { const x = JSON.parse(localStorage.getItem(VXK) || '[]'); if (Array.isArray(x)) VXS = x; } catch (e) { VXS = []; }
  ST.VX = VXS;
  const vxPersist = () => { try { localStorage.setItem(VXK, JSON.stringify(VXS)); } catch (e) { /* alleen deze sessie */ } };
  const VXPRE = [
    { n: ['Trading result excl. fees per schip per kwartaal', 'Trading result excl. fees by vessel by quarter'], vx: { m: 'tr', r: 'v', c: 'q', q: 'val', biz: 'all', sort: '' } },
    { n: ['G&A per kostenplaats t.o.v. budget', 'G&A by cost centre vs budget'], vx: { m: 'ga', r: 'cc', c: 'ver', q: 'val', biz: 'all', sort: 'd1:1' }, cmp: 'BU' },
    { n: ['Operating expenses per day per schip', 'Operating expenses per day by vessel'], vx: { m: 'opexd', r: 'v', c: 'ver', q: 'val', biz: 'all', sort: 'v0:-1' } },
    { n: ['Utilization Crew Transfer per maand', 'Crew Transfer utilization by month'], vx: { m: 'util', r: 'v', c: 'm', q: 'val', biz: 'CTV', sort: '' } },
    { n: ['TCE (per day) per business', 'TCE (per day) by business'], vx: { m: 'tce', r: 'biz', c: 'ver', q: 'val', biz: 'all', sort: '' } },
    { n: ['W&V per business', 'P&L by business'], vx: { m: 'tr', r: 'line', c: 'biz', q: 'val', biz: 'all', sort: '' } }
  ];
  const vxVers = () => [S.ver, cmp(), ...(S.vx.v3 === '1' ? [third()] : [])];
  function vxRows() {
    const vx = S.vx, lv = lvlOf(vx.m);
    if (vx.r === 'line') return PLALL.filter(r => !r.g || vx.biz === 'all').map(r => ({ f: vx.biz, m: r.k, name: rn(r), cls: rowCls(r), kind: 'line' }));
    if (vx.r === 'biz') return lv === 'cc' || lv === 'grp' ? null : [...BIZ.filter(b => vx.biz === 'all' || b.id === vx.biz).map(b => ({ f: b.id, name: b.naam, kind: 'biz' })), ...(lv === 'both' && vx.biz === 'all' ? [{ f: 'grp', name: fname('grp'), kind: 'grp' }] : [])];
    if (vx.r === 'v') return lv !== 'v' && lv !== 'both' ? null : VES.filter(v => vx.biz === 'all' || v.biz === vx.biz).map(v => ({ f: v.id, name: v.naam, sub: A.bizName(v.biz), kind: 'v', id: v.id }));
    if (vx.r === 'ent') return lv !== 'cc' ? null : ENTS().map(e => ({ f: 'ent:' + e.id, name: entLbl(e.id), sub: L(`${entCCs(e.id).length} kostenplaatsen`, `${entCCs(e.id).length} cost centres`), kind: 'ent', id: e.id }));
    return lv !== 'cc' ? null : CC.map(c => ({ f: 'cc:' + c.id, name: ccName(c.id), kind: 'cc', id: c.id }));
  }
  function vxCols(idx) {
    const vx = S.vx, vs = vxVers(), cols = [];
    if (vx.c !== 'ver') {
      const g = vx.c === 'm' ? idx.map(m => ({ l: MND[m], idx: [m] }))
        : vx.c === 'q' ? [0, 1, 2, 3].map(q => ({ l: 'Q' + (q + 1), idx: idx.filter(m => Math.floor(m / 3) === q) })).filter(x => x.idx.length)
          : [...BIZ.filter(b => vx.biz === 'all' || b.id === vx.biz).map(b => ({ l: b.naam, f: b.id })), ...(vx.biz === 'all' ? [{ l: L('Groep (G&A, overig)', 'Group (G&A, other)'), f: 'grp' }] : [])];
      g.forEach((x, i) => cols.push({ key: 's' + i, l: x.l, mk: x.idx && vx.q === 'val' ? vmk(vs[0], x.idx) : null, idx: x.idx || idx, f: x.f, q: vx.q }));
    }
    vs.forEach((ver, i) => cols.push({ key: 'v' + i, l: B.vn(ver), mk: vmk(ver, idx), ver, idx, q: 'abs', tot: 1, sep: i === 0 && vx.c !== 'ver' }));
    vs.slice(1).forEach((ver, i) => { cols.push({ key: 'd' + (i + 1), l: `Δ ${sv(ver)}`, base: ver, idx, q: 'd', tot: 1 }); cols.push({ key: 'p' + (i + 1), l: `Δ % ${sv(ver)}`, base: ver, idx, q: 'dp', tot: 1 }); });
    return cols;
  }
  function vxCell(row, col, meas) {
    const m = row.m || meas, f = col.f || row.f, vs = vxVers(), get = ver => mv(ver, m, f, col.idx);
    if (col.q === 'abs') return { v: get(col.ver), k: 'v' };
    if (col.q === 'val') return { v: get(vs[0]), k: 'v' };
    const a = get(vs[0]), b = get(col.base || vs[1]);
    if (a == null || b == null) return { v: null, k: col.q };
    return col.q === 'd' ? { v: a - b, k: 'd' } : { v: dpct(a, b, MM(m)), k: 'dp' };
  }
  CHGH.rvx = el => { S.vx[el.dataset.k] = el.value; S.vx.sort = ''; A.render(true); };
  ACT.rvxsort = el => { const [k, d] = (S.vx.sort || ':').split(':'); S.vx.sort = el.dataset.k + ':' + (k === el.dataset.k ? -d : el.dataset.k === 'name' ? 1 : -1); A.render(true); };
  ACT.rvxpre = el => { const p = VXPRE[+el.dataset.i]; S.vx = { ...S.vx, ...p.vx }; if (p.cmp && S.ver !== p.cmp) S.cmp = p.cmp; A.render(true); A.toast(L(...p.n)); };
  ACT.rvxsave = async () => {
    const fd = await A.ask(L('Weergave bewaren', 'Save view'), H`<label>${L('Naam', 'Name')}<input type="text" name="n" required maxlength="40" autocomplete="off" placeholder="${L('Bijvoorbeeld: operating expenses OSV per maand', 'For example: OSV operating expenses by month')}"></label><p class="note">${L('De weergave onthoudt maatstaf, rijen, kolommen, filter en sortering. Periode en versies volgen de keuze bovenaan.', 'The view remembers measure, rows, columns, filter and sorting. Period and versions follow the selection at the top.')}</p>`, L('Bewaren', 'Save'));
    if (!fd) return;
    const { m, r, c, q, v3, biz, sort } = S.vx;
    VXS.unshift({ n: String(fd.get('n')).trim().slice(0, 40), vx: { m, r, c, q, v3, biz, sort } });
    if (VXS.length > 20) VXS.length = 20;
    vxPersist(); A.toast(L('Weergave bewaard', 'View saved')); A.render(true);
  };
  ACT.rvxload = el => { const x = VXS[+el.dataset.i]; if (x) { S.vx = { ...S.vx, ...x.vx }; A.render(true); } };
  ACT.rvxdel = el => { VXS.splice(+el.dataset.i, 1); vxPersist(); A.render(true); };
  ACT.rvxcopy = () => A.copyText(S.vxTSV || '');
  ACT.rvxfix = el => { S.vx.r = el.dataset.v; S.vx.sort = ''; A.render(true); };
  V.verkenner = {
    render() {
      fresh();
      const P = per(), idx = P.idx, vx = S.vx;
      if (vx.r !== 'line' && vx.c === 'biz') vx.c = 'q';
      const M = MM(vx.m), rows = vxRows(), cols = vxCols(idx), vs = vxVers();
      const mOpt = (k, l) => H`<option value="${k}" ${vx.m === k ? raw('selected') : ''}>${l}</option>`;
      const ctrl = H`<div class="vxbar">
        <label class="fld">${L('Maatstaf', 'Measure')}<select data-chg="rvx" data-k="m" ${vx.r === 'line' ? raw('disabled') : ''}><optgroup label="${L('W&V-regels (k USD)', 'P&L lines (k USD)')}">${PLALL.map(r => mOpt(r.k, (r.kid ? '· ' : '') + rn(r)))}</optgroup><optgroup label="${L('Kengetallen', 'KPIs')}">${Object.keys(KPIM).map(k => mOpt(k, MM(k).l))}</optgroup></select></label>
        <div class="fld"><span>${L('Rijen', 'Rows')}</span>${seg('vx.r', vx.r, [['biz', 'Business'], ['v', L('Schip', 'Vessel')], ['ent', L('Entiteit', 'Entity')], ['cc', L('Kostenplaats', 'Cost centre')], ['line', L('W&V-regel', 'P&L line')]], L('Rijen', 'Rows'))}</div>
        <div class="fld"><span>${L('Kolommen', 'Columns')}</span>${seg('vx.c', vx.c, [['m', L('Maand', 'Month')], ['q', L('Kwartaal', 'Quarter')], ['ver', L('Versie', 'Version')], ...(vx.r === 'line' ? [['biz', 'Business']] : [])], L('Kolommen', 'Columns'))}</div>
        ${vx.c !== 'ver' ? H`<div class="fld"><span>${L('In de kolommen', 'In the columns')}</span>${seg('vx.q', vx.q, [['val', sv(vs[0])], ['d', `Δ ${sv(vs[1])}`], ['dp', 'Δ %']], L('Waarde in de kolommen', 'Value in the columns'))}</div>` : ''}
        <div class="fld"><span>${L('Versies', 'Versions')}</span>${seg('vx.v3', vx.v3, [['0', `${sv(vs[0])} · ${sv(vs[1])}`], ['1', L(`+ ${B.vn(third())}`, `+ ${B.vn(third())}`)]], L('Aantal versies', 'Number of versions'))}</div>
        <div class="fld"><span>Business</span>${seg('vx.biz', vx.biz, [['all', L('Alle', 'All')], ...BIZ.map(b => [b.id, b.naam])], 'Business')}</div>
      </div>`;
      const pre = H`<div class="vxpre"><span class="note">${L('Snel starten:', 'Quick start:')}</span>${VXPRE.map((p, i) => H`<button class="btn sm" data-act="rvxpre" data-i="${i}">${L(...p.n)}</button>`)}</div>
        ${VXS.length ? H`<div class="vxpre"><span class="note">${L('Bewaarde weergaven:', 'Saved views:')}</span>${VXS.map((x, i) => H`<span class="chip"><button class="lnk" data-act="rvxload" data-i="${i}">${x.n}</button><button class="x" data-act="rvxdel" data-i="${i}" aria-label="${L('Verwijder weergave', 'Delete view')} ${x.n}">×</button></span>`)}</div>` : ''}`;
      let body, tsv = [], title;
      if (!rows) {
        const fit = lvlOf(vx.m) === 'cc' ? 'cc' : lvlOf(vx.m) === 'grp' ? 'line' : 'v';
        body = H`<p class="uitleg">${L(`${M.l} bestaat niet per ${({ biz: 'business', v: 'schip', ent: 'entiteit', cc: 'kostenplaats' })[vx.r]}.`, `${M.l} does not exist per ${({ biz: 'business', v: 'vessel', ent: 'entity', cc: 'cost centre' })[vx.r]}.`)} <button class="btn sm" data-act="rvxfix" data-v="${fit}">${L(`Toon per ${({ cc: 'kostenplaats', line: 'W&V-regel', v: 'schip' })[fit]}`, `Show by ${({ cc: 'cost centre', line: 'P&L line', v: 'vessel' })[fit]}`)}</button></p>`;
        title = L('Kies een combinatie die bestaat', 'Choose a combination that exists');
      } else {
        const meas = vx.m;
        const data = rows.map(r => ({ r, c: cols.map(c => vxCell(r, c, meas)) })).filter(x => vx.r === 'line' || x.c.some(c => c.v != null && Math.abs(c.v) > 1e-9));
        const [sk, sd] = (vx.sort || ':').split(':');
        if (sk === 'name') data.sort((a, b) => a.r.name.localeCompare(b.r.name) * +sd);
        else if (sk) { const ci = cols.findIndex(c => c.key === sk); if (ci >= 0) data.sort((a, b) => ((a.c[ci].v == null ? -1e18 : a.c[ci].v) - (b.c[ci].v == null ? -1e18 : b.c[ci].v)) * +sd); }
        const totF = vx.r === 'cc' || vx.r === 'ent' ? 'grp' : vx.biz;
        const tot = vx.r === 'line' ? null : cols.map(c => vxCell({ f: totF }, c, meas));
        const fm = (x, m) => { const MMm = MM(m); return x.v == null ? '–' : x.k === 'v' ? MMm.f(x.v) : x.k === 'd' ? MMm.df(x.v) : F.dp(x.v); };
        const cc = (x, m) => { const MMm = MM(m); return x.v == null || x.k === 'v' ? '' : cls(x.v * MMm.fav, x.k === 'dp' ? 0.05 : MMm.eps); };
        const th = (k, l, extra, c) => H`<th class="${c || ''}" aria-sort="${sk === k ? (+sd > 0 ? 'ascending' : 'descending') : 'none'}"><button class="sortb" data-act="rvxsort" data-k="${k}">${extra || ''}${l}${sk === k ? (+sd > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
        const rowH = r => (r.kind === 'v' ? H`<button class="lnk" data-act="rgo" data-to="schip" data-k="vid" data-v="${r.id}">${r.name}</button>` : r.kind === 'cc' ? H`<button class="lnk" data-act="rgo" data-to="kostenplaats" data-k="cc" data-v="${r.id}">${r.name}</button>` : r.kind === 'ent' ? H`<button class="lnk" data-act="rdr" data-m="${meas}" data-f="${r.f}">${r.name}</button>` : r.kind === 'line' ? H`<button class="lnk" data-act="rdr" data-m="${r.m}" data-f="${r.f}">${r.name}</button>` : H`<button class="lnk" data-act="rdr" data-m="${meas}" data-f="${r.f}">${r.name}</button>`);
        const dimL = { biz: 'Business', v: L('Schip', 'Vessel'), ent: L('Entiteit', 'Entity'), cc: L('Kostenplaats', 'Cost centre'), line: L('W&V-regel', 'P&L line') }[vx.r];
        // uitleg bij een cel: zelfde maatstaf, filter, maanden en versies als vxCell
        const vcx = (row, col, c) => {
          if (c.v == null) return '';
          const m = row.m || meas, f = col.f || row.f, q = col.q === 'abs' || col.q === 'val' ? 'v' : col.q === 'd' ? 'd' : 'p';
          const va = col.q === 'abs' ? col.ver : vs[0], vb = col.q === 'abs' ? (col.ver === vs[0] ? vs[1] : vs[0]) : col.base || vs[1];
          return cxa('mv', m, f, ix(col.idx), q, va, vb);
        };
        body = H`<div class="scroll"><table class="vxt"><thead><tr>${th('name', dimL, '', 'tl')}${cols.map(c => th(c.key, c.l, c.mk ? mk(c.mk) : '', c.sep ? 'sep' : ''))}</tr></thead><tbody>${data.map(x => H`<tr class="${x.r.cls || ''}"><th scope="row" class="tl">${rowH(x.r)}${x.r.sub ? H`<span class="note vxs"> · ${x.r.sub}</span>` : ''}</th>${x.c.map((c, i) => H`<td class="${cc(c, x.r.m || meas)} ${cols[i].sep ? 'sep' : ''}"${vcx(x.r, cols[i], c)}>${fm(c, x.r.m || meas)}</td>`)}</tr>`)}</tbody>
          ${tot ? H`<tbody><tr class="tot"><th class="tl">${L('Totaal', 'Total')}${vx.biz !== 'all' && vx.r !== 'cc' && vx.r !== 'ent' ? ' ' + A.bizName(vx.biz) : ''}</th>${tot.map((c, i) => H`<td class="${cc(c, meas)} ${cols[i].sep ? 'sep' : ''}"${vcx({ f: totF }, cols[i], c)}>${fm(c, meas)}</td>`)}</tr></tbody>` : ''}</table></div>`;
        tsv.push([dimL, ...cols.map(c => c.l)].join('\t'));
        data.forEach(x => tsv.push(tsvN([x.r.name, ...x.c.map(c => fm(c, x.r.m || meas))].join('\t'))));
        if (tot) tsv.push(tsvN([L('Totaal', 'Total'), ...tot.map(c => fm(c, meas))].join('\t')));
        const what = vx.r === 'line' ? L('W&V', 'P&L') : M.l;
        title = L(`${what} per ${dimL.toLowerCase()} en ${({ m: 'maand', q: 'kwartaal', ver: 'versie', biz: 'business' })[vx.c]}`, `${what} by ${dimL.toLowerCase()} and ${({ m: 'month', q: 'quarter', ver: 'version', biz: 'business' })[vx.c]}`);
      }
      S.vxTSV = `${title} · ${P.l} · ${vs.map(B.vn).join(' / ')}\n` + tsv.join('\n');
      return H`<div class="rp"><div class="vh"><div><h1>${L('Verkenner: stel je eigen overzicht samen', 'Explorer: build your own overview')}</h1><p>${P.l} · ${vs.map(B.vn).join(' · ')} · ${vx.r === 'line' ? 'k USD' : M.u}</p></div>
          <div class="acts"><button class="btn" data-act="rvxsave">${L('Bewaar weergave', 'Save view')}</button><button class="btn" data-act="rvxcopy">${L('Kopiëren voor Excel', 'Copy for Excel')}</button></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`Kies een maatstaf, wat in de rijen en wat in de kolommen staat. Periode en versies volgen de keuze bovenaan; voeg hier een derde versie toe. Kleur staat alleen op ${A.term('delta', 'afwijkingen')} (${A.term('ibcs', 'IBCS')}). Klik op een kolomkop om te sorteren, op een schip of kostenplaats voor de analyse en op een regel voor de uitsplitsing.`, H`Choose a measure, what goes in the rows and what in the columns. Period and versions follow the selection at the top; add a third version here. Colour is used only on ${A.term('delta', 'variances')} (${A.term('ibcs', 'IBCS')}). Click a column header to sort, a vessel or cost centre for its analysis and a line for the breakdown.`))}
        ${ctrl}${pre}
        ${drillCard()}
        <section class="card"><div class="figbar"><div><h2>${title}${A.info('r-vx')}</h2><p class="sub">${vx.c !== 'ver' ? L(`Kolommen tonen ${vx.q === 'val' ? B.vn(vs[0]) : vx.q === 'd' ? `Δ ${B.vn(vs[0])} − ${B.vn(vs[1])}` : 'Δ %'}; rechts de totalen over ${perLow(P.l)}.`, `Columns show ${vx.q === 'val' ? B.vn(vs[0]) : vx.q === 'd' ? `Δ ${B.vn(vs[0])} − ${B.vn(vs[1])}` : 'Δ %'}; totals for ${perLow(P.l)} on the right.`) : L(`Totalen over ${perLow(P.l)}.`, `Totals for ${perLow(P.l)}.`)}</p></div></div>${body}</section></div>`;
    },
    after
  };

  /* ---------- lijn- en kolomgrafieken per maand ---------- */
  const XH = {};
  const refStyle = ver => (B.isBu(ver) ? { col: 'var(--muted)', w: 2 } : B.isAc(ver) ? { col: 'var(--py)', w: 1.5, dash: '2 3' } : { col: 'var(--muted)', w: 2, dash: '6 4' });
  // Reeksen: {name, d[12] (null = geen waarde), split (alleen de bekeken versie), col, w, dash}
  function lineChart(id, series, o = {}) {
    const fmt = o.fmt || (v => F.n(v / 1e6, 1)), tipF = o.tip || (v => `${F.n(v / 1e6, 2)}${L(' mln', ' m')}`);
    return w => {
      const h = o.h || 255, pl = 54, pr = Math.min(96, Math.max(70, w * 0.16)), pt = 14, pb = 28, pw = w - pl - pr, ph = h - pt - pb;
      const all = series.flatMap(s => s.d.filter(x => x != null));
      if (!all.length) return `<p class="muted">${esc(L('Geen gegevens in deze selectie.', 'No data in this selection.'))}</p>`;
      const sc = nice(o.zero === false ? Math.min(...all) : Math.min(0, ...all), Math.max(...all));
      const x = i => pl + (i * pw) / 11, y = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph;
      let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${esc(o.aria || '')}" data-xh="${id}" data-x0="${pl}" data-dx="${pw / 11}">`;
      for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${pl + pw}" y1="${y(t)}" y2="${y(t)}"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${esc(fmt(t))}</text>`;
      if (sc.lo < 0) s += `<line class="axis" x1="${pl}" x2="${pl + pw}" y1="${y(0)}" y2="${y(0)}"/>`;
      M12.forEach(m => (s += `<text x="${x(m)}" y="${h - 8}" text-anchor="middle"${pw < 300 && m % 2 ? ' style="display:none"' : ''}>${MND[m]}</text>`));
      if (o.act) s += `<rect x="${x(0) - 6}" y="${pt}" width="${x(LAST) - x(0) + 12}" height="${ph}" style="fill:var(--soft)"/><text x="${x(1)}" y="${pt + 12}" text-anchor="middle">actual</text>`;
      const seg = (d, a, b) => { let p = '', pen = false; for (let i = a; i <= b; i++) { if (d[i] == null) { pen = false; continue; } p += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[i]).toFixed(1)}`; pen = true; } return p; };
      const ends = [];
      series.forEach(se => {
        if (se.split != null) {
          if (se.split >= 0) s += `<path d="${seg(se.d, 0, se.split)}" style="fill:none;stroke:var(--ink);stroke-width:2.5"/>`;
          if (se.split < 11) s += `<path d="${seg(se.d, Math.max(0, se.split), 11)}" style="fill:none;stroke:var(--ink);stroke-width:2.5;stroke-dasharray:6 4"/>`;
          se.d.forEach((v, i) => v != null && i <= se.split && (s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" style="fill:var(--ink)"/>`));
        } else s += `<path d="${seg(se.d, 0, 11)}" style="fill:none;stroke:${se.col};stroke-width:${se.w || 2};${se.dash ? 'stroke-dasharray:' + se.dash : ''}"/>`;
        let li = 11; while (li > 0 && se.d[li] == null) li--;
        if (se.d[li] != null) ends.push({ y: y(se.d[li]), l: se.name, c: se.split != null ? 'lab' : '' });
      });
      ends.sort((a, b) => a.y - b.y).forEach((e, i, arr) => { if (i && e.y - arr[i - 1].y < 14) e.y = arr[i - 1].y + 14; const nm = w < 560 ? (ALLV().find(v => B.vn(v) === e.l) ? sv(ALLV().find(v => B.vn(v) === e.l)) : e.l) : e.l; s += `<text class="${e.c}" x="${pl + pw + 8}" y="${e.y + 4}">${esc(cut(nm, Math.floor((pr - 8) / 6.4)))}</text>`; });
      s += `<line class="xh" x1="0" x2="0" y1="${pt}" y2="${pt + ph}" style="stroke:var(--muted);stroke-width:1;visibility:hidden"/><rect x="${pl - 10}" y="${pt}" width="${pw + 20}" height="${ph}" style="fill:transparent"/>`;
      XH[id] = M12.map(m => `${MND[m]}${o.act ? (m <= LAST ? ' (actual)' : ' (forecast)') : ''}\n` + series.map(se => `${se.name}: ${se.d[m] == null ? '–' : tipF(se.d[m])}`).join('\n'));
      return s + '</svg>';
    };
  }
  document.addEventListener('mousemove', e => {
    const svg = e.target.closest && e.target.closest('svg[data-xh]'), tip = $('#tip');
    if (!svg || !tip) return;
    const r = svg.getBoundingClientRect(), x0 = +svg.dataset.x0, dx = +svg.dataset.dx, i = Math.max(0, Math.min(11, Math.round((e.clientX - r.left - x0) / dx)));
    const ln = svg.querySelector('.xh'), xx = x0 + i * dx;
    ln.setAttribute('x1', xx); ln.setAttribute('x2', xx); ln.style.visibility = 'visible';
    tip.textContent = (XH[svg.dataset.xh] || [])[i] || ''; tip.hidden = false;
    const w = tip.offsetWidth, left = r.left + xx + 14;
    tip.style.left = (left + w > window.innerWidth - 8 ? r.left + xx - w - 14 : left) + 'px';
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight / 2) + 'px';
  });
  document.addEventListener('mouseout', e => { const svg = e.target.closest && e.target.closest('svg[data-xh]'); if (svg && !svg.contains(e.relatedTarget)) { const ln = svg.querySelector('.xh'); if (ln) ln.style.visibility = 'hidden'; const t = $('#tip'); if (t) t.hidden = true; } });
  // Kolommen per maand voor de bekeken versie, streepje voor de vergelijkingsversie; staven vanaf nul
  function colTicks(cur, ref, o = {}) {
    return w => {
      const h = o.h || 190, pl = 44, pr = 8, pt = 22, pb = 26, pw = w - pl - pr, ph = h - pt - pb;
      const vals = [...cur.d, ...ref.d].filter(x => x != null);
      if (!vals.length) return `<p class="muted">${esc(L('Geen gegevens in deze selectie.', 'No data in this selection.'))}</p>`;
      const sc = nice(Math.min(0, ...vals), Math.max(...vals, o.max || 0));
      const y = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph, slot = pw / 12, bw = Math.min(26, slot * 0.58);
      const [hid, defs] = hatchDef();
      let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${esc(o.aria || '')}">${defs}`;
      for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${esc(o.axis ? o.axis(t) : F.n(t))}</text>`;
      M12.forEach(m => {
        const cx = pl + slot * (m + 0.5), v = cur.d[m], r = ref.d[m];
        if (v != null) s += `<rect x="${cx - bw / 2}" y="${Math.min(y(v), y(0))}" width="${bw}" height="${Math.max(1, Math.abs(y(0) - y(v)))}" rx="2" style="${verStyle(cur.ver, [m], hid)}" data-tip="${esc(`${MND[m]} · ${cur.name}: ${o.tip(v)}${r != null ? `\n${ref.name}: ${o.tip(r)}` : ''}`)}"/>`;
        if (r != null) s += `<line x1="${cx - bw / 2 - 4}" x2="${cx + bw / 2 + 4}" y1="${y(r)}" y2="${y(r)}" style="stroke:var(--bad);stroke-width:2.5" data-tip="${esc(`${MND[m]} · ${ref.name}: ${o.tip(r)}`)}"/>`;
        if (v != null && slot >= 22) s += `<text class="lab" x="${cx}" y="${Math.min(y(v), r != null ? y(r) : y(v)) - 6}" text-anchor="middle" style="font-size:${slot < 34 ? 10 : 11}px">${esc(o.lab(v))}</text>`;
        s += `<text x="${cx}" y="${h - 8}" text-anchor="middle"${slot < 26 ? ' style="font-size:10px"' : ''}>${esc(slot < 22 ? MND[m][0] : MND[m])}</text>`;
      });
      s += `<line class="axis" x1="${pl}" x2="${w - pr}" y1="${y(0)}" y2="${y(0)}"/>`;
      return s + '</svg>';
    };
  }
  const lgLine = (st, txt) => H`<span><svg width="26" height="10" aria-hidden="true"><line x1="0" x2="26" y1="5" y2="5" style="${st}"/></svg> ${txt}</span>`;
  const seriesFor = (ver, d) => (B.isFc(ver) ? { name: B.vn(ver), d, split: LAST } : B.isBu(ver) ? { name: B.vn(ver), d, col: 'var(--ink)', w: 2.5 } : { name: B.vn(ver), d, col: 'var(--py)', w: 2.5 });
  const legendFor = (cu, refs) => H`<div class="legend" style="margin:0 0 6px">${B.isFc(cu) ? H`${lgLine('stroke:var(--ink);stroke-width:2.5', `${sv(cu)} actual`)}${lgLine('stroke:var(--ink);stroke-width:2.5;stroke-dasharray:6 4', `${sv(cu)} forecast`)}` : lgLine(`stroke:${cu === 'PY' ? 'var(--py)' : 'var(--ink)'};stroke-width:2.5`, B.vn(cu))}${refs.map(v => { const r = refStyle(v); return lgLine(`stroke:${r.col};stroke-width:${r.w};${r.dash ? 'stroke-dasharray:' + r.dash : ''}`, B.vn(v)); })}</div>`;

  /* ---------- scheepsanalyse ---------- */
  // Keuzelijst voor een schip: zoeken op nummer of naam, gegroepeerd per business. Gebruikt #pop en de toetsen van de kern
  // (Enter kiest het eerste schip, pijltjes lopen door de lijst, Esc sluit en zet de focus terug op #vpick).
  const setVid = id => { S.vid = id; S.vidSet = 1; const v = A.ves(id); if (v) S.biz = v.biz; };
  function rvList(cur) {
    return H`<div class="vpk"><input type="search" data-inp="rvq" placeholder="${L('Zoek op nummer of naam', 'Search by number or name')}" aria-label="${L('Zoek een schip op nummer of naam', 'Search a vessel by number or name')}" autocomplete="off">
      <div class="vpl rvl" role="listbox" aria-label="${L('Schepen', 'Vessels')}">${BIZ.map(b => { const vs = VES.filter(v => v.biz === b.id); return H`<p class="vpg" data-g="${b.id}">${b.naam} <span class="note">${vs.length}</span></p>${vs.map(x => H`<button type="button" role="option" data-act="rvgo" data-v="${x.id}" data-g="${b.id}" data-q="${`${x.id} ${x.naam} ${b.naam}`.toLowerCase()}" aria-selected="${x.id === cur}"><span class="note">${x.id}</span> ${x.naam}</button>`)}`; })}</div></div>`;
  }
  ACT.rvpick = el => {
    const pop = $('#pop');
    if (!pop.hidden && pop.querySelector('.rvl')) { pop.hidden = true; return; }
    pop.innerHTML = rvList(S.vid).s;
    pop.hidden = false;
    const r = el.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
    pop.style.top = Math.max(8, Math.min(r.bottom + 4, window.innerHeight - pop.offsetHeight - 8)) + 'px';
    const sel = pop.querySelector('[aria-selected="true"]'), list = pop.querySelector('.rvl');
    if (sel && list) list.scrollTop = Math.max(0, sel.offsetTop - list.offsetTop - 60);
    pop.querySelector('input').focus();
  };
  CHGH.rvq = el => {
    const q = el.value.trim().toLowerCase(), pop = $('#pop');
    pop.querySelectorAll('.rvl [data-q]').forEach(b => (b.hidden = !!q && !b.dataset.q.includes(q)));
    pop.querySelectorAll('.rvl .vpg').forEach(g => (g.hidden = !pop.querySelector(`.rvl button[data-g="${g.dataset.g}"]:not([hidden])`)));
  };
  ACT.rvgo = el => { $('#pop').hidden = true; setVid(el.dataset.v); A.render(true); const b = $('#vpick'); if (b) b.focus(); };
  ACT.rvstep = el => {
    const v = A.ves(S.vid) || VES[0], list = VES.filter(x => x.biz === v.biz), i = list.findIndex(x => x.id === v.id) + +el.dataset.v;
    if (!list[i]) return;
    setVid(list[i].id); A.render(true);
    const b = $(`[data-act="rvstep"][data-v="${el.dataset.v}"]`);
    if (b && !b.disabled) b.focus(); else { const p = $('#vpick'); if (p) p.focus(); }
  };
  function shipNav(v) {
    const list = VES.filter(x => x.biz === v.biz), i = list.findIndex(x => x.id === v.id);
    return H`<div class="rvnav"><button type="button" class="btn rvp" id="vpick" data-act="rvpick" aria-haspopup="listbox" aria-label="${L('Kies een schip', 'Choose a vessel')}: ${v.naam}"><span class="note">${v.id}</span> <b>${v.naam}</b> <span aria-hidden="true">▾</span></button>
      <span class="rvstep"><button type="button" class="btn sm" data-act="rvstep" data-v="-1" ${i <= 0 ? raw('disabled') : ''} aria-label="${L('Vorig schip', 'Previous vessel')}">‹</button><span class="note">${L(`schip ${i + 1} van ${list.length}`, `vessel ${i + 1} of ${list.length}`)}</span><button type="button" class="btn sm" data-act="rvstep" data-v="1" ${i >= list.length - 1 ? raw('disabled') : ''} aria-label="${L('Volgend schip', 'Next vessel')}">›</button></span></div>`;
  }
  const ccPick = id => H`<label class="fld">${L('Kostenplaats', 'Cost centre')}<select data-chg="rset" data-k="cc">${ENTS().filter(e => entCCs(e.id).length).map(e => H`<optgroup label="${entLbl(e.id)}">${entCCs(e.id).map(c => H`<option value="${c}" ${id === c ? raw('selected') : ''}>${ccName(c)}</option>`)}</optgroup>`)}</select></label>`;
  const mrange = fl => (fl ? (fl[0] === 0 && fl[1] === 11 ? L('hele jaar', 'full year') : `${MND[fl[0]]}–${MND[fl[1]]}`) : L('niet in de vloot', 'not in the fleet'));
  // Dokregels (B.docks): maanden met dagen of kosten, en een korte tekst per regel: soort · maand(en) · dagen · kosten (· nieuw · notitie)
  const dkMs = r => M12.filter(m => (+r.d[m] || 0) > 0 || (+r.c[m] || 0) > 0);
  const dkMonths = r => { const ms = dkMs(r), n = ms.length; return !n ? '–' : n === 1 ? MND[ms[0]] : ms[n - 1] - ms[0] === n - 1 ? `${MND[ms[0]]}–${MND[ms[n - 1]]}` : ms.map(m => MND[m]).join(', '); };
  const dkDays = d => L(`${F.n(d)} ${d === 1 ? 'dag' : 'dagen'}`, `${F.n(d)} ${d === 1 ? 'day' : 'days'}`);
  const dkNew = (r, ver) => B.isFc(ver) && r.src === ver;
  const dkRows = (ver, vid) => B.docks(ver, vid).filter(r => sum(r.d) || sum(r.c)).map(r => `${B.dtype(r.type).naam} · ${dkMonths(r)} · ${dkDays(sum(r.d))} · ${F.m(sum(r.c))}${dkNew(r, ver) ? L(` · nieuw in ${B.short(ver)}`, ` · new in ${B.short(ver)}`) : ''}${r.note ? ` · ${tr(r.note)}` : ''}`);
  // Dagen van het vessel-template (Fleet plan) in de rapporten
  const FPR = () => (A.VROWS || []).filter(r => r.k && r.sec === 'Fleet plan');
  // Lange ranglijst: de bovenste 3, het schip zelf met 2 buren en de onderste 3; null = rij voor wat ertussen valt
  function rankWin(n, at, all) {
    if (all || n <= 12) return [...Array(n).keys()];
    const keep = [...Array(n).keys()].filter(i => i < 3 || Math.abs(i - at) <= 2 || i >= n - 3), out = [];
    keep.forEach((i, j) => { if (j && i - keep[j - 1] > 1) out.push(null); out.push(i); });
    return out;
  }
  V.schip = {
    render() {
      fresh();
      const v = A.ves(S.vid) || VES[0], P = per(), idx = P.idx, cu = S.ver, cm = cmp(), t3 = third(), ixs = ix(idx);
      const c = CV(cu, v.id), b = CV(cm, v.id), on = inFleet(cu, v.id, idx);
      const a = FA(cu, v.id, idx), ab = FA(cm, v.id, idx);
      const trA = mv(cu, 'trg', v.id, idx), trB = mv(cm, 'trg', v.id, idx), d = (trA || 0) - (trB || 0); // trading result zoals ingevuld (incl. fees)
      const bn = A.bizName(v.biz);
      // positie binnen de eigen business: trading result per kalenderdag
      const rk = VES.filter(x => x.biz === v.biz).map(x => { const f = FA(cu, x.id, idx); return { x, tpd: f.cal ? f.tpd : null }; }).filter(r => r.tpd != null).sort((p, q) => q.tpd - p.tpd);
      const pos = rk.findIndex(r => r.x.id === v.id) + 1;
      const title = on ? L(`${v.naam}: trading result ${perLow(P.l)} ${F.m(trA)}, ${dTxt(d, cm)}${pos ? `; nummer ${pos} van ${rk.length} binnen ${bn} in trading result per dag` : ''}`, `${v.naam}: trading result, ${perLow(P.l)}: ${F.m(trA)}, ${dTxt(d, cm)}${pos ? `; number ${pos} of ${rk.length} within ${bn} on trading result per day` : ''}`) : L(`${v.naam} is in ${perLow(P.l)} niet in de vloot van ${B.vn(cu)}`, `${v.naam} is not in the ${B.vn(cu)} fleet in ${perLow(P.l)}`);
      const nul = (x, f) => (x == null ? '–' : f(x));
      const tile = (key, l, val, unit, dd, ddTxt, fav, eps, sp) => A.kpi(H`${l}${A.info(key)}`, val, unit, ddTxt, dd == null ? '' : cls(dd * fav, eps), sp);
      const mon = (cv, k) => M12.map(m => (cv.inF[m] ? cv[k][m] : null));
      const spl = splitOf(cu);
      const kpis = H`<div class="kpis">
        ${tile('r-s-tr', 'Trading result', nul(trA, x => F.n(x / 1e6, 2)), MLN(), trB == null ? null : d, trB == null ? '' : `${F.dm(d)} ${vsW(cm)}`, 1, 5e4, A.spark(c.tr, b.tr, spl))}
        ${tile('r-s-util', 'Utilization', on ? F.p(a.util) : '–', '', ab.cal && on ? a.util - ab.util : null, ab.cal && on ? `${F.dpp(a.util - ab.util)} ${vsW(cm)}` : '', 1, 0.05, A.spark(c.util, b.util, spl))}
        ${tile('r-s-tce', 'TCE (per day)', on ? F.n(a.tce) : '–', 'USD', ab.cal && on ? a.tce - ab.tce : null, ab.cal && on ? `${F.dn(a.tce - ab.tce)} ${vsW(cm)}` : '', 1, 0.5, A.spark(c.tce, b.tce, spl))}
        ${tile('r-s-opexd', 'Operating expenses per day', on ? F.n(a.opexd) : '–', 'USD', ab.cal && on ? a.opexd - ab.opexd : null, ab.cal && on ? `${F.dn(a.opexd - ab.opexd)} ${vsW(cm)}` : '', -1, 0.5, A.spark(c.opexd, b.opexd, spl))}
      </div>`;
      // W&V per schip
      // geconsolideerde regels (zoals de W&V), dan de interne fees en het trading result zoals ingevuld (= kerncijfer bovenaan en Schepen)
      const LN = [['hire'], ['othr'], ['comm'], ['vex'], ['net', 'tot'], ...OPX.map(k => [k]), ['opex', 'tot'], ['tr', 'tot'], ['ic'], ['trg', 'tot2']];
      const plRows = LN.map(([k, t]) => {
        const p3 = mv(t3, k, v.id, idx), q = mv(cm, k, v.id, idx), p = mv(cu, k, v.id, idx), dd = p != null && q != null ? p - q : null, pc = dpct(p, q), key = rkey(k, v.id), nm = pn(k);
        const cx = (qq, va, vb, x) => (x == null ? '' : cxa('mv', k, v.id, ixs, qq, va, vb));
        return H`<tr class="${t || ''}"><th scope="row" class="tl">${nm}${cmMark(key)}</th><td class="c3 muted"${cx('v', t3, cu, p3)}>${nul(p3, fk)}</td><td${cx('v', cm, cu, q)}>${nul(q, fk)}</td><td${cx('v', cu, cm, p)}><b>${nul(p, fk)}</b></td><td class="${dd == null ? '' : cls(dd, 500)}"${cx('d', cu, cm, dd)}>${dd == null ? '–' : F.dk(dd)}</td><td class="cdp ${dd == null ? '' : cls(dd, 500)}"${cx('p', cu, cm, pc)}>${pc == null ? '–' : F.dp(pc)}</td><td class="ccm">${cmBtn(key, `${v.naam} · ${nm}`)}</td></tr>`;
      });
      // dagen volgens het template (Fleet plan), met de dagencontrole
      const dayRows = FPR().map(r => {
        const x3 = TV(t3, r.k, v.id, idx), xb = TV(cm, r.k, v.id, idx), xa = TV(cu, r.k, v.id, idx), dd = xa - xb, cx = (qq, va, vb) => cxa('tl', r.k, v.id, ixs, qq, va, vb);
        return H`<tr class="${r.b ? 'tot' : r.det ? 'kid' : ''}"><th scope="row" class="tl">${A.rl ? A.rl(r) : r.l}</th><td class="c3 muted"${cx('v', t3, cu)}>${F.n(x3)}</td><td${cx('v', cm, cu)}>${F.n(xb)}</td><td${cx('v', cu, cm)}><b>${F.n(xa)}</b></td><td class="${cls(dd * (r.fav || 0), 0.5)}"${cx('d', cu, cm)}>${F.dn(dd)}</td><td class="cdp"></td><td class="ccm"></td></tr>`;
      });
      const gap = B.daysGap(c), gs = idx.filter(m => c.inF[m] && gap[m]).map(m => ({ m, g: gap[m] }));
      const gapT = gs.map(x => `${MND[x.m]} (${F.n(Math.abs(x.g))} ${x.g > 0 ? L('te veel', 'too many') : L('te weinig', 'too few')})`).join(', ');
      const dchk = !on ? '' : gs.length ? H`<p class="dchk"><span class="pill err">${L('Dagencontrole', 'Days check')}</span> ${L(`De dagen tellen niet op in ${gapT}: OPEX days moeten gelijk zijn aan Calendar days. Zolang dit niet klopt, kan de business niet worden ingediend.`, `The days do not add up in ${gapT}: OPEX days must equal Calendar days. Until this is fixed, the business cannot be submitted.`)}${A.info('r-s-days')}</p>` : H`<p class="dchk"><span class="pill ok">${L('Dagencontrole', 'Days check')}</span> ${L('OPEX days = Calendar days in elke maand van de periode.', 'OPEX days = Calendar days in every month of the period.')}${A.info('r-s-days')}</p>`;
      const plTbl = H`<table class="plt"><thead><tr><th class="tl">k USD</th><th class="c3">${mk(vmk(t3, idx))}${B.vn(t3)}</th><th>${mk(vmk(cm, idx))}${B.vn(cm)}</th><th>${mk(vmk(cu, idx))}${B.vn(cu)}</th><th>Δ ${sv(cm)}</th><th class="cdp">Δ %</th><th class="ccm"><span class="sr">${L('Toelichting', 'Comment')}</span></th></tr></thead><tbody>${plRows}</tbody><tbody><tr class="g"><th class="tl" colspan="7" style="padding-top:16px;font-size:12px;color:var(--muted)">Fleet plan · ${L('dagen', 'days')}</th></tr>${dayRows}</tbody></table>`;
      // grafieken per maand
      const trS = [seriesFor(cu, mon(c, 'tr')), { name: B.vn(cm), d: mon(b, 'tr'), ...refStyle(cm) }, { name: B.vn(t3), d: mon(CV(t3, v.id), 'tr'), ...refStyle(t3) }];
      const kF = { fmt: x => F.n(x / 1000), tip: x => `${F.n(x / 1000)}k USD`, act: B.isFc(cu), h: 225, aria: L(`Trading result ${v.naam} per maand`, `Trading result ${v.naam} by month`) };
      const utilFn = colTicks({ ver: cu, name: B.vn(cu), d: mon(c, 'util') }, { name: B.vn(cm), d: mon(b, 'util') }, { max: 100, axis: x => F.n(x), tip: x => F.p(x), lab: x => F.n(x), aria: L('Utilization per maand', 'Utilization by month') });
      const rateFn = lineChart('srate', [seriesFor(cu, mon(c, 'rate').map(x => (x ? x : null))), { name: B.vn(cm), d: mon(b, 'rate').map(x => (x ? x : null)), ...refStyle(cm) }], { fmt: x => F.n(x / 1000, 1), tip: x => `${F.n(x)} USD`, zero: false, h: 190, act: B.isFc(cu), aria: L('Hire per day per maand', 'Hire per day by month') });
      const mtbl = H`<table><thead><tr><th class="tl">${L('Maand', 'Month')}</th><th>Trading result k ${sv(cu)}</th><th>${sv(cm)}</th><th>Utilization ${sv(cu)}</th><th>${sv(cm)}</th><th>Hire per day ${sv(cu)}</th><th>${sv(cm)}</th></tr></thead><tbody>${M12.map(m => H`<tr><th class="tl">${MND[m]}</th><td>${c.inF[m] ? fk(c.tr[m]) : '–'}</td><td>${b.inF[m] ? fk(b.tr[m]) : '–'}</td><td>${c.inF[m] ? F.p(c.util[m]) : '–'}</td><td>${b.inF[m] ? F.p(b.util[m]) : '–'}</td><td>${c.inF[m] ? F.n(c.rate[m]) : '–'}</td><td>${b.inF[m] ? F.n(b.rate[m]) : '–'}</td></tr>`)}</tbody></table>`;
      // operating expenses per OPEX-dag per categorie
      const od = (cv, k) => { const dd = sum(cv.OPEXD, idx); return dd ? sum(cv[k + 'A'], idx) / dd : null; };
      const ocats = OPX.map(k => ({ k, l: pn(k), a: od(c, k), b: od(b, k) }));
      const omx = Math.max(1, ...ocats.map(x => Math.max(x.a || 0, x.b || 0))) * 1.1;
      const obody = H`<div class="olist">${ocats.map(x => { const dd = x.a != null && x.b != null ? x.a - x.b : null; return H`<div class="orow" data-tip="${x.l}: ${nul(x.a, F.n)} USD · ${sv(cm)} ${nul(x.b, F.n)}"><span>${x.l}</span><span class="bul"><i style="width:${((x.a || 0) / omx) * 100}%"></i>${x.b != null ? raw(`<b style="left:${(x.b / omx) * 100}%"></b>`) : ''}</span><span class="val">${nul(x.a, F.n)}</span><span class="val ${dd == null ? '' : cls(-dd, 0.5)}">${dd == null ? '–' : F.dn(dd)}</span></div>`; })}</div>`;
      const otbl = H`<table><thead><tr><th class="tl">${L('Categorie', 'Category')}</th><th>${sv(cm)}</th><th>${sv(cu)}</th><th>Δ</th><th>Δ %</th></tr></thead><tbody>${ocats.map(x => { const dd = x.a != null && x.b != null ? x.a - x.b : null; return H`<tr><th class="tl">${x.l}</th><td>${nul(x.b, F.n)}</td><td>${nul(x.a, F.n)}</td><td class="${dd == null ? '' : cls(-dd, 0.5)}">${dd == null ? '–' : F.dn(dd)}</td><td>${x.b && x.a != null ? F.dp((x.a / x.b - 1) * 100) : '–'}</td></tr>`; })}</tbody></table>`;
      const oa = mv(cu, 'opexd', v.id, idx), ob = mv(cm, 'opexd', v.id, idx);
      // dokking en vloot
      const dkI = ver => { const rs = dkRows(ver, v.id); return rs.length ? rs.map((t, i) => H`${i ? raw('<br>') : ''}${t}`) : L('geen', 'none'); };
      const info = H`<dl class="dl2"><dt>${A.term('dokking', L('Dokking', 'Drydocking'))}</dt><dd><span class="dkl">${B.vn(cu)}: ${dkI(cu)}</span><span class="note dkl">${B.vn(cm)}: ${dkI(cm)}</span></dd><dt>${L('In de vloot', 'In the fleet')}</dt><dd>${B.vn(cu)}: ${mrange(B.data[cu].fleet[v.id])}<br><span class="note">${B.vn(cm)}: ${mrange(B.data[cm].fleet[v.id])}</span></dd><dt>${L('Crewplan', 'Crew plan')}</dt><dd>${on ? L(`${F.n(a.cfte, 1)} FTE aan boord (gemiddeld)`, `${F.n(a.cfte, 1)} FTE on board (average)`) : '–'}${ab.cal ? H`<br><span class="note">${B.vn(cm)}: ${F.n(ab.cfte, 1)} FTE</span>` : ''}</dd><dt>${L('Type en bouwjaar', 'Type and year built')}</dt><dd>${v.type} · ${v.bouw}</dd><dt>${L('Status invoer', 'Input status')}</dt><dd>${A.W(v.biz) ? A.pill(A.W(v.biz).st) : '–'} <span class="note">${bn}</span></dd></dl>`;
      // toelichtingen
      const cms = Object.entries(ST.CM).filter(([k, x]) => x && x.t && (k === 'v:' + v.id || k.startsWith('v:' + v.id + ':') || k.split(':')[3] === v.id));
      const cmH = cms.length ? H`<ul class="cml">${cms.map(([k, x]) => H`<li><p>${tr(x.t)}</p><span class="note">${x.wie}${x.op ? ` · ${td(x.op)}` : ''} · ${k.startsWith('r:') ? `${L('rapport', 'report')}: ${MM(k.split(':')[2]).l} (${tr((PER[k.split(':')[4]] || [k.split(':')[4]])[0])})` : L('invuller', 'contributor')}</span></li>`)}</ul>` : H`<p class="muted">${L('Nog geen toelichtingen bij dit schip.', 'No comments on this vessel yet.')}</p>`;
      // ranglijst binnen de business
      const rmin = Math.min(0, ...rk.map(r => r.tpd)), span = Math.max(...rk.map(r => r.tpd), 1) - rmin || 1, px = q => ((q - rmin) / span) * 100;
      const allRk = S.sRank === '1', win = rankWin(rk.length, pos - 1, allRk), cut2 = win.includes(null);
      const rank = H`<div class="rank">${win.map(i => { if (i == null) return H`<div class="rk gap" aria-hidden="true"><span></span><span class="note">…</span></div>`; const r = rk[i]; return H`<div class="rk ${r.x.id === v.id ? 'me' : ''} ${r.x.id === v.id ? '' : 'click'}" ${r.x.id === v.id ? raw('aria-current="true"') : raw(`data-act="rgo" data-to="schip" data-k="vid" data-v="${r.x.id}" role="button" tabindex="0"`)} data-tip="${i + 1}. ${r.x.naam}: ${F.n(r.tpd)} ${L('USD per kalenderdag', 'USD per calendar day')}"><span class="n">${i + 1}</span><span>${r.x.naam}</span><span class="bar"><i style="left:${Math.min(px(0), px(r.tpd))}%;width:${Math.abs(px(r.tpd) - px(0))}%"></i></span><span class="val">${F.n(r.tpd)}</span></div>`; })}</div>${rk.length > 12 ? H`<p style="margin-top:8px"><button class="btn sm" data-act="rseg" data-k="sRank" data-v="${allRk ? '0' : '1'}" aria-expanded="${allRk}">${allRk ? L('Toon alleen de top, de buren en de onderkant', 'Show only the top, the neighbours and the bottom') : L(`Toon alle ${rk.length} schepen`, `Show all ${rk.length} vessels`)}</button></p>` : ''}`;
      return H`<div class="rp"><div class="vh"><div><h1>${title}</h1><p>${v.type} · ${bn} · ${P.l} · ${B.vn(cu)} ${L('t.o.v.', 'vs')} ${B.vn(cm)}</p></div>
          <div class="acts">${shipNav(v)}<button class="btn" data-act="rgo" data-to="schepen" data-k="vid" data-v="${v.id}">${L('Bron bekijken', 'View source')}</button><button class="btn" data-act="rcm" data-key="${rkey('tr', v.id)}" data-lbl="${v.naam} · Trading result">${L('Toelichting', 'Comment')}</button></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`Alles over één schip, alleen lezen. Kies een schip met de zoeklijst (gegroepeerd per business) of blader met ‹ en › binnen de business. Bovenaan de kerncijfers voor de gekozen periode, daaronder de W&V van het schip met de regelnamen uit het vessel-template, de dagen (Fleet plan) met de ${A.term('opexdagen', 'dagencontrole')}, het verloop per maand (${A.term('ac', 'actual')}, ${A.term('bu', 'budget')}, ${A.term('fc', 'forecast')}), ${A.term('bezetting', 'Utilization')} en ${A.term('tarief', 'Hire per day')}, ${A.term('opexdag', 'operating expenses per day')} per categorie, dokking en de positie binnen de business. Wijzigen doe je via Bron bekijken.`, H`Everything about one vessel, read-only. Choose a vessel from the search list (grouped by business) or step through the business with ‹ and ›. At the top the key figures for the selected period, then the vessel's P&L with the line names from the vessel template, the days (Fleet plan) with the ${A.term('opexdagen', 'days check')}, the monthly trend (${A.term('ac', 'actual')}, ${A.term('bu', 'budget')}, ${A.term('fc', 'forecast')}), ${A.term('bezetting', 'Utilization')} and ${A.term('tarief', 'Hire per day')}, ${A.term('opexdag', 'operating expenses per day')} by category, drydocking and the position within the business. To make changes, use View source.`))}
        ${kpis}
        <div class="cols">
          <section class="card"><div class="figbar"><div><h2>${L(`W&V ${v.naam}`, `P&L ${v.naam}`)} · ${P.l}${A.info('r-s-pl')}</h2><p class="sub">${L('Duizenden USD, kosten negatief; dagen in aantallen', 'Thousands of USD, costs negative; days as numbers')}</p></div></div><div class="scroll">${plTbl}</div>${dchk}</section>
          <div class="stack16">
            <section class="card"><h2>${L('Dokking en vloot', 'Drydocking and fleet')}${A.info('r-s-dock')}</h2>${info}</section>
            <section class="card"><h2>${L('Toelichtingen', 'Comments')}</h2>${cmH}</section>
          </div>
        </div>
        ${A.figure('s-trend', H`${L(`Trading result per maand: ${B.vn(cu)} tegen ${B.vn(cm)} en ${B.vn(t3)}`, `Trading result by month: ${B.vn(cu)} against ${B.vn(cm)} and ${B.vn(t3)}`)}${A.info('r-s-trend')}`, L('Duizenden USD. Beweeg over de grafiek voor de waarden per maand.', 'Thousands of USD. Hover over the chart for the monthly values.'), H`${legendFor(cu, [cm, t3])}${A.chart(lineChart('strend', trS, kF))}`, mtbl)}
        <div class="cols2">
          ${A.figure('s-util', H`${L('Utilization per maand', 'Utilization by month')}${A.info('r-s-util-ch')}`, L(`Staaf = ${B.vn(cu)}, rood streepje = ${B.vn(cm)}. Employed days ÷ operational days, in procenten.`, `Bar = ${B.vn(cu)}, red tick = ${B.vn(cm)}. Employed days ÷ operational days, in percent.`), A.chart(utilFn), mtbl)}
          ${A.figure('s-rate', H`${L('Hire per day per maand', 'Hire per day by month')}${A.info('r-s-rate-ch')}`, L('Duizenden USD per employed day; de as begint niet bij nul.', 'Thousands of USD per employed day; the axis does not start at zero.'), H`${legendFor(cu, [cm])}${A.chart(rateFn)}`, mtbl)}
        </div>
        <div class="cols2">
          ${A.figure('s-opex', H`${L(`Operating expenses per day ${nul(oa, F.n)} USD, ${ob ? F.dp((oa / ob - 1) * 100) : '–'} ${vsW(cm)}`, `Operating expenses per day ${nul(oa, F.n)} USD, ${ob ? F.dp((oa / ob - 1) * 100) : '–'} ${vsW(cm)}`)}${A.info('r-s-opex')}`, L(`Per categorie, USD per OPEX day. Balk = ${B.vn(cu)}, streepje = ${B.vn(cm)}; laatste kolom = Δ.`, `By category, USD per OPEX day. Bar = ${B.vn(cu)}, tick = ${B.vn(cm)}; last column = Δ.`), obody, otbl)}
          ${A.figure('s-rank', H`${pos ? L(`Nummer ${pos} van ${rk.length} binnen ${bn} in trading result per dag`, `Number ${pos} of ${rk.length} within ${bn} on trading result per day`) : L('Positie binnen de business', 'Position within the business')}${A.info('r-s-rank')}`, L(`Trading result per kalenderdag in USD, ${B.vn(cu)}, ${perLow(P.l)}, alle schepen van ${bn}.${cut2 ? ' De top, de buren van dit schip en de onderkant; de tabelweergave toont alle schepen.' : ''} Klik op een schip om het te bekijken.`, `Trading result per calendar day in USD, ${B.vn(cu)}, ${perLow(P.l)}, all vessels of ${bn}.${cut2 ? ' The top, this vessel’s neighbours and the bottom; the table view shows every vessel.' : ''} Click a vessel to view it.`), rank, H`<table><thead><tr><th class="tl">#</th><th class="tl">${L('Schip', 'Vessel')}</th><th>USD</th></tr></thead><tbody>${rk.map((r, i) => H`<tr><td class="tl">${i + 1}</td><th class="tl">${r.x.naam}</th><td>${F.n(r.tpd)}</td></tr>`)}</tbody></table>`)}
        </div></div>`;
    },
    after
  };

  /* ---------- kostenplaatsanalyse ---------- */
  V.kostenplaats = {
    render() {
      fresh();
      const k = CC.find(x => x.id === S.cc) || CC[0], P = per(), idx = P.idx, cu = S.ver, cm = cmp(), t3 = third(), f = 'cc:' + k.id;
      const c = CCc(cu, k.id), b = CCc(cm, k.id);
      const ga = ver => mv(ver, 'ga', f, idx), fte = ver => mv(ver, 'fte', f, idx), gpf = ver => mv(ver, 'gpf', f, idx);
      const gA = ga(cu), gB = ga(cm), d = gA - gB;
      const title = L(`${ccName(k.id)}: G&A ${perLow(P.l)} ${F.m(-gA)}, ${F.m(Math.abs(d))} ${d < 0 ? 'hoger' : 'lager'} dan ${vw(cm)}`, `${ccName(k.id)}: G&A, ${perLow(P.l)}: ${F.m(-gA)}, ${F.m(Math.abs(d))} ${d < 0 ? 'higher' : 'lower'} than ${vw(cm)}`);
      const w = A.W(k.ent); // status per entiteit: de entiteit dient al haar kostenplaatsen in één keer in
      const kpis = H`<div class="kpis">
        ${A.kpi(H`${L('G&A-kosten', 'G&A costs')}${A.info('r-k-tot')}`, F.n(-gA / 1000), 'k USD', Math.round(d / 1000) === 0 ? L(`gelijk aan ${vw(cm)}`, `in line with ${vw(cm)}`) : L(`${F.n(Math.abs(d) / 1000)}k ${d < 0 ? 'hoger' : 'lager'} dan ${vw(cm)}`, `${F.n(Math.abs(d) / 1000)}k ${d < 0 ? 'higher' : 'lower'} than ${vw(cm)}`), cls(d, 500), A.spark(c.tot, b.tot, splitOf(cu)))}
        ${A.kpi(H`${L('FTE (gemiddeld)', 'FTE (average)')}${A.info('r-k-fte')}`, F.n(fte(cu), 1), 'FTE', `${F.dn(fte(cu) - fte(cm), 1)} ${vsW(cm)}`, cls(-(fte(cu) - fte(cm)), 0.05), A.spark(c.fte, b.fte, splitOf(cu)))}
        ${A.kpi(H`${L('G&A per FTE per maand', 'G&A per FTE per month')}${A.info('r-k-gpf')}`, F.n(gpf(cu)), 'USD', `${gpf(cm) ? F.dp((gpf(cu) / gpf(cm) - 1) * 100) : '–'} ${vsW(cm)}`, cls(-(gpf(cu) - gpf(cm)), 0.5), A.spark(c.gpf, b.gpf, splitOf(cu)))}
        ${A.kpi(H`${L('Status invoer', 'Input status')}${A.info('r-k-st')}`, w ? raw(A.pill(w.st).s) : '–', '', `${L('entiteit', 'entity')} ${k.ent}${w && w.t ? ` · ${td(w.t)} · ${w.wie}` : ` · ${L('nog niet ingediend', 'not submitted yet')}`}`, '')}
      </div>`;
      const CATS = [['sal', L('Salarissen', 'Salaries'), 'kid'], ['soc', L('Sociale lasten', 'Social charges'), 'kid'], ['othp', L('Overige personeelskosten', 'Other staff costs'), 'kid'], ['pers', tr('Personeelskosten'), 'tot'], ['huis', tr('Huisvesting')], ['ict', tr('ICT en licenties')], ['adv', tr('Advies en audit')], ['reis', tr('Reizen')], ['ovk', tr('Overige kosten')], ['tot', L('Totaal G&A', 'Total G&A'), 'tot2']];
      const cv = (ver, key) => -sum(CCc(ver, k.id)[key], idx);
      const rows = CATS.map(([key, l, t]) => {
        const p3 = cv(t3, key), q = cv(cm, key), p = cv(cu, key), dd = p - q, pc = dpct(p, q), plk = { pers: 'pers', huis: 'huis', ict: 'ict', adv: 'adv', reis: 'reis', ovk: 'ovk', tot: 'ga' }[key], rk = plk ? rkey(plk, f) : null;
        const cx = (qq, va, vb) => cxa('cc', key, k.id, ix(idx), qq, va, vb);
        return H`<tr class="${t || ''}"><th scope="row" class="tl">${l}${rk ? cmMark(rk) : ''}</th><td class="c3 muted"${cx('v', t3, cu)}>${fk(p3)}</td><td${cx('v', cm, cu)}>${fk(q)}</td><td${cx('v', cu, cm)}><b>${fk(p)}</b></td><td class="${cls(dd, 500)}"${cx('d', cu, cm)}>${F.dk(dd)}</td><td class="cdp ${cls(dd, 500)}"${pc == null ? '' : cx('p', cu, cm)}>${pc == null ? '–' : F.dp(pc)}</td><td class="ccm">${rk ? cmBtn(rk, `${ccName(k.id)} · ${l}`) : ''}</td></tr>`;
      });
      const tbl = H`<table class="plt"><thead><tr><th class="tl">k USD</th><th class="c3">${mk(vmk(t3, idx))}${B.vn(t3)}</th><th>${mk(vmk(cm, idx))}${B.vn(cm)}</th><th>${mk(vmk(cu, idx))}${B.vn(cu)}</th><th>Δ ${sv(cm)}</th><th class="cdp">Δ %</th><th class="ccm"><span class="sr">${L('Toelichting', 'Comment')}</span></th></tr></thead><tbody>${rows}</tbody></table>`;
      const cats = CATS.filter(x => !x[2]).concat([['sal', L('Salarissen', 'Salaries')], ['soc', L('Sociale lasten', 'Social charges')], ['othp', L('Overige personeelskosten', 'Other staff costs')]]).map(([key, l]) => ({ l, v: cv(cu, key) - cv(cm, key) })).filter(x => Math.abs(x.v) >= 500).sort((p, q) => Math.abs(q.v) - Math.abs(p.v));
      const fteFn = colTicks({ ver: cu, name: B.vn(cu), d: c.fte.slice() }, { name: B.vn(cm), d: b.fte.slice() }, { axis: x => F.n(x), tip: x => F.n(x, 1) + ' FTE', lab: x => F.n(x, x % 1 ? 1 : 0), aria: L('FTE per maand', 'FTE by month') });
      const gpfFn = lineChart('kgpf', [seriesFor(cu, c.gpf.slice()), { name: B.vn(cm), d: b.gpf.slice(), ...refStyle(cm) }, { name: B.vn(t3), d: CCc(t3, k.id).gpf.slice(), ...refStyle(t3) }], { fmt: x => F.n(x / 1000, 1), tip: x => `${F.n(x)} USD`, zero: false, h: 205, act: B.isFc(cu), aria: L('G&A per FTE per maand', 'G&A per FTE by month') });
      const mtbl = H`<table><thead><tr><th class="tl">${L('Maand', 'Month')}</th><th>FTE ${sv(cu)}</th><th>${L('waarvan inhuur', 'of which contractors')}</th><th>FTE ${sv(cm)}</th><th>${L('G&A per FTE', 'G&A per FTE')} ${sv(cu)}</th><th>${sv(cm)}</th><th>G&A k ${sv(cu)}</th><th>${sv(cm)}</th></tr></thead><tbody>${M12.map(m => H`<tr><th class="tl">${MND[m]}</th><td${cxa('fte', 'cc:' + k.id, 'fte', m, 'end', 'v', cu, cm)}>${F.n(c.fte[m], 1)}</td><td${cxa('fte', 'cc:' + k.id, 'ext', m, 'end', 'v', cu, cm)}>${F.n(c.ext[m], 1)}</td><td${cxa('fte', 'cc:' + k.id, 'fte', m, 'end', 'v', cm, cu)}>${F.n(b.fte[m], 1)}</td><td>${F.n(c.gpf[m])}</td><td>${F.n(b.gpf[m])}</td><td>${fk(c.tot[m])}</td><td>${fk(b.tot[m])}</td></tr>`)}</tbody></table>`;
      const cms = Object.entries(ST.CM).filter(([key, x]) => x && x.t && (key === 'cc:' + k.id || key.split(':')[3] === 'cc' + k.id));
      const cmH = cms.length ? H`<ul class="cml">${cms.map(([key, x]) => H`<li><p>${tr(x.t)}</p><span class="note">${x.wie}${x.op ? ` · ${td(x.op)}` : ''} · ${key.startsWith('r:') ? L('rapport', 'report') : L('invuller', 'contributor')}</span></li>`)}</ul>` : H`<p class="muted">${L('Nog geen toelichtingen bij deze kostenplaats.', 'No comments on this cost centre yet.')}</p>`;
      // Alle kostenplaatsen, gegroepeerd per entiteit (status per entiteit, budgethouder per kostenplaats)
      const ovRow = f => { const a = mv(cu, 'ga', f, idx), q = mv(cm, 'ga', f, idx); return { f, a, q, d: a - q, fte: mv(cu, 'fte', f, idx), ext: fteOf(cu, f, 'ext', idx, 'avg') }; };
      const ocx = (r, m, q, va, vb) => cxa('mv', m, r.f, ix(idx), q, va, vb);
      const ovCells = r => H`<td${ocx(r, 'ga', 'v', cm, cu)}>${fk(r.q)}</td><td${ocx(r, 'ga', 'v', cu, cm)}>${fk(r.a)}</td><td class="${cls(r.d, 500)}"${ocx(r, 'ga', 'd', cu, cm)}>${F.dk(r.d)}</td><td${ocx(r, 'fte', 'v', cu, cm)}>${F.n(r.fte, 1)}</td><td${cxa('fte', r.f.replace('ent:', 'e:'), 'ext', ix(idx), 'avg', 'v', cu, cm)}>${F.n(r.ext, 1)}</td>`;
      const ovz = H`<table class="kpt kovz"><thead><tr><th class="tl">${L('Kostenplaats', 'Cost centre')}</th><th>${sv(cm)}</th><th>${sv(cu)}</th><th>Δ</th><th>${L('FTE gem.', 'FTE avg.')}</th><th>${L('waarvan inhuur', 'of which contractors')}</th><th class="tl">${L('Budgethouder', 'Budget holder')}</th></tr></thead><tbody>${ENTS().filter(e => entCCs(e.id).length).map(e => {
        const ew = A.W(e.id), er = ovRow('ent:' + e.id);
        return H`<tr class="g"><th class="tl" colspan="7"><span class="stk">${entLbl(e.id)}</span> ${ew && ew.st !== 'nvt' ? A.pill(ew.st) : ''} <span class="note">${L('invuller', 'contributor')} ${e.wie}</span></th></tr>${entCCs(e.id).map(id => { const r = ovRow('cc:' + id), me = id === k.id; return H`<tr class="${me ? 'sel' : 'click'}" ${me ? raw('aria-current="true"') : raw(`data-act="rgo" data-to="kostenplaats" data-k="cc" data-v="${esc(id)}"`)}><th scope="row" class="tl">${me ? H`<b>${ccName(id)}</b>` : H`<button class="lnk" data-act="rgo" data-to="kostenplaats" data-k="cc" data-v="${id}">${ccName(id)}</button>`}</th>${ovCells(r)}<td class="tl">${A.CCW[id] || '–'}</td></tr>`; })}<tr class="tot"><th scope="row" class="tl">${L(`Totaal ${e.id}`, `Total ${e.id}`)}</th>${ovCells(er)}<td></td></tr>`;
      })}</tbody></table>`;
      return H`<div class="rp"><div class="vh"><div><h1>${title}</h1><p>${P.l} · ${B.vn(cu)} ${L('t.o.v.', 'vs')} ${B.vn(cm)} · ${L('entiteit', 'entity')} ${entLbl(k.ent)} · ${L('budgethouder', 'budget holder')} ${A.CCW[k.id] || '–'}</p></div>
          <div class="acts">${ccPick(k.id)}<button class="btn" data-act="rgo" data-to="ga" data-k="cc" data-v="${k.id}">${L('Bron bekijken', 'View source')}</button><button class="btn" data-act="rcm" data-key="${rkey('ga', f)}" data-lbl="${ccName(k.id)} · G&A">${L('Toelichting', 'Comment')}</button></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`Alles over één ${A.term('kostenplaats', 'kostenplaats')}, alleen lezen. ${A.term('ga', 'G&A')} per categorie tegen de vergelijkingsversie, het verloop van ${A.term('fte', 'FTE')} en G&A per FTE, en de toelichtingen. De G&A wordt per ${A.term('entiteit', 'entiteit')} ingediend; de ${A.term('budgethouder', 'budgethouder')} is verantwoordelijk voor de kostenplaats. Kosten zijn hier negatief zoals in de W&V: een positieve Δ betekent lagere kosten.`, H`Everything about one ${A.term('kostenplaats', 'cost centre')}, read-only. ${A.term('ga', 'G&A')} by category against the comparison version, the trend in ${A.term('fte', 'FTE')} and G&A per FTE, and the comments. G&A is submitted per ${A.term('entiteit', 'entity')}; the ${A.term('budgethouder', 'budget holder')} is responsible for the cost centre. Costs are negative here, as in the P&L: a positive Δ means lower costs.`))}
        ${kpis}
        <div class="cols">
          <section class="card"><div class="figbar"><div><h2>${L('G&A per categorie', 'G&A by category')} · ${P.l}${A.info('r-k-cat')}</h2><p class="sub">${L('Duizenden USD, kosten negatief', 'Thousands of USD, costs negative')}</p></div></div><div class="scroll">${tbl}</div></section>
          <div class="stack16">
            ${A.figure('k-delta', H`${L('Waar de afwijking zit', 'Where the variance is')}${A.info('r-k-delta')}`, L(`Δ per categorie ${vsW(cm)}, k USD. Blauw = lagere kosten.`, `Δ by category ${vsW(cm)}, k USD. Blue = lower costs.`), cats.length ? A.hbars(cats) : H`<p class="muted">${L('Geen afwijkingen van betekenis.', 'No meaningful variances.')}</p>`, H`<table><tbody>${cats.map(x => H`<tr><th class="tl">${x.l}</th><td class="${cls(x.v, 500)}">${F.dk(x.v)}</td></tr>`)}</tbody></table>`)}
            <section class="card"><h2>${L('Toelichtingen', 'Comments')}</h2>${cmH}</section>
          </div>
        </div>
        <div class="cols2">
          ${A.figure('k-fte', H`${L('FTE per maand', 'FTE by month')}${A.info('r-k-fte-ch')}`, L(`Staaf = ${B.vn(cu)}, rood streepje = ${B.vn(cm)}.`, `Bar = ${B.vn(cu)}, red tick = ${B.vn(cm)}.`), A.chart(fteFn), mtbl)}
          ${A.figure('k-gpf', H`${L('G&A per FTE per maand', 'G&A per FTE by month')}${A.info('r-k-gpf-ch')}`, L('Duizenden USD; de as begint niet bij nul.', 'Thousands of USD; the axis does not start at zero.'), H`${legendFor(cu, [cm, t3])}${A.chart(gpfFn)}`, mtbl)}
        </div>
        <section class="card"><h2>${L('Alle kostenplaatsen per entiteit', 'All cost centres by entity')}${A.info('r-k-ovz')}</h2><p class="sub">${L(`G&A ${perLow(P.l)}, k USD, kosten negatief; FTE gemiddeld over de periode, waarvan inhuur. De status geldt per entiteit; de budgethouder per kostenplaats. Klik op een naam om te wisselen.`, `G&A, ${perLow(P.l)}, k USD, costs negative; FTE averaged over the period, of which contractors. Status applies per entity; the budget holder per cost centre. Click a name to switch.`)}</p><div class="scroll">${ovz}</div></section></div>`;
    },
    after
  };

  /* ---------- scenario's ---------- */
  const SL = [
    ['rate', ['Hire per day', 'Hire per day'], -20, 20, 1, v => F.dp(v, 0)],
    ['util', ['Utilization', 'Utilization'], -10, 10, 0.5, v => F.dpp(v)],
    ['opex', ['Operating expenses per day', 'Operating expenses per day'], -10, 15, 1, v => F.dp(v, 0)],
    ['ga', ['G&A-kosten', 'G&A costs'], -10, 15, 1, v => F.dp(v, 0)],
    ['fx', ['Koers EUR in USD', 'EUR/USD rate'], 1.0, 1.25, 0.01, v => F.n(v, 2)]
  ];
  const PRESET = { base: { rate: 0, util: 0, opex: 0, ga: 0, fx: 1.1 }, opt: { rate: 5, util: 2, opex: -2, ga: 0, fx: 1.05 }, pes: { rate: -8, util: -4, opex: 4, ga: 3, fx: 1.18 } };
  const nrOf = sc => sum(B.pl('FC', 'all', sc).nr);
  const scRef = () => (cmp() !== 'FC' ? cmp() : 'BU');
  function scResults() {
    const sc = S.sc, base = B.pl('FC'), scn = B.pl('FC', 'all', sc), ref = scRef(), bu = B.pl(ref);
    const t = (P, k) => sum(P[k]);
    const cash = B.cash('FC'), dEb = M12.map(m => scn.ebitda[m] - base.ebitda[m]);
    const qEnd = cash.map((r, q) => r.end + sum(dEb, M12.filter(m => m <= q * 3 + 2)));
    const low = Math.min(...qEnd), lowQ = qEnd.indexOf(low) + 1;
    let be = null;
    const f = x => nrOf({ ...sc, rate: x });
    let lo = -60, hi = 60;
    const flo = f(lo), fhi = f(hi);
    if (flo < 0 && fhi > 0) { for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, fm = f(mid); if (fm < 0) lo = mid; else hi = mid; } be = (lo + hi) / 2; }
    const tile = (l, k) => { const v = t(scn, k), b = t(base, k), u = t(bu, k); return A.kpi(l, F.n(v / 1e6, 1), MLN(), H`${F.dm(v - b)} ${L('t.o.v. FC1', 'vs FC1')} · ${F.dm(v - u)} ${vsW(ref)}`, cls(v - b, 5e4)); };
    const under = low < B.CASH.min;
    return H`<h2 class="sr">${L('Uitkomst', 'Outcome')}</h2><div class="kpis">${tile(H`${L('Netto resultaat', 'Net result')}${A.info('r-sc-out')}`, 'nr')}${tile('EBITDA', 'ebitda')}${tile(pn('tr'), 'tr')}${A.kpi(L('Laagste kasstand (indicatie)', 'Lowest cash balance (indicative)'), F.n(low / 1e6, 1), MLN(), `Q${lowQ} · ${under ? L('onder het convenant', 'below the covenant') : F.m(low - B.CASH.min) + L(' boven convenant', ' above covenant')}`, under ? 'neg' : '')}</div>
      <p class="uitleg" style="${be != null && be > -3 ? 'background:var(--warn-soft)' : ''}">${be == null ? L('Het netto resultaat blijft binnen een bandbreedte van ±60% in hire per day aan één kant van nul.', 'Net result stays on one side of zero across a hire-per-day range of ±60%.') : L(`Met de andere instellingen zoals ze nu staan, wordt het netto resultaat nul bij een hire per day van ${F.dp(be)} t.o.v. FC1 (vanaf april). Dat is het break-evenpunt voor de rest van het jaar.`, `With the other settings as they are now, net result reaches zero at a hire per day of ${F.dp(be)} vs FC1 (from April). That is the break-even point for the rest of the year.`)}</p>`;
  }
  CHGH.sc = el => {
    const k = el.dataset.k.replace('sc-', ''), d = SL.find(x => x[0] === k);
    S.sc[k] = +el.value;
    const out = $('#out-' + k); if (out) out.textContent = d[5](S.sc[k]);
    const r = $('#scout'); if (r) r.innerHTML = scResults().s;
  };
  ACT.preset = el => { S.sc = { ...PRESET[el.dataset.v] }; A.render(true); };
  ACT.scsave = async () => {
    const fd = await A.ask(L('Scenario bewaren', 'Save scenario'), H`<label>${L('Naam', 'Name')}<input type="text" name="n" required maxlength="40" autocomplete="off" placeholder="${L('Bijvoorbeeld: zwakke offshoremarkt', 'For example: weak offshore market')}"></label>`, L('Bewaren', 'Save'));
    if (!fd) return;
    ST.SCN.unshift({ naam: String(fd.get('n')).trim(), sc: { ...S.sc }, nr: nrOf(S.sc), eb: sum(B.pl('FC', 'all', S.sc).ebitda), wie: who(), t: A.nowStr() });
    A.changed(); A.toast(L('Scenario bewaard', 'Scenario saved'));
  };
  ACT.scapply = el => { S.sc = { ...ST.SCN[+el.dataset.i].sc }; A.render(true); };
  ACT.scdel = el => { ST.SCN.splice(+el.dataset.i, 1); A.changed(); };
  V.scenario = {
    render() {
      const sc = S.sc, base = nrOf(null), fx = (a, b) => `${F.n(a, 2)} / ${F.n(b, 2)}`;
      const drivers = [['Hire per day ±10%', { rate: -10 }, { rate: 10 }, '−10%', '+10%', 'rate'], ['Utilization ±5 pp', { util: -5 }, { util: 5 }, '−5 pp', '+5 pp', 'util'], ['Operating expenses per day ±5%', { opex: 5 }, { opex: -5 }, '+5%', '−5%', 'opex'], ['G&A ±5%', { ga: 5 }, { ga: -5 }, '+5%', '−5%', 'ga'], [L(`Koers EUR ${fx(1.2, 1)}`, `EUR rate ${fx(1.2, 1)}`), { fx: 1.2 }, { fx: 1.0 }, F.n(1.2, 2), F.n(1, 2), 'fx']]
        .map(([l, a, b, la, lb, k]) => { const va = nrOf({ ...PRESET.base, ...a }) - base, vb = nrOf({ ...PRESET.base, ...b }) - base; return { l, k, lo: Math.min(va, vb), hi: Math.max(va, vb), llo: va < vb ? la : lb, lhi: va < vb ? lb : la }; })
        .sort((x, y) => y.hi - y.lo - (x.hi - x.lo));
      const tm = Math.max(...drivers.map(d => Math.max(Math.abs(d.lo), Math.abs(d.hi))));
      const tor = H`<div class="tor">${drivers.map(d => H`<div class="tr3" data-tip="${d.l}\n${d.llo}: ${F.dm(d.lo)} · ${d.lhi}: ${F.dm(d.hi)}"><span class="l">${d.l}</span><span class="a">${d.lo < 0 ? raw(`<i style="width:${(Math.abs(d.lo) / tm) * 100}%;background:var(--bad)">${Math.abs(d.lo) / tm > 0.3 ? esc(d.llo) : ''}</i>`) : ''}</span><span class="b">${d.hi > 0 ? raw(`<i style="width:${(d.hi / tm) * 100}%;background:var(--good)">${d.hi / tm > 0.3 ? esc(d.lhi) : ''}</i>`) : ''}</span><span class="r">${F.m(d.hi - d.lo)}</span></div>`)}</div><p class="note" style="margin-top:10px">${L('Lees per regel: links het effect van de ongunstige kant, rechts van de gunstige. Beweeg over een balk voor de waarden.', 'Read each row: the left bar is the effect of the unfavourable side, the right bar of the favourable side. Hover over a bar for the values.')}</p>`;
      const torTbl = H`<table><thead><tr><th class="tl">${L('Aanname', 'Assumption')}</th><th>${L('Laag', 'Low')}</th><th>${L('Hoog', 'High')}</th><th>${L('Bandbreedte', 'Range')}</th></tr></thead><tbody>${drivers.map(d => H`<tr><th class="tl">${d.l}</th><td class="${cls(d.lo, 5e4)}">${F.dm(d.lo)}</td><td class="${cls(d.hi, 5e4)}">${F.dm(d.hi)}</td><td>${F.m(d.hi - d.lo)}</td></tr>`)}</tbody></table>`;
      const top = drivers[0], TOPN = { rate: ['Hire per day is', 'Hire per day is'], util: ['Utilization is', 'Utilization is'], opex: ['Operating expenses per day zijn', 'Operating expenses per day are'], ga: ['De G&A-kosten zijn', 'G&A costs are'], fx: ['De EUR-koers is', 'The EUR rate is'] }[top.k];
      return H`<div class="rp"><div class="vh"><div><h1>${L(`${TOPN[0]} de grootste onzekerheid voor het netto resultaat (bandbreedte ${F.m(top.hi - top.lo)})`, `${TOPN[1]} the biggest uncertainty for net result (range ${F.m(top.hi - top.lo)})`)}</h1><p>${L(`Scenario’s op FC1 2027 · alleen de forecastmaanden april t/m december veranderen · vergeleken met ${B.vn(scRef())}`, `Scenarios on FC1 2027 · only the forecast months April to December change · compared with ${B.vn(scRef())}`)}</p></div><div class="acts"><button class="btn" data-act="preset" data-v="base">${L('Basis', 'Base')}</button><button class="btn" data-act="preset" data-v="opt">${L('Optimistisch', 'Optimistic')}</button><button class="btn" data-act="preset" data-v="pes">${L('Pessimistisch', 'Pessimistic')}</button><button class="btn pri" data-act="scsave">${L('Scenario bewaren', 'Save scenario')}</button></div></div>
        ${A.uitleg(L(H`Schuif aan de belangrijkste aannames en zie direct het effect. Een hogere EUR-koers maakt de kosten in euro (bemanning deels, kantoor grotendeels) duurder in USD. Een ${A.term('scenario', 'scenario')} verandert de forecast niet; bewaar het om te vergelijken. Het ${A.term('tornado', 'tornadodiagram')} laat zien welke aanname het zwaarst weegt. Scenario’s rekenen altijd over het hele jaar FC1, los van de gekozen periode.`, H`Move the key assumptions and see the effect straight away. A higher EUR rate makes euro costs (part of crew, most of the office) more expensive in USD. A ${A.term('scenario', 'scenario')} does not change the forecast; save it to compare. The ${A.term('tornado', 'tornado chart')} shows which assumption weighs most. Scenarios always cover the full FC1 year, regardless of the selected period.`))}
        <div class="cols"><section class="card"><h2>${L('Aannames', 'Assumptions')}</h2><p class="sub">${L('Ten opzichte van FC1 2027', 'Relative to FC1 2027')}</p>
          ${SL.map(([k, l, mn, mx, st, fmt]) => H`<div class="sl"><label for="sl-${k}">${L(...l)}</label><input type="range" id="sl-${k}" min="${mn}" max="${mx}" step="${st}" value="${sc[k]}" data-inp="sc" data-k="sc-${k}"><output id="out-${k}" for="sl-${k}">${fmt(sc[k])}</output></div>`)}
          <p class="note">${L(`Budgetkoers ${F.n(1.1, 2)}. Utilization verschuift dagen tussen employed en unemployed (regular, hot en cold lay-up) binnen de operational days. Operating expenses per day verandert de opex-bedragen; de C&O fee beweegt mee met de gross revenue.`, `Budget rate ${F.n(1.1, 2)}. Utilization moves days between employed and unemployed (regular, hot and cold lay-up) within the operational days. Operating expenses per day changes the opex amounts; the C&O fee moves with gross revenue.`)}</p></section>
          <section class="card" id="scout" aria-live="polite">${scResults()}</section></div>
        <div class="cols2" style="margin-top:16px">
          ${A.figure('tornado', H`${L('Welke aanname weegt het zwaarst', 'Which assumption weighs most')}${A.info('r-tornado')}`, L(`Effect op het netto resultaat t.o.v. FC1 (${F.m(base)}). Rood = lager, blauw = hoger.`, `Effect on net result vs FC1 (${F.m(base)}). Red = lower, blue = higher.`), tor, torTbl)}
          <section class="card"><h2>${L('Bewaarde scenario’s', 'Saved scenarios')}</h2><p class="sub">${ST.SCN.length ? L(`${ST.SCN.length} bewaard in deze browser`, `${ST.SCN.length} saved in this browser`) : L('Nog niets bewaard', 'Nothing saved yet')}</p>
            ${ST.SCN.length ? H`<div class="scroll"><table><thead><tr><th class="tl">${L('Naam', 'Name')}</th><th>${L('Netto resultaat', 'Net result')}</th><th>EBITDA</th><th class="tl">${L('Aannames', 'Assumptions')}</th><th></th></tr></thead><tbody>${ST.SCN.map((x, i) => H`<tr><th class="tl">${x.naam}<br><span class="note">${x.wie} · ${td(x.t)}</span></th><td>${F.m(x.nr)}</td><td>${F.m(x.eb)}</td><td class="tl note">hire per day ${F.dp(x.sc.rate, 0)} · utilization ${F.dpp(x.sc.util)} · opex ${F.dp(x.sc.opex, 0)} · G&A ${F.dp(x.sc.ga, 0)} · ${L('koers', 'FX')} ${F.n(x.sc.fx, 2)}</td><td><button class="btn sm" data-act="scapply" data-i="${i}">${L('Toepassen', 'Apply')}</button> <button class="btn sm" data-act="scdel" data-i="${i}" aria-label="${L('Verwijder', 'Delete')} ${x.naam}">${L('Verwijderen', 'Delete')}</button></td></tr>`)}</tbody></table></div>` : H`<p class="muted">${L('Stel de schuifjes in en kies Scenario bewaren. Zo kun je bijvoorbeeld een zwakke offshoremarkt naast een basisscenario leggen.', 'Set the sliders and choose Save scenario. That way you can, for example, put a weak offshore market next to a base case.')}</p>`}</section>
        </div></div>`;
    },
    after
  };

  /* ---------- trend & nauwkeurigheid ---------- */
  V.trend = {
    render() {
      fresh();
      const k = S.trM, cum = S.trCum === '1', cu = S.ver, cm = cmp(), t3 = third(), P = per();
      const ML = { net: pn('net'), tr: pn('tr'), ebitda: 'EBITDA', nr: L('Netto resultaat', 'Net result') };
      const ser = ver => { const d = PL(ver, 'all')[k].slice(); if (cum) for (let i = 1; i < 12; i++) d[i] += d[i - 1]; return d; };
      const dc = ser(cu), dm = ser(cm), d3 = ser(t3);
      const series = [{ name: B.vn(t3), d: d3, ...refStyle(t3) }, { name: B.vn(cm), d: dm, ...refStyle(cm) }, seriesFor(cu, dc)];
      const pa = sum(PL(cu, 'all')[k], P.idx), pb = sum(PL(cm, 'all')[k], P.idx);
      const act = sum(B.pl('PY').ebitda), vers = [['Budget 2026', 1.12, 'bu'], ['FC1 2026', 1.07, 'fc'], ['FC2 2026', 1.03, 'fc'], ['FC3 2026', 0.995, 'fc']].map(([n, f, t]) => ({ n, v: act * f, t, e: (f - 1) * 100 }));
      const OUT = L('Uitkomst', 'Outcome');
      const accFn = w => {
        const h = 225, pl = 46, pr = 74, pt = 28, pb = 30, pw = w - pl - pr, ph = h - pt - pb, sc = nice(0, Math.max(act, ...vers.map(v => v.v)) * 1.05);
        const y = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph, slot = pw / vers.length, bw = Math.min(64, slot * 0.5);
        const [hid, defs] = hatchDef();
        let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${esc(L('EBITDA-prognoses 2026 tegen de uitkomst', '2026 EBITDA forecasts against the outcome'))}">${defs}`;
        for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${esc(F.n(t / 1e6, 0))}</text>`;
        vers.forEach((v, i) => {
          const cx = pl + slot * (i + 0.5);
          s += `<rect x="${cx - bw / 2}" y="${y(v.v)}" width="${bw}" height="${y(0) - y(v.v)}" rx="2" style="fill:${v.t === 'bu' ? 'var(--card)' : `url(#${hid})`};stroke:var(--ink);stroke-width:1.5" data-tip="${esc(`${v.n}: ${F.m(v.v)}\n${OUT}: ${F.m(act)} · ${L('afwijking', 'variance')} ${F.dp(v.e)}`)}"/>`;
          s += `<text class="lab" x="${cx}" y="${y(v.v) - 8}" text-anchor="middle">${esc(F.dp(v.e))}</text><text x="${cx}" y="${h - 10}" text-anchor="middle"${slot < 70 ? ' style="font-size:10px"' : ''}>${esc(slot < 70 ? v.n.replace(' 2026', '') : v.n)}</text>`;
        });
        s += `<line class="axis" x1="${pl}" x2="${w - pr}" y1="${y(0)}" y2="${y(0)}"/><line x1="${pl}" x2="${w - pr + 4}" y1="${y(act)}" y2="${y(act)}" style="stroke:var(--ink);stroke-width:2"/><text x="${w - pr + 8}" y="${y(act) - 2}" class="lab">${esc(OUT)}</text><text x="${w - pr + 8}" y="${y(act) + 13}">${esc(F.m(act))}</text>`;
        return s + '</svg>';
      };
      const q1 = BIZ.map(b => { const f = sum(B.pl('FC', b.id).trg, [0, 1, 2]), u = sum(B.pl('BU', b.id).trg, [0, 1, 2]); return { l: b.naam, f, u, e: f ? ((u - f) / Math.abs(f)) * 100 : 0 }; });
      const mkm = (ver, m) => (B.isFc(ver) ? (m <= LAST ? '(A)' : '(F)') : '');
      const tTbl = H`<table><thead><tr><th class="tl">${L('Maand', 'Month')}</th><th>${B.vn(cu)}</th><th>${B.vn(cm)}</th><th>${B.vn(t3)}</th></tr></thead><tbody>${M12.map(m => H`<tr><th class="tl">${MND[m]} ${mkm(cu, m)}</th><td>${fk(dc[m])}</td><td>${fk(dm[m])}</td><td>${fk(d3[m])}</td></tr>`)}</tbody></table>`;
      const dd = pa - pb;
      const h1 = L(`${ML[k]} ${perLow(P.l)} ${F.m(Math.abs(dd))} ${dd < 0 ? 'onder' : 'boven'} ${vw(cm)}`, `${ML[k]}, ${perLow(P.l)}: ${F.m(Math.abs(dd))} ${dd < 0 ? 'below' : 'above'} ${vw(cm)}`);
      return H`<div class="rp"><div class="vh"><div><h1>${h1}</h1><p>${L(`${B.vn(cu)} naast ${B.vn(cm)} en ${B.vn(t3)}${B.isFc(cu) ? '; actual doorgetrokken, forecast gestippeld' : ''}`, `${B.vn(cu)} alongside ${B.vn(cm)} and ${B.vn(t3)}${B.isFc(cu) ? '; actual solid, forecast dashed' : ''}`)}</p></div></div>
        ${A.uitleg(L(H`Trend en ${A.term('nauwkeurigheid', 'voorspelkracht')}. Bovenaan het verloop per maand over het hele jaar (de kop gebruikt de gekozen periode). Daaronder hoe goed eerdere versies de uitkomst voorspelden: als elke versie te optimistisch is, is dat een signaal voor het forecastproces, niet alleen voor de cijfers.`, H`Trend and ${A.term('nauwkeurigheid', 'forecast accuracy')}. At the top, the monthly trend for the full year (the headline uses the selected period). Below, how well earlier versions predicted the outcome: if every version is too optimistic, that is a signal about the forecasting process, not just the numbers.`))}
        <div class="selrow">${seg('trM', k, Object.entries(ML), L('Maatstaf', 'Measure'))}${seg('trCum', S.trCum, [['0', L('Per maand', 'By month')], ['1', L('Cumulatief', 'Cumulative')]], L('Weergave', 'View'))}</div>
        ${A.figure('abf', H`${L(`${ML[k]} per maand${cum ? ', cumulatief' : ''}`, `${ML[k]} by month${cum ? ', cumulative' : ''}`)}${A.info('r-abf')}`, L('Mln USD. Beweeg over de grafiek voor de waarden per maand.', 'USD m. Hover over the chart for the monthly values.'), H`${legendFor(cu, [cm, t3])}${A.chart(lineChart('trend', series, { act: B.isFc(cu), aria: L(`Verloop per maand: ${B.vn(cu)}, ${B.vn(cm)} en ${B.vn(t3)}`, `Monthly trend: ${B.vn(cu)}, ${B.vn(cm)} and ${B.vn(t3)}`) }))}`, tTbl)}
        <div class="cols2">
          ${A.figure('acc', H`${L('Elke versie kwam dichter bij de uitkomst, maar drie van de vier waren te optimistisch', 'Each version came closer to the outcome, but three of the four were too optimistic')}${A.info('r-acc')}`, L('EBITDA 2026: voorspeld per versie tegen de uitkomst, mln USD. Label = afwijking.', '2026 EBITDA: forecast per version against the outcome, USD m. Label = variance.'), A.chart(accFn), H`<table><thead><tr><th class="tl">${L('Versie', 'Version')}</th><th>${L('Voorspeld', 'Forecast')}</th><th>${OUT}</th><th>${L('Afwijking', 'Variance')}</th></tr></thead><tbody>${vers.map(v => H`<tr><th class="tl">${v.n}</th><td>${F.m(v.v)}</td><td>${F.m(act)}</td><td>${F.dp(v.e)}</td></tr>`)}</tbody></table>`)}
          <section class="card"><h2>${L('Budget tegen actual in Q1 2027', 'Budget against actual in Q1 2027')}${A.info('r-q1')}</h2><p class="sub">${L('Trading result jan–mrt per business, k USD. Positief = het budget was te hoog.', 'Trading result Jan–Mar by business, k USD. Positive = the budget was too high.')}</p>
            <div class="scroll"><table><thead><tr><th class="tl">Business</th><th>${mk('bu')}Budget</th><th>${mk('ac')}Actual</th><th>${L('Budget te hoog', 'Budget too high')}</th></tr></thead><tbody>${q1.map(x => H`<tr><th class="tl">${x.l}</th><td>${fk(x.u)}</td><td>${fk(x.f)}</td><td>${F.dp(x.e)}</td></tr>`)}</tbody></table></div>
            <p class="note" style="margin-top:10px">${L('In de echte tool vullen we deze tabel na elke maandafsluiting automatisch vanuit de administratie.', 'In the real tool this table is filled automatically from the accounts after each month-end close.')}</p></section>
        </div></div>`;
    },
    after
  };

  /* ---------- uitleg bij een getal (klik, of Enter op een cel met focus) ---------- */
  // Elke getalcel in de rapporttabellen krijgt data-act="rcx" en data-cx="soort|…". Eén handler (ACT.rcx) zoekt per soort de uitleg op:
  // mv = W&V-regel of kengetal (m|filter|maanden|v,d,p|versie A|versie B), fa = vlootkengetal (zelfde vorm), kas = kasstroompost (post|kolom|A|B),
  // cc = kostensoort van een kostenplaats, brug = stap in de brug, fte = FTE (bereik|maatstaf|maanden|end,avg|v,d|A|B), gen = elke andere getalcel.
  // Het venster is dat van de uitleg (A.help.pop): sluiten met Esc, een klik ernaast of nog een klik op de cel.
  const $$ = A.$$;
  const cxa = (...p) => raw(` data-act="rcx" data-cx="${esc(p.join('|'))}" tabindex="-1"`);
  const ix = idx => idx.join(',');
  const toIdx = s => String(s).split(',').map(Number);
  const yr = ver => (B.ver(ver) || {}).jaar || '';
  const mlong = m => A.MLONG[I.lang][m];
  const CXR = ['pl', 'kpi', 'kas', 'schip', 'kostenplaats', 'fte', 'afwijking', 'verkenner', 'trend', 'scenario'];
  const DRR = ['pl', 'kpi', 'afwijking', 'verkenner']; // schermen met het uitsplitsingspaneel
  function perLbl(idx, ver) {
    const y = yr(ver), P = per(), k = ix(idx), q = [0, 1, 2, 3].find(x => k === ix([x * 3, x * 3 + 1, x * 3 + 2]));
    if (idx.length === 1) return `${mlong(idx[0])} ${y}`;
    if (idx.length === 12) return L(`heel ${y}`, `full year ${y}`);
    if (q != null) return `Q${q + 1} ${y}`;
    if (k === ix(P.idx)) return `${P.l} ${y}`;
    return `${MND[idx[0]]}–${MND[idx[idx.length - 1]]} ${y}`;
  }
  // Herkomst van de actuals in een versie, voor de gekozen maanden
  function acTxt(ver, idx) {
    const am = B.amOf(ver);
    if (am < 0) return B.isBu(ver) ? L('budget, vastgesteld vóór het jaar (geen actuals)', 'budget, set before the year (no actuals)') : L('nog geen actuals', 'no actuals yet');
    if (am >= 11) return L('hele jaar actuals uit de administratie (afgesloten)', 'full-year actuals from the accounts (closed)');
    const r = `${MND[0]}–${MND[am]}`;
    if (idx.every(m => m <= am)) return L(`${r} actuals uit de administratie (vergrendeld); deze maanden zijn allemaal actual`, `${r} actuals from the accounts (locked); these months are all actuals`);
    if (idx.every(m => m > am)) return L(`forecast; de actuals (${r}) vallen buiten deze maanden`, `forecast; the actuals (${r}) fall outside these months`);
    return L(`${r} actuals uit de administratie (vergrendeld), daarna forecast`, `${r} actuals from the accounts (locked), forecast after that`);
  }
  const SRCL = {
    v: () => L('Invoer per schip volgens het vessel-template (dagen, hire per day, bedragen per maand; dokdagen uit Dokkingen)', 'Input per vessel following the vessel template (days, hire per day, amounts per month; drydock days from Drydockings)'),
    cc: () => L('G&A per entiteit: invoer per kostenplaats (FTE, loonkosten per FTE, overige kosten)', 'G&A by entity: input per cost centre (FTE, salary cost per FTE, other costs)'),
    grp: () => L('Overige posten, gepland op groepsniveau', 'Other items, planned at group level'),
    afs: () => L('Afschrijvingen & activa: afschrijving per schip (schip en bestaande dokkingen ingevuld, nieuwe dokkingen berekend) en overige activa', 'Depreciation & assets: depreciation per vessel (vessel and existing drydockings entered, new drydockings calculated) and other assets'),
    both: () => L('Invoer per schip en per kostenplaats, plus de overige posten en (onder het EBITDA) de afschrijvingen', 'Input per vessel and per cost centre, plus the other items and (below EBITDA) depreciation')
  };
  const srcTxt = (lv, ver, idx) => `${(SRCL[lv] || SRCL.both)()}; ${acTxt(ver, idx)}; ${L('versie', 'version')} ${B.vn(ver)}`;
  const goBtn = (to, k, v, txt) => H`<button class="btn sm" data-act="rgo" data-to="${to}" data-k="${k || ''}" data-v="${v || ''}">${txt}</button>`;
  const IN = () => L('Naar de invoer', 'Go to the input');
  // Invoerscherm en analysepagina bij een filter
  function cxLinks(lv, f, m) {
    const out = [], here = S.route;
    if (A.ves(f)) { out.push(goBtn('schepen', 'vid', f, IN())); if (here !== 'schip') out.push(goBtn('schip', 'vid', f, L('Scheepsanalyse', 'Vessel analysis'))); }
    else if (BIZ.some(b => b.id === f)) out.push(goBtn('schepen', 'vid', VES.find(v => v.biz === f).id, IN()));
    else if (f.startsWith('cc:')) { out.push(goBtn('ga', 'cc', f.slice(3), IN())); if (here !== 'kostenplaats') out.push(goBtn('kostenplaats', 'cc', f.slice(3), L('Kostenplaatsanalyse', 'Cost centre analysis'))); }
    else if (f.startsWith('ent:')) out.push(goBtn('ga', 'cc', entCCs(f.slice(4))[0], IN()));
    else if (m === 'da') out.push(goBtn('afs', '', '', `${IN()}: ${A.routeLabel('afs')}`));
    else if (f === 'top') { out.push(goBtn('overig', '', '', `${IN()}: ${A.routeLabel('overig')}`)); out.push(goBtn('afs', '', '', A.routeLabel('afs'))); }
    else if (lv === 'grp') out.push(goBtn('overig', '', '', IN()));
    else if (lv === 'cc') out.push(goBtn('ga', '', '', IN()));
    else if (lv === 'v') out.push(goBtn('schepen', '', '', IN()));
    if (m && DRR.includes(here) && members(m, f).length) out.push(H`<button class="btn sm" data-act="rdr" data-m="${m}" data-f="${f}">${L('Uitsplitsen', 'Break down')}</button>`);
    return out;
  }
  // Opbouw: rijen [{l, v, s}] met een rekenregel die de tests en de lezer kunnen narekenen
  // op: sum (rijen tellen op), avg (gemiddelde), diff (rij 1 − rij 2), div (rij 1 ÷ rij 2 × mul), dp ((rij 1 − rij 2) ÷ |rij 2| × 100)
  function topRest(list, n = 5) {
    const s = list.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    if (s.length <= n + 1) return s;
    const rest = s.slice(n);
    return [...s.slice(0, n), { l: L(`Overige (${rest.length})`, `Other (${rest.length})`), v: rest.reduce((t, x) => t + x.v, 0) }];
  }
  function cxBox(o) {
    const t = o.tbl, fm = t ? t.fmt || (x => String(x)) : null;
    const u = o.u && !/(%|pp)$/.test(o.vs) ? o.u : '';
    return H`<p class="cxk">${o.ctx}</p><h2>${o.row}</h2><p class="cxc">${o.col}</p><p class="cxv"><b data-v="${o.v}">${o.vs}</b>${u ? H` <span>${u}</span>` : ''}</p>
      ${o.calc && o.calc.length ? H`<div class="cxs"><h3>${L('Berekening', 'Calculation')}</h3>${o.calc.map(c => H`<p>${c}</p>`)}</div>` : ''}
      ${t ? H`<div class="cxs"><h3>${t.h || L('Opbouw', 'Build-up')}</h3><table class="cxt" data-op="${t.op}" data-mul="${t.mul || 1}"><tbody>${t.rows.map(r => H`<tr data-v="${r.v}"><th>${r.l}</th><td>${r.s != null ? r.s : fm(r.v)}</td></tr>`)}</tbody>${t.tot != null ? H`<tfoot><tr data-v="${t.tot}"><th>${t.totL || L('Totaal', 'Total')}</th><td>${t.totS != null ? t.totS : fm(t.tot)}</td></tr></tfoot>` : ''}</table></div>` : ''}
      ${o.note ? H`<p class="cxn">${o.note}</p>` : ''}
      <div class="cxs"><h3>${L('Bron', 'Source')}</h3><p>${o.src}</p></div>
      ${o.links && o.links.length ? H`<p class="cxa">${o.links}</p>` : ''}`;
  }
  // Afschrijvingen (W&V-regel da = −B.depTot().tot), opgebouwd uit Afschrijvingen & activa; kosten negatief zoals in de W&V
  function daParts(ver, idx) {
    let sch = 0, dok = 0, nw = 0, af = 0;
    VES.forEach(v => { const c = B.calcAfs(ver, v.id); sch += sum(c.sch, idx); dok += sum(c.dok, idx); nw += sum(c.nw, idx); af += sum(c.af, idx); });
    return [
      { k: 'sch', l: L('Schepen', 'Vessels'), v: -sch },
      { k: 'dok', l: L('Dokkingen, bestaand', 'Drydockings, existing'), v: -dok },
      { k: 'nw', l: L('Dokkingen, nieuw (berekend)', 'Drydockings, new (calculated)'), v: -nw },
      { k: 'af', l: L('Dokkingen, afboeking restwaarde', 'Drydockings, write-off of residual value'), v: -af },
      { k: 'oa', l: L('Overige activa', 'Other assets'), v: -sum(B.depTot(ver).oa, idx) }
    ];
  }
  const dtTerms = ver => B.DTYPE.map(t => `${t.naam} ${B.dterm(ver, t.id).mnd}`).join(', ');
  const KIDS = {}; PLR.forEach(r => r.kids && (KIDS[r.k] = r.kids.map(x => x[0])));
  const COMPF = { tr: ['net', 'opex'], ebitda: ['tr', 'ga'], ebit: ['ebitda', 'oi', 'da'], ebt: ['ebit', 'fin'], nr: ['ebt', 'tax'], ic: ICM, trg: ['tr', 'ic'] };
  const kindCol = (q, idx, va, vb) => (q === 'd' ? `${perLbl(idx, va)} · Δ ${B.vn(va)} − ${B.vn(vb)}` : q === 'p' ? `${perLbl(idx, va)} · Δ % ${B.vn(va)} ${L('t.o.v.', 'vs')} ${B.vn(vb)}` : `${perLbl(idx, va)} · ${B.vn(va)}`);
  const diffTbl = (a, b, va, vb, f, df) => ({ op: 'diff', rows: [{ l: B.vn(va), v: a, s: f(a) }, { l: B.vn(vb), v: b, s: f(b) }], tot: a - b, totL: 'Δ', totS: df(a - b) });
  const dpTbl = (a, b, va, vb, f) => ({ op: 'dp', rows: [{ l: B.vn(va), v: a, s: f(a) }, { l: B.vn(vb), v: b, s: f(b) }] });
  // Drivers achter een W&V-regel van één schip (rekenregels van het vessel-template)
  function driverCalc(m, f, idx, ver) {
    if (!A.ves(f)) return [];
    const c = CV(ver, f), s = k => sum(c[k], idx), fixed = k => idx.filter(mm => c.ovr && c.ovr[k] && c.ovr[k][mm]);
    const fxT = k => { const ms = fixed(k); return ms.length ? [L(`Vast bedrag in ${ms.map(mm => MND[mm]).join(', ')} (overschrijft de berekening)`, `Fixed amount in ${ms.map(mm => MND[mm]).join(', ')} (overrides the calculation)`)] : []; };
    if (m === 'hire') { const e = s('EMP'); return e ? [L(`Employed days ${F.n(e)} × gemiddeld hire per day ${F.n(s('CH') / e)} USD`, `Employed days ${F.n(e)} × average hire per day ${F.n(s('CH') / e)} USD`), ...fxT('CH')] : fxT('CH'); }
    if (OPX.includes(m)) { // geconsolideerd: zonder de interne fee van de categorie
      const dd = s('OPEXD'), ick = (B.ICK || {})[m], amt = s(m + 'A') - (ick ? s(ick) : 0), src = (B.OPXT[m] || []).map(k => B.TLK[k].l).join(' + ') + (ick ? ` − ${B.TLK[ick].l}` : '');
      return dd ? [`${pn(m)}: ${F.n(amt / dd)} USD per OPEX day × ${F.n(dd)} OPEX days (${src})`] : [];
    }
    if (m === 'ic') return [L(`Interne fees van dit schip: C&O fee ${fk(s('CO'))}k + insurance management fee ${fk(s('INSFEE'))}k + ship management fees internal ${fk(s('SMFI'))}k + ICT support fee ${fk(s('ICTFEE'))}k; geëlimineerd in de geconsolideerde W&V`, `Internal fees of this vessel: C&O fee ${fk(s('CO'))}k + insurance management fee ${fk(s('INSFEE'))}k + ship management fees internal ${fk(s('SMFI'))}k + ICT support fee ${fk(s('ICTFEE'))}k; eliminated in the consolidated P&L`)];
    if (m === 'trg') return [L(`Trading result zoals ingevuld op Schepen: Net revenue total ${fk(s('NR'))}k − Total operating expenses ${fk(s('OPEX'))}k`, `Trading result as entered on Vessels: Net revenue total ${fk(s('NR'))}k − Total operating expenses ${fk(s('OPEX'))}k`)];
    if (m === 'comm') { const h = s('CH'); return h ? [L(`External commissions & fees ${F.p((s('COMM') / h) * 100, 2)} × Charter hire (${fk(h)}k)`, `External commissions & fees ${F.p((s('COMM') / h) * 100, 2)} × Charter hire (${fk(h)}k)`), ...fxT('COMM')] : fxT('COMM'); }
    if (m === 'co') return [L(`C&O fee = ${F.n(B.CO_FEE, 1)}% × Gross revenue (${fk(s('GR'))}k); verlaagt het trading result`, `C&O fee = ${F.n(B.CO_FEE, 1)}% × Gross revenue (${fk(s('GR'))}k); lowers the trading result`), ...fxT('CO')];
    if (m === 'vex') return [L(`Other voyage expenses ${fk(s('OVE'))}k + Port expenses ${fk(s('PORT'))}k + Bunker expenses ${fk(s('BUNK'))}k, uit de invoer per schip`, `Other voyage expenses ${fk(s('OVE'))}k + Port expenses ${fk(s('PORT'))}k + Bunker expenses ${fk(s('BUNK'))}k, from the input per vessel`)];
    if (m === 'othr') return [L(`Charges to charterer ${fk(s('CTC'))}k + Relief vessel revenues ${fk(s('RELREV'))}k − Relief vessel expenses ${fk(s('RELEXP'))}k + Net revenue unfixed ${fk(s('NRU'))}k`, `Charges to charterer ${fk(s('CTC'))}k + Relief vessel revenues ${fk(s('RELREV'))}k − Relief vessel expenses ${fk(s('RELEXP'))}k + Net revenue unfixed ${fk(s('NRU'))}k`)];
    return [];
  }
  const KPIC = { // rekenregel van de vlootkengetallen (vessel-template): teller, noemer, factor
    util: ['emp', 'op', 100], rate: ['hire', 'emp', 1], tce: ['net', 'op', 1], opexd: ['opex', 'opxd', 1], tpd: ['tr', 'cal', 1]
  };
  const FAC = () => ({ emp: 'Employed days', op: 'Operational days', cal: 'Calendar days', opxd: 'OPEX days', hire: 'Charter hire (USD)', net: 'Net revenue (USD)', opex: 'Operating expenses (USD)', tr: 'Trading result (USD)' });
  const isDay = k => ['emp', 'empf', 'empu', 'op', 'cal', 'opxd', 'nod', 'dock', 'unpl', 'idle'].includes(k);
  const kpiTbl = (k, a) => { const [n, d, mul] = KPIC[k], C = FAC(); return { op: 'div', mul, rows: [{ l: C[n], v: a[n], s: F.n(a[n]) }, { l: C[d], v: a[d], s: F.n(a[d]) }] }; };
  const kpiCalc = k => ({ util: L('Employed days ÷ Operational days (employed + regular unemployed + hot en cold lay-up days)', 'Employed days ÷ Operational days (employed + regular unemployed + hot and cold lay-up days)'), rate: L('Charter hire ÷ Employed days (vaste bedragen voor charter hire tellen mee)', 'Charter hire ÷ Employed days (fixed amounts for charter hire included)'), tce: L('Net revenue ÷ Operational days', 'Net revenue ÷ Operational days'), opexd: L('Operating expenses ÷ OPEX days (operational + non-operational days, dus ook dok)', 'Operating expenses ÷ OPEX days (operational + non-operational days, so drydock included)'), tpd: L('Trading result ÷ Calendar days in de vloot', 'Trading result ÷ Calendar days in the fleet') })[k];

  // mv: W&V-regel of kengetal
  function cxMv([m, f, idxs, q, va, vb]) {
    const idx = toIdx(idxs), M = MM(m), lv = lvlOf(m), K = KPIM[m];
    const g = (ver, ff = f, ix2 = idx, mm = m) => mv(ver, mm, ff, ix2);
    let a = g(va), b = vb ? g(vb) : null;
    if (q === 'd') { if (a == null && b == null) return null; a = a || 0; b = b || 0; }
    const v = q === 'v' ? a : q === 'd' ? a - b : dpct(a, b);
    const vs = q === 'v' ? M.f(v) : q === 'd' ? M.df(v) : F.dp(v);
    const o = { ctx: `${routeName(S.route)} · ${fname(f)}`, row: M.l, col: kindCol(q, idx, va, vb), v, vs, u: q === 'p' ? '' : M.u, calc: [], src: srcTxt(m === 'da' ? 'afs' : lv === 'both' && (f.startsWith('cc:') || f.startsWith('ent:')) ? 'cc' : lv, va, idx), links: cxLinks(lv, f, m) };
    const pf = M.f;
    if (m === 'da' && q !== 'p') { // afschrijvingen: opbouw uit Afschrijvingen & activa
      const pa = daParts(va, idx), pb = q === 'd' ? daParts(vb, idx) : null;
      o.calc.push(q === 'd' ? `${B.vn(va)} ${pf(a)} − ${B.vn(vb)} ${pf(b)} = ${M.df(a - b)}` : L('Afschrijvingen = schepen + dokkingen (bestaand en nieuw) + overige activa; kosten negatief', 'Depreciation = vessels + drydockings (existing and new) + other assets; costs negative'));
      o.calc.push(L(`Nieuwe dokkingen: kosten ÷ afschrijvingstermijn (${dtTerms(va)} maanden), vanaf de maand na de dokking, alleen in de maanden na de actuals`, `New drydockings: cost ÷ depreciation period (${dtTerms(va)} months), from the month after the drydocking, only in the months after the actuals`));
      if (pa.some(x => x.k === 'af' && x.v) || (pb && pb.some(x => x.k === 'af' && x.v))) o.calc.push(L('Afboeking restwaarde: een dokking die de vorige vervangt, stopt de afschrijving van de bestaande dokkingen; wat er van hun boekwaarde per 1 januari over is, wordt in de maand van de dokking afgeboekt', 'Write-off of residual value: a drydocking that replaces the previous one stops the depreciation of the existing drydockings; what is left of their book value at 1 January is written off in the month of the drydocking'));
      o.tbl = { h: q === 'd' ? L('Opbouw van de afwijking', 'Build-up of the variance') : L('Opbouw', 'Build-up'), op: 'sum', rows: pa.map((x, i) => ({ l: x.l, v: q === 'd' ? x.v - pb[i].v : x.v })), fmt: q === 'd' ? M.df : pf, tot: v, totL: q === 'd' ? 'Δ' : null, totS: vs };
      return o;
    }
    if (q === 'd') {
      o.calc.push(`${B.vn(va)} ${pf(a)} − ${B.vn(vb)} ${pf(b)} = ${M.df(a - b)}`);
      const mem = !K || m === 'fte' ? members(m, f) : [];
      const rows = mem.map(x => { const p = g(va, x.f), r = g(vb, x.f); return p == null && r == null ? null : { l: x.name, v: (p || 0) - (r || 0) }; }).filter(x => x && Math.abs(x.v) > 1e-9);
      if (rows.length > 1) o.tbl = { h: L('Opbouw van de afwijking', 'Build-up of the variance'), op: 'sum', rows: topRest(rows), fmt: M.df, tot: v, totL: 'Δ', totS: vs };
      else o.tbl = diffTbl(a, b, va, vb, pf, M.df);
      return o;
    }
    if (q === 'p') { o.calc.push(L('(A − B) ÷ |B| × 100', '(A − B) ÷ |B| × 100')); o.tbl = dpTbl(a, b, va, vb, pf); return o; }
    // waarde
    if (K && K.lvl === 'v') { // vlootkengetal
      const fa = FA(va, f, idx), aa = { ...fa, tpd: fa.cal ? fa.tr / fa.cal : 0 };
      if (KPIC[m]) { o.calc.push(kpiCalc(m)); o.tbl = kpiTbl(m, aa); }
      else { o.calc.push(m === 'emp' ? 'Fixed employed days + Unfixed employed days' : m === 'cfte' ? L('Crewplan in number of FTE, gemiddeld over de maanden; per schip opgeteld', 'Crewplan in number of FTE, averaged over the months; added up per vessel') : M.l); const rows = members(m, f).map(x => ({ l: x.name, v: g(va, x.f) })).filter(x => x.v != null && Math.abs(x.v) > 1e-9); if (rows.length > 1) o.tbl = { op: 'sum', rows: topRest(rows), fmt: pf, tot: v }; }
      return o;
    }
    if (m === 'gpf') {
      const ids = f.startsWith('cc:') ? [f.slice(3)] : CC.map(c => c.id);
      let fm = 0, tot = 0; ids.forEach(id => { const c = CCc(va, id); fm += sum(c.fte, idx); tot += sum(c.tot, idx); });
      o.calc.push(L('G&A ÷ FTE-maanden', 'G&A ÷ FTE months'));
      o.tbl = { op: 'div', mul: 1, rows: [{ l: L('G&A (USD)', 'G&A (USD)'), v: tot, s: F.n(tot) }, { l: L('FTE-maanden', 'FTE months'), v: fm, s: F.n(fm, 1) }] };
      return o;
    }
    if (m === 'fte') {
      o.calc.push(idx.length > 1 ? L(`Gemiddelde van ${idx.length} maanden; per kostenplaats opgeteld`, `Average of ${idx.length} months; added up per cost centre`) : L('Stand in de maand, per kostenplaats opgeteld', 'Level in the month, added up per cost centre'));
      if (f.startsWith('cc:')) { const c = CCc(va, f.slice(3)); if (idx.length > 1) o.tbl = { op: 'avg', rows: idx.map(mm => ({ l: mlong(mm), v: c.fte[mm] })), fmt: x => F.n(x, 1) }; }
      else o.tbl = { op: 'sum', rows: topRest(members(m, f).map(x => ({ l: x.name, v: g(va, x.f) }))), fmt: x => F.n(x, 1), tot: v };
      return o;
    }
    const parts = KIDS[m] || COMPF[m];
    if (parts) { const ps = parts.map(k => ({ k, v: g(va, f, idx, k) })).filter(x => x.v != null); o.calc.push(`${M.l} = ${ps.map(x => `${pn(x.k)} ${pf(x.v)}`).join(' + ')}`); }
    if (['net', 'opex', 'tr', 'ins', 'mgmt', 'oth'].includes(m)) o.calc.push(icNote());
    o.calc.push(...driverCalc(m, f, idx, va));
    const mem = members(m, f).map(x => ({ l: x.name, v: g(va, x.f) })).filter(x => x.v != null && Math.abs(x.v) > 1e-9);
    if (mem.length > 1) o.tbl = { op: 'sum', rows: topRest(mem), fmt: pf, tot: v };
    else if (idx.length > 1) o.tbl = { h: L('Opbouw per maand', 'Build-up by month'), op: 'sum', rows: idx.map(mm => ({ l: mlong(mm), v: g(va, f, [mm]) || 0 })), fmt: pf, tot: v };
    else if (parts) o.tbl = { op: 'sum', rows: parts.map(k => ({ l: pn(k), v: g(va, f, idx, k) })).filter(x => x.v != null), fmt: pf, tot: v };
    if (lv === 'grp' && !mem.length) o.note = L('Deze post wordt op groepsniveau gepland in Overige posten; een uitsplitsing naar schip of kostenplaats bestaat niet.', 'This item is planned at group level in Other items; there is no breakdown by vessel or cost centre.');
    return o;
  }
  // fa: vlootkengetal per schip, business of vloot (dagen, utilization, hire per day, TCE, operating expenses per day, trading result)
  const FAN = () => ({ cal: 'Calendar days', opxd: 'OPEX days', op: 'Operational days', nod: 'Non-operational days', dock: 'Planned non-operational drydock days', unpl: L('Other planned + unplanned non-operational days', 'Other planned + unplanned non-operational days'), idle: L('Regular unemployed + hot en cold lay-up days', 'Regular unemployed + hot and cold lay-up days'), emp: 'Employed days', util: 'Utilization', rate: 'Hire per day', tce: 'TCE (per day)', opexd: 'Operating expenses per day', tpd: L('Trading result per kalenderdag', 'Trading result per calendar day'), tr: 'Trading result', cfte: L('Crewplan (FTE, gemiddeld)', 'Crew plan (FTE, average)') });
  const faV = (ver, f, idx, k) => FA(ver, f, idx)[k];
  const faF = k => (isDay(k) ? [F.n, F.dn, L('dagen', 'days')] : k === 'util' ? [x => F.p(x), F.dpp, ''] : k === 'tr' ? [fk, F.dk, 'k USD'] : k === 'cfte' ? [x => F.n(x, 1), x => F.dn(x, 1), 'FTE'] : [F.n, F.dn, k === 'tpd' ? L('USD per kalenderdag', 'USD per calendar day') : KPIM[k] ? L(...KPIM[k].u) : L('USD per dag', 'USD per day')]);
  function cxFa([k, f, idxs, q, va, vb]) {
    const idx = toIdx(idxs), [vf, df, u] = faF(k), a = faV(va, f, idx, k), b = vb ? faV(vb, f, idx, k) : 0;
    const v = q === 'd' ? a - b : a, vs = q === 'd' ? df(v) : vf(v);
    const o = { ctx: `${routeName(S.route)} · ${fname(f)}`, row: FAN()[k], col: kindCol(q, idx, va, vb), v, vs, u, calc: [], src: srcTxt('v', va, idx), links: cxLinks('v', f, KPIM[k] || VL.includes(k) ? k : null) };
    if (q === 'd') { o.calc.push(`${B.vn(va)} ${vf(a)} − ${B.vn(vb)} ${vf(b)}`); o.tbl = diffTbl(a, b, va, vb, vf, df); return o; }
    if (KPIC[k]) { const fa = FA(va, f, idx); o.calc.push(kpiCalc(k)); o.tbl = kpiTbl(k, fa); return o; }
    if (k === 'emp') o.calc.push('Fixed employed days + Unfixed employed days = Operational days − regular unemployed − hot en cold lay-up days');
    if (k === 'cal') o.calc.push(L('Fleet × dagen in de maand: de dagen dat het schip in de gekozen maanden in de vloot is', 'Fleet × days in the month: the days the vessel is in the fleet in the selected months'));
    const mem = (f === 'all' ? BIZ.map(x => ({ l: x.naam, f: x.id })) : BIZ.some(x => x.id === f) ? VES.filter(x => x.biz === f).map(x => ({ l: x.naam, f: x.id })) : []).map(x => ({ l: x.l, v: faV(va, x.f, idx, k) })).filter(x => Math.abs(x.v) > 1e-9);
    if (mem.length > 1) o.tbl = { op: 'sum', rows: topRest(mem), fmt: vf, tot: v };
    else if (idx.length > 1) o.tbl = { h: L('Opbouw per maand', 'Build-up by month'), op: 'sum', rows: idx.map(m => ({ l: mlong(m), v: faV(va, f, [m], k) })), fmt: vf, tot: v };
    else if (k === 'tr') { const fa = FA(va, f, idx); o.tbl = { op: 'sum', rows: [{ l: 'Net revenue', v: fa.net }, { l: 'Operating expenses', v: -fa.opex }], fmt: vf, tot: v }; }
    return o;
  }
  // tl: één regel van het vessel-template voor een schip, business of vloot (de dagen in de scheepsanalyse)
  function cxTl([k, f, idxs, q, va, vb]) {
    const idx = toIdx(idxs), r = B.TLK[k] || { l: k }, g = (ver, kk = k, ix2 = idx) => TV(ver, kk, f, ix2);
    const day = r.u === 'days', vf = x => F.n(x, r.u === 'count' ? 1 : 0), df = x => F.dn(x, r.u === 'count' ? 1 : 0);
    const a = g(va), b = vb ? g(vb) : 0, v = q === 'd' ? a - b : a, vs = q === 'd' ? df(v) : vf(v);
    const o = { ctx: `${routeName(S.route)} · ${fname(f)}`, row: r.l, col: kindCol(q, idx, va, vb), v, vs, u: day ? L('dagen', 'days') : '', calc: [], src: srcTxt('v', va, idx), links: cxLinks('v', f, null) };
    if (r.f) o.calc.push(tr(r.f));
    if (q === 'd') { o.calc.push(`${B.vn(va)} ${vf(a)} − ${B.vn(vb)} ${vf(b)}`); o.tbl = diffTbl(a, b, va, vb, vf, df); return o; }
    const sp = B.SPECK[k];
    if (sp && sp.t === 'sum') o.tbl = { op: 'sum', rows: [...(sp.p || []).map(x => ({ l: B.TLK[x].l, v: g(va, x) })), ...(sp.n || []).map(x => ({ l: `− ${B.TLK[x].l}`, v: -g(va, x) }))], fmt: vf, tot: v };
    else if (idx.length > 1) o.tbl = { h: L('Opbouw per maand', 'Build-up by month'), op: 'sum', rows: idx.map(m => ({ l: mlong(m), v: g(va, k, [m]) })), fmt: vf, tot: v };
    if (k === 'OPEXD' || k === 'CAL') {
      const cal = g(va, 'CAL'), opx = g(va, 'OPEXD');
      o.note = Math.abs(cal - opx) > 0.01 ? L(`Dagencontrole: OPEX days (${F.n(opx)}) wijken af van Calendar days (${F.n(cal)}). Zolang dit niet klopt, kan de business niet worden ingediend.`, `Days check: OPEX days (${F.n(opx)}) differ from Calendar days (${F.n(cal)}). Until this is fixed, the business cannot be submitted.`) : L(`Dagencontrole: OPEX days = Calendar days (${F.n(cal)}).`, `Days check: OPEX days = Calendar days (${F.n(cal)}).`);
    }
    if (k === 'DD') o.links.push(goBtn('dokken', '', '', L('Naar Dokkingen', 'Go to Drydockings')));
    return o;
  }
  // kas: post uit het kasstroomoverzicht
  function cxKas([k, col, va, vb]) {
    const rf = B.cash(va), rb = B.cash(vb), kr = KR.find(x => x[0] === k), y = yr(va);
    const fy = (rows, kk) => (kk === 'begin' ? rows[0].begin : kk === 'end' ? rows[3].end : rows.reduce((s, r) => s + r[kk], 0));
    const qi = col[0] === 'q' ? +col[1] : null, ver = col === 'fyb' ? vb : va, rows = col === 'fyb' ? rb : rf;
    const v = col === 'd' ? fy(rf, k) - fy(rb, k) : qi != null ? rf[qi][k] : fy(rows, k);
    const ms = qi != null ? [qi * 3, qi * 3 + 1, qi * 3 + 2] : M12;
    const qlab = i => `Q${i + 1} ${y}${B.isFc(va) ? (i <= Math.floor(LAST / 3) ? ' (actual)' : ' (forecast)') : ''}`;
    const colL = col === 'd' ? `${L('Jaar', 'Year')} · Δ ${B.vn(va)} − ${B.vn(vb)}` : qi != null ? `${qlab(qi)} · ${B.vn(va)}` : `${L('Jaar', 'Year')} ${yr(ver)} · ${B.vn(ver)}`;
    const SRCK = { ebitda: L('W&V (EBITDA uit de invoer per schip en kostenplaats)', 'P&L (EBITDA from the input per vessel and cost centre)'), dock: L('Dokkingen (dokkosten per dokregel en maand)', 'Drydockings (drydock costs per drydock line and month)'), nb: L('Afschrijvingen & activa: investeringen en desinvesteringen in schepen (vast in dit prototype)', 'Depreciation & assets: investments and divestments in vessels (fixed in this prototype)'), oa: L('Afschrijvingen & activa: investeringen in overige activa per maand', 'Depreciation & assets: investments in other assets by month'), int: L('Overige posten (rentelasten en financiële baten)', 'Other items (interest expense and financial income)'), rep: L('Leningschema (vast in dit prototype)', 'Loan schedule (fixed in this prototype)'), tax: L('Overige posten (belastingen)', 'Other items (taxes)') };
    SRCK.loan = SRCK.sale = SRCK.nb;
    const o = { ctx: `${routeName('kas')} · ${L('Kasstroomoverzicht', 'Cash flow statement')}`, row: L(kr[1], kr[2]), col: colL, v, vs: col === 'd' ? F.dk(v) : fk(v), u: 'k USD', calc: [], links: [] };
    o.src = `${SRCK[k] || L('Berekend uit de posten van het kasstroomoverzicht', 'Calculated from the items of the cash flow statement')}; ${acTxt(ver, ms)}; ${L('versie', 'version')} ${B.vn(ver)}`;
    const lnk = { ebitda: ['pl', L('Naar de W&V', 'Go to the P&L')], dock: ['dokken', IN()], nb: ['afs', IN()], oa: ['afs', IN()], loan: ['afs', IN()], sale: ['afs', IN()], int: ['overig', IN()], tax: ['overig', IN()] }[k];
    if (lnk) o.links.push(goBtn(lnk[0], '', '', lnk[1]));
    if (col === 'd') { o.calc.push(`${B.vn(va)} ${fk(fy(rf, k))} − ${B.vn(vb)} ${fk(fy(rb, k))}`); o.tbl = diffTbl(fy(rf, k), fy(rb, k), va, vb, fk, F.dk); return o; }
    const items = KR.filter(x => !['begin', 'net', 'end'].includes(x[0]));
    if (qi == null) { // jaar: per kwartaal, of begin- en eindstand
      if (k === 'begin') o.calc.push(L(`Kas op 1 januari ${yr(ver)}: de eindstand van het vorige jaar`, `Cash on 1 January ${yr(ver)}: the closing balance of the previous year`));
      else if (k === 'end') { o.calc.push(L('Beginstand + netto kasstroom van het jaar', 'Opening balance + net cash flow for the year')); o.tbl = { op: 'sum', rows: [{ l: L('Beginstand', 'Opening balance'), v: rows[0].begin }, { l: L('Netto kasstroom', 'Net cash flow'), v: fy(rows, 'net') }], fmt: fk, tot: v }; }
      else o.tbl = { h: L('Opbouw per kwartaal', 'Build-up by quarter'), op: 'sum', rows: rows.map((r, i) => ({ l: `Q${i + 1}`, v: r[k] })), fmt: fk, tot: v };
      return o;
    }
    const r = rf[qi], Lp = PL(va, 'all'), P = B.data[va].cash;
    if (k === 'begin') o.calc.push(qi === 0 ? L(`Kas op 1 januari ${y}: de eindstand van het vorige jaar`, `Cash on 1 January ${y}: the closing balance of the previous year`) : L(`Gelijk aan de eindstand van Q${qi}`, `Equal to the closing balance of Q${qi}`));
    else if (k === 'end') { o.calc.push(L('Beginstand + netto kasstroom van het kwartaal', 'Opening balance + net cash flow for the quarter')); o.tbl = { op: 'sum', rows: [{ l: L('Beginstand', 'Opening balance'), v: r.begin }, { l: L('Netto kasstroom', 'Net cash flow'), v: r.net }], fmt: fk, tot: v }; }
    else if (k === 'net') o.tbl = { op: 'sum', rows: items.map(x => ({ l: L(x[1], x[2]), v: r[x[0]] })).filter(x => Math.abs(x.v) > 1e-9), fmt: fk, tot: v };
    else if (k === 'ebitda' || k === 'tax') o.tbl = { h: L('Opbouw per maand', 'Build-up by month'), op: 'sum', rows: ms.map(m => ({ l: mlong(m), v: sum(Lp[k], [m]) })), fmt: fk, tot: v };
    else if (k === 'int') o.tbl = { op: 'sum', rows: [{ l: tr('Rentelasten'), v: sum(Lp.fe, ms) }, { l: tr('Financiële baten'), v: sum(Lp.fi, ms) }], fmt: fk, tot: v };
    else if (k === 'dock') { // per dokregel: kosten in de maanden van dit kwartaal
      const dr = B.docks(va).filter(d => sum(d.c, ms)).map(d => { const mm = ms.filter(m => (+d.c[m] || 0) > 0 || (+d.d[m] || 0) > 0), dd = sum(d.d, ms); return { l: `${(A.ves(d.vid) || {}).naam || d.vid} · ${B.dtype(d.type).naam} (${mm.map(m => MND[m]).join(', ')}${dd ? ', ' + dkDays(dd) : ''})${dkNew(d, va) ? L(' · nieuw', ' · new') : ''}`, v: -sum(d.c, ms) }; });
      if (dr.length) { o.calc.push(L('Dokkosten per dokregel in de maanden van dit kwartaal; de kosten worden geactiveerd en daarna afgeschreven', 'Drydock costs per drydock line in the months of this quarter; the costs are capitalised and then depreciated')); o.tbl = { op: 'sum', rows: dr, fmt: fk, tot: v }; } else o.calc.push(L('Geen dokkosten in dit kwartaal', 'No drydock costs in this quarter'));
    }
    else if (k === 'oa') { // per activum: investering in de maanden van dit kwartaal
      const ar = B.oas(va).map(x => ({ x, c: sum(B.calcOa(va, x.id).cap, ms) })).filter(z => z.c).map(z => ({ l: `${tr(z.x.naam)} (${z.x.ent}${dkNew(z.x, va) ? L(', nieuw', ', new') : ''})`, v: -z.c }));
      if (ar.length) { o.calc.push(L('Investeringen per activum in de maanden van dit kwartaal; de afschrijving staat in de W&V', 'Investments per asset in the months of this quarter; the depreciation is in the P&L')); o.tbl = { op: 'sum', rows: ar, fmt: fk, tot: v }; } else o.calc.push(L('Geen investeringen in overige activa in dit kwartaal', 'No investments in other assets in this quarter'));
    }
    else if (k === 'rep') o.calc.push(L(`Vaste aflossing volgens het leningschema: ${F.m(B.CASH.repay)} per kwartaal`, `Fixed repayment under the loan schedule: ${F.m(B.CASH.repay)} per quarter`));
    else if (P && P[k] && ms.includes(P[k][0])) o.calc.push(L(`In ${mlong(P[k][0])}: ${F.m(P[k][1])}`, `In ${mlong(P[k][0])}: ${F.m(P[k][1])}`));
    else o.calc.push(L('Niets in dit kwartaal', 'Nothing in this quarter'));
    return o;
  }
  // cc: kostensoort van één kostenplaats
  const CCL = () => ({ sal: L('Salarissen', 'Salaries'), soc: L('Sociale lasten', 'Social charges'), othp: L('Overige personeelskosten', 'Other staff costs'), pers: tr('Personeelskosten'), huis: tr('Huisvesting'), ict: tr('ICT en licenties'), adv: tr('Advies en audit'), reis: tr('Reizen'), ovk: tr('Overige kosten'), tot: L('Totaal G&A', 'Total G&A') });
  function cxCc([key, id, idxs, q, va, vb]) {
    const idx = toIdx(idxs), cv = (ver, k2 = key, ix2 = idx) => -sum(CCc(ver, id)[k2], ix2), a = cv(va), b = vb ? cv(vb) : 0, N = CCL();
    const v = q === 'v' ? a : q === 'd' ? a - b : dpct(a, b), vs = q === 'v' ? fk(v) : q === 'd' ? F.dk(v) : F.dp(v);
    const o = { ctx: `${routeName(S.route)} · ${ccName(id)}`, row: N[key], col: kindCol(q, idx, va, vb), v, vs, u: q === 'p' ? '' : 'k USD', calc: [], src: srcTxt('cc', va, idx), links: cxLinks('cc', 'cc:' + id) };
    if (q === 'd') { o.calc.push(`${B.vn(va)} ${fk(a)} − ${B.vn(vb)} ${fk(b)}`); o.tbl = diffTbl(a, b, va, vb, fk, F.dk); return o; }
    if (q === 'p') { o.calc.push('(A − B) ÷ |B| × 100'); o.tbl = dpTbl(a, b, va, vb, fk); return o; }
    o.calc.push(L('Kosten zijn negatief, zoals in de W&V', 'Costs are negative, as in the P&L'));
    const c = CCc(va, id), s = k2 => sum(c[k2], idx), mt = B.methOf(va, 'ga', id);
    const parts = key === 'pers' ? ['sal', 'soc', 'othp'] : key === 'tot' ? ['pers', 'huis', 'ict', 'adv', 'reis', 'ovk'] : null;
    if (key === 'sal') o.calc.push(mt.sal === 'amt' ? L('Bedrag per maand ingevoerd (methode bedrag)', 'Amount per month entered (amount method)') : L(`FTE-maanden ${F.n(s('fte'), 1)} × loonkosten per FTE ${F.n(s('fte') ? s('sal') / s('fte') : 0)} USD`, `FTE months ${F.n(s('fte'), 1)} × salary cost per FTE ${F.n(s('fte') ? s('sal') / s('fte') : 0)} USD`));
    if (key === 'soc') o.calc.push(L(`${F.p(s('sal') ? (s('soc') / s('sal')) * 100 : 0)} van de salarissen`, `${F.p(s('sal') ? (s('soc') / s('sal')) * 100 : 0)} of salaries`));
    if (parts) o.tbl = { op: 'sum', rows: parts.map(k2 => ({ l: N[k2], v: cv(va, k2) })), fmt: fk, tot: v };
    else if (idx.length > 1) o.tbl = { h: L('Opbouw per maand', 'Build-up by month'), op: 'sum', rows: idx.map(m => ({ l: mlong(m), v: cv(va, key, [m]) })), fmt: fk, tot: v };
    return o;
  }
  // brug: stap tussen twee versies
  function cxBrug([i, flt, idxs, from, to]) {
    const idx = toIdx(idxs), st = bridge(from, to, flt, idx), s = st[+i], v = s.v;
    const o = { ctx: `${routeName(S.route)} · ${L('Brug', 'Bridge')}${flt !== 'all' ? ' · ' + A.bizName(flt) : ''}`, row: s.l, col: `${perLbl(idx, to)} · ${B.vn(from)} → ${B.vn(to)}`, v, vs: s.type ? fk(v) : F.dk(v), u: 'k USD', calc: s.tip ? [s.tip] : [], links: [] };
    o.src = `${L('Berekend uit de invoer per schip en kostenplaats van beide versies', 'Calculated from the input per vessel and cost centre of both versions')}; ${acTxt(to, idx)}`;
    if (s.type === 'end') o.tbl = { h: L('Van begin naar eind', 'From start to end'), op: 'sum', rows: st.slice(0, -1).map(x => ({ l: x.l, v: x.v, s: x.type ? fk(x.v) : F.dk(x.v) })), tot: v, totS: fk(v) };
    if (s.type === 'start') o.calc.push(L(`Uitgangspunt: ${B.vn(from)}, ${perLbl(idx, from)}`, `Starting point: ${B.vn(from)}, ${perLbl(idx, from)}`));
    if (s.act) { const p = s.act.split('|'); o.links.push(p[0] === 'go' ? goBtn(p[1], p[2], p[3], L('Bekijken', 'View')) : H`<button class="btn sm" data-act="rdr" data-m="${p[0]}" data-f="${p[1]}">${L('Uitsplitsen', 'Break down')}</button>`); }
    return o;
  }
  // fte: FTE per kostenplaats, entiteit of totaal
  // bereik: 'all', 'e:<entiteit>' (of 'ent:<entiteit>') of 'cc:<id>'
  const ccIds = scope => (scope === 'all' ? CC.map(c => c.id) : scope.startsWith('ent:') ? entCCs(scope.slice(4)) : scope.startsWith('e:') ? entCCs(scope.slice(2)) : [scope.slice(3)]);
  // Einde periode = stand in de laatste maand van idx; gemiddeld = gemiddelde van de maanden in idx
  function fteOf(ver, scope, met, idx, agg) {
    const ids = ccIds(scope);
    if (agg === 'end') { const m = idx[idx.length - 1]; return ids.reduce((s, id) => s + CCc(ver, id)[met][m], 0); }
    return ids.reduce((s, id) => s + sum(CCc(ver, id)[met], idx), 0) / idx.length;
  }
  const FTEM = () => ({ fte: L('Totaal', 'Total'), own: L('Eigen personeel', 'Employees'), ext: L('Inhuur', 'Contractors') });
  const scopeName = s => (s === 'all' ? L('Alle entiteiten', 'All entities') : s.startsWith('ent:') ? entLbl(s.slice(4)) : s.startsWith('e:') ? entLbl(s.slice(2)) : ccName(s.slice(3)));
  const f1 = x => F.n(x, 1), d1 = x => F.dn(x, 1);
  function aggTxt(idx, agg) {
    const last = idx[idx.length - 1];
    if (idx.length === 1) return L(`De stand in ${mlong(last)} (de invoer heeft één stand per maand)`, `The level in ${mlong(last)} (the input has one level per month)`);
    return agg === 'end' ? L(`Einde periode: de stand in ${mlong(last)}, de laatste maand van de periode`, `End of period: the level in ${mlong(last)}, the last month of the period`) : L(`Gemiddeld: het gemiddelde van ${idx.length} maanden (${MND[idx[0]]}–${MND[last]})`, `Average: the mean of ${idx.length} months (${MND[idx[0]]}–${MND[last]})`);
  }
  function cxFte([scope, met, idxs, agg, q, va, vb]) {
    const idx = toIdx(idxs), FM = FTEM(), g = (ver, s = scope, mt = met) => fteOf(ver, s, mt, idx, agg);
    const a = g(va), b = g(vb), v = q === 'd' ? a - b : a;
    const o = { ctx: `${routeName(S.route)} · ${scopeName(scope)}`, row: `${FM[met]} FTE`, col: kindCol(q, idx, va, vb), v, vs: q === 'd' ? d1(v) : f1(v), u: 'FTE', calc: [aggTxt(idx, agg)], links: [] };
    o.src = `${L('Invoer per kostenplaats: FTE en waarvan inhuur per maand', 'Input per cost centre: FTE and contractors per month')}; ${acTxt(va, idx)}; ${L('versie', 'version')} ${B.vn(va)}`;
    if (scope.startsWith('cc:')) { o.links.push(goBtn('ga', 'cc', scope.slice(3), IN())); if (S.route !== 'kostenplaats') o.links.push(goBtn('kostenplaats', 'cc', scope.slice(3), L('Kostenplaatsanalyse', 'Cost centre analysis'))); }
    else if (scope !== 'all') o.links.push(goBtn('ga', 'cc', ccIds(scope)[0], IN()));
    else o.links.push(goBtn('ga', '', '', IN()));
    if (q === 'd') {
      if (met === 'fte') o.calc.push(L(`Waarvan eigen personeel ${d1(g(va, scope, 'own') - g(vb, scope, 'own'))} en inhuur ${d1(g(va, scope, 'ext') - g(vb, scope, 'ext'))}`, `Of which employees ${d1(g(va, scope, 'own') - g(vb, scope, 'own'))} and contractors ${d1(g(va, scope, 'ext') - g(vb, scope, 'ext'))}`));
      o.tbl = diffTbl(a, b, va, vb, f1, d1);
      return o;
    }
    if (scope === 'all') o.tbl = { h: L('Opbouw per entiteit', 'Build-up by entity'), op: 'sum', rows: ENTS().map(e => ({ l: entLbl(e.id), v: g(va, 'e:' + e.id) })), fmt: f1, tot: v };
    else if (scope.startsWith('e:') || scope.startsWith('ent:')) o.tbl = { h: L('Opbouw per kostenplaats', 'Build-up by cost centre'), op: 'sum', rows: topRest(ccIds(scope).map(id => ({ l: ccName(id), v: g(va, 'cc:' + id) }))), fmt: f1, tot: v };
    else if (met === 'fte') o.tbl = { op: 'sum', rows: [{ l: FM.own, v: g(va, scope, 'own') }, { l: FM.ext, v: g(va, scope, 'ext') }], fmt: f1, tot: v };
    else if (agg === 'avg' && idx.length > 1) { const c = CCc(va, scope.slice(3)); o.tbl = { h: L('Stand per maand', 'Level by month'), op: 'avg', rows: idx.map(m => ({ l: mlong(m), v: c[met][m] })), fmt: f1 }; }
    if (met === 'fte' && !scope.startsWith('cc:')) o.calc.push(L(`Waarvan eigen personeel ${f1(g(va, scope, 'own'))} en inhuur ${f1(g(va, scope, 'ext'))}`, `Of which employees ${f1(g(va, scope, 'own'))} and contractors ${f1(g(va, scope, 'ext'))}`));
    return o;
  }
  // gen: elke andere getalcel in een rapporttabel; rij- en kolomkop uit de tabel zelf
  const NUMRE = /^[+−-]?\d[\d.,]*\s?(%|pp)?$/;
  const cxOk = c => !c.closest('[data-act]') && !c.querySelector('button, a, input, select, textarea') && !c.classList.contains('tl') && !c.closest('.gt') && NUMRE.test(c.textContent.trim());
  const clean = el => (el ? [...el.childNodes].filter(n => !(n.nodeType === 1 && n.matches('.info, .cmk, .cmb, .note, .mk, br'))).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() : '');
  function colHead(cell) {
    const t = cell.closest('table'), hr = t.tHead ? t.tHead.rows[t.tHead.rows.length - 1] : null;
    if (!hr) return '';
    let pos = 0; for (const c of cell.parentElement.cells) { if (c === cell) break; pos += c.colSpan || 1; }
    let p = 0; for (const h of hr.cells) { if (pos < p + (h.colSpan || 1)) return clean(h); p += h.colSpan || 1; }
    return '';
  }
  function cxGen(cell) {
    const row = cell.parentElement, card = cell.closest('section.card'), h2 = card ? card.querySelector('h2') : null;
    const rh = row.querySelector('th') || row.cells[0];
    return {
      ctx: `${routeName(S.route)}${h2 ? ' · ' + clean(h2) : ''}`, row: clean(rh) || L('Rij', 'Row'), col: colHead(cell) || '', v: '', vs: cell.textContent.trim(), u: '',
      calc: [L('Berekend uit de invoer van de versies in de kolomkop, voor de gekozen periode. De rekenregel staat in de uitleg (i) bij deze tabel of grafiek.', 'Calculated from the input of the versions in the column header, for the selected period. The calculation is described in the explanation (i) for this table or chart.')],
      src: L(`Invoer en actuals van de bekeken versies (${B.vn(S.ver)} en ${B.vn(cmp())})`, `Input and actuals of the versions being viewed (${B.vn(S.ver)} and ${B.vn(cmp())})`)
    };
  }
  const CXF = { mv: cxMv, fa: cxFa, tl: cxTl, kas: cxKas, cc: cxCc, brug: cxBrug, fte: cxFte };
  ACT.rcx = cell => {
    fresh();
    const [kind, ...p] = (cell.dataset.cx || 'gen').split('|');
    const o = (CXF[kind] && CXF[kind](p)) || cxGen(cell);
    A.help.pop(cell, cxBox(o), `${L('Uitleg bij', 'Explanation of')} ${o.row}`, { cls: 'cxbox', cell: true });
  };
  // Na elke tekenbeurt: overige getalcellen markeren en per tabel één cel in de tabvolgorde (pijltjestoetsen voor de rest)
  A.hooks.push(() => {
    if (!CXR.includes(S.route)) return;
    $$('#view table').forEach(t => {
      t.querySelectorAll('td:not([data-act])').forEach(c => { if (cxOk(c)) { c.dataset.act = 'rcx'; c.dataset.cx = 'gen'; c.tabIndex = -1; } });
      const first = t.querySelector('td[data-act="rcx"]');
      if (first) first.tabIndex = 0;
    });
  });
  function cxMove(cell, key) {
    const t = cell.closest('table'), all = [...t.querySelectorAll('td[data-act="rcx"]')];
    let nx = null;
    if (key === 'ArrowRight' || key === 'ArrowLeft') nx = all[all.indexOf(cell) + (key === 'ArrowRight' ? 1 : -1)];
    else if (key === 'Home' || key === 'End') { const r = all.filter(x => x.parentElement === cell.parentElement); nx = key === 'Home' ? r[0] : r[r.length - 1]; }
    else {
      const rows = [...t.rows], ci = cell.cellIndex, st = key === 'ArrowDown' ? 1 : -1;
      for (let r = rows.indexOf(cell.parentElement) + st; r >= 0 && r < rows.length; r += st) { const x = rows[r].cells[ci]; if (x && x.dataset.act === 'rcx') { nx = x; break; } }
    }
    if (!nx || nx === cell) return false;
    nx.focus(); if (nx.scrollIntoView) nx.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }
  document.addEventListener('keydown', e => {
    const c = e.target;
    if (!c || !c.matches || !c.matches('td[data-act="rcx"]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ACT.rcx(c); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key) && cxMove(c, e.key)) e.preventDefault();
  });
  document.addEventListener('focusin', e => {
    const c = e.target;
    if (!c || !c.matches || !c.matches('td[data-act="rcx"]') || c.tabIndex === 0) return;
    c.closest('table').querySelectorAll('td[data-act="rcx"][tabindex="0"]').forEach(x => (x.tabIndex = -1));
    c.tabIndex = 0;
  });

  /* ---------- FTE per kostenplaats en entiteit ---------- */
  Object.assign(S, { fteCol: 'm', fteAgg: 'end', fteM: 'fte', fteD: '0' });
  V.fte = {
    render() {
      fresh();
      const P = per(), idx = P.idx, cu = S.ver, cm = cmp(), y = yr(cu), last = idx[idx.length - 1], FY = P.k === 'FY', ixs = ix(idx);
      const agg = S.fteAgg === 'avg' ? 'avg' : 'end', FM = FTEM(), met = FM[S.fteM] ? S.fteM : 'fte', col = ['m', 'q', 'y'].includes(S.fteCol) ? S.fteCol : 'm', dlt = col !== 'y' && S.fteD === '1';
      const T = (ver, mt = 'fte', s = 'all', ix2 = idx) => fteOf(ver, s, mt, ix2, agg);
      const tA = T(cu), tB = T(cm), d = tA - tB, eA = T(cu, 'ext'), eB = T(cm, 'ext'), de = eA - eB;
      // kop als boodschap
      const whenNl = agg === 'end' ? (last === 11 ? `eind ${y}` : `eind ${A.MLONG.nl[last]} ${y}`) : FY ? `gemiddeld ${y}` : `gemiddeld ${perLow(P.l)} ${y}`;
      const whenEn = agg === 'end' ? (last === 11 ? `at end of ${y}` : `at end of ${A.MLONG.en[last]} ${y}`) : FY ? `average ${y}` : `average ${P.l} ${y}`;
      const same = Math.abs(d) < 0.05, sameE = Math.abs(de) < 0.05, inside = !same && !sameE && d * de > 0 && Math.abs(de) <= Math.abs(d) + 1e-9;
      const dNl = same ? `gelijk aan ${vw(cm)}` : `${f1(Math.abs(d))} ${d > 0 ? 'meer' : 'minder'} dan ${vw(cm)}`, dEn = same ? `in line with ${vw(cm)}` : `${f1(Math.abs(d))} ${d > 0 ? 'more' : 'fewer'} than ${vw(cm)}`;
      const eNl = sameE ? '' : inside ? `, waarvan ${f1(Math.abs(de))} inhuur` : `; inhuur ${d1(de)}`, eEn = sameE ? '' : inside ? `, of which ${f1(Math.abs(de))} contractors` : `; contractors ${d1(de)}`;
      const title = L(`G&A FTE ${whenNl} ${f1(tA)}: ${dNl}${eNl}`, `G&A FTE ${whenEn}: ${f1(tA)}, ${dEn}${eEn}`);
      // kolommen binnen de gekozen periode
      const groups = col === 'y' ? [] : col === 'm' ? idx.map(m => ({ l: MND[m], idx: [m] })) : [0, 1, 2, 3].map(q => ({ l: 'Q' + (q + 1), idx: idx.filter(m => Math.floor(m / 3) === q) })).filter(g => g.idx.length);
      const pc = (scope, g) => {
        const a = fteOf(cu, scope, met, g.idx, agg);
        if (!dlt) return H`<td${cxa('fte', scope, met, ix(g.idx), agg, 'v', cu, cm)}>${f1(a)}</td>`;
        const dd = a - fteOf(cm, scope, met, g.idx, agg);
        return H`<td class="${cls(-dd, 0.05)}"${cxa('fte', scope, met, ix(g.idx), agg, 'd', cu, cm)}>${d1(dd)}</td>`;
      };
      const sumc = scope => {
        const a = fteOf(cu, scope, 'fte', idx, agg), b = fteOf(cm, scope, 'fte', idx, agg), dd = a - b;
        return H`<td class="sep"${cxa('fte', scope, 'own', ixs, agg, 'v', cu, cm)}>${f1(fteOf(cu, scope, 'own', idx, agg))}</td><td${cxa('fte', scope, 'ext', ixs, agg, 'v', cu, cm)}>${f1(fteOf(cu, scope, 'ext', idx, agg))}</td><td${cxa('fte', scope, 'fte', ixs, agg, 'v', cu, cm)}><b>${f1(a)}</b></td><td${cxa('fte', scope, 'fte', ixs, agg, 'v', cm, cu)}>${f1(b)}</td><td class="${cls(-dd, 0.05)}"${cxa('fte', scope, 'fte', ixs, agg, 'd', cu, cm)}>${d1(dd)}</td>`;
      };
      const ncol = 1 + groups.length + 5;
      const body = ENTS().map(e => {
        const ccs = CC.filter(c => c.ent === e.id);
        return ccs.length ? H`<tr class="g"><th class="tl" colspan="${ncol}"><span class="stk">${entLbl(e.id)}</span></th></tr>${ccs.map(c => H`<tr class="cr"><th scope="row" class="tl"><button class="lnk" data-act="rgo" data-to="ga" data-k="cc" data-v="${c.id}" aria-label="${ccName(c.id)}: ${L('naar de invoer', 'go to the input')}">${ccName(c.id)}</button></th>${groups.map(g => pc('cc:' + c.id, g))}${sumc('cc:' + c.id)}</tr>`)}<tr class="tot"><th scope="row" class="tl">${L(`Totaal ${entLbl(e.id)}`, `Total ${entLbl(e.id)}`)}</th>${groups.map(g => pc('e:' + e.id, g))}${sumc('e:' + e.id)}</tr>` : '';
      });
      const pl0 = FY ? L('jaar', 'year') : perLow(P.l);
      const head = H`<thead><tr><th class="tl">${L('Kostenplaats', 'Cost centre')}</th>${groups.map(g => H`<th>${dlt ? '' : mk(vmk(cu, g.idx))}${g.l}</th>`)}<th class="sep">${L('Eigen', 'Employees')}</th><th>${L('Inhuur', 'Contractors')}</th><th>${mk(vmk(cu, idx))}${sv(cu)}</th><th>${mk(vmk(cm, idx))}${sv(cm)}</th><th>Δ</th></tr></thead>`;
      const table = H`<table class="ftet">${head}<tbody>${body}<tr class="tot2"><th scope="row" class="tl">${L('Totaal alle entiteiten', 'Total all entities')}</th>${groups.map(g => pc('all', g))}${sumc('all')}</tr></tbody></table>`;
      const aggW = agg === 'end' ? L('stand einde periode', 'end-of-period level') : L('gemiddelde', 'average');
      const tsub = L(`${groups.length ? `Kolommen per ${col === 'm' ? 'maand' : 'kwartaal'}: ${FM[met].toLowerCase()} ${B.vn(cu)}${dlt ? ` − ${B.vn(cm)}` : ''}, ${aggW}. ` : ''}Rechts ${pl0} (${aggW}): eigen personeel en inhuur van ${B.vn(cu)}, en het totaal naast ${B.vn(cm)}. Klik op een kostenplaats voor de invoer.`, `${groups.length ? `Columns by ${col === 'm' ? 'month' : 'quarter'}: ${FM[met].toLowerCase()} ${B.vn(cu)}${dlt ? ` − ${B.vn(cm)}` : ''}, ${aggW}. ` : ''}On the right ${pl0} (${aggW}): employees and contractors of ${B.vn(cu)}, and the total next to ${B.vn(cm)}. Click a cost centre for its input.`);
      // tegels
      const mon = (ver, mt) => M12.map(m => CC.reduce((s, c) => s + CCc(ver, c.id)[mt][m], 0));
      const oA = mon(cu, 'own'), xA = mon(cu, 'ext'), tAm = mon(cu, 'fte'), tBm = mon(cm, 'fte'), xB = mon(cm, 'ext');
      const shA = tA ? (eA / tA) * 100 : 0, shB = tB ? (eB / tB) * 100 : 0;
      const cpf = ver => { let s = 0, f = 0; CC.forEach(c => { const x = CCc(ver, c.id); s += sum(x.sal, idx); f += sum(x.fte, idx); }); return f ? s / f : 0; };
      const cA = cpf(cu), cB = cpf(cm), spl = splitOf(cu);
      const kpis = H`<div class="kpis">
        ${A.kpi(H`${agg === 'end' ? L('G&A FTE einde periode', 'G&A FTE end of period') : L('G&A FTE gemiddeld', 'G&A FTE average')}${A.info('r-f-end')}`, f1(tA), 'FTE', `${d1(d)} ${vsW(cm)}`, cls(-d, 0.05), A.spark(tAm, tBm, spl))}
        ${A.kpi(H`${L('Aandeel inhuur', 'Contractor share')}${A.info('r-f-ext')}`, F.p(shA), '', L(`${f1(eA)} FTE · ${F.dpp(shA - shB)} ${vsW(cm)}`, `${f1(eA)} FTE · ${F.dpp(shA - shB)} ${vsW(cm)}`), '', A.spark(xA, xB, spl))}
        ${A.kpi(H`${L(`Δ t.o.v. ${vw(cm)}`, `Δ vs ${vw(cm)}`)}${A.info('r-f-d')}`, d1(d), 'FTE', L(`eigen ${d1(d - de)} · inhuur ${d1(de)}`, `employees ${d1(d - de)} · contractors ${d1(de)}`), cls(-d, 0.05))}
        ${A.kpi(H`${L('Loonkosten per FTE', 'Salary cost per FTE')}${A.info('r-f-cpf')}`, F.n(cA), L('USD per maand', 'USD per month'), `${cB ? F.dp((cA / cB - 1) * 100) : '–'} ${vsW(cm)}`, cls(-(cA - cB), 0.5))}
      </div>`;
      // grafiek: hele jaar, gestapeld eigen + inhuur, rood streepje = totaal vergelijking
      const chartFn = w => {
        const h = 230, pl = 40, pr = 8, pt = 24, pb = 26, pw = w - pl - pr, ph = h - pt - pb;
        const sc = nice(0, Math.max(1, ...tAm, ...tBm) * 1.04);
        const yv = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph, slot = pw / 12, bw = Math.min(28, slot * 0.6);
        const [hid, defs] = hatchDef();
        let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${esc(L(`FTE per maand, eigen personeel en inhuur, ${B.vn(cu)} tegen ${B.vn(cm)}`, `FTE by month, employees and contractors, ${B.vn(cu)} against ${B.vn(cm)}`))}">${defs}`;
        for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${yv(t)}" y2="${yv(t)}"/><text x="${pl - 8}" y="${yv(t) + 4}" text-anchor="end">${esc(F.n(t))}</text>`;
        M12.forEach(m => {
          const cx = pl + slot * (m + 0.5), o = oA[m], e = xA[m], t = tAm[m], r = tBm[m];
          const tip = esc(`${MND[m]} · ${B.vn(cu)}: ${f1(t)} FTE (${L('eigen', 'employees')} ${f1(o)}, ${L('inhuur', 'contractors')} ${f1(e)})\n${B.vn(cm)}: ${f1(r)} FTE`);
          s += `<rect x="${cx - bw / 2}" y="${yv(o)}" width="${bw}" height="${Math.max(0, yv(0) - yv(o))}" style="${verStyle(cu, [m], hid)}" data-tip="${tip}"/>`;
          if (e > 0) s += `<rect x="${cx - bw / 2}" y="${yv(o + e)}" width="${bw}" height="${Math.max(1, yv(o) - yv(o + e))}" style="fill:var(--soft);stroke:var(--ink);stroke-width:1.2;stroke-dasharray:3 2" data-tip="${tip}"/>`;
          s += `<line x1="${cx - bw / 2 - 4}" x2="${cx + bw / 2 + 4}" y1="${yv(r)}" y2="${yv(r)}" style="stroke:var(--bad);stroke-width:2.5" data-tip="${tip}"/>`;
          if (slot >= 24) s += `<text class="lab" x="${cx}" y="${Math.min(yv(t), yv(r)) - 6}" text-anchor="middle" style="font-size:${slot < 36 ? 10 : 11}px">${esc(F.n(t, t % 1 ? 1 : 0))}</text>`;
          s += `<text x="${cx}" y="${h - 8}" text-anchor="middle"${slot < 26 ? ' style="font-size:10px"' : ''}>${esc(slot < 22 ? MND[m][0] : MND[m])}</text>`;
        });
        s += `<line class="axis" x1="${pl}" x2="${w - pr}" y1="${yv(0)}" y2="${yv(0)}"/>`;
        return s + '</svg>';
      };
      const [lh, ld] = hatchDef();
      const sw = st => raw(`<svg width="14" height="12" aria-hidden="true">${st}</svg>`);
      const legend = H`<div class="legend" style="margin:0 0 6px">${B.isFc(cu) ? H`<span>${sw(`<rect x="1" y="1" width="12" height="10" rx="2" style="fill:var(--ink);stroke:var(--ink)"/>`)} ${L('Eigen personeel (actual)', 'Employees (actual)')}</span><span>${sw(`${ld}<rect x="1" y="1" width="12" height="10" rx="2" style="fill:url(#${lh});stroke:var(--ink)"/>`)} ${L('Eigen personeel (forecast)', 'Employees (forecast)')}</span>` : H`<span>${sw(`${ld}<rect x="1" y="1" width="12" height="10" rx="2" style="${verStyle(cu, M12, lh)}"/>`)} ${L('Eigen personeel', 'Employees')}</span>`}<span>${sw('<rect x="1" y="1" width="12" height="10" rx="2" style="fill:var(--soft);stroke:var(--ink);stroke-dasharray:3 2"/>')} ${L('Inhuur', 'Contractors')}</span><span>${sw('<line x1="0" x2="14" y1="6" y2="6" style="stroke:var(--bad);stroke-width:2.5"/>')} ${L(`Totaal ${B.vn(cm)}`, `Total ${B.vn(cm)}`)}</span></div>`;
      const g0 = tAm[0], g1 = tAm[11];
      const chT = L(`${Math.abs(g1 - g0) < 0.05 ? `FTE blijft het hele jaar ${f1(g0)}` : `FTE ${g1 > g0 ? 'stijgt' : 'daalt'} van ${f1(g0)} in januari naar ${f1(g1)} in december`}; inhuur in december ${f1(xA[11])}`, `${Math.abs(g1 - g0) < 0.05 ? `FTE stays at ${f1(g0)} all year` : `FTE ${g1 > g0 ? 'rises' : 'falls'} from ${f1(g0)} in January to ${f1(g1)} in December`}; contractors in December ${f1(xA[11])}`);
      const ctbl = H`<table><thead><tr><th class="tl">${L('Maand', 'Month')}</th><th>${L('Eigen', 'Employees')} ${sv(cu)}</th><th>${L('Inhuur', 'Contractors')} ${sv(cu)}</th><th>${L('Totaal', 'Total')} ${sv(cu)}</th><th>${L('Totaal', 'Total')} ${sv(cm)}</th><th>Δ</th></tr></thead><tbody>${M12.map(m => H`<tr><th class="tl">${mlong(m)}</th><td${cxa('fte', 'all', 'own', m, 'end', 'v', cu, cm)}>${f1(oA[m])}</td><td${cxa('fte', 'all', 'ext', m, 'end', 'v', cu, cm)}>${f1(xA[m])}</td><td${cxa('fte', 'all', 'fte', m, 'end', 'v', cu, cm)}>${f1(tAm[m])}</td><td${cxa('fte', 'all', 'fte', m, 'end', 'v', cm, cu)}>${f1(tBm[m])}</td><td class="${cls(-(tAm[m] - tBm[m]), 0.05)}"${cxa('fte', 'all', 'fte', m, 'end', 'd', cu, cm)}>${d1(tAm[m] - tBm[m])}</td></tr>`)}</tbody></table>`;
      const yLab = FY ? L('Jaar', 'Year') : L('Periode', 'Period');
      // crewplan aan boord (vessel-template, regel FTE), los van de G&A-FTE
      const cb = [...BIZ.map(x => ({ f: x.id, naam: x.naam })), { f: 'all', naam: L('Totaal vloot', 'Total fleet'), tot: 1 }].map(x => ({ ...x, a: FA(cu, x.f, idx).cfte, z: FA(cm, x.f, idx).cfte, n: VES.filter(v => (x.f === 'all' || v.biz === x.f) && inFleet(cu, v.id, idx)).length }));
      const crewT = H`<table class="kbt"><thead><tr><th class="tl">Business</th><th>${L('Schepen', 'Vessels')}</th><th>${mk(vmk(cu, idx))}${sv(cu)}</th><th>${mk(vmk(cm, idx))}${sv(cm)}</th><th>Δ</th><th>${L('Per schip', 'Per vessel')}</th></tr></thead><tbody>${cb.map(x => H`<tr class="${x.tot ? 'tot' : ''}"><th scope="row" class="tl">${x.naam}</th><td>${F.n(x.n)}</td><td${cxa('fa', 'cfte', x.f, ixs, 'v', cu, cm)}>${f1(x.a)}</td><td${cxa('fa', 'cfte', x.f, ixs, 'v', cm, cu)}>${f1(x.z)}</td><td${cxa('fa', 'cfte', x.f, ixs, 'd', cu, cm)}>${d1(x.a - x.z)}</td><td>${x.n ? f1(x.a / x.n) : '–'}</td></tr>`)}</tbody></table>`;
      return H`<div class="rp"><div class="vh"><div><h1>${title}</h1><p>${L(`${P.l} · ${B.vn(cu)} tegen ${B.vn(cm)} · kantoorpersoneel (G&A): ${CC.length} kostenplaatsen in ${ENTS().length} entiteiten · FTE = eigen personeel + inhuur · onderaan apart het crewplan aan boord`, `${P.l} · ${B.vn(cu)} against ${B.vn(cm)} · office staff (G&A): ${CC.length} cost centres in ${ENTS().length} entities · FTE = employees + contractors · crew plan on board shown separately at the bottom`)}</p></div></div>
        ${crumbs()}
        ${A.uitleg(L(H`G&A FTE (kantoorpersoneel) per kostenplaats, gegroepeerd per entiteit, met subtotalen en een totaal. ${A.term('eigen', 'Eigen personeel')} en ${A.term('inhuur', 'inhuur')} tellen samen op tot het totaal; kies ${A.term('fteperiode', 'einde periode of gemiddeld')}.`, H`G&A FTE (office staff) by cost centre, grouped by entity, with subtotals and a total. ${A.term('eigen', 'Employees')} and ${A.term('inhuur', 'contractors')} add up to the total; choose ${A.term('fteperiode', 'end of period or average')}.`), L('De invoer heeft één FTE-stand per maand: einde periode is de stand in de laatste maand van de gekozen periode, gemiddeld het gemiddelde van die maanden. Tabel en tegels volgen de periode bovenaan; de grafiek toont altijd het hele jaar per maand. Klik op een kostenplaats om de invoer te openen, op een getal voor de uitleg.', 'The input has one FTE level per month: end of period is the level in the last month of the selected period, average is the mean of those months. The table and tiles follow the period at the top; the chart always shows the full year by month. Click a cost centre to open its input, a number for its explanation.'))}
        <div class="vxbar">
          <div class="fld"><span>${L('Kolommen', 'Columns')}</span>${seg('fteCol', col, [['m', L('Maand', 'Month')], ['q', L('Kwartaal', 'Quarter')], ['y', yLab]], L('Kolommen', 'Columns'))}</div>
          <div class="fld"><span>${L('Telling', 'Count')}</span>${seg('fteAgg', agg, [['end', L('Einde periode', 'End of period')], ['avg', L('Gemiddeld', 'Average')]], L('Telling', 'Count'))}</div>
          ${col !== 'y' ? H`<div class="fld"><span>${L('In de kolommen', 'In the columns')}</span>${seg('fteM', met, Object.entries(FM), L('In de kolommen', 'In the columns'))}</div><div class="fld"><span>${L('Waarde', 'Value')}</span>${seg('fteD', dlt ? '1' : '0', [['0', sv(cu)], ['1', `Δ ${sv(cm)}`]], L('Waarden of afwijking', 'Values or variance'))}</div>` : ''}
        </div>
        ${kpis}
        <section class="card"><div class="figbar"><div><h2>${L('G&A FTE per kostenplaats en entiteit', 'G&A FTE by cost centre and entity')} · ${P.l}${A.info('r-f-tab')}</h2><p class="sub">${tsub}</p></div></div><div class="scroll">${table}</div></section>
        ${A.figure('f-ch', H`${chT}${A.info('r-f-ch')}`, L(`FTE per maand, hele jaar. Staaf = ${B.vn(cu)}: eigen personeel onder, inhuur erboven; rood streepje = totaal ${B.vn(cm)}.`, `FTE by month, full year. Bar = ${B.vn(cu)}: employees at the bottom, contractors on top; red tick = total ${B.vn(cm)}.`), H`${legend}${A.chart(chartFn)}`, ctbl)}
        <p class="note">${L('FTE is een momentopname per maand uit de invoer per kostenplaats; inhuur telt mee in het totaal. Loonkosten per FTE = salarissen ÷ FTE-maanden over de gekozen periode.', 'FTE is a monthly snapshot from the input per cost centre; contractors count towards the total. Salary cost per FTE = salaries ÷ FTE months over the selected period.')}</p>
        <section class="card crew"><div class="figbar"><div><h2>${L('Crewplan aan boord per business (geen G&A)', 'Crew plan on board by business (not G&A)')}${A.info('r-f-crew')}</h2><p class="sub">${L(`Gemiddeld aantal FTE aan boord volgens de templateregel Crewplan in number of FTE, ${pl0}. Dit is de bemanning van de schepen, niet het kantoorpersoneel hierboven; de kosten staan in Operating expenses (Total crew expenses).`, `Average FTE on board from the template line Crewplan in number of FTE, ${pl0}. This is the crew of the vessels, not the office staff above; the costs are in Operating expenses (Total crew expenses).`)}</p></div></div><div class="scroll">${crewT}</div></section></div>`;
    },
    after
  };
  ROUTEN.fte = ['FTE', 'FTE'];

  /* ---------- uitleg bij grafieken en kerncijfers ---------- */
  const T = (t, what, how, good) => ({ t, what, how, good });
  A.help.add({
    'r-pl': T(['Winst-en-verliesrekening', 'Profit and loss account'], ['De W&V van de bekeken versie naast de vergelijkingsversie en een derde versie als referentie, voor de gekozen periode.', 'The P&L of the selected version next to the comparison version and a third version for reference, for the selected period.'], ['Geconsolideerd op basis van het trading result excl. fees (TRX): de interne fees (C&O fee, insurance management fee, ship management fees internal en ICT support fee) zijn geëlimineerd, ook per business en per schip, zodat alles optelt tot de groep. Δ = bekeken versie − vergelijkingsversie. Kosten zijn negatief, dus een positieve Δ is altijd gunstig. Δ % deelt door de absolute waarde van de vergelijking.', 'Consolidated on trading result excl. fees (TRX): the internal fees (C&O fee, insurance management fee, ship management fees internal and ICT support fee) are eliminated, also per business and per vessel, so everything adds up to the group. Δ = selected version − comparison version. Costs are negative, so a positive Δ is always favourable. Δ % divides by the absolute value of the comparison.'], ['Kleine afwijkingen, en een toelichting bij elke grote. Klik op een Δ om te zien waar die vandaan komt.', 'Small variances, and a comment on every large one. Click a Δ to see where it comes from.']),
    'r-kern': T(['Kerncijfers', 'Key figures'], ['De operationele drijvers achter de W&V: employed days, utilization, hire per day, TCE (per day), operating expenses per day en (voor de groep) G&A FTE.', 'The operational drivers behind the P&L: employed days, utilization, hire per day, TCE (per day), operating expenses per day and (for the group) G&A FTE.'], ['Utilization = Employed days ÷ Operational days; Hire per day = Charter hire ÷ Employed days; TCE (per day) = Net revenue ÷ Operational days; Operating expenses per day = Operating expenses ÷ OPEX days. Verhoudingen komen uit de totalen van de periode.', 'Utilization = Employed days ÷ Operational days; Hire per day = Charter hire ÷ Employed days; TCE (per day) = Net revenue ÷ Operational days; Operating expenses per day = Operating expenses ÷ OPEX days. Ratios come from the totals of the period.'], ['Utilization en TCE gelijk of hoger dan de vergelijking, operating expenses per day gelijk of lager.', 'Utilization and TCE equal to or above the comparison, operating expenses per day equal or lower.']),
    'r-drill': T(['Uitsplitsing', 'Breakdown'], ['Een regel of kengetal uitgesplitst naar business en schip, of naar entiteit en kostenplaats, met de afwijking per maand.', 'A line or KPI broken down by business and vessel, or by entity and cost centre, with the variance per month.'], ['Zelfde rekenregels als de W&V. Gesorteerd van ongunstigste naar gunstigste afwijking.', 'Same calculation as the P&L. Sorted from least to most favourable variance.'], ['De grootste afwijkingen bovenaan horen een toelichting te hebben.', 'The largest variances at the top should have a comment.']),
    'r-kpitab': { t: ['Kengetallen per schip', 'KPIs by vessel'], what: ['Per schip de employed days, utilization, hire per day, TCE (per day), operating expenses per day en het trading result.', 'Per vessel the employed days, utilization, hire per day, TCE (per day), operating expenses per day and trading result.'], how: ['Trading result per kalenderdag = trading result ÷ calendar days, zodat schepen die een deel van het jaar varen vergelijkbaar zijn. Bij veel schepen (Crew Transfer heeft er 30) staan eerst de eerste 15 in de gekozen sortering; met de knop eronder zie je ze allemaal. Het totaal telt altijd alle schepen.', 'Trading result per calendar day = trading result ÷ calendar days, so vessels that sail part of the year can be compared. With many vessels (Crew Transfer has 30) the first 15 in the selected sort order are shown first; the button below shows them all. The total always includes every vessel.'], good: ['Operating expenses per day onder het streepje (vergelijking) en een positief trading result per dag.', 'Operating expenses per day below the tick (comparison) and a positive trading result per day.'], terms: ['bezetting', 'tce', 'opexdag', 'tarief'] },
    'r-kpibar': T(['Trading result per kalenderdag', 'Trading result per calendar day'], ['Welk schip het meest en het minst verdient per dag.', 'Which vessel earns the most and the least per day.'], ['Trading result ÷ calendar days in de vloot. Het grijze streepje is de vergelijkingsversie. Bij meer dan 20 schepen staan de beste en slechtste 8 in de grafiek; de tabelweergave en de knop Toon alle laten alle schepen zien.', 'Trading result ÷ calendar days in the fleet. The grey tick is the comparison version. With more than 20 vessels the chart shows the best and worst 8; the table view and the Show all button show every vessel.'], ['Alle staven rechts van nul en op of voorbij het streepje.', 'All bars to the right of zero and at or beyond the tick.']),
    'r-kas-chart': T(['Kaspositie per kwartaal', 'Cash position per quarter'], ['De eindstand per kwartaal van beide versies tegen het convenant.', 'The quarter-end balance of both versions against the covenant.'], ['Beginstand + EBITDA − dokkingen − nieuwbouw − investeringen in overige activa + lening en verkoop − rente, aflossing en belasting.', 'Opening balance + EBITDA − drydockings − newbuilding − investments in other assets + loan and sale − interest, repayment and tax.'], ['Elk kwartaal ruim boven de rode lijn.', 'Every quarter well above the red line.']),
    'r-kas-end': T(['Kas eind 2027', 'Cash at end of 2027'], ['De verwachte kasstand op 31 december.', 'The expected cash balance on 31 December.'], ['Eindstand Q4 uit het kasstroomoverzicht.', 'Q4 closing balance from the cash flow statement.'], ['Hoger dan de vergelijking en ruim boven het convenant.', 'Higher than the comparison and well above the covenant.']),
    'r-kas-low': T(['Laagste kwartaalstand', 'Lowest quarter-end balance'], ['Het krapste moment van het jaar.', 'The tightest point of the year.'], ['Minimum van de vier eindstanden.', 'Minimum of the four quarter-end balances.'], ['Minstens 2 mln boven het convenant; daaronder kleurt het rood.', 'At least 2 m above the covenant; below that it turns red.']),
    'r-kas-net': T(['Netto kasstroom', 'Net cash flow'], ['De verandering van de kas over het jaar.', 'The change in cash over the year.'], ['Eindstand Q4 − beginstand Q1.', 'Q4 closing balance − Q1 opening balance.'], ['Positief, of een daling die door geplande investeringen verklaard wordt.', 'Positive, or a decline explained by planned capex.']),
    'r-kas-dock': T(['Dokkingen', 'Drydockings'], ['De uitgaven aan dokkingen in het jaar.', 'Spending on drydockings in the year.'], ['Som van de dokkosten van alle dokregels uit Dokkingen.', 'Sum of the drydock costs of all drydock lines from Drydockings.'], ['In lijn met het budget; extra dokkingen hebben een toelichting.', 'In line with the budget; extra drydockings have a comment.']),
    'r-brug': T(['Brug tussen twee versies', 'Bridge between two versions'], ['Hoe je van het resultaat in de vergelijkingsversie naar de bekeken versie komt.', 'How you get from the result in the comparison version to the selected version.'], ['Geconsolideerd, zonder interne fees. Vlootwijzigingen = trading result excl. fees van de maanden dat een schip maar in één versie vaart. Dokkingen = verschil in drydock days × hire per day. Volume = overige verschillen in employed days × hire per day van de vergelijking. Hire per day = employed days × verschil in hire per day (vaste bedragen voor charter hire tellen hier mee). Daarna overige omzet en voyage related expenses (inclusief commissions, zonder C&O fee), operating expenses excl. fees, G&A en de posten onder het EBITDA.', 'Consolidated, without internal fees. Fleet changes = trading result excl. fees of the months a vessel sails in only one version. Drydockings = difference in drydock days × hire per day. Volume = other differences in employed days × hire per day of the comparison. Hire per day = employed days × difference in hire per day (fixed amounts for charter hire count here). Then other revenue and voyage related expenses (including commissions, without the C&O fee), operating expenses excl. fees, G&A and items below EBITDA.'], ['Weinig grote stappen, en elke grote stap is verklaard.', 'Few large steps, and every large step is explained.']),
    'r-regels': T(['Afwijking per W&V-regel', 'Variance by P&L line'], ['De tien regels met de grootste afwijking.', 'The ten lines with the largest variance.'], ['Bekeken versie − vergelijking per regel, voor de gekozen periode.', 'Selected version − comparison per line, for the selected period.'], ['Korte balken; lange balken hebben een toelichting.', 'Short bars; long bars have a comment.']),
    'r-ic': T(['Geëlimineerde interne fees', 'Eliminated internal fees'], ['De interne fees die de schepen betalen aan de eigen entiteiten, en het trading result zoals de businesses het invullen.', 'The internal fees the vessels pay to the group’s own entities, and the trading result as the businesses enter it.'], ['Intercompany fees = C&O fee + insurance management fee + ship management fees internal + ICT support fee, als kosten (negatief). Trading result = trading result excl. fees + intercompany fees; dat is het getal op Schepen, Vloot-KPI’s en Per schip. De W&V zelf telt deze regels niet mee.', 'Intercompany fees = C&O fee + insurance management fee + ship management fees internal + ICT support fee, as costs (negative). Trading result = trading result excl. fees + intercompany fees; that is the figure on Vessels, Fleet KPIs and By vessel. The P&L itself leaves these lines out.'], ['De fees bewegen mee met de omzet (de C&O fee is 2,5% van de gross revenue); een sprong zonder omzetverschil vraagt om uitleg.', 'The fees move with revenue (the C&O fee is 2.5% of gross revenue); a jump without a revenue difference needs explaining.']),
    'r-objecten': T(['Afwijking per schip en kostenplaats', 'Variance by vessel and cost centre'], ['Welke schepen en kostenplaatsen het meest afwijken.', 'Which vessels and cost centres deviate most.'], ['Trading result excl. fees per schip (geconsolideerd, zoals de W&V) en G&A per kostenplaats (kosten negatief); de tien grootste.', 'Trading result excl. fees per vessel (consolidated, like the P&L) and G&A per cost centre (costs negative); the ten largest.'], ['Geen enkel onderdeel dat de totale afwijking alleen verklaart zonder toelichting.', 'No single unit explaining the total variance without a comment.']),
    'r-heat': T(['Heatmap per schip en maand', 'Heatmap by vessel and month'], ['Waar en wanneer het trading result excl. fees afwijkt (geconsolideerd, zoals de brug).', 'Where and when the trading result excl. fees deviates (consolidated, like the bridge).'], ['Kleurintensiteit volgt de wortel van de afwijking, zodat ook kleinere afwijkingen zichtbaar zijn. Bij veel schepen staan eerst de 12 met de grootste afwijking in de periode; de tabelweergave toont alle schepen.', 'Colour intensity follows the square root of the variance, so smaller variances are visible too. With many vessels the 12 with the largest variance in the period are shown first; the table view shows every vessel.'], ['Vooral neutrale cellen; een rij of kolom vol rood vraagt om uitleg.', 'Mostly neutral cells; a row or column full of red needs explaining.']),
    'r-lijst': T(['Materiële afwijkingen', 'Material variances'], ['Alle afwijkingen boven de drempel, op groep-, business-, schip-, entiteit- en kostenplaatsniveau.', 'All variances above the threshold, at group, business, vessel, entity and cost centre level.'], ['Materieel als de afwijking groter is dan het drempelpercentage van de vergelijking én groter dan het drempelbedrag (instelbaar onder Beheer).', 'Material if the variance exceeds the threshold percentage of the comparison and the threshold amount (set under Admin).'], ['Elke regel heeft een toelichting, van de invuller of bij het rapport.', 'Every row has a comment, from the contributor or on the report.']),
    'r-vx': T(['Verkenner', 'Explorer'], ['Een draaitabel over alle W&V-regels en kengetallen.', 'A pivot table over all P&L lines and KPIs.'], ['Zelfde rekenregels als de rapporten. Totalen worden opnieuw berekend, dus verhoudingen zoals utilization kloppen ook in de totaalregel.', 'Same calculation as the reports. Totals are recalculated, so ratios such as utilization are correct in the total row too.'], ['Gebruik Δ en Δ % om snel de uitschieters te vinden; bewaar weergaven die je vaker nodig hebt.', 'Use Δ and Δ % to find outliers quickly; save views you need more often.']),
    'r-s-tr': { t: ['Trading result van het schip', 'Trading result of the vessel'], what: ['Net revenue min operating expenses van dit schip in de gekozen periode.', 'Net revenue minus operating expenses of this vessel in the selected period.'], how: ['Charter hire + overige opbrengsten − commissions − C&O fee (2,5% van de gross revenue) − voyage, port & bunker expenses − operating expenses, inclusief de interne fees: hetzelfde getal als op Schepen. In de geconsolideerde W&V telt het schip mee zonder interne fees. Afschrijvingen tellen niet mee.', 'Charter hire + other revenue − commissions − C&O fee (2.5% of gross revenue) − voyage, port & bunker expenses − operating expenses, including the internal fees: the same figure as on Vessels. In the consolidated P&L the vessel counts without internal fees. Depreciation is not included.'], good: ['Op of boven de vergelijking.', 'At or above the comparison.'], terms: ['vlootresultaat', 'cofee', 'trx'] },
    'r-s-util': { t: ['Utilization', 'Utilization'], what: ['Hoeveel van de operationele dagen het schip betaald werk had.', 'How many of the operational days the vessel had paid work.'], how: ['Employed days ÷ Operational days. Operational days = employed + regular unemployed + hot en cold lay-up days; niet-operationele dagen (dok, overig gepland, ongepland) tellen niet mee.', 'Employed days ÷ Operational days. Operational days = employed + regular unemployed + hot and cold lay-up days; non-operational days (drydock, other planned, unplanned) do not count.'], good: ['Tankers en standby-schepen boven 95%, offshore en crew transfer boven 85%.', 'Tankers and standby vessels above 95%, offshore and crew transfer above 85%.'], terms: ['bezetting', 'operationeel', 'ingezet'] },
    'r-s-tce': { t: ['TCE (per day)', 'TCE (per day)'], what: ['De netto opbrengst per operationele dag, na commissions, C&O fee en voyage related expenses.', 'Net earnings per operational day, after commissions, C&O fee and voyage related expenses.'], how: ['Net revenue ÷ Operational days.', 'Net revenue ÷ Operational days.'], good: ['Op of boven de vergelijking en de markt.', 'At or above the comparison and the market.'], terms: ['tce', 'operationeel'] },
    'r-s-opexd': { t: ['Operating expenses per day', 'Operating expenses per day'], what: ['Wat het schip per dag kost om te laten varen.', 'What the vessel costs to operate per day.'], how: ['Operating expenses ÷ OPEX days. OPEX days = operational + non-operational days, dus ook dok; als de dagencontrole klopt, is dat gelijk aan calendar days.', 'Operating expenses ÷ OPEX days. OPEX days = operational + non-operational days, so drydock included; when the days check passes, that equals calendar days.'], good: ['Op of onder de vergelijking; meer dan 5% erboven geeft een waarschuwing.', 'At or below the comparison; more than 5% above triggers a warning.'], terms: ['opexdag', 'opexdagen'] },
    'r-s-pl': T(['W&V van het schip', 'Vessel P&L'], ['De opbrengsten en kosten van dit schip met de regelnamen uit het vessel-template, en daaronder de dagen (Fleet plan).', 'This vessel’s revenue and costs with the line names from the vessel template, and the days below them (Fleet plan).'], ['Eerst de regels zoals het schip in de geconsolideerde W&V meetelt (zonder interne fees, tot en met trading result excl. fees), daaronder de interne fees en het trading result zoals ingevuld op Schepen. Zelfde rekenregels als de invoer; kosten negatief. Vaste bedragen voor charter hire, commissions en C&O fee tellen mee zoals ze zijn ingevoerd. Klik op een getal voor de opbouw.', 'First the lines as the vessel counts in the consolidated P&L (without internal fees, down to trading result excl. fees), then the internal fees and the trading result as entered on Vessels. Same calculation as the input; costs negative. Fixed amounts for charter hire, commissions and C&O fee count as entered. Click a number for its build-up.'], ['Afwijkingen verklaard door dagen of hire per day, niet door onverwachte kosten.', 'Variances explained by days or hire per day, not by unexpected costs.']),
    'r-s-dock': T(['Dokking en vloot', 'Drydocking and fleet'], ['Wanneer het schip dokt en in welke maanden het in de vloot is.', 'When the vessel is drydocked and which months it is in the fleet.'], ['Uit Dokkingen (per dokregel de soort, de maanden, de dagen en de kosten) en de vlootplanning per versie. Een regel die nieuw is in de forecast staat erbij.', 'From Drydockings (per drydock line the type, months, days and cost) and the fleet plan per version. A line that is new in the forecast is marked.'], ['Dokking op het geplande moment en binnen het budget.', 'Drydocking at the planned time and within budget.']),
    'r-s-trend': T(['Verloop per maand', 'Monthly trend'], ['Het trading result per maand in drie versies.', 'The trading result per month in three versions.'], ['Doorgetrokken = actual, gestippeld = forecast; de andere versies als dunnere lijnen.', 'Solid = actual, dashed = forecast; the other versions as thinner lines.'], ['De forecast volgt het patroon van de actuals; geen onverklaarde sprongen.', 'The forecast follows the pattern of the actuals; no unexplained jumps.']),
    'r-s-util-ch': T(['Utilization per maand', 'Utilization by month'], ['De utilization per maand, met de vergelijking als streepje.', 'Utilization per month, with the comparison as a tick.'], ['Employed days ÷ Operational days per maand.', 'Employed days ÷ Operational days per month.'], ['Staven op of boven het streepje.', 'Bars at or above the tick.']),
    'r-s-rate-ch': T(['Hire per day per maand', 'Hire per day by month'], ['De hire per day per maand.', 'The hire per day per month.'], ['Charter hire ÷ Employed days; met een vast bedrag voor charter hire is dat het tarief dat er effectief uit volgt.', 'Charter hire ÷ Employed days; with a fixed amount for charter hire this is the effective rate that results from it.'], ['Stabiel of stijgend; een sprong hoort bij een nieuw contract.', 'Stable or rising; a jump belongs to a new contract.']),
    'r-s-opex': T(['Operating expenses per day per categorie', 'Operating expenses per day by category'], ['Welke kostensoort de operating expenses per day drijft.', 'Which cost type drives operating expenses per day.'], ['Kosten per categorie ÷ OPEX days in de periode. Bemanning = Total crew expenses; technisch onderhoud = Total maintenance and repairs; stores = consumables en lub-oil; verzekeringen = Total insurance; management fee = Total shipmanagement fees; overige = ICT en other operating expenses.', 'Costs per category ÷ OPEX days in the period. Crew = Total crew expenses; repairs & maintenance = Total maintenance and repairs; stores = consumables and lub-oil; insurance = Total insurance; management fee = Total shipmanagement fees; other = ICT and other operating expenses.'], ['Elke balk op of onder het streepje.', 'Every bar at or below the tick.']),
    'r-s-rank': T(['Positie binnen de business', 'Position within the business'], ['Hoe het schip scoort ten opzichte van de andere schepen van dezelfde business.', 'How the vessel scores against the other vessels of the same business.'], ['Trading result ÷ calendar days, van hoog naar laag. Bij meer dan 12 schepen zie je de top 3, het schip met twee buren aan elke kant en de onderste 3.', 'Trading result ÷ calendar days, from high to low. With more than 12 vessels you see the top 3, the vessel with two neighbours on each side and the bottom 3.'], ['In de bovenste helft van de business.', 'In the top half of the business.']),
    'r-k-st': { t: ['Status invoer', 'Input status'], what: ['De status van de entiteit waartoe deze kostenplaats hoort: open, ingediend, goedgekeurd of teruggestuurd.', 'The status of the entity this cost centre belongs to: open, submitted, approved or returned.'], how: ['G&A wordt per entiteit ingediend: de invuller van de entiteit dient al haar kostenplaatsen in één keer in. Daarom geldt de status voor de hele entiteit.', 'G&A is submitted per entity: the entity’s contributor submits all its cost centres at once. That is why the status applies to the whole entity.'], good: ['Goedgekeurd vóór de deadline; bij teruggestuurd staat de reden in de ronde.', 'Approved before the deadline; if returned, the reason is shown in the cycle.'], terms: ['entiteit', 'budgethouder'] },
    'r-k-ovz': { t: ['Alle kostenplaatsen per entiteit', 'All cost centres by entity'], what: ['Elke kostenplaats met G&A, FTE en budgethouder, gegroepeerd per entiteit met een subtotaal.', 'Every cost centre with G&A, FTE and budget holder, grouped by entity with a subtotal.'], how: ['Een kostenplaats is een combinatie van entiteit en kostenplaatsnummer: 0300 Finance & Control bestaat in H10, S20 en P40. De status staat bij de entiteit.', 'A cost centre is a combination of entity and cost centre number: 0300 Finance & Control exists in H10, S20 and P40. The status is shown with the entity.'], good: ['Geen kostenplaats die de afwijking van haar entiteit alleen verklaart zonder toelichting.', 'No cost centre that explains its entity’s variance on its own without a comment.'], terms: ['kostenplaats', 'entiteit', 'budgethouder'] },
    'r-k-tot': T(['G&A-kosten', 'G&A costs'], ['De kosten van deze kostenplaats in de gekozen periode.', 'The costs of this cost centre in the selected period.'], ['Personeelskosten + huisvesting + ICT + advies + reizen + overig.', 'Staff costs + housing + ICT + advisory + travel + other.'], ['Op of onder de vergelijking.', 'At or below the comparison.']),
    'r-k-fte': T(['FTE', 'FTE'], ['Het gemiddelde aantal fulltime medewerkers.', 'The average number of full-time employees.'], ['Gemiddelde van de FTE per maand in de periode.', 'Average of the monthly FTE in the period.'], ['Gelijk aan het plan; extra FTE horen bij een besluit.', 'Equal to the plan; extra FTE belong to a decision.']),
    'r-k-gpf': T(['G&A per FTE', 'G&A per FTE'], ['De totale kosten per medewerker per maand.', 'Total costs per employee per month.'], ['G&A ÷ FTE-maanden.', 'G&A ÷ FTE months.'], ['Hooguit 5% boven de vergelijking.', 'At most 5% above the comparison.']),
    'r-k-cat': T(['G&A per categorie', 'G&A by category'], ['De kostensoorten van deze kostenplaats in drie versies.', 'The cost types of this cost centre in three versions.'], ['Zelfde rekenregels als de invoer; kosten negatief.', 'Same calculation as the input; costs negative.'], ['Afwijkingen bij één categorie zijn makkelijk te verklaren; overal een beetje meer is een signaal.', 'Variances in one category are easy to explain; a bit more everywhere is a signal.']),
    'r-k-delta': T(['Waar de afwijking zit', 'Where the variance is'], ['De afwijking per kostensoort.', 'The variance by cost type.'], ['Bekeken versie − vergelijking, kosten negatief: blauw is lager.', 'Selected version − comparison, costs negative: blue is lower.'], ['Korte balken.', 'Short bars.']),
    'r-k-fte-ch': T(['FTE per maand', 'FTE by month'], ['Het aantal FTE per maand, met de vergelijking als streepje.', 'FTE per month, with the comparison as a tick.'], ['Uit de invoer per kostenplaats.', 'From the input per cost centre.'], ['Op het streepje.', 'On the tick.']),
    'r-k-gpf-ch': T(['G&A per FTE per maand', 'G&A per FTE by month'], ['De kosten per medewerker door het jaar heen.', 'Costs per employee through the year.'], ['G&A van de maand ÷ FTE van de maand.', 'G&A of the month ÷ FTE of the month.'], ['Een vlak verloop; pieken horen bij advies of reizen.', 'A flat trend; peaks belong to advisory or travel.']),
    'r-sc-out': T(['Uitkomst van het scenario', 'Scenario outcome'], ['Het resultaat van FC1 met de aannames van de schuifjes.', 'The FC1 result with the assumptions from the sliders.'], ['Alleen april t/m december verandert; de actuals blijven staan.', 'Only April to December change; the actuals stay.'], ['Ook in het pessimistische scenario een positief resultaat en kas boven het convenant.', 'A positive result and cash above the covenant even in the pessimistic scenario.']),
    'r-tornado': T(['Tornadodiagram', 'Tornado chart'], ['Welke aanname het netto resultaat het meest beïnvloedt.', 'Which assumption affects net result most.'], ['Elke aanname apart naar laag en hoog; de rest blijft op basis.', 'Each assumption separately to low and high; the rest stays at base.'], ['Weet welke twee aannames het zwaarst wegen en onderbouw die het best.', 'Know which two assumptions weigh most and support those best.']),
    'r-abf': T(['Verloop per maand', 'Monthly trend'], ['De gekozen maatstaf per maand in drie versies.', 'The selected measure per month in three versions.'], ['Doorgetrokken = actual, gestippeld = forecast.', 'Solid = actual, dashed = forecast.'], ['De forecast sluit aan op de actuals en het seizoenspatroon.', 'The forecast connects to the actuals and the seasonal pattern.']),
    'r-acc': T(['Voorspelkracht', 'Forecast accuracy'], ['Hoe dicht eerdere versies bij de uitkomst van 2026 lagen.', 'How close earlier versions came to the 2026 outcome.'], ['(Voorspeld − uitkomst) ÷ uitkomst.', '(Forecast − outcome) ÷ outcome.'], ['Binnen ±3%, en niet steeds aan dezelfde kant.', 'Within ±3%, and not always on the same side.']),
    'r-q1': T(['Budget tegen actual', 'Budget against actual'], ['Hoe goed het budget het trading result van de eerste drie maanden voorspelde.', 'How well the budget predicted the trading result of the first three months.'], ['(Budget − actual) ÷ actual per business.', '(Budget − actual) ÷ actual per business.'], ['Binnen ±5%.', 'Within ±5%.'])
  });

  A.help.add({
    'r-cx': { t: ['Uitleg bij een getal', 'Explanation of a number'], what: ['Klik op een getal in een rapporttabel, of ga erheen met Tab en de pijltjestoetsen en druk op Enter. Je ziet de regel, de kolom (periode en versie), het getal met eenheid, hoe het is opgebouwd en waar het vandaan komt.', 'Click a number in a report table, or move to it with Tab and the arrow keys and press Enter. You see the row, the column (period and version), the number with its unit, how it is built up and where it comes from.'], how: ['De opbouw telt op tot het getal: een W&V-regel per business, schip of kostenplaats (de grootste vijf plus de rest), een kengetal als teller en noemer, een Δ als versie A − versie B. Een Δ in de W&V opent nog steeds de uitsplitsing.', 'The build-up adds up to the number: a P&L line by business, vessel or cost centre (the five largest plus the rest), a KPI as numerator and denominator, a Δ as version A − version B. A Δ in the P&L still opens the breakdown.'], good: ['Elk getal is terug te voeren op de invoer of de actuals; via Naar de invoer zie je de bron. Sluiten met Esc of een klik ernaast.', 'Every number can be traced back to the input or the actuals; Go to the input shows the source. Close with Esc or a click elsewhere.'] },
    'r-f-end': { t: ['G&A FTE einde periode of gemiddeld', 'G&A FTE end of period or average'], what: ['Het aantal FTE van het kantoor (alle kostenplaatsen samen), eigen personeel plus inhuur. De bemanning aan boord staat apart onder Crewplan.', 'The office FTE (all cost centres together), employees plus contractors. The crew on board is shown separately under Crew plan.'], how: ['Einde periode = de stand in de laatste maand van de gekozen periode; gemiddeld = het gemiddelde van de maanden in de periode. Δ = bekeken versie − vergelijking.', 'End of period = the level in the last month of the selected period; average = the mean of the months in the period. Δ = selected version − comparison.'], good: ['Gelijk aan het plan; extra FTE horen bij een besluit en hebben een toelichting.', 'Equal to the plan; extra FTE belong to a decision and have a comment.'], terms: ['fteperiode', 'fte'] },
    'r-f-ext': { t: ['Aandeel inhuur', 'Contractor share'], what: ['Welk deel van de FTE inhuur is (uitzendkrachten, zzp’ers, gedetacheerden).', 'Which part of the FTE are contractors (temporary staff, freelancers, secondees).'], how: ['Inhuur ÷ totaal FTE, met dezelfde telling (einde periode of gemiddeld).', 'Contractors ÷ total FTE, with the same count (end of period or average).'], good: ['Laag en tijdelijk; structurele inhuur is vaak duurder dan eigen personeel.', 'Low and temporary; structural use of contractors is often more expensive than employees.'], terms: ['inhuur', 'eigen'] },
    'r-f-d': { t: ['Verschil in FTE', 'Difference in FTE'], what: ['Hoeveel FTE de bekeken versie afwijkt van de vergelijking, gesplitst in eigen personeel en inhuur.', 'How many FTE the selected version differs from the comparison, split into employees and contractors.'], how: ['Totaal bekeken versie − totaal vergelijking; eigen = totaal − inhuur.', 'Total selected version − total comparison; employees = total − contractors.'], good: ['Nul, of een verschil dat bij een besluit hoort (bijvoorbeeld een nieuwe functie).', 'Zero, or a difference that belongs to a decision (for example a new role).'], terms: ['fte', 'inhuur'] },
    'r-f-cpf': { t: ['Loonkosten per FTE', 'Salary cost per FTE'], what: ['De gemiddelde salariskosten per FTE per maand, over alle kostenplaatsen.', 'The average salary cost per FTE per month, across all cost centres.'], how: ['Salarissen ÷ FTE-maanden over de gekozen periode (zonder sociale lasten en overige personeelskosten).', 'Salaries ÷ FTE months over the selected period (excluding social charges and other staff costs).'], good: ['Hooguit een paar procent boven de vergelijking (loonronde); een grote sprong wijst op een fout in FTE of salarissen.', 'At most a few percent above the comparison (pay rise); a big jump points to an error in FTE or salaries.'] },
    'r-f-tab': { t: ['FTE per kostenplaats en entiteit', 'FTE by cost centre and entity'], what: ['Per kostenplaats het aantal FTE per maand of kwartaal, en rechts eigen personeel, inhuur, het totaal en de vergelijking voor de gekozen periode.', 'Per cost centre the FTE by month or quarter, and on the right employees, contractors, the total and the comparison for the selected period.'], how: ['Kostenplaatsen zijn gegroepeerd per entiteit (rechtspersoon) met een subtotaal. Een kwartaalkolom telt volgens de gekozen telling: einde kwartaal of gemiddeld over het kwartaal.', 'Cost centres are grouped by entity (legal entity) with a subtotal. A quarter column counts according to the selected count: end of quarter or average over the quarter.'], good: ['Geen onverwachte sprongen tussen maanden; elke verandering hoort bij een in- of uitstroom.', 'No unexpected jumps between months; every change belongs to someone joining or leaving.'], terms: ['kostenplaats', 'inhuur', 'eigen'] },
    'r-kpibiz': { t: ['Kengetallen per business', 'KPIs by business'], what: ['Per business (Tankers, Offshore Support, Emergency Response en Crew Transfer) en voor de hele vloot: het aantal schepen, utilization, TCE (per day), operating expenses per day en het trading result, met de afwijking van de vergelijking.', 'Per business (Tankers, Offshore Support, Emergency Response and Crew Transfer) and for the whole fleet: the number of vessels, utilization, TCE (per day), operating expenses per day and trading result, with the variance from the comparison.'], how: ['Verhoudingen komen uit de opgetelde dagen en bedragen van alle schepen van de business (B.sumV), niet uit het gemiddelde van de schepen. Klik op een business om de lijst per schip te filteren.', 'Ratios come from the summed days and amounts of all vessels of the business, not from the average of the vessels. Click a business to filter the vessel list.'], good: ['Geen business met dalende utilization én stijgende operating expenses per day zonder toelichting.', 'No business with falling utilization and rising operating expenses per day without a comment.'], terms: ['bezetting', 'tce', 'opexdag', 'business'] },
    'r-kpibm': { t: ['Kengetallen per business naast elkaar', 'KPIs by business side by side'], what: ['Voor elk kengetal een balk per business, met de vergelijkingsversie als streepje.', 'For each KPI a bar per business, with the comparison version as a tick.'], how: ['Eén kleur voor de waarde en een streepje voor de vergelijking (IBCS), zodat je de businesses per kengetal vergelijkt. Elk paneel heeft een eigen schaal.', 'One colour for the value and a tick for the comparison (IBCS), so you compare the businesses per KPI. Each panel has its own scale.'], good: ['Utilization en TCE op of voorbij het streepje, operating expenses per day ervoor.', 'Utilization and TCE at or beyond the tick, operating expenses per day before it.'], terms: ['ibcs'] },
    'r-def-util': { t: ['Utilization', 'Utilization'], what: ['Het deel van de operationele dagen waarop de schepen betaald werk hadden.', 'The share of operational days on which the vessels had paid work.'], how: ['Employed days ÷ Operational days × 100. Employed days = fixed + unfixed employed days. Operational days = employed + regular unemployed + hot en cold lay-up days. Niet-operationele dagen (planned drydock, other planned en unplanned) tellen niet mee.', 'Employed days ÷ Operational days × 100. Employed days = fixed + unfixed employed days. Operational days = employed + regular unemployed + hot and cold lay-up days. Non-operational days (planned drydock, other planned and unplanned) do not count.'], good: ['Op of boven de vergelijking; een daling hoort bij meer unemployed of lay-up days en heeft een toelichting.', 'At or above the comparison; a fall belongs to more unemployed or lay-up days and has a comment.'], terms: ['bezetting', 'ingezet', 'operationeel', 'idle'] },
    'r-def-tce': { t: ['TCE (per day)', 'TCE (per day)'], what: ['Time charter equivalent: wat een schip netto per operationele dag verdient.', 'Time charter equivalent: what a vessel earns net per operational day.'], how: ['Net revenue ÷ Operational days. Net revenue = gross revenue − voyage related expenses (commissions, C&O fee, other voyage, port en bunker expenses) + net revenue unfixed.', 'Net revenue ÷ Operational days. Net revenue = gross revenue − voyage related expenses (commissions, C&O fee, other voyage, port and bunker expenses) + net revenue unfixed.'], good: ['Op of boven de vergelijking. Vergelijk binnen een business: een crew transfer vessel verdient per dag veel minder dan een tanker.', 'At or above the comparison. Compare within a business: a crew transfer vessel earns far less per day than a tanker.'], terms: ['tce', 'cofee', 'nru'] },
    'r-def-opexd': { t: ['Operating expenses per day', 'Operating expenses per day'], what: ['De operationele kosten per dag dat het schip in de vloot is.', 'The operating costs per day the vessel is in the fleet.'], how: ['Operating expenses ÷ OPEX days. OPEX days = operational + non-operational days; als de dagencontrole klopt, is dat gelijk aan calendar days. Operating expenses zijn inclusief de intercompany fees (insurance, ship management en ICT).', 'Operating expenses ÷ OPEX days. OPEX days = operational + non-operational days; when the days check passes, that equals calendar days. Operating expenses include the intercompany fees (insurance, ship management and ICT).'], good: ['Op of onder de vergelijking; meer dan 5% erboven geeft een waarschuwing bij de checks.', 'At or below the comparison; more than 5% above gives a warning in the checks.'], terms: ['opexdag', 'opexdagen'] },
    'r-def-tr': { t: ['Trading result', 'Trading result'], what: ['Het resultaat van de schepen vóór G&A en afschrijvingen.', 'The result of the vessels before G&A and depreciation.'], how: ['Net revenue − operating expenses, inclusief de C&O fee en de interne fees. Trading result excl. fees (TRX) laat die interne fees weg.', 'Net revenue − operating expenses, including the C&O fee and the internal fees. Trading result excl. fees (TRX) leaves those internal fees out.'], good: ['Op of boven de vergelijking.', 'At or above the comparison.'], terms: ['vlootresultaat', 'trx', 'cofee'] },
    'r-s-days': { t: ['Dagencontrole', 'Days check'], what: ['Of de dagen van het schip in elke maand optellen tot de kalenderdagen.', 'Whether the vessel’s days add up to the calendar days in every month.'], how: ['OPEX days = operational days + non-operational days moet gelijk zijn aan calendar days (Fleet × dagen in de maand). Een verschil komt meestal door dokdagen uit Dokkingen of een dag die dubbel is ingevuld.', 'OPEX days = operational days + non-operational days must equal calendar days (Fleet × days in the month). A difference usually comes from drydock days in Drydockings or a day entered twice.'], good: ['Groen in elke maand. Zolang de controle rood is, kan de business niet worden ingediend.', 'Green in every month. As long as the check is red, the business cannot be submitted.'], terms: ['opexdagen', 'kalender'] },
    'r-f-crew': { t: ['Crewplan aan boord', 'Crew plan on board'], what: ['Het gemiddelde aantal bemanningsleden (FTE) aan boord van de schepen, per business.', 'The average number of crew (FTE) on board the vessels, by business.'], how: ['Templateregel Crewplan in number of FTE per schip en maand, opgeteld per business en gemiddeld over de maanden van de periode. Dit staat los van de G&A-FTE van het kantoor; de kosten zitten in Operating expenses (Total crew expenses).', 'Template line Crewplan in number of FTE per vessel and month, added up per business and averaged over the months of the period. This is separate from the office G&A FTE; the costs are in Operating expenses (Total crew expenses).'], good: ['In lijn met het aantal schepen; meer crew per schip hoort bij een ander vaarschema of contract.', 'In line with the number of vessels; more crew per vessel belongs to a different sailing schedule or contract.'], terms: ['crewplan', 'fte'] },
    'r-f-ch': { t: ['FTE per maand', 'FTE by month'], what: ['Het aantal FTE per maand over het hele jaar: eigen personeel onder, inhuur erboven, en de vergelijking als rood streepje.', 'FTE by month over the full year: employees at the bottom, contractors on top, and the comparison as a red tick.'], how: ['Som van de FTE van alle kostenplaatsen per maand. Donker = actual, gearceerd = forecast.', 'Sum of the FTE of all cost centres per month. Dark = actual, hatched = forecast.'], good: ['Staven op het streepje; een groeiende inhuurlaag vraagt om een besluit.', 'Bars on the tick; a growing contractor layer calls for a decision.'], terms: ['fte', 'inhuur'] }
  });

  /* ---------- voor de presentatiemodule ---------- */
  // A.R.bridge(from, to, flt, idx) → stappen; A.R.waterfall(stappen, {noAct}) → fn(breedte) die een SVG-tekst geeft
  A.R = { bridge, bridgeTitle, waterfall, lineChart, colTicks, mv, MM, fteOf, PLR, PLN, LEAFN, KPIM, plLines, variances, vmk, sv, vw, cmp, third, drOpen, go2, nice, hatchDef };
})();
