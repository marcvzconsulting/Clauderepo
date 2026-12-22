---
name: rapport-bediening
description: "Regels voor filters, slicers, keuzelijsten, knoppen, menu's, meldingen en schermdetails. Gebruik deze skill bij elk rapport, dashboard, prototype of app-scherm dat wordt ontworpen, gebouwd of beoordeeld, in Power BI of in HTML."
---

# Bediening en schermdetails voor rapporten en apps

Gebruik dit naast `DEVELOPING.md`. Bij tegenspraak gaat de canon in `DEVELOPING.md` voor.

## Keuzelijsten, filters en acties

Bron: post "Your dropdown cheat sheet" van @ux.amish (Instagram, 21 december 2026), aangeleverd door de eigenaar. De acht typen en de vuistregel komen daarvandaan; de vertaling naar Power BI, Business Central en finance is eigen aanvulling. Pas dit toe op elk rapport, dashboard, prototype of app met filters of knoppen. Schrijf in een advies of prompt nooit alleen "dropdown", maar noem het type.

**Eerste vraag:** kiest de lezer een waarde, of voert die een actie uit? Meng die twee niet in één lijst.

**Waarde kiezen**

| Type | Wanneer | Finance-voorbeeld | Power BI |
|---|---|---|---|
| Segmented control | 2 tot 5 opties, altijd zichtbaar | maand/kwartaal/jaar, actual/budget/forecast | Button slicer, of bladwijzers met navigator |
| Select | één waarde uit een korte, vaste lijst | boekmaand, scenario, btw-code | Slicer als vervolgkeuzelijst, enkele selectie |
| Combobox | één bestaande waarde uit een lange lijst, typen om te zoeken | grootboekrekening, klant, leverancier | Slicer als vervolgkeuzelijst met Zoeken aan |
| Multi-select | meerdere waarden, zichtbaar als chips | entiteiten, landen, kostensoorten | List slicer als vervolgkeuzelijst (toont pillen) |
| Autocomplete | vrije tekst met suggesties, nieuwe tekst mag ook | boekingsomschrijving, notitie | Input slicer (vrije tekst, zonder suggestielijst) |

**Actie uitvoeren**

| Type | Wanneer | Finance-voorbeeld | Power BI / Business Central |
|---|---|---|---|
| Menu | acties achter een ⋯-knop | tegel exporteren, factuur op betaald zetten | ⋯ op de visual |
| Context menu | dezelfde acties via de rechtermuisknop | regel in een lange lijst | rechtsklik op een datapunt, bijv. drillthrough |
| Command palette | elke actie zoeken met Ctrl/⌘ K | app met veel schermen | in Business Central: Vertel me (Alt+Q) |

**Vuistregel op aantal opties**
- Minder dan 5: toon ze allemaal. Een segmented control kan tot en met 5.
- Daartussen, tot en met 15: select.
- Meer dan 15: laat mensen typen (combobox).

**Uitwerking (eigen aanvulling)**
1. Bepaal per filter eerst het aantal unieke waarden in de data en kies dan het type.
2. Laat altijd zien wat er geselecteerd is, ook als de lijst dicht is, en geef een manier om alles te wissen.
3. Kies een zinnige beginwaarde (bijv. laatste afgesloten maand), nooit een leeg scherm.
4. Zoek bij rekeningen en relaties op nummer én naam.
5. Een context menu is een extra route: zet dezelfde acties ook achter een zichtbare ⋯-knop. Op een telefoon werkt ingedrukt houden in plaats van rechtsklikken.
6. Zet verwijderen of verbergen onderaan, gescheiden, en bied Ongedaan maken.
7. In mockups en apps: volledig met het toetsenbord te bedienen (pijltjes, Enter, Esc) en raakvlakken van ongeveer 44 px.
8. Een command palette of eigen contextmenu bouw je niet in een gewoon Power BI-rapport. Stel het alleen voor bij een HTML/React-app.

## Schermdetails (tips van @ux.amish)

Bron: bijschriften van openbare posts van @ux.amish (Instagram, november en december 2026), in eigen woorden samengevat. De finance-voorbeelden en de Power BI-notities zijn eigen aanvulling.

**Meldingen en vensters.** Zeg nooit "popup". Kies de rustigste vorm die volstaat, van stil naar luid:

| Type | Wanneer | Finance-voorbeeld |
|---|---|---|
| Tooltip | naam of korte uitleg bij hover of focus | definitie van een KPI |
| Popover | klein paneel vast aan de knop | filteropties, opbouw van een getal |
| Toast | bevestigt en verdwijnt vanzelf | "Factuur op betaald gezet" |
| Banner | blijft op de pagina tot het is opgelost | "Data van september ontbreekt" |
| Drawer | schuift van opzij in, pagina blijft zichtbaar | boekingen achter een bedrag |
| Bottom sheet | de mobiele variant, van onderaf | filters op de telefoon |
| Modal | één afgebakende taak op een gedimde pagina | nieuwe boeking invoeren |
| Bevestigingsvenster | één vraag vóór iets onomkeerbaars | periode definitief afsluiten |

Power BI: tooltip = rapporttooltip; drawer of popover = paneel met bladwijzers en knoppen; vervolgdetail = drillthrough. De rest geldt voor mockups en apps.

**Opbouw van het scherm**
- Visuele hiërarchie: bepaal wat de lezer als eerste ziet.
- Nabijheid: wat bij elkaar hoort, staat dichter bij elkaar.
- Optisch uitlijnen: centreer op het oog, niet op het kader.
- Tabular figures: cijfers met vaste breedte, zodat ze niet verspringen.
- Stapsgewijs tonen: eerst de basis, details op verzoek.
- Lege staat: vertel wat er komt te staan en wat de lezer kan doen als er geen data is.
- Skeleton: toon tijdens het laden de vorm van de inhoud en houd de ruimte vast, zodat niets verspringt.
- Optimistic UI: werk het scherm direct bij en synchroniseer op de achtergrond. Gebruik dit niet voor definitieve boekingen (eigen aanvulling).

**Details bij invoer en gebruik (apps en mockups)**
- Controleer een veld als de gebruiker het verlaat, niet bij elke toets.
- Een opslaanknop houdt zijn breedte en is tijdens het opslaan niet nogmaals te klikken.
- Kort lange namen in en toon de volledige naam bij hover.
- Raakvlakken van minstens 44×44 px, ook bij kleine iconen.
- Open op de telefoon het juiste toetsenbord (cijfers bij bedragen).
- Leg een donker verloop onder tekst op een foto.

**Beweging (alleen in mockups en apps)**
- Beweging moet iets uitleggen; de rest van het scherm blijft rustig.
- 150 tot 250 ms voor de meeste onderdelen, ease-out voor wat binnenkomt, verdwijnen sneller dan verschijnen.
- Lijsten: 30 tot 50 ms tussen items. Getallen kunnen doorrollen naar de nieuwe waarde.
- Vervang grote bewegingen door een fade als de gebruiker minder beweging heeft ingesteld.

**Kleuren vastleggen.** Leg per kleur de functie vast (bijv. achtergrond-merk, afwijking-ongunstig) en verwijs in onderdelen alleen daarnaar, niet naar losse hexcodes. In Power BI: via het thema-JSON.

**Antwoorden van een AI-analist.** Begin met het antwoord, toon het als kaart of cijfer in plaats van een lap tekst, laat zien wat er veranderd is, beantwoord de vraag erachter en bied knoppen voor de vervolgstap.

