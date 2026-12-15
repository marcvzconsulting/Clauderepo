# Budgettool 5.6: zelf rapporttabellen bouwen — bouwplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Een scherm "Tabellen bouwen" waarop de gebruiker rapporttabellen samenstelt door bouwstenen te slepen (of met knoppen), in de huisstijl van de oude tool. De tabellen komen ook als slide in Presentatie, en de bestaande slidetabellen krijgen dezelfde huisstijl.

**Architecture:** Eén nieuw bestand `app/tabellen.js` (namespace `APP.TB`) met vier delen:
- het tabelmodel en de opslag;
- de berekening (via `A.R.mv` en `B.bal`);
- één gedeeld, render-klaar **grid-formaat**;
- drie weergaven van dat grid: HTML (scherm en slidevoorbeeld), PptxGenJS en TSV.

Het scherm `V.tabellen` staat ook in dat bestand. `present.js` gebruikt het grid voor het nieuwe slidetype `eigen` en voor de bestaande tabelslides. De opmaak staat in `app/tabellen.css`.

**Tech Stack:** vanilla JS (IIFE, `'use strict'`), H-template van `app.js`, PptxGenJS 3.12 (CDN jsdelivr, al in gebruik), Playwright-tests met `tests/lib/serve.js`, JSZip in de tests.

**Spec:** `docs/superpowers/specs/2026-12-15-budgettool-tabellen-bouwen-design.md`

## Global Constraints

- **Tekst:**
  - UI-tekst via `L(nl, en)`; Nederlands in je-vorm, Engels in Brits Engels;
  - regelnamen van balans en kasstroom (`BSL`/`CFL`) en de template-regelnamen (`lit`) blijven letterlijk Engels.
- **Opbouw:**
  - HTML via de escapende `H`-template (nooit `innerHTML` met data buiten `H`), getallen via `F`;
  - geen `alert()`, geen `<a download>` (bestanden via `A.saveFile`);
  - localStorage alleen in try/catch;
  - gewone `#hash`-routes.
- **Schermen:** werkt op 400, 720, 1100 en 1440 px, licht en donker. De tabel zelf blijft wit in donkere modus (§6.5).
- **Data en huisstijl:**
  - fictieve cijfers blijven gemarkeerd ("Fictieve cijfers");
  - niets uit `scratchpad/oldtool/` behalve de opmaakregels in spec §6.5;
  - die map en `oldshots/` nooit openen in deze bouw.
- **Rekenkern:**
  - geen wijziging in de rekenkern (`data.js`, `balans.js`-berekening);
  - netto resultaat per maand van FC1 en Budget blijft gelijk;
  - opslag `bt-proto-3` van 5.5 laadt ongewijzigd.
- **Tabeldefinities:** eigen opslag `bt-tab-1`, nooit via `APP.apply`, logboek of momentopnamen.
- **Huisstijlkleuren** (exact):
  - kop `#1F70C1` met witte tekst;
  - `sub` `#BDD7EE`, vet;
  - `tot` `#1F70C1` met witte tekst;
  - `band` `#F2F2F2`;
  - stippellijn `#404040`.
- **Huisstijl lettertype:** tekst Calibri, cijfers Segoe UI (tabular); slides maximaal 9 pt en minimaal 6 pt.
- **Getallen:**
  - W&V, balans en kasstroom in k USD zonder decimalen; |v| < 500 USD toont `-`, `null` toont `–`;
  - KPI's via `MM(k).f`;
  - Δ % via `F.dp` (1 decimaal);
  - geen rood of groen in huisstijltabellen.
- **Grenzen:** 30 tabellen, 40 kolommen en 80 regels per tabel.
- **Git:**
  - elke taak: eerst een falende test, dan groen;
  - commitberichten in het Nederlands, met de Co-Authored-By- en Claude-Session-regels van de sessie;
  - alleen naar `claude/loving-fermi-icntxe`.

## Review Focus

1. **Een opgeslagen tabel verwijst naar een versie die niet (meer) bestaat** (bijvoorbeeld `V7`). De kolom toont `–`, en het scherm meldt "Kolom n: versie bestaat niet meer, kies een andere" zonder consolefout. Test: Taak 1 `waarden` (onbekende versie).
2. **Kapotte of verouderde opslag `bt-tab-1`** (geen JSON, `tabellen` geen array, een regel zonder `bron`). Het scherm start met de voorbeelden of slaat de kapotte regel over, zonder consolefout. Test: Taak 3 `opslag`.
3. **Een filter waarbij regels niet bestaan** (schip met balansregels, G&A per schip). Die regels tonen `–` met een reden in het regelpaneel; de tabel breekt niet. Test: Taak 1 `filter`.
4. **Taal wisselen.** Automatische kopteksten volgen de taal; zelf getypte teksten blijven staan; BSL- en CFL-namen blijven Engels. Test: Taak 3 `taal`.
5. **Een tabel die niet op de slide past** (40 kolommen of 80 regels). Het voorbeeld en de badge waarschuwen, en de download lukt toch. Test: Taak 5 `tegroot`.

---

## Gedeeld grid-formaat (contract tussen de taken)

`TB.gridOf(spec)` bouwt het grid. Alle weergaven lezen alleen het grid.

