# Budgettool prototype

Klikbaar prototype van een budget-, forecast- en rapportagetool voor een **fictieve** rederij, in het Nederlands en Engels. Alle schepen, mensen, entiteiten en cijfers zijn verzonnen; het scherm toont dat met de chip "Fictieve cijfers". Dit prototype staat los van de Helder CFO Cockpit in de rest van deze repository.

Versie in deze map: **5.5**. Dezelfde bestanden draaien als artifact op claude.ai (privé voor de eigenaar).

## Openen

Open `app/index.html` in een browser. Er is geen build-stap. Internet is nodig voor:

- de lettertypen (Carlito en Selawik via jsDelivr);
- de Excel-functies (ExcelJS 4.4.0) en de PowerPoint-export (PptxGenJS 3.12.0), die pas bij gebruik van jsDelivr worden geladen.

Invoer, logboek en momentopnamen worden in `localStorage` van de browser bewaard, onder de sleutel `bt-proto-3`.

## Bestanden

De scripts laden in deze volgorde (zie `index.html`):

| Bestand | Inhoud |
|---|---|
| `i18n.js` | Taal (NL/EN), vertalingen, maandnamen |
| `data.js` | Rekenkern en fictieve data: versies, schepen, kostenplaatsen, dokkingen, afschrijvingen, verkoop van schepen, W&V (`window.BT`) |
| `balans.js` | Balans en kasstroom per maand voor de groep: beginbalans, werkkapitaal, liquiditeit, Balance Sheet en cash flow statement (op `window.BT`) |
| `app.js` | Schil, navigatie, opslag, rechten, invoerschermen, momentopnamen en verschillen (`window.APP`) |
| `balans-ui.js` | Invoerscherm Balans & kasstroom: verkoop van schepen, invoerraster, liquiditeit, uitgangspunten, controles |
| `help.js` | Begrippenlijst, uitleg per scherm, release notes |
| `rapport.js` | Rapporten en analyses (W&V, vloot-KPI's, balans en kasstroom, afwijkingen, verkenner, scenario's, trend) |
| `proces.js` | Ronde & goedkeuring, proces & checklist, checks, status & verschillen, logboek, beheer |
| `excel.js` | Excel-sjablonen per onderdeel (download en upload) en de Excel-export |
| `tabellen.js` | Tabellen bouwen: eigen rapporttabellen in de huisstijl (model, opslag `bt-tab-1`, scherm met slepen, HTML, PowerPoint en tekst voor Excel), ook gebruikt door de tabelslides (`APP.TB`) |
| `present.js` | Presentaties en PowerPoint-export |
| `boot.js` | Start de app |

Bij elk script hoort een gelijknamig `.css`-bestand, plus de algemene `app.css`.

## Conventies

- UI-tekst in het Nederlands (je-vorm) en Brits Engels, via `L(nl, en)`; regelnamen uit het scheepstemplate blijven Engels.
- HTML alleen via de `H`-template (escapet waarden); geen `alert()` en geen `<a download>` (bestanden via `APP.saveFile`).
- Elke wijziging van invoer loopt via `APP.apply`: die logt in het logboek, kan ongedaan worden gemaakt en slaat op.
- Routes zijn gewone hashes (`index.html#schepen`).
- Werkt op 400, 720, 1100 en 1440 pixels breed, in licht en donker.

## Tests

De tests staan in `tests/`. Ze gebruiken Playwright met Chromium, en openen `app/index.html` rechtstreeks (`file://`). Tests die de pagina herladen en de opslag controleren (`v6-interact`, `flow`, `invoer-flow`, `bal-ui-test`, `bal-snap-test`, `bal-xls-pres-test`) serveren de app via een kleine http-server (`tests/lib/serve.js`): op `file://` gaf Chromium onder CPU-druk de localStorage van de vorige pagina bij herladen soms niet door (na herladen 0 sleutels; in een proef 13 van 36 keer, via http 0 van 72). De CDN-bestanden (lettertypen, ExcelJS, PptxGenJS) komen uit `tests/node_modules`, zodat de tests zonder jsDelivr draaien.

```bash
cd budgettool/tests
npm install          # lokale kopieën van de CDN-bibliotheken; Playwright zelf moet al geïnstalleerd zijn
bash run.sh          # alle tests, per test de laatste regels
node v6-smoke.js     # één test
node bal-engine-test.js   # balans en kasstroom: ook bal-ui-test, bal-snap-test, bal-rap-test en bal-xls-pres-test
node tab-test.js slepen  # Tabellen bouwen, één sectie (zonder argument alle secties)
R=bal,kas node shot.js   # screenshots op 400/720/1100/1440, licht (NL) en donker (EN), in tests/out/shots
```

- `fixtures/baseline-54.json` legt het netto resultaat, de EBITDA en de netto-omzet per maand van versie 5.4 vast (`capture-baseline.js`). Daarmee wordt gecontroleerd dat de W&V niet onbedoeld verandert.
- `fixtures/save-54.json` is een opgeslagen toestand van 5.4, om te testen dat oude opslag goed laadt.
- `fixtures/save-54-kopie.json` is een opgeslagen toestand van 5.4 met een forecast die uit het Budget is gekopieerd (`capture-54-kopie.js`, eenmalig op de 5.4-app gedraaid), met het netto resultaat per maand van die forecast.
- `fixtures/save-54-paar.json` is een opgeslagen toestand van 5.4 met FC4 uit FC1 en de gecombineerde ronde FC3 + Budget 2028, waarna de actuals opnieuw zijn geladen (`capture-54-kopie.js <map> paar`), met het netto resultaat per maand van alle versies.
- `xls6-test.js` gebruikt LibreOffice (`soffice`) en Python om de geëxporteerde formules na te rekenen.
- Uitvoer (screenshots, Excel- en PowerPoint-bestanden) gaat naar `tests/out/` of naar `$BT_OUT`.
