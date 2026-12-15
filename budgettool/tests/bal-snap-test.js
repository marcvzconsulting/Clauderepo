// Test v5.5: Balans & kasstroom in momentopnamen, Status & verschillen, herstel, checks en checklist. Elke sectie op een verse pagina.
// Gebruik: node bal-snap-test.js [sectie ...]
const { chromium } = require('playwright');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths'), serve = require('./lib/serve');

const SECTIONS = {
  // startmomentopname, wijzigen, verschil, Status (NL/EN), herstelplan, herstel, ongedaan maken
  async momentopname(t) {
    const { ev, ok } = t;
    ok(await ev(() => { const s = APP.snap.list('bal', 'FC').find(x => x.kind === 'start'); return !!s && s.sc && s.sc['bal:min'] === 10e6 && s.sc['sale:sale-6202:m'] === 8 && s.sc['sale:sale-6202:opbr'] === 5.5e6 && s.rm['sale:sale-6202'].vid === '6202'; }), 'startmomentopname: minimum, verkoopvelden en verkoopregel');
    // wijzigen: minimum, werkkapitaal jun, verkoopmaand Kluut, nieuwe verkoop Fuut in nov
    await t.p.fill('#view input[data-chg="balmin"]', '12.000.000'); await t.p.press('#view input[data-chg="balmin"]', 'Tab'); await t.p.waitForTimeout(150);
    await t.setCell('wc:trrec', 5, '12.000.000');
    await t.p.selectOption('#view select[data-chg="salef"][data-id="sale-6202"][data-f="m"]', '7'); await t.p.waitForTimeout(150);
    await t.click('#view [data-act="saleadd"]');
    await t.p.selectOption('#dlgf select[name="v"]', '6304'); await t.p.selectOption('#dlgf select[name="m"]', '10');
    await t.p.fill('#dlgf input[name="o"]', '4.000.000'); await t.confirm();
    ok(await ev(() => BT.data.FC.bal.min === 12e6 && BT.data.FC.bal.wc.trrec[5] === 12e6 && BT.data.FC.sale['sale-6202'].m === 7 && BT.sales('FC').some(x => x.vid === '6304' && x.m === 10)), 'vier wijzigingen doorgevoerd');
    const rows = await ev(() => { const s = APP.snap.list('bal', 'FC').find(x => x.kind === 'start'); return APP.snap.diff(s, APP.snap.cur('bal', 'FC')).map(r => ({ key: r.key, m: r.m, old: r.old, nu: r.nu, regel: r.regel, obj: r.obj })); });
    const has = (k, o, n) => rows.some(r => r.key === k && r.old === o && r.nu === n);
    ok(has('bal:min', '10.000.000', '12.000.000') && has('sale:sale-6202:m', 'sep', 'aug') && rows.some(r => r.regel === 'Verkoop toegevoegd' && r.obj === 'Fuut' && /^Fuut · nov · 4\.000\.000$/.test(r.nu)), 'Status toont instelling, verkoopmaand en nieuwe verkoop: ' + rows.filter(r => r.m == null).map(r => `${r.key}|${r.old}|${r.nu}`).join(' ; '));
    ok(rows.some(r => r.key === 'bal:wc:trrec' && r.m === 5 && r.old === null && r.nu === 12e6), 'lege werkkapitaalmaand als berekend (null)');
    ok(!rows.some(r => r.key.startsWith('sale:sale-6304') && !r.key.endsWith(':add')), 'velden van de nieuwe verkoop niet apart');
    // Status & verschillen
    await ev(() => { location.hash = '#status'; }); await t.p.waitForTimeout(400);
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'stu'; el.dataset.u = 'bal'; document.querySelector('#view').appendChild(el); el.click(); }); await t.p.waitForTimeout(300);
    if (await t.p.$('[data-act="sxgall"][data-v="1"]')) await t.click('[data-act="sxgall"][data-v="1"]');
    const txt = (await t.p.textContent('#view')).replace(/\s+/g, ' ');
    ok(/Minimale liquiditeit/.test(txt) && /10\.000\.000 → wordt 12\.000\.000/.test(txt) && /Verkoopmaand/.test(txt) && /sep → wordt aug/.test(txt) && /Verkoop toegevoegd/.test(txt), 'Status toont minimum, verkoopmaand en nieuwe verkoop');
    // Engels
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'lang'; el.dataset.v = 'en'; document.querySelector('#view').appendChild(el); el.click(); }); await t.p.waitForTimeout(300);
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'stu'; el.dataset.u = 'bal'; document.querySelector('#view').appendChild(el); el.click(); }); await t.p.waitForTimeout(300);
    if (await t.p.$('[data-act="sxgall"][data-v="1"]')) await t.click('[data-act="sxgall"][data-v="1"]');
    const en = (await t.p.textContent('#view')).replace(/\s+/g, ' ');
    ok(/Sale added/.test(en) && /Minimum liquidity/.test(en) && /Month of sale/.test(en) && /Sep → becomes Aug/.test(en) && /Fuut · Nov · 4,000,000/.test(en), 'Status in het Engels');
    await ev(() => { const el = document.createElement('button'); el.dataset.act = 'lang'; el.dataset.v = 'nl'; document.querySelector('#view').appendChild(el); el.click(); }); await t.p.waitForTimeout(300);
    // herstelplan
    const sid = await ev(() => APP.snap.list('bal', 'FC').find(x => x.kind === 'start').id);
    await ev(id => { const el = document.createElement('button'); el.dataset.act = 'srest'; el.dataset.id = id; document.querySelector('#view').appendChild(el); el.click(); }, sid); await t.p.waitForTimeout(300);
    const plan = (await t.p.textContent('#dlg')).replace(/\s+/g, ' ');
    ok(/minimale liquiditeit wordt weer 10\.000\.000/.test(plan) && /verkoopmaand wordt weer sep/.test(plan) && /Fuut[^.]*wordt verwijderd/.test(plan), 'herstelplan noemt minimum, verkoopmaand en verkoop: ' + plan.slice(0, 400));
    await ev(() => document.getElementById('dlg').close()); await t.p.waitForTimeout(150);
    // herstel
    const n = await ev(id => APP.snap.restore(id), sid);
    ok(n >= 4 && await ev(() => BT.data.FC.bal.min === 10e6 && BT.data.FC.bal.wc.trrec[5] == null && BT.data.FC.sale['sale-6202'].m === 8 && JSON.stringify(BT.data.FC.fleet['6202']) === '[0,8]' && !BT.sales('FC').some(x => x.vid === '6304') && JSON.stringify(BT.data.FC.fleet['6304']) === JSON.stringify(BT.data.FC.fleet0['6304'])), `herstel (${n}): minimum, werkkapitaal, verkoopmaand, vloot en nieuwe verkoop terug`);
    ok(await ev(() => { const l = APP.ST.LOG.slice(0, 10); return l.some(e => e.regel === 'Minimale liquiditeit' && e.naar === '10.000.000') && l.some(e => e.regel === 'Verkoop verwijderd' && e.obj === 'Fuut') && l.some(e => e.regel === 'Verkoopmaand' && e.naar === 'sep'); }), 'logboek heeft de herstelregels');
    ok(await ev(() => { const s = APP.snap.list('bal', 'FC').find(x => x.kind === 'start'); return APP.snap.diff(s, APP.snap.cur('bal', 'FC')).length === 0 && APP.snap.list('bal', 'FC')[0].kind === 'herstel'; }), 'na herstel geen verschil met de start; herstel-momentopname gemaakt');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'balans sluit na herstel');
    await ev(() => APP.undo()); await t.p.waitForTimeout(150);
    ok(await ev(() => BT.sales('FC').some(x => x.vid === '6304') && BT.data.FC.fleet['6304'][1] === 10 && BT.data.FC.sale['sale-6202'].m === 7 && JSON.stringify(BT.data.FC.fleet['6202']) === '[0,7]'), 'ongedaan maken zet de wijzigingen en de vloot terug');
  },
  // verwijderde verkoop komt terug met herstel
  async verkoopTerug(t) {
    const { ev, ok } = t;
    await t.click('#view [data-act="saleadd"]');
    await t.p.selectOption('#dlgf select[name="v"]', '6304'); await t.p.selectOption('#dlgf select[name="m"]', '10');
    await t.p.fill('#dlgf input[name="o"]', '4.000.000'); await t.confirm();
    const s1 = await ev(() => APP.snap.take('bal', 'FC', 'indiening').id);
    const id = await ev(() => BT.sales('FC').find(x => x.vid === '6304').id);
    await t.click(`#view [data-act="saledel"][data-id="${id}"]`); await t.confirm();
    ok(await ev(() => !BT.sales('FC').some(x => x.vid === '6304')), 'verkoop Fuut verwijderd');
    const rows = await ev(s => APP.snap.diff(APP.snap.get(s), APP.snap.cur('bal', 'FC')).filter(r => r.txt).map(r => `${r.regel}|${r.old}|${r.nu}`), s1);
    ok(rows.length === 1 && /^Verkoop verwijderd\|Fuut · nov · 4\.000\.000\|–$/.test(rows[0]), 'verschil: Verkoop verwijderd ' + rows.join(' ; '));
    await ev(s => APP.snap.restore(s), s1);
    ok(await ev(() => { const x = BT.sales('FC').find(y => y.vid === '6304'); return !!x && x.m === 10 && x.opbr === 4e6 && x.src === 'FC' && BT.data.FC.fleet['6304'][1] === 10; }), 'herstel zet de verkoop en het vlooteinde terug');
    ok(await ev(() => APP.ST.LOG.slice(0, 5).some(e => e.regel === 'Verkoop teruggezet' && e.obj === 'Fuut')), 'gelogd: Verkoop teruggezet');
  },
  // controles van Balans & kasstroom en de bestaande dokcheck na een verkoop
  async checks(t) {
    const { ev, ok } = t;
    const ck = () => ev(() => { const c = APP.checkUnit('bal', 'FC'); return { err: c.err.map(x => x.t), warn: c.warn.filter(x => !x.info).map(x => x.t), info: c.warn.filter(x => x.info).map(x => x.t), go: [...c.err, ...c.warn].every(x => x.go === 'bal') }; });
    let c = await ck();
    ok(!c.err.length && c.go, 'begin: geen fouten, alles linkt naar Balans & kasstroom');
    ok(c.warn.some(x => /^Werkkapitaalvoorstel niet beoordeeld: december leeg bij Trade receivables en Trade payables$/.test(x)), 'werkkapitaal niet beoordeeld: ' + c.warn.join(' ; '));
    ok(c.info.some(x => /maart/.test(x) && /3\.100/.test(x) && /laad de actuals opnieuw/.test(x)), 'melding kasverschil maart vóór herladen: ' + c.info.join(' ; '));
    // aflossing hoger dan de leningstand
    await ev(() => { BT.data.FC.sale['sale-6202'].afl = 2e8; });
    c = await ck();
    ok(c.err.some(x => /^Kluut: aflossing bij verkoop 200\.000\.000 is hoger dan de leningstand /.test(x)), 'aflossing te hoog: ' + c.err.join(' ; '));
    await ev(() => { BT.data.FC.sale['sale-6202'].afl = 3e6; });
    // onder het minimum
    await ev(() => { for (let m = 3; m < 12; m++) BT.data.FC.bal.restr[m] = 20e6; });
    c = await ck();
    ok(c.warn.some(x => /^Free Cash excl\. Contingency Reserve onder Min Liquidity in apr, mei/.test(x)), 'onder het minimum: ' + c.warn.join(' ; '));
    await ev(() => { for (let m = 3; m < 12; m++) BT.data.FC.bal.restr[m] = 0; });
    // boekwinst dubbel
    await ev(() => { BT.data.FC.top.oi[8] = 50000; });
    c = await ck();
    ok(c.warn.some(x => x === 'Kluut: boekwinst mogelijk dubbel; in sep staat ook other income met de hand'), 'boekwinst dubbel');
    await ev(() => { BT.data.FC.top.oi[8] = 0; });
    // toewijzing Fleet
    await ev(() => { BT.data.FC.vbv['6101'] += 5000; });
    c = await ck();
    ok(c.warn.some(x => x === 'De toewijzing van Fleet sluit niet aan (5.000)'), 'toewijzing Fleet');
    await ev(() => { BT.data.FC.vbv['6101'] -= 5000; });
    // balans sluit niet
    await ev(() => { BT.data.FC.bal.open.cash += 1000; });
    c = await ck();
    ok(c.err.some(x => x === 'De balans sluit niet in jan (verschil 1.000)'), 'balans sluit niet: ' + c.err.join(' ; '));
    await ev(() => { BT.data.FC.bal.open.cash -= 1000; });
    // Checks-scherm: soort Balans & kasstroom, melding blokkeert niet
    await ev(() => { location.hash = '#checks'; }); await t.p.waitForTimeout(400);
    const txt = (await t.p.textContent('#view')).replace(/\s+/g, ' ');
    ok(/Balans & kasstroom/.test(txt) && /melding/i.test(txt) && /laad de actuals opnieuw/.test(txt), 'Checks toont de soort en de melding');
    // na herladen van de actuals: melding zonder verwijzing (geen kasverschil meer)
    await ev(() => { BT.reloadAct(); });
    c = await ck();
    ok(!c.info.length, 'na herladen geen kasverschil: ' + c.info.join(' ; '));
    // Engels
    await ev(() => { localStorage.setItem('bt-lang', 'en'); }); await t.p.reload(); await t.p.waitForTimeout(400);
    c = await ck();
    ok(c.warn.some(x => /^Working capital proposal not reviewed: December empty for Trade receivables and Trade payables$/.test(x)), 'Engels: ' + c.warn.join(' ; '));
    await ev(() => { localStorage.setItem('bt-lang', 'nl'); });
  },
  // bestaande dokcheck: Albatros verkocht in aug, dokking in okt
  async dokNaVerkoop(t) {
    const { ev, ok } = t;
    await t.click('#view [data-act="saleadd"]');
    await t.p.selectOption('#dlgf select[name="v"]', '6203'); await t.p.selectOption('#dlgf select[name="m"]', '7');
    await t.p.fill('#dlgf input[name="o"]', '9.000.000'); await t.confirm();
    ok(await ev(() => APP.checkUnit('dock', 'FC').err.some(x => /^Albatros .*dokdagen in okt, maar het schip is dan niet in de vloot$/.test(x.t))), 'dokdagen na de verkoop: fout bij Dokkingen');
    ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'balans sluit');
  },
  // checklist: stap Balans & kasstroom in fase Invullen, eigenaar Thomas de Graaf
  async checklist(t) {
    const { ev, ok } = t;
    await ev(() => { location.hash = '#proces'; }); await t.p.waitForTimeout(400);
    const txt = (await t.p.textContent('#view')).replace(/\s+/g, ' ');
    ok(/Balans & kasstroom ingevuld en beoordeeld/.test(txt), 'checklist heeft de stap');
    ok(/werkkapitaal nog niet beoordeeld/i.test(txt), 'stap noemt het open punt werkkapitaal: ' + (txt.match(/Balans & kasstroom ingevuld en beoordeeld.{0,200}/) || [''])[0]);
    // werkkapitaal december invullen en liquiditeit in orde: stap in orde
    await ev(() => { BT.data.FC.bal.wc.trrec[11] = BT.bal('FC').wc.trrec.prop; BT.data.FC.bal.wc.trpay[11] = BT.bal('FC').wc.trpay.prop; APP.render(); });
    const txt2 = (await t.p.textContent('#view')).replace(/\s+/g, ' ');
    ok(/verkopen, investeringen en financiering ingevuld; werkkapitaal beoordeeld; liquiditeit boven het minimum/i.test(txt2), 'stap in orde: ' + (txt2.match(/Balans & kasstroom ingevuld en beoordeeld.{0,200}/) || [''])[0]);
  },
  // 5.4-opslag: Balans & kasstroom krijgt een startmomentopname
  async opslag54(t) {
    const { ev, ok } = t;
    await ev(() => APP.save()); await ev(() => { const x = JSON.parse(localStorage.getItem('bt-proto-3')); x.SNAP = x.SNAP.filter(s => s.unit !== 'bal'); localStorage.setItem('bt-proto-3', JSON.stringify(x)); });
    await t.p.reload(); await t.p.waitForTimeout(400);
    ok(await ev(() => { const s = APP.snap.list('bal', 'FC'); return s.length === 1 && s[0].kind === 'start' && s[0].sc['bal:min'] === 10e6; }), 'startmomentopname aangemaakt bij het laden');
  }
};

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch(), srv = await serve(); // via http: de opslag overleeft herladen (lib/serve.js)
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await fontroute(ctx);
    await ctx.addInitScript(() => { try { /* window.name overleeft herladen, sessionStorage niet altijd */ if (!String(window.name).includes('|t55s')) { localStorage.clear(); localStorage.setItem('bt-lang', 'nl'); window.name += '|t55s'; } localStorage.setItem('bt-tour', 'x'); } catch (e) {} });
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
