/* Budgettool-prototype: zelf rapporttabellen bouwen (versie 5.6). Alle namen en cijfers zijn verzonnen.
   Eén model en één berekening voor het scherm Tabellen bouwen, het slidevoorbeeld, de PowerPoint en Kopiëren voor Excel.
   Opbouw: tabeldefinitie (bewaard, bt-tab-1) → resolve() → grid (render-klaar) → html() / pptx() / tsv().
   Huisstijl volgens het ontwerp §6.5: kop #1F70C1, subtotaal #BDD7EE, totaal #1F70C1, band #F2F2F2, stippellijn #404040. */
'use strict';
(() => {
  const A = window.APP, B = A.B, R = A.R, { M12, VES, CC, BIZ } = B;
  const { S, L, tr, F } = A;
  const TB = (A.TB = {});

  /* ---------- perioden en versies ---------- */
  const PERS = ['Q1', 'Q2', 'Q3', 'Q4', 'FY', 'YTD', 'REST', ...M12.map(m => 'm' + m)];
  // Maanden van een periode: m0…m11, Q1…Q4, FY, YTD (januari t/m de laatste actualmaand), REST (de rest van het jaar)
  function months(per) {
    const mm = /^m(\d{1,2})$/.exec(per || '');
    if (mm) return +mm[1] < 12 ? [+mm[1]] : null;
    const q = /^Q([1-4])$/.exec(per || '');
    if (q) return [0, 1, 2].map(i => (q[1] - 1) * 3 + i);
    if (per === 'FY') return M12.slice();
    if (per === 'YTD') return M12.filter(m => m <= B.LAST);
    if (per === 'REST') return M12.filter(m => m > B.LAST);
    return null;
  }
  // @ver = de bekeken versie bovenaan, @cmp = de vergelijking bovenaan; een versie die niet (meer) bestaat geeft null
  const verOf = ver => (ver === '@ver' ? S.ver : ver === '@cmp' ? A.otherVer() : B.ver(ver) ? ver : null);
  const yearOf = vid => String((B.ver(vid) || {}).jaar || '');

  /* ---------- regels ---------- */
  const BSR = () => B.BSL.filter(r => r.t !== 'chk'), CFR = () => B.CFL;
  const lineOf = (bron, k) => (bron === 'pl' ? R.PLALL.find(r => r.k === k) : bron === 'kpi' ? (R.KPIM[k] ? { k } : null) : bron === 'bs' ? BSR().find(r => r.k === k) : bron === 'cf' ? CFR().find(r => r.k === k) : null);
  // Standaardstijl bij het neerzetten (§6.5); daarna vrij te kiezen
  function defaultStyle(bron, ln) {
    if (!ln) return 'n';
    if (bron === 'pl') return ln.t === 2 ? 'tot' : ln.t === 1 ? 'sub' : 'n';
    if (bron === 'bs') return ln.t === 'g' ? 'kop' : ln.big ? 'tot' : ln.t === 'tot' ? 'sub' : 'n';
    if (bron === 'cf') return ln.big ? 'tot' : ln.t === 'tot' ? 'sub' : 'n';
    return 'n';
  }
  // Standaardnaam van een regel in de gekozen taal; balans en kasstroom blijven letterlijk Engels
  function lineName(bron, k) {
    const ln = lineOf(bron, k);
    if (!ln) return k;
    if (bron === 'pl') return R.rn(ln);
    if (bron === 'kpi') return R.MM(k).l;
    return ln.l;
  }
  const isMoney = bron => bron === 'pl' || bron === 'bs' || bron === 'cf';

  /* ---------- waarden (één bron: dezelfde functies als de rapportschermen) ---------- */
  const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  function value(row, col, f = 'all') {
    const vid = verOf(col.ver), idx = months(col.per);
    if (!vid || !idx) return null;
    if (row.bron === 'pl' || row.bron === 'kpi') return num(R.mv(vid, row.k, f, idx));
    if (row.bron === 'bs') {
      if (f !== 'all') return null;
      if (B.hasBal(vid)) return num(B.bal(vid).bs[idx[idx.length - 1]][row.k]);
      // een versie zonder balans per maand (Actual 2026): alleen de eindbalans
      return col.per === 'FY' ? num((B.balClose(vid) || {})[row.k]) : null;
    }
    if (row.bron === 'cf') {
      if (f !== 'all' || !B.hasBal(vid)) return null;
      const cf = B.bal(vid).cf;
      if (row.k === 'opening') return num(cf[idx[0]].opening);
      if (row.k === 'closing') return num(cf[idx[idx.length - 1]].closing);
      return idx.reduce((s, m) => s + (+cf[m][row.k] || 0), 0);
    }
    return null;
  }
  // Waarom een regel bij dit filter niet bestaat (null = hij bestaat)
  function whyNot(row, f) {
    if (row.bron === 'bs' || row.bron === 'cf') return f === 'all' ? null : L('Balans en kasstroom bestaan alleen voor de groep', 'Balance sheet and cash flow exist for the group only');
    if (row.bron !== 'pl' && row.bron !== 'kpi') return null;
    if (R.mv('FC', row.k, f, M12) != null || R.mv('BU', row.k, f, M12) != null) return null;
    if (A.ves(f)) return L('Bestaat niet per schip', 'Does not exist by vessel');
    if (BIZ.some(b => b.id === f)) return L('Bestaat niet per business', 'Does not exist by business');
    if (f.startsWith('cc:') || f.startsWith('ent:')) return L('Bestaat niet per kostenplaats of entiteit', 'Does not exist by cost centre or entity');
    return L('Bestaat niet voor dit filter', 'Does not exist for this filter');
  }
  // Getallen: W&V, balans en kasstroom in k USD zonder decimalen ("-" onder 0,5k); KPI's in hun eigen opmaak; "–" = geen waarde
  function fmt(row, v) {
    if (v == null) return '–';
    if (row.bron === 'kpi') return R.MM(row.k).f(v);
    return Math.abs(v) < 500 ? '-' : F.n(v / 1000);
  }
  function fmtD(row, d, soort) {
    if (d == null) return '–';
    if (soort === 'dp') return F.p(d, 1);
    if (row.bron === 'kpi') { const M = R.MM(row.k); return M.pct ? F.n(d, 1) + ' pp' : M.f(d); }
    return Math.abs(d) < 500 ? '-' : F.n(d / 1000);
  }
  function diff(row, a, b, soort) {
    if (soort === 'dp') return a == null || b == null || !b || (row.bron === 'kpi' && R.MM(row.k).pct) ? null : ((a - b) / Math.abs(b)) * 100;
    return a == null || b == null ? null : a - b; // zoals Per schip: ontbreekt één kant (schip vaart niet in die versie), dan –
  }

  /* ---------- objecten bij "per object" ---------- */
  function objects(soort, f) {
    if (soort === 'v') return VES.filter(v => f === 'all' || v.biz === f || v.id === f).map(v => ({ f: v.id, l: v.naam }));
    if (soort === 'biz') return BIZ.filter(b => f === 'all' || b.id === f).map(b => ({ f: b.id, l: b.naam }));
    if (soort === 'cc') {
      const ids = f === 'all' ? CC.map(c => c.id) : f.startsWith('ent:') ? B.entCC(f.slice(4)).map(c => c.id) : f.startsWith('cc:') ? [f.slice(3)] : [];
      return ids.map(id => ({ f: 'cc:' + id, l: B.ccName(id) }));
    }
    return [];
  }

  const OBJL = () => ({ v: L('per schip', 'by vessel'), biz: L('per business', 'by business'), cc: L('per kostenplaats', 'by cost centre') });
  const objName = r => `${R.MM(r.m).l} · ${OBJL()[r.soort] || ''}`;
  // Reden bij een regel "per object": geen objecten binnen het filter, of de maat bestaat niet op dat niveau
  function whyObj(r, f) {
    const os = objects(r.soort, f);
    if (!os.length) return ({ v: L('Geen schepen binnen dit filter', 'No vessels within this filter'), biz: L('Geen businesses binnen dit filter', 'No businesses within this filter'), cc: L('Geen kostenplaatsen binnen dit filter', 'No cost centres within this filter') })[r.soort] || L('Niets binnen dit filter', 'Nothing within this filter');
    return whyNot({ bron: R.KPIM[r.m] ? 'kpi' : 'pl', k: r.m }, os[0].f);
  }

  /* ---------- kopteksten ---------- */
  const pad = n => String(n).padStart(2, '0');
  function bovenAuto(col, vid, bsOnly) {
    const idx = months(col.per);
    if (bsOnly && vid && idx) { const m = idx[idx.length - 1], y = +yearOf(vid); return `${pad(new Date(y, m + 1, 0).getDate())}-${pad(m + 1)}-${y}`; }
    if (/^m\d/.test(col.per)) return B.MND[+col.per.slice(1)];
    return col.per === 'YTD' ? 'YTD' : col.per === 'REST' ? L('Rest jaar', 'Rest of year') : col.per;
  }
  const labelAuto = vid => (!vid ? '–' : B.isAc(vid) ? 'Actual' : B.short(vid));
  const val = (x, auto) => (typeof x === 'string' ? x : auto);

  /* ---------- grid: één render-klaar formaat voor scherm, slide, PowerPoint en Excel ---------- */
  // spec = { titel, kop1, kop2, hr: 2|3, unit, cols: [{boven, label, groep, gapBefore, txt, ci}], vTitel, vlabels: [string], vi: [index],
  //          rows: [{st, b, label, v: [string], d: [string], cx: [attr], dcx: [attr], ri}] }
  function gridOf(spec) {
    const hr = spec.hr === 2 ? 2 : 3, nv = (spec.vlabels || []).length, cols = [{ kind: 'lab' }, { kind: 'gap' }];
    spec.cols.forEach((c, i) => { if (c.gapBefore && i > 0) cols.push({ kind: 'gap' }); cols.push({ kind: c.txt ? 'txt' : 'num', i, ci: c.ci }); });
    if (nv) { cols.push({ kind: 'gap' }); spec.vlabels.forEach((x, j) => cols.push({ kind: 'var', i: j, vi: (spec.vi || [])[j] })); }
    const C = spec.cols, head = [];
    const per = (kind, txt, o = {}) => cols.slice(1).map(c => (c.kind === 'gap' ? { kind: 'gap', t: '' } : c.kind === 'var' ? null : { kind, t: txt(C[c.i]), ci: C[c.i].ci, ...(C[c.i].txt ? { al: 'l' } : {}), ...o })).filter(Boolean);
    const grpRow = () => {
      const out = [];
      cols.slice(1).forEach(c => {
        if (c.kind === 'gap') { out.push({ kind: 'gap', t: '' }); return; }
        if (c.kind === 'var') return;
        const g = C[c.i].groep || '', last = out[out.length - 1];
        if (last && last.kind === 'grp' && last.t === g) last.span++;
        else out.push({ kind: 'grp', t: g, span: 1 });
      });
      return out;
    };
    const vb = (kind, o = {}) => (nv ? (kind === 'vl' ? spec.vlabels.map((t, j) => ({ kind, t, it: 1, vi: (spec.vi || [])[j] })) : [{ kind, t: kind === 'vt' ? spec.vTitel || '' : '', span: nv, ...o }]) : []);
    if (hr === 3) {
      head.push([{ kind: 'title', t: spec.titel || '', b: 1 }, ...grpRow(), ...vb('blank')]);
      head.push([{ kind: 'k1', t: spec.kop1 || '' }, ...per('boven', c => c.boven || ''), ...vb('vt', { b: 1 })]);
      head.push([{ kind: 'k2', t: spec.kop2 || '', it: 1 }, ...per('label', c => c.label || '', { it: 0 }), ...vb('vl')]);
    } else {
      head.push([{ kind: 'title', t: spec.titel || '', b: 1 }, ...per('boven', c => c.boven || ''), ...vb('vt', { b: 1 })]);
      head.push([{ kind: 'k1', t: spec.kop1 || '', it: 1 }, ...per('label', c => c.label || ''), ...vb('vl')]);
    }
    const body = spec.rows.map(r => {
      const empty = r.st === 'sep' || r.st === 'blank', noNum = empty || r.st === 'kop';
      const cells = cols.map(c => {
        if (c.kind === 'lab') return { t: empty ? '' : r.label || '', al: 'l' };
        if (c.kind === 'gap') return { t: '', al: 'l' };
        if (c.kind === 'var') return { t: noNum ? '' : (r.d || [])[c.i] || '', al: 'r', cx: noNum ? '' : (r.dcx || [])[c.i] || '' };
        return { t: noNum ? '' : (r.v || [])[c.i] || '', al: c.kind === 'txt' ? 'l' : 'r', cx: noNum ? '' : (r.cx || [])[c.i] || '' };
      });
      return { st: r.st || 'n', b: !!r.b, ri: r.ri, cells, hasVar: !noNum && (r.d || []).some(x => x !== '' && x != null) };
    });
    // een scheidingslijn loopt alleen door onder het verschilblok als de eerstvolgende regel met cijfers verschillen heeft
    body.forEach((r, i) => { if (r.st !== 'sep') return; const nx = body.slice(i + 1).find(x => x.st !== 'sep' && x.st !== 'blank'); r.sepVar = !!(nx && nx.hasVar); });
    return { hr, unit: spec.unit || '', cols, head, body, warn: spec.warn || [] };
  }

  /* ---------- tabeldefinitie → grid ---------- */
  let NID = 0;
  const cid = () => 'k' + Date.now().toString(36) + (NID++).toString(36);
  // Regels van de definitie, met "per object" uitgevouwen tot één regel per schip, business of kostenplaats binnen het filter
  function rowsOf(def) {
    const out = [];
    def.regels.forEach((r, ri) => {
      if (r.bron === 'obj') {
        const os = objects(r.soort, def.filter), bron = R.KPIM[r.m] ? 'kpi' : 'pl';
        if (!os.length) { out.push({ bron, k: r.m, f: def.filter, label: objName(r), auto: true, stijl: r.stijl, vet: r.vet, ri, leegObj: true }); return; }
        os.forEach(o => out.push({ bron, k: r.m, f: o.f, label: o.l, auto: true, stijl: r.stijl, vet: r.vet, ri }));
        return;
      }
      out.push({ ...r, f: def.filter, ri });
    });
    return out;
  }
  function resolve(def) {
    return B.balScope(() => {
      R.fresh();
      const warn = [], vcols = def.kolommen.map((k, ci) => ({ ...k, ci })).filter(k => !k.leeg);
      const rows = rowsOf(def), valRows = rows.filter(r => r.bron), bsOnly = valRows.length > 0 && valRows.every(r => r.bron === 'bs');
      let gap = false;
      const cols = [];
      def.kolommen.forEach((k, ci) => {
        if (k.leeg) { gap = true; return; }
        const vid = verOf(k.ver);
        if (!vid) warn.push(L(`Kolom ${cols.length + 1}: versie bestaat niet meer, kies een andere`, `Column ${cols.length + 1}: version no longer exists, choose another`));
        cols.push({ boven: val(k.boven, vid ? bovenAuto(k, vid, bsOnly) : '–'), label: val(k.label, labelAuto(vid)), groep: val(k.groep, vid ? yearOf(vid) : ''), gapBefore: gap, ci, vid, src: k });
        gap = false;
      });
      const byId = id => cols.find(c => c.src.id === id);
      const vars = def.verschillen.map((x, vi) => ({ ...x, vi, ca: byId(x.a), cb: byId(x.b) }));
      vars.forEach((x, j) => { if (!x.ca || !x.cb) warn.push(L(`Verschil ${j + 1}: kies twee kolommen`, `Variance ${j + 1}: choose two columns`)); });
      // Staat er k USD in de kop (er zijn bedragen), dan krijgt een KPI in USD "(USD)" achter zijn automatische naam
      const money = valRows.some(r => isMoney(r.bron)), usd = r => (money && r.bron === 'kpi' && /^USD/.test(R.MM(r.k).u) ? ' (USD)' : '');
      const labelOf = r => (r.auto ? r.label + usd(r) : typeof r.label === 'string' && r.label ? r.label : lineName(r.bron, r.k) + usd(r));
      const vlabels = vars.map(x => val(x.label, x.ca && x.cb ? `${x.ca.label} vs ${x.cb.label}${x.soort === 'dp' ? ' %' : ''}` : (x.soort === 'dp' ? 'Δ %' : 'Δ')));
      const out = rows.map(r => {
        if (!r.bron) return { st: r.stijl, label: r.stijl === 'kop' ? r.label || '' : '', v: [], d: [], ri: r.ri };
        const vs = cols.map(c => (c.vid && !r.leegObj ? value(r, c.src, r.f) : null));
        const cx = cols.map((c, i) => (vs[i] == null ? '' : cxOf(r, c)));
        const d = vars.map(x => (x.ca && x.cb ? diff(r, vs[cols.indexOf(x.ca)], vs[cols.indexOf(x.cb)], x.soort) : null));
        const dcx = vars.map((x, j) => (d[j] == null || !x.ca || !x.cb ? '' : dcxOf(r, x)));
        return { st: r.stijl || 'n', b: !!r.vet, label: labelOf(r), v: vs.map(v => fmt(r, v)), d: d.map((v, j) => fmtD(r, v, vars[j].soort)), cx, dcx, ri: r.ri };
      });
      const unitAuto = money ? L('k USD', 'USD k') : (() => { const ks = [...new Set(valRows.map(r => r.k))]; return ks.length === 1 ? R.MM(ks[0]).u : ''; })();
      return gridOf({ titel: val(def.kop[0], naamOf(def)), kop1: val(def.kop[1], unitAuto), kop2: val(def.kop[2], ''), hr: def.kopRegels, unit: unitAuto,
        cols, vTitel: val(def.verschilTitel, L('Verschil', 'Variance')), vlabels, vi: vars.map(x => x.vi), rows: out, warn });
    });
  }
  // Celuitleg (rapport.js, ACT.rcx): W&V en KPI als in de Verkenner; balans en kasstroom per maand, kwartaal of jaar
  function cxOf(r, c) {
    const idx = months(c.src.per);
    if (r.bron === 'pl' || r.bron === 'kpi') return R.cxa('mv', r.k, r.f, R.ix(idx), 'v', c.vid, '');
    if ((r.bron === 'bs' || r.bron === 'cf') && B.hasBal(c.vid)) {
      const p = c.src.per, col = /^m\d/.test(p) ? p.slice(1) : /^Q/.test(p) ? 'q' + (p[1] - 1) : p === 'FY' ? 'y' : null;
      return col ? R.cxa('bal', r.bron, r.k, col, c.vid, '') : '';
    }
    return '';
  }
  function dcxOf(r, x) {
    if (r.bron !== 'pl' && r.bron !== 'kpi') return '';
    const ia = months(x.ca.src.per), ib = months(x.cb.src.per);
    if (!ia || !ib || ia.join() !== ib.join()) return '';
    return R.cxa('mv', r.k, r.f, R.ix(ia), x.soort === 'dp' ? 'p' : 'd', x.ca.vid, x.cb.vid);
  }

  /* ---------- weergave in HTML: scherm (o.edit) en slidevoorbeeld (o.pt, o.colW, o.rowH in inch) ---------- */
  // Klassen: th.tb-<soort kopcel>, td.tb-gap (lege kolom), tr.tb-<regelstijl>; tbody/thead zijn de sleepzones (tb-rz/tb-hz)
  const SW = 13.333, cqw = pt => `font-size:${(pt / 9.6).toFixed(3)}cqw`;
  function html(g, o = {}) {
    const { H, raw } = A, ed = !!o.edit, sel = o.sel || {}, nCol = g.cols.length;
    const selB = (s, i, t) => (ed && i != null ? H`<button class="tb-sel" data-act="tbSel" data-s="${s}" data-i="${i}" aria-pressed="${sel.k === s && sel.i === i}">${t || raw('&nbsp;')}</button>` : t);
    const thH = c => {
      const sp = c.span > 1 ? raw(` colspan="${c.span}"`) : '', on = (c.ci != null && sel.k === 'col' && sel.i === c.ci) || (c.vi != null && sel.k === 'var' && sel.i === c.vi);
      const cl = `tb-${c.kind}${c.b ? ' b' : ''}${c.it ? ' it' : ''}${c.al === 'l' ? ' l' : ''}${on ? ' tb-on' : ''}`;
      const st = o.pt && c.kind === 'title' ? cqw(o.pt + 1.5) : '';
      if (c.kind === 'gap') return H`<th class="tb-gap" aria-hidden="true"></th>`;
      const drag = ed && ((c.ci != null && (c.kind === 'boven' || c.kind === 'label')) || (c.vi != null && c.kind === 'vl')) ? raw(' draggable="true"') : '';
      const inner = c.ci != null && (c.kind === 'boven' || c.kind === 'label') ? selB('col', c.ci, c.t) : c.vi != null && c.kind === 'vl' ? selB('var', c.vi, c.t) : c.t;
      return H`<th class="${cl}"${sp}${c.ci != null ? raw(` data-ci="${c.ci}"`) : ''}${c.vi != null ? raw(` data-vi="${c.vi}"`) : ''}${drag} style="${st}">${inner}</th>`;
    };
    const noCols = !g.cols.some(c => c.kind === 'num' || c.kind === 'txt'), ph = (t, n) => H`<th class="tb-ph" colspan="${n}">${t}</th>`;
    const rh = o.rowH ? `height:${((o.rowH / SW) * 100).toFixed(3)}cqw` : '';
    const head = g.head.map((r, i) => H`<tr style="${rh}">${r.map(thH)}${ed && noCols && i === 0 ? ph(L('Sleep kolommen hierheen of gebruik +', 'Drag columns here or use +'), 1) : ed && noCols ? raw('<th class="tb-ph"></th>') : ''}</tr>`);
    const body = g.body.map(r => {
      const on = ed && sel.k === 'row' && sel.i === r.ri;
      const cl = `tb-${r.st}${r.b ? ' tb-bb' : ''}${r.sepVar ? ' tb-sv' : ''}${on ? ' tb-on' : ''}`;
      const cells = r.cells.map((c, j) => {
        const k = g.cols[j].kind;
        if (k === 'gap') return H`<td class="tb-gap"></td>`;
        if (k === 'lab') return H`<td class="l">${ed && r.ri != null ? selB('row', r.ri, c.t || (r.st === 'sep' ? L('scheidingslijn', 'separator') : r.st === 'blank' ? L('lege regel', 'blank row') : '')) : c.t}</td>`;
        return H`<td class="${k === 'txt' ? 'l t' : k === 'var' ? 'r v' : 'r'}"${c.cx || ''}>${c.t}</td>`;
      });
      return H`<tr class="${cl}"${ed && r.ri != null ? raw(` data-ri="${r.ri}" draggable="true"`) : ''} style="${r.st === 'sep' ? '' : rh}">${cells}</tr>`;
    });
    const empty = ed && !g.body.length ? H`<tr class="tb-ph"><td colspan="${nCol + (noCols ? 1 : 0)}">${L('Sleep regels hierheen of gebruik +', 'Drag rows here or use +')}</td></tr>` : '';
    const tw = o.colW ? o.colW.reduce((s, x) => s + x, 0) : 0;
    const colg = o.colW ? H`<colgroup>${o.colW.map(w => H`<col style="width:${((w / tw) * 100).toFixed(3)}%">`)}</colgroup>` : '';
    return H`<table class="tb${ed ? ' tb-ed' : ''}${o.pt ? ' tb-sl' : ''}" style="${o.pt ? cqw(o.pt) : ''}">${colg}<thead class="tb-hz">${head}</thead><tbody class="tb-rz">${body}${empty}</tbody></table>`;
  }

  /* ---------- voorbeeldtabellen (vaste versies; §6.7) ---------- */
  const col = (ver, per) => ({ id: cid(), ver, per, boven: null, label: null, groep: null });
  const gapc = () => ({ id: cid(), leeg: true });
  const plRow = r => ({ bron: 'pl', k: r.k, label: null, stijl: defaultStyle('pl', r), vet: false });
  function examples() {
    const Q = ['Q1', 'Q2', 'Q3', 'Q4'];
    const wv = [col('PY', 'FY'), gapc(), ...Q.map(q => col('BU', q)), col('BU', 'FY'), gapc(), ...Q.map(q => col('FC', q)), col('FC', 'FY')];
    const idOf = (v, p) => wv.find(k => k.ver === v && k.per === p).id, fcFY = idOf('FC', 'FY'), buFY = idOf('BU', 'FY');
    const bs = [col('PY', 'FY'), col('BU', 'FY'), col('FC', 'FY')], cf = [col('BU', 'FY'), col('FC', 'FY')];
    const hire = [...Q.map(q => col('FC', q)), gapc(), col('BU', 'FY')];
    const base = { kop: [null, null, null], verschilTitel: null, filter: 'all' };
    return [
      { ...base, id: 'vb-wv', naam: L('W&V groep', 'P&L group'), kopRegels: 3, kolommen: wv,
        verschillen: [{ a: fcFY, b: buFY, soort: 'd', label: null }, { a: fcFY, b: buFY, soort: 'dp', label: null }],
        regels: R.PLALL.filter(r => !r.kid).map(plRow) },
      { ...base, id: 'vb-bs', naam: 'Balance sheet', kopRegels: 2, kolommen: bs, verschillen: [],
        regels: BSR().map(r => ({ bron: 'bs', k: r.k, label: null, stijl: defaultStyle('bs', r), vet: false })) },
      { ...base, id: 'vb-cf', naam: 'Cash flow statement', kopRegels: 2, kolommen: cf, verschillen: [{ a: cf[1].id, b: cf[0].id, soort: 'd', label: null }],
        regels: CFR().map(r => ({ bron: 'cf', k: r.k, label: null, stijl: defaultStyle('cf', r), vet: false })) },
      { ...base, id: 'vb-hire', naam: L('Hire per day per schip', 'Hire per day by vessel'), kopRegels: 3, filter: BIZ[0].id, kolommen: hire, verschillen: [],
        regels: [{ bron: 'obj', soort: 'v', m: 'rate', stijl: 'n', vet: false }] }
    ];
  }

  // Namen van de voorbeelden in beide talen: zolang de naam niet is aangepast, volgt hij de gekozen taal
  const EXN = { 'vb-wv': ['W&V groep', 'P&L group'], 'vb-hire': ['Hire per day per schip', 'Hire per day by vessel'] };
  const naamOf = d => { const e = d && EXN[d.id]; return e && e.includes(d.naam) ? L(e[0], e[1]) : d ? d.naam : ''; };

  /* ---------- opslag: bt-tab-1 = { v: 1, tabellen, cur } (geen budgetgegevens: niet via APP.apply, geen logboek) ---------- */
  const KEY = 'bt-tab-1', LIM = { tab: 30, col: 40, row: 80 }, STYLES = ['n', 'band', 'sub', 'tot', 'total', 'kop'];
  const str = x => (typeof x === 'string' ? x : null);
  const okFilter = f => f === 'all' || BIZ.some(b => b.id === f) || VES.some(v => v.id === f) || (typeof f === 'string' && ((f.startsWith('ent:') && (B.ENT || []).some(e => e.id === f.slice(4))) || (f.startsWith('cc:') && CC.some(c => c.id === f.slice(3)))));
  // Een lege kolom staat alleen tussen twee kolommen: vooraan, achteraan of direct na een andere lege kolom valt hij weg
  const tidy = ks => ks.filter((k, i) => !k.leeg || (i > 0 && !ks[i - 1].leeg && ks.slice(0, i).some(x => !x.leeg) && ks.slice(i + 1).some(x => !x.leeg)));
  // Een bewaarde definitie controleren en aanvullen; kapotte onderdelen vallen weg (null = hele tabel onbruikbaar)
  function norm(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    const kols = tidy((Array.isArray(d.kolommen) ? d.kolommen : []).filter(k => k && typeof k === 'object').slice(0, LIM.col).map(k => (k.leeg ? { id: String(k.id || cid()), leeg: true }
      : { id: String(k.id || cid()), ver: typeof k.ver === 'string' && k.ver ? k.ver : '@ver', per: PERS.includes(k.per) ? k.per : 'FY', boven: str(k.boven), label: str(k.label), groep: str(k.groep) })));
    const ref = x => (typeof x === 'number' && kols[x] ? kols[x].id : typeof x === 'string' && kols.some(k => k.id === x) ? x : null); // oude vorm: index in kolommen
    const vars = (Array.isArray(d.verschillen) ? d.verschillen : []).filter(x => x && typeof x === 'object').slice(0, LIM.col).map(x => ({ a: ref(x.a), b: ref(x.b), soort: x.soort === 'dp' ? 'dp' : 'd', label: str(x.label) }));
    const regels = [];
    (Array.isArray(d.regels) ? d.regels : []).forEach(r => {
      if (!r || typeof r !== 'object' || regels.length >= LIM.row) return;
      if (!r.bron && (r.stijl === 'sep' || r.stijl === 'blank')) { regels.push({ stijl: r.stijl }); return; }
      if (!r.bron && r.stijl === 'kop') { regels.push({ stijl: 'kop', label: str(r.label) || '' }); return; }
      if (r.bron === 'obj') {
        if (['v', 'biz', 'cc'].includes(r.soort) && (R.KPIM[r.m] || R.PLALL.some(x => x.k === r.m))) regels.push({ bron: 'obj', soort: r.soort, m: r.m, stijl: STYLES.includes(r.stijl) ? r.stijl : 'n', vet: !!r.vet });
        return;
      }
      const ln = lineOf(r.bron, r.k);
      if (!ln) return;
      regels.push({ bron: r.bron, k: r.k, label: str(r.label), stijl: STYLES.includes(r.stijl) ? r.stijl : defaultStyle(r.bron, ln), vet: !!r.vet });
    });
    const kop = Array.isArray(d.kop) ? d.kop : [];
    return { id: String(d.id || 't' + cid()), naam: (str(d.naam) || L('Tabel', 'Table')).slice(0, 60), kop: [0, 1, 2].map(i => str(kop[i])), kopRegels: d.kopRegels === 2 ? 2 : 3,
      filter: okFilter(d.filter) ? d.filter : 'all', kolommen: kols, verschilTitel: str(d.verschilTitel), verschillen: vars, regels };
  }
  let DB = null;
  function load() {
    if (DB) return DB;
    let x = null;
    try { x = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { x = null; }
    let list = x && typeof x === 'object' && x.v === 1 && Array.isArray(x.tabellen) ? x.tabellen.map(norm).filter(Boolean) : null;
    if (list) { const seen = new Set(); list = list.filter(d => (seen.has(d.id) ? false : seen.add(d.id))).slice(0, LIM.tab); }
    if (!list) list = examples();
    DB = { v: 1, tabellen: list, cur: x && list.some(d => d.id === x.cur) ? x.cur : (list[0] || {}).id || null };
    S.tb.cur = DB.cur;
    return DB;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, tabellen: DB.tabellen, cur: S.tb.cur })); } catch (e) { /* geen opslag: alleen deze sessie */ } }
  const all = () => load().tabellen;
  const get = id => all().find(d => d.id === id) || null;
  const copy = d => JSON.parse(JSON.stringify(d));
  function put(def) {
    const d = norm(def);
    if (!d) return null;
    const L0 = all(), i = L0.findIndex(x => x.id === d.id);
    if (i >= 0) L0[i] = d; else if (L0.length < LIM.tab) L0.push(d); else return null;
    save();
    return d;
  }
  function del(id) { const L0 = all(), i = L0.findIndex(x => x.id === id); if (i < 0) return; L0.splice(i, 1); if (S.tb.cur === id) S.tb.cur = (L0[Math.min(i, L0.length - 1)] || L0[0] || {}).id || null; save(); }
  // Voorbeelden herstellen: de vier voorbeelden terug in hun oorspronkelijke vorm, eigen tabellen blijven staan
  function reset() {
    const L0 = all();
    examples().forEach((e, j) => { const i = L0.findIndex(x => x.id === e.id); if (i >= 0) L0[i] = e; else if (L0.length < LIM.tab) L0.splice(Math.min(j, L0.length), 0, e); });
    save();
  }

  /* ---------- Kopiëren voor Excel ---------- */
  const clean = s => String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').replace(/\u2212/g, '-'); // gewoon minteken: Excel leest het als getal (zoals de Verkenner)
  function tsv(g) {
    const lines = g.head.map(r => { const out = []; r.forEach(c => { if (c.kind === 'gap') return; out.push(clean(c.t)); for (let k = 1; k < (c.span || 1); k++) out.push(''); }); return out.join('\t'); });
    g.body.forEach(r => lines.push(r.cells.filter((c, j) => g.cols[j].kind !== 'gap').map(c => clean(c.t)).join('\t')));
    return lines.join('\n');
  }

  /* ---------- scherm Tabellen bouwen ---------- */
  S.tb = Object.assign({ cur: null, sel: null, pv: '@ver', pal: false, om: 'rate', grp: { col: 1, pl: 1, fmt: 1 } }, S.tb || {});
  const { H, raw, ACT, CHGH, V } = A;
  const curDef = () => { load(); let d = get(S.tb.cur); if (!d && all().length) { S.tb.cur = all()[0].id; d = all()[0]; } return d; };
  const selOk = d => { const s = S.tb.sel; if (!s || !d) return null; if (s.k === 'col' && d.kolommen[s.i] && !d.kolommen[s.i].leeg) return s; if (s.k === 'var' && d.verschillen[s.i]) return s; if (s.k === 'row' && d.regels[s.i]) return s; return null; };
  const PERL = () => [['Q1', 'Q1'], ['Q2', 'Q2'], ['Q3', 'Q3'], ['Q4', 'Q4'], ['FY', L('FY (jaar)', 'FY (year)')], ['YTD', L(`YTD (jan t/m ${B.MND[B.LAST]})`, `YTD (Jan to ${B.MND[B.LAST]})`)], ['REST', L('Rest van het jaar', 'Rest of the year')], ...M12.map(m => ['m' + m, A.MLONG[I().lang][m]])];
  const I = () => A.I;
  const verOpts = cur => [['@ver', L('Bekeken versie (bovenaan)', 'Version viewed (at the top)')], ['@cmp', L('Vergelijking (bovenaan)', 'Comparison (at the top)')], ...B.VERS.map(v => [v.id, v.naam]), ...(cur && !['@ver', '@cmp'].includes(cur) && !B.ver(cur) ? [[cur, L('(bestaat niet meer)', '(no longer exists)')]] : [])];
  const opt = (v, l, cur) => H`<option value="${v}"${String(v) === String(cur) ? raw(' selected') : ''}>${l}</option>`;
  const fltOpts = cur => H`${opt('all', L('Groep', 'Group'), cur)}<optgroup label="Business">${BIZ.map(b => opt(b.id, b.naam, cur))}</optgroup><optgroup label="${L('Schip', 'Vessel')}">${VES.map(v => opt(v.id, v.naam, cur))}</optgroup><optgroup label="${L('Entiteit', 'Entity')}">${(B.ENT || []).map(e => opt('ent:' + e.id, B.entName(e.id), cur))}</optgroup><optgroup label="${L('Kostenplaats', 'Cost centre')}">${CC.map(c => opt('cc:' + c.id, B.ccName(c.id), cur))}</optgroup>`;
  const STYN = () => ({ n: L('Gewoon', 'Normal'), band: L('Band (grijs)', 'Band (grey)'), sub: L('Subtotaal (lichtblauw, vet)', 'Subtotal (light blue, bold)'), tot: L('Totaal (blauw)', 'Total (blue)'), total: L('Totaal met lijnen', 'Total with lines'), kop: L('Kopregel (alleen tekst)', 'Heading (text only)') });
  // Een bouwsteen: sleepbaar, met + voor knop en toetsenbord
  const tile = (kind, spec, label, extra = {}, inner = '') => H`<div class="tb-tile${extra.cls ? ' ' + extra.cls : ''}" draggable="true" data-kind="${kind}" data-spec="${JSON.stringify(spec)}"${extra.k ? raw(` data-k="${A.esc(extra.k)}"`) : ''}${extra.per ? raw(` data-per="${A.esc(extra.per)}"`) : ''}${extra.soort ? raw(` data-soort="${A.esc(extra.soort)}"`) : ''}><span class="tb-tl">${label}</span>${inner}<button type="button" class="tb-add" data-act="tbAdd" aria-label="${L('Toevoegen', 'Add')}: ${extra.al || label}" title="${L('Toevoegen', 'Add')}">+</button></div>`;
  const grp = (id, title, body) => H`<details class="tb-pg" data-g="${id}"${S.tb.grp[id] ? raw(' open') : ''}><summary>${title}</summary><div class="tb-tiles">${body}</div></details>`;
  function palette() {
    const pv = S.tb.pv, vname = verOpts(pv).find(x => x[0] === pv), vl = vname ? vname[1] : pv;
    const cols = H`<label class="fld tb-pv">${L('Versie van de kolom', 'Version of the column')}<select data-chg="tbPv">${verOpts(pv).map(([v, l]) => opt(v, l, pv))}</select></label>
      ${['Q1', 'Q2', 'Q3', 'Q4', 'FY', 'YTD', 'REST'].map(p => tile('col', { ver: pv, per: p }, p === 'REST' ? L('Rest', 'Rest') : p, { per: p, al: `${vl} ${p}` }))}
      ${tile('col', { ver: pv, per: 'm' }, L('Maand', 'Month'), { per: 'm', cls: 'tb-wide', al: `${vl} ${L('maand', 'month')}` }, H`<select class="tb-msel" aria-label="${L('Maand', 'Month')}">${M12.map(m => opt('m' + m, B.MND[m], 'm' + B.LAST))}</select>`)}
      ${tile('col', { leeg: true }, L('Lege kolom', 'Blank column'), { per: 'leeg', cls: 'tb-wide' })}
      ${tile('var', { soort: 'd' }, L('Verschil (Δ)', 'Variance (Δ)'), { soort: 'd', cls: 'tb-wide' })}
      ${tile('var', { soort: 'dp' }, L('Verschil % (Δ %)', 'Variance % (Δ %)'), { soort: 'dp', cls: 'tb-wide' })}`;
    const rowT = (bron, k, l, cls) => tile('row', { bron, k }, l, { k, cls: 'tb-wide' + (cls ? ' ' + cls : '') });
    const om = S.tb.om;
    const objs = H`<label class="fld tb-pv">${L('Maatstaf', 'Measure')}<select data-chg="tbOm"><optgroup label="${L('Kengetallen', 'KPIs')}">${Object.keys(R.KPIM).map(k => opt(k, R.MM(k).l, om))}</optgroup><optgroup label="${L('W&V-regels', 'P&L lines')}">${R.PLALL.map(r => opt(r.k, R.rn(r), om))}</optgroup></select></label>
      ${[['v', L('Per schip', 'By vessel')], ['biz', L('Per business', 'By business')], ['cc', L('Per kostenplaats', 'By cost centre')]].map(([s, l]) => tile('row', { bron: 'obj', soort: s, m: om }, l, { soort: s, cls: 'tb-wide' }))}`;
    return H`<aside class="tb-pal card${S.tb.pal ? ' on' : ''}" aria-label="${L('Bouwstenen', 'Building blocks')}">
      <button type="button" class="btn sm tb-palb" data-act="tbPal" aria-expanded="${!!S.tb.pal}">${L('Bouwstenen', 'Building blocks')}</button>
      <h2 class="tb-palh">${L('Bouwstenen', 'Building blocks')}</h2>
      <div class="tb-pals">
      ${grp('col', L('Kolommen', 'Columns'), cols)}
      ${grp('pl', L('W&V', 'P&L'), R.PLALL.map(r => rowT('pl', r.k, R.rn(r), r.kid ? 'kid' : r.t ? 'tt' : '')))}
      ${grp('kpi', L("Vloot-KPI's en FTE", 'Fleet KPIs and FTE'), Object.keys(R.KPIM).map(k => rowT('kpi', k, R.MM(k).l)))}
      ${grp('bs', L('Balans', 'Balance sheet'), BSR().map(r => rowT('bs', r.k, r.l, r.t === 'g' ? 'tt' : '')))}
      ${grp('cf', L('Kasstroom', 'Cash flow'), CFR().map(r => rowT('cf', r.k, r.l)))}
      ${grp('obj', L('Per object', 'By object'), objs)}
      ${grp('fmt', L('Opmaak', 'Layout'), H`${tile('row', { stijl: 'kop' }, L('Kopregel (tekst)', 'Heading (text)'), { k: '_kop', cls: 'tb-wide' })}${tile('row', { stijl: 'sep' }, L('Scheidingslijn', 'Separator line'), { k: '_sep', cls: 'tb-wide' })}${tile('row', { stijl: 'blank' }, L('Lege regel', 'Blank row'), { k: '_blank', cls: 'tb-wide' })}`)}
      </div></aside>`;
  }
  const fld = (l, inner, note) => H`<label class="fld">${l}${inner}${note ? H`<span class="note">${note}</span>` : ''}</label>`;
  const txtIn = (f, v, ph, max = 60) => H`<input type="text" data-chg="tbSet" data-inp="tbTyp" data-f="${f}" value="${v == null ? '' : v}" placeholder="${ph}" maxlength="${max}" autocomplete="off">`;
  const moveB = (vert, k) => H`<div class="tb-mv">${vert
    ? H`<button type="button" class="btn sm" data-act="tbMove" data-d="-1" aria-label="${L('Omhoog', 'Up')}">↑</button><button type="button" class="btn sm" data-act="tbMove" data-d="1" aria-label="${L('Omlaag', 'Down')}">↓</button>`
    : H`<button type="button" class="btn sm" data-act="tbMove" data-d="-1" aria-label="${L('Naar links', 'Left')}">←</button><button type="button" class="btn sm" data-act="tbMove" data-d="1" aria-label="${L('Naar rechts', 'Right')}">→</button>`}<button type="button" class="btn sm" data-act="tbRem" aria-label="${L('Verwijderen', 'Remove')} ${k}">× ${L('Verwijderen', 'Remove')}</button><button type="button" class="btn sm" data-act="tbSel" data-s="" data-i="">${L('Klaar', 'Done')}</button></div>`;
  function settings(d, g) {
    const s = selOk(d);
    if (!s) {
      return H`<h2>${L('Tabel', 'Table')}</h2><p class="note">${L('Klik op een kolomkop of regel om die in te stellen.', 'Click a column header or row to set it up.')}</p>
        ${fld(L('Naam', 'Name'), txtIn('naam', naamOf(d), '', 60))}
        ${fld(L('Titel (kopregel 1)', 'Title (header row 1)'), txtIn('kop0', d.kop[0], naamOf(d)))}
        ${fld(L(`Kopregel 2${d.kopRegels === 2 ? ' (cursief)' : ''}`, `Header row 2${d.kopRegels === 2 ? ' (italic)' : ''}`), txtIn('kop1', d.kop[1], g.unit))}
        ${d.kopRegels === 3 ? fld(L('Kopregel 3 (cursief)', 'Header row 3 (italic)'), txtIn('kop2', d.kop[2], '')) : ''}
        ${fld(L('Aantal kopregels', 'Number of header rows'), H`<select data-chg="tbSet" data-f="kopRegels">${opt(3, L('3: groep, periode, versie', '3: group, period, version'), d.kopRegels)}${opt(2, L('2: periode, versie', '2: period, version'), d.kopRegels)}</select>`)}
        ${fld(L('Filter', 'Filter'), H`<select data-chg="tbSet" data-f="filter">${fltOpts(d.filter)}</select>`, L('Balans en kasstroom bestaan alleen voor de groep.', 'Balance sheet and cash flow exist for the group only.'))}
        ${fld(L('Titel verschilblok', 'Variance block title'), txtIn('verschilTitel', d.verschilTitel, L('Verschil', 'Variance')))}`;
    }
    if (s.k === 'col') {
      const k = d.kolommen[s.i], vid = verOf(k.ver), prevGap = s.i > 0 && d.kolommen[s.i - 1].leeg, n = d.kolommen.slice(0, s.i + 1).filter(x => !x.leeg).length;
      const gc = g.cols.find(c => c.ci === s.i), hd = kind => ((g.head.flat().find(c => c.ci === s.i && c.kind === kind) || {}).t || '');
      return H`<h2>${L(`Kolom ${n}`, `Column ${n}`)}</h2>${!vid ? H`<p class="tb-warn">${L('Deze versie bestaat niet meer. Kies een andere.', 'This version no longer exists. Choose another.')}</p>` : ''}
        ${fld(L('Versie', 'Version'), H`<select data-chg="tbSet" data-f="ver">${verOpts(k.ver).map(([v, l]) => opt(v, l, k.ver))}</select>`, k.ver[0] === '@' ? L('Volgt de keuze bovenaan het scherm.', 'Follows the selection at the top of the screen.') : '')}
        ${fld(L('Periode', 'Period'), H`<select data-chg="tbSet" data-f="per">${PERL().map(([v, l]) => opt(v, l, k.per))}</select>`)}
        ${fld(L('Kop boven (periode)', 'Top header (period)'), txtIn('boven', k.boven, k.boven == null ? hd('boven') : ''))}
        ${fld(L('Kop label (versie)', 'Header label (version)'), txtIn('label', k.label, k.label == null ? hd('label') : ''))}
        ${d.kopRegels === 3 ? fld(L('Groep (jaar)', 'Group (year)'), txtIn('groep', k.groep, vid ? yearOf(vid) : '')) : ''}
        <p class="note">${L('Leeg = automatisch.', 'Empty = automatic.')}${gc ? '' : ''}</p>
        ${n > 1 ? H`<label class="tb-chk"><input type="checkbox" data-chg="tbSet" data-f="gap"${prevGap ? raw(' checked') : ''}> ${L('Lege kolom ervoor', 'Blank column before')}</label>` : ''}
        ${moveB(false, L('kolom', 'column'))}`;
    }
    if (s.k === 'var') {
      const x = d.verschillen[s.i], vc = d.kolommen.filter(k => !k.leeg);
      // een verwijzing naar een kolom die niet (meer) bestaat, telt als niet gekozen
      const cOpt = c0 => { const cur = vc.some(k => k.id === c0) ? c0 : null; return H`${cur == null ? opt('', L('— kies —', '— choose —'), '') : ''}${vc.map((k, j) => opt(k.id, `${L('Kolom', 'Column')} ${j + 1}: ${(g.head.flat().find(c => c.ci === d.kolommen.indexOf(k) && c.kind === 'boven') || {}).t || ''} ${(g.head.flat().find(c => c.ci === d.kolommen.indexOf(k) && c.kind === 'label') || {}).t || ''}`, cur))}`; };
      return H`<h2>${L(`Verschil ${s.i + 1}`, `Variance ${s.i + 1}`)}</h2>
        ${fld(L('Kolom a', 'Column a'), H`<select data-chg="tbSet" data-f="a">${cOpt(x.a)}</select>`)}
        ${fld(L('min kolom b', 'minus column b'), H`<select data-chg="tbSet" data-f="b">${cOpt(x.b)}</select>`)}
        ${fld(L('Soort', 'Kind'), H`<select data-chg="tbSet" data-f="soort">${opt('d', L('Verschil (a − b)', 'Variance (a − b)'), x.soort)}${opt('dp', L('Verschil % ((a − b) ÷ |b|)', 'Variance % ((a − b) ÷ |b|)'), x.soort)}</select>`)}
        ${fld(L('Label', 'Label'), txtIn('vlabel', x.label, L('automatisch', 'automatic')))}
        ${moveB(false, L('verschil', 'variance'))}`;
    }
    const r = d.regels[s.i], val0 = !!r.bron, why = r.bron === 'obj' ? whyObj(r, d.filter) : r.bron ? whyNot(r, d.filter) : null;
    const nm = r.bron === 'obj' ? objName(r) : r.bron ? lineName(r.bron, r.k) : ({ sep: L('Scheidingslijn', 'Separator line'), blank: L('Lege regel', 'Blank row'), kop: L('Kopregel', 'Heading') })[r.stijl];
    return H`<h2>${L('Regel', 'Row')}: ${nm}</h2>${why ? H`<p class="tb-warn">${why}. ${L('De regel toont –.', 'The row shows –.')}</p>` : ''}
      ${r.bron === 'obj' ? H`<p class="note">${L(`Eén regel per object binnen het filter (${R.fname(d.filter)}).`, `One row per object within the filter (${R.fname(d.filter)}).`)}</p>` : ''}
      ${r.stijl === 'kop' && !val0 ? fld(L('Tekst', 'Text'), txtIn('label', r.label, L('Kopregel', 'Heading'))) : ''}
      ${val0 && r.bron !== 'obj' ? fld(L('Eigen label', 'Own label'), txtIn('label', r.label, lineName(r.bron, r.k)), L('Leeg = standaardnaam.', 'Empty = default name.')) : ''}
      ${val0 ? fld(L('Stijl', 'Style'), H`<select data-chg="tbSet" data-f="stijl">${STYLES.map(k => opt(k, STYN()[k], r.stijl))}</select>`) : ''}
      ${val0 ? H`<label class="tb-chk"><input type="checkbox" data-chg="tbSet" data-f="vet"${r.vet ? raw(' checked') : ''}> ${L('Vet', 'Bold')}</label>` : ''}
      ${moveB(true, L('regel', 'row'))}`;
  }
  V.tabellen = {
    render() {
      const d = curDef(), list = all();
      const bar = H`<div class="tb-bar">${list.length ? H`<label class="fld">${L('Tabel', 'Table')}<select data-chg="tbCur">${list.map(x => opt(x.id, naamOf(x), S.tb.cur))}</select></label>` : ''}
        <div class="tb-btns"><button type="button" class="btn sm" data-act="tbNew">${L('Nieuw', 'New')}</button>${d ? H`<button type="button" class="btn sm" data-act="tbDup">${L('Dupliceren', 'Duplicate')}</button><button type="button" class="btn sm" data-act="tbRen">${L('Hernoemen', 'Rename')}</button><button type="button" class="btn sm" data-act="tbDel">${L('Verwijderen', 'Delete')}</button>` : ''}<button type="button" class="btn sm" data-act="tbReset">${L('Voorbeelden herstellen', 'Restore examples')}</button></div></div>`;
      let main = H`<section class="card tb-main"><p class="note">${L('Er zijn geen tabellen. Kies Nieuw of Voorbeelden herstellen.', 'There are no tables. Choose New or Restore examples.')}</p></section>`, set = '';
      if (d) {
        const g = resolve(d);
        S.tbTSV = tsv(g);
        main = H`<section class="card tb-main" aria-label="${L('De tabel', 'The table')}">${g.warn.map(w => H`<p class="tb-warn">${w}</p>`)}
          <div class="tb-wrap">${html(g, { edit: true, sel: selOk(d) || {} })}</div>
          <p class="note tb-foot">${L('Filter', 'Filter')}: ${R.fname(d.filter)} · ${L('Fictieve cijfers', 'Fictitious figures')} · ${L('Klik op een getal voor de uitleg.', 'Click a figure for its explanation.')}</p></section>`;
        set = H`<aside class="card tb-set" aria-label="${L('Instellingen', 'Settings')}">${settings(d, g)}</aside>`;
      }
      return H`<div class="rp tbp"><div class="vh"><div><h1>${L('Tabellen bouwen', 'Build tables')}${A.info('tabellen')}</h1><p>${L('Eigen rapporttabellen in de huisstijl, voor het rapport en de presentatie', 'Your own report tables in the house style, for the report and the presentation')}</p></div>
          <div class="acts">${d ? H`<button type="button" class="btn" data-act="tbCopy">${L('Kopiëren voor Excel', 'Copy for Excel')}</button>` : ''}</div></div>
        ${A.uitleg(L('Sleep bouwstenen naar de tabel of gebruik +. Klik op een kop of regel om die in te stellen.', 'Drag building blocks into the table or use +. Click a header or row to set it up.'), L('Elke kolom is een versie met een periode; kolommen met dezelfde groep naast elkaar krijgen één groepskop. Regels komen uit de W&V, de vloot-KPI’s, de balans en de kasstroom, met een opmaak per regel. De cijfers volgen altijd de actuele stand van de versies. Wijzigingen worden direct bewaard in deze browser; een tabel kies je in Presentatie maken als slide Eigen tabel.', 'Each column is a version with a period; adjacent columns with the same group get one group header. Rows come from the P&L, the fleet KPIs, the balance sheet and the cash flow, with a style per row. The figures always follow the current state of the versions. Changes are saved straight away in this browser; in Build a presentation you pick a table as a Custom table slide.'))}
        ${bar}<div class="tb-lay">${palette()}${main}${set}</div></div>`;
    },
    after() {
      $$('#view details.tb-pg').forEach(el => el.addEventListener('toggle', () => { S.tb.grp[el.dataset.g] = el.open ? 1 : 0; }));
      // S.tb.focus: één selector of een lijst (de eerste die bestaat krijgt de focus)
      if (S.tb.focus) { const el = [].concat(S.tb.focus).map(q => A.$(q)).find(Boolean); S.tb.focus = null; if (el) el.focus({ preventScroll: true }); }
      keepScroll();
      dnd(A.$('#view .tbp'));
    }
  };
  const $$ = A.$$;
  const toast = A.toast;
  const store = d => { put(d); A.render(true); };
  // De tabel scrolt horizontaal binnen de kaart: de stand blijft bij opnieuw tekenen, en een gekozen kop of regel komt in beeld
  function keepScroll() {
    const w = A.$('#view .tb-wrap'); if (!w) return;
    if (S.tb.sx && S.tb.sx.id === S.tb.cur) w.scrollLeft = S.tb.sx.x;
    w.addEventListener('scroll', () => { S.tb.sx = { id: S.tb.cur, x: w.scrollLeft }; }, { passive: true });
    const on = w.querySelector('[aria-pressed="true"]'), c = on && on.closest('th, td');
    if (!c) return;
    const wr = w.getBoundingClientRect(), r = c.getBoundingClientRect();
    if (r.left < wr.left) w.scrollLeft -= wr.left - r.left + 8; else if (r.right > wr.right) w.scrollLeft += r.right - wr.right + 8;
  }
  // Tekstvelden: het model volgt het typen; alleen de tabel wordt (vertraagd) opnieuw getekend, zodat focus, Tab en de volgende klik blijven werken.
  // Met de muis ingedrukt wacht het tekenen tot de klik voorbij is.
  const TXTF = ['naam', 'kop0', 'kop1', 'kop2', 'verschilTitel', 'boven', 'label', 'groep', 'vlabel'];
  let RT = 0, PDOWN = false;
  document.addEventListener('pointerdown', () => { PDOWN = true; }, true);
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => { PDOWN = false; }, true));
  function redrawSoon() {
    clearTimeout(RT);
    const go = () => {
      if (PDOWN) { RT = setTimeout(go, 120); return; }
      const d = curDef(), main = A.$('#view .tb-main'), wrap = main && main.querySelector('.tb-wrap');
      if (S.route !== 'tabellen' || !d || !wrap) return;
      const g = resolve(d), sx = wrap.scrollLeft;
      S.tbTSV = tsv(g);
      main.querySelectorAll('.tb-warn').forEach(x => x.remove());
      main.insertAdjacentHTML('afterbegin', H`${g.warn.map(w => H`<p class="tb-warn">${w}</p>`)}`.s);
      wrap.innerHTML = html(g, { edit: true, sel: selOk(d) || {} }).s;
      wrap.scrollLeft = sx;
      const first = wrap.querySelector('td[data-act="rcx"]'); if (first) first.tabIndex = 0;
      const o = [...$$('#view select[data-chg="tbCur"] option')].find(x => x.value === d.id); if (o) o.textContent = naamOf(d);
    };
    RT = setTimeout(go, 250);
  }
  CHGH.tbTyp = el => { const d = curDef(); if (d && TXTF.includes(el.dataset.f)) { setField(d, el.dataset.f, el.value); put(d); redrawSoon(); } };
  const full = (d, kind) => (kind === 'row' ? d.regels.length >= LIM.row : d.kolommen.length + d.verschillen.length >= LIM.col);
  const fullMsg = kind => (kind === 'row' ? L('Maximaal 80 regels per tabel', 'At most 80 rows per table') : L('Maximaal 40 kolommen per tabel', 'At most 40 columns per table'));
  // Een bouwsteen invoegen (knop +, toetsenbord en slepen gebruiken dit ene pad). at = index of null (na het gekozen onderdeel, anders achteraan)
  function add(kind, spec, at) {
    const d = curDef();
    if (!d) return;
    if (full(d, kind)) { toast(fullMsg(kind)); return; }
    const s = selOk(d);
    if (kind === 'col') {
      const k = spec.leeg ? { id: cid(), leeg: true } : { id: cid(), ver: spec.ver || '@ver', per: PERS.includes(spec.per) ? spec.per : 'FY', boven: null, label: null, groep: null };
      const i = at != null ? at : s && s.k === 'col' ? s.i + 1 : d.kolommen.length;
      if (k.leeg) {
        const prev = d.kolommen[i - 1], next = d.kolommen[i];
        if (!prev || !next) { toast(L('Een lege kolom staat altijd tussen twee kolommen. Sleep hem ertussen, of kies een kolom en zet het vinkje Lege kolom ervoor.', 'A blank column always sits between two columns. Drag it in between, or choose a column and tick Blank column before.')); return; }
        if (prev.leeg || next.leeg) { toast(L('Daar staat al een lege kolom.', 'There is already a blank column there.')); return; }
      }
      d.kolommen.splice(i, 0, k);
      S.tb.sel = k.leeg ? S.tb.sel && S.tb.sel.k === 'col' && S.tb.sel.i >= i ? { k: 'col', i: S.tb.sel.i + 1 } : S.tb.sel : { k: 'col', i };
    } else if (kind === 'var') {
      const vc = d.kolommen.filter(k => !k.leeg), x = { a: vc[0] ? vc[0].id : null, b: vc[1] ? vc[1].id : null, soort: spec.soort === 'dp' ? 'dp' : 'd', label: null };
      const i = at != null ? at : s && s.k === 'var' ? s.i + 1 : d.verschillen.length;
      d.verschillen.splice(i, 0, x); S.tb.sel = { k: 'var', i };
      if (vc.length < 2) toast(L('Kies bij het verschil welke twee kolommen het vergelijkt.', 'Choose which two columns the variance compares.'));
    } else {
      const r = spec.bron === 'obj' ? { bron: 'obj', soort: spec.soort, m: spec.m, stijl: 'n', vet: false } : spec.bron ? { bron: spec.bron, k: spec.k, label: null, stijl: defaultStyle(spec.bron, lineOf(spec.bron, spec.k)), vet: false } : spec.stijl === 'kop' ? { stijl: 'kop', label: '' } : { stijl: spec.stijl === 'blank' ? 'blank' : 'sep' };
      const i = at != null ? at : s && s.k === 'row' ? s.i + 1 : d.regels.length;
      d.regels.splice(i, 0, r); S.tb.sel = { k: 'row', i };
    }
    store(d);
  }
  // Verplaatsen: van index i naar index j (j = de plek vóór het element dat er nu staat)
  function move(kind, i, j) {
    const d = curDef(), arr = kind === 'col' ? d.kolommen : kind === 'var' ? d.verschillen : d.regels;
    if (!arr[i] || j < 0 || j > arr.length) return;
    const [x] = arr.splice(i, 1), to = j > i ? j - 1 : j;
    arr.splice(to, 0, x); S.tb.sel = { k: kind, i: to };
    const n = put(d);
    // een lege kolom die nu vooraan of achteraan staat, valt bij het bewaren weg: de gekozen kolom zoeken op id
    if (n && kind === 'col') S.tb.sel = { k: 'col', i: n.kolommen.findIndex(k => k.id === x.id) };
    A.render(true);
  }
  // Slepen (HTML5): tegels uit de bouwstenen, kolomkoppen en regels in de tabel. De kopzone (thead.tb-hz) neemt kolommen en
  // verschillen, de regelzone (tbody.tb-rz) regels; een verkeerde zone krijgt geen preventDefault, dus geen invoeglijn en geen drop.
  // De plek volgt de cel onder de cursor: links/rechts van het midden (kolom) of boven/onder het midden (regel). Zelfde add/move als de knoppen.
  let DRAG = null;
  const clearIns = () => $$('#view .tb-ins, #view .tb-over').forEach(x => x.classList.remove('tb-ins', 'tb-ins-b', 'tb-ins-a', 'tb-over'));
  function dropAt(e) {
    if (!DRAG || !e.target.closest) return null;
    const zone = e.target.closest('#view .tb-hz, #view .tb-rz'), kind = DRAG.move || DRAG.kind, d = curDef();
    if (!zone || !d || (zone.classList.contains('tb-hz') ? kind === 'row' : kind !== 'row')) return null;
    const len = kind === 'col' ? d.kolommen.length : kind === 'var' ? d.verschillen.length : d.regels.length, attr = kind === 'col' ? 'ci' : kind === 'var' ? 'vi' : 'ri';
    let el = null, after = false;
    if (kind === 'row') {
      el = e.target.closest('tr[data-ri]');
      if (el) { const r = el.getBoundingClientRect(); after = e.clientY > r.top + r.height / 2; }
    } else {
      // de cel in de onderste kopregel boven dezelfde x (werkt ook boven een samengevoegde groepskop)
      const cells = [...zone.querySelectorAll(kind === 'col' ? 'th.tb-label[data-ci]' : 'th.tb-vl[data-vi]')];
      el = cells.find(c => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; }) || null;
      if (el) { const r = el.getBoundingClientRect(); after = e.clientX > r.left + r.width / 2; }
      else if (cells.length) {
        // tussen twee koppen (een lege kolom) of ernaast: vóór de eerstvolgende kolom, anders achter de laatste
        el = cells.find(c => c.getBoundingClientRect().left > e.clientX) || null;
        if (!el) { el = cells[cells.length - 1]; after = true; }
      }
    }
    if (!el) return { zone, at: len, kind, els: [] };
    const i = +el.dataset[attr];
    return { zone, at: after ? i + 1 : i, kind, side: after ? 'a' : 'b', els: [...zone.querySelectorAll(`[data-${attr}="${i}"]`)] };
  }
  function dnd(root) {
    if (!root || root._dnd) return;
    root._dnd = 1;
    root.addEventListener('dragstart', e => {
      const tl = e.target.closest('.tb-tile'), th = !tl && e.target.closest('th[draggable][data-ci], th[draggable][data-vi]'), tr = !tl && !th && e.target.closest('tr[draggable][data-ri]');
      const src = tl || th || tr;
      DRAG = tl ? specOf(tl) : th ? (th.dataset.ci != null ? { move: 'col', i: +th.dataset.ci } : { move: 'var', i: +th.dataset.vi }) : tr ? { move: 'row', i: +tr.dataset.ri } : null;
      if (!DRAG) return;
      src.classList.add('tb-drag');
      try { e.dataTransfer.effectAllowed = DRAG.move ? 'move' : 'copy'; e.dataTransfer.setData('text/plain', src.textContent.trim().slice(0, 60)); } catch (x) { /* oudere browser */ }
    });
    root.addEventListener('dragover', e => {
      const x = dropAt(e);
      clearIns();
      if (!x) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = DRAG.move ? 'move' : 'copy'; } catch (y) { /* oudere browser */ }
      x.zone.classList.add('tb-over');
      x.els.forEach(el => el.classList.add('tb-ins', 'tb-ins-' + x.side));
    });
    root.addEventListener('dragleave', e => { if (!e.relatedTarget || !root.contains(e.relatedTarget)) clearIns(); });
    root.addEventListener('drop', e => {
      const x = dropAt(e), D = DRAG;
      DRAG = null; clearIns(); $$('#view .tb-drag').forEach(el => el.classList.remove('tb-drag'));
      if (!x) return;
      e.preventDefault();
      if (D.move) { if (x.at !== D.i && x.at !== D.i + 1) move(D.move, D.i, x.at); }
      else add(D.kind, D.spec, x.at);
    });
    root.addEventListener('dragend', () => { DRAG = null; clearIns(); $$('#view .tb-drag').forEach(el => el.classList.remove('tb-drag')); });
  }
  const specOf = el => { const tl = el.closest('.tb-tile'); if (!tl) return null; let sp = {}; try { sp = JSON.parse(tl.dataset.spec || '{}'); } catch (e) { sp = {}; } if (sp.per === 'm') { const m = tl.querySelector('.tb-msel'); sp.per = m ? m.value : 'm' + B.LAST; } return { kind: tl.dataset.kind, spec: sp }; };
  ACT.tbAdd = el => { const x = specOf(el); if (!x) return; S.tb.focus = `#view .tb-tile[data-spec="${CSS.escape(el.closest('.tb-tile').dataset.spec)}"] .tb-add`; add(x.kind, x.spec); };
  const selQ = (k, i) => `#view [data-act="tbSel"][data-s="${k}"][data-i="${i}"]`;
  // Kiezen van een kop of regel; Klaar (zonder data-s) zet de focus terug op wat gekozen was
  ACT.tbSel = el => { const s = el.dataset.s, i = el.dataset.i === '' ? null : +el.dataset.i, prev = S.tb.sel; S.tb.sel = s ? { k: s, i } : null; S.tb.focus = s ? selQ(s, i) : prev ? selQ(prev.k, prev.i) : null; A.render(true); };
  // ← en →: een kolom wisselt van plek met de buurkolom; een lege kolom ertussen blijft als scheiding op zijn plek staan
  ACT.tbMove = el => {
    const d = curDef(), s = selOk(d); if (!s) return;
    const dd = +el.dataset.d; let j = s.i + dd;
    if (s.k === 'col') while (d.kolommen[j] && d.kolommen[j].leeg) j += dd;
    if (j < 0 || j >= (s.k === 'col' ? d.kolommen.length : s.k === 'var' ? d.verschillen.length : d.regels.length)) return;
    S.tb.focus = `#view [data-act="tbMove"][data-d="${dd}"]`;
    if (s.k !== 'col') { move(s.k, s.i, dd > 0 ? j + 1 : j); return; }
    [d.kolommen[s.i], d.kolommen[j]] = [d.kolommen[j], d.kolommen[s.i]]; S.tb.sel = { k: 'col', i: j };
    store(d);
  };
  // Verwijderen van de gekozen kop of regel; de focus gaat naar de volgende (anders de vorige), en anders naar de tabelinstellingen.
  // Een lege kolom die daardoor vooraan, achteraan of dubbel komt te staan, valt weg bij het bewaren (norm).
  ACT.tbRem = () => {
    const d = curDef(), s = selOk(d); if (!s) return;
    (s.k === 'col' ? d.kolommen : s.k === 'var' ? d.verschillen : d.regels).splice(s.i, 1);
    S.tb.sel = null;
    const n = put(d) || d, arr = s.k === 'col' ? n.kolommen : s.k === 'var' ? n.verschillen : n.regels, okI = j => !!arr[j] && !arr[j].leeg;
    let j = s.i; while (arr[j] && !okI(j)) j++;
    if (!okI(j)) { j = Math.min(s.i, arr.length) - 1; while (j >= 0 && !okI(j)) j--; }
    S.tb.focus = [...(j >= 0 && okI(j) ? [selQ(s.k, j)] : []), '#view .tb-set input', '#view .tb-set select'];
    A.render(true);
  };
  ACT.tbPal = () => { S.tb.pal = !S.tb.pal; S.tb.focus = '#view [data-act="tbPal"]'; A.render(true); };
  ACT.tbCopy = () => A.copyText(S.tbTSV || '');
  const askName = async (title, cur, okL) => { const fd = await A.ask(title, H`<label>${L('Naam', 'Name')}<input type="text" name="n" required maxlength="60" autocomplete="off" value="${cur}"></label>`, okL); const n = fd && String(fd.get('n') || '').trim(); return n || null; };
  ACT.tbNew = async () => {
    if (all().length >= LIM.tab) { toast(L('Maximaal 30 tabellen', 'At most 30 tables')); return; }
    const n = await askName(L('Nieuwe tabel', 'New table'), L('Nieuwe tabel', 'New table'), L('Maken', 'Create'));
    if (!n) return;
    const d = put({ id: 't' + cid(), naam: n, kop: [null, null, null], kopRegels: 3, filter: 'all', kolommen: [], verschilTitel: null, verschillen: [], regels: [] });
    if (d) { S.tb.cur = d.id; S.tb.sel = null; save(); } S.tb.focus = '#view [data-act="tbNew"]'; A.render(true);
  };
  ACT.tbDup = () => {
    const d = curDef(); if (!d) return;
    if (all().length >= LIM.tab) { toast(L('Maximaal 30 tabellen', 'At most 30 tables')); return; }
    const c = put({ ...copy(d), id: 't' + cid(), naam: (naamOf(d) + L(' (kopie)', ' (copy)')).slice(0, 60) });
    if (c) { S.tb.cur = c.id; S.tb.sel = null; save(); toast(L('Gedupliceerd', 'Duplicated')); } S.tb.focus = '#view [data-act="tbDup"]'; A.render(true);
  };
  ACT.tbRen = async () => { const d = curDef(); if (!d) return; const n = await askName(L('Tabel hernoemen', 'Rename table'), naamOf(d), L('Opslaan', 'Save')); if (!n) return; d.naam = n.slice(0, 60); S.tb.focus = '#view [data-act="tbRen"]'; store(d); };
  ACT.tbDel = async () => {
    const d = curDef(); if (!d) return;
    const fd = await A.ask(L(`Tabel "${naamOf(d)}" verwijderen?`, `Delete table "${naamOf(d)}"?`), H`<p>${L('De tabel verdwijnt. Een slide die hem gebruikt, toont daarna "Tabel bestaat niet meer".', 'The table is removed. A slide that uses it then shows "Table no longer exists".')}</p>`, L('Verwijderen', 'Delete'));
    if (!fd) return;
    del(d.id); S.tb.sel = null; S.tb.focus = ['#view [data-act="tbDel"]', '#view [data-act="tbNew"]']; A.render(true);
  };
  ACT.tbReset = async () => {
    const fd = await A.ask(L('Voorbeelden herstellen?', 'Restore examples?'), H`<p>${L('De vier voorbeeldtabellen gaan terug naar hun oorspronkelijke vorm. Je eigen tabellen blijven staan.', 'The four example tables return to their original form. Your own tables stay.')}</p>`, L('Herstellen', 'Restore'));
    if (!fd) return;
    reset(); if (!get(S.tb.cur)) S.tb.cur = 'vb-wv'; S.tb.sel = null; save(); S.tb.focus = '#view [data-act="tbReset"]'; A.render(true);
  };
  CHGH.tbCur = el => { if (get(el.value)) { S.tb.cur = el.value; S.tb.sel = null; save(); } A.render(true); };
  CHGH.tbPv = el => { S.tb.pv = el.value; A.render(true); };
  CHGH.tbOm = el => { S.tb.om = el.value; A.render(true); };
  // Eén veld van de instellingen toepassen op de definitie; false = niets veranderd (melding gegeven)
  function setField(d, f, v) {
    const s = selOk(d), txt = String(v).trim() === '' ? null : String(v).slice(0, 60);
    if (!s) {
      if (f === 'naam') { if (txt) d.naam = txt; }
      else if (/^kop[012]$/.test(f)) d.kop[+f[3]] = txt;
      else if (f === 'kopRegels') d.kopRegels = +v === 2 ? 2 : 3;
      else if (f === 'filter') d.filter = okFilter(v) ? v : 'all';
      else if (f === 'verschilTitel') d.verschilTitel = txt;
    } else if (s.k === 'col') {
      const k = d.kolommen[s.i];
      if (f === 'gap') {
        const has = s.i > 0 && d.kolommen[s.i - 1].leeg;
        if (v && !has) { if (full(d, 'col')) { toast(fullMsg('col')); return false; } d.kolommen.splice(s.i, 0, { id: cid(), leeg: true }); S.tb.sel = { k: 'col', i: s.i + 1 }; }
        if (!v && has) { d.kolommen.splice(s.i - 1, 1); S.tb.sel = { k: 'col', i: s.i - 1 }; }
      } else if (f === 'ver') k.ver = v; else if (f === 'per') k.per = PERS.includes(v) ? v : 'FY';
      else if (['boven', 'label', 'groep'].includes(f)) k[f] = txt;
    } else if (s.k === 'var') {
      const x = d.verschillen[s.i];
      if (f === 'a' || f === 'b') x[f] = v || null; else if (f === 'soort') x.soort = v === 'dp' ? 'dp' : 'd'; else if (f === 'vlabel') x.label = txt;
    } else {
      const r = d.regels[s.i];
      if (f === 'label') r.label = r.bron ? txt : txt || ''; else if (f === 'stijl') r.stijl = STYLES.includes(v) ? v : 'n'; else if (f === 'vet') r.vet = !!v;
    }
    return true;
  }
  CHGH.tbSet = el => {
    const d = curDef(); if (!d) return;
    const f = el.dataset.f, v = el.type === 'checkbox' ? el.checked : el.value;
    if (TXTF.includes(f)) { setField(d, f, v); put(d); redrawSoon(); return; } // bij het verlaten van het veld: niet alles opnieuw tekenen (klik en Tab blijven werken)
    if (setField(d, f, v) === false) { A.render(true); return; }
    S.tb.focus = `#view .tb-set [data-f="${f}"]`;
    store(d);
  };
  TB.ins = add; TB.mv = move; TB.cur = curDef;

  /* ---------- slide: maten en PowerPoint-tabel ---------- */
  // Startmaten bij 9 pt (spec §8): label 110 pt, cijfer 40 pt, lege kolom 8 pt, tekstkolom 200 pt. Een kolom groeit mee met de langste tekst
  // (geschat per teken, Calibri voor tekst en Segoe UI voor cijfers, 3 % speling) plus de vaste celmarge van PowerPoint (2 × 0,06 inch),
  // tot een plafond. Past het niet, dan kleiner, tot 6 pt.
  const NAT = { lab: 110, gap: 8, num: 40, var: 40, txt: 200 }, CAP = { lab: 230, num: 80, var: 80, txt: 260 }, MARG = 0.12 * 72, SLACK = 1.03;
  const EM = { num: { d: 0.56, p: 0.28, m: 0.6, pc: 0.85, sp: 0.28, u: 0.62, l: 0.52, o: 0.56 }, txt: { d: 0.51, p: 0.27, m: 0.5, pc: 0.72, sp: 0.23, u: 0.6, l: 0.46, o: 0.5 } };
  const chOf = ch => (/\d/.test(ch) ? 'd' : /[.,:;'’()]/.test(ch) ? 'p' : /[−\-–]/.test(ch) ? 'm' : ch === '%' ? 'pc' : ch === ' ' ? 'sp' : /\p{Lu}/u.test(ch) ? 'u' : /\p{Ll}/u.test(ch) ? 'l' : 'o');
  const tw = (s, pt, num, bold) => { const t = EM[num ? 'num' : 'txt']; let e = 0; for (const ch of String(s == null ? '' : s)) e += t[chOf(ch)]; return e * pt * (bold ? 1.06 : 1); };
  const rowHOf = pt => (pt * 1.22 + 1.2) / 72, sepHOf = pt => (pt * 0.6) / 72;
  const boldRow = r => !!(r.b || r.st === 'sub' || r.st === 'total' || r.st === 'kop');
  // Per kolom de tekstbreedte bij 9 pt, zonder marge (0 voor lege kolommen en tekstkolommen)
  function natural(g) {
    return g.cols.map((c, j) => {
      if (c.kind === 'gap' || c.kind === 'txt') return 0;
      let need = 0;
      g.body.forEach(r => { if (r.st !== 'sep' && r.cells[j]) need = Math.max(need, tw(r.cells[j].t, 9, c.kind !== 'lab', boldRow(r))); });
      g.head.forEach(row => { let x = 0; row.forEach(h => { const sp = h.span || 1; if (x === j && sp === 1) need = Math.max(need, tw(h.t, h.kind === 'title' ? 10.5 : 9, false, h.kind === 'title' || h.b)); x += sp; }); });
      return need;
    });
  }
  const colWOf = (c, need, pt) => (c.kind === 'gap' || c.kind === 'txt' ? (NAT[c.kind] * pt) / 9 : Math.min((CAP[c.kind] * pt) / 9 + MARG, Math.max((NAT[c.kind] * pt) / 9, ((need * pt) / 9) * SLACK + MARG)));
  // grid + vak [x, y, w, h] in inch → { pt, rowH, colW (inch), heights (inch per rij: kop, dan regels), over: { rows, cols }, n: { rows, cols, maxRows } }
  // Een tekstkolom (toelichting) krijgt de rest van de vakbreedte; een regel met lange tekst wordt hoger (geschat aantal tekstregels).
  function fit(g, box) {
    const need = natural(g), tx = g.cols.map((c, j) => (c.kind === 'txt' ? j : -1)).filter(j => j >= 0);
    const base = pt => g.cols.map((c, j) => colWOf(c, need[j], pt)), wSum = pt => base(pt).reduce((a, x) => a + x, 0);
    const widths = pt => { const w = base(pt), rest = box[2] * 72 - w.reduce((a, x) => a + x, 0); if (tx.length && rest > 0) tx.forEach(j => { w[j] += rest / tx.length; }); return w; };
    const rowsH = pt => { const w = widths(pt); return g.body.map(r => { if (r.st === 'sep') return sepHOf(pt); const ln = Math.max(1, ...tx.map(j => Math.ceil(tw(r.cells[j].t, pt, false) / Math.max(10, w[j] - MARG)))); return (ln * pt * 1.22 + 1.2) / 72; }); };
    const hOf = pt => g.head.length * rowHOf(pt) + rowsH(pt).reduce((a, x) => a + x, 0);
    let pt = 9;
    for (let p = 9; p >= 6; p -= 0.5) { pt = p; if (wSum(p) / 72 <= box[2] + 1e-9 && hOf(p) <= box[3] + 1e-9) break; }
    const over = { rows: hOf(pt) > box[3] + 1e-9, cols: wSum(pt) / 72 > box[2] + 1e-9 };
    const heights = [...g.head.map(() => rowHOf(pt)), ...rowsH(pt)];
    const maxRows = Math.max(0, Math.floor((box[3] - g.head.length * rowHOf(6)) / rowHOf(6)));
    return { pt, rowH: rowHOf(pt), colW: widths(pt).map(w => w / 72), heights, over, n: { rows: g.body.length, cols: g.cols.filter(c => c.kind !== 'lab' && c.kind !== 'gap').length, maxRows } };
  }
  // Echte PowerPoint-tabel in de huisstijl (§6.5). PptxGenJS kent geen stippellijn of dubbele lijn: sep wordt een streepjeslijn
  // van 0,75 pt (404040), total krijgt 0,75 pt boven en 1,5 pt onder.
  const XL = { FONT: 'Calibri', NUMF: 'Segoe UI', BLUE: '1F70C1', SUB: 'BDD7EE', BAND: 'F2F2F2', SEP: '404040', W: 'FFFFFF', K: '000000' };
  const HAL = { title: 'left', k1: 'left', k2: 'left', grp: 'center', vt: 'center', blank: 'center' };
  function pptx(sl, g, box, f) {
    f = f || fit(g, box);
    const no = { type: 'none' }, ln = (pt, color = XL.K, type = 'solid') => ({ type, pt, color }), none4 = [no, no, no, no];
    const rows = g.head.map(r => r.map(c => {
      if (c.kind === 'gap') return { text: '', options: { fill: { color: XL.W }, border: none4 } };
      const o = { fill: { color: XL.BLUE }, color: XL.W, bold: !!(c.b || c.kind === 'title'), italic: !!c.it, align: c.al === 'l' ? 'left' : HAL[c.kind] || 'right', fontFace: XL.FONT, fontSize: c.kind === 'title' ? f.pt + 1.5 : f.pt, border: none4 };
      if (c.span > 1) o.colspan = c.span;
      return { text: c.t || '', options: o };
    }));
    g.body.forEach(r => {
      const st = r.st, sep = st === 'sep', fill = st === 'band' ? XL.BAND : st === 'sub' ? XL.SUB : st === 'tot' ? XL.BLUE : null;
      const bold = !!(r.b || st === 'sub' || st === 'total' || st === 'kop');
      rows.push(r.cells.map((c, j) => {
        const k = g.cols[j].kind;
        if (k === 'gap') return { text: '', options: { fill: { color: XL.W }, border: none4, ...(sep ? { fontSize: 1, margin: 0 } : {}) } };
        const bb = st === 'total' ? ln(1.5) : sep && (k !== 'var' || r.sepVar) ? ln(0.75, XL.SEP, 'dash') : no;
        const o = { align: c.al === 'l' ? 'left' : 'right', fontFace: k === 'lab' || k === 'txt' ? XL.FONT : XL.NUMF, color: st === 'tot' ? XL.W : XL.K, bold, border: [st === 'total' ? ln(0.75) : no, no, bb, no] };
        if (fill) o.fill = { color: fill };
        if (sep) { o.fontSize = 1; o.margin = 0; }
        if (k === 'txt') o.valign = 'top';
        return { text: sep ? '' : c.t || '', options: o };
      }));
    });
    const w = f.colW.reduce((a, x) => a + x, 0);
    sl.addTable(rows, { x: box[0], y: box[1], w, colW: f.colW, rowH: f.heights, fontFace: XL.FONT, fontSize: f.pt, color: XL.K, valign: 'middle', margin: [0.6 / 72, 0.06, 0.6 / 72, 0.06], autoPage: false });
  }

  Object.assign(TB, { naam: naamOf, PERS, months, verOf, value, whyNot, fmt, fmtD, defaultStyle, lineOf, lineName, objects, gridOf, resolve, examples, html, tsv, norm, all, get, put, del, reset, LIM, fit, pptx });
})();
