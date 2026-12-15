# Budgettool: balans en kasstroom per maand — bouwplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Versie 5.5 van het budgettool-prototype krijgt voor de groep een sluitende balans en een indirecte kasstroom per maand, met zes invoerkaarten. Alles werkt mee in de ronde, momentopnamen, checks, rapporten, export, presentaties en hulp.

**Architecture:**
- De verkoop van schepen raakt de W&V (vlooteinde, afschrijving, boekresultaat in other income) en komt daarom in de bestaande rekenkern `data.js`.
- Balans, kasstroom, werkkapitaal en liquiditeit komen in een nieuw bestand `balans.js`. Dat breidt `window.BT` uit en leest alleen via de API van `data.js`.
- Het invoerscherm en de gedeelde tabellen en grafiek komen in `balans-ui.js`. Dat breidt `window.APP` uit.
- De bestaande bestanden krijgen alleen de aansluitingen: onderdeel, momentopnamen, checks, rapport, export, presentaties en hulp.

**Tech Stack:**
- Vanilla JS-prototype (multi-file claude.ai-artifact), zonder build-stap.
- Tests in Node met de voorgeïnstalleerde Playwright (`require('playwright')`), op `file://…/budgettool/app/index.html`.
- `npm`-devDependencies alleen voor lokale kopieën van CDN-bibliotheken in de tests.

**Spec:** `docs/superpowers/specs/2026-12-14-budgettool-balans-kasstroom-design.md` (goedgekeurd 15-12-2026). Paragraafnummers hieronder (§) verwijzen daarnaar.

## Global Constraints

- **Werkmap:** de bron is vanaf nu `budgettool/app/` in de repo. De sessiekopie in de scratchpad is identiek (5.4) en wordt niet meer gebruikt.
- **Artifact-regels:**
  - geen `alert()`;
  - geen `<a download>` (gebruik `A.saveFile`);
  - `localStorage` alleen binnen try/catch;
  - gewone `#hash`-routes;
  - CDN alleen `cdn.jsdelivr.net`;
  - `<meta name="claude:search">` waarheidsgetrouw en < 600 tekens.
- **Tekst:**
  - Alle UI-tekst via `L(nl, en)`: NL in je-vorm, Brits Engels.
  - Logteksten worden in het Nederlands opgeslagen (`logEvt` doet `I.nl`).
  - Regelnamen van Balance Sheet en cash flow statement zijn letterlijk Engels (§6.2/§6.3) en worden niet vertaald.
- **Opmaak:**
  - HTML alleen via de `H`-template, nooit `innerHTML` met data.
  - Getallen via `F` (`F.n`, `F.m`, `F.k`, `F.dm` …).
  - Elke grafiek via `A.figure`, met tabelweergave.
- **Opslag:** de sleutel blijft `bt-proto-3`. Een 5.4-opslag laadt zonder fouten, en de 160.000/420.000 boekwinst telt niet dubbel.
- **Gedrag:**
  - Elke wijziging loopt via `APP.apply(changes, label)`.
  - Elke change heeft `fmt`, of `van` en `naar`.
  - Actualmaanden (`m <= B.amOf(ver)`) zijn niet te bewerken.