```
spec = { titel, kop1, kop2, hr: 2|3, unit,
         cols:  [ { boven, label, groep, gapBefore, txt? } ],       // cijfer- (of tekst-)kolommen, links→rechts
         vTitel, vlabels: [string],                                  // verschilblok; [] = geen blok
         rows:  [ { st, b?, label, v: [string], d: [string], cx?: [attr|''], dcx?: [attr|''] } ] }
grid = { hr, unit, cols: [ { kind: 'lab'|'gap'|'num'|'txt'|'var', i? } ],      // altijd: lab, gap, …, [gap, var…]
         head: [ [ { t, span, kind: 'title'|'k1'|'k2'|'grp'|'boven'|'label'|'vt'|'vl'|'blank'|'gap', it?, b? } ] ],   // hr rijen
         body: [ { st, b, cells: [ { t, al: 'l'|'r', cx? } ], hasVar } ],      // cells volgen grid.cols (gap-cellen leeg)
         warn: [string] }
```

**Kopregels (spec §6.5):**

| hr | Kopregel | Labelcel | Boven de kolommen | Verschilblok |
|---|---|---|---|---|
| 3 | 1 | `title` (vet, +1,5 pt) | `grp`, samengevoegd over aangrenzende kolommen met dezelfde `groep` | één `blank` met `span` = aantal verschilkolommen |
| 3 | 2 | `k1` | `boven` | `vt` met `span` |
| 3 | 3 | `k2`, cursief | `label` | `vl`, cursief |
| 2 | 1 | `title` | `boven` | `vt` |
| 2 | 2 | `k1`, cursief | `label` | `vl` |

**Lege kolommen:**
- altijd een `gap` na `lab`;
- een `gap` vóór elke kolom met `gapBefore`;
- een `gap` vóór het verschilblok.

`gap`-kopcellen zijn wit en zonder vulling.

**Regelstijlen `st`:** `'n' | 'band' | 'sub' | 'tot' | 'total' | 'sep' | 'blank' | 'kop'`.
- `hasVar` = de regel heeft ten minste één niet-lege `d`.
- Een `sep` krijgt alleen onder het verschilblok een lijn als de eerstvolgende regel die geen `sep` of `blank` is `hasVar` heeft.

---

### Task 1: Tabelmodel, waarden en grid (`tabellen.js`, zonder scherm)

**Files:**
- Create: `budgettool/app/tabellen.js`, `budgettool/app/tabellen.css` (leeg begin)
- Modify:
  - `budgettool/app/index.html`: script `tabellen.js` na `rapport.js`, css na `rapport.css`;
  - `budgettool/app/rapport.js`: `A.R` aanvullen met `PLALL`, `rn`, `cxa`, `ix`, `fname`, `lvlOf`.
- Test: `budgettool/tests/tab-test.js` (nieuw; harness gekopieerd van `bal-ui-test.js`: verse context per sectie, `serve`, init-script met wissen behalve marker `|t56`, `ALLES OK`/`n FOUT`, exitcode)

**Interfaces:**
- Consumes:
  - `A.R.mv(ver, m, f, idx) → number|null` en `A.R.MM(k)`;
  - `B.bal(ver).bs[m][k]`, `B.bal(ver).cf[m][k]`, `B.hasBal(ver)`, `B.balClose('PY')`, `B.balScope(fn)`;
  - `B.VERS`, `B.ver(id)`, `B.short(id)`, `B.LAST`, `B.MND`, `B.VES`, `B.BIZ`, `B.CC`.
- Produces (`APP.TB`):
  - `months(per) → number[]`: `'m0'..'m11'`, `'Q1'..'Q4'`, `'FY'`, `'YTD'` = `[0..LAST]`, `'REST'` = `[LAST+1..11]`;
  - `verOf(ver) → id|null`: `'@ver'` → `S.ver`, `'@cmp'` → `A.otherVer()`; een onbekende id → `null`;
  - `value(row, col, f) → number|null`, met `row = {bron, k}` en `col = {ver, per}`;
  - `resolve(def) → grid`, gebruikt `gridOf`; tekent binnen `B.balScope`;
  - `gridOf(spec) → grid`;
  - `examples() → def[]` met de vaste ids `vb-wv`, `vb-bs`, `vb-cf`, `vb-hire`;
  - `defaultStyle(bron, lineDef) → st` volgens spec §6.5 (W&V `t:1` → `sub`, `t:2` → `tot`; BSL `g` → `kop`, `tot` → `sub`, `big` → `tot`; CFL `tot` → `sub`, `big` → `tot`; verder `n`).
- Tabeldefinitie `def` exact zoals spec §6.2:
  - `boven`, `label`, `groep`, `verschilTitel`, `kop[i]` en `verschillen[j].label` zijn `null` = automatisch;
  - automatische `label`: `ac` → 'Actual', `bu` → 'Budget', `fc` → `B.short(ver)`;
  - automatische `groep`: het jaar van de versie;
  - automatische `boven`: `MND[m]`, `'Q1'`…, `'FY'`, `'YTD'`, `L('Rest', 'Rest')`; als alle waarderegels `bs` zijn: de einddatum `dd-mm-jjjj` van de periode;
  - automatische verschil-label: `${label a} vs ${label b}`, en bij `dp` met ` %` erachter;
  - automatische `verschilTitel`: `L('Verschil', 'Variance')`.

- [ ] **Stap 1: Schrijf de falende tests** in `tab-test.js`, sectie `waarden`:

```js
// voorbeeld W&V groep: elke cel = mv(), Δ en Δ % kloppen
const r = await ev(() => { const TB = APP.TB, d = TB.examples().find(x => x.id === 'vb-wv'), g = TB.resolve(d);
  const ni = g.cols.map((c, i) => c.kind === 'num' ? i : -1).filter(i => i >= 0);
  const row = g.body.find(b => b.cells[0].t === 'EBITDA'), col0 = d.kolommen.filter(k => !k.leeg)[0];
  return { cell: row.cells[ni[0]].t, want: APP.F.n(APP.R.mv(TB.verOf(col0.ver), 'ebitda', 'all', TB.months(col0.per)) / 1000), st: row.st, hr: g.head.length }; });
ok(r.cell === r.want && r.st === 'sub' && r.hr === 3, `W&V: EBITDA ${r.cell} = mv ${r.want}, stijl sub, 3 kopregels`);
// balans: Actual 2026 FY = balClose('PY'), budget = bal('BU').bs[11]; kasstroom: opening/closing zijn standen
ok(await ev(() => { const TB = APP.TB; return TB.value({ bron: 'bs', k: 'cash' }, { ver: 'PY', per: 'FY' }, 'all') === BT.balClose('PY').cash
  && TB.value({ bron: 'bs', k: 'cash' }, { ver: 'BU', per: 'Q2' }, 'all') === BT.bal('BU').bs[5].cash
  && TB.value({ bron: 'cf', k: 'opening' }, { ver: 'FC', per: 'Q2' }, 'all') === BT.bal('FC').cf[3].opening
  && TB.value({ bron: 'cf', k: 'closing' }, { ver: 'FC', per: 'Q2' }, 'all') === BT.bal('FC').cf[5].closing
  && Math.abs(TB.value({ bron: 'cf', k: 'net' }, { ver: 'FC', per: 'Q2' }, 'all') - [3, 4, 5].reduce((s, m) => s + BT.bal('FC').cf[m].net, 0)) < 1e-6
  && TB.value({ bron: 'cf', k: 'net' }, { ver: 'PY', per: 'FY' }, 'all') === null; }), 'balans = stand eind periode, kasstroom = som; PY zonder kasstroom per maand: null');
// @ver/@cmp volgen de keuze bovenaan; onbekende versie → '–' plus melding
ok(await ev(() => APP.TB.verOf('@ver') === APP.S.ver && APP.TB.verOf('@cmp') === APP.otherVer() && APP.TB.verOf('V7') === null), '@ver, @cmp en onbekende versie');
const w = await ev(() => { const d = APP.TB.examples()[0]; d.kolommen[0] = { ver: 'V7', per: 'FY', boven: null, label: null, groep: null }; const g = APP.TB.resolve(d); return { t: g.body.find(b => b.st !== 'kop').cells[2].t, warn: g.warn.join(' ') }; });
ok(w.t === '–' && /Kolom 1: versie bestaat niet meer/.test(w.warn), 'onbekende versie: – en melding · ' + w.warn);
```

  En de sectie `filter`:

```js
// filter op een schip: balansregel en G&A tonen '–', trading result niet; geen fout
const f = await ev(() => { const TB = APP.TB, v = BT.VES[0].id; return [TB.value({ bron: 'bs', k: 'cash' }, { ver: 'FC', per: 'FY' }, v), TB.value({ bron: 'pl', k: 'ga' }, { ver: 'FC', per: 'FY' }, v), TB.value({ bron: 'pl', k: 'tr' }, { ver: 'FC', per: 'FY' }, v)]; });
ok(f[0] === null && f[1] === null && typeof f[2] === 'number', 'filter schip: balans en G&A null, trading result een getal');
// per object: één regel per schip van de business in het filter
ok(await ev(() => { const d = APP.TB.examples().find(x => x.id === 'vb-hire'), g = APP.TB.resolve(d); return g.body.filter(b => b.st !== 'sep' && b.st !== 'blank').length === BT.VES.filter(v => v.biz === d.filter).length; }), 'Hire per day per schip: één regel per schip van de business');
// kopregels: 2 kopregels → kop[2] niet gebruikt; samengevoegde groepscel; sep onder verschilblok alleen boven een regel met verschillen
const h = await ev(() => { const g = APP.TB.gridOf({ titel: 'T', kop1: 'a', kop2: 'b', hr: 3, cols: [{ boven: 'Q1', label: 'Budget', groep: '2027' }, { boven: 'Q2', label: 'Budget', groep: '2027' }, { boven: 'FY', label: 'FC1', groep: '2027', gapBefore: true }], vTitel: 'Variance', vlabels: ['FC1 vs Budget'],
  rows: [{ st: 'n', label: 'x', v: ['1', '2', '3'], d: ['4'] }, { st: 'sep', label: '', v: [], d: [] }, { st: 'n', label: 'y', v: ['1', '2', '3'], d: [''] }] });
  const g2 = APP.TB.gridOf({ titel: 'T', kop1: 'a', kop2: 'b', hr: 2, cols: [{ boven: 'FY', label: 'Budget', groep: '2027' }], vTitel: '', vlabels: [], rows: [] });
  return { grp: g.head[0].find(c => c.kind === 'grp'), vt: g.head[1].find(c => c.kind === 'vt'), k2: g.head[2][0], g2: g2.head.map(r => r[0].t), sepVar: g.body[1].hasVar }; });
ok(h.grp.t === '2027' && h.grp.span === 2 && h.vt.span === 1 && h.k2.it && h.g2.join() === 'T,a' && h.sepVar === false, 'kopregels volgens §6.5 · ' + JSON.stringify(h));
```

