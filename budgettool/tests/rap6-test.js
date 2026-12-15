// Test rapport v6 (versie 5.0): template-termen, KPI per business incl. CTV, zoekbare scheepskeuze, rang, dagencheck,
// brugstap Hire per day, crewplan op FTE, begrippen en release notes. Alle cijfers en namen zijn verzonnen.
// Gebruik: node rap6-test.js   (vanuit budgettool/tests)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const url = 'file://' + require('./lib/paths').INDEX;
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'OK   ' : 'FAIL ') + msg); if (!c) fails++; };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const IGN = /excel\.js|Illegal continue/; // fout in excel.js (EXCEL-agent) negeren

async function page(b, lang, vp = { width: 1280, height: 900 }) {
  const ctx = await b.newContext({ viewport: vp });
  await require('./lib/fontroute')(ctx);
  await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('t6')) { localStorage.clear(); sessionStorage.setItem('t6', '1'); } localStorage.setItem('bt-lang', l); } catch (e) {} }, lang);
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', e => { if (!IGN.test(e.message + e.stack)) p.errs.push('pageerror: ' + e.message); });
  p.on('console', m => { if (m.type() === 'error' && !IGN.test(m.text())) p.errs.push('console: ' + m.text()); });
  return p;
}
const go = async (p, r) => { await p.evaluate(r => { location.hash = r; }, r); await p.waitForTimeout(250); };
const allTables = p => p.evaluate(() => { document.querySelectorAll('button[data-act="tbl"]').forEach(x => (APP.S.tbl[x.dataset.id] = true)); APP.render(true); });
const noTables = p => p.evaluate(() => { APP.S.tbl = {}; APP.render(true); });
const panel = p => p.evaluate(() => {
  const box = document.querySelector('#hpop:not([hidden]) .cxbox');
  if (!box) return null;
  const b = box.querySelector('.cxv b'), t = box.querySelector('table.cxt');
  const o = { vs: b.textContent.trim(), v: parseFloat(b.dataset.v), src: (box.querySelector('.cxs:last-of-type p') || {}).textContent || '', hasSrc: [...box.querySelectorAll('h3')].some(h => /Bron|Source/.test(h.textContent)), txt: box.textContent };
  if (t) {
    const rows = [...t.tBodies[0].rows].map(r => parseFloat(r.dataset.v)), mul = +t.dataset.mul || 1;
    o.op = t.dataset.op; o.n = rows.length; o.tot = t.tFoot ? parseFloat(t.tFoot.rows[0].dataset.v) : null;
    o.calc = o.op === 'sum' ? rows.reduce((a, x) => a + x, 0) : o.op === 'avg' ? rows.reduce((a, x) => a + x, 0) / rows.length : o.op === 'diff' ? rows[0] - rows[1] : o.op === 'div' ? (rows[1] ? (rows[0] / rows[1]) * mul : 0) : o.op === 'dp' ? ((rows[0] - rows[1]) / Math.abs(rows[1])) * 100 : NaN;
  }
  return o;
});
const OLD = /Vlootresultaat|vlootresultaat|[Vv]essel result|[Dd]agtarie|[Dd]ay rate|[Oo]ff-hire|opexd\b|[Bb]ezetting|[Uu]tilisation/;
async function sweep(p, label, sel = '#view td[data-act="rcx"]', max = 140) {
  const cells = await p.$$(sel);
  const step = Math.max(1, Math.floor(cells.length / max));
  let n = 0, bad = [], tbl = 0, kinds = {};
  for (let i = 0; i < cells.length; i += step) {
    const c = cells[i];
    if (!(await c.isVisible())) continue;
    await c.scrollIntoViewIfNeeded();
    await c.click();
    const o = await panel(p), ct = (await c.textContent()).trim(), cx = await c.getAttribute('data-cx');
    const k = cx.split('|')[0]; kinds[k] = (kinds[k] || 0) + 1;
    n++;
    if (!o) { bad.push(`${cx}: geen venster`); continue; }
    if (o.vs !== ct) bad.push(`${cx}: cel ${ct} ≠ venster ${o.vs}`);
    if (!o.hasSrc || !o.src.trim()) bad.push(`${cx}: geen bron`);
    if (OLD.test(o.txt)) bad.push(`${cx}: oude term: ${o.txt.match(OLD)[0]}`);
    if (o.op && k !== 'gen') { tbl++; if (!near(o.calc, o.v)) bad.push(`${cx}: opbouw ${o.op} ${o.calc} ≠ ${o.v}`); if (o.tot != null && !near(o.tot, o.v)) bad.push(`${cx}: totaal ${o.tot} ≠ ${o.v}`); }
    await p.keyboard.press('Escape');
  }
  ok(n > 0 && !bad.length, `${label}: ${n} cellen, ${tbl} met opbouw (${Object.entries(kinds).map(([a, b]) => a + ' ' + b).join(', ')})${bad.length ? '\n     ' + bad.slice(0, 6).join('\n     ') : ''}`);
  return kinds;
}

