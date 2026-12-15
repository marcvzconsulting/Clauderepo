// Test v5.5: scherm Balans & kasstroom (#bal) en de aansluitingen in app.js. Elke sectie op een verse pagina.
// Gebruik: node bal-ui-test.js [sectie ...]
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths'), serve = require('./lib/serve');

const SECTIONS = {
  // invoer kaart 2, logboek, ongedaan maken, vergrendelde actualmaand
  async invoer(t) {
    const { ev, ok, setCell } = t;
    ok(await ev(() => !!document.querySelector('#nav a[href="#bal"]') && !document.querySelector('#nav a[href="#bal"] .soon')), 'navigatie: Balans & kasstroom onder Plannen, geen "binnenkort"');
    ok(await ev(() => /Balans & kasstroom/.test(document.querySelector('#view h1').textContent)), 'koptekst Balans & kasstroom');
    ok(await ev(() => document.querySelectorAll('#view .kpi').length >= 3), 'drie kerncijfers in de kop');
    const c0 = await ev(() => BT.bal('FC').bs[4]);
    await setCell('capex', 4, '1.000.000');
    const c1 = await ev(() => BT.bal('FC').bs[4]);
    ok(Math.abs((c0.cash - c1.cash) - 1e6) < 0.5 && Math.abs((c1.fleet - c0.fleet) - 1e6) < 0.5, 'investering: kas −1 mln, Fleet +1 mln');
    ok(await ev(() => APP.ST.LOG[0].unit === 'bal' && APP.ST.LOG[0].regel === 'Nieuwbouw en overige vlootinvesteringen'), 'gelogd onder Balans & kasstroom');
    await t.click('#view [data-act="undo"]');
    ok(Math.abs(await ev(() => BT.bal('FC').bs[4].cash) - c0.cash) < 0.5, 'ongedaan gemaakt');
    ok(await ev(() => !document.querySelector('#view input.c[data-k="repay"][data-m="2"]') && !!document.querySelector('#view td[data-k="repay"][data-m="2"]')), 'actualmaand maart vergrendeld');
    ok(await ev(() => !!document.querySelector('#view input.c[data-k="repay"][data-m="3"]') && !!document.querySelector('#view input.c[data-k="restr"][data-m="3"]') && !!document.querySelector('#view input.c[data-k="div"][data-m="3"]')), 'aflossing, restricted cash en dividend invulbaar vanaf april');
    ok(await ev(() => !document.querySelector('#view input.c[data-k="ro:dock"]') && !!document.querySelector('#view td[data-k="ro:dock"][data-m="9"]')), 'dokkosten alleen lezen');
    // minimum liquiditeit
    await t.p.fill('#view input[data-chg="balmin"]', '12.000.000'); await t.p.press('#view input[data-chg="balmin"]', 'Tab'); await t.p.waitForTimeout(150);
    ok(await ev(() => BT.data.FC.bal.min === 12e6 && BT.bal('FC').liq[0].min === 12e6), 'minimale liquiditeit ingevuld');
    // overzichten: schakelaar en celsleutels
    ok(await ev(() => !!document.querySelector('#view [data-bx="bs:cash:q3"]') && !!document.querySelector('#view [data-bx="bs:cash:o"]') && !!document.querySelector('#view [data-bx="cf:net:q0"]') && !!document.querySelector('#view [data-bx="cf:net:y"]')), 'overzichten per kwartaal met celsleutels');
    await t.click('#view [data-act="balper"][data-v="Y"]');
    ok(await ev(() => !!document.querySelector('#view [data-bx="bs:cash:y"]') && !document.querySelector('#view [data-bx="bs:cash:q3"]')), 'overzichten per jaar');
    await t.click('#view [data-act="balper"][data-v="M"]');
    ok(await ev(() => !!document.querySelector('#view [data-bx="bs:cash:11"]') && !!document.querySelector('#view [data-bx="cf:closing:0"]')), 'overzichten per maand');
    ok(await ev(() => document.querySelector('#view [data-bx="bs:chk:11"]') && /^0$|^–$|^$/.test(document.querySelector('#view [data-bx="bs:chk:11"]').textContent.trim())), 'check-regel is 0');
    // liquiditeitsgrafiek met tabelweergave
    ok(await ev(() => !!document.querySelector('#view .chart svg')), 'liquiditeitsgrafiek getekend');
    await t.click('#view [data-act="tbl"][data-id="liq"]');
    ok(await ev(() => /Min Liquidity/.test(document.querySelector('#view .figtbl').textContent)), 'tabelweergave van de grafiek');
    // uitgangspunten
    ok(await ev(() => { const s = document.querySelector('#view .balup'); return !!s && /Fleet/.test(s.textContent) && /Niet verklaard/.test(s.textContent) && /−3\.100|-3\.100/.test(s.textContent); }), 'Uitgangspunten: toewijzing Fleet en kasverschil maart');
    ok(await ev(() => { const r = APP.unitRows('bal', 'FC'); return r.some(x => x.key === 'bal:capex') && r.some(x => x.key === 'bal:wc:trrec') && APP.rowMeta('bal:wc:trrec').ov === 1 && APP.rowMeta('bal:capex').regel === 'Nieuwbouw en overige vlootinvesteringen'; }), 'unitRows en rowMeta voor bal');
    ok(await ev(() => Math.abs(APP.unitDelta('bal', 'FC') - (BT.balClose('FC').cash - BT.balClose('BU').cash)) < 0.5), 'unitDelta = kas eind jaar tegenover de referentie');
  },
  // werkkapitaal: ankers, leeg = berekend (null), tekst geweigerd
  // niet vrij beschikbare kas en contingency reserve zijn standen: jaarkolom = december, geen jaarbedrag verdelen
  async standen(t) {
    const { ev, ok } = t;
    const num = s => +String(s).replace(/\./g, '').replace(/[^0-9-]/g, '');
    const fy = k => ev(k => { const td = document.querySelector(`#view td.fy[data-k="${k}"]`), c = td && td.closest('tr').nextElementSibling; return { own: td ? td.textContent : null, cmp: c && c.classList.contains('cmpr') ? c.querySelector('td.fy').textContent : null }; }, k);
    for (const k of ['restr', 'cont']) {
      const y = await fy(k), want = await ev(k => [BT.bal('FC').liq[11][k], BT.bal('BU').liq[11][k]], k);
      ok(num(y.own) === Math.round(want[0]) && (y.cmp == null || num(y.cmp) === Math.round(want[1])), `${k}: jaarkolom = stand december (${y.own} / ${y.cmp}; verwacht ${want.map(Math.round).join(' / ')})`);
    }
    await t.click('#view button.rowm[data-k="restr"]');
    const items = await ev(() => [...document.querySelectorAll('#pop [data-a]')].map(b => b.dataset.a));
    ok(items.length && !items.includes('spread'), 'niet vrij beschikbare kas: geen "Jaarbedrag verdelen" (' + items.join(', ') + ')');
    await ev(() => { document.getElementById('pop').hidden = true; });
    await t.click('#view button.rowm[data-k="capex"]');
    ok(await ev(() => !!document.querySelector('#pop [data-a="spread"]')), 'investeringen: wel "Jaarbedrag verdelen"');
    await ev(() => { document.getElementById('pop').hidden = true; });
    // Status & verschillen: jaar = stand december
    const r0 = await ev(() => BT.data.FC.bal.restr[11]);
    await t.setCell('restr', 11, '2.500.000');
    await ev(() => { location.hash = '#status'; }); await t.p.waitForTimeout(400);
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'stu'; el.dataset.u = 'bal'; document.querySelector('#view').appendChild(el); el.click(); }); await t.p.waitForTimeout(300);
    if (await t.p.$('[data-act="sxgall"][data-v="1"]')) await t.click('[data-act="sxgall"][data-v="1"]');
    const row = await ev(() => { const r = [...document.querySelectorAll('#view tr.sdrow')].find(x => /Niet vrij beschikbare kas/.test(x.querySelector('th').textContent)); return r ? [...r.querySelectorAll('td')].map(x => x.textContent.trim()) : null; });
    ok(row && num(row[1]) === r0 && num(row[2]) === 2500000, `Status & verschillen: jaar = stand december (${row && row.slice(1, 4).join(' | ')})`);
  },
  async werkkapitaalAnkers(t) {
    const { ev, ok, setCell } = t;
    await setCell('wc:trrec', 5, '12.000.000'); await setCell('wc:trrec', 11, '13.200.000');
    const v = await ev(() => BT.bal('FC').wc.trrec.v);
    ok(Math.abs(v[8] - (12e6 + (13.2e6 - 12e6) * 3 / 6)) < 0.5, 'lineair tussen jun en dec');
    const v3 = await ev(() => BT.bal('FC').wc.trrec);
    ok(Math.abs(v3.v[3] - (v3.v[2] + (12e6 - v3.v[2]) / 3)) < 0.5, 'lineair van maart naar jun');
    ok(await ev(() => document.querySelector('#view td.i.ov.set input.c[data-k="wc:trrec"][data-m="5"]') && !document.querySelector('#view td.i.ov.set input.c[data-k="wc:trrec"][data-m="6"]')), 'ingevulde stand gemarkeerd, berekende niet');
    await setCell('wc:trrec', 5, '');
    ok(await ev(() => BT.data.FC.bal.wc.trrec[5] === null), 'leeg = berekend (null)');
    const v2 = await ev(() => BT.bal('FC').wc.trrec);
    ok(Math.abs(v2.v[8] - (v2.v[2] + (13.2e6 - v2.v[2]) * 6 / 9)) < 0.5, 'na leegmaken lineair van maart naar dec');
    await setCell('wc:trrec', 6, 'abc');
    ok(await ev(() => /Geen geldig getal/.test(document.querySelector('#toast').textContent) && BT.data.FC.bal.wc.trrec[6] == null), 'tekst geweigerd');
    await setCell('wc:trrec', 6, '-');
    ok(await ev(() => BT.data.FC.bal.wc.trrec[6] == null), 'streepje geweigerd');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'balans sluit');
  },
  // B.bal: binnen één scherm één berekening per versie (cache), daarbuiten en na een wijziging altijd vers
  async cache(t) {
    const { ev, ok, setCell } = t;
    for (const r of ['bal', 'kas', 'start']) {
      await ev(r => { location.hash = '#' + r; }, r); await t.p.waitForTimeout(300);
      const x = await ev(() => {
        const orig = BT.bal, seen = {}; let n = 0;
        BT.bal = (v, sc) => { const y = orig(v, sc); n++; const k = v + (sc ? '|' + JSON.stringify(sc) : ''); (seen[k] = seen[k] || new Set()).add(y); return y; };
        try { APP.render(); } finally { BT.bal = orig; }
        return { n, per: Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, s.size])) };
      });
      ok(x.n >= 1 && Object.values(x.per).every(c => c === 1), `#${r}: B.bal één keer per versie berekend (${x.n} aanroepen: ${JSON.stringify(x.per)})`);
    }
    await ev(() => { location.hash = '#bal'; }); await t.p.waitForTimeout(300);
    // buiten een scherm: een directe wijziging in de data is meteen zichtbaar
    ok(await ev(() => {
      const P = BT.data.FC.bal, a = BT.bal('FC').bs[11].cash; P.capex = P.capex || Array(12).fill(null);
      const x = P.capex[6]; P.capex[6] = (+x || 0) + 1e6; const b = BT.bal('FC').bs[11].cash; P.capex[6] = x;
      return Math.abs(a - b - 1e6) < 0.5;
    }), 'buiten een scherm rekent B.bal vers');
    // binnen een scherm: dezelfde uitkomst, maar na wijzigen en ongedaan maken weer vers
    const s = await ev(() => BT.balScope(() => {
      const a = BT.bal('FC'), a2 = BT.bal('FC'), x = +((BT.data.FC.bal.capex || [])[6]) || 0;
      APP.apply([{ path: ['bal', 'capex', 6], v: x + 1e6, unit: 'bal', obj: 'Balans & kasstroom', regel: 'Nieuwbouw en overige vlootinvesteringen', m: 6, fmt: n => String(n) }], 'test', '', 'FC');
      const b = BT.bal('FC'); APP.undo(); const c = BT.bal('FC');
      return { same: a === a2, d: a.bs[11].cash - b.bs[11].cash, back: Math.abs(c.bs[11].cash - a.bs[11].cash) < 0.5 };
    }));
    ok(s.same && Math.abs(s.d - 1e6) < 0.5 && s.back, `binnen een scherm: zelfde uitkomst, na wijzigen en ongedaan maken vers (${JSON.stringify(s)})`);
    // celuitleg van een ingevulde werkkapitaalstand: 'berekend zou … zijn' laat de eigen invoer weg, ook binnen een scherm
    await setCell('wc:trrec', 5, '12.000.000');
    const exp = await ev(() => { const a = BT.data.FC.bal.wc.trrec, x = a[5]; a[5] = null; const v = BT.bal('FC').wc.trrec.v[5]; a[5] = x; return v; });
    const txt = await ev(() => BT.balScope(() => { BT.bal('FC'); document.querySelector('#view input.c[data-k="wc:trrec"][data-m="5"]').focus(); return document.querySelector('#celbar').textContent; }));
    const mt = /berekend zou ([\d.]+) zijn/.exec(txt), got = mt ? +mt[1].replace(/\./g, '') : NaN;
    ok(Math.abs(got - exp) < 1 && Math.abs(exp - 12e6) > 1, `celuitleg: berekend zonder de eigen invoer (${got} tegen ${Math.round(exp)})`);
  },
  // laagste vrije kas: overal over de forecastmaanden (zonder actuals het hele jaar), met het venster in de tekst
  async laagsteVrijeKas(t) {
    const { ev, ok } = t;
    const num = s => +String(s).replace(/\./g, '').replace(',', '.').replace('−', '-');
    // februari (actual) krijgt veel niet vrij beschikbare kas: het laagste punt over twaalf maanden ligt dan in de actuals
    const r = await ev(() => {
      const P = BT.data.FC.bal; P.restr = P.restr || Array(12).fill(null); P.restr[1] = 60e6; APP.render();
      const b = BT.bal('FC'), ms = [3, 4, 5, 6, 7, 8, 9, 10, 11], m = ms.reduce((x, k) => (b.liq[k].free < b.liq[x].free ? k : x), 3);
      const k = [...document.querySelectorAll('#view .kpi')].find(e => /Laagste vrije kas/.test(e.querySelector('h3').textContent));
      const fig = [...document.querySelectorAll('#view .figbar h2')].map(e => e.textContent).find(s => /Free Cash|vrije kas/.test(s));
      return { all: Math.min(...b.liq.map(x => x.free)), fc: b.liq[m].free, mnd: APP.B.MND[m], h3: k.querySelector('h3').textContent, v: k.querySelector('.v').firstChild.textContent, d: k.querySelector('.d').textContent, fig };
    });
    ok(r.all < r.fc - 1e6, 'opzet: het laagste punt over twaalf maanden ligt in een actualmaand');
    ok(/apr–dec/.test(r.h3), `kerncijfer noemt het venster apr–dec (${r.h3})`);
    ok(Math.abs(num(r.v) - r.fc / 1e6) < 0.051 && r.d.startsWith(r.mnd), `kerncijfer: laagste stand in apr–dec (${r.v} in ${r.d.slice(0, 12)}, verwacht ${(r.fc / 1e6).toFixed(1)} in ${r.mnd})`);
    ok(/apr–dec/.test(r.fig) && r.fig.includes(r.mnd) && !/ feb\b/.test(r.fig), `grafiektitel over apr–dec (${r.fig})`);
    // het rapport Balans & kasstroom gebruikt dezelfde kerncijfers
    await ev(() => { location.hash = '#kas'; }); await t.p.waitForTimeout(300);
    ok(await ev(() => [...document.querySelectorAll('#view .kpi h3')].some(e => /Laagste vrije kas apr–dec/.test(e.textContent))), 'rapport: kerncijfer met venster');
    // een budget heeft geen actuals: het hele jaar
    await ev(() => { APP.S.ver = 'BU'; APP.S.cmp = 'FC'; location.hash = '#bal'; }); await t.p.waitForTimeout(300);
    ok(await ev(() => [...document.querySelectorAll('#view .kpi h3')].some(e => /Laagste vrije kas jan–dec/.test(e.textContent))), 'budget: jan–dec');
  },
  // logboek: verkoopregels bewaren volledige Nederlandse maandnamen; in het Engels getoond als Engelse maandnamen
  async logEngels(t) {
    const { ev, ok } = t;
    await t.p.selectOption('#view select[data-chg="salef"][data-id="sale-6202"][data-f="m"]', '9'); await t.p.waitForTimeout(150);
    ok(await ev(() => APP.ST.LOG[0].regel === 'Verkoopmaand' && APP.ST.LOG[0].van === 'september' && APP.ST.LOG[0].naar === 'oktober'), 'verkoopmaand in het Nederlands opgeslagen');
    await ev(() => { const e = APP.ST.LOG[0]; APP.ST.LOG.unshift({ ...e, regel: 'Verkoop toegevoegd', van: '–', naar: 'juni · 4.200.000' }); });
    await ev(() => { APP.ACT.lang({ dataset: { v: 'en' } }); location.hash = '#log'; }); await t.p.waitForTimeout(300);
    const rows = await ev(() => [...document.querySelectorAll('#view tbody tr')].slice(0, 2).map(r => r.textContent));
    ok(/June · 4,200,000/.test(rows[0]) && !/juni/.test(rows[0]), 'Engels: toegevoegde verkoop met Engelse maand (' + rows[0].slice(0, 160) + ')');
    ok(await ev(() => APP.logV('september · 4.200.000', 'nl') === 'September · 4,200,000'), 'APP.logV (ook de Excel-export van het logboek) vertaalt de maand');
    ok(/September/.test(rows[1]) && /October/.test(rows[1]) && !/september|oktober/.test(rows[1]), 'Engels: verkoopmaand van en naar in het Engels (' + rows[1].slice(0, 160) + ')');
    await ev(() => { APP.ACT.lang({ dataset: { v: 'nl' } }); }); await t.p.waitForTimeout(150);
    ok(await ev(() => /oktober/.test([...document.querySelectorAll('#view tbody tr')][1].textContent)), 'Nederlands: ongewijzigd');
  },
  // verkoop verwijderen, terugzetten, verschuiven, toevoegen
  async verkoopWegEnTerug(t) {
    const { ev, ok } = t;
    // de verkoop in FC komt uit het Budget: wijzigen mag, verwijderen niet (zoals dokregels en overige activa)
    ok(await ev(() => BT.data.FC.sale['sale-6202'].src === 'BU' && !document.querySelector('#view [data-act="saledel"][data-id="sale-6202"]')), 'overgenomen verkoop: geen verwijderknop');
    await t.p.selectOption('#view select[data-chg="salef"][data-id="sale-6202"][data-f="m"]', '6'); await t.p.waitForTimeout(150);
    ok(await ev(() => BT.data.FC.fleet['6202'][1] === 6 && BT.data.FC.sale['sale-6202'].m === 6 && APP.ST.LOG[0].regel === 'Verkoopmaand'), 'verkoopmaand verschuift vlooteinde');
    await t.p.fill('#view input[data-chg="salef"][data-id="sale-6202"][data-f="opbr"]', '5.600.000'); await t.p.press('#view input[data-chg="salef"][data-id="sale-6202"][data-f="opbr"]', 'Tab'); await t.p.waitForTimeout(150);
    ok(await ev(() => BT.data.FC.sale['sale-6202'].opbr === 5.6e6 && APP.ST.LOG[0].regel === 'Opbrengst'), 'opbrengst gewijzigd en gelogd');
    ok(await ev(() => !document.querySelector('#view input[data-chg="salef"][data-f="bv"]') && /Boekwaarde/.test(document.querySelector('#view .salet').textContent)), 'boekwaarde alleen lezen');
    // toevoegen
    await t.click('#view [data-act="saleadd"]');
    await t.p.selectOption('#dlgf select[name="v"]', '6203'); await t.p.selectOption('#dlgf select[name="m"]', '7');
    await t.p.fill('#dlgf input[name="o"]', '9.000.000'); await t.p.fill('#dlgf input[name="k"]', '90.000'); await t.p.fill('#dlgf input[name="a"]', '0');
    await t.confirm();
    ok(await ev(() => { const s = BT.sales('FC').find(x => x.vid === '6203'); return !!s && s.m === 7 && s.opbr === 9e6 && s.src === 'FC' && BT.data.FC.fleet['6203'][1] === 7; }), 'verkoop Albatros toegevoegd, vlooteinde aug');
    ok(await ev(() => APP.ST.LOG[0].regel === 'Verkoop toegevoegd' && APP.ST.LOG[0].unit === 'bal'), 'gelogd: Verkoop toegevoegd');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'sluit met twee verkopen');
    // verwijderen (eigen verkoop) en terug via ongedaan maken
    const id = await ev(() => BT.sales('FC').find(x => x.vid === '6203').id);
    const res = await ev(() => BT.sales('FC').find(x => x.vid === '6203').res);
    await t.click(`#view [data-act="saledel"][data-id="${id}"]`); await t.confirm();
    ok(await ev(() => JSON.stringify(BT.data.FC.fleet['6203']) === JSON.stringify(BT.data.FC.fleet0['6203']) && !BT.sales('FC').some(x => x.vid === '6203')), 'verkoop weg: vlootperiode terug uit de vlootplanning');
    ok(await ev(() => APP.ST.LOG[0].regel === 'Verkoop verwijderd' && APP.ST.LOG[0].unit === 'bal'), 'gelogd: Verkoop verwijderd');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'sluit zonder die verkoop');
    await t.click('#view [data-act="undo"]');
    ok(await ev(r => { const s = BT.sales('FC').find(x => x.vid === '6203'); return !!s && Math.abs(s.res - r) < 0.5 && BT.data.FC.fleet['6203'][1] === 7; }, res), 'terug via ongedaan maken');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'sluit na alle wijzigingen');
  },
  // rollen, taal, Actual 2026, Budget
  async rollen(t) {
    const { ev, ok } = t;
    await ev(() => { APP.S.role = 'dir'; APP.render(); });
    ok(await ev(() => !document.querySelector('#view input.c') && !document.querySelector('#view [data-act="saleadd"]') && !document.querySelector('#view input[data-chg="balmin"]')), 'directie: alles alleen lezen');
    await ev(() => { APP.S.role = 'beheer'; APP.S.ver = 'PY'; APP.render(); });
    ok(await ev(() => /eindbalans/i.test(document.querySelector('#view').textContent) && !!document.querySelector('#view [data-bx="bs:cash:y"]') && !document.querySelector('#view input.c')), 'Actual 2026: alleen de eindbalans');
    await ev(() => { APP.S.ver = 'BU'; APP.S.cmp = 'FC'; APP.render(); });
    ok(await ev(() => !document.querySelector('#view input.c') && !!document.querySelector('#view [data-bx="cf:net:y"]')), 'Budget (definitief): alleen lezen, wel overzichten');
    await ev(() => { localStorage.setItem('bt-lang', 'en'); }); await t.p.reload(); await t.p.waitForTimeout(400);
    ok(await ev(() => /Balance sheet & cash flow/.test(document.querySelector('#view h1').textContent) && /Cash at bank/.test(document.querySelector('#view').textContent)), 'Engels: Balance sheet & cash flow, regelnamen Engels');
  },
  // Afschrijvingen & activa: kaart wordt link, keuze balansregel, stoptekst bij verkoop
  async afs(t) {
    const { ev, ok } = t;
    await ev(() => { APP.S.afsTab = 'v'; APP.S.afsBiz = 'OSV'; location.hash = '#afs'; }); await t.p.waitForTimeout(300);
    ok(await ev(() => !!document.querySelector('#view a[href="#bal"], #view [data-act="go"][data-v="bal"]') && !/Vast in dit prototype/.test(document.querySelector('#view').textContent)), 'investeringen en desinvesteringen: link naar Balans & kasstroom');
    ok(await ev(() => /gestopt na verkoop in sep/.test(document.querySelector('#view').innerHTML)), 'verkocht schip: gestopt na verkoop in sep');
    await ev(() => { APP.S.afsTab = 'oa'; APP.render(); });
    await t.click('#view [data-act="oaadd"]');
    await t.p.fill('#dlgf input[name="n"]', 'Testlicentie'); await t.p.selectOption('#dlgf select[name="cls"]', 'intang');
    await t.confirm();
    ok(await ev(() => { const x = Object.values(BT.data.FC.oa).find(r => r.naam === 'Testlicentie'); return !!x && x.cls === 'intang' && x.bv === 0; }), 'nieuw activum: Other intangible fixed assets, boekwaarde 0');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'balans sluit');
  }
};

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch(), srv = await serve(); // via http: de opslag overleeft herladen (lib/serve.js)
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx);
    await ctx.addInitScript(() => { try { /* window.name overleeft herladen, sessionStorage niet altijd */ if (!String(window.name).includes('|t55')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); window.name += '|t55'; } localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
    const p = await ctx.newPage(), errs = [], res = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(srv.url('#bal')); await p.waitForTimeout(400);
    const t = {
      p,
      ok: (c, l) => res.push([!!c, l]),
      ev: (f, a) => p.evaluate(f, a),
      click: async sel => { await p.click(sel); await p.waitForTimeout(150); },
      confirm: async () => { await p.click('#dlgf button[value="ok"]'); await p.waitForTimeout(200); },
      setCell: async (k, m, v) => { const sel = `#view input.c[data-k="${k}"][data-m="${m}"]`; await p.fill(sel, v); await p.press(sel, 'Tab'); await p.waitForTimeout(150); }
    };
    console.log(`--- ${name}`);
    try { await fn(t); } catch (e) { res.push([false, 'fout in de sectie: ' + e.message.split('\n')[0]]); }
    res.push([!errs.length, 'geen fouten in de console' + (errs.length ? ': ' + errs.join(' | ').slice(0, 300) : '')]);
    res.forEach(([c, l]) => { console.log((c ? 'OK   ' : 'FOUT ') + l); if (!c) fail++; });
    await ctx.close();
  }
  console.log(fail ? `${fail} FOUT` : 'ALLES OK');
  process.exitCode = fail ? 1 : 0;
  await b.close(); await srv.close();
})();
