/* Budgettool-prototype: presentatiemodule. Stelt een deck samen uit de cijfers van de tool, toont het als 16:9-voorbeeld,
   presenteert schermvullend en maakt een echte PowerPoint (PptxGenJS, alleen geladen bij export) met eigen grafieken en tabellen.
   Alle namen en cijfers zijn verzonnen. Eigen opslag: localStorage 'bt-deck-1'. */
'use strict';
(() => {
  const A = window.APP, B = A.B, { LAST, sum, VES, CC, BIZ, M12, MND } = B;
  const { S, ST, V, ACT, CHGH, H, raw, esc, F, $, $$, I, L, tr } = A;

  const CDN = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
  const DKEY = 'bt-deck-1';
  const SW = 13.333, SH = 7.5, FONT = 'Calibri', NUMF = 'Segoe UI'; // huisstijl: Calibri voor tekst, Segoe UI voor cijfers
  // Vaste dia-kleuren (de dia blijft wit, ook in donkere modus, net als in PowerPoint)
  const C = { ink: '1F2433', mut: '5B6475', line: 'D5DAE3', soft: 'F3F5F9', navy: '1C1B57', blue: '1F70C1', red: 'C4320A', py: 'A3ABB9', fc: '7F7EAD', white: 'FFFFFF', warn: '9A4A06' };
  const BX = { title: [0.5, 0.3, 12.33, 0.95], sub: [0.5, 1.22, 12.33, 0.32], main: [0.5, 1.75, 7.75, 4.95], side: [8.55, 1.75, 4.28, 4.95], full: [0.5, 1.75, 12.33, 4.95] };
  const SC0 = { rate: 0, util: 0, opex: 0, ga: 0, fx: 1.1 };

  /* ---------- rekenhulpjes (per tekenbeurt onthouden) ---------- */
  let MEMO = {};
  const memo = (k, f) => (k in MEMO ? MEMO[k] : (MEMO[k] = f()));
  const plOf = (ver, sc) => memo('pl' + ver + (sc ? JSON.stringify(sc) : ''), () => B.pl(ver, 'all', sc || null));
  const cvOf = (ver, id) => memo('v' + ver + id, () => B.calcV(ver, id));
  const ccOf = (ver, id) => memo('c' + ver + id, () => B.calcCC(ver, id));
  const sm = (ver, k, c) => sum(plOf(ver)[k], c.idx);
  const vcode = v => ({ FC: 'FC', BU: 'BU', PY: 'PY' }[v] || B.short(v));
  const cwOf = v => (B.isBu(v) ? L('budget', 'budget') : B.isAc(v) ? L('vorig jaar', 'last year') : B.vn(v));
  const ob = d => (d < 0 ? L('onder', 'below') : L('boven', 'above'));
  const hl = (d, cost) => ((cost ? d > 0 : d < 0) ? L('lager', 'lower') : L('hoger', 'higher'));
  const mAbs = d => F.m(Math.abs(d));
  const flat = d => Math.abs(d) < 5e4; // minder dan 0,05 mln: in lijn
  const obp = (d, c) => (flat(d) ? L(`gelijk aan ${c.cw}`, `in line with ${c.cw}`) : `${mAbs(d)} ${ob(d)} ${c.cw}`);
  const lc = s => (/^[A-Z&]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  const plu = (n, a1, an, b1, bn) => `${n} ${L(n === 1 ? a1 : an, n === 1 ? b1 : bn)}`;
  const and = () => L(' en ', ' and ');
  const mu = () => L('mln USD', 'USD m');
  const dm1 = v => F.s(F.n(v / 1e6, 1), Math.round(v / 1e5)); // ±x,x zonder eenheid

  function ctx() {
    const ver = S.ver, cmp = A.otherVer(), p = A.period();
    return { ver, cmp, idx: p.idx, pl: p.l, pk: p.k, vn: B.vn(ver), cn: B.vn(cmp), cw: cwOf(cmp) };
  }
  const vt = c => L(`${c.vn} t.o.v. ${c.cn}`, `${c.vn} vs ${c.cn}`);
  const isAct = (ver, idx) => B.isAc(ver) || (B.isFc(ver) && idx.every(m => m <= B.amOf(ver)));
  // IBCS: actual donker, budget omlijnd, forecast lichter gevuld (arcering bestaat niet in PowerPoint-grafieken), vorig jaar grijs
  const vcol = (ver, idx) => (B.isBu(ver) ? C.white : B.isAc(ver) ? C.py : isAct(ver, idx) ? C.navy : C.fc);
  // In de waterval kan budget geen omlijning krijgen (de basis moet onzichtbaar blijven): daar lichtgrijs
  const wfTot = (ver, idx) => (B.isBu(ver) ? 'C9CED8' : vcol(ver, idx));

  // Brug van vergelijking naar bekeken versie (zelfde logica als de afwijkingsanalyse, maar per versiepaar)
  function bridge(c) {
    return memo('br', () => {
      const { ver, cmp, idx } = c;
      let vol = 0, rate = 0, oth = 0;
      VES.forEach(v => {
        const f = cvOf(ver, v.id), b = cvOf(cmp, v.id);
        idx.forEach(m => {
          const rb = b.rate[m] || f.rate[m];
          vol += (f.emp[m] - b.emp[m]) * rb;
          rate += f.emp[m] * (f.rate[m] - rb);
          oth += (f.othr[m] - f.comm[m] - f.voy[m] + f.CO[m]) - (b.othr[m] - b.comm[m] - b.voy[m] + b.CO[m]); // zonder C&O fee (geconsolideerd)
        });
      });
      const d = k => sm(ver, k, c) - sm(cmp, k, c);
      return [
        { l: L(`${c.cn} netto resultaat`, `${c.cn} net result`), sh: vcode(cmp), v: sm(cmp, 'nr', c), type: 'start', col: wfTot(cmp, idx) },
        { l: L('Volume (ingezette dagen)', 'Volume (employed days)'), sh: L('Volume', 'Volume'), v: vol, kort: L(['minder ingezette dagen', 'meer ingezette dagen'], ['fewer employed days', 'more employed days']) },
        { l: 'Hire per day', sh: L('Tarief', 'Rate'), v: rate, kort: L(['lagere hire per day', 'hogere hire per day'], ['lower hire per day', 'higher hire per day']) },
        { l: L('Overige omzet en reiskosten', 'Other revenue and voyage costs'), sh: L('Overig', 'Other'), v: oth, kort: L(['overige omzet en reiskosten', 'overige omzet en reiskosten'], ['other revenue and voyage costs', 'other revenue and voyage costs']) },
        { l: 'Opex', sh: 'Opex', v: d('opex'), kort: L(['hogere opex', 'lagere opex'], ['higher opex', 'lower opex']) },
        { l: 'G&A', sh: 'G&A', v: d('ga'), kort: L(['hogere G&A', 'lagere G&A'], ['higher G&A', 'lower G&A']) },
        { l: L('Onder EBITDA', 'Below EBITDA'), sh: L('Onder EBITDA', 'Below EBITDA'), v: d('nr') - d('ebitda'), kort: L(['posten onder het EBITDA', 'posten onder het EBITDA'], ['items below EBITDA', 'items below EBITDA']) },
        { l: L(`${c.vn} netto resultaat`, `${c.vn} net result`), sh: vcode(ver), v: sm(ver, 'nr', c), type: 'end', col: wfTot(ver, idx) }
      ];
    });
  }
  function headline(c) {
    const st = bridge(c), tot = st[st.length - 1].v - st[0].v;
    const main = st.filter(s => !s.type && s.v * tot > 0).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 2);
    const why = main.map(s => s.kort[s.v < 0 ? 0 : 1]).join(and());
    return { tot, why: flat(tot) ? '' : why, txt: L(`Netto resultaat ${obp(tot, c)}${why && !flat(tot) ? ', vooral door ' + why : ''}`, `Net result ${obp(tot, c)}${why && !flat(tot) ? ', mainly due to ' + why : ''}`) };
  }
  function kpis(c) {
    return memo('kpi', () => {
      const fa = A.fleetAgg(c.ver, 'all', c.idx), fb = A.fleetAgg(c.cmp, 'all', c.idx);
      const list = [
        { l: L('Netto resultaat', 'Net result'), a: sm(c.ver, 'nr', c), b: sm(c.cmp, 'nr', c), f: 'm' },
        { l: 'EBITDA', a: sm(c.ver, 'ebitda', c), b: sm(c.cmp, 'ebitda', c), f: 'm' },
        { l: 'Trading result excl. fees', a: sm(c.ver, 'tr', c), b: sm(c.cmp, 'tr', c), f: 'm' }, // geconsolideerd (TRX)
        { l: L('Utilization vloot', 'Fleet utilization'), a: fa.util, b: fb.util, f: 'pp' },
        { l: L('TCE per dag', 'TCE per day'), a: fa.tce, b: fb.tce, f: 'usd' },
        { l: L('Opex per dag', 'Opex per day'), a: fa.opexd, b: fb.opexd, f: 'usd', cost: 1 }
      ].map(k => {
        const d = k.a - k.b, g = k.cost ? -d : d, eps = k.f === 'm' ? 5e4 : k.f === 'pp' ? 0.05 : Math.abs(k.b) * 0.0005;
        const val = x => (k.f === 'm' ? F.n(x / 1e6, 1) : k.f === 'pp' ? F.n(x, 1) : F.n(x));
        const dt = k.f === 'm' ? F.dm(d) : k.f === 'pp' ? F.dpp(d) : F.dp(k.b ? (d / k.b) * 100 : 0);
        return { ...k, d, value: val(k.a), bval: val(k.b), unit: k.f === 'm' ? mu() : k.f === 'pp' ? '%' : L('USD/dag', 'USD/day'), dt, dfull: L(`${dt} t.o.v. ${c.cw}`, `${dt} vs ${c.cw}`), cls: g > eps ? 'pos' : g < -eps ? 'neg' : '' };
      });
      return { list, fa, fb };
    });
  }
  function variances(c) {
    return memo('var', () => {
      const { ver, cmp, idx } = c, out = [];
      VES.forEach(v => {
        const a = sum(cvOf(ver, v.id).tr, idx), b = sum(cvOf(cmp, v.id).tr, idx), d = a - b;
        if ((a || b) && A.material(d, b)) out.push({ key: 'v:' + v.id, l: v.naam, sub: A.bizName(v.biz), d });
      });
      CC.forEach(x => {
        const a = sum(ccOf(ver, x.id).tot, idx), b = sum(ccOf(cmp, x.id).tot, idx), d = b - a; // lagere kosten = gunstig
        if (A.material(d, b)) out.push({ key: 'cc:' + x.id, l: B.ccName(x.id), sub: 'G&A', d });
      });
      out.forEach(x => { const cm = ST.CM[x.key]; x.t = cm && cm.t && String(cm.t).trim() ? tr(cm.t) : ''; });
      return out.sort((a, b) => a.d - b.d);
    });
  }
  // Liquiditeit per maand uit de balans (5.5): Free Cash excl. Contingency Reserve tegenover de minimale liquiditeit van de versie.
  // Het laagste punt telt over de forecastmaanden (de actualmaanden liggen vast); een versie zonder maandbalans valt terug op FC1.
  function cashOf(c) {
    return memo('cash', () => {
      const a = B.hasBal(c.ver) ? c.ver : 'FC', b = B.hasBal(c.cmp) && c.cmp !== a ? c.cmp : a === 'BU' ? 'FC' : 'BU', ba = B.bal(a), bb = B.bal(b), am = ba.am, min = ba.liq[0].min;
      const fm = M12.filter(m => m > am), q = B.lowFree(ba).m;
      const rng = fm.length && am >= 0 ? `${MND[fm[0]]}–${MND[11]}` : L('hele jaar', 'full year');
      return { a, b, ba, bb, am, min, q, rng, low: ba.liq[q].free, marg: ba.liq[q].free - min };
    });
  }
  // Balans en kasstroom van de bekeken versie en de vergelijking; zonder eindbalans of maandbalans valt de dia terug op FC1
  function balOf(c) {
    return memo('bal', () => {
      const a = B.balClose(c.ver) ? c.ver : 'FC', b = B.balClose(c.cmp) && c.cmp !== a ? c.cmp : a === 'BU' ? 'FC' : 'BU';
      const ea = B.hasBal(a) ? B.bal(a).bs[11] : B.balClose(a), eb = B.hasBal(b) ? B.bal(b).bs[11] : B.balClose(b);
      return { a, b, ea, eb, ya: (B.ver(a) || {}).jaar || 2027, yb: (B.ver(b) || {}).jaar || 2027 };
    });
  }
  const QM = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]];
  const cfAgg = (bl, k, ms) => (k === 'opening' ? bl.cf[ms[0]].opening : k === 'closing' ? bl.cf[ms[ms.length - 1]].closing : sum(bl.cf.map(x => x[k]), ms));
  function tornado() {
    return memo('tor', () => {
      const sc = { ...SC0, ...(S.sc || {}) }, nrOf = s => sum(plOf('FC', s).nr);
      const base = nrOf(sc), nr0 = nrOf(null), fx2 = (a, b) => `${F.n(a, 2)} / ${F.n(b, 2)}`;
      const dr = [
        ['Hire per day ±10%', 'hire per day', { rate: sc.rate - 10 }, { rate: sc.rate + 10 }],
        [L('Bezetting ±5 pp', 'Utilisation ±5 pp'), L('bezetting', 'utilisation'), { util: sc.util - 5 }, { util: sc.util + 5 }],
        [L('Opex per dag ±5%', 'Opex per day ±5%'), L('opex per dag', 'opex per day'), { opex: sc.opex + 5 }, { opex: sc.opex - 5 }],
        ['G&A ±5%', 'G&A', { ga: sc.ga + 5 }, { ga: sc.ga - 5 }],
        [L(`Koers EUR ${fx2(1.2, 1)}`, `EUR rate ${fx2(1.2, 1)}`), L('de EUR-koers', 'the EUR rate'), { fx: 1.2 }, { fx: 1.0 }]
      ].map(([l, nm, x, y]) => { const va = nrOf({ ...sc, ...x }) - base, vb = nrOf({ ...sc, ...y }) - base; return { l, nm, lo: Math.min(va, vb), hi: Math.max(va, vb) }; })
        .sort((x, y) => y.hi - y.lo - (x.hi - x.lo));
      return { sc, base, nr0, dr, custom: Object.keys(SC0).some(k => sc[k] !== SC0[k]) };
    });
  }
  function fleet(c) {
    return memo('fl', () => {
      const { ver, cmp, idx } = c;
      const all = VES.filter(v => B.data[ver].fleet[v.id] || B.data[cmp].fleet[v.id])
        .map(v => ({ v, d: sum(cvOf(ver, v.id).tr, idx) - sum(cvOf(cmp, v.id).tr, idx) })).sort((x, y) => y.d - x.d);
      // Met 30+ schepen past niet elk schip op een dia: de 11 grootste afwijkingen en de rest samen
      const MAXV = 12, big = all.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, MAXV - 1), rest = all.filter(x => !big.includes(x));
      const vs = all.length <= MAXV ? all : [...big.sort((x, y) => y.d - x.d), { v: { id: 'rest', naam: L(`Overige ${rest.length} schepen`, `Other ${rest.length} vessels`) }, d: rest.reduce((s, x) => s + x.d, 0), rest: 1 }];
      const biz = BIZ.map(z => { const a = A.fleetAgg(ver, z.id, idx), b = A.fleetAgg(cmp, z.id, idx); return { id: z.id, n: A.bizName(z.id), ua: a.util, ub: b.util, d: a.tr - b.tr }; });
      const fa = kpis(c).fa, fb = kpis(c).fb;
      return { vs, all, biz, tot: { id: 'all', n: L('Vloot', 'Fleet'), ua: fa.util, ub: fb.util, d: fa.tr - fb.tr } };
    });
  }
  const openUnits = () => (A.UNITS || []).filter(u => { const w = A.W(u.id); return !w || w.st !== 'goedgekeurd'; }).length;

  /* ---------- tekstmaat: kleinere letter als de tekst niet past ---------- */
  function fitPt(lines, w, h, max, min = 10) {
    for (let pt = max; pt > min; pt -= 1) {
      const cpl = Math.max(8, ((w - 0.3) * 72) / (pt * 0.52));
      const rows = lines.reduce((s, x) => s + Math.max(1, Math.ceil(String(x).length / cpl)), 0);
      if ((rows * pt * 1.2 + Math.max(0, lines.length - 1) * pt * 0.5) / 72 <= h) return pt;
    }
    return min;
  }
  const titlePt = t => fitPt([t || ' '], BX.title[2] + 0.3, BX.title[3], 24, 16);

  /* ---------- tabellen: huisstijl via Tabellen bouwen (A.TB), één grid voor voorbeeld en PowerPoint ---------- */
  // Cijfers in k USD zonder decimalen ("-" onder 0,5k), Δ % met één decimaal, geen rood of blauw; oude tot 1 → sub, tot 2 → tot.
  const kU = () => L('k USD', 'USD k'), vTit = () => L('Verschil', 'Variance');
  const kv = v => A.TB.fmt({ bron: 'pl' }, v), kd = d => A.TB.fmtD({ bron: 'pl' }, d, 'd'), kp = (a, b) => A.TB.fmtD({ bron: 'pl' }, b ? ((a - b) / Math.abs(b)) * 100 : null, 'dp');
  const stOf = tot => (tot === 2 ? 'tot' : tot ? 'sub' : 'n');
  const vlab = v => (B.isAc(v) ? 'Actual' : B.short(v));

  /* ---------- slidetypen ---------- */
  const T = {
    titel: {
      n: ['Titel', 'Title'],
      build(c, v) {
        return { title: `${tplName(v)} · ${c.vn}`, bullets: [L(`${vt(c)} · ${c.pl}`, `${vt(c)} · ${c.pl}`), L('Stand 14 april 2027 · actuals t/m maart', 'As of 14 April 2027 · actuals to March')], sub: '' };
      }
    },
    samenvatting: {
      n: ['Samenvatting', 'Summary'],
      build(c) {
        const h = headline(c), k = kpis(c).list, fl = fleet(c), ca = cashOf(c), vr = variances(c), t = tornado();
        const top = fl.all.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2);
        const u = k[3], tce = k[4], noTxt = vr.filter(x => !x.t).length, open = openUnits(), td = t.dr[0], q = MND[ca.q];
        return {
          title: ca.marg >= 0
            ? L(`Netto resultaat ${flat(h.tot) ? 'gelijk aan ' + c.cw : ob(h.tot) + ' ' + c.cw}, vrije kas blijft boven het minimum`, `Net result ${flat(h.tot) ? 'in line with ' + c.cw : ob(h.tot) + ' ' + c.cw}, free cash stays above the minimum`)
            : L(`Netto resultaat ${flat(h.tot) ? 'gelijk aan ' + c.cw : ob(h.tot) + ' ' + c.cw}, vrije kas zakt onder het minimum`, `Net result ${flat(h.tot) ? 'in line with ' + c.cw : ob(h.tot) + ' ' + c.cw}, free cash falls below the minimum`),
          sub: `${vt(c)} · ${c.pl}`,
          bullets: [
            L(`Netto resultaat ${F.m(k[0].a)} USD: ${obp(h.tot, c)}${h.why ? ', vooral door ' + h.why : ''}`, `Net result USD ${F.m(k[0].a)}: ${obp(h.tot, c)}${h.why ? ', mainly due to ' + h.why : ''}`),
            L(`Grootste afwijkingen in trading result: ${top.map(x => `${x.v.naam} ${F.dm(x.d)}`).join(and())}`, `Largest variances in trading result: ${top.map(x => `${x.v.naam} ${F.dm(x.d)}`).join(and())}`),
            L(`Utilization vloot ${F.p(u.a)} (${F.dpp(u.d)}); TCE per dag ${F.n(tce.a)} USD (${tce.dt})`, `Fleet utilization ${F.p(u.a)} (${F.dpp(u.d)}); TCE per day USD ${F.n(tce.a)} (${tce.dt})`),
            ca.marg >= 0
              ? L(`Laagste vrije kas ${F.m(ca.low)} USD in ${q} (${B.vn(ca.a)}), ${mAbs(ca.marg)} boven de minimale liquiditeit`, `Lowest free cash USD ${F.m(ca.low)} in ${q} (${B.vn(ca.a)}), ${mAbs(ca.marg)} above the minimum liquidity`)
              : L(`Vrije kas zakt in ${q} tot ${F.m(ca.low)} USD (${B.vn(ca.a)}): ${mAbs(ca.marg)} onder de minimale liquiditeit`, `Free cash falls to USD ${F.m(ca.low)} in ${q} (${B.vn(ca.a)}): ${mAbs(ca.marg)} below the minimum liquidity`),
            L(`Open punten: ${plu(noTxt, 'materiële afwijking', 'materiële afwijkingen', 'material variance', 'material variances')} zonder toelichting, ${plu(open, 'onderdeel', 'onderdelen', 'unit', 'units')} nog niet goedgekeurd; grootste gevoeligheid: ${td.nm} (bandbreedte ${F.m(td.hi - td.lo)})`,
              `Open items: ${plu(noTxt, 'materiële afwijking', 'materiële afwijkingen', 'material variance', 'material variances')} without explanation, ${plu(open, 'onderdeel', 'onderdelen', 'unit', 'units')} not yet approved; biggest sensitivity: ${td.nm} (range ${F.m(td.hi - td.lo)})`)
          ]
        };
      }
    },
    kerncijfers: {
      n: ['Kerncijfers', 'Key figures'],
      build(c) {
        const { list: k, fa, fb } = kpis(c), e = k[1], u = k[3], dga = sm(c.ver, 'ga', c) - sm(c.cmp, 'ga', c);
        return {
          title: Math.abs(u.d) < 0.05
            ? L(`EBITDA ${obp(e.d, c)} bij gelijke bezetting`, `EBITDA ${obp(e.d, c)} at unchanged utilisation`)
            : L(`EBITDA ${obp(e.d, c)} bij ${F.n(Math.abs(u.d), 1)} pp ${u.d < 0 ? 'lagere' : 'hogere'} bezetting`, `EBITDA ${obp(e.d, c)} with ${F.n(Math.abs(u.d), 1)} pp ${u.d < 0 ? 'lower' : 'higher'} utilisation`),
          sub: `${vt(c)} · ${c.pl}`,
          bullets: [
            L(`Ingezette dagen ${F.n(fa.emp)} (${F.dn(fa.emp - fb.emp)} t.o.v. ${c.cw})`, `Employed days ${F.n(fa.emp)} (${F.dn(fa.emp - fb.emp)} vs ${c.cw})`),
            L(`Unemployed en non-operational days (excl. dok) ${F.n(fa.idle + fa.unpl)} (${F.dn(fa.idle + fa.unpl - fb.idle - fb.unpl)})`, `Unemployed and non-operational days (excl. drydock) ${F.n(fa.idle + fa.unpl)} (${F.dn(fa.idle + fa.unpl - fb.idle - fb.unpl)})`),
            L(`G&A ${F.m(-sm(c.ver, 'ga', c))} USD, ${mAbs(dga)} ${hl(dga, true)} dan ${c.cw}`, `G&A USD ${F.m(-sm(c.ver, 'ga', c))}, ${mAbs(dga)} ${hl(dga, true)} than ${c.cw}`)
          ],
          data: { k }
        };
      }
    },
    wv: {
      n: ['W&V t.o.v. vergelijking', 'P&L vs comparison'],
      build(c) {
        // geconsolideerde W&V (basis TRX): interne fees geëlimineerd
        const R = [['net', 'Net revenue excl. IC fees'], ['opex', 'Opex excl. fees', 1], ['tr', 'Trading result excl. fees', 0, 1], ['ga', 'G&A', 1], ['ebitda', 'EBITDA', 0, 1], ['oi', 'Overige bedrijfsopbrengsten'], ['da', 'Afschrijvingen', 1], ['ebit', 'EBIT', 0, 1], ['fin', 'Financieel resultaat'], ['tax', 'Belastingen', 1], ['nr', 'Netto resultaat', 0, 2]];
        const rows = R.map(([k, nl, cost, tot]) => { const a = sm(c.ver, k, c), b = sm(c.cmp, k, c), d = a - b; return { k, l: tr(nl), cost, tot, a, b, d, dp: b ? (d / Math.abs(b)) * 100 : 0 }; });
        const big = rows.filter(r => !r.tot).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)), [r1, r2] = big;
        const nr = rows[rows.length - 1];
        return {
          title: L(`${r1.l} ${mAbs(r1.d)} ${hl(r1.d, r1.cost)} dan ${c.cw}, ${lc(r2.l)} ${mAbs(r2.d)} ${hl(r2.d, r2.cost)}`, `${r1.l} ${mAbs(r1.d)} ${hl(r1.d, r1.cost)} than ${c.cw}, ${lc(r2.l)} ${mAbs(r2.d)} ${hl(r2.d, r2.cost)}`),
          sub: L(`${vt(c)} · ${c.pl} · k USD · geconsolideerd, zonder interne fees`, `${vt(c)} · ${c.pl} · USD k · consolidated, without internal fees`),
          bullets: big.slice(0, 3).map(r => L(`${r.l}: ${F.dm(r.d)} (${F.dp(r.dp)}) t.o.v. ${c.cw}`, `${r.l}: ${F.dm(r.d)} (${F.dp(r.dp)}) vs ${c.cw}`))
            .concat(L(`Netto resultaat ${F.m(nr.a)} USD tegen ${F.m(nr.b)} USD in ${c.cn}`, `Net result USD ${F.m(nr.a)} against USD ${F.m(nr.b)} in ${c.cn}`)),
          data: {
            grid: A.TB.gridOf({ hr: 2, titel: c.pl, kop1: kU(), cols: [c.ver, c.cmp].map(v => ({ boven: B.vn(v).replace(/^.* (\d{4})$/, '$1'), label: vlab(v) })), vTitel: vTit(), vlabels: ['Δ', 'Δ %'],
              rows: rows.map(r => ({ st: stOf(r.tot), label: r.l, v: [kv(r.a), kv(r.b)], d: [kd(r.d), kp(r.a, r.b)] })) })
          }
        };
      }
    },
    brug: {
      n: ['Brug', 'Bridge'],
      build(c) {
        const st = bridge(c), mid = st.filter(s => !s.type).slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
        return {
          title: headline(c).txt,
          sub: L(`Netto resultaat van ${c.cn} naar ${c.vn} · ${c.pl} · mln USD`, `Net result from ${c.cn} to ${c.vn} · ${c.pl} · USD m`),
          bullets: mid.slice(0, 4).map(s => `${s.l}: ${F.dm(s.v)}`)
            .concat(L(`Van ${F.m(st[0].v)} (${c.cn}) naar ${F.m(st[st.length - 1].v)} (${c.vn})`, `From ${F.m(st[0].v)} (${c.cn}) to ${F.m(st[st.length - 1].v)} (${c.vn})`)),
          data: { st }
        };
      }
    },
    vloot: {
      n: ['Vloot', 'Fleet'],
      build(c) {
        const fl = fleet(c), top = fl.all.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 2);
        return {
          title: L(`${top.map(x => `${x.v.naam} (${F.dm(x.d)})`).join(' en ')} bepalen de afwijking in trading result`, `${top.map(x => `${x.v.naam} (${F.dm(x.d)})`).join(' and ')} drive the variance in trading result`),
          sub: L(`Δ trading result per schip, ${vt(c)} · ${c.pl} · k USD`, `Δ trading result by vessel, ${vt(c)} · ${c.pl} · USD k`),
          bullets: fl.biz.map(z => L(`${z.n}: ${F.dm(z.d)} trading result, bezetting ${F.p(z.ua)} (${F.dpp(z.ua - z.ub)})`, `${z.n}: ${F.dm(z.d)} trading result, utilisation ${F.p(z.ua)} (${F.dpp(z.ua - z.ub)})`)),
          data: {
            fl,
            util: A.TB.gridOf({ hr: 2, titel: L('Bezetting', 'Utilisation'), kop1: c.pl, cols: [c.ver, c.cmp].map(v => ({ boven: B.vn(v).replace(/^.* (\d{4})$/, '$1'), label: vlab(v) })), vTitel: vTit(), vlabels: ['Δ pp'],
              rows: fl.biz.concat(fl.tot).map(z => ({ st: z.id === 'all' ? 'sub' : 'n', label: z.n, v: [F.p(z.ua), F.p(z.ub)], d: [F.n(z.ua - z.ub, 1)] })) })
          }
        };
      }
    },
    kas: {
      n: ['Liquiditeit', 'Liquidity'],
      build(c) {
        const ca = cashOf(c), an = B.vn(ca.a), bn = B.vn(ca.b), mn = MND[ca.q], ba = ca.ba, P = ba.parts.F, big = [];
        // grote posten van het jaar: nieuwbouw, nieuwe leningen, dividend en verkoop van schepen
        const add = (arr, sign, nl, en) => M12.forEach(m => { const v = sign * (+arr[m] || 0); if (Math.abs(v) >= 5e5) big.push({ v, t: `${L(nl, en)} ${F.dm(v)} (${MND[m]})` }); });
        add(P.capex, -1, 'nieuwbouw en vlootinvesteringen', 'newbuilds and fleet investments'); add(P.loan, 1, 'nieuwe lening', 'new loan'); add(P.div, -1, 'dividend', 'dividend');
        add(ba.cf.map(x => x.divest), 1, 'verkoop schepen', 'vessel sales');
        const items = big.sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 3).map(x => x.t);
        const bl = [
          L(`Vrije kas eind december ${F.m(ba.liq[11].free)} USD; ${bn}: ${F.m(ca.bb.liq[11].free)} USD`, `Free cash at the end of December USD ${F.m(ba.liq[11].free)}; ${bn}: USD ${F.m(ca.bb.liq[11].free)}`),
          L(`Minimale liquiditeit (convenant) ${F.m(ca.min)} USD; marge op het laagste punt (${mn}) ${F.dm(ca.marg)}`, `Minimum liquidity (covenant) USD ${F.m(ca.min)}; headroom at the lowest point (${mn}) ${F.dm(ca.marg)}`)
        ];
        if (items.length) bl.push(L(`Grote posten ${an}: ${items.join(', ')}`, `Major items ${an}: ${items.join(', ')}`));
        if (ca.a !== c.ver) bl.push(L(`${c.vn} heeft geen balans per maand; de dia toont ${an}`, `${c.vn} has no monthly balance sheet; the slide shows ${an}`));
        else if (ca.b !== c.cmp) bl.push(L(`${c.cn} heeft geen balans per maand; vergeleken met ${bn}`, `${c.cn} has no monthly balance sheet; compared with ${bn}`));
        return {
          title: ca.marg >= 0
            ? L(`Vrije kas blijft boven het minimum; laagste stand ${F.m(ca.low)} USD in ${mn}`, `Free cash stays above the minimum; lowest balance USD ${F.m(ca.low)} in ${mn}`)
            : L(`Vrije kas zakt in ${mn} ${mAbs(ca.marg)} onder het minimum`, `Free cash falls ${mAbs(ca.marg)} below the minimum in ${mn}`),
          sub: L(`Free Cash excl. Contingency Reserve per maand · ${an} en ${bn}${ca.am >= 0 ? ` · actual t/m ${MND[ca.am]}` : ''} · laagste punt ${ca.rng} · mln USD`, `Free Cash excl. Contingency Reserve by month · ${an} and ${bn}${ca.am >= 0 ? ` · actual to ${MND[ca.am]}` : ''} · lowest point ${ca.rng} · USD m`),
          bullets: bl, data: { ca }
        };
      }
    },
    balans: {
      n: ['Balance Sheet', 'Balance Sheet'],
      build(c) {
        const { a, b, ea, eb, ya, yb } = balOf(c), an = B.vn(a), bn = B.vn(b), cw = b === c.cmp ? c.cw : bn, nd = x => x.mortgage - x.cash;
        const R = B.BSL.filter(r => r.t !== 'g' && r.t !== 'chk'), dn = nd(ea) - nd(eb);
        const big = R.filter(r => r.t === 'line').map(r => ({ r, d: ea[r.k] - eb[r.k] })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 2);
        const sol = x => (x.tassets ? (x.teq / x.tassets) * 100 : 0);
        const bl = [
          L(`Netto schuld (Mortgage loans − Cash at bank) ${F.m(nd(ea))} USD; ${bn}: ${F.m(nd(eb))} USD`, `Net debt (Mortgage loans − Cash at bank) USD ${F.m(nd(ea))}; ${bn}: USD ${F.m(nd(eb))}`),
          L(`Solvabiliteit (Total equity ÷ TOTAL ASSETS) ${F.p(sol(ea))}; ${bn}: ${F.p(sol(eb))}`, `Solvency (Total equity ÷ TOTAL ASSETS) ${F.p(sol(ea))}; ${bn}: ${F.p(sol(eb))}`),
          L(`Grootste verschillen: ${big.map(x => `${x.r.l} ${F.dm(x.d)}`).join(and())}`, `Largest differences: ${big.map(x => `${x.r.l} ${F.dm(x.d)}`).join(and())}`)
        ];
        if (a !== c.ver) bl.push(L(`${c.vn} heeft geen balans; de dia toont ${an}`, `${c.vn} has no balance sheet; the slide shows ${an}`));
        else if (b !== c.cmp) bl.push(L(`${c.cn} heeft geen balans; vergeleken met ${bn}`, `${c.cn} has no balance sheet; compared with ${bn}`));
        return {
          title: flat(dn) ? L(`Netto schuld eind ${ya} ${F.m(nd(ea))} USD, gelijk aan ${cw}`, `Net debt at the end of ${ya} USD ${F.m(nd(ea))}, in line with ${cw}`)
            : L(`Netto schuld eind ${ya} ${F.m(nd(ea))} USD, ${mAbs(dn)} ${dn < 0 ? 'lager' : 'hoger'} dan ${cw}`, `Net debt at the end of ${ya} USD ${F.m(nd(ea))}, ${mAbs(dn)} ${dn < 0 ? 'lower' : 'higher'} than ${cw}`),
          sub: L(`Balance Sheet per 31-12-${ya} · ${an} t.o.v. ${bn} (31-12-${yb}) · k USD`, `Balance Sheet at 31-12-${ya} · ${an} vs ${bn} (31-12-${yb}) · USD k`),
          bullets: bl,
          data: {
            grid: A.TB.gridOf({ hr: 2, titel: 'Balance Sheet', kop1: kU(), cols: [[a, ya], [b, yb]].map(([v, y]) => ({ boven: `31-12-${y}`, label: vlab(v) })), vTitel: vTit(), vlabels: ['Δ'],
              rows: R.map(r => ({ st: stOf(r.big ? 2 : r.t === 'tot' ? 1 : 0), label: r.l, v: [kv(ea[r.k]), kv(eb[r.k])], d: [kd(ea[r.k] - eb[r.k])] })) })
          }
        };
      }
    },
    kasstroom: {
      n: ['Cash flow', 'Cash flow'],
      build(c) {
        const ca = cashOf(c), { a, b, ba, bb } = ca, an = B.vn(a), bn = B.vn(b), cw = b === c.cmp ? c.cw : bn, y = (B.ver(a) || {}).jaar || 2027;
        const Y = k => cfAgg(ba, k, M12), YB = k => cfAgg(bb, k, M12), ch = Y('closing') - Y('opening'), dcfo = Y('cfo') - YB('cfo');
        const qn = QM.map(ms => cfAgg(ba, 'net', ms)), qLow = qn.indexOf(Math.min(...qn));
        const bl = [
          L(`Kasstroom uit operationele activiteiten ${F.m(Y('cfo'))} USD, ${flat(dcfo) ? 'gelijk aan ' + cw : mAbs(dcfo) + ' ' + (dcfo < 0 ? 'lager' : 'hoger') + ' dan ' + cw}`, `Cash flow from operating activities USD ${F.m(Y('cfo'))}, ${flat(dcfo) ? 'in line with ' + cw : mAbs(dcfo) + ' ' + (dcfo < 0 ? 'lower' : 'higher') + ' than ' + cw}`),
          L(`Investeren ${F.m(Y('cfi'))} USD en financieren ${F.m(Y('cff'))} USD`, `Investing USD ${F.m(Y('cfi'))} and financing USD ${F.m(Y('cff'))}`),
          L(`Krapste kwartaal: Q${qLow + 1}, netto kasstroom ${F.dm(qn[qLow])}`, `Tightest quarter: Q${qLow + 1}, net cash flow ${F.dm(qn[qLow])}`)
        ];
        if (a !== c.ver) bl.push(L(`${c.vn} heeft geen kasstroom per maand; de dia toont ${an}`, `${c.vn} has no monthly cash flow; the slide shows ${an}`));
        else if (b !== c.cmp) bl.push(L(`${c.cn} heeft geen kasstroom per maand; vergeleken met ${bn}`, `${c.cn} has no monthly cash flow; compared with ${bn}`));
        return {
          title: L(`Kas ${ch < 0 ? 'daalt' : 'stijgt'} ${mAbs(ch)} naar ${F.m(Y('closing'))} USD eind ${y}; operationele kasstroom ${F.m(Y('cfo'))} USD`, `Cash ${ch < 0 ? 'falls' : 'rises'} ${mAbs(ch)} to USD ${F.m(Y('closing'))} at the end of ${y}; operating cash flow USD ${F.m(Y('cfo'))}`),
          sub: L(`Cash flow statement per kwartaal en jaar · ${an} t.o.v. ${bn} · k USD`, `Cash flow statement by quarter and year · ${an} vs ${bn} · USD k`),
          bullets: bl,
          data: {
            grid: A.TB.gridOf({ hr: 2, titel: 'Cash flow', kop1: kU(), vTitel: vTit(), vlabels: ['Δ'],
              cols: [...QM.map((ms, q) => ({ boven: 'Q' + (q + 1), label: vlab(a) })), { boven: L('Jaar', 'Year'), label: vlab(a), gapBefore: 1 }, { boven: L('Jaar', 'Year'), label: vlab(b) }],
              rows: B.CFL.map(r => ({ st: stOf(r.big ? 2 : r.t === 'tot' ? 1 : 0), label: r.l, v: [...QM.map(ms => kv(cfAgg(ba, r.k, ms))), kv(Y(r.k)), kv(YB(r.k))], d: [kd(Y(r.k) - YB(r.k))] })) })
          }
        };
      }
    },
    afwijkingen: {
      n: ['Afwijkingen met toelichting', 'Variances with explanations'],
      build(c) {
        const vr = variances(c), n = vr.length, k = vr.filter(x => x.t).length, miss = vr.filter(x => !x.t);
        const sel = vr.slice().sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 6).sort((a, b) => a.d - b.d);
        const cut = s => (s.length > 170 ? s.slice(0, 167).trimEnd() + '…' : s);
        const bl = [
          L(`Materieel: meer dan ${ST.THR.pct}% én meer dan ${ST.THR.abs}k USD afwijking`, `Material: more than ${ST.THR.pct}% and more than USD ${ST.THR.abs}k variance`),
          miss.length ? L(`Toelichting ontbreekt nog bij ${miss.slice(0, 4).map(x => x.l).join(', ')}`, `Explanation still missing for ${miss.slice(0, 4).map(x => x.l).join(', ')}`) : L('Alle materiële afwijkingen zijn toegelicht', 'All material variances are explained')
        ];
        if (!(c.ver === 'FC' && c.cmp === 'BU')) bl.push(L('De toelichtingen zijn geschreven voor FC1 2027 t.o.v. Budget 2027', 'The explanations were written for FC1 2027 vs Budget 2027'));
        if (n > sel.length) bl.push(L(`Getoond: de ${sel.length} grootste van ${n}`, `Shown: the ${sel.length} largest of ${n}`));
        return {
          title: n ? L(`${plu(n, 'materiële afwijking', 'materiële afwijkingen', 'material variance', 'material variances')} t.o.v. ${c.cw}, ${k} met toelichting`, `${plu(n, 'materiële afwijking', 'materiële afwijkingen', 'material variance', 'material variances')} vs ${c.cw}, ${k} explained`) : L(`Geen materiële afwijkingen t.o.v. ${c.cw}`, `No material variances vs ${c.cw}`),
          sub: L(`${vt(c)} · ${c.pl} · Δ in k USD`, `${vt(c)} · ${c.pl} · Δ in USD k`),
          bullets: bl,
          data: {
            n, grid: A.TB.gridOf({ hr: 2, titel: L('Onderdeel', 'Item'), kop1: kU(), cols: [{ boven: '', label: 'Δ' }, { boven: '', label: L('Toelichting', 'Explanation'), txt: 1 }], vlabels: [],
              rows: sel.map(x => ({ st: 'n', label: `${x.l} · ${x.sub}`, v: [kd(x.d), x.t ? cut(x.t) : L('— nog geen toelichting', '— no explanation yet')] })) })
          }
        };
      }
    },
    scenario: {
      n: ["Scenario's", 'Scenarios'],
      build() {
        const t = tornado(), d0 = t.dr[0], d1 = t.dr[1], s = t.sc;
        return {
          title: L(`Grootste gevoeligheid: ${d0.nm}, bandbreedte ${F.m(d0.hi - d0.lo)} op het netto resultaat`, `Biggest sensitivity: ${d0.nm}, a range of ${F.m(d0.hi - d0.lo)} on net result`),
          sub: L(`Effect op het netto resultaat van FC1 2027 rond het ${t.custom ? 'huidige' : 'basis'}scenario · hele jaar · mln USD`, `Effect on FC1 2027 net result around the ${t.custom ? 'current' : 'base'} scenario · full year · USD m`),
          bullets: [
            t.custom ? L(`Huidig scenario: tarieven ${F.dp(s.rate, 0)}, bezetting ${F.dpp(s.util)}, opex ${F.dp(s.opex, 0)}, G&A ${F.dp(s.ga, 0)}, koers ${F.n(s.fx, 2)}`, `Current scenario: rates ${F.dp(s.rate, 0)}, utilisation ${F.dpp(s.util)}, opex ${F.dp(s.opex, 0)}, G&A ${F.dp(s.ga, 0)}, FX ${F.n(s.fx, 2)}`) : L('Basisscenario: FC1 2027 zonder aanpassingen', 'Base scenario: FC1 2027 without adjustments'),
            t.custom ? L(`Netto resultaat in dit scenario ${F.m(t.base)} USD (${F.dm(t.base - t.nr0)} t.o.v. FC1)`, `Net result in this scenario USD ${F.m(t.base)} (${F.dm(t.base - t.nr0)} vs FC1)`) : L(`Netto resultaat FC1 2027: ${F.m(t.base)} USD`, `Net result FC1 2027: USD ${F.m(t.base)}`),
            L(`Daarna ${d1.nm}: bandbreedte ${F.m(d1.hi - d1.lo)}`, `Next: ${d1.nm}, range ${F.m(d1.hi - d1.lo)}`),
            L('Alleen de forecastmaanden april t/m december veranderen', 'Only the forecast months April to December change')
          ],
          data: { t }
        };
      }
    },
    eigen: {
      n: ['Eigen tabel', 'Custom table'],
      // Een tabel uit Tabellen bouwen (bt-tab-1); sl.tab = tabel-id. Verwijderde tabel: data.gone, de slide gaat niet mee in de download.
      build(c, v, sl) {
        const TB = A.TB, def = TB && sl && sl.tab ? TB.get(sl.tab) : null;
        if (!def) return { title: L('Eigen tabel', 'Custom table'), sub: '', bullets: [], data: { gone: true } };
        return { title: def.kop[0] || TB.naam(def), sub: '', bullets: [], data: { grid: TB.resolve(def), def } };
      }
    },
    tekst: {
      n: ['Vrije tekst', 'Free text'],
      build(c, v) {
        if (v === 'fc') return { title: L('Vervolgstappen', 'Next steps'), sub: '', bullets: [L('Open onderdelen indienen vóór 23 april', 'Submit open units before 23 April'), L('Toelichtingen bij materiële afwijkingen aanvullen', 'Complete the explanations for material variances'), L('Consolidatie en definitieve cijfers op 5 mei', 'Consolidation and final figures on 5 May')] };
        if (v === 'rvc') return { title: L('Gevraagde besluiten en aandachtspunten', 'Decisions requested and points of attention'), sub: '', bullets: [L(`Kennisnemen van ${c.vn}`, `Take note of ${c.vn}`), L('Bespreken: gevoeligheid voor hire per day en utilization', 'Discuss: sensitivity to hire per day and utilization'), L('Akkoord op de kasplanning rond de nieuwbouw', 'Approve the cash planning around the newbuild')] };
        return { title: L('Vrije tekst', 'Free text'), sub: '', bullets: [L('Typ hier je punten, één per regel', 'Type your points here, one per line')] };
      }
    }
  };

  const TPL = {
    maand: { n: ['Maandrapportage', 'Monthly report'], s: ['titel', 'samenvatting', 'kerncijfers', 'wv', 'brug', 'vloot', 'afwijkingen'] },
    fc: { n: ['Forecastupdate directie', 'Forecast update for management'], s: ['titel', 'samenvatting', 'kerncijfers', 'brug', 'wv', 'kas', 'balans', 'kasstroom', 'scenario', 'tekst'] },
    rvc: { n: ['Kwartaal RvC', 'Quarterly supervisory board'], s: ['titel', 'samenvatting', 'kerncijfers', 'wv', 'vloot', 'kas', 'balans', 'kasstroom', 'scenario', 'afwijkingen', 'tekst'] }
  };
  const tplName = k => L(...(TPL[k] || TPL.maand).n);
  const typeName = t => L(...T[t].n);

  /* ---------- deck-toestand ---------- */
  let D = null, saveT = 0;
  const uid = () => Math.random().toString(36).slice(2, 8);
  const mk = (type, v, tab) => ({ id: uid(), type, on: true, title: null, bullets: null, v, ...(tab ? { tab } : {}) });
  const newDeck = k => TPL[k].s.map(t => mk(t, k));
  function loadD() {
    if (D) return;
    try {
      const x = JSON.parse(localStorage.getItem(DKEY) || 'null');
      if (x && x.v === 1 && TPL[x.tpl] && x.decks && typeof x.decks === 'object') {
        Object.keys(x.decks).forEach(k => {
          if (!TPL[k] || !Array.isArray(x.decks[k])) { delete x.decks[k]; return; }
          x.decks[k] = x.decks[k].filter(s => s && T[s.type]).map(s => ({ id: String(s.id || uid()), type: s.type, on: s.on !== false, title: typeof s.title === 'string' ? s.title : null, bullets: Array.isArray(s.bullets) ? s.bullets.map(String) : null, v: TPL[s.v] ? s.v : k, ...(typeof s.tab === 'string' ? { tab: s.tab } : {}) }));
        });
        D = { v: 1, tpl: x.tpl, decks: x.decks, cur: Math.max(0, +x.cur || 0), v55: x.v55 ? 1 : 0 };
      }
    } catch (e) { D = null; }
    if (!D) D = { v: 1, tpl: 'maand', decks: {}, cur: 0, v55: 1 };
    // 5.5: een opgeslagen deck Kwartaal RvC of Forecastupdate directie krijgt één keer de dia's Balance Sheet en Cash flow, direct na de liquiditeitsdia
    if (!D.v55) {
      ['rvc', 'fc'].forEach(k => {
        const dk = D.decks[k], add = dk ? ['balans', 'kasstroom'].filter(t => !dk.some(s => s.type === t)) : [];
        if (!add.length) return;
        const i = dk.findIndex(s => s.type === 'kas'), at = i < 0 ? dk.length : i + 1;
        dk.splice(at, 0, ...add.map(t => mk(t, k)));
        if (k === D.tpl && D.cur >= at) D.cur += add.length;
      });
      D.v55 = 1; saveD();
    }
    if (!D.decks[D.tpl]) D.decks[D.tpl] = newDeck(D.tpl);
  }
  function saveD() { clearTimeout(saveT); saveT = 0; try { localStorage.setItem(DKEY, JSON.stringify(D)); } catch (e) { /* geen opslag: alleen deze sessie */ } }
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(saveD, 400); };
  const deck = () => { loadD(); return D.decks[D.tpl]; };

  function resolve(sl, c) {
    const a = T[sl.type].build(c, sl.v || D.tpl, sl);
    const r = { sl, type: sl.type, auto: a, title: sl.title != null ? sl.title : a.title, bullets: sl.bullets != null ? sl.bullets : a.bullets, sub: a.sub || '', data: a.data || {} };
    if (sl.type === 'eigen' && r.data.grid) { r.cut = Math.max(0, r.bullets.length - 4); r.bullets = r.bullets.slice(0, 4); r.box = r.bullets.length ? BX.main : BX.full; r.fit = A.TB.fit(r.data.grid, r.box); }
    return r;
  }
  // Een eigen-tabelslide waarvan de tabel verwijderd is: telt niet mee in nummering, presenteren en download
  const gone = s => s.type === 'eigen' && !(A.TB && A.TB.get(s.tab));
  // Meldingen bij een slide: die van de tabel zelf (bijvoorbeeld een versie die niet meer bestaat) en "past niet"
  // plus de toelichtingspunten die niet op een eigen-tabelslide passen (r.cut)
  const gridWarn = r => [...((r && r.data && r.data.grid && r.data.grid.warn) || []), ...(r && r.cut ? [L(`Alleen de eerste 4 toelichtingspunten staan op de slide; ${r.cut === 1 ? 'het vijfde valt' : `de laatste ${r.cut} vallen`} weg`, `Only the first 4 commentary points are on the slide; ${r.cut === 1 ? 'the fifth is' : `the last ${r.cut} are`} left out`)] : [])];
  const slideWarn = r => [...gridWarn(r).map(w => w + '.'), fitWarn(r)].filter(Boolean).join(' ');
  // Waarschuwing als een eigen tabel zelfs bij 6 pt niet in het vak past (de download maakt hem toch)
  function fitWarn(r) {
    if (!r || !r.fit || (!r.fit.over.rows && !r.fit.over.cols)) return '';
    const n = r.fit.n, parts = [];
    if (r.fit.over.rows) parts.push(L(`${n.rows} regels (er passen er ${n.maxRows})`, `${n.rows} rows (${n.maxRows} fit)`));
    if (r.fit.over.cols) parts.push(L(`${n.cols} kolommen`, `${n.cols} columns`));
    return L(`Deze tabel past niet op de slide, ook niet bij 6 pt: ${parts.join(' en ')}. De download maakt de tabel toch; maak hem kleiner in Tabellen bouwen.`, `This table does not fit on the slide, even at 6 pt: ${parts.join(' and ')}. The download still creates the table; make it smaller in Build tables.`);
  }
  const footTxt = c => L(`Fictieve cijfers · Budgettool prototype · ${c.vn}`, `Fictitious figures · Budget tool prototype · ${c.vn}`);

  /* ---------- 16:9-voorbeeld in HTML/SVG (zelfde maten als de PowerPoint) ---------- */
  const pc = (v, t) => ((v / t) * 100).toFixed(3) + '%';
  const bxs = b => `left:${pc(b[0], SW)};top:${pc(b[1], SH)};width:${pc(b[2], SW)};height:${pc(b[3], SH)}`;
  const fs = pt => `font-size:${(pt / 9.6).toFixed(3)}cqw`;
  const U = 100, pu = pt => (pt / 72) * U; // svg: 1 inch = 100 eenheden
  const hex = h => '#' + h;
  let svgN = 0;

  function bulHTML(lines, b, max, min, panel) {
    const pad = panel ? 0.4 : 0.05, pt = fitPt(lines.length ? lines : [' '], b[2] - pad, b[3] - pad, max, min);
    return H`<div class="ps-bx${panel ? ' ps-panel' : ''}" style="${bxs(b)}"><ul style="${fs(pt)}">${lines.map(x => H`<li>${x}</li>`)}</ul></div>`;
  }
  // Huisstijltabel in een vak: lettergrootte en kolombreedtes uit A.TB.fit (maximaal 9 pt), zelfde maten als de PowerPoint
  function tblHTML(g, b, f) {
    f = f || A.TB.fit(g, b);
    const w = Math.min(b[2], f.colW.reduce((a, x) => a + x, 0));
    return H`<div class="ps-tbw" style="${bxs([b[0], b[1], w, b[3]])}">${A.TB.html(g, { pt: f.pt, colW: f.colW, rowH: f.rowH })}</div>`;
  }
  function kpiHTML(k, b, c) {
    return H`<div class="ps-kpi" style="${bxs(b)}"><div class="l" style="${fs(12)}">${k.l}</div><div class="v" style="${fs(28)}">${k.value}<span style="${fs(12)}"> ${k.unit}</span></div><div class="d ${k.cls}" style="${fs(12)}">${k.dfull}</div><div class="c" style="${fs(10)}">${c.cn}: ${k.bval}</div></div>`;
  }
  const svgBox = (b, label, inner) => raw(`<svg class="ps-ch" style="${bxs(b)}" viewBox="0 0 ${(b[2] * U).toFixed(1)} ${(b[3] * U).toFixed(1)}" role="img" aria-label="${esc(label)}"><g font-family="Segoe UI, Selawik, system-ui, sans-serif">${inner}</g></svg>`);
  const txt = (x, y, s, pt, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${pu(pt).toFixed(1)}" fill="${o.fill || hex(C.ink)}" text-anchor="${o.a || 'middle'}"${o.b ? ' font-weight="700"' : ''}${o.base ? ` dominant-baseline="${o.base}"` : ''}>${esc(s)}</text>`;
  const rect = (x, y, w, h, fill, line) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="${fill}"${line ? ` stroke="${line}" stroke-width="1.4"` : ''}/>`;
  const lineS = (x1, y1, x2, y2, col, dash, wd = 1) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${wd}"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;

  // Watervalgeometrie: gedeeld door voorbeeld en PowerPoint (plotgebied als fracties van het grafiekvak)
  const WFL = { x: 0.02, y: 0.1, w: 0.96, h: 0.74 };
  function wfGeo(st) {
    let cum = 0;
    const segs = st.map(s => { let a, z; if (s.type) { a = 0; z = s.v; cum = s.v; } else { a = cum; z = cum + s.v; cum = z; } return { s, a, z, lo: Math.min(a, z), hi: Math.max(a, z), k: s.type ? 'tot' : s.v >= 0 ? 'up' : 'dn' }; });
    const all = segs.flatMap(g => [g.lo, g.hi]).map(v => v / 1e6), mn0 = Math.min(0, ...all), mx0 = Math.max(0, ...all), pad = (mx0 - mn0) * 0.12 || 1;
    return { segs, mn: mn0 < 0 ? mn0 - pad : 0, mx: mx0 + pad };
  }
  function wfSVG(st, b) {
    const W = b[2] * U, Hh = b[3] * U, g = wfGeo(st), n = g.segs.length;
    const px = WFL.x * W, pw = WFL.w * W, py = WFL.y * Hh, ph = WFL.h * Hh, cw = pw / n, bw = cw / 1.5;
    const y = v => py + ((g.mx - v / 1e6) / (g.mx - g.mn)) * ph;
    let o = '';
    g.segs.forEach((s, i) => {
      const x = px + i * cw + (cw - bw) / 2, col = s.k === 'tot' ? s.s.col : s.k === 'up' ? C.blue : C.red;
      o += rect(x, y(s.hi), bw, y(s.lo) - y(s.hi), hex(col));
      if (i < n - 1) o += lineS(x + bw, y(s.z), x + cw, y(s.z), hex(C.mut), 1, 0.8);
      const lab = s.k === 'tot' ? F.n(s.s.v / 1e6, 1) : dm1(s.s.v), below = s.k === 'dn';
      o += txt(x + bw / 2, below ? y(s.lo) + pu(10) * 1.15 : y(s.hi) - pu(10) * 0.45, lab, 10, { b: s.k === 'tot' });
      o += txt(x + bw / 2, py + ph + pu(10) * 1.5, s.s.sh, 10, { fill: hex(C.mut) });
    });
    o += lineS(px, y(0), px + pw, y(0), hex(C.ink), 0, 1.2);
    return svgBox(b, L('Watervalgrafiek van de brug', 'Waterfall chart of the bridge'), o);
  }
  // Horizontale afwijkingsstaven (gesorteerd), ook voor de tornado
  const HBL = { x: 0.2, y: 0.03, w: 0.74, h: 0.94 }, TOL = { x: 0.3, y: 0.03, w: 0.66, h: 0.8 };
  function hbarSVG(items, b, lay, label, legend) {
    // items: [{ l, a: [waarde, kleur][] }] van boven naar beneden; waarden al in weergave-eenheid
    const W = b[2] * U, Hh = b[3] * U, n = items.length, px = lay.x * W, pw = lay.w * W, py = lay.y * Hh, ph = lay.h * Hh;
    const vals = items.flatMap(i => i.a.map(x => x[0])), mx = Math.max(1e-9, ...vals.map(Math.abs)) * 1.3, mn = Math.min(0, ...vals) < 0 ? -mx : 0;
    const x = v => px + ((v - mn) / (mx - mn)) * pw, rh = ph / n, bh = rh / 1.4;
    let o = '';
    items.forEach((it, i) => {
      const yc = py + i * rh + rh / 2;
      o += txt(px - pu(6), yc, it.l, 10, { a: 'end', base: 'middle' });
      it.a.forEach(([v, col, lab]) => {
        o += rect(Math.min(x(0), x(v)), yc - bh / 2, Math.abs(x(v) - x(0)), bh, hex(col));
        if (lab) o += txt(v >= 0 ? x(v) + pu(4) : x(v) - pu(4), yc, lab, 10, { a: v >= 0 ? 'start' : 'end', base: 'middle' });
      });
    });
    o += lineS(x(0), py, x(0), py + ph, hex(C.ink), 0, 1.2);
    if (legend) o += legend.map(([t, col], i) => rect(px + i * W * 0.3, Hh - pu(10) * 1.6, pu(9), pu(9), hex(col)) + txt(px + i * W * 0.3 + pu(13), Hh - pu(10) * 1.6 + pu(9) / 2, t, 10, { a: 'start', base: 'middle', fill: hex(C.mut) })).join('');
    return svgBox(b, label, o);
  }
  const CAL = { x: 0.09, y: 0.06, w: 0.89, h: 0.72 };
  const freeM = bl => bl.liq.map(x => x.free / 1e6);
  function cashGeo(ca) {
    const vals = freeM(ca.ba).concat(freeM(ca.bb), ca.min / 1e6), top = Math.max(...vals) * 1.15, mn = Math.min(0, ...vals);
    const step = top - mn > 40 ? 10 : 5;
    return { mx: Math.ceil(top / step) * step, mn: mn < 0 ? Math.floor(mn / step) * step : 0, step };
  }
  // Vrije kas per maand: bekeken versie donker, vergelijking grijs, minimale liquiditeit rood gestippeld; het laagste punt en december gelabeld
  function cashSVG(c, ca, b) {
    const W = b[2] * U, Hh = b[3] * U, g = cashGeo(ca), px = CAL.x * W, pw = CAL.w * W, py = CAL.y * Hh, ph = CAL.h * Hh;
    const y = v => py + ((g.mx - v) / (g.mx - g.mn)) * ph, cw = pw / 12, x = m => px + m * cw + cw / 2;
    const pts = a => a.map((v, m) => `${x(m).toFixed(1)},${y(v).toFixed(1)}`).join(' '), fa = freeM(ca.ba), fb = freeM(ca.bb);
    let o = '';
    for (let v = g.mn; v <= g.mx + 1e-9; v += g.step) { o += lineS(px, y(v), px + pw, y(v), '#E7EAF0', 0, 0.8) + txt(px - pu(5), y(v), F.n(v, 0), 10, { a: 'end', base: 'middle', fill: hex(C.mut) }); }
    M12.forEach(m => (o += txt(x(m), py + ph + pu(11) * 1.3, MND[m], 11, { fill: hex(C.mut) })));
    o += lineS(px, y(ca.min / 1e6), px + pw, y(ca.min / 1e6), hex(C.red), 1, 2);
    if (g.mn < 0) o += lineS(px, y(0), px + pw, y(0), hex(C.ink), 0, 1.2);
    o += `<polyline points="${pts(fb)}" fill="none" stroke="${hex(C.py)}" stroke-width="2"/>`;
    o += `<polyline points="${pts(fa)}" fill="none" stroke="${hex(C.navy)}" stroke-width="2.6"/>`;
    fa.forEach((v, m) => (o += `<circle cx="${x(m).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.2" fill="${hex(m <= ca.am ? C.navy : C.white)}" stroke="${hex(C.navy)}" stroke-width="1.4"/>`));
    [ca.q, 11].filter((m, i, a) => a.indexOf(m) === i).forEach(m => (o += txt(x(m), y(fa[m]) + (fa[m] < fb[m] ? pu(10) * 1.5 : -pu(10) * 0.8), F.n(fa[m], 1), 10, { b: m === ca.q })));
    const leg = [[B.vn(ca.a), C.navy, 0], [B.vn(ca.b), C.py, 0], [L('Minimale liquiditeit', 'Minimum liquidity'), C.red, 1]];
    let lx = px + pw / 2 - (leg.length * W * 0.24) / 2;
    leg.forEach(([t, col, dash]) => {
      const ly = Hh - pu(10) * 1.4;
      o += lineS(lx, ly, lx + pu(16), ly, hex(col), dash, dash ? 2 : 2.4);
      o += txt(lx + pu(20), ly, t, 10, { a: 'start', base: 'middle', fill: hex(C.mut) });
      lx += W * 0.24;
    });
    return svgBox(b, L('Vrije kas per maand met de minimale liquiditeit', 'Free cash by month with the minimum liquidity'), o);
  }
  const vlootItems = fl => fl.vs.map(x => ({ l: x.v.naam, a: [[x.d / 1000, x.rest ? C.py : x.d >= 0 ? C.blue : C.red, F.dk(x.d)]] })); // de rest samen in grijs
  const torItems = t => t.dr.map(d => ({ l: d.l, a: [[d.lo / 1e6, C.red, dm1(d.lo)], [d.hi / 1e6, C.blue, dm1(d.hi)]] }));

  // Inhoud per type (posities in inches; dezelfde vakken gebruikt de PowerPoint-export)
  const LAY = {
    samenvatting: r => bulHTML(r.bullets, BX.full, 20, 12),
    kerncijfers: (r, c) => H`${(r.data.k || []).map((k, i) => kpiHTML(k, kpiBox(i), c))}${bulHTML(r.bullets, [0.5, 5.15, 12.33, 1.6], 15, 10)}`,
    wv: r => H`${tblHTML(r.data.grid, BX.main)}${bulHTML(r.bullets, BX.side, 15, 10, 1)}`,
    brug: r => H`${wfSVG(r.data.st, BX.main)}${bulHTML(r.bullets, BX.side, 15, 10, 1)}`,
    vloot: r => H`${hbarSVG(vlootItems(r.data.fl), BX.main, HBL, L('Afwijking trading result per schip', 'Trading result variance by vessel'))}${tblHTML(r.data.util, [8.55, 1.75, 4.28, 1.9])}${bulHTML(r.bullets, [8.55, 3.85, 4.28, 2.85], 14, 10, 1)}`,
    kas: (r, c) => H`${cashSVG(c, r.data.ca, BX.main)}${bulHTML(r.bullets, BX.side, 15, 10, 1)}`,
    balans: r => H`${tblHTML(r.data.grid, BX.main)}${bulHTML(r.bullets, BX.side, 15, 10, 1)}`,
    kasstroom: r => H`${tblHTML(r.data.grid, [0.5, 1.75, 12.33, 3.75])}${bulHTML(r.bullets, [0.5, 5.6, 12.33, 1.2], 13, 10)}`,
    afwijkingen: r => H`${r.data.n ? tblHTML(r.data.grid, [0.5, 1.75, 12.33, 3.75]) : H`<div class="ps-empty" style="${bxs([0.5, 1.75, 12.33, 3.75])};${fs(16)}">${L('Geen materiële afwijkingen in deze periode.', 'No material variances in this period.')}</div>`}${bulHTML(r.bullets, [0.5, 5.6, 12.33, 1.2], 13, 10)}`,
    scenario: r => H`${hbarSVG(torItems(r.data.t), BX.main, TOL, L('Tornado: effect per aanname op het netto resultaat', 'Tornado: effect of each assumption on net result'), [[L('Ongunstige kant', 'Unfavourable side'), C.red], [L('Gunstige kant', 'Favourable side'), C.blue]])}${bulHTML(r.bullets, BX.side, 15, 10, 1)}`,
    tekst: r => bulHTML(r.bullets, BX.full, 22, 12),
    eigen: r => {
      if (r.data.gone) return H`<div class="ps-empty" style="${bxs([0.5, 2.5, 12.33, 2])};${fs(18)}">${L('Tabel bestaat niet meer. Kies een andere tabel of verwijder deze slide.', 'The table no longer exists. Choose another table or remove this slide.')}</div>`;
      return H`${tblHTML(r.data.grid, r.box, r.fit)}${r.bullets.length ? bulHTML(r.bullets, BX.side, 15, 10, 1) : ''}`;
    }
  };
  const kpiBox = i => { const w = (12.33 - 0.5) / 3; return [0.5 + (i % 3) * (w + 0.25), 1.75 + Math.floor(i / 3) * 1.65, w, 1.45]; };

  function slideHTML(r, num, c) {
    svgN++;
    if (!r) return H`<div class="ps"><div class="ps-empty" style="${bxs([0.5, 2.5, 12.33, 2])};${fs(18)}">${L('Geen slides. Voeg links een slide toe.', 'No slides. Add a slide on the left.')}</div></div>`;
    const foot = H`<i class="ps-fl" style="${bxs([0.5, 6.95, 12.33, 0])}"></i><div class="ps-foot" style="${bxs([0.5, 7.0, 9, 0.3])};${fs(9)}">${footTxt(c)}</div>`;
    if (r.type === 'titel') {
      return H`<div class="ps ps-ti"><i class="ps-band" style="${bxs([0, 0, 0.35, 7.5])}"></i>
        <div class="ps-tt" style="${bxs([1, 2.1, 11.3, 1.7])};${fs(fitPt([r.title || ' '], 11.6, 1.7, 36, 24))}">${r.title}</div>
        <div class="ps-tsub" style="${bxs([1, 3.95, 11.3, 1.2])};${fs(fitPt(r.bullets.length ? r.bullets : [' '], 11.3, 1.2, 18, 12))}">${r.bullets.map(b => H`<p>${b}</p>`)}</div>
        <div class="ps-fict" style="${bxs([1, 5.5, 8, 0.4])};${fs(12)}">${L('Fictieve cijfers · alleen voor demonstratie', 'Fictitious figures · for demonstration only')}</div>${foot}</div>`;
    }
    return H`<div class="ps"><div class="ps-t" style="${bxs(BX.title)};${fs(titlePt(r.title))}">${r.title}</div>${r.sub ? H`<div class="ps-sub" style="${bxs(BX.sub)};${fs(12)}">${r.sub}</div>` : ''}${LAY[r.type](r, c)}${foot}<div class="ps-num" style="${bxs([12.13, 7.0, 0.7, 0.3])};${fs(9)}">${num || ''}</div></div>`;
  }

  /* ---------- editor ---------- */
  let MSG = { t: '', k: '' }, cap, capP = null, dragI = null, busy = false;
  function getCap() {
    if (!capP) {
      capP = (async () => {
        try { const cl = window.claude; if (!cl || typeof cl.use !== 'function') return null; return (await cl.use('downloads')) || null; } catch (e) { return null; }
      })().then(d => { cap = d; return d; });
    }
    return capP;
  }
  const testSave = () => (typeof window.__btTestSave === 'function' ? window.__btTestSave : null);
  const dlOff = () => !testSave() && cap === null;
  const dlNote = () => L('Downloaden werkt in de gepubliceerde versie op claude.ai. Gebruik hier "Kopieer slideteksten".', 'Downloading works in the published version on claude.ai. Use "Copy slide texts" here.');
  function badge(f, r) {
    const auto = f === 'title' ? r.sl.title == null : r.sl.bullets == null;
    return auto ? H`<span class="pill blue">${L('Automatische tekst', 'Automatic text')}</span>`
      : H`<span class="pill">${L('Aangepast', 'Edited')}</span><button type="button" class="btn sm" data-act="peRestore" data-f="${f}">${L('Herstel automatische tekst', 'Restore automatic text')}</button>`;
  }
  // Label in de slidelijst: past niet, controleren (meldingen) of tabel weg
  const listBadge = r => (fitWarn(r) ? H`<span class="pe-badge pe-fitb"><span class="pill warn">${L('Past niet', 'Does not fit')}</span></span>` : gridWarn(r).length ? H`<span class="pe-badge pe-fitb"><span class="pill warn">${L('Controleren', 'Check')}</span></span>` : r.data.gone ? H`<span class="pe-badge pe-fitb"><span class="pill warn">${L('Tabel weg', 'Table gone')}</span></span>` : '');
  function numbers(dk) { let n = 0; return dk.map(s => (s.on && !gone(s) ? ++n : 0)); }

  V.presentatie = {
    render() {
      MEMO = {}; loadD();
      const c = ctx(), dk = deck();
      if (D.cur >= dk.length) D.cur = Math.max(0, dk.length - 1);
      const rs = dk.map(s => resolve(s, c)), num = numbers(dk), nOn = num.filter(Boolean).length, cur = rs[D.cur];
      const off = dlOff();
      return H`<div class="vh"><div><h1 class="pe-h1">${L('Presentatie maken', 'Build a presentation')}${A.info('presentatie')}</h1><p>${L(`${vt(c)} · ${c.pl} · ${nOn} van ${dk.length} slides in de presentatie`, `${vt(c)} · ${c.pl} · ${nOn} of ${dk.length} slides in the presentation`)}</p></div>
        <div class="acts"><button class="btn" data-act="peShow" id="pe-show-btn">${L('Presenteren', 'Present')}</button><button class="btn" data-act="peCopy">${L('Kopieer slideteksten', 'Copy slide texts')}</button><span class="pe-dlw"><button class="btn pri" id="pe-dl" data-act="peExport"${off || busy ? raw(' disabled') : ''}>${busy ? L('Bezig…', 'Working…') : L('Download .pptx', 'Download .pptx')}</button>${A.info('peExport')}</span></div></div>
        ${A.uitleg(L('Kies een sjabloon, zet slides aan of uit en pas titels of toelichting aan. De cijfers volgen de versie en periode bovenaan; de download maakt een PowerPoint met echte grafieken en tabellen die je in PowerPoint verder kunt bewerken.', 'Choose a template, switch slides on or off and edit titles or commentary. The figures follow the version and period at the top; the download creates a PowerPoint with real charts and tables that you can keep editing in PowerPoint.'))}
        <p id="pe-msg" class="note pe-msg ${MSG.k}" role="status" aria-live="polite">${MSG.t || (off ? dlNote() : '')}</p>
        <div class="selrow pe-tpl"><span class="note">${L('Sjabloon', 'Template')}</span><div class="seg" role="group" aria-label="${L('Sjabloon', 'Template')}">${Object.keys(TPL).map(k => H`<button type="button" data-act="peTpl" data-v="${k}" aria-pressed="${D.tpl === k}">${tplName(k)}</button>`)}</div><button type="button" class="btn sm" data-act="peReset">${L('Sjabloon herstellen', 'Reset template')}</button></div>
        <div class="pe">
          <section class="card pe-list" aria-labelledby="pe-lh"><h2 id="pe-lh">${L('Slides', 'Slides')}</h2><p class="sub">${L('Vink uit wat niet mee moet. Sleep een slide of gebruik de pijltjes om de volgorde te wijzigen.', 'Untick what should be left out. Drag a slide or use the arrows to change the order.')}</p>
            <ol class="pe-ol">${rs.map((r, i) => H`<li class="pe-it${i === D.cur ? ' cur' : ''}${r.sl.on ? '' : ' off'}" draggable="true" data-i="${i}">
              <input type="checkbox" data-chg="peOn" data-i="${i}"${r.sl.on ? raw(' checked') : ''} aria-label="${L('Opnemen in presentatie', 'Include in presentation')}: ${typeName(r.type)}">
              <button type="button" class="pe-sel" data-act="peSel" data-i="${i}" data-k="pe" data-m="s${i}"${i === D.cur ? raw(' aria-current="true"') : ''}><span class="pe-n">${num[i] || '–'}</span><span class="pe-tx"><b>${typeName(r.type)}</b><span>${r.title}</span></span>${listBadge(r)}</button>
              <span class="pe-mv"><button type="button" class="btn sm" data-act="peMove" data-i="${i}" data-d="-1" data-k="pe" data-m="u${i}" aria-label="${L('Omhoog', 'Move up')}: ${typeName(r.type)}"${i === 0 ? raw(' disabled') : ''}>↑</button><button type="button" class="btn sm" data-act="peMove" data-i="${i}" data-d="1" data-k="pe" data-m="d${i}" aria-label="${L('Omlaag', 'Move down')}: ${typeName(r.type)}"${i === rs.length - 1 ? raw(' disabled') : ''}>↓</button><button type="button" class="btn sm" data-act="peDel" data-i="${i}" aria-label="${L('Verwijderen', 'Remove')}: ${typeName(r.type)}">×</button></span></li>`)}</ol>
            <div class="pe-add"><label for="pe-addsel">${L('Slide toevoegen', 'Add slide')}</label><select id="pe-addsel">${Object.keys(T).map(t => H`<option value="${t}">${typeName(t)}</option>`)}</select><button type="button" class="btn sm" data-act="peAdd">${L('Toevoegen', 'Add')}</button></div>
          </section>
          <div class="pe-main">
            <section class="card pe-pv" aria-labelledby="pe-ph">
              <div class="pe-bar"><h2 id="pe-ph">${cur ? (num[D.cur] ? L(`Slide ${num[D.cur]} van ${nOn}`, `Slide ${num[D.cur]} of ${nOn}`) : L('Slide staat uit', 'Slide is switched off')) : L('Voorbeeld', 'Preview')}</h2>
                <span class="acts"><button type="button" class="btn sm" data-act="peSel" data-i="${D.cur - 1}" data-k="pe" data-m="prev" aria-label="${L('Vorige slide', 'Previous slide')}"${D.cur <= 0 ? raw(' disabled') : ''}>←</button><button type="button" class="btn sm" data-act="peSel" data-i="${D.cur + 1}" data-k="pe" data-m="next" aria-label="${L('Volgende slide', 'Next slide')}"${D.cur >= rs.length - 1 ? raw(' disabled') : ''}>→</button></span></div>
              ${slideWarn(cur) ? H`<p class="pe-warn" role="status">${slideWarn(cur)}</p>` : ''}
              <div id="pe-prev" class="pe-prev${cur && !cur.sl.on ? ' is-off' : ''}">${slideHTML(cur, num[D.cur], c)}</div>
              <p class="note">${L('Voorbeeld van de PowerPoint-slide. In de download zijn grafieken en tabellen echte PowerPoint-objecten.', 'Preview of the PowerPoint slide. In the download, charts and tables are real PowerPoint objects.')}</p>
            </section>
            ${cur ? H`<section class="card pe-ed" aria-labelledby="pe-eh"><h2 id="pe-eh">${L('Tekst van deze slide', 'Text of this slide')}</h2>
              ${cur.type === 'eigen' ? H`<div class="pe-f"><div class="pe-fh"><label for="pe-tab">${L('Tabel', 'Table')}</label><a href="#tabellen" data-act="peTabEdit">${L('Bewerken in Tabellen bouwen', 'Edit in Build tables')}</a></div>
                <select id="pe-tab" data-chg="peTab">${cur.data.gone ? H`<option value="" selected>${L('— tabel bestaat niet meer —', '— table no longer exists —')}</option>` : ''}${A.TB.all().map(d => H`<option value="${d.id}"${d.id === cur.sl.tab ? raw(' selected') : ''}>${A.TB.naam(d)}</option>`)}</select></div>` : ''}
              <div class="pe-f"><div class="pe-fh"><label for="pe-t">${cur.type === 'titel' ? L('Titel', 'Title') : L('Titel: de boodschap van de slide', 'Title: the message of the slide')}</label><span id="pe-tb" class="pe-badge">${badge('title', cur)}</span></div>
                <input id="pe-t" type="text" data-inp="peT" value="${cur.title}" autocomplete="off"></div>
              <div class="pe-f"><div class="pe-fh"><label for="pe-b">${cur.type === 'titel' ? L('Ondertitel (één regel per regel)', 'Subtitle (one line per line)') : cur.type === 'eigen' ? L('Toelichting (maximaal 4 punten; leeg = tabel over de volle breedte)', 'Commentary (up to 4 points; empty = full-width table)') : L('Toelichting (één punt per regel, maximaal 6)', 'Commentary (one point per line, up to 6)')}</label><span id="pe-bb" class="pe-badge">${badge('bullets', cur)}</span></div>
                <textarea id="pe-b" data-inp="peB" rows="6">${cur.bullets.join('\n')}</textarea></div>
              <p class="note">${L('Automatische tekst wordt uit de cijfers gemaakt en verandert mee met versie en periode. Zodra je iets aanpast, blijft jouw tekst staan; met "Herstel automatische tekst" ga je terug.', 'Automatic text is created from the figures and follows the version and period. Once you edit it, your text is kept; "Restore automatic text" takes you back.')}</p>
            </section>` : ''}
          </div>
        </div>`;
    },
    after() {
      $$('.pe-it').forEach(li => {
        li.addEventListener('dragstart', e => { dragI = +li.dataset.i; li.classList.add('drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragI)); } catch (x) { /* oudere browser */ } });
        li.addEventListener('dragend', () => { li.classList.remove('drag'); $$('.pe-it.over').forEach(x => x.classList.remove('over')); });
        li.addEventListener('dragover', e => { if (dragI == null) return; e.preventDefault(); li.classList.add('over'); });
        li.addEventListener('dragleave', () => li.classList.remove('over'));
        li.addEventListener('drop', e => { e.preventDefault(); const to = +li.dataset.i, from = dragI; dragI = null; if (from != null && from !== to) move(from, to); });
      });
      const dl = $('#pe-dl');
      if (dl) {
        const pre = () => { loadLib().catch(() => {}); };
        dl.addEventListener('pointerenter', pre, { once: true });
        dl.addEventListener('focus', pre, { once: true });
      }
      if (cap === undefined && !testSave()) getCap().then(() => { if (S.route === 'presentatie' && dlOff()) syncDl(); });
    }
  };
  function syncDl() {
    const b = $('#pe-dl'), m = $('#pe-msg');
    if (b) { b.disabled = dlOff() || busy; b.textContent = busy ? L('Bezig…', 'Working…') : L('Download .pptx', 'Download .pptx'); }
    if (m) { m.textContent = MSG.t || (dlOff() ? dlNote() : ''); m.className = `note pe-msg ${MSG.k}`; }
  }
  function setMsg(t, k = '') { MSG = { t, k }; syncDl(); if (t) A.toast(t); }

  function move(from, to) {
    const dk = deck(); if (to < 0 || to >= dk.length) return;
    const curId = dk[D.cur] && dk[D.cur].id, [s] = dk.splice(from, 1);
    dk.splice(to, 0, s);
    D.cur = Math.max(0, dk.findIndex(x => x.id === curId));
    saveD(); A.render(true);
  }
  ACT.peSel = el => { const i = +el.dataset.i, dk = deck(); if (i < 0 || i >= dk.length) return; D.cur = i; saveD(); S.nextFocus = el.dataset.m === 'prev' || el.dataset.m === 'next' ? { k: 'pe', m: el.dataset.m } : { k: 'pe', m: 's' + i }; A.render(true); };
  ACT.peMove = el => { const i = +el.dataset.i, d = +el.dataset.d, to = i + d; if (to < 0 || to >= deck().length) return; S.nextFocus = { k: 'pe', m: (d < 0 ? (to === 0 ? 'd' : 'u') : (to === deck().length - 1 ? 'u' : 'd')) + to }; move(i, to); };
  ACT.peDel = el => {
    const dk = deck(), i = +el.dataset.i, [s] = dk.splice(i, 1);
    if (D.cur >= dk.length) D.cur = Math.max(0, dk.length - 1); else if (i < D.cur) D.cur--;
    saveD(); A.toast(L(`Slide "${typeName(s.type)}" verwijderd`, `Slide "${typeName(s.type)}" removed`)); A.render(true);
  };
  ACT.peAdd = () => {
    const t = ($('#pe-addsel') || {}).value; if (!T[t]) return;
    const dk = deck(), at = dk.length ? D.cur + 1 : 0, tabs = t === 'eigen' ? A.TB.all() : [], tab = tabs.length ? (A.TB.get(S.tb && S.tb.cur) || tabs[0]).id : undefined;
    dk.splice(at, 0, mk(t, D.tpl, tab)); D.cur = at; saveD(); A.render(true);
  };
  CHGH.peTab = el => { const s = deck()[D.cur]; if (!s || !A.TB.get(el.value)) return; s.tab = el.value; s.title = null; saveD(); A.render(true); };
  ACT.peTabEdit = () => { const s = deck()[D.cur]; if (s && A.TB.get(s.tab)) { S.tb.cur = s.tab; S.tb.sel = null; } location.hash = '#tabellen'; };
  CHGH.peOn = el => { const s = deck()[+el.dataset.i]; if (!s) return; s.on = el.checked; saveD(); A.render(true); };
  ACT.peTpl = el => { const k = el.dataset.v; if (!TPL[k]) return; D.tpl = k; if (!D.decks[k]) D.decks[k] = newDeck(k); D.cur = 0; saveD(); A.render(true); };
  ACT.peReset = async () => {
    const fd = await A.ask(L('Sjabloon herstellen?', 'Reset template?'), H`<p>${L(`De slides van "${tplName(D.tpl)}" gaan terug naar de standaardvolgorde en alle aangepaste teksten in dit sjabloon vervallen.`, `The slides of "${tplName(D.tpl)}" return to the default order and all edited texts in this template are discarded.`)}</p>`, L('Herstellen', 'Reset'));
    if (!fd) return;
    D.decks[D.tpl] = newDeck(D.tpl); D.cur = 0; saveD(); A.render(true);
  };
  ACT.peRestore = el => { const s = deck()[D.cur]; if (!s) return; s[el.dataset.f === 'title' ? 'title' : 'bullets'] = null; saveD(); A.render(true); };
  // Typen werkt het voorbeeld bij zonder het hele scherm opnieuw te tekenen (cursor blijft staan)
  function refresh() {
    const dk = deck(), s = dk[D.cur]; if (!s) return;
    const c = ctx(), r = resolve(s, c), num = numbers(dk);
    const pv = $('#pe-prev'); if (pv) pv.innerHTML = slideHTML(r, num[D.cur], c).s;
    const pw = $('#view .pe-warn'), wt = slideWarn(r);
    if (pw && !wt) pw.remove(); else if (pw) pw.textContent = wt; else if (wt && pv) pv.insertAdjacentHTML('beforebegin', H`<p class="pe-warn" role="status">${wt}</p>`.s);
    const li = $(`.pe-it[data-i="${D.cur}"] .pe-tx span`); if (li) li.textContent = r.title;
    const sb = $(`.pe-it[data-i="${D.cur}"] .pe-sel`); if (sb) { const ob = sb.querySelector('.pe-fitb'); if (ob) ob.remove(); sb.insertAdjacentHTML('beforeend', listBadge(r).s || ''); }
    const tb = $('#pe-tb'); if (tb) tb.innerHTML = badge('title', r).s;
    const bb = $('#pe-bb'); if (bb) bb.innerHTML = badge('bullets', r).s;
  }
  CHGH.peT = el => { const s = deck()[D.cur]; if (!s) return; const a = T[s.type].build(ctx(), s.v || D.tpl, s); s.title = el.value === a.title ? null : el.value; saveSoon(); refresh(); };
  CHGH.peB = el => {
    const s = deck()[D.cur]; if (!s) return;
    const a = T[s.type].build(ctx(), s.v || D.tpl, s), lines = el.value.split('\n').map(x => x.trim()).filter(Boolean);
    s.bullets = lines.join('\n') === a.bullets.join('\n') ? null : lines; saveSoon(); refresh();
  };

  /* ---------- presenteren ---------- */
  ACT.peShow = el => {
    MEMO = {};
    const c = ctx(), dk = deck(), list = dk.filter(s => s.on).map(s => resolve(s, c)).filter(r => !r.data.gone);
    if (!list.length) { A.toast(L('Zet eerst minstens één slide aan.', 'Switch on at least one slide first.')); return; }
    let i = Math.min(list.length - 1, Math.max(0, dk.slice(0, D.cur + 1).filter(s => s.on && !gone(s)).length - 1));
    const ov = document.createElement('div');
    ov.className = 'pe-show'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', L('Presentatie', 'Presentation')); ov.tabIndex = -1;
    document.body.appendChild(ov);
    let fs0 = false;
    const draw = () => {
      ov.innerHTML = H`<div class="pe-stage" data-pv="next">${slideHTML(list[i], i + 1, c)}</div>
        <div class="pe-ctl"><button type="button" data-pv="prev" aria-label="${L('Vorige slide', 'Previous slide')}"${i === 0 ? raw(' disabled') : ''}>←</button><span class="pe-cnt" aria-live="polite">${i + 1} / ${list.length}</span><button type="button" data-pv="next" aria-label="${L('Volgende slide', 'Next slide')}"${i === list.length - 1 ? raw(' disabled') : ''}>→</button><button type="button" data-pv="close">${L('Sluiten (Esc)', 'Close (Esc)')}</button></div>`.s;
    };
    const go = d => { const j = Math.min(list.length - 1, Math.max(0, i + d)); if (j !== i) { i = j; draw(); } };
    const close = () => {
      document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', fsc);
      if (document.fullscreenElement === ov && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      ov.remove(); const b = $('#pe-show-btn'); if (b) b.focus();
    };
    const key = e => {
      const k = e.key;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { if (k === 'Enter' && e.target.closest && e.target.closest('button')) return; go(1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) go(-1);
      else if (k === 'Home') { i = 0; draw(); } else if (k === 'End') { i = list.length - 1; draw(); }
      else if (k === 'Escape') close();
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    const fsc = () => { if (document.fullscreenElement === ov) fs0 = true; else if (fs0) close(); };
    ov.addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (!b || b.disabled) return; const a = b.dataset.pv; if (a === 'close') close(); else go(a === 'prev' ? -1 : 1); });
    document.addEventListener('keydown', key, true);
    document.addEventListener('fullscreenchange', fsc);
    draw(); ov.focus();
    // Schermvullend vanuit de klik; weigert de browser of het kader dat, dan blijft het venstervullende scherm staan
    try { const p = ov.requestFullscreen ? ov.requestFullscreen() : null; if (p && p.catch) p.catch(() => ov.classList.add('win')); else if (!p) ov.classList.add('win'); } catch (e) { ov.classList.add('win'); }
  };

  /* ---------- slideteksten kopiëren ---------- */
  const EXTRA = {
    kerncijfers: r => r.data.k.map(k => `${k.l}: ${k.value} ${k.unit} (${k.dfull})`),
    wv: r => A.TB.tsv(r.data.grid).split('\n'),
    brug: r => r.data.st.map(s => `${s.l}: ${s.type ? F.m(s.v) : F.dm(s.v)}`),
    vloot: r => r.data.fl.all.map(x => `${x.v.naam}: ${F.dk(x.d)}`),
    kas: r => r.data.ca.ba.liq.map((x, m) => `${MND[m]}: ${F.m(x.free)} (${B.vn(r.data.ca.b)} ${F.m(r.data.ca.bb.liq[m].free)})`),
    balans: r => A.TB.tsv(r.data.grid).split('\n'),
    kasstroom: r => A.TB.tsv(r.data.grid).split('\n'),
    afwijkingen: r => (r.data.n ? A.TB.tsv(r.data.grid).split('\n') : []),
    scenario: r => r.data.t.dr.map(d => `${d.l}: ${F.dm(d.lo)} / ${F.dm(d.hi)}`),
    eigen: r => A.TB.tsv(r.data.grid).split('\n')
  };
  function outline() {
    MEMO = {};
    const c = ctx(), list = deck().filter(s => s.on).map(s => resolve(s, c)).filter(r => !r.data.gone);
    const parts = list.map((r, i) => [`${i + 1}. ${r.title}`, r.sub ? `   ${r.sub}` : '', ...r.bullets.map(b => `   • ${b}`), ...(EXTRA[r.type] ? EXTRA[r.type](r).map(x => `     ${x}`) : [])].filter(Boolean).join('\n'));
    return `${tplName(D.tpl)} · ${c.vn}\n${footTxt(c)}\n\n${parts.join('\n\n')}\n`;
  }
  ACT.peCopy = async () => {
    const t = outline(), ok = L('Slideteksten gekopieerd. Plak ze in PowerPoint, Word of een e-mail.', 'Slide texts copied. Paste them into PowerPoint, Word or an email.');
    try { await navigator.clipboard.writeText(t); A.toast(ok); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      let done = false; try { done = document.execCommand('copy'); } catch (x) { done = false; }
      ta.remove(); A.toast(done ? ok : L('Kopiëren lukt niet in deze browser', 'Copying does not work in this browser'));
    }
  };

  /* ---------- PowerPoint-export ---------- */
  let libP = null;
  function loadLib() {
    if (window.PptxGenJS) return Promise.resolve(window.PptxGenJS);
    if (!libP) {
      libP = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = CDN; s.async = true;
        s.onload = () => (window.PptxGenJS ? res(window.PptxGenJS) : rej(new Error('nolib')));
        s.onerror = () => { libP = null; s.remove(); rej(new Error('nolib')); };
        document.head.appendChild(s);
      });
    }
    return libP;
  }
  const colOf = k => (k === 'pos' ? C.blue : k === 'neg' ? C.red : k === 'mut' ? C.mut : C.ink);
  const pTable = (sl, g, b) => A.TB.pptx(sl, g, b); // huisstijltabel (tabellen.js)
  const lang = () => I.loc();
  function pBul(sl, lines, b, max, min, panel) {
    const pad = panel ? 0.4 : 0.05, pt = fitPt(lines.length ? lines : [' '], b[2] - pad, b[3] - pad, max, min);
    const runs = lines.map((x, i) => ({ text: x, options: { bullet: { indent: Math.round(pt * 1.1) }, breakLine: i < lines.length - 1 } }));
    sl.addText(runs.length ? runs : [{ text: '' }], { x: b[0], y: b[1], w: b[2], h: b[3], fontFace: FONT, fontSize: pt, color: C.ink, valign: 'top', margin: panel ? 14 : 2, paraSpaceAfter: Math.round(pt * 0.5), fit: 'shrink', lang: lang(), ...(panel ? { fill: { color: C.soft } } : {}) });
  }
  const AX = { catAxisLabelFontFace: NUMF, valAxisLabelFontFace: NUMF, dataLabelFontFace: NUMF, legendFontFace: FONT, catAxisLabelColor: C.mut, valAxisLabelColor: C.mut, dataLabelColor: C.ink, catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, dataLabelFontSize: 10, legendFontSize: 10, legendColor: C.mut };
  const PP = {
    samenvatting: (p, sl, r) => pBul(sl, r.bullets, BX.full, 20, 12),
    tekst: (p, sl, r) => pBul(sl, r.bullets, BX.full, 22, 12),
    kerncijfers(p, sl, r, c) {
      r.data.k.forEach((k, i) => {
        const b = kpiBox(i);
        sl.addText([
          { text: k.l, options: { fontSize: 12, color: C.mut, bold: true, breakLine: true } },
          { text: k.value, options: { fontSize: 28, bold: true, color: C.ink, fontFace: NUMF } },
          { text: ' ' + k.unit, options: { fontSize: 12, color: C.mut, breakLine: true } },
          { text: k.dfull, options: { fontSize: 12, bold: true, color: colOf(k.cls), fontFace: NUMF, breakLine: true } },
          { text: `${c.cn}: ${k.bval}`, options: { fontSize: 10, color: C.mut } }
        ], { shape: p.ShapeType.rect, x: b[0], y: b[1], w: b[2], h: b[3], fill: { color: C.soft }, line: { color: C.line, width: 0.75 }, valign: 'top', margin: 10, fontFace: FONT, lang: lang() });
      });
      pBul(sl, r.bullets, [0.5, 5.15, 12.33, 1.6], 15, 10);
    },
    wv(p, sl, r) { pTable(sl, r.data.grid, BX.main); pBul(sl, r.bullets, BX.side, 15, 10, 1); },
    brug(p, sl, r) {
      const b = BX.main, g = wfGeo(r.data.st), labels = g.segs.map(s => s.s.sh), z = () => g.segs.map(() => 0);
      const ser = { base: z(), up: z(), up2: z(), dn: z(), dn2: z(), t0: z(), t1: z() };
      g.segs.forEach((s, i) => {
        const lo = s.lo / 1e6, hi = s.hi / 1e6, k = s.k === 'tot' ? (s.s.type === 'start' ? 't0' : 't1') : s.k;
        if (lo >= 0) { ser.base[i] = lo; ser[k][i] = hi - lo; }
        else if (hi <= 0) { ser.base[i] = hi; ser[k][i] = lo - hi; }
        else { ser[k][i] = hi; ser[k + '2'][i] = lo; } // alleen stappen kunnen de nul kruisen
      });
      const names = { base: L('Basis (onzichtbaar)', 'Base (invisible)'), up: L('Stijging', 'Increase'), up2: L('Stijging', 'Increase'), dn: L('Daling', 'Decrease'), dn2: L('Daling', 'Decrease'), t0: r.data.st[0].l, t1: r.data.st[r.data.st.length - 1].l };
      const keys = ['base', 'up', 'up2', 'dn', 'dn2', 't0', 't1'];
      sl.addChart(p.ChartType.bar, keys.map(k => ({ name: names[k], labels, values: ser[k] })), {
        x: b[0], y: b[1], w: b[2], h: b[3], barDir: 'col', barGrouping: 'stacked', barGapWidthPct: 50, chartColors: [C.white, C.blue, C.blue, C.red, C.red, r.data.st[0].col, r.data.st[r.data.st.length - 1].col],
        valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, valAxisMinVal: g.mn, valAxisMaxVal: g.mx, showLegend: false, showValue: false,
        layout: WFL, catAxisLineShow: true, ...AX, altText: L('Watervalgrafiek van de brug', 'Waterfall chart of the bridge')
      });
      // Waarden en verbindingslijnen als losse vormen op berekende posities (het plotgebied ligt vast)
      const n = g.segs.length, cw = (WFL.w * b[2]) / n, bw = cw / 1.5, X = i => b[0] + WFL.x * b[2] + i * cw, Y = v => b[1] + (WFL.y + ((g.mx - v / 1e6) / (g.mx - g.mn)) * WFL.h) * b[3];
      g.segs.forEach((s, i) => {
        const lab = s.k === 'tot' ? F.n(s.s.v / 1e6, 1) : dm1(s.s.v), below = s.k === 'dn';
        sl.addText(lab, { x: X(i), y: below ? Y(s.lo) + 0.02 : Y(s.hi) - 0.27, w: cw, h: 0.25, align: 'center', valign: below ? 'top' : 'bottom', fontFace: NUMF, fontSize: 10, bold: s.k === 'tot', color: C.ink, margin: 0 });
        if (i < n - 1) sl.addShape(p.ShapeType.line, { x: X(i) + (cw + bw) / 2, y: Y(s.z), w: cw - bw, h: 0, line: { color: C.mut, width: 0.75, dashType: 'dash' } });
      });
      pBul(sl, r.bullets, BX.side, 15, 10, 1);
    },
    vloot(p, sl, r) {
      const b = BX.main, vs = r.data.fl.vs.slice().reverse(), vals = vs.map(x => Math.round(x.d / 1000)), mx = Math.max(1, ...vals.map(Math.abs)) * 1.3;
      sl.addChart(p.ChartType.bar, [{ name: L('Δ trading result (k USD)', 'Δ trading result (USD k)'), labels: vs.map(x => x.v.naam), values: vals }], {
        x: b[0], y: b[1], w: b[2], h: b[3], barDir: 'bar', barGapWidthPct: 40, chartColors: vs.map(x => (x.rest ? C.py : x.d >= 0 ? C.blue : C.red)),
        showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '+#,##0;-#,##0;0', catAxisLabelPos: 'low', valAxisHidden: true, valGridLine: { style: 'none' },
        valAxisMinVal: Math.min(...vals) < 0 ? -mx : 0, valAxisMaxVal: mx, showLegend: false, layout: HBL, ...AX, altText: L('Afwijking trading result per schip', 'Trading result variance by vessel')
      });
      pTable(sl, r.data.util, [8.55, 1.75, 4.28, 1.9]);
      pBul(sl, r.bullets, [8.55, 3.85, 4.28, 2.85], 14, 10, 1);
    },
    kas(p, sl, r) {
      const b = BX.main, ca = r.data.ca, g = cashGeo(ca), lab = M12.map(m => MND[m]), r2 = a => a.map(v => +v.toFixed(2));
      sl.addChart([
        { type: p.ChartType.line, data: [{ name: B.vn(ca.a), labels: lab, values: r2(freeM(ca.ba)) }, { name: B.vn(ca.b), labels: lab, values: r2(freeM(ca.bb)) }], options: { chartColors: [C.navy, C.py], lineSize: 2, lineDataSymbol: 'circle', lineDataSymbolSize: 5, showValue: false } },
        { type: p.ChartType.line, data: [{ name: L('Minimale liquiditeit', 'Minimum liquidity'), labels: lab, values: lab.map(() => ca.min / 1e6) }], options: { chartColors: [C.red], lineSize: 2, lineDash: 'dash', lineDataSymbol: 'none', showValue: false } }
      ], { x: b[0], y: b[1], w: b[2], h: b[3], showLegend: true, legendPos: 'b', valAxisMinVal: g.mn, valAxisMaxVal: g.mx, valAxisMajorUnit: g.step, valAxisLabelFormatCode: '#,##0', valGridLine: { color: 'E7EAF0', size: 0.75 }, catAxisLabelFontSize: 11, layout: CAL, ...AX, altText: L('Vrije kas per maand met de minimale liquiditeit', 'Free cash by month with the minimum liquidity') });
      pBul(sl, r.bullets, BX.side, 15, 10, 1);
    },
    balans(p, sl, r) { pTable(sl, r.data.grid, BX.main); pBul(sl, r.bullets, BX.side, 15, 10, 1); },
    eigen(p, sl, r) { A.TB.pptx(sl, r.data.grid, r.box, r.fit); if (r.bullets.length) pBul(sl, r.bullets, BX.side, 15, 10, 1); },
    kasstroom(p, sl, r) { pTable(sl, r.data.grid, [0.5, 1.75, 12.33, 3.75]); pBul(sl, r.bullets, [0.5, 5.6, 12.33, 1.2], 13, 10); },
    afwijkingen(p, sl, r) {
      if (r.data.n) pTable(sl, r.data.grid, [0.5, 1.75, 12.33, 3.75]);
      else sl.addText(L('Geen materiële afwijkingen in deze periode.', 'No material variances in this period.'), { x: 0.5, y: 1.75, w: 12.33, h: 1, fontFace: FONT, fontSize: 16, color: C.mut });
      pBul(sl, r.bullets, [0.5, 5.6, 12.33, 1.2], 13, 10);
    },
    scenario(p, sl, r) {
      const b = BX.main, dr = r.data.t.dr.slice().reverse(), lab = dr.map(d => d.l), mx = Math.max(1e-9, ...dr.flatMap(d => [Math.abs(d.lo), Math.abs(d.hi)])) / 1e6 * 1.3;
      sl.addChart(p.ChartType.bar, [{ name: L('Ongunstige kant', 'Unfavourable side'), labels: lab, values: dr.map(d => +(d.lo / 1e6).toFixed(3)) }, { name: L('Gunstige kant', 'Favourable side'), labels: lab, values: dr.map(d => +(d.hi / 1e6).toFixed(3)) }], {
        x: b[0], y: b[1], w: b[2], h: b[3], barDir: 'bar', barGrouping: 'clustered', barOverlapPct: 100, barGapWidthPct: 40, chartColors: [C.red, C.blue],
        showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '+#,##0.0;-#,##0.0;0', catAxisLabelPos: 'low', valAxisHidden: true, valGridLine: { style: 'none' },
        valAxisMinVal: -mx, valAxisMaxVal: mx, showLegend: true, legendPos: 'b', layout: TOL, ...AX, altText: L('Tornado: effect per aanname op het netto resultaat', 'Tornado: effect of each assumption on net result')
      });
      pBul(sl, r.bullets, BX.side, 15, 10, 1);
    }
  };
  // Momentopname bij de klik: wat je ziet is wat je downloadt, ook als je tijdens het laden verder klikt
  function snapshot() { MEMO = {}; const c = ctx(); return { c, tpl: D.tpl, list: deck().filter(s => s.on).map(s => resolve(s, c)).filter(r => !r.data.gone) }; }
  async function buildPptx(Pptx, snap) {
    const { c, list, tpl } = snap, p = new Pptx();
    p.layout = 'LAYOUT_WIDE';
    p.author = 'Budgettool prototype'; p.company = L('Fictief voorbeeld', 'Fictitious example');
    p.title = `${tplName(tpl)} · ${c.vn}`; p.subject = footTxt(c);
    p.theme = { headFontFace: FONT, bodyFontFace: FONT };
    const foot = { text: { text: footTxt(c), options: { x: 0.5, y: 7.0, w: 9, h: 0.3, fontFace: FONT, fontSize: 9, color: C.mut, margin: 0 } } };
    const fl = { line: { x: 0.5, y: 6.95, w: 12.33, h: 0, line: { color: C.line, width: 0.75 } } };
    p.defineSlideMaster({
      title: 'BT', background: { color: C.white },
      objects: [fl, foot, { placeholder: { options: { name: 'title', type: 'title', x: BX.title[0], y: BX.title[1], w: BX.title[2], h: BX.title[3], fontFace: FONT, fontSize: 24, bold: true, color: C.navy, align: 'left', valign: 'top', margin: 0 }, text: '' } }],
      slideNumber: { x: 12.13, y: 7.0, w: 0.7, h: 0.3, fontFace: FONT, fontSize: 9, color: C.mut, align: 'right' }
    });
    p.defineSlideMaster({
      title: 'BT_TITEL', background: { color: C.white },
      objects: [{ rect: { x: 0, y: 0, w: 0.35, h: 7.5, fill: { color: C.navy } } }, fl, foot, { placeholder: { options: { name: 'title', type: 'title', x: 1, y: 2.1, w: 11.3, h: 1.7, fontFace: FONT, fontSize: 36, bold: true, color: C.navy, align: 'left', valign: 'bottom', margin: 0 }, text: '' } }]
    });
    list.forEach(r => {
      const sl = p.addSlide({ masterName: r.type === 'titel' ? 'BT_TITEL' : 'BT' });
      if (r.type === 'titel') {
        sl.addText(r.title || ' ', { placeholder: 'title', align: 'left', fontSize: fitPt([r.title || ' '], 11.6, 1.7, 36, 24), lang: lang() });
        sl.addText(r.bullets.map((b, i) => ({ text: b, options: { breakLine: i < r.bullets.length - 1 } })), { x: 1, y: 3.95, w: 11.3, h: 1.2, fontFace: FONT, fontSize: fitPt(r.bullets.length ? r.bullets : [' '], 11.3, 1.2, 18, 12), color: C.mut, valign: 'top', margin: 0, fit: 'shrink', lang: lang() });
        sl.addText(L('Fictieve cijfers · alleen voor demonstratie', 'Fictitious figures · for demonstration only'), { x: 1, y: 5.5, w: 8, h: 0.4, fontFace: FONT, fontSize: 12, bold: true, color: C.warn, margin: 0, lang: lang() });
      } else {
        sl.addText(r.title || ' ', { placeholder: 'title', align: 'left', fontSize: titlePt(r.title), lang: lang() });
        if (r.sub) sl.addText(r.sub, { x: BX.sub[0], y: BX.sub[1], w: BX.sub[2], h: BX.sub[3], fontFace: FONT, fontSize: 12, color: C.mut, margin: 0, lang: lang() });
        PP[r.type](p, sl, r, c);
      }
      sl.addNotes([r.sub, ...r.bullets, L('Bron: Budgettool prototype. Alle cijfers zijn fictief.', 'Source: Budget tool prototype. All figures are fictitious.')].filter(Boolean).join('\n'));
    });
    return { blob: await p.write({ outputType: 'blob' }), n: list.length };
  }
  const fileName = snap => `Budgettool ${snap.c.vn} ${tplName(snap.tpl)}.pptx`.replace(/[\\/:*?"<>|]/g, '');
  function errText(e) {
    const code = e && e.code;
    if (code === 'declined') return L('Download geannuleerd.', 'Download cancelled.');
    if (code === 'rate_limited') return L('Te veel downloads kort na elkaar. Wacht even en probeer het dan opnieuw.', 'Too many downloads in a short time. Please wait a moment and try again.');
    if (code === 'too_large') return L('Het bestand is te groot om te downloaden. Zet een paar slides uit en probeer het opnieuw.', 'The file is too large to download. Switch off a few slides and try again.');
    if (code === 'rejected_extension' || code === 'extension_not_enabled') return L('PowerPoint-bestanden mogen hier niet worden gedownload. Gebruik "Kopieer slideteksten".', 'PowerPoint files cannot be downloaded here. Use "Copy slide texts".');
    if (code === 'unavailable' || code === 'host_unavailable' || code === 'capability_disabled' || code === 'capability_removed' || code === 'not_granted') return L('Downloaden is nu niet beschikbaar. Probeer het later opnieuw of gebruik "Kopieer slideteksten".', 'Downloading is not available right now. Try again later or use "Copy slide texts".');
    if (code) return L(`Downloaden is mislukt (${code}).`, `Download failed (${code}).`);
    if (e && e.message === 'nolib') return L('De PowerPoint-bouwsteen kon niet worden geladen. Controleer de verbinding of gebruik "Kopieer slideteksten".', 'The PowerPoint component could not be loaded. Check the connection or use "Copy slide texts".');
    return L('Het maken van de PowerPoint is mislukt.', 'Creating the PowerPoint failed.');
  }
  const within = (pr, ms) => Promise.race([pr, new Promise(res => setTimeout(() => res(undefined), ms))]);
  ACT.peExport = async () => {
    if (busy) return;
    const ts = testSave(), cp = ts ? null : getCap(); // de capability wordt pas nu (of bij het openen van dit scherm) opgevraagd
    if (!deck().some(s => s.on)) { setMsg(L('Zet eerst minstens één slide aan.', 'Switch on at least one slide first.'), 'err'); return; }
    const snap = snapshot();
    if (!snap.list.length) { setMsg(L('Er is geen slide om te downloaden: de eigen tabellen bestaan niet meer.', 'There is no slide to download: the custom tables no longer exist.'), 'err'); return; }
    busy = true; MSG = { t: L('PowerPoint wordt gemaakt…', 'Creating PowerPoint…'), k: '' }; syncDl();
    try {
      const Pptx = await loadLib(), { blob, n } = await buildPptx(Pptx, snap), fn = fileName(snap);
      if (ts) { await ts(fn, blob); busy = false; setMsg(L(`${fn} gemaakt (${n} slides).`, `${fn} created (${n} slides).`), 'ok'); return; }
      const d = await within(cp, 15000);
      if (!d) { busy = false; if (d === null) cap = null; setMsg(d === null ? dlNote() : L('Downloaden reageert niet. Probeer het zo opnieuw.', 'Downloading is not responding. Please try again shortly.'), 'err'); return; }
      await d.save({ filename: fn, data: blob });
      busy = false; setMsg(L(`Opgeslagen: ${fn} (${n} slides).`, `Saved: ${fn} (${n} slides).`), 'ok');
    } catch (e) { busy = false; setMsg(errText(e), e && e.code === 'declined' ? '' : 'err'); }
  };

  /* ---------- uitleg ---------- */
  if (A.help && A.help.add) {
    A.help.add({
      presentatie: {
        t: ['Presentatie maken', 'Building a presentation'],
        what: ['Een PowerPoint-presentatie die je samenstelt uit slides met cijfers uit de tool: samenvatting, kerncijfers, W&V, brug, vloot, liquiditeit, Balance Sheet, cash flow, afwijkingen met toelichting, scenario’s en vrije tekst. Er zijn drie sjablonen: Maandrapportage, Forecastupdate directie en Kwartaal RvC.', 'A PowerPoint presentation you assemble from slides with figures from the tool: summary, key figures, P&L, bridge, fleet, liquidity, Balance Sheet, cash flow, variances with explanations, scenarios and free text. There are three templates: Monthly report, Forecast update for management and Quarterly supervisory board.'],
        how: ['Elke slide rekent met de bekeken versie, de vergelijkingsversie en de periode uit de contextregel bovenaan. Titels en toelichting worden uit de cijfers gemaakt; pas je ze aan, dan blijft jouw tekst staan. Liquiditeit, Balance Sheet en cash flow komen uit Balans & kasstroom: per maand voor elke forecast en elk budget, voor Actual 2026 alleen de eindbalans (de liquiditeits- en kasstroomdia tonen dan FC1 2027); scenario’s gelden voor FC1 2027 en gebruiken de instellingen van het scherm Scenario’s. De opbouw van het deck wordt in deze browser bewaard.', 'Each slide uses the viewed version, the comparison version and the period from the context bar at the top. Titles and commentary are created from the figures; once you edit them, your text is kept. Liquidity, Balance Sheet and cash flow come from Balance sheet & cash flow: by month for every forecast and budget, for Actual 2026 only the closing balance (the liquidity and cash flow slides then show FC1 2027); scenarios apply to FC1 2027 and use the settings of the Scenarios screen. The deck layout is stored in this browser.'],
        good: ['Eén boodschap per slide in de titel, hooguit zes punten toelichting en een toelichting bij elke materiële afwijking.', 'One message per slide in the title, no more than six points of commentary and an explanation for every material variance.'],
        terms: ['brug', 'materieel', 'convenant', 'scenario', 'tornado']
      },
      peExport: {
        t: ['Download als PowerPoint', 'Download as PowerPoint'],
        what: ['Een .pptx-bestand in 16:9 met een eenvoudige huisstijl: titel bovenaan, voettekst "Fictieve cijfers" met de versie en een paginanummer.', 'A 16:9 .pptx file with a plain house style: title at the top, a "Fictitious figures" footer with the version and a page number.'],
        how: ['Grafieken en tabellen zijn echte PowerPoint-objecten, dus je kunt cijfers en opmaak in PowerPoint aanpassen. IBCS-kleuren: blauw is gunstig, rood ongunstig; budget omlijnd, forecast lichter gevuld, vorig jaar grijs. De waterval is een gestapelde staafgrafiek met een onzichtbare basis. Downloaden werkt in de gepubliceerde versie op claude.ai; elders kun je de slideteksten kopiëren.', 'Charts and tables are real PowerPoint objects, so you can change figures and formatting in PowerPoint. IBCS colours: blue is favourable, red unfavourable; budget outlined, forecast lighter filled, last year grey. The waterfall is a stacked bar chart with an invisible base. Downloading works in the published version on claude.ai; elsewhere you can copy the slide texts.'],
        good: ['Controleer na het downloaden of de titels nog kloppen als je cijfers in PowerPoint hebt aangepast.', 'After downloading, check that the titles still hold if you changed figures in PowerPoint.'],
        terms: ['ibcs', 'fc', 'bu', 'py']
      }
    });
  }
})();
