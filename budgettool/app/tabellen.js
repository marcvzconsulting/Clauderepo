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
    if (a == null && b == null) return null;
    if (row.bron === 'bs' || row.bron === 'cf') return a == null || b == null ? null : a - b;
    return (a || 0) - (b || 0); // zoals de rapportschermen: een schip dat in één versie niet vaart telt daar als 0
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
    const per = (kind, txt, o = {}) => cols.slice(1).map(c => (c.kind === 'gap' ? { kind: 'gap', t: '' } : c.kind === 'var' ? null : { kind, t: txt(C[c.i]), ci: C[c.i].ci, ...o })).filter(Boolean);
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
      if (r.bron === 'obj') { objects(r.soort, def.filter).forEach(o => out.push({ bron: R.KPIM[r.m] ? 'kpi' : 'pl', k: r.m, f: o.f, label: o.l, stijl: r.stijl, vet: r.vet, ri })); return; }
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
      const vlabels = vars.map(x => val(x.label, x.ca && x.cb ? `${x.ca.label} vs ${x.cb.label}${x.soort === 'dp' ? ' %' : ''}` : (x.soort === 'dp' ? 'Δ %' : 'Δ')));
      const out = rows.map(r => {
        if (!r.bron) return { st: r.stijl, label: r.stijl === 'kop' ? r.label || '' : '', v: [], d: [], ri: r.ri };
        const vs = cols.map(c => (c.vid ? value(r, c.src, r.f) : null));
        const cx = cols.map((c, i) => (vs[i] == null ? '' : cxOf(r, c)));
        const d = vars.map(x => (x.ca && x.cb ? diff(r, vs[cols.indexOf(x.ca)], vs[cols.indexOf(x.cb)], x.soort) : null));
        const dcx = vars.map((x, j) => (d[j] == null || !x.ca || !x.cb ? '' : dcxOf(r, x)));
        return { st: r.stijl || 'n', b: !!r.vet, label: typeof r.label === 'string' && r.label ? r.label : lineName(r.bron, r.k), v: vs.map(v => fmt(r, v)), d: d.map((v, j) => fmtD(r, v, vars[j].soort)), cx, dcx, ri: r.ri };
      });
      const unitAuto = valRows.some(r => isMoney(r.bron)) ? L('k USD', 'USD k') : (() => { const ks = [...new Set(valRows.map(r => r.k))]; return ks.length === 1 ? R.MM(ks[0]).u : ''; })();
      return gridOf({ titel: val(def.kop[0], def.naam), kop1: val(def.kop[1], unitAuto), kop2: val(def.kop[2], ''), hr: def.kopRegels, unit: unitAuto,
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
      const cl = `tb-${c.kind}${c.b ? ' b' : ''}${c.it ? ' it' : ''}${on ? ' tb-on' : ''}`;
      const st = o.pt && c.kind === 'title' ? cqw(o.pt + 1.5) : '';
      if (c.kind === 'gap') return H`<th class="tb-gap" aria-hidden="true"></th>`;
      const drag = ed && c.ci != null && (c.kind === 'boven' || c.kind === 'label') ? raw(' draggable="true"') : '';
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

  Object.assign(TB, { PERS, months, verOf, value, whyNot, fmt, fmtD, defaultStyle, lineOf, lineName, objects, gridOf, resolve, examples, html });
})();
