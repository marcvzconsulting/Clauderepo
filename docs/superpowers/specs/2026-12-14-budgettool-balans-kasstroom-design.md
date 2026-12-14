# Budgettool: balans en kasstroom per maand (groep) — ontwerp

Datum: 14 december 2026 · Status: ter goedkeuring (na review door een bouwer, vragen verwerkt) · Prototype: `budgettool/app/` (versie 5.4)

## 1. Doel en waarom

De eigenaar wil in het budgettool-prototype (fictieve rederij, NL/EN) een **balans en een volledige kasstroom per maand**, **alleen op groepsniveau**, met de **opbouw van zijn eerdere Budgettool** (tab "Balans & Cash Flow").

Het waarom, zoals voorgelegd en niet tegengesproken: net als in LucaNet een sluitend geheel van W&V, balans en kasstroom. Daarmee zijn liquiditeit, netto schuld en het kasminimum in elke forecast zichtbaar, en loopt een wijziging in de W&V, de dokkingen of de investeringen vanzelf door naar de kas.

Nu rekent de tool de kasstroom per kwartaal vanaf de EBITDA (`data.js`, `cash()`):
- zonder werkkapitaal;
- zonder balans;
- met vaste posten voor nieuwbouw, lening, verkoop en aflossing (`CASH`).

## 2. Doelen

1. Een balans per maandeinde voor de groep, in USD:
   - in FC1 2027: actualmaanden jan–mrt, daarna forecast;
   - in Budget 2027: het hele jaar.

   De balans sluit elke maand, zonder sluitpost.
2. Een kasstroomoverzicht per maand volgens de indirecte methode. Kwartaal en jaar zijn de som van de maanden. De kas eind maand is dezelfde als op de balans.
3. Invoerkaarten zoals in de oude tool, waarmee Group Control de posten invult die niet uit de W&V volgen:
   1. verkoop van schepen;
   2. investeringen;
   3. financiering;
   4. werkkapitaal en voorzieningen;
   5. eigen vermogen;
   6. liquiditeit.
4. Een liquiditeitsgrafiek per maand met het minimum.
5. Opgenomen in de bestaande werking:
   - ronde en goedkeuring;
   - logboek, ongedaan maken, momentopnamen, Status & verschillen;
   - checks;
   - Excel-export, presentaties, startpagina;
   - hulp, begrippen en release notes.

## 3. Niet-doelen (deze versie)

- Balans per juridische entiteit, en intercompany-eliminatie op de balans.
- Een balans per maand of een kasstroom voor **Actual 2026**. Van 2026 komt alleen de eindbalans per 31-12-2026, als beginbalans.
- Werkkapitaal uit dagen (DSO, DPO, voorraaddagen). Dat kan later een bron zijn voor het voorstel in kaart 4.
- Rente uitrekenen uit de leningstand. Rente blijft invoer bij Overige posten en wordt betaald in de maand van de last.
- Een apart betaalritme voor belasting. Die wordt betaald in de maand van de last.
- Capitalised financing costs en Minority interests. De fictieve groep heeft ze niet: de regels bestaan niet in deze versie.
- Een Excel-sjabloon (download en upload) voor de nieuwe invoerkaarten. Het Excel-scherm meldt dat dit onderdeel geen sjabloon heeft.

## 4. Anti-doelen (mislukt, ook als het technisch werkt)

- Een balans die alleen sluit dankzij een verborgen sluitpost, of een kasverschil in de actualmaanden dat wordt weggepoetst in plaats van getoond.
- Cijfers, namen, rekeningnummers of teksten uit de oude tool of uit echte data overnemen. Alleen de **opbouw** (regels, volgorde, mechaniek) komt mee. Alles blijft fictief en gemarkeerd als "Fictieve cijfers".
- Een veranderd netto resultaat van FC1 2027 of Budget 2027 (zie 6.8, boekresultaat Kluut).
- Bestaande schermen, tests of opgeslagen gegevens die kapotgaan.

## 5. Aanpakken

