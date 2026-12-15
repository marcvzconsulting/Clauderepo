/* Budgettool-prototype: scherm Balans & kasstroom (#bal) met de invoerkaarten, de overzichten Balance Sheet en cash flow
   statement en de liquiditeitsgrafiek (versie 5.5). Breidt window.APP uit; de rekenkern staat in balans.js (window.BT).
   De overzichten en de grafiek gebruikt ook het rapport Balans & kasstroom. Alle bedragen zijn fictief. */
(() => {
  const A = window.APP, B = A.B, { H, raw, esc, L, tr, F, S, V, ACT, CHGH, M12, MND, sum, cls, parse, I } = A;
  const isNum = x => x != null && x !== '' && Number.isFinite(+x);
  I.add({
    'Nieuwbouw en overige vlootinvesteringen': 'Newbuilds and other fleet investments', Aflossing: 'Repayment', 'Nieuwe leningen': 'New loans',
    'Overige mutaties eigen vermogen': 'Other changes in equity', 'Niet vrij beschikbare kas': 'Restricted cash', 'Aflossing bij verkoop': 'Repayment on sale',
    'Investeringen overige activa': 'Investments in other assets', 'Netto resultaat': 'Net result', 'Komt uit Afschrijvingen & activa': 'Comes from Depreciation & assets',
    'Verkoop toegevoegd': 'Sale added', 'Verkoop verwijderd': 'Sale deleted', Verkoopmaand: 'Month of sale', Opbrengst: 'Proceeds', 'Commissie en kosten': 'Commission and costs',
    'Minimale liquiditeit': 'Minimum liquidity', 'Uit de W&V': 'From the P&L', 'Uit kaart 1 Verkoop van schepen': 'From card 1 Sale of vessels',
    'Stand eind maand; jaarkolom = december': 'Balance at month end; year column = December', 'Positief bedrag; vermindert Mortgage loans': 'Positive amount; reduces Mortgage loans',
    'Positief = uitkering': 'Positive = distribution', 'Positief = kas in, bijvoorbeeld een kapitaalstorting': 'Positive = cash in, for example a capital contribution',
    'Stand eind maand: onderpand en andere kas die niet vrij beschikbaar is; jaarkolom = december': 'Balance at month end: collateral and other cash that is not freely available; year column = December',
    'Stand eind maand: buffer die je vrij wilt houden; jaarkolom = december': 'Balance at month end: buffer you want to keep free; year column = December',
    'Gaat naar Fleet en de kasstroom': 'Goes to Fleet and the cash flow', 'dokkosten + vloot + overige activa': 'drydock cost + fleet + other assets',
    'Kas − niet vrij beschikbare kas': 'Cash − restricted cash', 'Free Cash excl. − contingency reserve': 'Free Cash excl. − contingency reserve'
  });
  const vName = vid => (A.ves(vid) || {}).naam || vid;
  const yr = ver => (B.ver(ver) || {}).jaar || 2027;
  const QM = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]];
  const fk = x => (x == null || !Number.isFinite(x) ? '–' : Math.abs(x) < 500 ? '0' : F.k(x));
  const MLNU = () => L('mln USD', 'USD m');
  const refocus = sel => { const el = document.querySelector('#view ' + sel); if (el) el.focus(); };
  const BSLAB = k => (B.BSL.find(r => r.k === k) || {}).l || k;

  /* ---------- overzichten ---------- */
  // Kolommen van een periode-indeling: M = maanden, Q = kwartalen, Y = alleen het jaar
  function cols(per, am) {
    if (per === 'M') return M12.map(m => ({ key: String(m), l: MND[m], ms: [m], act: m <= am }));
    if (per === 'Q') return QM.map((q, i) => ({ key: 'q' + i, l: 'Q' + (i + 1), ms: q, act: q[2] <= am }));
    return [];
  }
  const sub = (act, ver) => (act ? 'actual' : B.isBu(ver) ? 'budget' : B.isAc(ver) ? 'actual' : 'forecast');
  // Balance Sheet (sheet 'bs') of cash flow statement ('cf') van een versie tegenover cmp, per 'Y' | 'Q' | 'M'.
  // Balans: stand 31-12 vorig jaar, stand eind periode, vergelijking op 31-12 en Δ. Kasstroom: perioden (som), jaar, vergelijking jaar en Δ.
  // Elke waardecel heeft data-bx="<sheet>:<regel>:<maand | q0–q3 | y | o (begin) | c (vergelijking) | d (Δ)>".
  function balTable(ver, cmp, sheet, per) {
    const b = B.bal(ver), y = yr(ver), bc = cmp && B.hasBal(cmp) ? B.bal(cmp) : null;
    const bx = (k, key) => raw(` data-bx="${esc(`${sheet}:${k}:${key}`)}"`);
    if (sheet === 'bs') {
      // zonder maandbalans (Actual 2026): alleen de eindbalans; de vergelijking is de stand op dezelfde datum
      const close = b ? b.bs[11] : B.balClose(ver);
      if (!close) return H`<p class="note">${L('Geen balans in deze versie.', 'No balance sheet in this version.')}</p>`;
      const cs = b ? cols(per, b.am) : [], showY = !b || per === 'Y';
      const cv = !cmp ? null : !b ? (bc ? B.balTotals({ ...bc.open }) : B.balClose(cmp)) : B.balClose(cmp);
      const cvL = !cmp ? '' : `${B.short(cmp)} 31-12-${!b && bc ? yr(cmp) - 1 : yr(cmp)}`;
      const n = 1 + (b ? 1 : 0) + cs.length + (showY ? 1 : 0) + (cmp ? 2 : 0);
      const head = H`<thead><tr><th class="tl" scope="col">${L('k USD', 'USD k')}</th>${b ? H`<th scope="col">31-12-${y - 1}<small>${L('begin', 'opening')}</small></th>` : ''}${cs.map(c => H`<th scope="col" class="${c.act ? 'act' : ''}">${c.l}<small>${sub(c.act, ver)}</small></th>`)}${showY ? H`<th scope="col">31-12-${y}<small>${B.short(ver)}</small></th>` : ''}${cmp ? H`<th scope="col" class="pv">${cvL}</th><th scope="col">Δ</th>` : ''}</tr></thead>`;
      const rows = B.BSL.map(r => {
        if (r.t === 'g') return H`<tr class="g"><th class="tl" colspan="${n}" scope="rowgroup">${r.l}</th></tr>`;
        const val = m => (b ? b.bs[m][r.k] : close[r.k]), end = close[r.k], c = cv ? cv[r.k] : null, d = c == null ? null : end - c;
        const rc = r.t === 'chk' ? 'chk' : r.big ? 'tot2' : r.t === 'tot' ? 'tot' : '';
        return H`<tr class="${rc}"><th class="tl" scope="row">${r.l}</th>${b ? H`<td${bx(r.k, 'o')}>${fk(b.open[r.k])}</td>` : ''}${cs.map(cl => H`<td class="${cl.act ? 'act' : ''}"${bx(r.k, cl.key)}>${fk(val(cl.ms[cl.ms.length - 1]))}</td>`)}${showY ? H`<td${bx(r.k, 'y')}>${fk(end)}</td>` : ''}${cmp ? H`<td class="pv"${bx(r.k, 'c')}>${fk(c)}</td><td${bx(r.k, 'd')}>${d == null ? '–' : r.t === 'chk' ? fk(d) : F.dk(d)}</td>` : ''}</tr>`;
      });
      return H`<table class="balt" data-sheet="${sheet}" data-bver="${ver}" data-bcmp="${cmp || ''}">${head}<tbody>${rows}</tbody></table>`;
    }
    if (!b) return H`<p class="note">${L('Geen kasstroom in deze versie.', 'No cash flow in this version.')}</p>`;
    const cs = cols(per, b.am);
    const agg = (bb, r, ms) => (r.k === 'opening' ? bb.cf[ms[0]].opening : r.k === 'closing' ? bb.cf[ms[ms.length - 1]].closing : sum(bb.cf.map(c => c[r.k]), ms));
    const head = H`<thead><tr><th class="tl" scope="col">${L('k USD', 'USD k')}</th>${cs.map(c => H`<th scope="col" class="${c.act ? 'act' : ''}">${c.l}<small>${sub(c.act, ver)}</small></th>`)}<th scope="col">${B.short(ver)}<small>${L('jaar', 'year')} ${y}</small></th>${cmp ? H`<th scope="col" class="pv">${B.short(cmp)}<small>${L('jaar', 'year')}</small></th><th scope="col">Δ</th>` : ''}</tr></thead>`;
    const rows = B.CFL.map(r => {
      const fy = agg(b, r, M12), c = bc ? agg(bc, r, M12) : null, d = c == null ? null : fy - c;
      const rc = r.big ? 'tot2' : r.t === 'tot' ? 'tot' : '';
      return H`<tr class="${rc}"><th class="tl" scope="row">${r.l}</th>${cs.map(cl => H`<td class="${cl.act ? 'act' : ''}"${bx(r.k, cl.key)}>${fk(agg(b, r, cl.ms))}</td>`)}<td${bx(r.k, 'y')}><b>${fk(fy)}</b></td>${cmp ? H`<td class="pv"${bx(r.k, 'c')}>${fk(c)}</td><td class="${d == null || r.stand ? '' : cls(d, 500)}"${bx(r.k, 'd')}>${d == null ? '–' : F.dk(d)}</td>` : ''}</tr>`;
    });
    return H`<table class="balt" data-sheet="${sheet}" data-bver="${ver}" data-bcmp="${cmp || ''}">${head}<tbody>${rows}</tbody></table>`;
  }
  const perSeg = () => H`<div class="seg" role="group" aria-label="${L('Periode', 'Period')}">${[['Y', 'Jaar', 'Year'], ['Q', 'Kwartalen', 'Quarters'], ['M', 'Maanden', 'Months']].map(([k, nl, en]) => H`<button type="button" data-act="balper" data-v="${k}" aria-pressed="${(S.balPer || 'Q') === k}">${L(nl, en)}</button>`)}</div>`;
  ACT.balper = el => { S.balPer = el.dataset.v; A.render(true); refocus(`[data-act="balper"][data-v="${el.dataset.v}"]`); };
  function overviews(ver, cmp) {
    const b = B.bal(ver), am = b ? b.am : -1, p = S.balPer || 'Q';
    const note = am >= 0 && am < 11 ? L(` · ${am === 0 ? 'januari' : `januari t/m ${A.MLONG.nl[am]}`} actual`, ` · ${am === 0 ? 'January' : `January to ${A.MLONG.en[am]}`} actual`) : '';
    return H`<section class="card"><div class="figbar"><div><h2>Balance Sheet${A.info ? A.info('bal-bs') : ''}</h2><p class="sub">${L(`Duizenden USD, stand eind periode${note}. De check-regel is activa min passiva en hoort 0 te zijn.`, `Thousands of USD, balance at period end${note}. The check line is assets minus liabilities and should be 0.`)}</p></div><div class="acts">${perSeg()}</div></div><div class="scroll">${balTable(ver, cmp, 'bs', p)}</div></section>
      <section class="card"><div class="figbar"><div><h2>Consolidated cash flow statement${A.info ? A.info('bal-cf') : ''}</h2><p class="sub">${L(`Duizenden USD, indirecte methode: van EBITDA naar de mutatie van de kas${note}.`, `Thousands of USD, indirect method: from EBITDA to the change in cash${note}.`)}</p></div><div class="acts">${perSeg()}</div></div><div class="scroll">${balTable(ver, cmp, 'cf', p)}</div></section>`;
  }

  /* ---------- liquiditeit ---------- */
  function nice(lo, hi, n = 4) {
    const span = hi - lo || 1, rw = span / n, p = 10 ** Math.floor(Math.log10(rw)), st = [1, 2, 2.5, 5, 10].map(f => f * p).find(s => s >= rw);
    return { lo: Math.floor(lo / st) * st, hi: Math.ceil(hi / st) * st, st };
  }
  // Liquiditeit per maand: lijnen Total Cash en Free Cash excl. Contingency Reserve, vlak Free Cash incl., rode stippellijn Min Liquidity;
  // dunne grijze lijn: Total Cash van de vergelijkingsversie. Met tabelweergave (A.figure).
  function liqFigure(ver, cmp) {
    const b = B.bal(ver);
    if (!b) return '';
    const lq = b.liq, mn = lq[0].min, bc = cmp && B.hasBal(cmp) ? B.bal(cmp) : null, am = b.am;
    const low = lq.reduce((a, x, m) => (x.free < a.v ? { v: x.free, m } : a), { v: Infinity, m: 0 }), below = lq.filter(x => x.free < x.min).length;
    const chartFn = w => {
      const h = 260, pl = 44, pr = 14, pt = 16, pb = 30, pw = w - pl - pr, ph = h - pt - pb;
      const all = lq.flatMap(x => [x.cash, x.free, x.freeInc]).concat(mn, bc ? bc.liq.map(x => x.cash) : []);
      const sc = nice(Math.min(0, ...all), Math.max(...all) * 1.05);
      const x = m => pl + pw * (m + 0.5) / 12, y = v => pt + ph - ((v - sc.lo) / (sc.hi - sc.lo)) * ph, y0 = y(Math.max(sc.lo, 0));
      const pts = a => a.map((v, m) => `${x(m).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      let s = `<svg class="ch" width="${w}" height="${h}" role="img" aria-label="${esc(L(`Liquiditeit per maand, ${B.vn(ver)}`, `Liquidity by month, ${B.vn(ver)}`))}">`;
      for (let t = sc.lo; t <= sc.hi + 1e-6; t += sc.st) s += `<line class="grid" x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}"/><text x="${pl - 8}" y="${y(t) + 4}" text-anchor="end">${esc(F.n(t / 1e6, 0))}</text>`;
      if (am >= 0 && am < 11) { const xs = (x(am) + x(am + 1)) / 2; s += `<line x1="${xs}" x2="${xs}" y1="${pt}" y2="${pt + ph}" style="stroke:var(--muted);stroke-width:1;stroke-dasharray:2 3"/><text x="${xs - 6}" y="${pt + 10}" text-anchor="end">actual</text><text x="${xs + 6}" y="${pt + 10}">${B.isBu(ver) ? 'budget' : 'forecast'}</text>`; }
      const fi = lq.map(q => q.freeInc);
      s += `<polygon points="${pts(fi)} ${x(11).toFixed(1)},${y0.toFixed(1)} ${x(0).toFixed(1)},${y0.toFixed(1)}" style="fill:var(--blue-soft);stroke:none"/>`;
      s += `<line class="axis" x1="${pl}" x2="${w - pr}" y1="${y0}" y2="${y0}"/>`;
      if (bc) s += `<polyline points="${pts(bc.liq.map(q => q.cash))}" fill="none" style="stroke:var(--py);stroke-width:1.5"/>`;
      s += `<line x1="${pl}" x2="${w - pr}" y1="${y(mn)}" y2="${y(mn)}" style="stroke:var(--bad);stroke-width:1.5;stroke-dasharray:5 4"/><text x="${w - pr}" y="${y(mn) - 6}" text-anchor="end" style="fill:var(--bad)">Min Liquidity</text>`;
      [['cash', 'var(--ink)'], ['free', 'var(--blue)']].forEach(([k, c]) => {
        const a = lq.map(q => q[k]);
        s += `<polyline points="${pts(a)}" fill="none" style="stroke:${c};stroke-width:2"/>`;
        a.forEach((v, m) => (s += `<circle cx="${x(m)}" cy="${y(v)}" r="4" style="fill:${c};stroke:var(--card);stroke-width:2"/>`));
      });
      const step = pw / 12 < 34 ? 2 : 1;
      M12.forEach(m => {
        if (m % step === 0) s += `<text x="${x(m)}" y="${h - 10}" text-anchor="middle">${esc(MND[m])}</text>`;
        const q = lq[m], tip = `${MND[m]} ${yr(ver)}${m <= am ? ' (actual)' : ''}\nTotal Cash ${F.n(q.cash)}\nFree Cash excl. Contingency Reserve ${F.n(q.free)}\nFree Cash incl. Contingency Reserve ${F.n(q.freeInc)}\nMin Liquidity ${F.n(q.min)}${bc ? `\nTotal Cash ${B.short(cmp)} ${F.n(bc.liq[m].cash)}` : ''}`;
        s += `<rect x="${x(m) - pw / 24}" y="${pt}" width="${pw / 12}" height="${ph}" style="fill:transparent" data-tip="${esc(tip)}"/>`;
      });
      return s + '</svg>';
    };
    const TR = [['cash', 'Total Cash'], ['restr', L('Niet vrij beschikbare kas', 'Restricted cash')], ['free', 'Free Cash excl. Contingency Reserve'], ['cont', 'Contingency reserve'], ['freeInc', 'Free Cash incl. Contingency Reserve'], ['min', 'Min Liquidity']];
    const tbl = H`<table class="balt"><thead><tr><th class="tl">${L('k USD', 'USD k')}</th>${M12.map(m => H`<th class="${m <= am ? 'act' : ''}">${MND[m]}</th>`)}</tr></thead><tbody>${TR.map(([k, l]) => H`<tr class="${k === 'free' ? 'tot' : ''}"><th class="tl" scope="row">${l}</th>${M12.map(m => H`<td class="${m <= am ? 'act' : ''}">${fk(lq[m][k])}</td>`)}</tr>`)}</tbody></table>`;
    const title = below ? L(`Free Cash excl. Contingency Reserve zakt in ${below} ${below === 1 ? 'maand' : 'maanden'} onder het minimum; laagste stand ${F.m(low.v)} in ${MND[low.m]}`, `Free Cash excl. Contingency Reserve falls below the minimum in ${below} ${below === 1 ? 'month' : 'months'}; lowest balance ${F.m(low.v)} in ${MND[low.m]}`)
      : L(`De vrije kas blijft elke maand boven het minimum; laagste stand ${F.m(low.v)} in ${MND[low.m]}`, `Free cash stays above the minimum every month; lowest balance ${F.m(low.v)} in ${MND[low.m]}`);
    const lg = H`<div class="liqlg" aria-hidden="true"><span><i style="border-color:var(--ink)"></i>Total Cash</span><span><i style="border-color:var(--blue)"></i>Free Cash excl. Contingency Reserve</span><span><i class="area"></i>Free Cash incl. Contingency Reserve</span><span><i class="dash"></i>Min Liquidity</span>${bc ? H`<span><i style="border-color:var(--py)"></i>Total Cash ${B.short(cmp)}</span>` : ''}</div>`;
    return A.figure('liq', H`${title}${A.info ? A.info('bal-liq') : ''}`, L(`Mln USD per maand, ${B.vn(ver)}. Het minimum (${F.m(mn)}) geldt voor Free Cash excl. Contingency Reserve.`, `USD m by month, ${B.vn(ver)}. The minimum (${F.m(mn)}) applies to Free Cash excl. Contingency Reserve.`), H`${lg}${A.chart(chartFn)}`, tbl);
  }

  /* ---------- invoer per maand (kaarten 2–6, één raster) ---------- */
  // Waarden per raster-regel: invoer (FLOWK), standen werkkapitaal (wc_<k>, met ovr = ingevuld in een open maand) en berekende regels.
  // Balansstanden (ook niet vrij beschikbare kas en contingency reserve, BALROW st) hebben in de jaarkolom de stand van december.
  function gridData(ver) {
    const b = B.bal(ver);
    if (!b) return null;
    const P = B.data[ver].bal, o = { fy: {}, ovr: {} }, put = (k, a, st) => { o[k] = a; o.fy[k] = st ? a[11] : sum(a); };
    B.FLOWK.forEach(k => put(k, M12.map(m => +((P[k] || [])[m]) || 0), (A.BALROW[k] || {}).st));
    B.WCK.forEach(k => { put('wc_' + k, b.wc[k].v.slice(), 1); o.ovr['wc_' + k] = M12.map(m => m > b.am && isNum(((P.wc || {})[k] || [])[m])); });
    const pp = b.parts;
    put('dock', pp.dockC.slice()); put('oacap', M12.map(m => pp.oaC.intang[m] + pp.oaC.tang[m])); put('inv', M12.map(m => -b.cf[m].inv));
    put('afl', pp.afl.slice()); put('mort', b.bs.map(x => x.mortgage), 1);
    put('nr', b.pl.nr.slice()); put('eq', b.bs.map(x => x.equity), 1);
    ['cash', 'free', 'freeInc'].forEach(k => put(k, b.liq.map(x => x[k]), 1));
    o.b = b;
    return o;
  }
  function gridRows(ver, c, cp, ed) {
    const b = c.b, am = b.am, P = B.data[ver].bal;
    const gh = (n, nl, en, note, extra) => ({ gc: 'gx', gt: `${n} · ${L(nl, en)}`, gh: H`<span class="gxi"><b>${n} · ${L(nl, en)}</b>${note ? H`<span class="note">${note}</span>` : ''}${extra || ''}</span>` });
    const ro = (k, l, o = {}) => ({ k, id: 'ro:' + k, l, u: 'USD', cmp: cp, ...o });
    const inp = (k, o = {}) => ({ ...A.BALROW[k], in: 1, spread: 1, cmp: cp, ...o });
    const dockTxt = m => { const ds = B.docks(ver).filter(r => +r.c[m]); return ds.length ? ds.map(r => `${vName(r.vid)} ${F.n(+r.c[m])}`).join(' + ') : L('geen dokkosten in deze maand', 'no drydock costs this month'); };
    const oaTxt = m => { const xs = B.oas(ver).filter(x => +((x.cap || [])[m])); return xs.length ? xs.map(x => `${tr(x.naam)} ${F.n(+x.cap[m])}`).join(' + ') : L('geen investeringen in deze maand', 'no investments this month'); };
    const wcRow = k => {
      const w = b.wc[k], tt = k === 'trrec' || k === 'trpay';
      const f = w.dec ? L('December ingevuld', 'December entered') : tt ? L(`Voorstel december ${F.n(w.prop)} = ${F.n(w.ratio, 2)} × netto-omzet okt–dec`, `Proposal December ${F.n(w.prop)} = ${F.n(w.ratio, 2)} × net revenue Oct–Dec`) : L(`Voorstel december = laatst bekende stand ${F.n(w.prop)}`, `Proposal December = last known balance ${F.n(w.prop)}`);
      const fx = m => {
        if (m <= am) return L('stand volgens de administratie', 'balance per the accounts');
        if (m === 11 && !w.dec) return tt ? L(`voorstel: stand ${b.am >= 0 ? MND[b.am] : 'beginbalans'} ${F.n(w.base)} ÷ netto-omzet ${b.am >= 0 ? 'drie maanden t/m ' + MND[b.am] : 'okt–dec vorig jaar'} ${F.n(w.nr3)} × netto-omzet okt–dec ${F.n(w.nrQ4)} = ${F.n(w.prop)}`, `proposal: balance ${b.am >= 0 ? MND[b.am] : 'opening'} ${F.n(w.base)} ÷ net revenue ${b.am >= 0 ? 'three months to ' + MND[b.am] : 'Oct–Dec last year'} ${F.n(w.nr3)} × net revenue Oct–Dec ${F.n(w.nrQ4)} = ${F.n(w.prop)}`) : L(`voorstel: de laatst bekende stand ${F.n(w.prop)}`, `proposal: the last known balance ${F.n(w.prop)}`);
        return L('lineair tussen de vaste punten (laatste actualmaand of beginbalans, ingevulde maanden en december)', 'linear between the fixed points (last actual month or opening balance, entered months and December)');
      };
      const vc = m => B.balFresh(() => { const a = P.wc[k], x = a[m]; a[m] = null; try { return B.bal(ver).wc[k].v[m]; } finally { a[m] = x; } });
      return { ...A.BALROW['wc:' + k], k: 'wc_' + k, id: 'wc:' + k, ov: 1, ovNull: 1, p: ['bal', 'wc', k], cmp: cp, f, fx, vc };
    };
    const minH = ed ? H`<label class="bvin">${L('Minimale liquiditeit (USD)', 'Minimum liquidity (USD)')}<input type="text" class="num" inputmode="decimal" autocomplete="off" data-chg="balmin" value="${F.n(+P.min || 0)}" aria-label="${L('Minimale liquiditeit voor Free Cash excl. Contingency Reserve (USD)', 'Minimum liquidity for Free Cash excl. Contingency Reserve (USD)')}"></label>`
      : H`<span class="note">${L('Minimale liquiditeit', 'Minimum liquidity')} ${F.n(+P.min || 0)}</span>`;
    return [
      gh(2, 'Investeringen', 'Investments', L('Dokkosten en overige activa komen uit hun eigen scherm.', 'Drydock cost and other assets come from their own screen.')),
      ro('dock', 'Dokkosten', { go: 'dokken', gov: '', f: 'Komt uit Dokkingen', fx: dockTxt }),
      inp('capex', { f: 'Gaat naar Fleet en de kasstroom' }),
      ro('oacap', 'Investeringen overige activa', { go: 'afs', gov: '', f: 'Komt uit Afschrijvingen & activa', fx: oaTxt }),
      ro('inv', 'Investeringen totaal', { t: 1, f: 'dokkosten + vloot + overige activa' }),
      gh(3, 'Financiering', 'Financing', L('Aflossing als positief bedrag. De aflossing bij een verkoop komt uit kaart 1.', 'Repayment as a positive amount. The repayment on a sale comes from card 1.')),
      inp('repay', { f: 'Positief bedrag; vermindert Mortgage loans' }),
      inp('loan'),
      ro('afl', 'Aflossing bij verkoop', { f: 'Uit kaart 1 Verkoop van schepen', fx: m => { const s = b.sales.filter(x => x.m === m && x.afl); return s.length ? s.map(x => `${vName(x.vid)} ${F.n(x.afl)}`).join(' + ') : L('geen verkoop met aflossing in deze maand', 'no sale with repayment this month'); } }),
      ro('mort', 'Mortgage loans', { lit: 1, b: 1, f: 'Stand eind maand; jaarkolom = december', fx: m => L(`stand vorige maand − aflossing + nieuwe leningen − aflossing bij verkoop = ${F.n(b.bs[m].mortgage)}`, `previous month − repayment + new loans − repayment on sale = ${F.n(b.bs[m].mortgage)}`) }),
      gh(4, 'Werkkapitaal en voorzieningen', 'Working capital and provisions', L('Stand eind maand. Vul de standen in die je wilt vastleggen; daartussen loopt de stand lineair. Leeg = berekend (grijs); is december leeg, dan geldt het voorstel.', 'Balance at month end. Enter the balances you want to fix; in between the balance runs linearly. Empty = calculated (grey); if December is empty, the proposal applies.')),
      ...B.WCK.map(wcRow),
      gh(5, 'Eigen vermogen', 'Equity', L('Het netto resultaat komt uit de W&V.', 'The net result comes from the P&L.')),
      ro('nr', 'Netto resultaat', { f: 'Uit de W&V', fav: 1, fx: m => L(`netto resultaat ${MND[m]} uit de W&V`, `net result ${MND[m]} from the P&L`) }),
      inp('div', { f: 'Positief = uitkering' }),
      inp('eqo', { f: 'Positief = kas in, bijvoorbeeld een kapitaalstorting' }),
      ro('eq', "Shareholders' equity", { lit: 1, b: 1, f: 'Stand eind maand; jaarkolom = december', fx: m => L(`stand vorige maand + netto resultaat − dividend + overige mutaties = ${F.n(b.bs[m].equity)}`, `previous month + net result − dividend + other changes = ${F.n(b.bs[m].equity)}`) }),
      gh(6, 'Liquiditeit', 'Liquidity', L('De grafiek staat onder dit raster.', 'The chart is below this grid.'), minH),
      inp('restr', { spread: 0, f: 'Stand eind maand: onderpand en andere kas die niet vrij beschikbaar is; jaarkolom = december' }),
      inp('cont', { spread: 0, f: 'Stand eind maand: buffer die je vrij wilt houden; jaarkolom = december' }),
      ro('cash', 'Total Cash', { lit: 1, b: 1, fav: 1, f: 'Stand eind maand; jaarkolom = december', fx: m => L(`Cash at bank eind ${MND[m]} uit de kasstroom`, `Cash at bank at the end of ${MND[m]} from the cash flow`) }),
      ro('free', 'Free Cash excl. Contingency Reserve', { lit: 1, t: 1, fav: 1, f: 'Kas − niet vrij beschikbare kas', fx: m => `${F.n(b.liq[m].cash)} − ${F.n(b.liq[m].restr)} = ${F.n(b.liq[m].free)}` }),
      ro('freeInc', 'Free Cash incl. Contingency Reserve', { lit: 1, fav: 1, f: 'Free Cash excl. − contingency reserve', fx: m => `${F.n(b.liq[m].free)} − ${F.n(b.liq[m].cont)} = ${F.n(b.liq[m].freeInc)}` })
    ];
  }

  /* ---------- kaart 1: verkoop van schepen ---------- */
  const fleetAfter = (ver, vid, skip, m) => { const ms = B.sales(ver).filter(s => s.vid === vid && s.id !== skip).map(s => s.m); if (m != null) ms.push(m); return B.fleetFor(ver, vid, ms.length ? Math.min(...ms) : null); };
  function saleCard(ver, cmp, b, ed) {
    const am = b.am, sl = b.sales, sc = cmp && B.data[cmp] ? B.sales(cmp) : [], cm = Object.fromEntries(sc.map(x => [x.id, x])), only = sc.filter(x => !sl.some(y => y.id === x.id));
    const f0 = B.data[ver].fleet0 || {};
    const num = (x, f, lab) => H`<input type="text" class="num" inputmode="decimal" autocomplete="off" data-chg="salef" data-id="${x.id}" data-f="${f}" value="${F.n(x[f])}" aria-label="${vName(x.vid)}: ${lab}">`;
    const rows = sl.map(x => {
      const e = ed && x.m > am, c = cm[x.id], st = (f0[x.vid] || [0])[0];
      const mo = M12.filter(m => m > am && m >= st);
      return H`<tr><th class="tl" scope="row">${vName(x.vid)} ${x.src === ver ? (B.isAc(ver) ? '' : H`<span class="pill blue">${L(`nieuw in ${B.vn(ver)}`, `new in ${B.vn(ver)}`)}</span>`) : H`<span class="pill">${L(`uit ${B.vn(x.src)}`, `from ${B.vn(x.src)}`)}</span>`}</th>
        <td class="tl">${e ? H`<select data-chg="salef" data-id="${x.id}" data-f="m" aria-label="${vName(x.vid)}: ${L('verkoopmaand', 'month of sale')}">${mo.map(m => H`<option value="${m}" ${m === x.m ? raw('selected') : ''}>${A.MLONG[I.lang][m]}</option>`)}</select>` : A.MLONG[I.lang][x.m]}</td>
        <td>${e ? num(x, 'opbr', L('opbrengst', 'proceeds')) : F.n(x.opbr)}</td><td>${e ? num(x, 'kost', L('commissie en kosten', 'commission and costs')) : F.n(x.kost)}</td><td>${e ? num(x, 'afl', L('aflossing lening', 'loan repayment')) : F.n(x.afl)}</td>
        <td data-tip="${L(`scheepsboekwaarde 1 jan − scheepsafschrijving t/m ${MND[x.m]} + dokboekwaarde op dat moment`, `vessel book value 1 Jan − vessel depreciation to ${MND[x.m]} + drydock book value at that time`)}">${F.n(x.bv)}</td><td class="${cls(x.res, 0.5)}"><b>${F.n(x.res)}</b></td>
        <td class="tl note">${c ? L(`${MND[c.m]} · resultaat ${F.n(c.res)}`, `${MND[c.m]} · result ${F.n(c.res)}`) : L(`niet in ${B.short(cmp)}`, `not in ${B.short(cmp)}`)}</td>
        <td class="tl">${e && x.src === ver ? H`<button class="btn sm" data-act="saledel" data-id="${x.id}">${L('Verwijderen', 'Delete')}</button>` : ''}</td></tr>`;
    });
    const t = k => sl.reduce((s, x) => s + x[k], 0);
    return H`<section class="card"><div class="figbar"><div><h2>1 · ${L('Verkoop van schepen', 'Sale of vessels')}${A.info ? A.info('bal-sale') : ''}</h2><p class="sub">${L('De verkoopmaand is de laatste maand in de vloot: daarna stoppen trading result, dagen en afschrijving. Het boekresultaat gaat naar other income in de W&V; de opbrengst min kosten naar de kasstroom.', 'The month of sale is the last month in the fleet: trading result, days and depreciation stop after it. The book result goes to other income in the P&L; proceeds minus costs go to the cash flow.')}</p></div>${ed ? H`<div class="acts"><button class="btn sm pri" data-act="saleadd">${L('+ Verkoop toevoegen', '+ Add sale')}</button></div>` : ''}</div>
      ${sl.length ? H`<div class="scroll"><table class="salet"><thead><tr><th class="tl">${L('Schip', 'Vessel')}</th><th class="tl">${L('Verkoopmaand', 'Month of sale')}</th><th>${L('Opbrengst', 'Proceeds')}</th><th>${L('Commissie en kosten', 'Commission and costs')}</th><th>${L('Aflossing lening', 'Loan repayment')}</th><th>${L('Boekwaarde', 'Book value')}</th><th>${L('Boekresultaat', 'Book result')}</th><th class="tl">${B.short(cmp)}</th><th></th></tr></thead>
        <tbody>${rows}${sl.length > 1 ? H`<tr class="tot"><th class="tl">${L('Totaal', 'Total')}</th><td></td><td>${F.n(t('opbr'))}</td><td>${F.n(t('kost'))}</td><td>${F.n(t('afl'))}</td><td>${F.n(t('bv'))}</td><td>${F.n(t('res'))}</td><td></td><td></td></tr>` : ''}</tbody></table></div>`
      : H`<p class="note">${L('Geen verkopen in deze versie.', 'No sales in this version.')}</p>`}
      ${only.length ? H`<p class="note" style="margin-top:8px">${L(`Alleen in ${B.vn(cmp)}: `, `Only in ${B.vn(cmp)}: `)}${only.map(x => `${vName(x.vid)} (${MND[x.m]})`).join(' · ')}</p>` : ''}</section>`;
  }
  ACT.saleadd = async () => {
    if (!A.canEdit('bal')) { A.toast(A.lockMsg('bal')); return; }
    const ver = S.ver, am = B.amOf(ver), D = B.data[ver], open = M12.filter(m => m > am);
    const vs = A.VES.filter(v => D.fleet[v.id] && !B.sales(ver).some(x => x.vid === v.id));
    if (!open.length || !vs.length) { A.toast(L('Geen open maanden of geen schip om te verkopen', 'No open months or no vessel to sell')); return; }
    const fd = await A.ask(L('Verkoop toevoegen', 'Add sale'), H`<p class="note">${L(`De verkoop komt in ${B.vn(ver)}. De verkoopmaand wordt de laatste maand in de vloot; boekwaarde en boekresultaat rekent de tool uit.`, `The sale goes into ${B.vn(ver)}. The month of sale becomes the last month in the fleet; the tool calculates book value and book result.`)}</p>
      <div class="fgrid"><label>${L('Schip', 'Vessel')}<select name="v">${vs.map(v => H`<option value="${v.id}">${v.naam} (${A.bizName(v.biz)})</option>`)}</select></label>
      <label>${L('Verkoopmaand', 'Month of sale')}<select name="m">${open.map(m => H`<option value="${m}">${A.MLONG[I.lang][m]}</option>`)}</select></label>
      <label>${L('Opbrengst (USD)', 'Proceeds (USD)')}<input type="text" name="o" required inputmode="decimal" autocomplete="off"></label>
      <label>${L('Commissie en kosten (USD)', 'Commission and costs (USD)')}<input type="text" name="k" inputmode="decimal" autocomplete="off" value="0"></label>
      <label>${L('Aflossing lening (USD)', 'Loan repayment (USD)')}<input type="text" name="a" inputmode="decimal" autocomplete="off" value="0"></label></div>`, L('Toevoegen', 'Add'));
    if (!fd) return;
    const vid = String(fd.get('v')), m = +fd.get('m'), opbr = parse(fd.get('o')), kost = parse(fd.get('k') || '0'), afl = parse(fd.get('a') || '0');
    if ([opbr, kost, afl].some(x => x == null || x < 0)) { A.toast(L('Vul geldige, positieve bedragen in', 'Enter valid, positive amounts')); return; }
    const fl = fleetAfter(ver, vid, null, m);
    if (!fl) { A.toast(L(`${vName(vid)} is in ${A.MLONG.nl[m]} nog niet in de vloot`, `${vName(vid)} is not in the fleet yet in ${A.MLONG.en[m]}`)); return; }
    const id = A.newId('sale', `sale-${vid}`), nm = vName(vid);
    A.apply([{ path: ['sale', id], v: { vid, m, opbr, kost, afl, src: ver }, unit: 'bal', obj: nm, regel: 'Verkoop toegevoegd', m, van: '–', naar: `${A.MLONG.nl[m]} · ${F.n(opbr)}` },
      { path: ['fleet', vid], v: fl, quiet: 1 }], L(`Verkoop toegevoegd: ${nm}`, `Sale added: ${nm}`));
    A.toast(L(`Verkoop toegevoegd: ${nm} in ${A.MLONG.nl[m]}`, `Sale added: ${nm} in ${A.MLONG.en[m]}`));
  };
  ACT.saledel = async el => {
    const ver = S.ver, id = el.dataset.id, x = (B.data[ver].sale || {})[id];
    if (!x) return;
    if (!A.canEdit('bal')) { A.toast(A.lockMsg('bal')); return; }
    if (x.src !== ver || x.m <= B.amOf(ver)) { A.toast(L('Deze verkoop komt uit een andere versie of valt in de actuals; zet de bedragen op 0 of verschuif de maand', 'This sale comes from another version or falls in the actuals; set the amounts to 0 or move the month')); return; }
    const nm = vName(x.vid), f0 = B.fleetFor(ver, x.vid, null);
    const fd = await A.ask(L('Verkoop verwijderen', 'Delete sale'), H`<p>${L(`De verkoop van ${nm} in ${A.MLONG.nl[x.m]} verdwijnt.`, `The sale of ${nm} in ${A.MLONG.en[x.m]} will be deleted.`)}</p><p class="note">${f0 ? L(`Het schip krijgt zijn vlootperiode uit de vlootplanning terug (${MND[f0[0]]}–${MND[f0[1]]}); het boekresultaat verdwijnt uit de W&V.`, `The vessel gets its fleet period back from the fleet plan (${MND[f0[0]]}–${MND[f0[1]]}); the book result disappears from the P&L.`) : ''}</p>`, L('Verwijderen', 'Delete'));
    if (!fd) return;
    A.apply([{ path: ['sale', id], v: undefined, unit: 'bal', obj: nm, regel: 'Verkoop verwijderd', m: x.m, van: `${A.MLONG.nl[x.m]} · ${F.n(x.opbr)}`, naar: '–' },
      { path: ['fleet', x.vid], v: fleetAfter(ver, x.vid, id, null), quiet: 1 }], L(`Verkoop verwijderd: ${nm}`, `Sale deleted: ${nm}`));
  };
  CHGH.salef = el => {
    const ver = S.ver, id = el.dataset.id, f = el.dataset.f, x = (B.data[ver].sale || {})[id];
    if (!x) return;
    if (!A.canEdit('bal')) { A.toast(A.lockMsg('bal')); A.render(true); return; }
    const nm = vName(x.vid);
    if (f === 'm') {
      const m = +el.value, fl = fleetAfter(ver, x.vid, id, m);
      if (!fl || m <= B.amOf(ver)) { A.toast(L('Deze maand kan niet: het schip is dan nog niet in de vloot, of de maand valt in de actuals', 'This month is not possible: the vessel is not in the fleet yet, or the month falls in the actuals')); A.render(true); return; }
      A.apply([{ path: ['sale', id, 'm'], v: m, unit: 'bal', obj: nm, regel: 'Verkoopmaand', m, fmt: k => A.MLONG.nl[k] || '' }, { path: ['fleet', x.vid], v: fl, quiet: 1 }], L(`${nm}: verkoopmaand ${A.MLONG.nl[m]}`, `${nm}: month of sale ${A.MLONG.en[m]}`));
      refocus(`select[data-chg="salef"][data-id="${id}"][data-f="m"]`);
      return;
    }
    const v = el.value.trim() === '' ? 0 : parse(el.value);
    if (v == null || v < 0) { A.toast(L('Geen geldig bedrag. Vul een positief getal in.', 'Not a valid amount. Enter a positive number.')); A.render(true); return; }
    const lab = { opbr: 'Opbrengst', kost: 'Commissie en kosten', afl: 'Aflossing bij verkoop' }[f];
    if (!lab) return;
    if (!A.apply([{ path: ['sale', id, f], v, unit: 'bal', obj: nm, regel: lab, m: x.m, fmt: n => F.n(+n || 0) }], `${nm} · ${tr(lab)}`)) A.render(true);
    refocus(`input[data-chg="salef"][data-id="${id}"][data-f="${f}"]`);
  };
  CHGH.balmin = el => {
    if (!A.canEdit('bal')) { A.toast(A.lockMsg('bal')); A.render(true); return; }
    const v = parse(el.value);
    if (v == null || v < 0) { A.toast(L('Geen geldig bedrag. Vul een positief getal in.', 'Not a valid amount. Enter a positive number.')); A.render(true); return; }
    if (!A.apply([{ path: ['bal', 'min'], v, unit: 'bal', obj: 'Balans & kasstroom', regel: 'Minimale liquiditeit', m: null, fmt: n => F.n(+n || 0) }], L(`Minimale liquiditeit ${F.n(v)}`, `Minimum liquidity ${F.n(v)}`))) A.render(true);
    refocus('input[data-chg="balmin"]');
  };

  /* ---------- uitgangspunten ---------- */
  function herkomst(ver) {
    const v = B.ver(ver) || {};
    if (ver === 'FC') return L('Eindbalans van Actual 2026 per 31-12-2026, uit de administratie.', 'Closing balance of Actual 2026 at 31-12-2026, from the accounts.');
    if (ver === 'BU') return L('Verwachte stand per 31-12-2026, opgesteld bij het budget in oktober 2026 (basis FC3 2026). Die wijkt licht af van de echte stand.', 'Expected balance at 31-12-2026, prepared with the budget in October 2026 (based on FC3 2026). It differs slightly from the actual balance.');
    if (v.kind === 'bu' && v.jaar > 2027) return L(`Berekende eindbalans per 31-12-${v.jaar - 1} van ${B.vn(v.from)}.`, `Calculated closing balance at 31-12-${v.jaar - 1} of ${B.vn(v.from)}.`);
    if (v.kind === 'fc' && v.am >= 0) return L('Actual stand per 31-12-2026, uit de administratie (zoals FC1 2027).', 'Actual balance at 31-12-2026, from the accounts (as in FC1 2027).');
    return L(`Overgenomen uit ${B.vn(v.from)}.`, `Taken over from ${B.vn(v.from)}.`);
  }
  function upCard(ver, b) {
    const D = B.data[ver], o = b.open, am = b.am, P = D.bal, al = b.alloc;
    const vs = A.VES.filter(v => (D.vbv || {})[v.id] || ((D.afs || {})[v.id] || {}).bv);
    const blk1 = H`<div><h3>${L('Beginbalans', 'Opening balance')} 31-12-${yr(ver) - 1}</h3><p class="note">${herkomst(ver)}</p><table><tbody>${B.OPENK.map(k => H`<tr><th class="tl" scope="row">${BSLAB(k)}</th><td>${fk(o[k])}</td></tr>`)}<tr class="tot"><th class="tl" scope="row">TOTAL ASSETS</th><td>${fk(o.tassets)}</td></tr></tbody></table><p class="note">${L('Duizenden USD.', 'Thousands of USD.')}</p></div>`;
    const blk2 = H`<div><h3>${L('Toewijzing van Fleet', 'Allocation of Fleet')}</h3><p class="note">${L('Fleet in de beginbalans staat vast. Per schip zijn er een scheepsboekwaarde (nodig voor een verkoop) en een dokboekwaarde (Afschrijvingen & activa).', 'Fleet in the opening balance is fixed. Each vessel has a vessel book value (needed for a sale) and a drydock book value (Depreciation & assets).')}</p>
      <table><tbody><tr><th class="tl" scope="row">${L('Σ scheepsboekwaarde', 'Σ vessel book value')}</th><td>${F.n(al.ves)}</td></tr><tr><th class="tl" scope="row">${L('Σ dokboekwaarde', 'Σ drydock book value')}</th><td>${F.n(al.dok)}</td></tr><tr class="tot"><th class="tl" scope="row">${L('Toewijzing', 'Allocation')}</th><td>${F.n(al.tot)}</td></tr><tr><th class="tl" scope="row">${L('Fleet in de beginbalans', 'Fleet in the opening balance')}</th><td>${F.n(al.fleet)}</td></tr><tr><th class="tl" scope="row">Δ</th><td class="${Math.abs(al.d) >= 1 ? 'neg' : ''}">${F.n(al.d)}</td></tr></tbody></table>
      <details><summary>${L(`Per schip (${vs.length})`, `By vessel (${vs.length})`)}</summary><div class="scroll"><table><thead><tr><th class="tl">${L('Schip', 'Vessel')}</th><th>${L('Schip', 'Vessel')}</th><th>${L('Dokkingen', 'Drydockings')}</th><th>${L('Totaal', 'Total')}</th></tr></thead><tbody>${vs.map(v => { const a = +(D.vbv || {})[v.id] || 0, d = +((D.afs || {})[v.id] || {}).bv || 0; return H`<tr><th class="tl" scope="row">${v.naam}</th><td>${F.n(a)}</td><td>${F.n(d)}</td><td>${F.n(a + d)}</td></tr>`; })}</tbody></table></div></details></div>`;
    const ms = M12.filter(m => m <= am);
    const anyU = b.unexpl.some(x => x);
    const blk3 = H`<div><h3>${L('Kas in de actualmaanden', 'Cash in the actual months')}</h3>${ms.length ? H`<p class="note">${L('De kas volgens de administratie tegenover de berekende kas. Een verschil wordt getoond, niet weggewerkt.', 'Cash per the accounts against the calculated cash. A difference is shown, not hidden.')}</p>
      <div class="scroll"><table><thead><tr><th class="tl">USD</th><th>${L('Administratie', 'Accounts')}</th><th>${L('Berekend', 'Calculated')}</th><th>${L('Niet verklaard', 'Unexplained')}</th></tr></thead><tbody>${ms.map(m => H`<tr><th class="tl" scope="row">${MND[m]}</th><td>${isNum(P.act[m]) ? F.n(+P.act[m]) : '–'}</td><td>${F.n(b.bs[m].cash)}</td><td class="${b.unexpl[m] ? 'neg' : ''}"><b>${b.unexpl[m] == null ? '–' : F.n(b.unexpl[m])}</b></td></tr>`)}</tbody></table></div>
      <p class="note">${L('Niet verklaard kasverschil = kas volgens de administratie − berekende kas.', 'Unexplained cash difference = cash per the accounts − calculated cash.')}</p>
      ${anyU ? H`<p class="note">${L('Er staan nog nagekomen boekingen in het grootboek die niet in de ronde zitten. Laad de actuals opnieuw via Checks.', 'The ledger still has late postings that are not in the cycle. Reload the actuals via Checks.')} <a href="#checks">${L('Naar Checks', 'Go to Checks')} →</a></p>` : ''}`
      : H`<p class="note">${L('Geen actualmaanden in deze versie.', 'No actual months in this version.')}</p>`}</div>`;
    return H`<section class="card"><h2>${L('Uitgangspunten', 'Assumptions')}${A.info ? A.info('bal-up') : ''}</h2><div class="balup">${blk1}${blk2}${blk3}</div></section>`;
  }

  /* ---------- kerncijfers ---------- */
  // Kas eind jaar, netto schuld eind jaar (Mortgage loans − Cash at bank; lager = gunstig) en laagste vrije kas, elk tegenover cmp.
  // Ook in het rapport Balans & kasstroom.
  function balKpis(ver, cmp) {
    const b = B.bal(ver);
    if (!b) return '';
    const end = b.bs[11], ce = B.balClose(cmp), bc = B.hasBal(cmp) ? B.bal(cmp) : null, nd = x => x.mortgage - x.cash, vs = L(`t.o.v. ${B.short(cmp)}`, `vs ${B.short(cmp)}`);
    const low = b.liq.reduce((a, x, m) => (x.free < a.v ? { v: x.free, m } : a), { v: Infinity, m: 0 }), lowB = bc ? Math.min(...bc.liq.map(x => x.free)) : null;
    const info = k => (A.info ? A.info(k) : ''), mn = b.liq[0].min;
    return H`<div class="kpis k3">
          ${A.kpi(H`${L('Kas eind jaar', 'Cash at year end')}${info('bal-kas')}`, F.n(end.cash / 1e6, 1), MLNU(), ce ? `${F.dm(end.cash - ce.cash)} ${vs}` : '–', ce ? cls(end.cash - ce.cash, 5e4) : '')}
          ${A.kpi(H`${L('Netto schuld eind jaar', 'Net debt at year end')}${info('bal-nd')}`, F.n(nd(end) / 1e6, 1), MLNU(), ce ? `${F.dm(nd(end) - nd(ce))} ${vs}` : '–', ce ? cls(nd(ce) - nd(end), 5e4) : '')}
          ${A.kpi(H`${L('Laagste vrije kas', 'Lowest free cash')}${info('bal-low')}`, F.n(low.v / 1e6, 1), MLNU(), L(`${MND[low.m]} · minimum ${F.m(mn)}${lowB != null ? ` · ${B.short(cmp)} ${F.m(lowB)}` : ''}`, `${MND[low.m]} · minimum ${F.m(mn)}${lowB != null ? ` · ${B.short(cmp)} ${F.m(lowB)}` : ''}`), low.v < mn ? 'neg' : '')}
        </div>`;
  }

  /* ---------- scherm ---------- */
  function pyView(ver, cmp) {
    return H`${A.backH()}<div class="vh"><div><h1>${L('Balans & kasstroom', 'Balance sheet & cash flow')}</h1><p>${L(`${B.vn(ver)} · eindbalans per 31-12-${yr(ver)}`, `${B.vn(ver)} · closing balance at 31-12-${yr(ver)}`)}</p></div></div>
      <p class="uitleg">${L(`Voor ${B.vn(ver)} toont het prototype alleen de eindbalans per 31-12-${yr(ver)}. De kasstroom en de maandbalansen van ${yr(ver)} zitten niet in het prototype.`, `For ${B.vn(ver)} the prototype only shows the closing balance at 31-12-${yr(ver)}. The cash flow and the monthly balance sheets of ${yr(ver)} are not in the prototype.`)}</p>
      <section class="card"><h2>Balance Sheet</h2><p class="sub">${L(`Duizenden USD. De vergelijking is de beginbalans van ${B.vn(cmp)} op dezelfde datum.`, `Thousands of USD. The comparison is the opening balance of ${B.vn(cmp)} on the same date.`)}</p><div class="scroll">${balTable(ver, cmp, 'bs', 'Y')}</div></section>${A.statusbar()}`;
  }
  V.bal = {
    render() {
      const ver = S.ver, cmp = A.otherVer();
      if (!B.hasBal(ver)) return pyView(ver, cmp);
      const b = B.bal(ver), am = b.am, ed = A.canEdit('bal'), c = gridData(ver), cpD = B.hasBal(cmp) ? gridData(cmp) : null;
      const info = k => (A.info ? A.info(k) : '');
      return H`${A.backH()}<div class="vh"><div><h1>${L('Balans & kasstroom', 'Balance sheet & cash flow')}${info('in.bal')}</h1><p>${L(`Groep · ${B.vn(ver)} tegenover ${B.vn(cmp)} · invuller Thomas de Graaf`, `Group · ${B.vn(ver)} against ${B.vn(cmp)} · contributor Thomas de Graaf`)}</p></div>${A.gridActs(cmp)}</div>
        ${balKpis(ver, cmp)}
        ${A.uitleg(L('De balans en de kasstroom per maand volgen uit de W&V, Dokkingen, Afschrijvingen & activa en de zes kaarten hieronder. De kas volgt uit de kasstroom; de balans sluit doordat alles op elkaar is afgestemd, zonder sluitpost.', 'The balance sheet and the cash flow by month follow from the P&L, Drydockings, Depreciation & assets and the six cards below. Cash follows from the cash flow; the balance sheet balances because everything is reconciled, without a balancing item.'), L('Regelnamen van de overzichten zijn Engels, zoals in het scheepstemplate. Maanden met actuals zijn vergrendeld. Werkkapitaal vul je in als stand eind maand: tussen de ingevulde maanden loopt de stand lineair, en is december leeg, dan rekent de tool een voorstel uit de netto-omzet.', 'The line names of the statements are in English, as in the vessel template. Months with actuals are locked. Working capital is entered as the balance at month end: between the entered months the balance runs linearly, and if December is empty, the tool calculates a proposal from net revenue.'))}
        ${A.unitBar('bal')}
        ${saleCard(ver, cmp, b, ed)}
        ${A.grid({ rows: gridRows(ver, c, cpD, ed), cur: c, cmp: cpD || { fy: {} }, cmpLabel: B.vn(cmp), path: ['bal'], kind: 'bal', id: 'grp', ctx: 'Balans & kasstroom', unitId: 'bal', editable: m => ed && m > am })}
        <div style="margin-top:16px">${liqFigure(ver, cmp)}</div>
        ${upCard(ver, b)}
        ${overviews(ver, cmp)}
        ${A.statusbar()}`;
    }
  };

  /* ---------- controles ---------- */
  // Controles van Balans & kasstroom: err blokkeert indienen, warn niet, info is een melding (op Checks bij de waarschuwingen).
  // Minimum en werkkapitaal gelden voor de open maanden; in de actualmaanden valt niets meer te kiezen.
  I.add({ 'Verkoop teruggezet': 'Sale restored' });
  function checkBal(ver = S.ver) {
    const out = { err: [], warn: [], info: [] }, b = B.bal(ver);
    if (!b) return out;
    const am = b.am, D = B.data[ver], base = { go: 'bal', kind: 'bal' }, open = M12.filter(m => m > am);
    const ms = xs => xs.map(m => MND[m]).join(', ');
    const nc = b.bs.findIndex(x => Math.abs(x.chk) >= 0.5);
    if (nc >= 0) out.err.push({ ...base, t: L(`De balans sluit niet in ${MND[nc]} (verschil ${F.n(b.bs[nc].chk)})`, `The balance sheet does not balance in ${MND[nc]} (difference ${F.n(b.bs[nc].chk)})`) });
    b.sales.forEach(x => {
      if (x.m < 0 || x.m > 11 || !x.afl) return;
      const stand = b.bs[x.m].mortgage + b.parts.afl[x.m]; // leningstand in de verkoopmaand vóór de aflossingen bij verkoop
      if (x.afl > stand + 0.5) out.err.push({ ...base, vid: x.vid, t: L(`${vName(x.vid)}: aflossing bij verkoop ${F.n(x.afl)} is hoger dan de leningstand ${F.n(stand)}`, `${vName(x.vid)}: repayment on sale ${F.n(x.afl)} is higher than the loan balance ${F.n(stand)}`) });
    });
    const low = open.filter(m => b.liq[m].free < b.liq[m].min);
    if (low.length) out.warn.push({ ...base, t: L(`Free Cash excl. Contingency Reserve onder Min Liquidity in ${ms(low)}`, `Free Cash excl. Contingency Reserve below Min Liquidity in ${ms(low)}`) });
    b.sales.forEach(x => { if (x.m >= 0 && x.m < 12 && +((D.top || {}).oi || [])[x.m]) out.warn.push({ ...base, vid: x.vid, t: L(`${vName(x.vid)}: boekwinst mogelijk dubbel; in ${MND[x.m]} staat ook other income met de hand`, `${vName(x.vid)}: book gain possibly counted twice; ${MND[x.m]} also has other income entered by hand`) }); });
    const nd = 11 > am ? ['trrec', 'trpay'].filter(k => !b.wc[k].dec) : [];
    if (nd.length) out.warn.push({ ...base, t: L(`Werkkapitaalvoorstel niet beoordeeld: december leeg bij ${nd.map(BSLAB).join(' en ')}`, `Working capital proposal not reviewed: December empty for ${nd.map(BSLAB).join(' and ')}`) });
    if (Math.abs(b.alloc.d) >= 1000) out.warn.push({ ...base, t: L(`De toewijzing van Fleet sluit niet aan (${F.n(b.alloc.d)})`, `The allocation of Fleet does not reconcile (${F.n(b.alloc.d)})`) });
    const syn = B.LEDGER && B.LEDGER.synced;
    b.unexpl.forEach((u, m) => { if (u != null && Math.abs(u) >= 0.5) out.info.push({ ...base, t: syn ? L(`Niet verklaard kasverschil in ${A.MLONG.nl[m]}: ${F.n(u)}`, `Unexplained cash difference in ${A.MLONG.en[m]}: ${F.n(u)}`) : L(`Niet verklaard kasverschil in ${A.MLONG.nl[m]}: ${F.n(u)}; laad de actuals opnieuw`, `Unexplained cash difference in ${A.MLONG.en[m]}: ${F.n(u)}; reload the actuals`) }); });
    return out;
  }

  Object.assign(A, { balTable, liqFigure, balKpis, balFk: fk, balPerSeg: perSeg, balOverviews: overviews, balHerkomst: herkomst, checkBal });
})();