- **Schermen:** werkt op 400, 720, 1100 en 1440 px, licht en donker.
- **Fictief:** geen cijfers, namen, rekeningnummers of teksten uit de oude tool (`scratchpad/oldtool/`, `oldshots/`). Openen is verboden, voor agents ook `/root/.claude/uploads`.
- **Netto resultaat FC1 2027 en Budget 2027:** per maand gelijk aan de basislijn 5.4 (tolerantie 0,5 USD).
- **Versie en datum:** release 5.5 heeft datum `2027-04-21`, aangevraagd door Group Control, met dezelfde personen als 5.4 (Mark Jansen, Joost Mulder).
- **Git:**
  - Commit-berichten in het Nederlands, met de trailer uit de sessie.
  - Alleen pushen naar `claude/loving-fermi-icntxe` (PR #4).
  - Nooit modelnamen in commits of in het artifact.

## Review Focus

1. **Een 5.4-opslag in de browser** (FC met 160.000 bij other income in sep, zonder `bal`, `sale` of `vbv`) laadt zonder consolefout:
   - het netto resultaat van FC1 blijft gelijk aan de basislijn;
   - de balans sluit.

   Test: `bal-engine-test` › `migratie54`, met fixture `save-54.json` uit taak 1.
2. **Verkoop vóór een geplande dokking.** De verkoop van Rietgans (6203) wordt verzet naar aug, vóór de dokking in okt. Verwacht:
   - de check meldt dokdagen buiten de vloot;
   - de nieuwe dokafschrijving stopt na aug;
   - de balans sluit.

   Test: `bal-engine-test` › `verkoopVoorDokking`.
3. **Verkoop verwijderen en opnieuw toevoegen.** Verwacht:
   - de vlootperiode keert terug naar `D.fleet0`;
   - het boekresultaat verdwijnt;
   - na opnieuw toevoegen is alles weer als voorheen;
   - de balans sluit telkens.

   Test: `bal-ui-test` › `verkoopWegEnTerug`.
4. **Werkkapitaal deels ingevuld.** Alleen jun en dec ingevuld, daarna jun weer leeggemaakt. Verwacht:
   - de lineaire tussenstanden zijn exact;
   - een lege invoer wordt `null` ("berekend"), geen 0;
   - tekst of `-` wordt geweigerd met een melding.

   Test: `bal-ui-test` › `werkkapitaalAnkers`.
5. **Nieuwe versies.**
   - FC2 uit Budget krijgt de actual beginbalans en geen kasverschil in de actualmaanden.
   - Het budget voor volgend jaar (`addPair`) begint met de berekende eindbalans van de bronforecast.
   - Beide sluiten.

   Test: `bal-engine-test` › `nieuweVersies`.

---

## Bestandsindeling

| Bestand | Rol | Taak |
|---|---|---|
| `budgettool/tests/` (nieuw) | Alle Playwright-tests en screenshotscripts uit de sessie, met relatieve paden. Bevat `package.json` (devDeps: `exceljs@4.4.0`, `pptxgenjs@3.12.0`, `@fontsource/carlito@5.3.1`, `@fontsource/selawik@5.2.1`), `lib/fontroute.js` (CDN-routes naar `node_modules`), `lib/paths.js`, `run.sh`, `fixtures/` | 1 |
| `budgettool/app/data.js` | Verkopen (`D.sale`), scheepsboekwaarde (`D.vbv`), basisvloot (`D.fleet0`), afschrijving stopt na verkoop, boekresultaat in other income. Haken voor `bal` in `syncAct`/`nextYear`/`addVer`/`reloadAct`. Aan het eind `cash()`/`CASH`/`D.cash` weg | 2, 3, 7 |
| `budgettool/app/balans.js` (nieuw) | Seed `D.bal`, `bal()`, werkkapitaalvoorstel, liquiditeit, toewijzing Fleet, kasverschil, celopbouw | 3 |
| `budgettool/app/balans-ui.js` (nieuw) | `V.bal` (scherm), `A.balTable`, `A.liqFigure`, `A.checkBal`, handlers | 4, 5 |
| `budgettool/app/app.js` | Onderdeel `bal`, NAV, `unitRows`/`rowMeta`/`snapData`/`snap.diff`/`restore`-takken, `checkOne`, `unitDelta`, startpagina-tegel, afs-kaart wordt link, `load()`-migratie | 4, 5, 6 |
| `budgettool/app/rapport.js` | `V.kas` wordt "Balans & kasstroom" (alleen lezen), celuitleg, scenario-kasimpact | 6 |
| `budgettool/app/excel.js` | Specs `bal` en `cf` in plaats van `cash` | 7 |
| `budgettool/app/present.js` | Kasdia op maandbasis, dia's `balans` en `kasstroom`, decks `rvc` en `dir` | 7 |
| `budgettool/app/proces.js` | Checklist-stap, Status-teksten (NOUN, herstelplan, legenda) | 5 |
| `budgettool/app/help.js` | Begrippen, infoteksten, release 5.5 | 8 |
| `budgettool/app/index.html` | Scripttags (`balans.js` na `data.js`, `balans-ui.js` na `app.js`), `claude:search` | 3, 4, 8 |
| `budgettool/README.md` | Tests en nieuwe bestanden | 1, 8 |

---

### Taak 1: Tests naar de repo en een groene basislijn op 5.4

**Files:**
- Create:
  - `budgettool/tests/package.json`, `budgettool/tests/.gitignore` (`node_modules/`, `out/`);
  - `budgettool/tests/lib/paths.js`, `budgettool/tests/lib/fontroute.js`;
  - `budgettool/tests/run.sh`, `budgettool/tests/capture-baseline.js`;
  - `budgettool/tests/fixtures/baseline-54.json`, `budgettool/tests/fixtures/save-54.json`.
- Move:
  - de 19 tests uit `scratchpad/suite.sh`: ic-check, src-test, dep53-test, snap54-test, v6-smoke, v6-interact, v6-snapov, v6-dkgap, v6-pres, v6-overflow, flow, invoer-flow, an-interact, toggle, proces6-test, rap6-test, xls6-test, pe-test, ovf-all;
  - `shot-54.js` als `shot.js`.

  Alles komt naar `budgettool/tests/`. Alleen deze bestanden; debug- en probe-scripts blijven achter.

**Interfaces:**
- Produces:
  - `paths.js` exporteert `{ APP, INDEX, OUT, url(hash) }`:
    - `APP = path.resolve(__dirname, '../../app')`;
    - `OUT = process.env.BT_OUT || path.resolve(__dirname, '../out')`;
    - `url('#start')` is `'file://' + INDEX + hash`.
  - `fontroute.js` exporteert `async ctx => …` en `.segoe`, met dezelfde API als nu. Bestanden komen via `require.resolve('<pakket>/…')`.
  - `run.sh` draait alle tests en print per test de laatste 8 regels, zoals `suite.sh`.
  - `baseline-54.json`: `{ FC: { nr, ebitda, net }, BU: {…}, PY: {…} }` met maandarrays uit `BT.pl(ver)`, vóór en na `reloadAct()` (sleutels `pre` en `post`).

- [ ] **Stap 1: Kopieer de tests en vervang de absolute paden**
  - `/tmp/claude-0/…/budgettool` wordt `paths.APP`.
  - Uitvoermappen worden `path.join(paths.OUT, '<naam>')`, met `fs.mkdirSync(…, {recursive:true})`.
  - `xls6-test` en `pe-test` gebruiken `require.resolve('exceljs/dist/exceljs.min.js')` en `require.resolve('pptxgenjs/dist/pptxgen.bundle.js')`.
  - De LibreOffice-profielmap van `xls6-test` komt onder `OUT`.

- [ ] **Stap 2: Installeer en draai de reeks**

  Run: `cd budgettool/tests && npm install && bash run.sh 2>&1 | tee out/suite-54.log`

  Expected: dezelfde eindregels als `scratchpad/suite-v54.log`:
  - ALLES OK, `fouten: geen` en `mislukt 0`;
  - `58/58` (proces6) en `81/81` (xls6);
  - `216 screens, 0 problems` (ovf-all).

  Een test die alleen door paden faalt: corrigeer het pad, niet de verwachting.

- [ ] **Stap 3: Schrijf `capture-baseline.js` en de fixtures**
  - `capture-baseline.js` laadt de app, schrijft `pl(ver).nr/ebitda/net` voor FC, BU en PY weg, roept `BT.reloadAct()` aan en schrijft `post` weg.
  - `save-54.json`:
    1. laad de app;
    2. wijzig via de UI één hire per day van IJsvogel in mei;
    3. lees `localStorage['bt-proto-3']` en schrijf hem weg.

  Run: `node capture-baseline.js`

  Expected: `Math.round(sum(FC.pre.nr)) === 10527193` en `Math.round(sum(BU.pre.nr)) === 13803711`.

- [ ] **Stap 4: README bijwerken en committen**

  README krijgt een sectie "Tests": `npm install` en `bash run.sh`. Playwright is vooraf geïnstalleerd.

  ```bash
  git add budgettool/tests budgettool/README.md
  git commit -m "Budgettool: tests met relatieve paden in de repo, basislijn 5.4"
  ```

---

### Taak 2: Verkoop van schepen in de W&V-kern

**Files:**
- Modify: `budgettool/app/data.js`
- Test: `budgettool/tests/bal-engine-test.js`, met de secties `verkoop` en `migratie54`. De laatste test pas na taak 3 groen.

**Interfaces:**
- Produces (op `window.BT`):
  - `D.sale: { [id]: { vid, m, opbr, kost, afl, src } }`. Seed:
    - FC: `{ 'sale-6202': { vid:'6202', m:8, opbr:5500000, kost:55000, afl:3000000, src:'BU' } }`;
    - BU: `{ 'sale-6202': { vid:'6202', m:11, opbr:6100000, kost:61000, afl:3000000, src:'BU' } }`;
    - PY: `{}`.
  - `D.vbv: { [vid]: number }`, de scheepsboekwaarde per 1 jan zonder dokboekwaarde. Regels:
    - Basis: `DEPV[vid] × RM`, met `RM = 96 + ((i × 37) % 72)` (i = index in `VES`).
    - Zeemeeuw 6104 (in aanbouw): `11860000`.
    - BU: per schip de FC-waarde + `DEPD × DBV`, want de BU-dokboekwaarde is 0 (§6.9).
    - Kluut 6202 wordt per versie afgeleid, zodat `res === 160000` (FC) en `420000` (BU):
      ```
      vbv = opbr − kost − doel + Σsch[0..m] − dokBv(m)
      dokBv(m) = bv1jan − Σ(dok+af)[0..m] + Σdokkosten[0..m] − Σnw[0..m]
      ```
  - `D.fleet0: { [vid]: [f0,f1] | null }`, de vloot zonder verkopen. `fleetOf` geeft voor 6202 altijd `[0,11]`. De seed past daarna de verkopen toe op `D.fleet`: einde = `min(f1, sale.m)`.
  - `B.sales(ver) → [{ id, vid, m, opbr, kost, afl, src, bv, res }]`, gesorteerd op maand. `bv = B.vesBv(ver, vid, m)` en `res = opbr − kost − bv`.
  - `B.vesBv(ver, vid, m) → number`: de boekwaarde van schip plus dokkingen eind maand m. `m = -1` geeft 1 januari.
  - `B.saleRes(ver) → number[12]`: het boekresultaat per maand, als som van alle verkopen.
  - `B.fleetFor(ver, vid, saleM|null) → [f0,f1]|null`: `D.fleet0[vid]`, met het einde begrensd op `saleM`.
  - `calcAfs(ver, vid)` krijgt `o.sold = { m } | null`. Voor `m > sold.m && m > am` zijn `sch`, `dok` en `nw` 0. `o.schIn` bewaart de invoer.
  - `pl(ver)`: `L.oi[m]` bevat `+ saleRes[m]`, en het geheugenveld `L.oiSale` (niet in totalen) dezelfde reeks.
  - `genTop`: oi FC m8 en BU m11 worden 0. PY m5 (90000) blijft.

- [ ] **Stap 1: Schrijf de falende test `bal-engine-test.js` › `verkoop`**

  Opzet zoals `snap54-test.js`: Playwright, `paths.url('#start')`, `page.evaluate`, een `ok(cond, label)`-teller en `process.exitCode = fails ? 1 : 0`.

  ```js
  const base = require('./fixtures/baseline-54.json');
  // in page.evaluate met B = window.BT
  ok(B.sales('FC')[0].res === 160000 && B.sales('BU')[0].res === 420000, 'boekresultaat Kluut exact');
  ['FC','BU','PY'].forEach(v => ok(B.pl(v).nr.every((x, m) => Math.abs(x - base[v].pre.nr[m]) < 0.5), `netto resultaat ${v} per maand ongewijzigd`));
  ok(JSON.stringify(B.data.FC.fleet['6202']) === '[0,8]' && JSON.stringify(B.data.FC.fleet0['6202']) === '[0,11]', 'vlooteinde Kluut uit verkoop');
  // verkoopmaand verschuiven (direct op de data; de UI-route test taak 4)
  B.data.FC.sale['sale-6202'].m = 6; B.data.FC.fleet['6202'] = B.fleetFor('FC', '6202', 6);
  ok(B.calcAfs('FC','6202').sch[7] === 0 && !B.calcV('FC','6202').inF[7] && !B.calcV('FC','6202').TR[7], 'na verkoop geen afschrijving, geen vloot, geen trading result');
  ```

- [ ] **Stap 2: Draai en zie hem falen**

  Run: `node bal-engine-test.js`

  Expected: FAIL op `B.sales is not a function`.

- [ ] **Stap 3: Bouw de onderdelen uit het Interfaces-blok in `data.js`**

  Volgorde:
  1. `fleetOf`;
  2. seed van `D.sale`, `D.vbv` en `D.fleet0` na de bestaande `D.afs`-seed;
  3. `afsOf`-stop;
  4. `vesBv`, `sales` en `saleRes`;
  5. `pl` oi;
  6. Kluut-`vbv` (na `afs`, want hij hangt af van `calcAfs`).

  `restoreVer` vult ontbrekende `sale`, `vbv` en `fleet0` met `{}` aan.

- [ ] **Stap 4: Draai de test**

  Run: `node bal-engine-test.js`

  Expected: alle `verkoop`-regels OK.

  Run daarna `bash run.sh`. Expected: groen. Een wijziging die uitsluitend komt doordat oi nu "boekresultaat" is, wordt bewust aangepast en genoteerd voor de release notes.

- [ ] **Stap 5: Commit**

  ```bash
  git add budgettool/app/data.js budgettool/tests/bal-engine-test.js
  git commit -m "Budgettool: verkoop van schepen in de kern; boekresultaat Kluut uit de verkoop"
  ```

---

### Taak 3: Balansmotor (`balans.js`) en de versiewerking

**Files:**
- Create: `budgettool/app/balans.js`
- Modify:
  - `budgettool/app/data.js`: `syncAct`, `nextYear(D, src)`, `addVer` en `reloadAct`;
  - `budgettool/app/index.html`: scripttag na `data.js`;
  - `budgettool/app/app.js`: alleen `load()`-migratie.
- Test: `budgettool/tests/bal-engine-test.js`, met de secties `motor`, `actuals`, `nieuweVersies`, `verkoopVoorDokking` en `migratie54`.

**Interfaces:**
- Consumes: alles uit taak 2, plus `B.pl`, `B.depTot`, `B.calcAfs`, `B.calcOa`, `B.oas`, `B.docks`, `B.amOf`, `B.LEDGER`, `B.data`.
- Produces:
  - `B.BSL`: rijen `{ k, l, t }` in de volgorde van §6.2:
    - `t`: `'g'` = kopregel, `'line'`, `'tot'`, `'chk'`;
    - sleutels: `intang`, `fleet`, `othtang`, `ffa`, `tfa`, `stock`, `trrec`, `othrec`, `tca`, `cash`, `tassets`, `equity`, `teq`, `prov`, `mortgage`, `othlt`, `tlt`, `trpay`, `othcl`, `tcl`, `tliab`, `chk`.
  - `B.CFL`: rijen `{ k, l, t }` in de volgorde van §6.3. Sleutels: `ebitda`, `prov`, `wc`, `other`, `cfo`, `inv`, `divest`, `cfi`, `debt`, `eq`, `cff`, `net`, `opening`, `fx`, `closing`.
  - `B.WCK = ['stock','trrec','othrec','prov','trpay','othcl']` en `B.FLOWK = ['capex','repay','loan','div','eqo','restr','cont']`.
  - `D.bal` (FC en BU):
    ```
    {
      open: { intang, fleet, othtang, ffa, stock, trrec, othrec, cash,
              equity, prov, mortgage, othlt, trpay, othcl },
      capex[12], repay[12], loan[12], div[12], eqo[12], restr[12], cont[12],
      min,
      wc: { [k]: (number|null)[12] },
      act: (number|null)[12]
    }
    ```
    `act` is de kas volgens de administratie, alleen in de actualmaanden.
  - PY: `D.bal = { close: <clone van data.FC.bal.open> }`.
  - `D.oa[id].cls`: `'intang'` voor `oa-erp`, anders `'tang'`. `D.oa[id].bv`:

    | Activum | `bv` |
    |---|---|
    | `oa-erp` | 300000 |
    | `oa-kant` | 1150000 |
    | `oa-huur` | 1476000 |
    | `oa-ict` | 400000 |
    | `oa-auto` | 162000 |
    | `oa-p40` | 90000 |

  - `B.hasBal(ver) → boolean` (`!!D.bal?.open`).
  - `B.bal(ver, sc = null)` geeft `null` zonder `D.bal.open`, en anders:
    ```
    {
      am, open,
      bs: obj[12],    // BSL-sleutels
      cf: obj[12],    // CFL-sleutels
      liq: { cash, restr, cont, free, freeInc, min }[12],
      wc: { [k]: { v[12], fix: bool[12], prop, ratio, base } },
      unexpl: (number|null)[12],
      alloc: { ves, dok, tot, fleet, d },
      sales: B.sales(ver)
    }
    ```
    De regels volgen §6.4 letterlijk, met deze aanvullingen:
    - W&V uit `B.pl(ver,'all',sc)`;
    - `other = fi + fe + tax + oi − saleRes`;
    - Fleet min `bv` van de verkopen;
    - `debt = −repay + loan − afl`;
    - `fx = pl.fx`;
    - `free = cash − restr`, `freeInc = free − cont`, `min = D.bal.min`.
  - `B.balClose(ver) → obj`: de stand op 31-12, voor PY `D.bal.close`.
  - `B.wcProposal(ver, k) → { v, ratio, base, nr3, nrQ4 }`. Basismaand `b = am` (bij een budget `-1` = beginbalans).
    - `trrec` en `trpay`: `ratio = stand(b) / nr3`, waarbij `nr3` de netto-omzet is van de drie maanden t/m `b`. Voor een budget is dat okt–dec van het vorige jaar: `pl('PY')` voor `jaar === 2027`, anders `pl(v.from)`.
    - `v = ratio × Σ netto-omzet okt–dec` van het planjaar (`pl(ver,'all',sc).net`).
    - Andere regels: `v = stand(b)`.
  - Werkkapitaal per regel: vaste punten zijn `b` en elke `wc[k][m] != null` met `m > b`. Is `wc[k][11]` null, dan is het voorstel het vaste punt op 11. Daartussen loopt de stand lineair per maandindex.
  - `B.balWhy(ver, sheet, k, m) → [{ l, v }]`, de opbouw voor de celuitleg. Voorbeeld voor Fleet:
    `[{l:'Stand vorige maand'}, {l:'Dokkosten'}, {l:'Nieuwbouw en overige vlootinvesteringen'}, {l:'Afschrijving schepen en dokkingen'}, {l:'Boekwaarde verkocht: <schip>'}]`.
    De `l`-teksten zijn NL en worden in de UI vertaald.
  - `data.js`:
    - `syncAct(id, am)` kopieert uit `ACTSRC`: `bal.open`, `vbv`, `afs[v].bv`, de actualmaanden van `FLOWK`, `wc` en `act`.
    - `nextYear(D, src)`:
      - `D.bal.open` wordt `B.balClose(src)` (14 sleutels);
      - `vbv` wordt `vbv − Σsch` van het jaar (verkochte schepen vallen weg);
      - `sale` wordt `{}` en `fleet0` wordt de nieuwe vloot;
      - `repay` wordt overgenomen, begrensd op de leningstand;
      - `capex`, `loan`, `div`, `eqo` en `wc` worden leeg (`wc` = null);
      - `restr`, `cont` en `min` worden overgenomen;
      - `act` wordt `null`.

      `addVer` berekent `B.balClose(o.from)` vóór het klonen.
    - `reloadAct()` boekt per `LATE`-regel tegen in `data.FC.bal.wc` (+d) van `e.m` t/m `am`:
      - kosten (`tech`, `voy`, `ict`, `adv`) → `trpay`;
      - `othr` → `trrec`;
      - `fx` → niets.
  - `app.js load()`: een opgeslagen seedversie zonder `bal` (5.4) zet `top.oi[8]` (FC) of `top.oi[11]` (BU) op 0 als hij 160000 of 420000 is, en behoudt `bal`, `sale`, `vbv` en `fleet0` uit de seed. Een eigen versie zonder `bal` krijgt een kloon van de seed van haar soort (fc → FC, met daarna `syncAct`; bu → BU).
- Seed-getallen (§6.13; Budget wijkt licht af):

  | Sleutel | FC1 (actual 31-12-2026) | Budget (verwacht) |
  |---|---|---|
  | intang / othtang | Σ `oa.bv` per `cls` (0,30 / 3,28 mln) | idem |
  | fleet | Σ `vbv` + Σ `afs.bv` | Σ `vbv` |
  | ffa | 2.500.000 | 2.500.000 |
  | stock | 3.050.000 | 3.000.000 |
  | trrec | r100(1,2 × Σ `pl('PY').net[9..11]` / 3) | × 1,02 |
  | othrec | 2.000.000 | 2.000.000 |
  | cash | 17.400.000 | 18.000.000 |
  | prov | 1.500.000 | 1.450.000 |
  | mortgage | 118.000.000 | 118.000.000 |
  | othlt | 2.000.000 | 2.000.000 |
  | trpay | r100(−Σ(`opex`+`voy`) PY okt–dec / 3) | × 1,02 |
  | othcl | 6.000.000 | 6.200.000 |
  | equity | sluitpost van de beginbalans | sluitpost |

  Invoer, beide versies tenzij vermeld:
  - `repay`: 2.450.000 op m 2, 5, 8 en 11.
  - `loan` en `capex`: 14.000.000 en 18.500.000 in de opleveringsmaand van Zeemeeuw (FC 6, BU 5).
  - `div`: 4.000.000 op m 5. `eqo`: 0.
  - `restr`: 2.000.000 en `cont`: 3.000.000 per maand. `min`: 10.000.000.
  - `wc`: overal null. Alleen in FC m 0..2 de actual standen `r100(open[k] × f)`:

    | Regel | f jan | f feb | f mrt |
    |---|---|---|---|
    | trrec | 1,03 | 0,98 | 1,05 |
    | trpay | 0,97 | 1,04 | 1,01 |
    | overige regels | 1,00 | 1,01 | 1,00 |

  - `act` (FC m 0..2): de berekende kas eind maand plus Σ `LATE`-fx met `e.m <= m`. Dat geeft −3.100 vanaf maart.

- [ ] **Stap 1: Schrijf de falende tests**

  ```js
  // motor
  ['FC','BU'].forEach(v => { const b = B.bal(v);
    ok(b.bs.every(x => Math.abs(x.chk) < 0.5), `${v}: balans sluit elke maand`);
    ok(b.bs.every((x, m) => Math.abs(x.cash - b.cf[m].closing) < 0.5), `${v}: kas kasstroom = kas balans`);
    ok(Math.abs(b.alloc.d) < 1, `${v}: toewijzing Fleet sluit`);
    ok(b.open.fleet > 190e6 && b.open.fleet < 230e6 && b.open.mortgage >= 115e6 && b.open.mortgage <= 120e6, `${v}: orde van grootte beginbalans`); });
  ok(B.bal('FC').open.cash === 17.4e6 && B.bal('BU').open.cash === 18e6, 'kas begin');
  const w = B.bal('FC').wc.trrec, p = B.wcProposal('FC','trrec');
  ok(Math.abs(w.v[11] - p.v) < 0.5 && Math.abs(w.v[5] - (w.v[2] + (p.v - w.v[2]) * 3 / 9)) < 0.5, 'werkkapitaal lineair naar voorstel');
  ok(B.bal('PY') === null && B.balClose('PY').cash === 17.4e6, 'Actual 2026 alleen eindbalans');
  // actuals
  ok(B.bal('FC').unexpl[2] === -3100 && !B.bal('FC').unexpl[0] && !B.bal('FC').unexpl[1], 'kasverschil maart vóór herladen');
  B.reloadAct(); ok(B.bal('FC').unexpl.slice(0,3).every(x => !x), 'na herladen geen kasverschil'); ok(B.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5), 'sluit na herladen');
  // nieuweVersies (verse pagina)
  const f2 = B.addVer({ naam:'FC2 2027', kind:'fc', from:'BU' });
  ok(JSON.stringify(B.bal(f2.id).open) === JSON.stringify(B.bal('FC').open) && B.bal(f2.id).unexpl.slice(0,3).every(x => !x), 'FC2 uit Budget: actual beginbalans');
  const [f3, b28] = B.addPair({ naam:'FC3 2027', budgetNaam:'Budget 2028', from:'FC' });
  ok(B.bal(b28.id).open.cash === Math.round(B.balClose(f3.id).cash) || Math.abs(B.bal(b28.id).open.cash - B.balClose(f3.id).cash) < 1, 'budget 2028 begint met eindbalans FC3');
  ok([f2.id, f3.id, b28.id].every(id => B.bal(id).bs.every(x => Math.abs(x.chk) < 0.5)), 'nieuwe versies sluiten');
  // verkoopVoorDokking (verse pagina)
  B.data.FC.sale.s2 = { vid:'6203', m:7, opbr:9e6, kost:90000, afl:0, src:'FC' }; B.data.FC.fleet['6203'] = B.fleetFor('FC','6203',7);
  ok(B.calcAfs('FC','6203').nw.slice(8).every(x => !x) && B.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5), 'verkoop vóór dokking: geen nieuwe dokafschrijving, sluit');
  // migratie54: addInitScript zet localStorage['bt-proto-3'] = fixture vóór het laden
  ok(B.pl('FC').nr.every((x, m) => Math.abs(x - base.FC.pre.nr[m]) < 0.5) && B.hasBal('FC'), '5.4-opslag: netto resultaat gelijk, balans aanwezig');
  ```

  De UI-check "dokdagen buiten de vloot" voor de verkoop vóór de dokking zit in taak 5.

- [ ] **Stap 2: Draai en zie ze falen**

  Run: `node bal-engine-test.js`

  Expected: FAIL op `B.bal is not a function`.

- [ ] **Stap 3: Bouw `balans.js`, de haken in `data.js` en de migratie in `load()`**

  Volg het Interfaces-blok. `balans.js`:
  - is een IIFE die `Object.assign(window.BT, {...})` doet;
  - seedt bij het laden;
  - leest alleen via `window.BT`.

  De scripttag komt in `index.html` direct na `data.js`.

- [ ] **Stap 4: Draai de tests en de reeks**

  Run: `node bal-engine-test.js && bash run.sh`

  Expected: alle secties OK. Reeks groen; alleen kasstroomverwachtingen mogen verschillen, en `cash()` bestaat nog.

- [ ] **Stap 5: Commit**

  ```bash
  git add budgettool/app/balans.js budgettool/app/data.js budgettool/app/app.js budgettool/app/index.html budgettool/tests/bal-engine-test.js
  git commit -m "Budgettool: balansmotor met kasstroom, werkkapitaal en liquiditeit per maand"
  ```

---

### Taak 4: Onderdeel en invoerscherm "Balans & kasstroom"

**Files:**
- Create: `budgettool/app/balans-ui.js`
- Modify:
  - `budgettool/app/app.js`: UNITS, `ST.W.FC.bal`, NAV, ICON, `unitRows` en `rowMeta` voor `bal`/`sale`, `unitDelta`, i18n-woorden, afs-kaart "Investeringen en desinvesteringen in schepen";
  - `budgettool/app/index.html`: scripttag na `app.js`.
- Test: `budgettool/tests/bal-ui-test.js`

**Interfaces:**
- Consumes: taak 3 (`B.bal`, `B.BSL`, `B.CFL`, `B.WCK`, `B.FLOWK`, `B.wcProposal`, `B.sales`, `B.fleetFor`, `B.balClose`).
- Produces:
  - Onderdeel `{ id:'bal', naam:'Balans & kasstroom', soort:'Groep', wie:'Thomas de Graaf', go:'bal' }` (EN "Balance sheet & cash flow"), achteraan in UNITS. `ST.W.FC.bal = { st:'open' }`. Eigen versies met een vaste `units`-lijst doen niet mee.
  - NAV, onder Plannen na `overig`: `['bal', ['Balans & kasstroom','Balance sheet & cash flow'], 'scale', ['Balans','Balance']]`. Nieuw icoon `scale` in ICON.
  - `S.balPer ∈ 'Y'|'Q'|'M'`, standaard `'Q'`.
  - `A.balTable(ver, cmp, sheet:'bs'|'cf', per) → H`. Kolommen:
    - balans: 31-12 vorig jaar, dan per maand, kwartaal of jaar, dan de vergelijking op 31-12 en Δ;
    - kasstroom: de perioden, het jaar, de vergelijking jaar en Δ.

    Actualmaanden staan in de bestaande actualstijl. Kwartaal en jaar zijn de som (kasstroom) of de stand eind periode (balans). Een vergelijking met PY toont alleen 31-12-2026, elders `–`. Elke cel heeft `data-bx="<sheet>:<k>:<m|q|y>"` voor de celuitleg (taak 6).
  - `A.liqFigure(ver, cmp) → H`, via `A.figure`:
    - lijnen Total Cash en Free Cash excl. Contingency Reserve;
    - een vlak voor Free Cash incl. Contingency Reserve;
    - een rode stippellijn voor Min Liquidity;
    - een tabelweergave.
  - `V.bal.render()`, opbouw §6.1:
    1. kop met drie KPI's tegenover de vergelijking: kas eind jaar, netto schuld eind jaar (`mortgage − cash`) en laagste Free Cash excl.;
    2. kaarten 1–6;
    3. Uitgangspunten;
    4. Balance Sheet;
    5. cash flow statement.

    Voor PY: alleen de eindbalans 31-12-2026, met de melding uit §6.6.
  - Bewerken:
    - Kaarten 2, 3, 5 en 6 via `grid()` met `path:['bal']`, `kind:'bal'`, `unitId:'bal'`, `editable: m => ed && m > am`. De generieke celhandler schrijft `['bal', k, m]`.
    - Kaart 4 via `grid()` met ov-rijen, `path:['bal','wc']`: leeg = `null` = berekend (grijs). De celtip toont het voorstel en de verhouding.
    - `balmin` (CHGH) schrijft `['bal','min']`.
    - Kaart 2 toont dokkosten en investeringen in overige activa alleen-lezen, met links naar `#dokken` en `#afs`. Kaart 3 toont de aflossing bij verkoop en de leningstand alleen-lezen.
  - Verkopen (kaart 1):
    - ACT `saleadd`: dialoog via `A.ask`, met schip uit de vloot, maand, opbrengst, kosten en aflossing.
    - ACT `saledel`: alleen voor `src === ver` en een maand na de actuals.
    - CHGH `salef` (`data-id`, `data-f ∈ m|opbr|kost|afl`).
    - Elke verkoopwijziging is één `apply` met twee changes:
      - `['sale', id(, f)]`;
      - `['fleet', vid]` = `B.fleetFor(ver, vid, m|null)`.

      Regelteksten in het logboek: "Verkoop toegevoegd", "Verkoop verwijderd", "Verkoopmaand", "Opbrengst", "Commissie en kosten", "Aflossing bij verkoop".
    - Boekwaarde en boekresultaat staan alleen-lezen in de rij.
  - `unitRows('bal')`:
    - rij-`kind` `'bal'` met `path ['bal',k]` voor `FLOWK`;
    - `['bal','wc',k]` voor `WCK`, met `rowMeta(...).ov = 1`;
    - verkopen leveren `rm['sale:<id>'] = { vid, src }` en geen `d`-rijen.
  - `unitDelta('bal') = closing cash(ver) − closing cash(ref)`.
  - De afs-kaart "Investeringen en desinvesteringen in schepen" wordt één regel met een link naar `#bal` en gebruikt `D.cash` niet meer.
  - Kaart 5 heeft bovenaan de alleen-lezenregel "Netto resultaat", uit `B.pl(ver).nr`.
  - Kaart Uitgangspunten, alleen lezen, met drie blokken:
    1. de beginbalans (14 regels) met de herkomst, per versie de tekst uit §6.6;
    2. de toewijzing van Fleet: Σ scheepsboekwaarde, Σ dokboekwaarde, totaal, Fleet in de beginbalans en Δ, met per schip een inklapbare lijst;
    3. per actualmaand de kas volgens de administratie, de berekende kas en het niet verklaarde verschil.
  - Afschrijvingen & activa:
    - De dialoog bij het toevoegen van een activum (`oaadd`) krijgt de keuze "Other intangible fixed assets" of "Other tangible fixed assets", standaard tangible. Die komt in `D.oa[id].cls`, met `bv: 0`.
    - Bij een verkocht schip tonen de maanden na de verkoop "gestopt na verkoop in <maand>", zoals de bestaande stoptekst.

- [ ] **Stap 1: Schrijf de falende test `bal-ui-test.js`**

  Rol beheer, FC, `#bal`.

  ```js
  // invoer kaart 2: 1.000.000 vlootinvestering in mei
  const c0 = await ev(() => BT.bal('FC').bs[4]);
  await setCell('bal', 'capex', 4, '1.000.000');  // vult de grid-input in en dispatcht change
  const c1 = await ev(() => BT.bal('FC').bs[4]);
  ok(Math.abs((c0.cash - c1.cash) - 1e6) < 0.5 && Math.abs((c1.fleet - c0.fleet) - 1e6) < 0.5, 'investering: kas −1 mln, Fleet +1 mln');
  ok(await ev(() => APP.ST.LOG[0].unit === 'bal'), 'gelogd'); await click('[data-act="undo"]'); ok(Math.abs(await ev(() => BT.bal('FC').bs[4].cash) - c0.cash) < 0.5, 'ongedaan');
  ok(await isDisabled('bal', 'repay', 2), 'actualmaand maart vergrendeld');
  // werkkapitaalAnkers
  await setWc('trrec', 5, '12.000.000'); await setWc('trrec', 11, '13.200.000');
  const v = await ev(() => BT.bal('FC').wc.trrec.v);
  ok(Math.abs(v[8] - (12e6 + (13.2e6 - 12e6) * 3 / 6)) < 0.5, 'lineair tussen jun en dec');
  await setWc('trrec', 5, ''); ok(await ev(() => BT.data.FC.bal.wc.trrec[5] === null), 'leeg = berekend');
  await setWc('trrec', 5, 'abc'); ok(await toastShown(), 'tekst geweigerd');
  // verkoopWegEnTerug
  await click('[data-act="saledel"][data-id="sale-6202"]'); await confirmAsk();
  ok(await ev(() => JSON.stringify(BT.data.FC.fleet['6202']) === '[0,11]' && !BT.saleRes('FC').some(Boolean)), 'verkoop weg: vloot terug, geen boekresultaat');
  await click('[data-act="undo"]'); ok(await ev(() => BT.sales('FC')[0].res === 160000), 'terug via ongedaan maken');
  await setSale('sale-6202', 'm', 6); ok(await ev(() => BT.data.FC.fleet['6202'][1] === 6), 'verkoopmaand verschuift vlooteinde');
  ok(await ev(() => BT.bal('FC').bs.every(x => Math.abs(x.chk) < 0.5)), 'sluit na alle wijzigingen');
  // rol dir: alles alleen lezen; geen consolefouten; EN-taal toont "Balance sheet & cash flow"
  ```

- [ ] **Stap 2: Draai en zie hem falen**

  Run: `node bal-ui-test.js`

  Expected: FAIL, `#bal` toont "binnenkort".

- [ ] **Stap 3: Bouw het scherm en de aansluitingen**

  Volg het Interfaces-blok. Volg de dataviz-skill voor de grafiek en de bestaande kaart- en grid-stijl voor de rest.

- [ ] **Stap 4: Draai de test, de reeks en de screenshots**

  Run: `node bal-ui-test.js && bash run.sh && R=bal,kas node shot.js`

  Expected:
  - de test is OK;
  - de reeks is groen: voeg `bal` toe aan de routelijst van `v6-smoke` en `ovf-all`, met 0 overflow;
  - de PNG's op 400, 720, 1100 en 1440, licht en donker, zijn bekeken: geen overlap, geen afgekapte kolommen.

- [ ] **Stap 5: Commit**

  ```bash
  git add budgettool/app budgettool/tests
  git commit -m "Budgettool: scherm Balans & kasstroom met invoerkaarten, overzichten en liquiditeit"
  ```

---

### Taak 5: Momentopnamen, Status & verschillen, checks en checklist

**Files:**
- Modify:
  - `budgettool/app/app.js`: `snapData`, `scMeta`, `scTxt`, `scChange`, `snap.diff` (rm-tak `sale`), `restore` (`sale`, met vloot), `checkOne` tak `bal`;
  - `budgettool/app/balans-ui.js`: `A.checkBal`;
  - `budgettool/app/proces.js`: NOUN `bal`/`sale`, `restorePlan`, `SCW`, legenda, checklist-stap.
- Test: `budgettool/tests/bal-snap-test.js`

**Interfaces:**
- Consumes: taak 4 (`unitRows('bal')`, `rm['sale:<id>']`).
- Produces:
  - `snapData('bal').sc`:
    - `{ 'bal:min': n }`;
    - per verkoop `'sale:<id>:m'`, `'sale:<id>:opbr'`, `'sale:<id>:kost'` en `'sale:<id>:afl'`.

    `scTxt`: maand als maandnaam, bedragen via `F.n`. `SCREG` krijgt `min: 'Minimale liquiditeit'`, plus de vier verkoopregels uit taak 4.
  - `snap.diff`, rm-groep `sale`:
    - een toegevoegde of verwijderde verkoop geeft "Verkoop toegevoegd" of "Verkoop verwijderd";
    - `desc` = `<schip> · <maand> · <opbrengst>`.
  - `restore`:
    - zet verkopen terug (toevoegen of verwijderen, met `['fleet', vid]`);
    - zet velden terug via `scChange`;
    - zet maandregels terug via de bestaande `d`-tak;
    - zet wc-`null` terug als "berekend".
  - `A.checkBal(ver) → { err:[], warn:[], info:[] }`. Teksten NL/EN, met `go:'bal'`:

    | Niveau | Check |
    |---|---|
    | err | "De balans sluit niet in <maand> (verschil <F.n>)" |
    | err | "<schip>: aflossing bij verkoop <F.n> is hoger dan de leningstand <F.n>" |
    | warn | "Free Cash excl. Contingency Reserve onder Min Liquidity in <maanden>" |
    | warn | "<schip>: boekwinst mogelijk dubbel; in <maand> staat ook other income met de hand" (`top.oi[m] ≠ 0`) |
    | warn | "Werkkapitaalvoorstel niet beoordeeld: december leeg bij Trade receivables/Trade payables" |
    | warn | "De toewijzing van Fleet sluit niet aan (<F.n>)" (`|alloc.d| ≥ 1000`) |
    | info | "Niet verklaard kasverschil in <maand>: <F.n>; laad de actuals opnieuw" (als `LEDGER.synced` false, anders zonder de verwijzing) |

  - `checkOne('bal')` = `A.checkBal`. Het info-niveau verschijnt op Checks bij de waarschuwingen met het label "Melding" en blokkeert indienen niet.
  - Bestaande check (afs/dock): dokdagen of afschrijving na de verkoopmaand. Die gebruikt de bestaande "niet in de vloot"-tekst.
  - Checklist (proces.js): een stap "Balans & kasstroom" in fase Invullen, eigenaar Thomas de Graaf. Punten:
    - verkopen ingevuld;
    - investeringen en financiering ingevuld;
    - werkkapitaal beoordeeld;
    - liquiditeit boven minimum.

- [ ] **Stap 1: Schrijf de falende test `bal-snap-test.js`**

  Opzet als `snap54-test.js`.

  ```js
  // startmomentopname heeft sc met bal:min en sale-velden
  // wijzig: min 12 mln, wc trrec jun 12 mln, verkoop Kluut naar aug, nieuwe verkoop 6304 in nov
  const rows = diff(start, cur);
  ok(has(rows, 'bal:min', '10.000.000', '12.000.000') && has(rows, 'sale:sale-6202:m', 'sep', 'aug') && rows.some(r => r.regel === 'Verkoop toegevoegd'), 'Status toont instelling, verkoopmaand en nieuwe verkoop');
  ok(rows.some(r => r.key === 'bal:wc:trrec' && r.m === 5 && r.old === null), 'lege werkkapitaalmaand als berekend');
  // herstel: alles terug, vlooteinde Kluut 8, verkoop 6304 weg, log heeft herstelregel
  // checks: afl Kluut 200 mln → err; free < min bij restr 20 mln → warn; oi sep 50.000 met de hand → warn dubbel;
  //         vóór reloadAct info met 3.100 en 'laad de actuals opnieuw'; Rietgans-verkoop aug → err dokdagen buiten de vloot (dock)
  // EN: 'Sale added', 'Minimum liquidity'
  ```

- [ ] **Stap 2: Draai en zie hem falen**

  Run: `node bal-snap-test.js`

  Expected: FAIL op de ontbrekende `sc['bal:min']`.

- [ ] **Stap 3: Bouw de onderdelen uit het Interfaces-blok**

- [ ] **Stap 4: Draai de test en de reeks**

  Run: `node bal-snap-test.js && bash run.sh`

  Expected:
  - OK;
  - `proces6-test` krijgt de nieuwe stap. De verwachte aantallen stijgen bewust: noteer het aantal;
  - verder groen.

- [ ] **Stap 5: Commit**

  ```bash
  git add budgettool/app budgettool/tests
  git commit -m "Budgettool: balans en kasstroom in momentopnamen, Status, herstel, checks en checklist"
  ```

---

### Taak 6: Rapport, celuitleg, scenario's en startpagina

**Files:**
- Modify:
  - `budgettool/app/rapport.js`: `V.kas`, `cashVers`, KR en `cxKas` vervangen; scenario (rond regel 1096);
  - `budgettool/app/app.js`: NAV-label `kas`, startpagina-tegel.
- Test: `budgettool/tests/bal-rap-test.js`, en `rap6-test.js` aanpassen.

**Interfaces:**
- Consumes: `A.balTable`, `A.liqFigure`, `B.bal(ver, sc)`, `B.balWhy`.
- Produces:
  - De route blijft `#kas`, met label `['Balans & kasstroom','Balance sheet & cash flow']` en kort label `['Balans & kas','BS & cash']`. De inhoud is alleen lezen:
    - liquiditeitsgrafiek;
    - Balance Sheet;
    - cash flow statement;
    - schakelaar Jaar | Kwartalen | Maanden.
  - Celuitleg: een klik op `[data-bx]` opent het bestaande uitlegpaneel met `B.balWhy` en de bron. "Boekresultaat verkoop <schip>" staat bij other income, en de W&V-celuitleg van oi toont het ook.
  - Scenario: de kasimpact is de laagste Free Cash excl. uit `B.bal('FC', sc)`, met de maand ervan en "onder het minimum" bij `< D.bal.min`. Bij een scenario veranderen alleen de W&V en het voorstel voor Trade receivables/Trade payables. Ingevulde werkkapitaalstanden blijven staan.
  - Startpagina: tegel "Netto schuld eind jaar" (`bs[11].mortgage − bs[11].cash`):
    - Δ tegenover de vergelijking (lager = gunstig);
    - sparkline per maand;
    - infotekst `st.nd`.

    Andere kascijfers op de startpagina komen uit `B.bal`.

- [ ] **Stap 1: Schrijf de falende test `bal-rap-test.js`**

  ```js
  ok(h1('#kas') === 'Balans & kasstroom' && countRows('#kas table.bs tbody tr') >= B.BSL.length - 5, 'rapport toont Balance Sheet');
  await click('[data-bx="cf:other:y"]'); ok(panelText().includes('Boekresultaat verkoop Kluut'), 'celuitleg other');
  ok(tileText('Netto schuld eind jaar').includes(fmtM(bs11.mortgage - bs11.cash)), 'startpagina-tegel');
  // scenario util −5: laagste vrije kas lager dan zonder scenario
  ```

- [ ] **Stap 2: Draai en zie hem falen**

  Run: `node bal-rap-test.js`

  Expected: FAIL op de h1 `Kasstroom`.

- [ ] **Stap 3: Bouw de onderdelen uit het Interfaces-blok**

  `rap6-test` krijgt nieuwe verwachtingen voor de kasrapportage: de oude KR-rijen bestaan niet meer.

- [ ] **Stap 4: Draai de test en de reeks**

  Run: `node bal-rap-test.js && bash run.sh`

  Expected: OK en groen.

- [ ] **Stap 5: Commit**

  ```bash
  git add budgettool/app budgettool/tests
  git commit -m "Budgettool: rapport Balans & kasstroom, celuitleg, scenario-kasimpact en tegel netto schuld"
  ```

---

### Taak 7: Excel-export en presentaties; oude kasstroom weg

**Files:**
- Modify:
  - `budgettool/app/excel.js`: specs, `ST.XL`-migratie, de melding "geen sjabloon" voor `bal`;
  - `budgettool/app/present.js`: `T.kas`, `T.balans`, `T.kasstroom`, TPL `rvc`/`dir`, aanvulling van opgeslagen decks;
  - `budgettool/app/data.js`: `cash()`, `hasCash`, `CASH`, `D.cash` en hun `syncAct`/`addVer`-regels verwijderen.
- Test: `budgettool/tests/bal-xls-pres-test.js`; `xls6-test.js` en `pe-test.js` aanpassen.

**Interfaces:**
- Produces:
  - Excel-export: specs `bal` ("Balans per maand" / "Balance sheet by month") en `cf` ("Kasstroom per maand" / "Cash flow by month").
    - Rijen `B.BSL` en `B.CFL`. Kolommen: begin (alleen balans), jan–dec en jaar, dan de vergelijkingsversie en Δ.
    - Actualmaanden zijn gemarkeerd zoals in de bestaande bladen.
    - Een opgeslagen keuze `cash` wordt `bal` + `cf`.
  - Excel-sjablonen: het onderdeel `bal` meldt "Voor Balans & kasstroom is er geen Excel-sjabloon" (NL/EN).
  - Presentaties:
    - `T.kas` toont de vrije kas per maand tegenover het minimum, met de convenanttekst vanaf `D.bal.min`.
    - `T.balans` toont de jaareinde-balans tegenover de vergelijking.
    - `T.kasstroom` toont het kasstroomoverzicht per jaar en kwartaal.
    - Beide nieuwe dia's zitten in TPL `rvc` en `dir`, direct na `kas`.
    - Een opgeslagen deck van die templates zonder de nieuwe dia's krijgt ze één keer achter `kas` (vlag `v55` in de deck-opslag).
  - Na deze taak geeft `grep -n "B\.cash(\|hasCash\|B\.CASH\|\.cash\.open\|D\.cash" budgettool/app/*.js` geen treffers.

- [ ] **Stap 1: Schrijf de falende test `bal-xls-pres-test.js`**

  Opzet als `xls6-test.js` en `pe-test.js`.

  ```js
  // export met bal + cf: werkmap heeft bladen 'Balans per maand' en 'Kasstroom per maand'; A-kolom bevat 'Fleet', 'Cash at bank', 'TOTAL ASSETS', 'Cash closing balance'
  // waarde Cash at bank dec = B.bal('FC').bs[11].cash (afgerond)
  // pptx van deck rvc bevat dia-titels met 'Balance Sheet' en 'Cash flow'; kasdia noemt '10,0 mln' minimum
  // grep-regel hierboven geeft 0 treffers (child_process)
  ```

- [ ] **Stap 2: Draai en zie hem falen**

  Run: `node bal-xls-pres-test.js`

  Expected: FAIL op het ontbrekende blad.

- [ ] **Stap 3: Bouw de onderdelen uit het Interfaces-blok en verwijder de oude kasstroom**

- [ ] **Stap 4: Draai de test en de reeks**

  Run: `node bal-xls-pres-test.js && bash run.sh`

  Expected: OK. `xls6-test` en `pe-test` hebben bewust aangepaste aantallen (noteer ze), en de rest is groen.

- [ ] **Stap 5: Commit**

  ```bash
  git add budgettool/app budgettool/tests
  git commit -m "Budgettool: balans en kasstroom in Excel-export en presentaties; oude kasstroom per kwartaal verwijderd"
  ```

---

### Taak 8: Hulp, release 5.5, eindcontrole en publicatie

**Files:**
- Modify:
  - `budgettool/app/help.js`: begrippen, infoteksten `in.bal`, `st.nd`, `r-kas`, en het REL-item 5.5;
  - `budgettool/app/index.html`: `claude:search`;
  - `budgettool/README.md`;
  - `budgettool/tests/rap6-test.js`: de versieverwachting.
- Test: de hele reeks, de screenshots, en de publicatie.

**Interfaces:**
- Produces:
  - Begrippen (NL/EN): werkkapitaal, vrije kas, contingency reserve, minimale liquiditeit, netto schuld, boekresultaat verkoop, toewijzing Fleet, niet verklaard kasverschil.
  - REL-item:
    ```
    ['2027-04-21', '5.5', 'invoer',
     [<NL: balans en kasstroom per maand, zes kaarten, verkoop van schepen bepaalt vlooteinde
       en boekresultaat, rapport, export, presentaties; bewust gewijzigd: kasstroom per kwartaal
       vervangen, other income Kluut nu uit de verkoop>, <EN>],
     'Group Control', 'Mark Jansen', 'Joost Mulder']
    ```
  - `rap6-test` verwacht:
    - `'Versie 5.5 van 21 april 2027: 1 wijziging, getest en gecontroleerd'`;
    - `'versie 5.5,versie 5.4,versie 5.3'`;
    - EN `'Version 5.5 of 21 April 2027: 1 change, tested and checked'`.

- [ ] **Stap 1: Pas `rap6-test` aan en zie hem falen**

  Run: `node rap6-test.js`

  Expected: FAIL op `Versie 5.4`.

- [ ] **Stap 2: Schrijf de hulpteksten en het REL-item, en werk `claude:search` bij**

  `claude:search` noemt balans en kasstroom per maand en blijft onder 600 tekens.

- [ ] **Stap 3: Draai de volledige controle**

  Run:
  ```bash
  cd budgettool/tests && bash run.sh 2>&1 | tee out/suite-55.log
  for t in bal-engine-test bal-ui-test bal-snap-test bal-rap-test bal-xls-pres-test; do node $t.js | tail -3; done
  R=bal,kas,start,afs,export,presentatie,status,checks node shot.js
  node -e "for (const f of require('fs').readdirSync('../app').filter(f=>f.endsWith('.js'))) new Function(require('fs').readFileSync('../app/'+f,'utf8'))"
  grep -nE "alert\(|<a [^>]*download|innerHTML *=.*\\\$\{" ../app/*.js
  ```

  Expected:
  - alle tests OK;
  - 0 consolefouten;
  - `ovf-all` 0 problemen, met `bal` in de lijst;
  - de syntaxcheck stil;
  - de verbodengrep zonder nieuwe treffers;
  - de screenshots bekeken.

- [ ] **Stap 4: Commit en push**

  ```bash
  git add budgettool docs
  git commit -m "Budgettool 5.5: hulp, begrippen en release notes voor balans en kasstroom"
  git push -u origin claude/loving-fermi-icntxe
  ```

  Werk de PR #4-beschrijving bij: van "ontwerp" naar "ontwerp en bouw".

- [ ] **Stap 5: Publiceer het artifact**

  Doel: slug `35a1b9f9-08e5-4728-84a1-29d4f8345cbf`.
  1. Eerst `list_files`.
  2. Dan `publish_files`, met de paden uit `budgettool/app/` en de nieuwe bestanden `balans.js` en `balans-ui.js`.

  Een `base_version` is niet nodig: de laatste publicatie (`1797281609-9347`) staat al in deze sessie. `get_artifact` is daarom niet nodig.

  Expected: een nieuwe versie-id. De pagina laadt in `artifact-emulator` zonder consolefouten.