- [ ] **Stap 2: Draai de test en zie hem falen.** Run: `cd budgettool/tests && node tab-test.js waarden filter`. Expected: `FOUT …` op elke regel (`APP.TB` bestaat niet), plus aan het eind `n FOUT`.
- [ ] **Stap 3: Bouw `tabellen.js` deel 1.** Bouw `months`, `verOf`, `value`, `defaultStyle`, `gridOf`, `resolve` en `examples`.
  - `value` voor `pl` en `kpi`: `A.R.mv(verOf(ver), k, f, months(per))`.
  - `value` voor `bs`:
    - `f !== 'all'` → null;
    - PY: alleen FY, uit `balClose`;
    - anders: `hasBal` ? `bal(ver).bs[laatste maand]` : null.
  - `value` voor `cf`:
    - alleen `all` en alleen bij `hasBal`;
    - `opening` = eerste maand, `closing` = laatste maand, anders de som.
  - Per-object-regels (`bron: 'obj'`) breiden uit naar `{ bron: MM(m).kpi ? 'kpi' : 'pl', k: m, f: <object> }` per schip, business of kostenplaats binnen het filter.
  - Opmaak volgens Global Constraints.
  - De vier voorbeelden staan in spec §6.7. `vb-hire` gebruikt `m: 'rate'`, filter = de eerste business in `BIZ`, en kolommen FC Q1–Q4 plus BU FY.
  - Exporteer `A.R`-aanvullingen in `rapport.js`.
- [ ] **Stap 4: Draai de test en zie hem slagen.** Run: `node tab-test.js waarden filter`. Expected: alle regels `OK`, `ALLES OK`, geen consolefouten.
- [ ] **Stap 5: Commit.** `git add budgettool/app/tabellen.js budgettool/app/tabellen.css budgettool/app/index.html budgettool/app/rapport.js budgettool/tests/tab-test.js && git commit -m "tabellen: model, waarden en grid voor eigen rapporttabellen"`

### Task 2: Huisstijl-HTML en CSS

**Files:**
- Modify: `budgettool/app/tabellen.js` (`html`), `budgettool/app/tabellen.css`
- Test: `budgettool/tests/tab-test.js`, sectie `huisstijl`

**Interfaces:**
- Consumes: `grid` uit Taak 1.
- Produces:
  - `TB.html(grid, o = { edit: false, pt: null }) → H`;
  - `<table class="tb">`; elke `th`/`td` heeft een klasse:
    - kopcellen `tb-<kind>`;
    - lege kolommen `tb-gap`;
    - regels `tr.tb-<st>`.
  - Met `o.edit`:
    - kolomkoppen krijgen `data-ci` (index in `def.kolommen`), verschilkoppen `data-vi`, regels `data-ri`;
    - alles is te kiezen met `data-act="tbSel"`.
  - Met `o.pt`: lettergrootte in `cqw` zoals `present.js` `fs()`.
  - Cellen met `cx` krijgen de celuitleg-attributen.

- [ ] **Stap 1: Schrijf de falende test** `huisstijl`. Render `APP.TB.html(APP.TB.resolve(vb-wv))` in een testcontainer (`#view`) en controleer de berekende stijlen:

```js
const s = await ev(() => { const el = document.createElement('div'); el.id = 'tbx'; document.body.append(el); el.innerHTML = APP.TB.html(APP.TB.resolve(APP.TB.examples()[0])).s;
  const cs = q => getComputedStyle(document.querySelector('#tbx ' + q));
  return { head: cs('th.tb-title').backgroundColor, headC: cs('th.tb-title').color, sub: cs('tr.tb-sub td').backgroundColor, subW: cs('tr.tb-sub td').fontWeight,
    tot: cs('tr.tb-tot td').backgroundColor, gap: cs('th.tb-gap').backgroundColor, gapB: cs('td.tb-gap').borderBottomStyle, font: cs('table.tb').fontFamily, num: cs('tr.tb-n td.r').fontFamily }; });
ok(s.head === 'rgb(31, 112, 193)' && s.headC === 'rgb(255, 255, 255)' && s.sub === 'rgb(189, 215, 238)' && +s.subW >= 700 && s.tot === 'rgb(31, 112, 193)' && /255, 255, 255|rgba\(0, 0, 0, 0\)/.test(s.gap) && s.gapB === 'none' && /Calibri/.test(s.font) && /Segoe UI/.test(s.num), 'huisstijlkleuren en lettertypen · ' + JSON.stringify(s));
// donkere modus: de tabel blijft wit
await p.emulateMedia({ colorScheme: 'dark' }); await ev(() => document.documentElement.dataset.theme = 'dark');
ok(await ev(() => getComputedStyle(document.querySelector('#tbx table.tb')).backgroundColor === 'rgb(255, 255, 255)'), 'donker: tabel blijft wit');
// band, total (lijn boven + dubbel onder), sep stippel, kop zonder cijfers
```

  Voeg daarna voor `band`, `total`, `sep` en `kop` een `gridOf` met één regel van elke stijl toe. Controleer:
  - `band` heeft achtergrond `rgb(242, 242, 242)`;
  - `total` heeft `borderTopStyle` `solid` en `borderBottomStyle` `double`;
  - `sep` heeft `borderBottomStyle` `dotted`, onder het verschilblok alleen als `hasVar`;
  - `kop` heeft geen cijfercellen met tekst.
- [ ] **Stap 2: Draai de test en zie hem falen.** Run: `node tab-test.js huisstijl`. Expected: FOUT (`TB.html` bestaat niet).
- [ ] **Stap 3: Bouw `TB.html` en de CSS** volgens het grid-contract en spec §6.5.
  - Thema-onafhankelijke kleuren, ook in `[data-theme="dark"]` en `prefers-color-scheme: dark`.
  - Op het scherm horizontaal scrollen binnen `.tb-wrap`.
