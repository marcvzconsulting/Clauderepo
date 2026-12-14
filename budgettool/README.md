# Budgettool prototype

Klikbaar prototype van een budget-, forecast- en rapportagetool voor een **fictieve** rederij, in het Nederlands en Engels. Alle schepen, mensen, entiteiten en cijfers zijn verzonnen; het scherm toont dat met de chip "Fictieve cijfers". Dit prototype staat los van de Helder CFO Cockpit in de rest van deze repository.

Versie in deze map: **5.4**. Dezelfde bestanden draaien als artifact op claude.ai (privé voor de eigenaar).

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
| `data.js` | Rekenkern en fictieve data: versies, schepen, kostenplaatsen, dokkingen, afschrijvingen, W&V, kasstroom (`window.BT`) |
| `app.js` | Schil, navigatie, opslag, rechten, invoerschermen, momentopnamen en verschillen (`window.APP`) |
| `help.js` | Begrippenlijst, uitleg per scherm, release notes |
| `rapport.js` | Rapporten en analyses (W&V, vloot-KPI's, kasstroom, afwijkingen, verkenner, scenario's, trend) |
| `proces.js` | Ronde & goedkeuring, proces & checklist, checks, status & verschillen, logboek, beheer |
| `excel.js` | Excel-sjablonen per onderdeel (download en upload) en de Excel-export |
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

De Playwright-tests en screenshotscripts staan (nog) niet in deze map.
