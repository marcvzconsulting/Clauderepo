// Test v5.5: rekenkern voor verkoop van schepen, balans en kasstroom (via window.BT in de browser).
// Elke sectie draait op een verse pagina. Gebruik: node bal-engine-test.js [sectie ...]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const fontroute = require('./lib/fontroute'), P = require('./lib/paths');
const base = require('./fixtures/baseline-54.json');
const SAVE54 = fs.readFileSync(path.join(__dirname, 'fixtures/save-54.json'), 'utf8');
const KOPIE54 = require('./fixtures/save-54-kopie.json'); // 5.4-opslag met een forecast die uit het Budget is gekopieerd
const PAAR54 = require('./fixtures/save-54-paar.json'); // 5.4-opslag: FC4 uit FC1, ronde FC3 + Budget 2028, daarna actuals herladen

// Elke sectie: async (ev) => [[voorwaarde, label], ...]; ev(fn, arg) draait fn(B, arg) in de pagina met B = window.BT
const SECTIONS = {
  async verkoop(ev) {
    return ev((B, base) => {
      const out = [];
      const ok = (c, t) => out.push([!!c, t]);
      const s = B.sales('FC')[0], sb = B.sales('BU')[0];
      ok(s && sb && s.res === 160000 && sb.res === 420000, `boekresultaat Kluut exact (FC ${s && s.res}, BU ${sb && sb.res})`);
      ['FC', 'BU', 'PY'].forEach(v => {
        const nr = B.pl(v).nr, d = nr.map((x, m) => x - base[v].pre.nr[m]);
        ok(d.every(x => Math.abs(x) < 0.5), `netto resultaat ${v} per maand ongewijzigd (max Δ ${Math.max(...d.map(Math.abs)).toFixed(2)})`);
      });
      ok(JSON.stringify(B.data.FC.fleet['6202']) === '[0,8]' && JSON.stringify(B.data.FC.fleet0['6202']) === '[0,11]', `vlooteinde Kluut uit de verkoop (fleet ${JSON.stringify(B.data.FC.fleet['6202'])}, fleet0 ${JSON.stringify(B.data.FC.fleet0['6202'])})`);
      ok(JSON.stringify(B.data.BU.fleet['6202']) === '[0,11]', 'Budget: Kluut tot en met december in de vloot');
      ok(B.pl('FC').oiSale[8] === 160000 && B.pl('FC').oi[8] === 160000 && B.data.FC.top.oi[8] === 0, 'other income sep = boekresultaat, handmatige invoer 0');
      ok(B.saleRes('BU')[11] === 420000 && B.saleRes('BU').filter(Boolean).length === 1, 'boekresultaat Budget in december');
      ok(Math.abs(B.vesBv('FC', '6202', 8) - (5500000 - 55000 - 160000)) < 0.5, 'boekwaarde Kluut op de verkoopdatum');
      ok(B.data.FC.vbv['6104'] === 11860000 && B.data.FC.vbv['6101'] > 0 && B.data.BU.vbv['6101'] === B.data.FC.vbv['6101'] + B.data.FC.afs['6101'].bv, 'scheepsboekwaarden: Zeemeeuw in aanbouw, Budget incl. dokboekwaarde');
      // verkoopmaand verschuiven (direct op de data; de route via het scherm test bal-ui-test)
      B.data.FC.sale['sale-6202'].m = 6; B.data.FC.fleet['6202'] = B.fleetFor('FC', '6202', 6);
      const a = B.calcAfs('FC', '6202'), c = B.calcV('FC', '6202');
      ok(JSON.stringify(B.data.FC.fleet['6202']) === '[0,6]' && a.sold && a.sold.m === 6, 'verkoop in juli: vlooteinde juli');
      ok(a.sch[7] === 0 && a.dok[7] === 0 && a.schIn[7] > 0 && !c.inF[7] && !c.TR[7], 'na de verkoop geen afschrijving, geen vloot, geen trading result');
      ok(B.saleRes('FC')[6] === B.sales('FC')[0].res && !B.saleRes('FC')[8], 'boekresultaat schuift mee naar juli');
      ok(JSON.stringify(B.fleetFor('FC', '6202', null)) === '[0,11]', 'zonder verkoop: vlootperiode uit de vlootplanning');
      return out;
    }, base);
  },
  async motor(ev) {
    return ev(B => {
      const out = [], ok = (c, t) => out.push([!!c, t]);
      ['FC', 'BU'].forEach(v => {
        const b = B.bal(v);
        const mx = Math.max(...b.bs.map(x => Math.abs(x.chk)));
        ok(mx < 0.5, `${v}: balans sluit elke maand (max verschil ${mx.toFixed(2)})`);
        ok(b.bs.every((x, m) => Math.abs(x.cash - b.cf[m].closing) < 0.5), `${v}: kas uit kasstroom = kas op balans`);
        ok(b.cf.every((x, m) => Math.abs(x.opening - (m ? b.bs[m - 1].cash : b.open.cash)) < 0.5), `${v}: beginkas = vorige eindkas`);
        ok(Math.abs(b.alloc.d) < 1, `${v}: toewijzing Fleet sluit (${b.alloc.d})`);
        ok(b.open.fleet > 190e6 && b.open.fleet < 230e6 && b.open.mortgage >= 115e6 && b.open.mortgage <= 120e6, `${v}: orde van grootte Fleet ${(b.open.fleet / 1e6).toFixed(1)} mln, Mortgage ${(b.open.mortgage / 1e6).toFixed(1)} mln`);
        ok(b.open.intang > 0.2e6 && b.open.intang < 0.4e6 && b.open.othtang > 3e6 && b.open.othtang < 4e6 && Math.abs(b.open.chk) < 0.5, `${v}: overige activa en sluitende beginbalans`);
        const q = b.cf.reduce((s, c) => s + c.net + c.fx, 0);
        ok(Math.abs(b.open.cash + q - b.bs[11].cash) < 0.5, `${v}: som kasstroom jaar = mutatie kas`);
      });
      ok(B.bal('FC').open.cash === 17.4e6 && B.bal('BU').open.cash === 18e6, 'kas begin 17,4 en 18,0 mln');
      const w = B.bal('FC').wc.trrec, p = B.wcProposal('FC', 'trrec'), L = B.pl('FC');
      ok(Math.abs(p.v - w.base / (L.net[0] + L.net[1] + L.net[2]) * (L.net[9] + L.net[10] + L.net[11])) < 0.5, 'voorstel Trade receivables = verhouding × netto-omzet okt–dec');
      ok(Math.abs(w.v[11] - p.v) < 0.5 && Math.abs(w.v[5] - (w.v[2] + (p.v - w.v[2]) * 3 / 9)) < 0.5 && !w.fix[5] && w.fix[2], 'werkkapitaal lineair van maart naar het voorstel in december');
      const pb = B.wcProposal('BU', 'trpay'), Ly = B.pl('PY');
      ok(Math.abs(pb.v - B.bal('BU').open.trpay / (Ly.net[9] + Ly.net[10] + Ly.net[11]) * (B.pl('BU').net[9] + B.pl('BU').net[10] + B.pl('BU').net[11])) < 0.5, 'Budget: voorstel op basis van beginbalans en Actual 2026 okt–dec');
      ok(B.wcProposal('FC', 'stock').v === B.bal('FC').wc.stock.base, 'andere regels: voorstel = laatst bekende stand');
      ok(B.bal('PY') === null && B.balClose('PY').cash === 17.4e6 && !B.hasBal('PY'), 'Actual 2026: alleen eindbalans');
      const s = B.bal('FC'), m8 = s.cf[8];
      ok(Math.abs(m8.divest - (5500000 - 55000)) < 0.5 && Math.abs(m8.debt - (-2450000 - 3000000)) < 0.5, 'verkoop Kluut: opbrengst min kosten, aflossing bij verkoop');
      ok(Math.abs(s.cf[6].inv + 18.5e6 + B.docks('FC').reduce((t, r) => t + (+r.c[6] || 0), 0) + B.oas('FC').reduce((t, x) => t + (+x.cap[6] || 0), 0)) < 0.5 && s.cf[6].debt === 14e6, 'juli: vlootinvestering, lening Zeemeeuw');
      ok(Math.abs(s.cf[8].other - (L.fi[8] + L.fe[8] + L.tax[8] + L.oi[8] - 160000)) < 0.5, 'Other: boekresultaat is geen kas');
      ok(s.liq.every(x => Math.abs(x.free - (x.cash - 2e6)) < 0.5 && Math.abs(x.freeInc - (x.free - 3e6)) < 0.5 && x.min === 10e6), 'liquiditeit: vrije kas en minimum');
      ok(Math.abs(B.balClose('FC').cash - s.bs[11].cash) < 0.5, 'eindbalans = december');
      const why = B.balWhy('FC', 'bs', 'fleet', 8), wsum = why.slice(1).reduce((t, x) => t + x.v, why[0].v);
      ok(why.length >= 4 && Math.abs(wsum - s.bs[8].fleet) < 0.5 && why.some(x => /Kluut/.test(x.l)), 'celopbouw Fleet sep telt op en noemt Kluut');
      return out;
    });
  },
  async actuals(ev) {
    return ev(B => {
      const out = [], ok = (c, t) => out.push([!!c, t]);
      const u = B.bal('FC').unexpl;
      ok(u[2] === -3100 && !u[0] && !u[1] && u.slice(3).every(x => x == null), `kasverschil alleen in maart vóór herladen (${u.slice(0, 3).join(', ')})`);
      B.reloadAct();
      const b = B.bal('FC');
      ok(b.unexpl.slice(0, 3).every(x => !x), `na herladen geen kasverschil (${b.unexpl.slice(0, 3).join(', ')})`);
      ok(b.bs.every(x => Math.abs(x.chk) < 0.5), 'balans sluit na herladen');
      ok(B.data.FC.bal.wc.trpay[2] > 0 && B.data.FC.bal.wc.trrec[2] > 0, 'tegenboekingen in de werkkapitaalstanden');
      return out;
    });
  },
  async nieuweVersies(ev) {
    return ev(B => {
      const out = [], ok = (c, t) => out.push([!!c, t]);
      const f2 = B.addVer({ naam: 'FC2 2027', kind: 'fc', from: 'BU' });
      ok(JSON.stringify(B.bal(f2.id).open) === JSON.stringify(B.bal('FC').open), 'FC2 uit Budget: actual beginbalans');
      const u2 = B.bal(f2.id).unexpl;
      ok(!u2[0] && !u2[1] && u2[2] === B.bal('FC').unexpl[2] && Math.abs(B.bal(f2.id).alloc.d) < 1, `FC2 uit Budget: kasverschil alleen de herwaardering in maart, net als FC1 (${u2.slice(0, 3).join(', ')}); toewijzing sluit`);
      const [f3, b28] = B.addPair({ naam: 'FC3 2027', budgetNaam: 'Budget 2028', from: 'FC' });
      const c3 = B.balClose(f3.id), o28 = B.bal(b28.id).open;
      ok(['cash', 'fleet', 'mortgage', 'equity', 'trrec'].every(k => Math.abs(o28[k] - c3[k]) < 1), 'Budget 2028 begint met de eindbalans van FC3');
      ok(Math.abs(B.bal(b28.id).alloc.d) < 1, `Budget 2028: toewijzing Fleet sluit (${B.bal(b28.id).alloc.d})`);
      ok(!Object.keys(B.data[b28.id].sale).length && B.data[b28.id].bal.capex.every(x => !x) && B.data[b28.id].bal.wc.trrec.every(x => x == null) && B.data[b28.id].bal.repay.some(Boolean), 'Budget 2028: verkopen en investeringen leeg, aflossingen door');
      [f2.id, f3.id, b28.id].forEach(id => ok(B.bal(id).bs.every(x => Math.abs(x.chk) < 0.5), `${B.vn(id)} sluit`));
      return out;
    });
  },
  // de verkoop komt via het scherm (Verkoop toevoegen, dus via APP.apply), niet door de data direct te wijzigen
  async verkoopVoorDokking(ev, p) {
    await p.evaluate(() => { location.hash = '#bal'; }); await p.waitForTimeout(300);
    await p.click('#view [data-act="saleadd"]'); await p.waitForTimeout(150);
    await p.selectOption('#dlgf select[name="v"]', '6203'); await p.selectOption('#dlgf select[name="m"]', '7');
    await p.fill('#dlgf input[name="o"]', '9.000.000'); await p.fill('#dlgf input[name="k"]', '90.000');
    await p.click('#dlgf button[value="ok"]'); await p.waitForTimeout(200);
    return ev(B => {
      const out = [], ok = (c, t) => out.push([!!c, t]);
      const s = Object.values(B.data.FC.sale).find(x => x && x.vid === '6203');
      ok(s && s.m === 7 && s.opbr === 9e6 && s.kost === 90000 && s.afl === 0 && s.src === 'FC', `verkoop via het scherm vastgelegd (${JSON.stringify(s)})`);
      ok(JSON.stringify(B.data.FC.fleet['6203']) === JSON.stringify(B.fleetFor('FC', '6203', 7)) && window.APP.ST.LOG[0].regel === 'Verkoop toegevoegd', 'vlooteinde aug en gelogd');
      ok(B.calcAfs('FC', '6203').nw.slice(8).every(x => !x) && B.calcAfs('FC', '6203').sch.slice(8).every(x => !x), 'Albatros verkocht in aug: geen afschrijving daarna');
      ok(B.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5), 'balans sluit');
      return out;
    });
  },
  async migratie54(ev) {
    return ev((B, base) => {
      const out = [], ok = (c, t) => out.push([!!c, t]);
      const nr = B.pl('FC').nr;
      ok(nr.every((x, m) => m === 4 || Math.abs(x - base.FC.pre.nr[m]) < 0.5) && nr[4] > base.FC.pre.nr[4], '5.4-opslag: netto resultaat gelijk behalve de gewijzigde hire in mei');
      ok(B.data.FC.top.oi[8] === 0 && B.sales('FC')[0].res === 160000, '5.4-opslag: boekwinst Kluut telt niet dubbel');
      ok(B.hasBal('FC') && B.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5) && B.data.FC.oa['oa-erp'].cls === 'intang', '5.4-opslag: balans aanwezig en sluitend');
      return out;
    }, base);
  },
  // een forecast die in 5.4 uit het Budget is gekopieerd: krijgt de verkoop van het Budget, niet die van de forecast
  async migratie54kopie(ev) {
    return ev((B, k) => {
      const out = [], ok = (c, t) => out.push([!!c, t]), id = k.id, D = B.data[id];
      const nr = B.pl(id).nr, d = nr.map((x, m) => x - k.nr[m]), mx = Math.max(...d.map(Math.abs));
      ok(B.ver(id) && B.ver(id).from === 'BU' && B.ver(id).kind === 'fc', `${k.naam} uit het Budget geladen`);
      ok(mx < 0.5, `${k.naam}: netto resultaat per maand gelijk aan 5.4 (max Δ ${mx.toFixed(0)}, jaar Δ ${d.reduce((t, x) => t + x, 0).toFixed(0)})`);
      const s = B.sales(id);
      ok(s.length === 1 && s[0].m === 11 && Math.abs(s[0].res - 420000) < 0.5 && D.top.oi[11] === 0, `boekwinst Kluut uit de verkoop van het Budget, niet dubbel (${s.map(x => x.vid + '@' + x.m + ' ' + Math.round(x.res)).join(', ')}; other income dec ${D.top.oi[11]})`);
      ok(s.every(x => D.fleet[x.vid] && D.fleet[x.vid][1] === x.m), `vlooteinde volgt de verkoop (${s.map(x => JSON.stringify(D.fleet[x.vid])).join(', ')})`);
      const b = B.bal(id);
      ok(b.bs.every(x => Math.abs(x.chk) < 0.5) && Math.abs(b.alloc.d) < 0.5, `balans sluit, toewijzing Fleet 0 (toewijzing ${Math.round(b.alloc.d)})`);
      // de beginbalans en boekwaarden zijn die van het Budget (de bron), passend bij de gekopieerde gegevens
      ok(JSON.stringify(D.bal.open) === JSON.stringify(B.data.BU.bal.open) && D.vbv['6202'] === B.data.BU.vbv['6202'], 'beginbalans en scheepsboekwaarden van het Budget');
      return out;
    }, KOPIE54);
  },
  // 5.4-opslag met FC4 uit FC1 en de ronde FC3 + Budget 2028, daarna de actuals opnieuw geladen
  async migratie54paar(ev) {
    return ev((B, k) => {
      const out = [], ok = (c, t) => out.push([!!c, t]);
      const byN = n => B.VERS.find(v => v.naam === n), old = n => Object.values(k.vers).find(x => x.naam === n).nr;
      ['FC1 2027', 'FC4 2027', 'FC3 2027'].map(byN).forEach(v => {
        const d = B.pl(v.id).nr.map((x, m) => x - old(v.naam)[m]), mx = Math.max(...d.map(Math.abs)), b = B.bal(v.id);
        ok(mx < 0.5, `${v.naam}: netto resultaat per maand gelijk aan 5.4 (max Δ ${mx.toFixed(0)})`);
        ok(b.unexpl.every(u => u == null || Math.abs(u) < 0.5), `${v.naam}: na herladen geen kasverschil (${JSON.stringify(b.unexpl.map(u => (u == null ? u : Math.round(u))))})`);
        ok(b.bs.every(x => Math.abs(x.chk) < 0.5) && Math.abs(b.alloc.d) < 0.5, `${v.naam}: balans sluit, toewijzing Fleet 0`);
      });
      // 5.4 nam bij 'volgend jaar' de verkoopwinst van de Kluut (2027, toen other income) mee naar 2028; 5.5 laat die weg, zoals een nieuw Budget 2028
      const bu = byN('Budget 2028'), D = B.data[bu.id], d = B.pl(bu.id).nr.map((x, m) => x - old('Budget 2028')[m]);
      ok(D.top.oi[8] === 0, `Budget 2028: geen other income in augustus uit de verkoop van 2027 (${D.top.oi[8]})`);
      ok(Math.abs(d[8] + 160000) < 0.5 && d.every((x, m) => m === 8 || Math.abs(x) < 0.5), `Budget 2028: alleen augustus −160.000 tegenover 5.4 (${d.map(x => Math.round(x)).join(', ')})`);
      ok(B.bal(bu.id).bs.every(x => Math.abs(x.chk) < 0.5), 'Budget 2028: balans sluit');
      const [, nb] = B.addPair({ naam: 'FC5 2027', budgetNaam: 'Budget 2028 nieuw', from: 'FC' });
      ok(B.data[nb.id].top.oi[8] === 0, 'nieuw Budget 2028 in 5.5: ook geen other income in augustus');
      return out;
    }, PAAR54);
  }
};