- [ ] **Stap 4: Draai de test en zie hem slagen.** Run: `node tab-test.js huisstijl waarden filter`. Expected: `ALLES OK`.
- [ ] **Stap 5: Commit.** `git commit -m "tabellen: huisstijlopmaak (HTML en CSS)"` met de twee bestanden en de test.

### Task 3: Scherm "Tabellen bouwen" met knoppen, opslag en voorbeelden

**Files:**
- Modify:
  - `budgettool/app/tabellen.js`: `V.tabellen`, acties, opslag;
  - `budgettool/app/app.js`: NAV-item in groep `rap`, als laatste `['tabellen', ['Tabellen bouwen', 'Build tables'], 'table', ['Tabellen', 'Tables']]`;
  - `budgettool/app/rapport.js`: `'tabellen'` in `CXR`;
  - `budgettool/app/tabellen.css`.
- Test: `tab-test.js`, secties `scherm`, `opslag`, `taal`, `smal`

**Interfaces:**
- Consumes: `TB.resolve`, `TB.html` (met `edit: true`), `A.ask`, `A.copyText`, `A.toast`, `A.uitleg`, `A.info`.
- Produces:
  - **opslag:** `TB.all() → def[]`, `TB.get(id)`, `TB.put(def)`, `TB.del(id)`, `TB.reset()`;
    - `TB.LIM = { tab: 30, col: 40, row: 80 }`;
    - sleutel `bt-tab-1` = `{ v: 1, tabellen, cur }`;
  - **schermtoestand** `S.tb = { cur, sel: { k: 'tab'|'col'|'var'|'row', i } }`;
  - **acties** op `ACT` (prefix `tb`):
    - `tbNew`, `tbDup`, `tbRen`, `tbDel`, `tbReset`, `tbCopy`;
    - `tbAdd`, met `data-spec` = JSON van de bouwsteen;
    - `tbSel`, `tbMove` (met `data-d` −1/1), `tbRem`;
  - **velden** via `CHGH.tbSet`, met `data-f` = het veld van het gekozen onderdeel;
  - **bouwsteen-tegels**: `.tb-tile` met `data-spec`, `data-kind="col"|"var"|"row"` en een knop `+` (`data-act="tbAdd"`).

**Gedrag:**
- **Toevoegen:** `+` voegt toe na het gekozen onderdeel van dezelfde soort, anders achteraan.
  - Een verschilkolom krijgt als `a` en `b` de eerste twee kolommen met een waarde.
  - Bij een grens: `A.toast(L('Maximaal 40 kolommen per tabel', 'At most 40 columns per table'))` (en zo ook voor regels en tabellen).
- **Verwijderen van een tabel:** `A.ask` met bevestiging.
- **Regelpaneel:** toont bij een regel die in het filter niet bestaat de reden ("Bestaat niet per schip", "Balans en kasstroom alleen voor de groep").
- **Kolompaneel:** een keuzelijst met versies:
  - eerst "Bekeken versie (bovenaan)" `@ver` en "Vergelijking (bovenaan)" `@cmp`;
  - daarna alle `B.VERS`.

  Daarnaast periode, drie kopteksten (leeg = automatisch) en een vinkje "Lege kolom ervoor".
- **Bouwstenen-kolom op 400 px:** boven de tabel, ingeklapt achter een knop "Bouwstenen".

- [ ] **Stap 1: Schrijf de falende tests.**

```js
// scherm: navigatie, voorbeelden, toevoegen met knoppen, verplaatsen, verwijderen
await t.go('tabellen');
ok(await ev(() => !!document.querySelector('#nav a[href="#tabellen"]') && /Tabellen bouwen/.test(document.querySelector('#view h1').textContent)), 'navigatie en kop');
ok(await ev(() => APP.TB.all().map(d => d.id).join() === 'vb-wv,vb-bs,vb-cf,vb-hire'), 'vier voorbeelden bij de eerste keer');
await t.click('[data-act="tbNew"]'); await t.confirm();          // naam via A.ask; standaardnaam
await t.click('.tb-tile[data-kind="col"] [data-act="tbAdd"]');   // eerste kolomtegel
await t.click('.tb-tile[data-kind="row"][data-k="ebitda"] [data-act="tbAdd"]');
await t.click('.tb-tile[data-kind="row"][data-k="nr"] [data-act="tbAdd"]');
let d = await ev(() => APP.TB.get(APP.S.tb.cur));
ok(d.kolommen.length === 1 && d.regels.map(r => r.k).join() === 'ebitda,nr' && d.regels[1].stijl === 'tot', 'toegevoegd met knoppen; Netto resultaat krijgt stijl tot');
await t.click('#view tr[data-ri="1"] [data-act="tbSel"]'); await t.click('[data-act="tbMove"][data-d="-1"]');
ok((await ev(() => APP.TB.get(APP.S.tb.cur).regels.map(r => r.k).join())) === 'nr,ebitda', 'regel omhoog');
// toetsenbord: Tab naar de eerste +, Enter voegt toe
// grens: 41e kolom geweigerd met melding
// verwijderen vraagt bevestiging; annuleren laat de tabel staan
```

  En verder:
  - **`opslag`:** maak een tabel, herlaad, en controleer dat hij er nog is en gekozen staat. Zet daarna drie kapotte waarden in `bt-tab-1`:
    - `'{x'`;
    - `{ v: 1, tabellen: 7 }`;
    - een def met een regel zonder `bron`.

    Na herladen start het scherm zonder consolefout: met de voorbeelden, of zonder de kapotte regel. "Voorbeelden herstellen" zet de vier terug.
  - **`taal`:** zet EN. Een automatische versiekop wordt `Actual`/`Budget` en de verschiltitel `Variance`. Een zelf getypte kop "Mijn kop" blijft staan, en `Cash at bank` blijft Engels in NL.
  - **`smal`:** viewport 400×800, open `#tabellen`, en controleer:
    - `document.documentElement.scrollWidth <= 400`;
    - de knop "Bouwstenen" opent de tegels;
    - `+` werkt.
  - **`kopieer`:** `tbCopy` levert TSV met de kopregels, `EBITDA` en de opgemaakte getallen, gescheiden door tabs.