- **A. Doorrekenen vanuit een beginbalans, zoals de oude tool — gekozen.**
  - Werking:
    - Beginbalans per 31-12-2026.
    - Per maand volgen de posten uit W&V, Dokkingen, Afschrijvingen & activa en de invoerkaarten.
    - De kas volgt uit de kasstroom.
  - Voordelen:
    - De balans sluit doordat alles op elkaar is afgestemd.
    - Een wijziging in de forecast loopt door naar de liquiditeit.
  - Gekozen door de eigenaar op 14-12-2026.
- **B. De hele balans per maand invullen; de kasstroom is het verschil.**
  - Eenvoudig.
  - Een gewijzigde forecast komt dan niet in de kas, en de balans sluit alleen als iemand dat zelf regelt. Dit werkt tegen het doel.
- **C. Zoals A, maar werkkapitaal uit dagen (DSO, DPO).**
  - Past bij een model.
  - Wijkt af van wat de gebruikers uit de oude tool kennen (standen eind maand met een voorstel). Afgevallen voor deze versie.

## 6. Wat vastligt

### 6.1 Scherm en navigatie

- **Nieuw scherm onder Plannen: "Balans & kasstroom"** (EN "Balance sheet & cash flow").
  - Route `#bal`, kort label "Balans".
  - Opbouw van boven naar beneden, zoals de oude tool:
    1. kop met kerncijfers: kas eind jaar, netto schuld eind jaar en laagste vrije kas, elk tegenover de vergelijkingsversie;
    2. invoerkaarten 1–6;
    3. kaart **Uitgangspunten** met de beginbalans en de herkomst;
    4. **Balance Sheet**;
    5. **Consolidated cash flow statement**.
  - Beide overzichten hebben een schakelaar **Jaar | Kwartalen | Maanden**.
  - Er is een vergelijkingskolom (de vergelijkingsversie uit de bovenbalk) en een Δ-kolom.
  - Actualmaanden staan in de bestaande actualstijl.
- **Rapporten → Kasstroom wordt "Balans & kasstroom".** Dat is een alleen-lezenversie voor iedereen, met:
  - de liquiditeitsgrafiek per maand;
  - beide overzichten;
  - celuitleg die per getal de opbouw en de bron toont, zoals in de andere rapporten.

  Dezelfde rekenkern voedt ook de scenario's (kasimpact) en de celuitleg.
- **Regelnamen** van de overzichten zijn Engels, zoals in de oude tool en het scheepstemplate. Toelichtingen en kaarten staan in NL en EN.

### 6.2 Balance Sheet (regels en volgorde)

```
Fixed assets
  Other intangible fixed assets
  Fleet
  Other tangible fixed assets
  Financial fixed assets
  Total fixed assets
Current assets
  Stock
  Trade receivables
  Other receivables
  Current assets
Cash at bank
TOTAL ASSETS
Equity
  Shareholders' equity
  Total equity
Provisions
Long-term liabilities
  Mortgage loans
  Other long-term liabilities
  Total long-term liabilities
Current liabilities
  Trade payables
  Other current liabilities
  Total current liabilities
TOTAL LIABILITIES
check (TOTAL ASSETS − TOTAL LIABILITIES; moet 0 zijn)
```

Kolommen:
- 31-12-2026, de beginbalans;
- elk maandeinde, of kwartaal- en jaareinde volgens de schakelaar;
- de vergelijkingsversie op hetzelfde moment, en de Δ.

### 6.3 Consolidated cash flow statement (regels en volgorde)

```
EBITDA
Movement in provisions
Changes in working capital
Other (e.g. paid / received interest, tax)
Cash flow from operating activities
Investment (in)tangible fixed assets
Divestment tangible fixed assets
Cash flow from investing activities
Repayment debt / new loans
Dividend / equity
Cash flow from financing activities
Total Net Cash Flow
Cash opening balance
Exchange rate difference
Cash closing balance
```

### 6.4 Rekenregels per maand m

Begin is de beginbalans. Daarna geldt per maand de stand van m−1 plus de mutaties. Alle W&V-bedragen komen uit de geconsolideerde W&V (TRX, `B.pl`).

