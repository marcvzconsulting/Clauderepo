# Budgettool: zelf rapporttabellen bouwen in rapport en presentatie — ontwerp

Datum: 15 december 2026 · Status: ter goedkeuring (na review door een bouwer, vragen verwerkt) · Prototype: `budgettool/app/` (versie 5.5, wordt 5.6)

## 1. Doel en waarom

De eigenaar wil in **Rapporten** en **Presentatie** zelf tabellen samenstellen **door te slepen**, zoals met "Tabellen instellen" in zijn eerdere budgettool. De tabellen krijgen de **huisstijlopmaak** van die tool.

Het doel (voorgelegd en bevestigd): tabellen in het rapport en in de PowerPoint moeten eruitzien zoals directie en RvC gewend zijn, en de eigenaar moet ze kunnen maken zonder dat iemand iets programmeert.

De eigenaar koos een **rapporttabel**: elke kolom wordt apart gekozen (versie plus periode) en de regels worden erin gesleept. Een draaitabel of matrix viel af, omdat de Verkenner (Analyseren) dat al grotendeels doet.

## 2. Doelen

1. Een nieuw scherm **Tabellen bouwen** onder Rapporten.
2. Een tabel bestaat uit:
   - kopregels;
   - kolommen (versie plus periode), lege tussenkolommen en een blok verschilkolommen;
   - regels (W&V, vloot-KPI's, balans, kasstroom), opmaakregels en één filter;
   - per regel een opmaak.
3. **Slepen** van bouwstenen naar de tabel, en binnen de tabel om de volgorde te wijzigen. Alles kan ook met knoppen en het toetsenbord.
4. **Huisstijl** (§6.5) voor de eigen tabellen en voor alle tabellen op slides, zowel in het voorbeeld als in de .pptx.
5. In **Presentatie** een slidetype **Eigen tabel**, waarin een bewaarde tabel wordt gekozen. De .pptx krijgt een echte PowerPoint-tabel.
6. Tabellen worden **bewaard onder een naam**. De cijfers volgen altijd de actuele stand van de versies.
7. **Kopiëren voor Excel** (tab-gescheiden, zoals de Verkenner).

## 3. Niet-doelen (deze versie)

- Geen draaitabel of matrix: daarvoor is de Verkenner er.
- De bestaande rapportschermen (W&V, Vloot-KPI's, Balans & kas, Per schip, Per kostenplaats, FTE) houden hun huidige opmaak, met alleen kleur op afwijkingen.
- Geen grafieken bouwen.
- Geen eigen formules of berekende regels. Subtotalen zijn de bestaande totaalregels (EBITDA, Total fixed assets, enz.).
- Geen tabellen delen tussen gebruikers en geen import of export van tabeldefinities. Opslag gebeurt alleen in de browser, zoals bij presentaties.
- Geen tekstvakken verplaatsen op slides en geen meerdere presentaties tegelijk maken.

## 4. Anti-doelen (mislukt, ook als het technisch werkt)

- Een getal in een eigen tabel wijkt af van hetzelfde getal op een rapportscherm.
- Echte namen, regelnamen, logo's of cijfers uit de oude tool komen in het prototype.
- Iets kan alleen met slepen; op een telefoon of met het toetsenbord loopt de gebruiker vast.
- Een tabel loopt van de slide af of wordt onleesbaar klein, zonder waarschuwing.
- Een tabel gaat stilletjes kapot als een versie verdwijnt. Hij moet zeggen wat er mis is.

## 5. Aanpakken

| Aanpak | Wat het is | Afweging | Besluit |
|---|---|---|---|
| A. Rapporttabel | Kolommen één voor één (versie, periode, koppen), regels erin slepen, opmaak per regel | Precies, past bij een board pack en bij de oude tool | **Gekozen door de eigenaar** |
| B. Matrix | Velden naar Rijen en Kolommen slepen; de tool vult alle combinaties | Snel voor analyse, maar geen vrije combinatie van versie en periode per kolom | Afgewezen: de Verkenner doet dit al |
| C. Verkenner uitbreiden | Slepen en huisstijl toevoegen aan de Verkenner | De Verkenner heeft één maatstaf per tabel en een ander model | Afgewezen |

Bouwkeuze: een nieuw bestand `tabellen.js`. Het bevat het model, de berekening en drie weergaven: scherm, slidevoorbeeld en .pptx. Rapport en presentatie gebruiken het allebei. Daardoor kunnen scherm en slide niet uit elkaar lopen, en blijven `rapport.js` en `present.js` (elk meer dan 80 kB) beperkt in omvang.

## 6. Wat vastligt

### 6.1 Scherm en navigatie

- Het scherm staat in de groep Rapporten, als laatste item: route `tabellen`, label "Tabellen bouwen" / "Build tables", kort label "Tabellen" / "Tables".
- Opbouw van links naar rechts:
  - **Bouwstenen** (§6.3).
  - **De tabel**: een voorbeeld in huisstijl, op ware grootte en bewerkbaar.
  - **Instellingen van het gekozen onderdeel** (§6.4).
- Bovenaan:
  - een keuzelijst met de bewaarde tabellen;
  - knoppen Nieuw, Dupliceren, Hernoemen en Verwijderen (met bevestiging);
  - "Kopiëren voor Excel".
- Op 400 px staan de bouwstenen boven de tabel. De tabel scrolt horizontaal, en toevoegen gaat met de knop "+".
- Een korte uitleg bovenaan, zoals op andere schermen (`A.uitleg`).

### 6.2 Tabelmodel (bewaard)

```
{ id, naam,
  kop: [titel, regel 2, regel 3],        // regel 3 cursief; bij 2 kopregels vervalt de groepsregel
  kopRegels: 2 | 3,
  filter: 'all' | business-id | schip-id | 'ent:<id>' | 'cc:<id>',   // zoals mv() in rapport.js
  kolommen: [ { ver, per, boven, label, groep } | { leeg: true } ],
  verschilTitel: 'Variance',
  verschillen: [ { a, b, soort: 'd' | 'dp', label } ],   // a en b: index in kolommen
  regels: [ { bron: 'pl'|'kpi'|'bs'|'cf', k, label?, stijl, vet? }
          | { bron: 'obj', soort: 'v'|'biz'|'cc', m, stijl }   // één regel per schip, business of kostenplaats
          | { stijl: 'sep' } | { stijl: 'blank' } | { stijl: 'kop', label } ] }
```

- **`ver`** is een versie-id (`FC`, `BU`, `PY` of een zelf gemaakte versie) of een van twee volgende waarden:
  - `@ver` = de bekeken versie bovenaan;
  - `@cmp` = de vergelijkingsversie bovenaan.

  Een sjabloon werkt daardoor ook in de volgende ronde.
- **`per`** is één van:
  - een maand (`m0` … `m11`);
  - `Q1` … `Q4`;
  - `FY`;
  - `YTD` (januari t/m de laatste actualmaand);
  - `REST` (de rest van het jaar).
- Kopteksten krijgen standaardwaarden en zijn daarna vrij aan te passen:
  - `boven`: de periode ("Q1", "FY", "31-12-2027" bij een balansstand);
  - `label`: het korte versielabel ("Budget", "FC1", "Actual");
  - `groep`: het jaar.
- Kolommen met dezelfde `groep` die direct naast elkaar staan, krijgen één samengevoegde groepscel.
- **Bestaat een versie niet meer**, dan toont de kolom "–". Het scherm meldt dan: "Kolom 3: versie bestaat niet meer, kies een andere".

### 6.3 Bouwstenen

- **Kolommen.** Per versie (de bekeken en de vergelijking bovenaan, daarna alle versies) staan er tegels: Q1–Q4, FY, YTD en een keuze per maand. Daarnaast:
  - Lege kolom;
  - Verschil (Δ);
  - Verschil % (Δ %).

  Een verschilkolom vraagt na het neerzetten welke twee kolommen hij vergelijkt. De eerste twee kolommen met een waarde zijn voorgevuld.
- **Regels.** In inklapbare groepen:
  - W&V: alle regels uit `PLALL`, inclusief onderregels.
  - Vloot-KPI's: `KPIM`.
  - Balans: `BSL`, zonder `chk`.
  - Kasstroom: `CFL`.
  - Per object: één maatstaf per schip, per business of per kostenplaats. Dit blok breidt in de tabel uit tot één regel per object binnen het filter, zoals de Hire per day-tabel per schip in de oude tool.
  - Opmaak: kopregel (alleen tekst), scheidingslijn, lege regel.
- **Filter.** Eén keuzelijst: Groep, business, schip, entiteit of kostenplaats. Een regel die bij dat filter niet bestaat, toont "–" met een korte reden in de regelinstellingen. Dezelfde regels als `mv()`:
  - balans en kasstroom bestaan alleen voor de groep;
  - G&A bestaat niet per schip;
  - enzovoort.

### 6.4 Slepen, knoppen en toetsenbord

- HTML5 drag-and-drop, zoals de slidelijst in Presentatie:
  - een kolomtegel kan alleen in de kopzone, een regeltegel alleen in de regelzone;
  - een lijn toont waar het onderdeel terechtkomt;
  - binnen de tabel versleept u kolommen en regels zelf.
- Alles kan ook zonder slepen:
  - elke tegel heeft "+", wat toevoegt na het gekozen onderdeel of anders achteraan;
  - het gekozen onderdeel heeft knoppen ← → (kolom) of ↑ ↓ (regel) en ×;
  - alles is bereikbaar met Tab, Enter en spatie.
- Een klik op een kop of regel kiest dat onderdeel. Het instellingenpaneel toont dan:
  - bij een kolom: versie, periode, de drie kopteksten en "lege kolom ervoor";
  - bij een regel: eigen label (leeg = standaardnaam), stijl (§6.5) en vet;
  - bij een verschil: kolom a, kolom b, soort en label;
  - bij de tabel: naam, kopteksten, aantal kopregels en filter.
- Wijzigingen gaan direct in en worden direct bewaard. Er is geen ongedaan maken, net als bij presentaties. Verwijderen van een hele tabel vraagt om bevestiging (`A.ask`).

### 6.5 Huisstijl (opmaakregels uit de oude tool; alleen opmaak, geen namen of cijfers)

- **Lettertype:** tekst in Calibri, cijfers in Segoe UI met cijfers van gelijke breedte (de bestaande conventie van het prototype). Op slides maximaal 9 pt, verkleind tot de tabel in het vak past, minimaal 6 pt.
- **Kop:** vulling `#1F70C1` met witte tekst. De lege kolommen blijven ook in de kop wit.

  Bij **3 kopregels**:

  | Kopregel | Labelcel | Boven de kolommen | Verschilblok |
  |---|---|---|---|
  | 1 | `kop[0]` (titel), vet, 1,5 pt groter | `groep`, samengevoegd over aangrenzende kolommen met dezelfde groep | één lege blauwe cel over het hele blok |
  | 2 | `kop[1]` | `boven` | `verschilTitel`, vet, samengevoegd over het blok |
  | 3 | `kop[2]`, cursief | `label` | per verschilkolom het label, cursief |

  Bij **2 kopregels** vervalt de groepsregel:

  | Kopregel | Labelcel | Boven de kolommen | Verschilblok |
  |---|---|---|---|
  | 1 | `kop[0]` (titel), vet, 1,5 pt groter | `boven` | `verschilTitel` |
  | 2 | `kop[1]`, cursief | `label` | labels, cursief |

  `kop[2]` wordt dan niet gebruikt.
- **Lege kolommen:** smal (ongeveer een vijfde van een cijferkolom), wit, zonder rand. Er staat er altijd één tussen het label en de eerste cijferkolom, en één vóór het verschilblok.
- **Regelstijlen:**

  | Stijl | Opmaak |
  |---|---|
  | `n` gewoon | zwarte tekst, geen vulling |
  | `band` | vulling `#F2F2F2` |
  | `sub` subtotaal | vulling `#BDD7EE`, vet, zwarte tekst |
  | `tot` totaal | vulling `#1F70C1`, witte tekst |
  | `total` totaal met lijn | vet, dunne lijn boven, dubbele lijn onder |
  | `sep` | stippellijn `#404040`; onder het verschilblok alleen als de regel eronder verschillen heeft |
  | `blank` | lege regel |
  | `kop` | tekst vet, zonder cijfers |

- **Standaardstijl bij het neerzetten** (daarna vrij te kiezen):

  | Bron | Regel | Stijl |
  |---|---|---|
  | W&V | totaalregel `t:1` | `sub` |
  | W&V | Netto resultaat `t:2` | `tot` |
  | W&V | overige regels | `n` |
  | Balans | `g` | `kop` |
  | Balans | `tot` | `sub` |
  | Balans | `big` | `tot` |
  | Kasstroom | `tot` | `sub` |
  | Kasstroom | `big` | `tot` |
  | Overig | – | `n` |
- **Getallen:**
  - W&V, balans en kasstroom in k USD, zonder decimalen;
  - een waarde onder 0,5k toont "-";
  - KPI's in hun eigen eenheid en opmaak (`KPIM.f`);
  - Δ % met één decimaal;
  - cijfers rechts, labels links.
- **Geen rood of groen** in eigen tabellen en slidetabellen; de huisstijl kent dat niet. Het teken (−) geeft de richting.
- **Witte achtergrond:** de tabel blijft wit, ook in donkere modus, net als het slidevoorbeeld nu. Rondom geldt het donkere thema.
- **Bestaande slidetabellen** krijgen dezelfde huisstijl, in het voorbeeld en in de .pptx: W&V, afwijkingen, vloot, balans, kasstroom en de tabellen in de sjablonen maand, fc en rvc. *(Keuze bij het uitwerken, gericht op "zoals directie en RvC gewend zijn".)*
  - De tabellen gaan dus naar k USD zonder decimalen, maximaal 9 pt en zonder rood of blauw. De ondertitel wordt "k USD" en de zin "Δ positief = gunstig" vervalt.
  - Regels en kolommen blijven dezelfde.
  - Toelichtingen en titels in lopende tekst blijven in mln USD ("3,2 mln onder budget"), omdat dat in een zin beter leest.
  - **Kerncijfers** is geen tabel maar zes tegels en blijft zoals het is.

### 6.6 Waarden (één bron)

- **W&V en KPI:** `A.R.mv(ver, m, filter, maanden)`, dezelfde functie als de rapportschermen en de Verkenner.
- **Balans:** de stand aan het einde van de laatste maand van de periode, uit `B.bal(ver).bs[m][k]`.
  - Voor Actual 2026 alleen FY, uit `B.balClose('PY')`.
  - Waar geen balans bestaat: "–".
- **Kasstroom:** de som van de maanden van de periode uit `B.bal(ver).cf`, met twee uitzonderingen:
  - `opening` is de beginstand van de eerste maand;
  - `closing` is de eindstand van de laatste maand.

  Actual 2026 heeft geen kasstroom per maand en toont "–".
- **Verschil:** Δ = kolom a − kolom b; Δ % = (a − b) / |b| × 100. Bij KPI's in procenten (`pct`) is er geen Δ %; die toont "–", zoals `dpct`.
- **Celuitleg:** een klik op een W&V- of KPI-getal opent dezelfde celuitleg als in de Verkenner (`cxa`), waar die bestaat.
- Tekenen gebeurt binnen `B.balScope` (de cache uit versie 5.5), zodat de balans per versie één keer per scherm wordt berekend.

### 6.7 Opslag en voorbeelden

- localStorage-sleutel `bt-tab-1`: `{ v: 1, tabellen: [...], cur }`. Alleen binnen try/catch; zonder opslag werkt het voor deze sessie.
  - Maximaal 30 tabellen, 40 kolommen en 80 regels per tabel. De knop "+" meldt het als een grens bereikt is.
- Tabeldefinities zijn **geen budgetgegevens**:
  - niet via `APP.apply`;
  - geen logboek, momentopnamen of ronde-status;
  - net als presentaties (`bt-deck-1`) en bewaarde Verkenner-weergaven (`bt-vx-1`).
- **Vier voorbeeldtabellen** bij de eerste keer, met "Voorbeelden herstellen" om ze terug te zetten. Ze gebruiken vaste versies (`PY`, `BU`, `FC`) en verschuiven dus niet als bovenaan een andere versie wordt gekozen. *(Keuze bij het uitwerken.)* "Bekeken versie" en "vergelijking" kiest de gebruiker zelf in de kolominstellingen.
  1. "W&V groep": Actual 2026 FY · Budget 2027 Q1–Q4 en FY · FC1 Q1–Q4 en FY · verschil FC1 − Budget en Δ %, met de W&V-regels in huisstijl.
  2. "Balance sheet": 31-12-2026 actual · 31-12-2027 budget · 31-12-2027 FC1.
  3. "Cash flow statement": FY budget · FY FC1 · verschil.
  4. "Hire per day per schip": per kwartaal FC1 en FY Budget, filter één business.

### 6.8 Presentatie

- Een nieuw slidetype **Eigen tabel** (`eigen`) in de lijst "Slide toevoegen".
- In "Tekst van deze slide" kiest u de tabel uit een keuzelijst, met een link "Bewerken in Tabellen bouwen".
- De slidetitel is standaard de tabeltitel en kan worden aangepast.
- **Indeling:**
  - zonder toelichting is de tabel volledig breed (`BX.full`);
  - met toelichting (maximaal 4 punten) staat de tabel links (`BX.main`) en de toelichting rechts (`BX.side`).
- **Te groot voor de slide:** meer regels of kolommen dan bij 6 pt in het vak passen. Het voorbeeld toont een waarschuwing met het aantal regels of kolommen, en de download maakt de tabel toch. De waarschuwing staat ook in de badge naast de slide.
- **.pptx:**
  - PptxGenJS `addTable`;
  - samengevoegde kopcellen via `colspan`;
  - vulling en randen per cel volgens §6.5;
  - PptxGenJS kent alleen doorgetrokken lijnen, streepjes of geen lijn. De stippellijn wordt daarom een streepjeslijn, en de dubbele lijn onder een `total`-regel wordt één lijn van 1,5 pt.
- Een slide die verwijst naar een verwijderde tabel toont "Tabel bestaat niet meer" en gaat niet mee in de download.

### 6.9 Kopiëren, hulp en release

- "Kopiëren voor Excel" plakt de tabel als tekst met tabs: koprijen, labels en opgemaakte getallen. Gebruik `A.copyText`.
- Hulp:
  - een i-knop bij het scherm (`A.info('tabellen')`);
  - een hoofdstuk over tabellen bouwen in de handleiding;
  - begrippen "Lege kolom", "Regelstijl" en "Verschilblok".
- Release notes 5.6 en de meta `claude:search` bijwerken.

## 7. Randvoorwaarden

- **Tekst:**
  - alle schermtekst via `L(nl, en)`;
  - Nederlands in je-vorm, Engels in Brits Engels;
  - regelnamen van balans en kasstroom blijven letterlijk Engels.
- **Opbouw:**
  - HTML via de escapende `H`-template, getallen via `F`;
  - geen `alert()`, geen `<a download>`;
  - localStorage alleen in try/catch;
  - gewone `#hash`-routes.
- **Schermen:** werkt op 400, 720, 1100 en 1440 px, licht en donker.
- **Data:**
  - alles blijft fictief en gemarkeerd ("Fictieve cijfers");
  - niets uit de map van de oude tool behalve de opmaakregels in §6.5.
- **Rekenkern:**
  - geen wijziging in de rekenkern;
  - netto resultaat per maand in FC1 en Budget blijft gelijk;
  - 5.5-opslag laadt zonder verschil.
- **Testen:**
  - eerst een falende test (Playwright, `budgettool/tests/`), daarna de volledige suite (`tests/run.sh`) groen;
  - nieuwe tests voor het model, de waarden (gelijk aan `mv()` en `B.bal`), slepen én knoppen, opslag, de slide en de .pptx;
  - de overflowcontrole (`ovf-all`) gaat over het nieuwe scherm.

## 8. Aan de bouwer gelaten

- De precieze maten van de bouwsteenkolom en het instellingenpaneel, de iconen en de sleepweergave.
- Hoe de maandkeuze per versie in de bouwstenen past (bijvoorbeeld een keuzelijst in de tegel).
- De breedte van label- en cijferkolommen op slides (startwaarden uit de oude tool: label 110 pt, cijfer 40 pt).
- De interne opbouw van `tabellen.js` en hoe `present.js` het tabelformaat van de bestaande slides omzet naar de huisstijl.