- [ ] **Stap 2: Draai de tests en zie ze falen.** Run: `node tab-test.js scherm opslag taal smal kopieer`. Expected: FOUT (route en acties bestaan niet).
- [ ] **Stap 3: Bouw het scherm, de opslag en de acties.** Volg het gedrag hierboven en spec §6.1–6.4 en §6.7.
  - Opmaak van de bouwstenen in drie inklapbare groepen.
  - Bovenaan:
    - `A.uitleg` met een korte uitleg ("Sleep bouwstenen naar de tabel of gebruik +. Klik op een kop of regel om hem in te stellen.");
    - `A.info('tabellen')` (REG-tekst volgt in Taak 7).
  - Tekenen binnen `B.balScope` gebeurt al via `render`.
- [ ] **Stap 4: Draai de tests en zie ze slagen.** Run: `node tab-test.js`. Expected: `ALLES OK`.
- [ ] **Stap 5: Commit.** `git commit -m "tabellen: scherm Tabellen bouwen met knoppen, opslag en voorbeelden"`

### Task 4: Slepen

**Files:**
- Modify: `budgettool/app/tabellen.js` (`after()` van `V.tabellen`), `tabellen.css`
- Test: `tab-test.js`, sectie `slepen`

**Interfaces:**
- Consumes: de tegels (`.tb-tile[draggable="true"]`) en de `data-ci`/`data-vi`/`data-ri` uit Taak 2 en 3. Dezelfde invoeg- en verplaatsfuncties als `tbAdd` en `tbMove` (één codepad).
- Produces:
  - dropzones `.tb-hz` (kopzone, voor `col` en `var`) en `.tb-rz` (regelzone, voor `row`);
  - een invoeglijn `.tb-ins`;
  - versleepbare `th[data-ci]` en `tr[data-ri]`.

- [ ] **Stap 1: Schrijf de falende test** `slepen`.

```js
await t.go('tabellen'); await t.click('[data-act="tbNew"]'); await t.confirm();
await p.dragAndDrop('.tb-tile[data-kind="col"] >> nth=0', '#view .tb-hz'); await p.waitForTimeout(150);
await p.dragAndDrop('.tb-tile[data-kind="row"][data-k="ebitda"]', '#view .tb-rz'); await p.waitForTimeout(150);
await p.dragAndDrop('.tb-tile[data-kind="row"][data-k="nr"]', '#view tr[data-ri="0"]'); await p.waitForTimeout(150);   // vóór EBITDA
let d = await ev(() => APP.TB.get(APP.S.tb.cur));
ok(d.kolommen.length === 1 && d.regels.map(r => r.k).join() === 'nr,ebitda', 'kolom en regels gesleept, invoegpositie gerespecteerd · ' + d.regels.map(r => r.k));
await p.dragAndDrop('.tb-tile[data-kind="row"][data-k="tr"]', '#view .tb-hz'); await p.waitForTimeout(150);
ok((await ev(() => APP.TB.get(APP.S.tb.cur).kolommen.length)) === 1, 'regeltegel in de kopzone: geweigerd');
await p.dragAndDrop('#view tr[data-ri="1"]', '#view tr[data-ri="0"]'); await p.waitForTimeout(150);
ok((await ev(() => APP.TB.get(APP.S.tb.cur).regels.map(r => r.k).join())) === 'ebitda,nr', 'regels herschikt door te slepen');
// kolommen herschikken: twee kolommen, th[data-ci="1"] naar th[data-ci="0"]
```

- [ ] **Stap 2: Draai de test en zie hem falen.** Run: `node tab-test.js slepen`. Expected: FOUT (niets versleepbaar).
- [ ] **Stap 3: Bouw slepen** met HTML5 drag-and-drop, zoals `present.js` `after()`.
  - `dataTransfer` draagt `{ kind, spec }` of `{ move: 'col'|'row', i }`.
  - De invoegpositie volgt de cel onder de cursor (links of rechts van het midden, boven of onder het midden).
  - Een verkeerde soort zone toont geen invoeglijn en doet niets.
- [ ] **Stap 4: Draai de tests en zie ze slagen.** Run: `node tab-test.js`. Expected: `ALLES OK`.
- [ ] **Stap 5: Commit.** `git commit -m "tabellen: slepen van bouwstenen en herschikken in de tabel"`

### Task 5: Slidetype "Eigen tabel" en PowerPoint-tabel in huisstijl

**Files:**
- Modify:
  - `budgettool/app/tabellen.js`: `TB.fit`, `TB.pptx`;
  - `budgettool/app/present.js`: slidetype `eigen`, `resolve` en `peT`/`peB` geven de slide door, keuzelijst, badge en waarschuwing, `slideHTML`, pptx-tekenaar;
  - `budgettool/app/present.css`.
- Test: `tab-test.js`, secties `slide`, `pptx`, `tegroot`, `weg`