| Regel | Regel per maand |
|---|---|
| Fleet | + dokkosten (Dokkingen) + vlootinvesteringen (kaart 2) − afschrijving schepen, bestaande dokkingen, nieuwe dokkingen en afboekingen (Afschrijvingen & activa) − boekwaarde verkochte schepen (kaart 1) |
| Other intangible / Other tangible fixed assets | + investering − afschrijving van de overige activa, per activum ingedeeld (zie 6.10) |
| Financial fixed assets | Vast, gelijk aan de beginbalans |
| Stock, Trade receivables, Other receivables, Provisions, Trade payables, Other current liabilities | Stand uit kaart 4 |
| Shareholders' equity | + netto resultaat − dividend + overige mutaties (kaart 5) |
| Mortgage loans | − aflossing + nieuwe leningen (kaart 3) − aflossing bij verkoop (kaart 1) |
| Other long-term liabilities | Vast, gelijk aan de beginbalans |
| Cash at bank | Uit de kasstroom (hieronder) |

| Kasstroomregel | Berekening |
|---|---|
| EBITDA | EBITDA uit de W&V |
| Movement in provisions | Δ Provisions |
| Changes in working capital | −Δ Stock − Δ Trade receivables − Δ Other receivables + Δ Trade payables + Δ Other current liabilities |
| Other | Financiële baten + financiële lasten + belasting + other income − boekresultaat verkopen (het boekresultaat is geen kas) |
| Investment | −(dokkosten + vlootinvesteringen + investeringen overige activa) |
| Divestment | Verkoopopbrengst − commissie en kosten |
| Repayment debt / new loans | − aflossing + nieuwe leningen − aflossing bij verkoop |
| Dividend / equity | − dividend + overige mutaties eigen vermogen |
| Exchange rate difference | Koersresultaat uit de W&V (FX, behandeld als koersverschil op de kas) |
| Cash closing balance | Cash opening balance + Total Net Cash Flow + Exchange rate difference |

De balans sluit elke maand wiskundig zolang de beginbalans sluit en het netto resultaat precies is opgebouwd uit EBITDA, other income, D&A, financieel resultaat, FX en belasting. De check-regel is er om fouten te vangen, niet om iets bij te sturen.

### 6.5 Invoerkaarten

Elke kaart volgt het patroon van de bestaande invoerschermen:
- maanden met actuals zijn vergrendeld;
- elke wijziging loopt via `APP.apply` (logboek, ongedaan maken, opslaan);
- per regel is er een vergelijking met de vergelijkingsversie.

1. **Verkoop van schepen.** Een lijst met per verkoop:
   - schip (keuzelijst van schepen in de vloot);
   - verkoopmaand;
   - opbrengst;
   - commissie en kosten;
   - aflossing lening.

   Toegevoegd, verwijderd en gewijzigd worden net als dokregels en overige activa. Berekend en alleen te lezen:
   - de **boekwaarde op de verkoopdatum**: scheepsboekwaarde 1 jan − scheepsafschrijving t/m de verkoopmaand + dokboekwaarde op dat moment (bestaande + nieuwe dokkingen, na afschrijving en afboeking);
   - het **boekresultaat**: opbrengst − kosten − boekwaarde.

   Gevolgen:
   - De verkoopmaand is de **laatste maand in de vloot**. De tool zet het einde van de vlootperiode van dat schip, zodat trading result, dagen en afschrijving daarna stoppen.
   - Verwijdert u de verkoop, dan krijgt het schip zijn vlootperiode uit de vlootplanning terug.
   - Op Schepen, Dokkingen en Afschrijvingen & activa gelden de bestaande meldingen voor invoer buiten de vloot.
   - Het boekresultaat gaat naar de W&V-regel other income, in de verkoopmaand. In de celuitleg staat het als "boekresultaat verkoop <schip>".
2. **Investeringen.**
   - Dokkingen: per maand, uit Dokkingen. Alleen lezen, met een link.
   - **Nieuwbouw en overige vlootinvesteringen**: invoer per maand. Dit vervangt `cash.nb`.
   - Investeringen overige activa: uit Afschrijvingen & activa. Alleen lezen, met een link.
