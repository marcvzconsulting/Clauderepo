/* Budgettool-prototype: taal (NL/EN).
   - L(nl, en): vaste schermtekst in de code, gekozen op het moment van tekenen.
   - tr(s): opgeslagen of gedeelde termen (regelnamen, statussen, onderdelen, voorbeeldteksten).
     Opslag gebeurt altijd in het Nederlands; tr vertaalt in beide richtingen, zodat ook
     teksten die in de andere taal zijn vastgelegd goed getoond worden. Onbekende tekst
     (wat een gebruiker zelf typt) blijft zoals hij is.
   - td(s): datums als "12 apr 11:10" in de gekozen taal.
   - tv(s, lg): getallen in het logboek die in de andere taal zijn vastgelegd. */
'use strict';
window.I18N = (() => {
  const KEY = 'bt-lang';
  const nav = () => (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'nl').toLowerCase();
  let lang = 'nl';
  try { lang = localStorage.getItem(KEY) || (nav().startsWith('nl') ? 'nl' : 'en'); } catch (e) { lang = nav().startsWith('nl') ? 'nl' : 'en'; }
  if (lang !== 'en') lang = 'nl';

  const M = {
    nl: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  };
  const MND = M[lang].slice(); // wordt bij een taalwissel ter plekke bijgewerkt
  const EN = {}, NL = {};
  const add = o => { for (const k in o) { EN[k] = o[k]; if (!(o[k] in NL)) NL[o[k]] = k; } };
  M.nl.forEach((m, i) => add({ [m]: M.en[i] }));

  const L = (nl, en) => (lang === 'en' ? en : nl);
  const tr = s => (s == null || s === '' ? s : lang === 'en' ? (s in EN ? EN[s] : s) : (s in NL ? NL[s] : s));
  const nl = s => (s == null || s === '' ? s : s in NL ? NL[s] : s); // naar de opslagvorm
  const td = s => (!s ? s : String(s).replace(/\b[A-Za-z]{3}\b/g, w => { let i = M.nl.indexOf(w); if (i < 0) i = M.en.indexOf(w); return i < 0 ? w : M[lang][i]; }));
  const WORD = { dagen: 'days', days: 'dagen', dag: 'day', day: 'dag' };
  const tv = (s, lg = 'nl') => {
    if (s == null || s === '') return s;
    if (tr(s) !== s) return tr(s);
    if (lg === lang) return s;
    return String(s).replace(/\d[\d.,]*\d|\d/g, n => n.replace(/[.,]/g, c => (c === '.' ? ',' : '.'))).replace(/\b(dagen|days|dag|day)\b/g, w => WORD[w]);
  };
  // Maakt van een tekstveld een getter die de vertaling teruggeeft
  const props = (arr, ...keys) => arr.forEach(o => keys.forEach(k => { const v = o[k]; Object.defineProperty(o, k, { get: () => tr(v), enumerable: true, configurable: true }); }));
  const hooks = [];
  function set(l) {
    lang = l === 'en' ? 'en' : 'nl';
    MND.splice(0, 12, ...M[lang]);
    try { localStorage.setItem(KEY, lang); } catch (e) { /* geen opslag: alleen deze sessie */ }
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
    hooks.forEach(f => f(lang));
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;

  /* ---------- gedeelde termen ---------- */
  add({
    // versies en status
    Forecast: 'Forecast', Budget: 'Budget', Actual: 'Actual',
    'Wordt ingevuld': 'In progress', Definitief: 'Final', Afgesloten: 'Closed',
    'jan t/m mrt': 'Jan to Mar', geen: 'none', 'hele jaar': 'full year',
    Open: 'Open', Ingediend: 'Submitted', Goedgekeurd: 'Approved', Teruggestuurd: 'Returned',
    open: 'open', ingediend: 'submitted', goedgekeurd: 'approved', teruggestuurd: 'returned',
    // rollen en onderdelen
    Beheerder: 'Administrator', Invuller: 'Contributor', Directie: 'Management', 'alleen lezen': 'read only', 'Group Control': 'Group Control',
    Business: 'Business', Kostenplaats: 'Cost centre', Groep: 'Group',
    'Dokken & investeringen': 'Drydocks & capex', 'Overige posten': 'Other items',
    ICT: 'IT', '0100 Directie': '0100 Management', '0400 ICT': '0400 IT',
    // scheepstypen
    Producttanker: 'Product tanker', 'Chemicaliëntanker': 'Chemical tanker', 'Standby-schip': 'Standby vessel',
    'Platform supply': 'Platform supply', 'Anchor handler': 'Anchor handler',
    // perioden
    Jaar: 'Full year', 'YTD jan–mrt': 'YTD Jan–Mar', 'Rest apr–dec': 'Rest Apr–Dec',
    // eenheden
    dagen: 'days', 'USD/dag': 'USD/day', 'USD/maand': 'USD/month',
    // invoerraster schepen
    Dagen: 'Days', Kalenderdagen: 'Calendar days', Dokdagen: 'Drydock days', 'Operationele dagen': 'Operating days',
    'Off-hire (ongepland)': 'Off-hire (unplanned)', 'Idle (zonder contract)': 'Idle (no contract)', 'Ingezette dagen': 'Employed days',
    Bezetting: 'Utilisation', Omzet: 'Revenue', Dagtarief: 'Day rate', Charterhuur: 'Charter hire', 'Overige opbrengsten': 'Other revenue',
    Commissie: 'Commission', Commissies: 'Commissions', Reiskosten: 'Voyage costs', 'Netto omzet': 'Net revenue', 'TCE per dag': 'TCE per day',
    'Opex per dag': 'Opex per day', Bemanning: 'Crew', 'Technisch onderhoud': 'Repairs & maintenance', 'Stores & smeerolie': 'Stores & lubes',
    Verzekeringen: 'Insurance', 'Management fee': 'Management fee', 'Overige opex': 'Other opex', Opex: 'Opex',
    Resultaat: 'Result', Vlootresultaat: 'Vessel result', Marge: 'Margin',
    'Dagen in de maand, zolang het schip in de vloot is': 'Days in the month while the vessel is in the fleet',
    'Komt uit Dokken & investeringen': 'Comes from Drydocks & capex',
    'kalenderdagen − dokdagen': 'calendar days − drydock days',
    'operationeel − off-hire − idle': 'operating − off-hire − idle',
    'ingezet ÷ operationeel': 'employed ÷ operating',
    'ingezette dagen × dagtarief': 'employed days × day rate',
    'charterhuur × commissie %': 'charter hire × commission %',
    'Brandstof en havengeld voor rekening van de eigenaar': "Bunkers and port costs for the owner's account",
    'charterhuur + overige − commissie − reiskosten': 'charter hire + other − commission − voyage costs',
    'netto omzet ÷ ingezette dagen': 'net revenue ÷ employed days',
    'som van de regels hierboven': 'sum of the lines above',
    'opex per dag × kalenderdagen (ook tijdens dok)': 'opex per day × calendar days (also in drydock)',
    'netto omzet − opex': 'net revenue − opex',
    'vlootresultaat ÷ netto omzet': 'vessel result ÷ net revenue',
    // invoerraster G&A
    Personeel: 'Staff', FTE: 'FTE', 'Loonkosten per FTE': 'Salary cost per FTE', Salarissen: 'Salaries', 'Sociale lasten': 'Social charges',
    'Overige personeelskosten': 'Other staff costs', Personeelskosten: 'Staff costs', 'Overige kosten': 'Other costs',
    Huisvesting: 'Office & facilities', 'ICT en licenties': 'IT & licences', 'Advies en audit': 'Advisory & audit', Reizen: 'Travel',
    'Totaal G&A': 'Total G&A', 'G&A per FTE': 'G&A per FTE', 'G&A': 'G&A',
    'FTE × loonkosten per FTE': 'FTE × salary cost per FTE',
    'salarissen × sociale lasten %': 'salaries × social charges %',
    'salarissen + sociale lasten + overige': 'salaries + social charges + other',
    'personeelskosten + overige kosten': 'staff costs + other costs',
    'totaal G&A ÷ FTE': 'total G&A ÷ FTE',
    // overige posten en W&V
    'Onder het EBITDA': 'Below EBITDA', 'Overige bedrijfsopbrengsten': 'Other operating income', Afschrijvingen: 'Depreciation',
    'Financiële baten': 'Financial income', Rentelasten: 'Interest expense', Koersverschillen: 'FX result', Belastingen: 'Taxes',
    'Bijvoorbeeld boekwinst bij verkoop van een schip': 'For example the book profit on the sale of a vessel',
    'Vloot, dokkingen en overige activa': 'Fleet, drydockings and other assets',
    'Positief = winst': 'Positive = gain', 'Vooral tonnageheffing': 'Mainly tonnage tax',
    EBITDA: 'EBITDA', EBIT: 'EBIT', 'Financieel resultaat': 'Financial result', 'Resultaat vóór belasting': 'Result before tax',
    'Netto resultaat': 'Net result',
    // logboek
    Invoer: 'Input', Status: 'Status', Opmerking: 'Comment', Beheer: 'Admin', Dokking: 'Drydocking',
    'Toelichting afwijking': 'Variance explanation', 'Ronde geopend': 'Cycle opened', 'Versie aangemaakt': 'Version created',
    'Ongedaan gemaakt': 'Undone', 'Opmerking verwijderd': 'Comment removed', 'Toelichting verwijderd': 'Explanation removed',
    'Nieuw contract vanaf juli; aug–dec op dezelfde manier aangepast': 'New contract from July; Aug–Dec adjusted the same way',
    'Motorschade in februari: 9 dagen off-hire': 'Engine damage in February: 9 days off-hire',
    'ICT-licenties dubbel geteld met 0300': 'IT licences double-counted with 0300',
    'Extra dokking in november (klasse-eis)': 'Extra drydocking in November (class requirement)',
    'Deadline invullers 23 april': 'Deadline for contributors 23 April',
    'Kopie van Budget 2027; actuals jan–mrt geladen en vergrendeld': 'Copy of Budget 2027; actuals Jan–Mar loaded and locked',
    // voorbeeldtoelichtingen
    'ICT-licenties zijn dubbel geteld met 0300 Finance & Control. Graag corrigeren en opnieuw indienen.': 'IT licences are double-counted with 0300 Finance & Control. Please correct and resubmit.',
    'Charter liep eind januari af; tot juni spotinzet tegen een lager tarief en meer idle-dagen in de winter.': 'Charter ended in late January; spot employment at a lower rate until June and more idle days in winter.',
    'Verkoop vervroegd naar eind september (koper akkoord). Boekwinst van 160k staat onder overige bedrijfsopbrengsten.': 'Sale brought forward to the end of September (buyer agreed). The book profit of 160k is under other operating income.',
    'Dokking schuift van september naar oktober (22 dagen, duurder door staalwerk). Winterseizoen geeft extra idle.': 'Drydocking moves from September to October (22 days, more expensive due to steelwork). The winter season adds idle days.',
    'Extra dokking in november (12 dagen, klasse-eis) die niet in het budget zat.': 'Extra drydocking in November (12 days, class requirement) that was not in the budget.',
    'Motorschade in februari: 9 dagen off-hire. Verzekering dekt het deel boven het eigen risico.': 'Engine damage in February: 9 days off-hire. Insurance covers the part above the deductible.'
  });

  return {
    get lang() { return lang; }, set, L, tr, nl, td, tv, add, props, M, MND,
    en: s => (s == null || s === '' ? s : s in EN ? EN[s] : s), // Engelse vorm, los van de gekozen taal
    onChange: f => hooks.push(f),
    loc: () => (lang === 'en' ? 'en-GB' : 'nl-NL')
  };
})();