**Interfaces:**
- Consumes: `TB.resolve`, `TB.html(grid, { pt })`, `TB.get`, `TB.all`; PptxGenJS `slide.addTable(rows, opts)` met cel-opties `fill: { color }`, `color`, `bold`, `italic`, `colspan`, `border: [t, r, b, l]` met `{ type: 'solid'|'dash'|'none', pt, color }`, `fontFace`, `align`.
- Produces:
  - `TB.fit(grid, box: [x, y, w, h] inch) → { pt, rowH, colW: number[], over: { rows: boolean, cols: boolean } }`:
    - startmaten: label 110 pt, cijfer 40 pt, gap 8 pt (spec §8);
    - kleiner tot 6 pt als hoogte of breedte niet past;
    - `over` als het zelfs bij 6 pt niet past;
    - rijhoogte = `(pt * 1.22 + 1.2) / 72` inch.
  - `TB.pptx(slide, grid, box) → void`: echte tabel met de vullingen, randen en `colspan` van §6.5.
    - `sep` wordt een `dash`-lijn van 0,75 pt in `404040`.
    - `total` krijgt een lijn van 0,75 pt boven en 1,5 pt onder.
  - Slidetype `eigen`: `n: ['Eigen tabel', 'Custom table']`.
    - Slide-object krijgt het veld `tab` (tabel-id).
    - `build(c, v, sl)` geeft `{ title: def.kop[0] || def.naam, sub: '', bullets: [], data: { grid, def } }`.
    - Indeling: zonder toelichting `BX.full`, met toelichting (maximaal 4 punten) `BX.main` en `BX.side`.
- `resolve(sl, c)` roept `T[sl.type].build(c, sl.v || D.tpl, sl)` aan (bestaande types negeren het derde argument).

- [ ] **Stap 1: Schrijf de falende tests.**
  - **`slide`:**
    - in `#presentatie` "Eigen tabel" toevoegen;
    - in het tekstpaneel staat een keuzelijst `#pe-tab` met de vier voorbeelden;
    - kies `vb-bs`;
    - het voorbeeld bevat `table.tb` met `Cash at bank`, de titel van de tabel en een link "Bewerken in Tabellen bouwen" (`href="#tabellen"`).
  - **`pptx`:** download (onderschept zoals `bal-xls-pres-test`) en lees de slide-XML met JSZip. Controleer op de slide met `Cash at bank`:
    - `<a:tbl>` aanwezig;
    - `srgbClr val="1F70C1"` en `val="BDD7EE"`;
    - `gridSpan="` bij de samengevoegde kop;
    - `Calibri`;
    - geen `C4320A` (geen rood).
  - **`tegroot`:**
    - maak via `APP.TB.put` een tabel met 40 kolommen en een met 80 regels;
    - op een eigen-tabelslide toont het voorbeeld `.pe-warn` met "past niet" en het aantal;
    - `.pe-badge` toont de waarschuwing;
    - de download lukt (`#pe-msg.ok`).
  - **`weg`:**
    - `APP.TB.del(id)` van de gekozen tabel;
    - het voorbeeld toont "Tabel bestaat niet meer";
    - de pptx heeft één slide minder dan het aantal slides dat aan staat.
- [ ] **Stap 2: Draai de tests en zie ze falen.** Run: `node tab-test.js slide pptx tegroot weg`. Expected: FOUT (type `eigen` bestaat niet).
- [ ] **Stap 3: Bouw het slidetype, `TB.fit` en `TB.pptx`, en verwerk ze in `present.js`.**
  - Keuzelijst en link in het tekstpaneel.
  - Waarschuwing in het voorbeeld en de badge.
  - Een slide met een verwijderde tabel wordt in `snapshot()` overgeslagen.
- [ ] **Stap 4: Draai de tests en zie ze slagen.** Run: `node tab-test.js && node pe-test.js && node bal-xls-pres-test.js`. Expected: `ALLES OK` / `errors: none` / `ALLES OK`.
- [ ] **Stap 5: Commit.** `git commit -m "presentatie: slidetype Eigen tabel met PowerPoint-tabel in huisstijl"`

### Task 6: Bestaande slidetabellen in huisstijl

**Files:**
- Modify: `budgettool/app/present.js` (types `wv`, `vloot` (tabel `util`), `balans`, `kasstroom`, `afwijkingen`; `tblHTML` en `pTable` vervallen of worden dunne wrappers rond `TB.html`/`TB.pptx`), `budgettool/tests/bal-xls-pres-test.js` (regelselector)
- Test: `tab-test.js`, sectie `slidesstijl`

**Interfaces:**
- Consumes: `TB.gridOf`, `TB.html`, `TB.pptx`, `TB.fit`.
- Produces: elk van de vijf types levert `data.grid` (een grid) in plaats van het oude `{ colW, head, rows }`-model. Kolommen en regels blijven dezelfde.
  - **Getallen in de tabel:**
    - W&V, balans en kasstroom in k USD;
    - utilization als `F.p`;
    - afwijkingen Δ als k USD, met de toelichting als `txt`-kolom.
  - **Verschilkolommen** (Δ, Δ %) gaan in het verschilblok, met `vTitel` = `L('Verschil', 'Variance')`.
  - **Regelstijlen:**
    - het oude `tot: 1` wordt `sub`, `tot: 2` wordt `tot`;
    - balansregels met `t: 'g'` worden `kop` als ze in de slide staan.
  - **Ondertitels** vervangen `mln USD`/`USD m` door `k USD`/`USD k` en laten `· Δ positief = gunstig` / `· positive Δ = favourable` en `, positief = gunstig` vallen.
  - **Toelichtingen en titels** (lopende tekst) blijven ongewijzigd in mln.
  - **Kerncijfers** ongewijzigd.