3. **Financiering.** Per maand **aflossing** (positief bedrag) en **nieuwe leningen**. Dit vervangt `CASH.repay` en `cash.loan`. Aflossingen bij verkoop uit kaart 1 tellen automatisch mee en staan hier als extra regel (alleen lezen). Daaronder staat de stand van Mortgage loans eind maand.
4. **Werkkapitaal en voorzieningen (stand eind maand).**
   - Regels: Stock, Trade receivables, Other receivables, Provisions, Trade payables, Other current liabilities.
   - Per regel vult u de **stand** in voor de maanden die u wilt vastleggen. December is het jaareinde.
   - Tussen de vaste punten loopt de stand **lineair**: laatste actualmaand (of de beginbalans), ingevulde maanden en het jaareinde.
   - Een berekende stand staat grijs, net als "berekend" bij vaste bedragen.
   - Is december leeg, dan geldt het **voorstel**:
     - Trade receivables en Trade payables: de stand in de laatste actualmaand gedeeld door de netto-omzet van de drie maanden t/m die maand, maal de netto-omzet van okt–dec van het planjaar.
     - Budget 2027 heeft geen actualmaanden. Daar is de basis de beginbalans en de netto-omzet okt–dec 2026 (Actual 2026).
     - Voor de andere regels is het voorstel gelijk aan de laatst bekende stand.
     - Het voorstel en de verhouding staan bij de regel.
5. **Eigen vermogen.** Het netto resultaat komt automatisch uit de W&V en is alleen te lezen. Invoer per maand: **dividend** (positief = uitkering) en **overige mutaties** (positief = kas in, bijvoorbeeld kapitaalstorting).
6. **Liquiditeit.**
   - Grafiek per maand, met de bestaande grafiekconventies (`A.figure`, tabelweergave, tooltip):
     - **Total Cash** (lijn);
     - **Free Cash excl. Contingency Reserve** (lijn): kas − niet vrij beschikbare kas;
     - **Free Cash incl. Contingency Reserve** (vlak): dat min de contingency reserve;
     - **Min Liquidity** (rode stippellijn).
   - Invoer:
     - per maand **niet vrij beschikbare kas** (onderpand, restricted cash);
     - per maand de **contingency reserve**;
     - de **minimale liquiditeit** per versie (één bedrag; vervangt `CASH.min`, standaard 10 mln).
   - Het minimum geldt voor Free Cash excl. Contingency Reserve.

**Uitgangspunten** (kaart, alleen lezen) toont:
- de beginbalans en de herkomst;
- de toewijzing van Fleet per schip (zie 6.9);
- per actualmaand de kas volgens de administratie tegenover de berekende kas (zie 6.7).

### 6.6 Versies

- **FC1 2027:**
  - beginbalans = de eindbalans van Actual 2026 per 31-12-2026, uit de administratie;
  - jan–mrt zijn actualmaanden (vergrendelde invoer);
  - apr–dec is forecast.
- **Budget 2027:**
  - beginbalans = de **verwachte** stand per 31-12-2026, opgesteld bij het budget in oktober 2026 (basis FC3 2026);
  - die wijkt dus licht af van de echte stand;
  - het hele jaar is budget.
- **Actual 2026:** het scherm toont alleen de eindbalans per 31-12-2026, met de melding dat de kasstroom 2026 en de maandbalansen 2026 niet in het prototype zitten.
- **Nieuwe versie in hetzelfde jaar** (een kopie, bijvoorbeeld FC2 uit FC1): neemt de invoer van de kaarten, de verkopen en de beginbalans van de bron over, net als de andere onderdelen.
  - Uitzondering: komt de kopie van Budget, dan is de beginbalans de **actual** stand per 31-12-2026 (uit de administratie). Dat volgt de bestaande werking, waarin de kasbeginstand van een forecast uit de actuals komt (`syncAct`). Anders zou elke actualmaand een kasverschil tonen.
