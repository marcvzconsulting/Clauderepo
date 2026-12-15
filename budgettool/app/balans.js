/* Budgettool-prototype: balans en kasstroom per maand voor de groep (versie 5.5). Breidt window.BT uit.
   Werking (aanpak A uit het ontwerp): een beginbalans per 31-12 van het vorige jaar, daarna per maand de stand van de vorige maand
   plus de mutaties uit de W&V (B.pl), Dokkingen, Afschrijvingen & activa, de verkopen en de invoerkaarten. De kas volgt uit de
   kasstroom (indirecte methode). De balans sluit doordat alles op elkaar is afgestemd; de check-regel vangt fouten, er is geen sluitpost.
   Alle bedragen zijn fictief. */
(() => {
  const B = window.BT, { M12, Z, sum, VES, data } = B;
  const r100 = n => Math.round(n / 100) * 100;
  const clone = x => JSON.parse(JSON.stringify(x));
  const isNum = x => x != null && x !== '' && Number.isFinite(+x);

  /* ---------- regels ---------- */
  // Balance Sheet (§6.2). t: g = kopregel, line, tot = (sub)totaal (big = hoofdtotaal), chk = controle
  const BSL = [
    { k: 'gfa', l: 'Fixed assets', t: 'g' },
    { k: 'intang', l: 'Other intangible fixed assets', t: 'line' },
    { k: 'fleet', l: 'Fleet', t: 'line' },
    { k: 'othtang', l: 'Other tangible fixed assets', t: 'line' },
    { k: 'ffa', l: 'Financial fixed assets', t: 'line' },
    { k: 'tfa', l: 'Total fixed assets', t: 'tot' },
    { k: 'gca', l: 'Current assets', t: 'g' },
    { k: 'stock', l: 'Stock', t: 'line' },
    { k: 'trrec', l: 'Trade receivables', t: 'line' },
    { k: 'othrec', l: 'Other receivables', t: 'line' },
    { k: 'tca', l: 'Current assets', t: 'tot' },
    { k: 'cash', l: 'Cash at bank', t: 'line', top: 1 },
    { k: 'tassets', l: 'TOTAL ASSETS', t: 'tot', big: 1 },
    { k: 'geq', l: 'Equity', t: 'g' },
    { k: 'equity', l: "Shareholders' equity", t: 'line' },
    { k: 'teq', l: 'Total equity', t: 'tot' },
    { k: 'prov', l: 'Provisions', t: 'line', top: 1 },
    { k: 'glt', l: 'Long-term liabilities', t: 'g' },
    { k: 'mortgage', l: 'Mortgage loans', t: 'line' },
    { k: 'othlt', l: 'Other long-term liabilities', t: 'line' },
    { k: 'tlt', l: 'Total long-term liabilities', t: 'tot' },
    { k: 'gcl', l: 'Current liabilities', t: 'g' },
    { k: 'trpay', l: 'Trade payables', t: 'line' },
    { k: 'othcl', l: 'Other current liabilities', t: 'line' },
    { k: 'tcl', l: 'Total current liabilities', t: 'tot' },
    { k: 'tliab', l: 'TOTAL LIABILITIES', t: 'tot', big: 1 },
    { k: 'chk', l: 'check', t: 'chk' }
  ];
  // Consolidated cash flow statement (§6.3)
  const CFL = [
    { k: 'ebitda', l: 'EBITDA', t: 'line' },
    { k: 'prov', l: 'Movement in provisions', t: 'line' },
    { k: 'wc', l: 'Changes in working capital', t: 'line' },
    { k: 'other', l: 'Other (e.g. paid / received interest, tax)', t: 'line' },
    { k: 'cfo', l: 'Cash flow from operating activities', t: 'tot' },
    { k: 'inv', l: 'Investment (in)tangible fixed assets', t: 'line' },
    { k: 'divest', l: 'Divestment tangible fixed assets', t: 'line' },
    { k: 'cfi', l: 'Cash flow from investing activities', t: 'tot' },
    { k: 'debt', l: 'Repayment debt / new loans', t: 'line' },
    { k: 'eq', l: 'Dividend / equity', t: 'line' },
    { k: 'cff', l: 'Cash flow from financing activities', t: 'tot' },
    { k: 'net', l: 'Total Net Cash Flow', t: 'tot', big: 1 },
    { k: 'opening', l: 'Cash opening balance', t: 'line', stand: 1 },
    { k: 'fx', l: 'Exchange rate difference', t: 'line' },
    { k: 'closing', l: 'Cash closing balance', t: 'tot', big: 1, stand: 1 }
  ];
  const OPENK = ['intang', 'fleet', 'othtang', 'ffa', 'stock', 'trrec', 'othrec', 'cash', 'equity', 'prov', 'mortgage', 'othlt', 'trpay', 'othcl'];
  const WCK = ['stock', 'trrec', 'othrec', 'prov', 'trpay', 'othcl'];
  const FLOWK = ['capex', 'repay', 'loan', 'div', 'eqo', 'restr', 'cont'];
  function totals(n) {
    n.tfa = n.intang + n.fleet + n.othtang + n.ffa;
    n.tca = n.stock + n.trrec + n.othrec;
    n.tassets = n.tfa + n.tca + n.cash;
    n.teq = n.equity;
    n.tlt = n.mortgage + n.othlt;
    n.tcl = n.trpay + n.othcl;
    n.tliab = n.teq + n.prov + n.tlt + n.tcl;
    n.chk = n.tassets - n.tliab;
    return n;
  }

  /* ---------- seed (fictief, §6.13) ---------- */
  // Overige activa: balansregel en boekwaarde per 1 januari
  const OAB = { 'oa-erp': 300000, 'oa-kant': 1150000, 'oa-huur': 1476000, 'oa-ict': 400000, 'oa-auto': 162000, 'oa-p40': 90000 };
  ['PY', 'BU', 'FC'].forEach(v => Object.entries(data[v].oa || {}).forEach(([id, r]) => { if (!r) return; r.cls = id === 'oa-erp' ? 'intang' : 'tang'; r.bv = OAB[id] || 0; }));
  const oaSum = (D, c) => Object.values(D.oa || {}).filter(r => r && (r.cls || 'tang') === c).reduce((s, r) => s + (+r.bv || 0), 0);
  const fleetAlloc = D => ({ ves: Object.values(D.vbv || {}).reduce((s, x) => s + (+x || 0), 0), dok: VES.reduce((s, v) => s + (+((D.afs || {})[v.id] || {}).bv || 0), 0) });
  const ms = o => { const a = Z(); Object.entries(o).forEach(([m, x]) => (a[m] = x)); return a; };
  const nulls = () => Array(12).fill(null);
  {
    const py = B.pl('PY'), q4 = k => sum(py[k], [9, 10, 11]);
    const mk = (ver, o) => {
      const D = data[ver], a = fleetAlloc(D);
      const open = { intang: oaSum(D, 'intang'), fleet: a.ves + a.dok, othtang: oaSum(D, 'tang'), ffa: 2500000, stock: o.stock, trrec: r100(1.2 * q4('net') / 3 * o.f), othrec: 2000000, cash: o.cash,
        equity: 0, prov: o.prov, mortgage: 118000000, othlt: 2000000, trpay: r100(-(q4('opex') + q4('voy')) / 3 * o.f), othcl: o.othcl };
      open.equity = totals({ ...open }).chk; // sluitpost van de beginbalans (alleen daar)
      const zm = o.zm;
      D.bal = { open, capex: ms({ [zm]: 18500000 }), repay: ms({ 2: 2450000, 5: 2450000, 8: 2450000, 11: 2450000 }), loan: ms({ [zm]: 14000000 }), div: ms({ 5: 4000000 }), eqo: Z(),
        restr: Array(12).fill(2000000), cont: Array(12).fill(3000000), min: 10000000, wc: Object.fromEntries(WCK.map(k => [k, nulls()])), act: nulls() };
    };
    mk('FC', { f: 1, stock: 3050000, cash: 17400000, prov: 1500000, othcl: 6000000, zm: 6 });
    mk('BU', { f: 1.02, stock: 3000000, cash: 18000000, prov: 1450000, othcl: 6200000, zm: 5 });
    // FC1: actual standen werkkapitaal jan–mrt (uit de administratie)
    const F = { trrec: [1.03, 0.98, 1.05], trpay: [0.97, 1.04, 1.01] }, P = data.FC.bal;
    WCK.forEach(k => { for (let m = 0; m <= B.amOf('FC'); m++) P.wc[k][m] = r100(P.open[k] * (F[k] || [1, 1.01, 1])[m]); });
    data.PY.bal = { close: clone(P.open) };
  }

  /* ---------- werkkapitaal ---------- */
  // Basismaand b: de laatste actualmaand, of -1 (de beginbalans) als er geen actuals zijn. Netto-omzet van het vorige jaar
  // (okt–dec) voor een budget: Actual 2026 voor 2027, anders de bronforecast van de gecombineerde ronde.
  function prevNet(ver) {
    const v = B.ver(ver) || {};
    const src = (v.jaar || 2027) === 2027 ? 'PY' : v.from && data[v.from] ? v.from : 'PY';
    return B.pl(src).net;
  }
  function proposal(ver, k, L, base, b) {
    if (k !== 'trrec' && k !== 'trpay') return { v: base, ratio: null, nr3: null, nrQ4: null };
    let nr3;
    if (b >= 0) { const idx = M12.filter(m => m <= b && m >= b - 2); nr3 = sum(L.net, idx) * 3 / idx.length; }
    else nr3 = sum(prevNet(ver), [9, 10, 11]);
    const nrQ4 = sum(L.net, [9, 10, 11]), ratio = nr3 ? base / nr3 : 0;
    return { v: ratio * nrQ4, ratio, nr3, nrQ4 };
  }
  function wcOf(ver, L) {
    const D = data[ver], P = D.bal, am = B.amOf(ver), b = Math.min(am, 11), out = {};
    WCK.forEach(k => {
      const arr = (P.wc || {})[k] || [], v = Z(), fix = M12.map(m => m <= am || isNum(arr[m]));
      let last = +P.open[k] || 0;
      for (let m = 0; m <= b; m++) { if (isNum(arr[m])) last = +arr[m]; v[m] = last; } // actualmaanden: de stand uit de administratie
      const base = b >= 0 ? v[b] : +P.open[k] || 0, pr = proposal(ver, k, L, base, b);
      const anc = [[b, base]];
      for (let m = b + 1; m < 12; m++) if (isNum(arr[m])) anc.push([m, +arr[m]]);
      if (b < 11 && !isNum(arr[11])) anc.push([11, pr.v]);
      for (let m = b + 1; m < 12; m++) {
        let i = 0;
        while (i < anc.length - 1 && anc[i + 1][0] < m) i++;
        const [m0, x0] = anc[i], [m1, x1] = anc[Math.min(i + 1, anc.length - 1)];
        v[m] = m1 === m0 ? x1 : x0 + (x1 - x0) * (m - m0) / (m1 - m0);
      }
      out[k] = { v, fix, prop: pr.v, ratio: pr.ratio, base, nr3: pr.nr3, nrQ4: pr.nrQ4, dec: isNum(arr[11]) };
    });
    return out;
  }

  /* ---------- de motor ---------- */
  const hasBal = ver => !!(data[ver] && data[ver].bal && data[ver].bal.open);
  // Uitkomst per maand: bs (balans), cf (kasstroom), liq (liquiditeit), wc (werkkapitaal met voorstel), unexpl (niet verklaard
  // kasverschil in de actualmaanden: kas volgens de administratie − berekende kas), alloc (toewijzing Fleet per 1 januari).
  // sc = scenario (zoals B.pl): de W&V en het voorstel voor Trade receivables/payables veranderen, ingevulde standen niet.
  // Cache per scherm: binnen balScope (één keer tekenen) rekent bal() per versie en scenario één keer en geeft daarna dezelfde
  // uitkomst terug (niet wijzigen). Daarbuiten rekent bal() altijd vers, zodat elke wijziging meteen meetelt. Een wijziging
  // binnen de scope leegt de cache (balReset, vanuit APP.apply en ongedaan maken); balFresh rekent buiten de cache om,
  // voor een tijdelijke wijziging zoals de celuitleg 'berekend zou … zijn'.
  let CACHE = null;
  function balScope(fn) { if (CACHE) return fn(); CACHE = new Map(); try { return fn(); } finally { CACHE = null; } }
  function balFresh(fn) { const c = CACHE; CACHE = null; try { return fn(); } finally { CACHE = c; } }
  const balReset = () => { if (CACHE) CACHE.clear(); };
  function bal(ver, sc = null) {
    if (!CACHE) return calc(ver, sc);
    const k = ver + '|' + (sc ? JSON.stringify(sc) : '');
    if (!CACHE.has(k)) CACHE.set(k, calc(ver, sc));
    return CACHE.get(k);
  }
  function calc(ver, sc) {
    if (!hasBal(ver)) return null;
    const D = data[ver], P = D.bal, am = B.amOf(ver), L = B.pl(ver, 'all', sc), dp = B.depTot(ver), sl = B.sales(ver);
    const g = k => M12.map(m => +((P[k] || [])[m]) || 0), F = Object.fromEntries(FLOWK.map(k => [k, g(k)]));
    const dockC = Z(); B.docks(ver).forEach(r => M12.forEach(m => (dockC[m] += +r.c[m] || 0)));
    const oaC = { intang: Z(), tang: Z() }, oaD = { intang: Z(), tang: Z() };
    B.oas(ver).forEach(x => { const c = B.calcOa(ver, x.id), k = x.cls === 'intang' ? 'intang' : 'tang'; M12.forEach(m => { oaC[k][m] += c.cap[m]; oaD[k][m] += c.dep[m]; }); });
    const sold = Z(), proc = Z(), afl = Z(), sr = Z();
    sl.forEach(x => { if (x.m < 0 || x.m > 11) return; sold[x.m] += x.bv; proc[x.m] += x.opbr - x.kost; afl[x.m] += x.afl; sr[x.m] += x.res; });
    const wc = wcOf(ver, L), open = totals(Object.fromEntries(OPENK.map(k => [k, +P.open[k] || 0])));
    const bs = [], cf = [];
    let prev = open;
    for (const m of M12) {
      const n = { intang: prev.intang + oaC.intang[m] - oaD.intang[m], othtang: prev.othtang + oaC.tang[m] - oaD.tang[m], ffa: prev.ffa, othlt: prev.othlt };
      n.fleet = prev.fleet + dockC[m] + F.capex[m] - dp.ves[m] - dp.dok[m] - sold[m];
      WCK.forEach(k => (n[k] = wc[k].v[m]));
      n.equity = prev.equity + L.nr[m] - F.div[m] + F.eqo[m];
      n.mortgage = prev.mortgage - F.repay[m] + F.loan[m] - afl[m];
      const d = k => n[k] - prev[k], c = { ebitda: L.ebitda[m], prov: d('prov') };
      c.wc = -d('stock') - d('trrec') - d('othrec') + d('trpay') + d('othcl');
      c.other = L.fi[m] + L.fe[m] + L.tax[m] + L.oi[m] - sr[m];
      c.cfo = c.ebitda + c.prov + c.wc + c.other;
      c.inv = -(dockC[m] + F.capex[m] + oaC.intang[m] + oaC.tang[m]);
      c.divest = proc[m];
      c.cfi = c.inv + c.divest;
      c.debt = -F.repay[m] + F.loan[m] - afl[m];
      c.eq = -F.div[m] + F.eqo[m];
      c.cff = c.debt + c.eq;
      c.net = c.cfo + c.cfi + c.cff;
      c.opening = prev.cash; c.fx = L.fx[m]; c.closing = c.opening + c.net + c.fx;
      n.cash = c.closing;
      bs.push(totals(n)); cf.push(c); prev = n;
    }
    const min = +P.min || 0;
    const liq = bs.map((x, m) => { const free = x.cash - F.restr[m]; return { cash: x.cash, restr: F.restr[m], cont: F.cont[m], free, freeInc: free - F.cont[m], min }; });
    const unexpl = M12.map(m => (m <= am && isNum((P.act || [])[m]) ? Math.round((+P.act[m] - bs[m].cash) * 100) / 100 : null));
    const a = fleetAlloc(D);
    return { ver, am, open, bs, cf, liq, wc, unexpl, alloc: { ves: a.ves, dok: a.dok, tot: a.ves + a.dok, fleet: open.fleet, d: a.ves + a.dok - open.fleet }, sales: sl, pl: L, parts: { dockC, oaC, oaD, sold, proc, afl, sr, F, dp } };
  }
  const balClose = ver => (hasBal(ver) ? bal(ver).bs[11] : data[ver] && data[ver].bal && data[ver].bal.close ? totals(Object.fromEntries(OPENK.map(k => [k, +data[ver].bal.close[k] || 0]))) : null);
  // Laagste Free Cash excl. Contingency Reserve over de forecastmaanden (na de laatste actualmaand; zonder forecastmaanden het hele
  // jaar): één definitie voor scherm, rapport, scenario en presentatie. ms = de maanden van het venster (of opgegeven, bijvoorbeeld
  // die van de bekeken versie voor de vergelijkingsversie), below = aantal maanden daarin onder het minimum.
  function lowFree(b, ms = null) {
    ms = ms || (b.am < 11 ? M12.filter(m => m > b.am) : M12);
    const m = ms.reduce((x, k) => (b.liq[k].free < b.liq[x].free ? k : x), ms[0]);
    return { v: b.liq[m].free, m, ms, below: ms.filter(k => b.liq[k].free < b.liq[k].min).length };
  }
  function wcProposal(ver, k) { const b = bal(ver); if (!b) return null; const w = b.wc[k]; return { v: w.prop, ratio: w.ratio, base: w.base, nr3: w.nr3, nrQ4: w.nrQ4 }; }

  /* ---------- celopbouw ---------- */
  // Opbouw van een getal: [{ l (NL), en, v }]. ms = maand of reeks maanden (kwartaal, jaar). Balans: stand begin periode + mutaties;
  // kasstroom: de onderdelen, opgeteld over de maanden.
  const vName = vid => (VES.find(v => v.id === vid) || {}).naam || vid;
  function balWhy(ver, sheet, k, ms0) {
    const b = bal(ver);
    if (!b) return [];
    const mm = Array.isArray(ms0) ? ms0 : [ms0], m0 = mm[0], mL = mm[mm.length - 1], P = b.parts, L = b.pl;
    const S = a => sum(a, mm), out = [], add = (l, en, v) => out.push({ l, en, v });
    const prev = m0 > 0 ? b.bs[m0 - 1] : b.open;
    const salesIn = b.sales.filter(x => mm.includes(x.m));
    if (sheet === 'bs') {
      const st = () => add(m0 > 0 ? 'Stand vorige periode' : 'Beginbalans', m0 > 0 ? 'Balance previous period' : 'Opening balance', prev[k]);
      if (k === 'fleet') {
        st(); add('Dokkosten', 'Drydock cost', S(P.dockC)); add('Nieuwbouw en overige vlootinvesteringen', 'Newbuilds and other fleet investments', S(P.F.capex));
        add('Afschrijving schepen en dokkingen', 'Depreciation of vessels and drydockings', -S(P.dp.ves) - S(P.dp.dok));
        salesIn.forEach(x => add(`Boekwaarde verkocht: ${vName(x.vid)}`, `Book value sold: ${vName(x.vid)}`, -x.bv));
      } else if (k === 'intang' || k === 'othtang') {
        const c = k === 'intang' ? 'intang' : 'tang'; st(); add('Investeringen overige activa', 'Investments in other assets', S(P.oaC[c])); add('Afschrijving overige activa', 'Depreciation of other assets', -S(P.oaD[c]));
      } else if (k === 'equity' || k === 'teq') {
        st(); add('Netto resultaat', 'Net result', S(L.nr)); add('Dividend', 'Dividend', -S(P.F.div)); add('Overige mutaties eigen vermogen', 'Other changes in equity', S(P.F.eqo));
      } else if (k === 'mortgage') {
        st(); add('Aflossing', 'Repayment', -S(P.F.repay)); add('Nieuwe leningen', 'New loans', S(P.F.loan)); add('Aflossing bij verkoop', 'Repayment on sale', -S(P.afl));
      } else if (k === 'cash') {
        st(); add('Total Net Cash Flow', 'Total Net Cash Flow', sum(b.cf.map(c => c.net), mm)); add('Exchange rate difference', 'Exchange rate difference', sum(b.cf.map(c => c.fx), mm));
      } else if (WCK.includes(k)) {
        const w = b.wc[k], src = mL <= b.am ? ['Stand volgens de administratie', 'Balance per the accounts'] : w.fix[mL] ? ['Ingevulde stand', 'Entered balance'] : mL === 11 ? ['Voorstel (december leeg)', 'Proposal (December empty)'] : ['Berekend: lineair tussen de vaste punten', 'Calculated: linear between the fixed points'];
        add(src[0], src[1], b.bs[mL][k]);
      } else if (k === 'ffa' || k === 'othlt') add('Vast, gelijk aan de beginbalans', 'Fixed, equal to the opening balance', b.bs[mL][k]);
      else {
        const T = { tfa: ['intang', 'fleet', 'othtang', 'ffa'], tca: ['stock', 'trrec', 'othrec'], tassets: ['tfa', 'tca', 'cash'], tlt: ['mortgage', 'othlt'], tcl: ['trpay', 'othcl'], tliab: ['teq', 'prov', 'tlt', 'tcl'], chk: ['tassets', 'tliab'] }[k] || [];
        const lab = x => (BSL.find(r => r.k === x) || {}).l || x;
        T.forEach((x, i) => add(lab(x), lab(x), (k === 'chk' && i ? -1 : 1) * b.bs[mL][x]));
      }
      return out;
    }
    const C = key => sum(b.cf.map(c => c[key]), mm);
    if (k === 'ebitda') add('EBITDA uit de W&V', 'EBITDA from the P&L', C('ebitda'));
    else if (k === 'prov') add('Mutatie Provisions', 'Change in Provisions', C('prov'));
    else if (k === 'wc') {
      const st0 = prev, st1 = b.bs[mL];
      [['stock', -1], ['trrec', -1], ['othrec', -1], ['trpay', 1], ['othcl', 1]].forEach(([x, sg]) => { const l = (BSL.find(r => r.k === x) || {}).l; add(`${sg < 0 ? '−' : '+'} mutatie ${l}`, `${sg < 0 ? '−' : '+'} change in ${l}`, sg * (st1[x] - st0[x])); });
    } else if (k === 'other') {
      add('Financiële baten', 'Financial income', S(L.fi)); add('Financiële lasten', 'Financial expenses', S(L.fe)); add('Belastingen', 'Taxes', S(L.tax));
      add('Other income uit de W&V', 'Other income from the P&L', S(L.oi));
      salesIn.forEach(x => add(`Boekresultaat verkoop ${vName(x.vid)} eraf (staat in other income, is geen kas)`, `Book result on sale of ${vName(x.vid)} deducted (in other income, not cash)`, -x.res));
    } else if (k === 'inv') {
      add('Dokkosten', 'Drydock cost', -S(P.dockC)); add('Nieuwbouw en overige vlootinvesteringen', 'Newbuilds and other fleet investments', -S(P.F.capex)); add('Investeringen overige activa', 'Investments in other assets', -S(P.oaC.intang) - S(P.oaC.tang));
    } else if (k === 'divest') salesIn.forEach(x => { add(`Opbrengst verkoop ${vName(x.vid)}`, `Proceeds from sale of ${vName(x.vid)}`, x.opbr); add(`Commissie en kosten verkoop ${vName(x.vid)}`, `Commission and costs on sale of ${vName(x.vid)}`, -x.kost); });
    else if (k === 'debt') { add('Aflossing', 'Repayment', -S(P.F.repay)); add('Nieuwe leningen', 'New loans', S(P.F.loan)); add('Aflossing bij verkoop', 'Repayment on sale', -S(P.afl)); }
    else if (k === 'eq') { add('Dividend', 'Dividend', -S(P.F.div)); add('Overige mutaties eigen vermogen', 'Other changes in equity', S(P.F.eqo)); }
    else if (k === 'fx') add('Koersverschillen uit de W&V (op de kas)', 'FX results from the P&L (on cash)', C('fx'));
    else if (k === 'opening') add(m0 > 0 ? 'Kas eind vorige periode' : 'Cash at bank in de beginbalans', m0 > 0 ? 'Cash at end of previous period' : 'Cash at bank in the opening balance', prev.cash);
    else if (k === 'closing') { add('Cash opening balance', 'Cash opening balance', prev.cash); add('Total Net Cash Flow', 'Total Net Cash Flow', C('net')); add('Exchange rate difference', 'Exchange rate difference', C('fx')); }
    else {
      const T = { cfo: ['ebitda', 'prov', 'wc', 'other'], cfi: ['inv', 'divest'], cff: ['debt', 'eq'], net: ['cfo', 'cfi', 'cff'] }[k] || [];
      T.forEach(x => { const l = (CFL.find(r => r.k === x) || {}).l; add(l, l, C(x)); });
    }
    return out;
  }

  /* ---------- versies ---------- */
  // Kas volgens de administratie (FC1, jan–mrt): de berekende kas plus de herwaardering van de EUR-rekening, die de bank al kent
  // maar die als nagekomen boeking nog niet in de W&V van de ronde staat. Na Actuals opnieuw laden is het verschil 0.
  {
    const b = bal('FC'), P = data.FC.bal;
    for (let m = 0; m <= B.amOf('FC'); m++) P.act[m] = b.bs[m].cash + (B.LEDGER.synced ? 0 : B.LEDGER.late.filter(e => e.k === 'fx' && e.m <= m).reduce((s, e) => s + e.d, 0));
  }
  // Volgend jaar: de beginbalans is de berekende eindbalans van de bron; scheepsboekwaarden zo dat de toewijzing aansluit.
  // Aangeroepen door data.js (nextYear) vóórdat D wordt aangepast; src = de bronversie, D = de kopie.
  function balNext(D, src) {
    const S = bal(src), P = D.bal;
    if (!S || !P) return;
    const close = S.bs[11], dokNew = vid => +((D.afs || {})[vid] || {}).bv || 0; // D.afs is al omgezet naar het nieuwe jaar
    P.open = Object.fromEntries(OPENK.map(k => [k, close[k]]));
    const inN = VES.filter(v => D.fleet[v.id]), vb = {};
    VES.forEach(v => { vb[v.id] = 0; });
    inN.forEach(v => { vb[v.id] = B.vesBv(src, v.id, 11) - dokNew(v.id); });
    // wat in Fleet zit maar bij geen schip hoort (vlootinvesteringen van het jaar): naar de schepen die dit jaar in de vloot kwamen
    const rest = close.fleet - inN.reduce((s, v) => s + vb[v.id] + dokNew(v.id), 0);
    const f0 = (data[src] || {}).fleet0 || {}, nieuw = inN.filter(v => f0[v.id] && f0[v.id][0] > 0), tgt = nieuw.length ? nieuw : inN.slice().sort((a, b) => vb[b.id] - vb[a.id]).slice(0, 1);
    tgt.forEach(v => (vb[v.id] += rest / tgt.length));
    D.vbv = vb;
    // aflossingsschema loopt door, begrensd door de leningstand; nieuwe leningen, investeringen, dividend en standen beginnen leeg
    let left = close.mortgage;
    P.repay = M12.map(m => { const x = Math.max(0, Math.min(+P.repay[m] || 0, left)); left -= x; return x; });
    ['capex', 'loan', 'div', 'eqo'].forEach(k => (P[k] = Z()));
    P.wc = Object.fromEntries(WCK.map(k => [k, nulls()]));
    P.act = nulls();
  }
  // Boekwaarde overige activa 1 januari volgend jaar (vóór nextYear investering en afschrijving leegmaakt)
  function oaNext(D) { Object.values(D.oa || {}).forEach(r => { if (r) r.bv = (+r.bv || 0) + sum((r.cap || []).map(Number)) - sum((r.dep || []).map(Number)); }); }
  // Actualmaanden van een forecast uit de administratie (ACTSRC): beginbalans, scheepsboekwaarden, boekwaarden 1 januari,
  // invoer en standen in de actualmaanden, kas volgens de administratie
  function balSync(D, A, am) {
    if (!A.bal || !A.bal.open) return;
    if (!D.bal || !D.bal.open) D.bal = clone(A.bal);
    const P = D.bal;
    P.open = clone(A.bal.open); D.vbv = clone(A.vbv || {});
    VES.forEach(v => { const a = (A.afs || {})[v.id]; if (!D.afs[v.id]) return; if (a && a.bv != null) D.afs[v.id].bv = a.bv; else delete D.afs[v.id].bv; });
    Object.entries(D.oa || {}).forEach(([id, r]) => { const a = (A.oa || {})[id]; if (r && a) { r.cls = a.cls; r.bv = a.bv; } });
    FLOWK.forEach(k => { P[k] = P[k] || Z(); for (let m = 0; m <= am; m++) P[k][m] = +((A.bal[k] || [])[m]) || 0; });
    P.wc = P.wc || {};
    WCK.forEach(k => { P.wc[k] = P.wc[k] || nulls(); for (let m = 0; m <= am; m++) P.wc[k][m] = ((A.bal.wc || {})[k] || [])[m] ?? null; });
    P.act = P.act || nulls(); for (let m = 0; m <= am; m++) P.act[m] = (A.bal.act || [])[m] ?? null;
    D.sale = D.sale || {};
    Object.entries(D.sale).forEach(([id, x]) => { if (x && x.m <= am && !(A.sale || {})[id]) delete D.sale[id]; });
    Object.entries(A.sale || {}).forEach(([id, x]) => { if (x && x.m <= am) D.sale[id] = clone(x); });
  }
  // Opslag van vóór 5.5 (zonder balans): de boekwinst op Kluut stond met de hand bij other income en komt nu uit de verkoop;
  // eigen versies krijgen de verkopen, scheepsboekwaarden en balansinvoer van de seed waar ze van afstammen (de bron volgen tot
  // FC of BU: een forecast uit het Budget krijgt de verkoop van het Budget); zonder bron die van hun soort. Een forecast uit het
  // Budget houdt zo de beginbalans en boekwaarden van het Budget en zijn W&V blijft gelijk aan 5.4; actuals opnieuw laden (syncAct)
  // zet de actualmaanden daarna op de administratie, zoals bij een nieuwe forecast uit het Budget.
  // o: { old (opgeslagen zonder bal), seedOa (de overige activa van de seed vóór het laden), synced }
  const OLDOI = { FC: [8, 160000], BU: [11, 420000] };
  function seedOf(id) {
    const seen = new Set();
    let v = B.ver(id);
    while (v && v.id !== 'FC' && v.id !== 'BU' && v.from && !seen.has(v.id)) { seen.add(v.id); v = B.ver(v.from); }
    return v && (v.id === 'FC' || v.id === 'BU') ? v.id : B.ver(id).kind === 'bu' ? 'BU' : 'FC';
  }
  // Een budget voor een volgend jaar (uit een gecombineerde ronde) krijgt de beginbalans uit zijn bronforecast, zoals bij het aanmaken.
  // 5.4 nam bij 'volgend jaar' de verkoopwinst van de Kluut (toen other income in de seedmaand) mee naar dat jaar; in 5.5 is dat een
  // verkoop in het jaar ervoor, dus dat bedrag in die maand vervalt, zoals in een nieuw budget voor het volgende jaar.
  function balMigrate(id, o = {}) {
    const D = data[id], v = B.ver(id);
    if (!D || !v || v.kind === 'ac') return;
    const sk = seedOf(id), S = data[sk], y0 = (v.jaar || 2027) === 2027, src = !y0 && hasBal(v.from) ? data[v.from] : null;
    Object.entries(D.oa || {}).forEach(([oid, r]) => {
      if (!r || r.cls) return;
      const s = src ? (src.oa || {})[oid] : (o.seedOa || {})[oid] || (S.oa || {})[oid], n = a => sum((a || []).map(x => +x || 0));
      r.cls = s && s.cls ? s.cls : 'tang';
      r.bv = !s ? 0 : src ? (+s.bv || 0) + n(s.cap) - n(s.dep) : +s.bv || 0;
    });
    if (o.old || !D.bal) {
      if (y0 && !Object.keys(D.sale || {}).length && id !== 'FC' && id !== 'BU') {
        D.sale = clone(S.sale); D.vbv = clone(S.vbv); D.fleet0 = clone(S.fleet0);
        Object.values(D.sale).forEach(x => { if (x) D.fleet[x.vid] = B.fleetFor(id, x.vid, x.m); });
      }
      const [mo, x] = OLDOI[sk] || [];
      if (y0 && Object.values(D.sale || {}).some(s => s.m === mo) && D.top && D.top.oi && D.top.oi[mo] === x) D.top.oi[mo] = 0;
      if (!y0 && x != null && D.top && D.top.oi && D.top.oi[mo] === x) D.top.oi[mo] = 0;
      if (!D.bal || !D.bal.open) { if (src) { D.bal = clone(src.bal); balNext(D, v.from); } else D.bal = clone(S.bal); }
    }
    // nagekomen boekingen al geladen in een oude opslag: de standen kennen de tegenboeking niet; de administratie volgt dan de berekening
    if (o.old && o.synced && v.kind === 'fc') { const b = bal(id); for (let m = 0; m <= v.am; m++) D.bal.act[m] = b.bs[m].cash; }
  }

  Object.assign(B, { BSL, CFL, WCK, FLOWK, OPENK, hasBal, bal, balScope, balFresh, balReset, lowFree, balClose, wcProposal, balWhy, balNext, oaNext, balSync, balMigrate, balTotals: totals });
})();