- [ ] **Stap 1: Schrijf de falende test** `slidesstijl`. Loop voor sjabloon `rvc` langs de slides `wv`, `vloot`, `balans`, `kasstroom` en `afwijkingen`:

```js
const s = await ev(() => { const tb = document.querySelector('#pe-prev table.tb'); if (!tb) return null; const td = [...tb.querySelectorAll('td.r')].map(x => x.textContent).filter(Boolean);
  return { head: getComputedStyle(tb.querySelector('thead th:not(.tb-gap)')).backgroundColor, dec: td.some(x => /,\d$/.test(x)), red: !!tb.querySelector('.neg,.pos'), sub: document.querySelector('#pe-prev').textContent }; });
ok(s && s.head === 'rgb(31, 112, 193)' && !s.red && (type === 'vloot' || !s.dec) && /k USD|USD k/.test(s.sub) && !/gunstig|favourable/.test(s.sub), `${type}: huisstijl, k USD zonder decimalen, geen kleur`);
```

  - Controleer in de W&V-slide dat de waarde bij `EBITDA` in kolom 1 gelijk is aan `APP.F.n(APP.R.mv(S.ver,'ebitda','all',period().idx)/1000)`.
  - Pas in `bal-xls-pres-test.js` de regeltelling aan naar `#pe-prev table.tb tbody tr:not(.tb-sep):not(.tb-blank)`. Het aantal blijft `nBS`/`nCF`.
- [ ] **Stap 2: Draai de test en zie hem falen.** Run: `node tab-test.js slidesstijl`. Expected: FOUT (`table.tb` ontbreekt, oude opmaak).
- [ ] **Stap 3: Zet de vijf types om naar `gridOf`** en teken ze met `TB.html` en `TB.pptx`. Gebruik `TB.fit` voor de lettergrootte, met maximaal 9 pt.
- [ ] **Stap 4: Draai de tests en zie ze slagen.** Run: `node tab-test.js && node bal-xls-pres-test.js && node v6-pres.js && node pe-test.js nl maand,fc,rvc && node pe-test.js en rvc`. Expected: `ALLES OK`, `fouten []`, `errors: none`.
- [ ] **Stap 5: Commit.** `git commit -m "presentatie: bestaande slidetabellen in huisstijl (k USD, zonder kleur)"`

### Task 7: Celuitleg, hulp, release 5.6, suite en publicatie

**Files:**
- Modify:
  - `budgettool/app/help.js`:
    - REG `tabellen` met `w: ['tabellen']`;
    - begrippen `lege-kolom`, `regelstijl` en `verschilblok`;
    - REL-regels `['2027-04-22', '5.6', 'rap', [nl, en]]` voor het scherm en `['2027-04-22', '5.6', 'pres', [nl, en]]` voor de slides.
  - `budgettool/app/index.html`: meta `claude:search` noemt "zelf rapporttabellen bouwen", waar of onder de 600 tekens.
  - `budgettool/tests/ovf-all.js`: `tabellen` in `ROUTES`.
  - `budgettool/tests/run.sh`: `tab-test` vóór `ovf-all`.
  - `budgettool/tests/rap6-test.js`: kop "Versie 5.6 van 22 april 2027: 2 wijzigingen, …" en de versielijst `versie 5.6,versie 5.5,versie 5.4`.
  - `budgettool/README.md`: nieuw bestand en test.
- Test: `tab-test.js`, sectie `uitleg`, plus de hele suite

**Opmerking:** het prototype heeft geen aparte handleiding. De "hoofdstuk"-uitleg uit spec §6.9 wordt de `A.uitleg`-tekst op het scherm plus de i-knop (REG `tabellen`).

- [ ] **Stap 1: Schrijf de falende test** `uitleg`:
  - een klik op een W&V-getal in een eigen tabel opent de celuitleg (`#pop` of het celuitleg-paneel bevat `EBITDA` en de versienaam);
  - de i-knop bij de kop opent een uitleg die "Tabellen bouwen" noemt;
  - `#release` heeft als eerste kop versie 5.6;
  - `#begrippen` bevat "Lege kolom".
- [ ] **Stap 2: Draai de test en zie hem falen.** Run: `node tab-test.js uitleg`. Expected: FOUT.
- [ ] **Stap 3: Vul hulp, begrippen, release notes, meta, `ovf-all`, `run.sh`, `rap6-test` en de README aan.**
- [ ] **Stap 4: Draai de volledige suite.** Run: `cd budgettool/tests && BT_OUT=<scratchpad>/suite-out bash run.sh > <scratchpad>/suite.log`. Expected:
  - elke test eindigt met `ALLES OK`, `controles OK`, `geslaagd`, `fouten []` of `errors: none`;
  - `ovf-all` meldt `0 problemen`;
  - geen `FOUT` in de log.
- [ ] **Stap 5: Screenshots.** Maak screenshots van `#tabellen` en van een eigen-tabelslide: 400 en 1440 px, licht en donker, NL en EN. Bekijk ze op overlap, afgekapte tekst en leesbaarheid.
- [ ] **Stap 6: Commit en push.** `git commit -m "tabellen: hulp, release notes 5.6 en tests in de suite"` en `git push -u origin claude/loving-fermi-icntxe`. Maak daarna een concept-PR (draft) en abonneer op PR-activiteit.
- [ ] **Stap 7: Publiceer het artifact.**
  - `list_files` op slug `35a1b9f9-08e5-4728-84a1-29d4f8345cbf`;
  - `publish_files` met de gewijzigde app-bestanden plus de nieuwe `tabellen.js` en `tabellen.css` (de `as`-paden gelijk aan de bestandsnamen);
  - `base_version` = de live versie.