(async () => {
  const b = await chromium.launch();
  const p = await page(b, 'nl');
  await p.goto(url + '#kpi'); await p.waitForTimeout(600);

  /* 0. Sleutels: elke A.info- en A.term-sleutel uit rapport.js en help.js bestaat */
  const src = ['rapport.js', 'help.js'].map(f => fs.readFileSync(path.join(require('./lib/paths').APP, f), 'utf8')).join('\n');
  const iks = [...new Set([...src.matchAll(/A\.info\('([^']+)'\)/g)].map(m => m[1]).concat(['r-def-util', 'r-def-tce', 'r-def-opexd', 'r-def-tr']))];
  const tks = [...new Set([...src.matchAll(/A\.term\('([^']+)'/g)].map(m => m[1]).concat(...[...src.matchAll(/terms: \[([^\]]*)\]/g)].map(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]))))];
  const miss = await p.evaluate(([iks, tks]) => ({ i: iks.filter(k => !APP.help.REG[k]), t: tks.filter(k => !APP.help.TERMS[k]) }), [iks, tks]);
  ok(!miss.i.length && !miss.t.length, `${iks.length} info-sleutels en ${tks.length} begripsleutels bestaan${miss.i.length || miss.t.length ? ': ontbreekt ' + miss.i.concat(miss.t).join(', ') : ''}`);
  const sch = await p.evaluate(() => ['in.vov', 'in.ves', 'in.vdays', 'in.vfix', 'in.vview'].filter(k => !APP.help.REG[k]));
  ok(!sch.length, 'uitleg voor de pagina Schepen (in.vov, in.ves, in.vdays, in.vfix, in.vview) geregistreerd');
  // oude termen in de uitleg en begrippen uit deze twee bestanden
  const myReg = [...src.matchAll(/^\s{4}'?([a-z][\w.-]*)'?: \{ t: \[/gm)].map(m => m[1]);
  const oldHelp = await p.evaluate(([keys, re]) => { const R = new RegExp(re), out = []; keys.forEach(k => { const x = APP.help.REG[k] || APP.help.TERMS[k]; if (!x) return; const s = JSON.stringify([x.t, x.d, x.what, x.how, x.good]); if (R.test(s)) out.push(k + ': ' + s.match(R)[0]); }); return out; }, [myReg, OLD.source]);
  ok(!oldHelp.length, `${myReg.length} uitleg-items en begrippen zonder oude termen${oldHelp.length ? ': ' + oldHelp.join(' · ') : ''}`);
  const stvr = await p.evaluate(() => ({ t: APP.help.REG['st.vr'].t, how: APP.help.REG['st.vr'].how[0] }));
  ok(stvr.t[0] === 'Trading result excl. fees' && /net revenue excl\. IC fees min operating expenses excl\. fees van alle schepen \(TRX\), vóór G&A en afschrijvingen/i.test(stvr.how) && /geëlimineerd/.test(stvr.how), 'st.vr: Trading result excl. fees, ' + stvr.how.slice(0, 120));

  /* 1. KPI per business incl. Crew Transfer */
  const K = await p.evaluate(() => {
    const B = APP.B, M12 = [...Array(12).keys()], ids = b => B.VES.filter(v => b === 'all' || v.biz === b).map(v => v.id);
    const rows = [...document.querySelector('table.kbt').tBodies[0].rows].map(r => ({ n: r.cells[0].textContent.trim(), c: [...r.cells].slice(1).map(x => x.textContent.trim()) }));
    const ex = b => { const T = B.sumV('FC', ids(b)); return { util: APP.F.p(B.spanT('UTIL', T, M12)), tce: APP.F.n(B.spanT('TCE', T, M12)), opexd: APP.F.n(B.spanT('OPEXPD', T, M12)) }; };
    const hk = [...document.querySelectorAll('table.kbt thead button.info')].map(x => x.dataset.k);
    return { rows, ctv: ex('CTV'), all: ex('all'), hk, nCtv: ids('CTV').length, h1: document.querySelector('#view h1').textContent.trim() };
  });
  ok(K.rows.map(r => r.n).join(' | ') === 'Tankers | Offshore Support | Emergency Response | Crew Transfer | Totaal vloot', 'businesstabel: ' + K.rows.map(r => r.n).join(' | '));
  const ctv = K.rows[3].c, tot = K.rows[4].c;
  ok(ctv[1] === K.ctv.util && ctv[3] === K.ctv.tce && ctv[5] === K.ctv.opexd, `Crew Transfer = template-ratio’s uit B.sumV: Utilization ${ctv[1]}, TCE ${ctv[3]}, Opex/dag ${ctv[5]} (verwacht ${K.ctv.util}, ${K.ctv.tce}, ${K.ctv.opexd})`);
  ok(tot[1] === K.all.util && tot[3] === K.all.tce && tot[5] === K.all.opexd, `Totaal vloot = template-ratio’s: ${tot[1]}, ${tot[3]}, ${tot[5]}`);
  ok(K.hk.join(',') === 'r-def-util,r-def-tce,r-def-opexd,r-def-tr', 'i-knoppen met de nieuwe definities: ' + K.hk.join(', '));
  ok(/^Utilization vloot/.test(K.h1) && !OLD.test(K.h1), 'kop: ' + K.h1);
  await p.click('table.kbt button[data-act="info"][data-k="r-def-tce"]'); await p.waitForTimeout(100);
  const defT = await p.evaluate(() => document.querySelector('#hpop').textContent);
  ok(/Net revenue/.test(defT) && /Operational days/.test(defT), 'uitleg TCE (per day) = Net revenue ÷ Operational days');
  await p.keyboard.press('Escape');
  const kbm = await p.evaluate(() => ({ p: document.querySelectorAll('.kbm .kbp').length, r: document.querySelectorAll('.kbm .kbr').length, t: document.querySelector('#view button[data-act="tbl"][data-id="kpibiz"]') != null }));
  ok(kbm.p === 3 && kbm.r === 12 && kbm.t, `kleine veelvouden: ${kbm.p} panelen × 4 businesses, met tabelweergave`);
  // kpibar met 46 schepen: beste en slechtste 8 plus gat, tabelweergave compleet
  const kb = await p.evaluate(() => ({ bars: document.querySelectorAll('#view .hbars .hb:not(.gap)').length, gap: document.querySelectorAll('#view .hbars .hb.gap').length, tog: !!document.querySelector('#view button[data-k="kpiBar"]') }));
  ok(kb.bars === 16 && kb.gap === 1 && kb.tog, `staafdiagram per schip: ${kb.bars} staven en ${kb.gap} gat-regel, met knop voor alle schepen`);
  await allTables(p);
  const kbRows = await p.evaluate(() => { const fig = document.querySelector('#view button[data-act="tbl"][data-id="kpibar"]').closest('section, figure'); const t = fig.querySelector('table'); return t ? t.tBodies[0].rows.length : 0; });
  const nOn = await p.evaluate(() => APP.B.VES.filter(v => APP.R.mv('FC', 'util', v.id, [...Array(12).keys()]) != null).length);
  ok(kbRows === nOn && nOn > 35, `tabelweergave staafdiagram compleet: ${kbRows} rijen voor ${nOn} schepen in de vloot`);
  await noTables(p);
  await p.click('#view button[data-k="kpiBar"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(n => document.querySelectorAll('#view .hbars .hb:not(.gap)').length === n, nOn), 'knop toont alle schepen in het staafdiagram');
  await p.evaluate(() => { APP.S.kpiBar = '0'; APP.render(true); });
  // klik op Crew Transfer: filter, tabel per schip ingekort tot 15 met knop
  await p.click('table.kbt button[data-k="kpiFlt"][data-v="CTV"]'); await p.waitForTimeout(200);
  const kc = await p.evaluate(() => ({ f: APP.S.kpiFlt, rows: document.querySelector('table.kpt').tBodies[0].rows.length, sel: document.querySelector('table.kbt tr.sel th').textContent.trim(), btn: (document.querySelector('#view button[data-k="kpiAll"]') || {}).textContent }));
  ok(kc.f === 'CTV' && kc.rows === 15 && kc.sel === 'Crew Transfer' && /30/.test(kc.btn), `filter Crew Transfer: ${kc.rows} van 30 rijen, knop "${kc.btn}"`);
  await p.click('#view button[data-k="kpiAll"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.querySelector('table.kpt').tBodies[0].rows.length === 30), 'alle 30 CTV-schepen na de knop');
  await sweep(p, 'KPI Crew Transfer');
  await p.evaluate(() => { APP.S.kpiFlt = 'all'; APP.S.kpiAll = '0'; APP.render(true); });
  await sweep(p, 'KPI alle businesses');

  /* 2. Scheepsanalyse: zoekbare keuzelijst, gegroepeerd per business */
  await go(p, 'schip');
  await p.click('#vpick'); await p.waitForTimeout(150);
  const pk = await p.evaluate(() => ({ open: !document.querySelector('#pop').hidden, opts: document.querySelectorAll('#pop .rvl button').length, groups: [...document.querySelectorAll('#pop .vpg')].map(g => g.textContent.trim().replace(/\s+/g, ' ')), foc: document.activeElement.matches('#pop .vpk input'), n: APP.B.VES.length }));
  ok(pk.open && pk.opts === pk.n && pk.groups.length === 4 && pk.foc, `keuzelijst: ${pk.opts} schepen in ${pk.groups.length} groepen (${pk.groups.join(' · ')}), focus in het zoekveld`);
  await p.keyboard.type('6417'); await p.waitForTimeout(100);
  const pf = await p.evaluate(() => ({ vis: [...document.querySelectorAll('#pop .rvl button')].filter(b => !b.hidden).map(b => b.textContent.trim()), g: [...document.querySelectorAll('#pop .vpg')].filter(g => !g.hidden).map(g => g.dataset.g) }));
  ok(pf.vis.length === 1 && pf.g.join() === 'CTV', `zoeken op 6417: ${pf.vis.join(', ')} (groep ${pf.g.join()})`);
  await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  const pe = await p.evaluate(() => ({ vid: APP.S.vid, hid: document.querySelector('#pop').hidden, foc: document.activeElement.id, h1: document.querySelector('#view h1').textContent.trim(), nav: document.querySelector('.rvstep .note').textContent.trim(), naam: APP.ves('6417').naam }));
  ok(pe.vid === '6417' && pe.hid && pe.foc === 'vpick' && pe.h1.startsWith(pe.naam) && pe.nav === 'schip 17 van 30', `Enter kiest het schip: ${pe.h1.slice(0, 60)}… · ${pe.nav}, focus terug op de knop`);
  await p.click('.rvstep button[data-v="1"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => APP.S.vid === '6418' && document.querySelector('.rvstep .note').textContent.trim() === 'schip 18 van 30'), 'volgend schip binnen Crew Transfer: 6418, schip 18 van 30');
  const tk = await p.evaluate(() => APP.B.VES.find(v => v.biz === 'TNK').naam);
  await p.click('#vpick'); await p.waitForTimeout(100);
  await p.keyboard.type(tk.slice(0, 5).toLowerCase()); await p.waitForTimeout(100);
  const pv = await p.evaluate(() => [...document.querySelectorAll('#pop .rvl button')].filter(b => !b.hidden).map(b => b.dataset.v));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  const esc = await p.evaluate(() => ({ hid: document.querySelector('#pop').hidden, foc: document.activeElement.id, vid: APP.S.vid }));
  ok(pv.length >= 1 && esc.hid && esc.foc === 'vpick' && esc.vid === '6418', `zoeken op naam "${tk.slice(0, 5).toLowerCase()}": ${pv.length} treffer(s); Esc sluit zonder te wisselen, focus terug`);
  // rang binnen de business, met venster
  const rk = await p.evaluate(() => ({ n: document.querySelectorAll('.rank .rk:not(.gap)').length, gap: document.querySelectorAll('.rank .rk.gap').length, me: (document.querySelector('.rank .rk.me') || {}).textContent, tog: !!document.querySelector('#view button[data-k="sRank"]') }));
  ok(rk.n < 30 && rk.gap >= 1 && rk.me && rk.tog, `rang Crew Transfer met venster: ${rk.n} rijen, ${rk.gap} gat(en), eigen schip gemarkeerd`);
  await p.click('#view button[data-k="sRank"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.querySelectorAll('.rank .rk:not(.gap)').length === 30 && !document.querySelector('.rank .rk.gap')), 'knop toont de hele rang van 30');
  await p.evaluate(() => { APP.S.sRank = '0'; APP.render(true); });
  const dc = await p.evaluate(() => ({ t: (document.querySelector('.dchk') || {}).textContent || '', ok: !!document.querySelector('.dchk .pill.ok'), info: !!document.querySelector('.dchk button[data-k="r-s-days"]') || !!document.querySelector('button[data-k="r-s-days"]') }));
  ok(dc.t && dc.ok && dc.info, 'dagencheck per schip: ' + dc.t.trim().slice(0, 90));
  const tiles = await p.$$eval('#view .kpi h3', t => t.map(x => { const c = x.cloneNode(true); c.querySelectorAll('button').forEach(b => b.remove()); return c.textContent.trim(); }));
  ok(tiles.join(' | ') === 'Trading result | Utilization | TCE (per day) | Operating expenses per day', 'tegels: ' + tiles.join(' | '));
  const kinds = await sweep(p, 'schip (CTV)');
  ok(kinds.tl > 0, `uitleg bij Fleet plan-regels (soort tl): ${kinds.tl || 0} cellen`);
  await p.click('#view td[data-cx^="tl|OPEXD|"]').catch(() => {}); await p.waitForTimeout(100);
  const tl = await p.evaluate(() => (document.querySelector('#hpop .cxbox') || {}).textContent || '');
  ok(/Operational days/.test(tl) && /Non-operational days/.test(tl) && /Calendar days/.test(tl), 'OPEX days: opbouw uit Operational + Non-operational days, met de dagencheck tegen Calendar days');
  await p.keyboard.press('Escape');
  const plRows = await p.$$eval('#view table.plt tbody th', t => t.map(x => x.textContent.trim()));
  ok(plRows.some(x => /^Intercompany fees/.test(x)) && plRows.some(x => /Voyage, port & bunker expenses/.test(x)) && plRows.some(x => /^Trading result excl\. fees/.test(x)) && plRows.some(x => /^Trading result$/.test(x)), 'W&V per schip: geconsolideerde regels, Intercompany fees en Trading result zoals ingevuld: ' + plRows.slice(-4).join(' | '));
  await go(p, 'kpi'); await p.click('table.kbt button[data-k="kpiFlt"][data-v="all"]').catch(() => {});

  /* 3. Brug: stap Hire per day, sluit */
  await go(p, 'afwijking');
  const br = await p.evaluate(() => { const s = APP.R.bridge(); const mid = s.slice(1, -1).reduce((a, x) => a + x.v, 0); return { l: s.map(x => x.l), d: Math.abs(s[0].v + mid - s[s.length - 1].v) }; });
  ok(br.l.includes('Hire per day') && !br.l.some(x => /Dagtarie|Vloot/.test(x)) && br.d < 1, 'brug: ' + br.l.join(' · ') + ` (sluit, verschil ${br.d.toFixed(3)})`);
  const hm = await p.evaluate(() => ({ tog: !!document.querySelector('#view button[data-k="afHeat"]') }));
  ok(hm.tog, 'heatmap: knop tussen de grootste afwijkingen en alle schepen');
  await sweep(p, 'afwijking', '#view td[data-act="rcx"]', 80);

  /* 4. FTE: crewplan apart van G&A FTE */
  await go(p, 'fte');
  const cr = await p.evaluate(() => {
    const B = APP.B, M12 = [...Array(12).keys()], t = document.querySelector('.card.crew table.kbt');
    const rows = [...t.tBodies[0].rows].map(r => [...r.cells].map(x => x.textContent.trim()));
    const ex = APP.F.n(B.spanT('FTE', B.sumV('FC', B.VES.filter(v => v.biz === 'CTV').map(v => v.id)), M12), 1);
    return { rows, ex, h1: document.querySelector('#view h1').textContent.trim(), tiles: [...document.querySelectorAll('#view .kpi h3')].map(x => x.textContent.trim()) };
  });
  ok(cr.rows.length === 5 && cr.rows[3][0] === 'Crew Transfer' && cr.rows[3][2] === cr.ex, `crewplan per business: Crew Transfer ${cr.rows[3][2]} FTE (verwacht ${cr.ex}); ${cr.rows.map(r => r[0]).join(', ')}`);
  ok(/^G&A FTE/.test(cr.h1) && cr.tiles.some(x => /G&A FTE/.test(x)) && !cr.tiles.some(x => /^FTE/.test(x)), 'G&A FTE apart benoemd: ' + cr.h1);
  await sweep(p, 'FTE crewplan', '.card.crew td[data-act="rcx"]', 20);

  /* 5. Begrippen en release notes */
  await go(p, 'begrippen');
  const g = await p.evaluate(() => ({ h1: document.querySelector('#view h1').textContent.trim(), keys: ['cofee', 'opexdagen', 'trx', 'nru', 'crewplan', 'vastbedrag', 'vastemp', 'layup', 'netrevenue'].filter(k => !document.querySelector('#g-' + k)), util: document.querySelector('#g-bezetting dt').textContent, vr: document.querySelector('#g-vlootresultaat dt').textContent, ph: document.querySelector('#gq').placeholder }));
  ok(!g.keys.length && g.util === 'Utilization' && g.vr === 'Trading result' && /OPEX days/.test(g.ph), `begrippen: ${g.h1}; nieuwe begrippen aanwezig, Utilization en Trading result, zoekveld "${g.ph}"`);
  await p.fill('#gq', 'opex days'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !document.querySelector('#g-opexdagen').hidden && /gevonden/.test(document.querySelector('#gcount').textContent)), 'zoeken op "opex days" vindt het begrip');
  await go(p, 'release');
  const rl = await p.evaluate(() => ({ h1: document.querySelector('#view h1').textContent.trim(), v: [...new Set([...document.querySelectorAll('table.relt td .note')].map(x => x.textContent.trim()))].slice(0, 3), first: document.querySelector('table.relt tbody tr td.wat').textContent }));
  ok(rl.h1 === 'Versie 5.5 van 21 april 2027: 3 wijzigingen, alle getest en gecontroleerd' && rl.v.join() === 'versie 5.5,versie 5.4,versie 5.3', `release notes: ${rl.h1} (${rl.v.join(', ')})`);
  ok(p.errs.length === 0, 'geen fouten in de console (NL)' + (p.errs.length ? ': ' + p.errs.slice(0, 3).join(' | ') : ''));

  /* 6. Engels: termen letterlijk, geen oude termen in koppen */
  const e = await page(b, 'en');
  await e.goto(url + '#kpi'); await e.waitForTimeout(600);
  const heads = {};
  for (const r of ['pl', 'kpi', 'schip', 'afwijking', 'scenario', 'trend', 'fte', 'verkenner', 'begrippen', 'release']) {
    await go(e, r);
    heads[r] = await e.evaluate(() => [...document.querySelectorAll('#view h1, #view h2, #view h3, #view th, #view .sub')].map(x => x.textContent.trim()).join(' ¦ '));
  }
  const badE = Object.entries(heads).filter(([, t]) => OLD.test(t)).map(([r, t]) => r + ': ' + t.match(OLD)[0]);
  ok(!badE.length, 'EN: geen oude termen in koppen en tabellen' + (badE.length ? ': ' + badE.join(' · ') : ''));
  await go(e, 'kpi');
  const ek = await e.evaluate(() => ({ h1: document.querySelector('#view h1').textContent.trim(), th: [...document.querySelector('table.kbt thead').querySelectorAll('th')].map(x => x.textContent.trim()).join(' | ') }));
  ok(/^Fleet utilization/.test(ek.h1) && /Utilization/.test(ek.th) && /TCE \(per day\)/.test(ek.th) && /Operating expenses per day/.test(ek.th), 'EN KPI: ' + ek.h1);
  await go(e, 'pl');
  await e.evaluate(() => { APP.S.plOpen = { net: true, opex: true }; APP.render(true); });
  const epl = await e.$$eval('#view table.plt tbody th', t => t.map(x => x.textContent.trim()).slice(0, 20).join(' | '));
  ok(/Net revenue excl\. IC fees/.test(epl) && /Charter hire/.test(epl) && !/C&O fee \(internal\)/.test(epl) && /Trading result excl\. fees/.test(epl), 'EN W&V-regels letterlijk, geconsolideerd: ' + epl.slice(0, 120));
  await go(e, 'release');
  ok((await e.textContent('#view h1')).trim() === 'Version 5.5 of 21 April 2027: 3 changes, all tested and checked', 'EN release notes: ' + (await e.textContent('#view h1')).trim());
  // NL koppen ook zonder oude termen
  const headsNl = {};
  for (const r of ['pl', 'kpi', 'schip', 'afwijking', 'scenario', 'trend', 'fte', 'verkenner']) {
    await go(p, r);
    headsNl[r] = await p.evaluate(() => [...document.querySelectorAll('#view h1, #view h2, #view h3, #view th, #view .sub, #view .note')].map(x => x.textContent.trim()).join(' ¦ '));
  }
  const badN = Object.entries(headsNl).filter(([, t]) => OLD.test(t)).map(([r, t]) => r + ': ' + t.match(OLD)[0]);
  ok(!badN.length, 'NL: geen oude termen in koppen, tabellen en voetnoten' + (badN.length ? ': ' + badN.join(' · ') : ''));
  ok(e.errs.length === 0, 'geen fouten in de console (EN)' + (e.errs.length ? ': ' + e.errs.slice(0, 3).join(' | ') : ''));

  await b.close();
  console.log(fails ? `\n${fails} FOUT(EN)` : '\nALLES OK');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