- **Budget voor het volgende jaar** (gecombineerde ronde, `addPair` → `nextYear`) — *keuze van de ontwerper*:
  - De beginbalans is de **berekende eindbalans per 31-12** van de bronforecast. Zo is ook Budget 2027 ontstaan uit FC3 2026.
  - De scheepsboekwaarden per 1 januari rollen mee: boekwaarde min scheepsafschrijving van het jaar. Verkochte schepen vallen weg, en de dokboekwaarden rollen al mee in `nextYear`.
  - De toewijzing van Fleet sluit daardoor weer aan.
  - Verkopen beginnen leeg.
  - Aflossingen worden per maand overgenomen; het schema loopt door, begrensd door de leningstand.
  - Nieuwe leningen, vlootinvesteringen, dividend en overige mutaties beginnen leeg.
  - De werkkapitaalstanden beginnen leeg, dus geldt het voorstel.
  - Restricted cash, contingency reserve en het minimum worden overgenomen.

### 6.7 Actualmaanden

- In FC1 2027 rekent de motor de actualmaanden jan–mrt op dezelfde manier door, met vergrendelde actual-invoer:
  - werkkapitaalstanden;
  - aflossingen;
  - dividend;
  - en zo verder.
- Daarnaast is per actualmaand de **kas volgens de administratie** opgeslagen. De check en de kaart Uitgangspunten vergelijken die met de berekende kas.
- Een verschil wordt getoond als "Niet verklaard kasverschil", niet weggewerkt.
- **Actuals opnieuw laden** (`reloadAct`, de nagekomen boekingen in `LATE`) — *keuze van de ontwerper*:
  - Elke nagekomen boeking krijgt een tegenboeking op de balans, zoals in een echte administratie:
    - kosten (reparatie, havengeld, licenties, auditfactuur) → Trade payables;
    - de creditnota op opbrengsten → Other receivables;
    - de herwaardering van de EUR-rekening → Cash at bank.
  - De kas volgens de administratie bevat die herwaardering al, want de bank kent geen "nagekomen" boeking.
  - Gevolg:
    - Vóór het herladen toont de check in maart een niet verklaard kasverschil van 3.100, met de verwijzing "laad de actuals opnieuw".
    - Na het herladen is het verschil 0.
    - Alle andere nagekomen boekingen laten de kas ongemoeid.
  - Dit laat de controle eerlijk zien, in lijn met het anti-doel.

### 6.8 Boekresultaat Kluut (W&V blijft gelijk)

- Nu staat de boekwinst op de verkoop van Kluut met de hand bij Overige posten (other income):
  - FC1: 160.000 in september;
  - Budget: 420.000 in december.
- Dat bedrag komt voortaan uit kaart 1. De handmatige invoer gaat naar 0.
- De scheepsboekwaarde van Kluut per 1 januari wordt per versie zo gekozen dat het berekende boekresultaat precies 160.000 en 420.000 is.
- Het netto resultaat van beide versies blijft daardoor gelijk. Een test bewaakt dit.
- Een check waarschuwt als er in de verkoopmaand ook nog other income met de hand staat ("telt mogelijk dubbel"), net als in de oude tool.

### 6.9 Boekwaarde per schip en de dokboekwaarde uit versie 5.3

- De beginbalans heeft één bedrag **Fleet**, uit de administratie.
- Per schip is er daarnaast een **scheepsboekwaarde per 1 januari**. Dat zijn fictieve data per versie, alleen te lezen, en ze zijn nodig voor de verkoop.
- De **dokboekwaarde** per schip blijft invoer op Afschrijvingen & activa, zoals in 5.3.
- Σ scheepsboekwaarde + Σ dokboekwaarde vormen samen de **toewijzing** van Fleet. Fleet zelf staat vast.
- Wijkt de toewijzing af van Fleet in de beginbalans, dan meldt een check dat de toewijzing niet aansluit. In de fictieve data sluit hij aan.
- Een gewijzigde dokboekwaarde verandert dus de afboeking (en daarmee de W&V en Fleet in de loop van het jaar), maar niet de beginbalans.
- In Budget 2027 is de dokboekwaarde 0, zoals in 5.3. De scheepsboekwaarden zijn daar zo gekozen dat ze samen Fleet vormen.

### 6.10 Overige activa

Elk overig activum krijgt een balansregel:

| Activum | Balansregel |
|---|---|
| Software planningssysteem | Other intangible fixed assets |
| Kantoor en inrichting, ICT-hardware, Bedrijfsauto's, Kantoor Crew Services, Gebruiksrecht kantoorhuur | Other tangible fixed assets |

- Een nieuw activum krijgt bij toevoegen een keuze tussen deze twee; de standaard is tangible.
- De beginwaarde per activum is fictief en sluit aan op de beginbalans.

### 6.11 Proces

- **Nieuw onderdeel "Balans & kasstroom"**, invuller Group Control (Thomas de Graaf). Het doet mee aan de ronde: indienen, goedkeuren en terugsturen, net als de andere onderdelen.
- **Momentopnamen en Status & verschillen** omvatten:
  - alle invoerregels per maand;
  - lege maanden in kaart 4, net als "berekend" bij vaste bedragen;
  - de verkopen als lijstregels, net als dokregels en activa (toegevoegd, verwijderd);
  - de minimale liquiditeit als instelling, net als in 5.4.

  Herstellen zet dit allemaal terug.
- **Checks:**
  - fout: de balans sluit niet in maand X;
  - fout: de aflossing bij verkoop is hoger dan de leningstand;
  - waarschuwing: Free Cash excl. Contingency Reserve onder Min Liquidity in maand X;
  - waarschuwing: boekwinst mogelijk dubbel (6.8);
  - waarschuwing: het werkkapitaalvoorstel is niet beoordeeld (december leeg bij Trade receivables of Trade payables);
  - waarschuwing: de toewijzing van Fleet sluit niet aan (6.9);
  - melding: niet verklaard kasverschil in een actualmaand (6.7).
- **Proces & checklist:** een stap "Balans & kasstroom" met de punten verkopen, investeringen en financiering ingevuld, werkkapitaal beoordeeld en liquiditeit boven minimum.

### 6.12 Export, presentaties en startpagina

- **Excel-export:**
  - de keuze "Kasstroom per kwartaal" wordt **"Balans per maand"** en **"Kasstroom per maand"**;
  - het zijn twee bladen met dezelfde regels als de overzichten;
  - actualmaanden zijn gemarkeerd;
  - er is een vergelijkingsversie.
- **Presentaties:**
  - de kasdia gebruikt de maandelijkse vrije kas tegenover het minimum;
  - het deck Kwartaal RvC en het directiedeck krijgen een dia **Balance Sheet** (jaareinde tegenover de vergelijking) en een dia **Cash flow** (jaar en kwartalen).
- **Startpagina:** de kascijfers komen uit de nieuwe berekening. Er komt één tegel **Netto schuld eind jaar** (Mortgage loans − Cash at bank), met de Δ tegenover de vergelijking en een sparkline per maand.

### 6.13 Fictieve beginbalans (orde van grootte)

Bedragen in USD, per 31-12-2026, FC1 (actual). Budget wijkt licht af. De bouwer kiest de exacte getallen, maar binnen deze orde en sluitend.

| Regel | Bedrag |
|---|---|
| Other intangible fixed assets | ≈ 0,3 mln |
| Fleet | ≈ 190–230 mln (scheepsafschrijving ≈ 20 mln per jaar) |
| Other tangible fixed assets | ≈ 3–4 mln |
| Financial fixed assets | ≈ 2,5 mln |
| Stock | ≈ 3 mln |
| Trade receivables | ≈ 1,2 maand netto-omzet |
| Other receivables | ≈ 2 mln |
| Cash at bank | 17,4 mln (nu `CASH.open.FC`; Budget 18,0 mln) |
| Provisions | ≈ 1,5 mln |
| Mortgage loans | ≈ 115–120 mln (passend bij ≈ 5,3 mln rente per jaar) |
| Other long-term liabilities | ≈ 2 mln |
| Trade payables | ≈ 1 maand opex en reiskosten |
| Other current liabilities | ≈ 6 mln |
| Shareholders' equity | het sluitende bedrag van de **beginbalans** (alleen daar, niet per maand) |