(async () => {
  const want = process.argv.slice(2), b = await chromium.launch();
  let fail = 0;
  for (const [name, fn] of Object.entries(SECTIONS)) {
    if (want.length && !want.includes(name)) continue;
    const ctx = await b.newContext(); await fontroute(ctx);
    const init = { migratie54: SAVE54, migratie54kopie: KOPIE54.save, migratie54paar: PAAR54.save }[name] || null;
    await ctx.addInitScript(s => { try { if (!sessionStorage.getItem('t55')) { localStorage.clear(); if (s) localStorage.setItem('bt-proto-3', s); sessionStorage.setItem('t55', 1); } localStorage.setItem('bt-lang', 'nl'); localStorage.setItem('bt-tour', 'x'); } catch (e) {} }, init);
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(P.url('#start')); await p.waitForTimeout(400);
    const ev = (f, arg) => p.evaluate(([src, a]) => (0, eval)('(' + src + ')')(window.BT, a), [f.toString(), arg]);
    console.log(`--- ${name}`);
    let res;
    try { res = await fn(ev, p); } catch (e) { res = [[false, 'fout in de sectie: ' + e.message.split('\n')[0]]]; }
    res.push([!errs.length, 'geen fouten in de console' + (errs.length ? ': ' + errs.join(' | ').slice(0, 300) : '')]);
    res.forEach(([c, t]) => { console.log((c ? 'OK   ' : 'FOUT ') + t); if (!c) fail++; });
    await ctx.close();
  }
  console.log(fail ? `${fail} FOUT` : 'ALLES OK');
  process.exitCode = fail ? 1 : 0;
  await b.close();
})();