Fictieve invoer:
- Aflossingen 2,45 mln aan het eind van elk kwartaal.
- Nieuwe lening 14 mln en vlootinvestering 18,5 mln in de opleveringsmaand van Zeemeeuw (FC1 jul, Budget jun, gelijk aan de huidige gegevens).
- Kluut verkocht:
  - FC1: september, 5,5 mln;
  - Budget: december, 6,1 mln.
- Dividend in juni.
- Restricted cash en contingency reserve vast per maand.
- Minimum 10 mln.

## 7. Randvoorwaarden

- De artifact-regels:
  - geen `alert()`;
  - geen `<a download>` (gebruik `A.saveFile`);
  - `localStorage` alleen binnen try/catch;
  - gewone `#hash`-routes;
  - `claude:search` waarheidsgetrouw en onder 600 tekens;
  - werkt op 400, 720, 1100 en 1440 px, licht en donker;
  - CDN alleen van toegestane hosts.
- Alle UI-tekst in NL (je-vorm) en Brits Engels, via `L()`. Opslag van logteksten in het Nederlands.
- HTML via de `H`-template.
- Getallen via `F`.
- Grafieken met tabelweergave.
- De opslagsleutel blijft `bt-proto-3`. Bestaande opgeslagen invoer zonder balansgegevens laadt gewoon; de seed vult de nieuwe velden aan.
- Alle bestaande tests blijven slagen. Waar verwachtingen over de kasstroom per kwartaal wijzigen, worden ze bewust aangepast en in de release notes genoemd.
- **Eerste stap van de bouw:**
  - De bestaande Playwright-tests en screenshotscripts gaan naar `budgettool/tests/`. Ze staan nu alleen in de werkmap van de sessie.
  - De paden worden relatief (`budgettool/app/`, lokale lettertypen en bibliotheken via een eigen `fontroute`).
  - De reeks draait eerst groen op 5.4. Dat is de basislijn waartegen "netto resultaat ongewijzigd" en "niets kapot" worden gecontroleerd.
- Publicatie op het bestaande artifact. De broncode komt ook in `budgettool/app/` in de repository.

## 8. Aan de bouwer gelaten

- De exacte fictieve getallen (binnen 6.13) en de verdeling per schip en per activum.
- De indeling van `data.js` (bijvoorbeeld een functie `bal(ver)` die maandrijen met balans en kasstroom geeft, met `cash(ver)` als kwartaalsom voor bestaande aanroepen) en de verdeling over de bestanden.
- De exacte opmaak van de kaarten, binnen de bestaande stijl. Schermafbeeldingen op 400, 720, 1100 en 1440 px, licht en donker.
- De teksten van uitleg, begrippen (onder meer werkkapitaal, vrije kas, contingency reserve, netto schuld) en release notes. Het versienummer wordt 5.5.
- Het omzetten van eerder opgeslagen invoer waarin de 160.000 nog bij other income staat, zodat die niet dubbel telt.
- De vlootperiode waarnaar een schip teruggaat als de verkoop verdwijnt of verschuift: de oorspronkelijke vlootplanning (`fleetOf`).
- Vergrendeling tussen onderdelen als een verkoop de vloot van een business verandert. Dit volgt Dokkingen, dat dat nu ook zonder vergrendeling doet.
- Hoe scenario's doorwerken in het werkkapitaal.
- Vergelijken met Actual 2026: alleen op 31-12-2026, elders "–".
- De status van het nieuwe onderdeel in bestaande versies en rondes.
- Een negatieve dokboekwaarde van Kluut op de verkoopdatum in Budget (doordat daar de dokboekwaarde in de scheepsboekwaarde zit) is toegestaan. De verkoop toont één boekwaarde.
- De testindeling, met minstens deze invarianten:
  - de balans sluit elke maand in FC1 en Budget;
  - kas uit de kasstroom = kas op de balans;
  - het netto resultaat van FC1 en Budget is ongewijzigd;
  - een verschoven verkoopmaand verschuift het vlooteinde;
  - momentopname en herstel van het nieuwe onderdeel werken;
  - de Excel-export en de presentaties tonen de nieuwe regels;
  - geen consolefouten.
