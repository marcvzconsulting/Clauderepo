/* Budgettool-prototype: ronde & goedkeuring, wijzigingen, beheer en ontwerpprincipes. Alle namen en cijfers zijn verzonnen.
   Schermtekst via L(nl, en); opgeslagen termen (regelnamen, logboek, toelichtingen) via tr(). */
'use strict';
(() => {
  const A = window.APP, B = A.B, { MND, CC, VES } = B;
  const { S, ST, V, ACT, CHGH, H, raw, F, cls, I, L, tr, td, tv } = A;
  // Termen die dit bestand in het logboek of de status vastlegt (opslag in het Nederlands)
  I.add({
    'Heropend door beheerder': 'Reopened by administrator', Herinnering: 'Reminder', 'Herinnering gestuurd': 'Reminder sent',
    Regels: 'Rules', 'Drempel %': 'Threshold %', 'Drempel k USD': 'Threshold k USD', 'Waarschuwing %': 'Warning %',
    Alles: 'All', 'jan t/m sep': 'Jan to Sep', 'jan t/m jun': 'Jan to Jun',
    'Ronde afgesloten': 'Cycle closed', 'Versie heropend': 'Version reopened', 'Versie verwijderd': 'Version deleted',
    'Alle onderdelen goedgekeurd; versie definitief': 'All units approved; version final',
    'Onderdelen in de ronde': 'Units in the cycle', 'Toelichtingen overgenomen': 'Explanations carried over',
    // proces & checklist, checks, status & verschillen (opslag in het Nederlands)
    'Gecombineerde ronde': 'Combined cycle', Checklist: 'Checklist', afgevinkt: 'ticked off', 'Stap afgevinkt': 'Step ticked off', 'Vinkje weggehaald': 'Tick removed',
    'Stap bijgewerkt': 'Step updated', Team: 'Team', Overleg: 'Meeting', 'Persoon toegevoegd': 'Person added', 'Persoon verwijderd': 'Person removed',
    'Gegevens gewijzigd': 'Details changed', 'Overleg toegevoegd': 'Meeting added', 'Overleg gewijzigd': 'Meeting changed', 'Overleg verwijderd': 'Meeting deleted',
    'Notities bijgewerkt': 'Notes updated', Actuals: 'Actuals', 'Actuals opnieuw geladen': 'Actuals reloaded', Budgethouder: 'Budget holder',
    Proceseigenaar: 'Process owner', Controller: 'Controller', Overig: 'Other',
    'Aansluiting grootboek: negeren onder (USD)': 'Ledger reconciliation: ignore below (USD)',
    'Kick-off': 'Kick-off', 'Review ingediende onderdelen': 'Review of submitted units', 'Consolidatie en kasprognose': 'Consolidation and cash forecast',
    'Directieoverleg: cijfers bespreken': 'Management meeting: discuss the figures',
    'Uitgangspunten, koersen en planning toegelicht. Vragen over de vloottoewijzing vóór 12 april bij Group Control.': 'Assumptions, FX rates and planning explained. Questions about fleet allocation to Group Control before 12 April.',
    'Budgetkoers 1,10 USD per EUR; tarieven volgens de commerciële planning.': 'Budget rate 1.10 USD per EUR; rates according to the commercial plan.',
    'Power BI is op 14 april ververst; de nagekomen boekingen laden we vóór de review.': 'Power BI was refreshed on 14 April; we will load the late postings before the review.'
  });
  if (!S.logF) S.logF = {};
  if (!S.bt) S.bt = 'versies';
  // Logboekteksten met een variabel deel; opslag in het Nederlands, tonen in de gekozen taal
  const TRN = [
    [/^Kopie van (.+); actuals jan–mrt geladen en vergrendeld$/, m => `Copy of ${m[1]}; actuals Jan–Mar loaded and locked`],
    [/^Kopie van (.+); geen actuals$/, m => `Copy of ${m[1]}; no actuals`],
    [/^Deadline invullers (\d+) (\S+)$/, m => `Deadline for contributors ${m[1]} ${A.MLONG.en[A.MLONG.nl.indexOf(m[2])] || m[2]}`],
    [/^Invullen van (\d+) (\S+) t\/m (\d+) (\S+)$/, m => `Input from ${m[1]} ${A.MLONG.en[A.MLONG.nl.indexOf(m[2])] || m[2]} to ${m[3]} ${A.MLONG.en[A.MLONG.nl.indexOf(m[4])] || m[4]}`],
    [/^(\d+) van (\d+) onderdelen$/, m => `${m[1]} of ${m[2]} units`],
    [/^Kopie van (.+); vloot volgend jaar, dokplan leeg$/, m => `Copy of ${m[1]}; next year’s fleet, empty drydock plan`],
    [/^Gecombineerd met (.+)$/, m => `Combined with ${m[1]}`],
    [/^Herinnering aan (\d+) personen met open punten$/, m => `Reminder to ${m[1]} people with open items`],
    [/^(\d+) maanden$/, m => `${m[1]} months`], [/^(.+ · )?(jan|feb|mrt|apr|mei|jun|jul|aug|sep|okt|nov|dec)( · .+)?$/, m => td(m[0])], [/^ja$/, () => 'yes'], [/^nee$/, () => 'no'],
    [/^Herinnering aan (.+)$/, m => `Reminder to ${m[1]}`],
    [/^(\d+) nagekomen boekingen uit Power BI verwerkt$/, m => `${m[1]} late postings from Power BI processed`],
    [/^Hersteld naar momentopname van (.+)$/, m => `Restored to snapshot of ${td(m[1])}`],
    [/^Momentopname van (.+)$/, m => `Snapshot of ${td(m[1])}`],
    [/^Eigenaar (.+), deadline (\d+) (\S+)$/, m => `Owner ${m[1]}, deadline ${m[2]} ${td(m[3])}`],
    [/^(.+) · (Proceseigenaar|Controller|Invuller|Directie|Overig)$/, m => `${m[1]} · ${tr(m[2])}`],
    [/^(.+) · (\d+) (\S+) (\d\d:\d\d)$/, m => `${tr(m[1])} · ${m[2]} ${td(m[3])} ${m[4]}`]
  ];
  const trn = s => { const t = tr(s); if (!s || t !== s || I.lang !== 'en') return t; for (const [re, f] of TRN) { const m = re.exec(s); if (m) return f(m); } return s; };
  A.trn = trn;
  const addD = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  // Overleg op een werkdag: zaterdag en zondag schuiven naar de vrijdag ervoor
  const werkdag = iso => { const g = new Date(iso + 'T12:00:00Z').getUTCDay(); return g === 6 ? addD(iso, -1) : g === 0 ? addD(iso, -2) : iso; };
  const rng = (a, b) => { if (a === b) return A.fdate(a); const pa = a.split('-'), pb = b.split('-'); return pa[1] === pb[1] ? `${+pa[2]}–${A.fdate(b)}` : `${A.fdate(a)}–${A.fdate(b)}`; };
  const isAdmin = () => A.USERS[S.role].admin;

  /* ---------- rondes: sleutel, gecombineerde rondes, fases ---------- */
  const TODAY = '2027-04-14'; // het prototype staat vast op 14 april 2027
  // Een gecombineerde ronde heeft twee versies (forecast leidt, budget volgt); status, proces en team horen bij de ronde-sleutel B.sid
  const partner = id => { const v = B.ver(id); return v && v.pair && B.ver(v.pair) ? v.pair : null; };
  const roundVers = id => { const k = B.sid(id), p = partner(k); return p ? [k, p] : [k]; };
  const roundName = id => roundVers(id).map(x => B.vn(x)).join(' + ');
  const pairNote = id => { const p = partner(id); return p ? L(`gecombineerd met ${B.vn(p)}`, `combined with ${B.vn(p)}`) : ''; };
  const PH = [['Voorbereiden', 'Prepare'], ['Invullen', 'Input'], ['Review', 'Review'], ['Consolidatie', 'Consolidation'], ['Rapportage', 'Reporting'], ['Afsluiten', 'Close']];
  const PHT = [['Versie aangemaakt, actuals geladen, invullers ingesteld', 'Version created, actuals loaded, contributors set up'], ['Invullers plannen en dienen in', 'Contributors plan and submit'], ['Beheerder keurt goed of stuurt terug', 'Administrator approves or returns'], ['Groepscijfers, kasprognose, controles', 'Group figures, cash forecast, checks'], ['Rapportagepakket en directieoverleg', 'Reporting pack and management meeting'], ['Versie definitief en vastgelegd', 'Version final and archived']];
  // Fasedata volgen uit de start en de deadline van de ronde: [van, tot en met] per fase
  function phaseDates(v) {
    const dl = v.deadline || '2027-04-23', st0 = v.start || addD(dl, -15);
    return [[addD(st0, -7), st0], [st0, dl], [addD(dl, 1), addD(dl, 5)], [addD(dl, 6), addD(dl, 12)], [addD(dl, 13), addD(dl, 16)], [addD(dl, 17), addD(dl, 19)]];
  }
  // Actieve fase: uit de status van de onderdelen; na volledige goedkeuring uit de afgevinkte stappen (6 = afgerond)
  function curPhase(v, cx) {
    const lead = B.ver(B.sid(v.id)) || v;
    if (lead.st !== 'open') return 6;
    if ((lead.start || '') > TODAY) return 0;
    const ru = A.rUnits(lead.id), n = ru.length, c = st => ru.filter(u => A.W(u.id, lead.id).st === st).length;
    if (!n) return 1;
    if (c('goedgekeurd') === n) {
      const x = cx || ctxOf(lead);
      let p = 3;
      while (p < 5 && x.steps.filter(s => s.ph === p).every(s => s.done)) p++;
      return p;
    }
    return !c('open') && !c('teruggestuurd') ? 2 : 1;
  }
  function phases(v, cx) {
    const pd = phaseDates(v), on = cx ? cx.on : curPhase(v);
    return PH.map((l, i) => [L(...l), rng(pd[i][0], pd[i][1]), L(...PHT[i]), i < on ? 'done' : i === on ? 'on' : '', i]);
  }
  ACT.reopen = el => A.setStatus(el.dataset.u, 'open', 'Heropend door beheerder');
  // Herinnering vanuit de ronde: e-mailconcept aan de invuller van het onderdeel
  ACT.remind = el => {
    const u = A.unit(el.dataset.u), cx = ctxOf(B.ver(S.ver)), p = cx.proc.team.find(x => x.naam === u.wie) || { naam: u.wie, mail: mailOf(u.wie), rol: 'Invuller', units: [u.id] };
    const o = openFor(p, cx);
    if (!o.units.some(x => x === u.id)) o.units.unshift(u.id);
    remindDlg([{ p, o }], cx);
  };
  ACT.rver = el => A.setVer(el.dataset.v);

  // Nieuwe ronde: soort, naam, kopie van, actuals t/m, deadline en de onderdelen die meedoen
  ACT.rdall = el => document.querySelectorAll('#dlgf input[name="u"]').forEach(x => (x.checked = el.dataset.v === '1'));
  // Soort in de dialoog: bij een gecombineerde ronde verschijnt een tweede naamveld voor het budget
  CHGH.rkind = el => {
    const box = document.querySelector('#dlgf .pairf'), on = el.value === 'pair';
    if (!box) return;
    box.hidden = !on;
    box.querySelectorAll('input').forEach(x => (x.disabled = !on));
  };
  ACT.newround = async () => {
    if (!isAdmin()) return;
    const plan = B.VERS.filter(v => v.kind !== 'ac');
    const nr = Math.max(1, ...B.VERS.map(v => (/^FC(\d+) 2027$/.exec(v.naam) || [0, 0])[1] * 1)) + 1;
    const latest = [...plan].reverse().find(v => v.kind === 'fc') || plan[0];
    const taken = n => B.VERS.some(v => v.naam.toLowerCase() === n.toLowerCase());
    let bdef = 'Budget 2028';
    for (let i = 2; taken(bdef); i++) bdef = `Budget 2028 (${i})`;
    const fd = await A.ask(L('Nieuwe ronde', 'New cycle'), H`<p class="note">${L('Een ronde is een nieuwe versie die invullers vullen en jij goedkeurt. De cijfers worden gekopieerd uit een bestaande versie; daarna staan ze los van elkaar.', 'A cycle is a new version that contributors fill in and you approve. The figures are copied from an existing version; after that the two are independent.')}</p>
      <div class="fgrid">
        <label>${L('Soort', 'Type')}<select name="k" data-chg="rkind"><option value="fc">Forecast</option><option value="bu">Budget</option><option value="pair">${L('Forecast + budget volgend jaar (gecombineerd)', 'Forecast + next year’s budget (combined)')}</option></select></label>
        <label>${L('Naam', 'Name')}<input type="text" name="n" required maxlength="24" value="FC${nr} 2027" autocomplete="off"></label>
        <label>${L('Kopie van', 'Copy of')}<select name="b">${plan.map(v => H`<option value="${v.id}" ${v.id === latest.id ? raw('selected') : ''}>${v.naam} · ${v.status.toLowerCase()}</option>`)}</select></label>
        <label>${L('Actuals t/m', 'Actuals up to')}<select name="a"><option value="2">${L('maart 2027', 'March 2027')}</option></select></label>
        <label>${L('Start invullen', 'Input starts')}<input type="date" name="s" required min="2027-04-14" max="2027-12-30" value="2027-04-14"></label>
        <label>${L('Deadline invullers', 'Contributor deadline')}<input type="date" name="d" required min="2027-04-15" max="2027-12-31" value="2027-07-21"></label>
      </div>
      <div class="pairf" hidden><label>${L('Naam van het budget', 'Name of the budget')}<input type="text" name="bn" required maxlength="24" value="${bdef}" autocomplete="off" disabled></label>
        <p class="note">${L('Eén ronde, één status per onderdeel: invullers vullen beide versies in en dienen één keer in. Het budget begint als kopie van de forecast met de vloot van volgend jaar en een leeg dokplan, en wordt vergeleken met de forecast.', 'One cycle, one status per unit: contributors fill in both versions and submit once. The budget starts as a copy of the forecast with next year’s fleet and an empty drydock plan, and is compared with the forecast.')}</p></div>
      <p class="note">${L('Het prototype staat vast op 14 april 2027 met actuals t/m maart; dat is dus de vroegste start. Een forecast neemt januari t/m maart over uit de administratie, ook als je van het budget kopieert; een budget heeft geen actuals. In de echte tool krijgen invullers op de startdatum toegang en een uitnodiging, hier staat de ronde meteen open.', 'The prototype is fixed at 14 April 2027 with actuals to March, so that is the earliest start. A forecast takes January to March from the accounts, even when you copy from the budget; a budget has no actuals. In the real tool contributors get access and an invitation on the start date; here the cycle opens straight away.')}</p>
      <fieldset class="units"><legend>${L('Onderdelen die meedoen', 'Units taking part')} <button type="button" class="btn sm" data-act="rdall" data-v="1">${L('Alle', 'All')}</button> <button type="button" class="btn sm" data-act="rdall" data-v="0">${L('Geen', 'None')}</button></legend>
        <div class="ucols">${A.UNITS.map(u => H`<label class="chk"><input type="checkbox" name="u" value="${u.id}" checked>${u.naam}</label>`)}</div></fieldset>
      <label class="chk"><input type="checkbox" name="cm" value="1" checked>${L('Toelichtingen en opmerkingen overnemen uit de bronversie', 'Carry over explanations and comments from the source version')}</label>`, L('Ronde aanmaken', 'Create cycle'));
    if (!fd) return;
    const naam = String(fd.get('n') || '').trim().replace(/\s+/g, ' '), k0 = String(fd.get('k')), kind = k0 === 'bu' ? 'bu' : 'fc', pair = k0 === 'pair', from = String(fd.get('b')), dl = String(fd.get('d') || ''), st = String(fd.get('s') || '2027-04-14'), units = fd.getAll('u').map(String);
    const bn = pair ? String(fd.get('bn') || '').trim().replace(/\s+/g, ' ') : '';
    if (!naam) { A.toast(L('Geef de ronde een naam', 'Give the cycle a name')); return; }
    if (taken(naam)) { A.toast(L(`Er bestaat al een versie ${naam}`, `A version called ${naam} already exists`)); return; }
    if (pair && !bn) { A.toast(L('Geef het budget een naam', 'Give the budget a name')); return; }
    if (pair && (taken(bn) || bn.toLowerCase() === naam.toLowerCase())) { A.toast(L(`Er bestaat al een versie ${bn}`, `A version called ${bn} already exists`)); return; }
    if (!units.length) { A.toast(L('Kies minstens één onderdeel', 'Choose at least one unit')); return; }
    if (!/^2027-\d{2}-\d{2}$/.test(dl)) { A.toast(L('Kies een deadline in 2027', 'Choose a deadline in 2027')); return; }
    if (!/^2027-\d{2}-\d{2}$/.test(st) || st < '2027-04-14') { A.toast(L('De start kan niet vóór 14 april 2027 liggen', 'The start cannot be before 14 April 2027')); return; }
    if (st >= dl) { A.toast(L('De start moet vóór de deadline liggen', 'The start must be before the deadline')); return; }
    const all = units.length === A.UNITS.length;
    const [v, bv] = pair ? B.addPair({ naam, budgetNaam: bn, from, start: st, deadline: dl, units: all ? null : units }) : [B.addVer({ naam, kind, from, start: st, deadline: dl, units: all ? null : units })];
    ST.W[v.id] = {}; // in een gecombineerde ronde staan de statussen onder de forecast (B.sid)
    let ncm = 0;
    if (fd.get('cm')) Object.keys(ST.CM).forEach(k => {
      const own = from === 'FC' ? !k.includes('/') && !k.startsWith('r:') : k.startsWith(from + '/');
      if (own) { ST.CM[A.cmKey(A.cmBase(k), v.id)] = { ...ST.CM[k] }; ncm++; }
    });
    const vnf = B.vn(from), dd = dl.split('-');
    A.logEvt({ obj: naam, regel: 'Versie aangemaakt', note: kind === 'fc' ? `Kopie van ${vnf}; actuals jan–mrt geladen en vergrendeld` : `Kopie van ${vnf}; geen actuals`, ver: v.id });
    const sd = st.split('-');
    A.logEvt({ obj: naam, regel: 'Ronde geopend', note: `Invullen van ${+sd[2]} ${A.MLONG.nl[+sd[1] - 1]} t/m ${+dd[2]} ${A.MLONG.nl[+dd[1] - 1]}`, ver: v.id });
    if (!all) A.logEvt({ obj: naam, regel: 'Onderdelen in de ronde', naar: `${units.length} van ${A.UNITS.length} onderdelen`, note: units.map(id => I.nl(A.unit(id).naam)).join(', '), ver: v.id });
    if (ncm) A.logEvt({ obj: naam, regel: 'Toelichtingen overgenomen', naar: String(ncm), van: vnf, ver: v.id });
    if (bv) {
      A.logEvt({ obj: bn, regel: 'Versie aangemaakt', note: `Kopie van ${naam}; vloot volgend jaar, dokplan leeg`, ver: bv.id });
      A.logEvt({ obj: naam, regel: 'Gecombineerde ronde', naar: bn, note: `Gecombineerd met ${bn}`, ver: v.id });
      A.logEvt({ obj: bn, regel: 'Gecombineerde ronde', naar: naam, note: `Gecombineerd met ${naam}`, ver: bv.id });
    }
    // Beginstand per onderdeel, zodat Status & verschillen vanaf de start kan vergelijken
    [v, bv].filter(Boolean).forEach(x => A.rUnits(x.id).forEach(u => A.snap.take(u.id, x.id, 'start', 'Ronde geopend')));
    S.bt = 'versies';
    A.setVer(v.id);
    A.toast(bv ? L(`Gecombineerde ronde ${naam} + ${bn} aangemaakt; je bekijkt nu ${naam}`, `Combined cycle ${naam} + ${bn} created; you are now viewing ${naam}`) : L(`Ronde ${naam} aangemaakt; je bekijkt nu deze versie`, `Cycle ${naam} created; you are now viewing this version`));
    if (S.route !== 'ronde' && S.route !== 'beheer') A.go('ronde');
  };
  // Afsluiten, heropenen en verwijderen gelden voor de hele ronde: in een gecombineerde ronde voor beide versies samen
  ACT.closeround = async el => {
    const id = B.sid((el && el.dataset.v) || S.ver), v = B.ver(id), ru = A.rUnits(id), ids = roundVers(id), rn = roundName(id);
    if (!v || !isAdmin() || v.st !== 'open') return;
    const ok = ru.filter(u => A.W(u.id, id).st === 'goedgekeurd').length;
    if (ok < ru.length) { A.toast(L(`Nog ${ru.length - ok} onderdelen niet goedgekeurd`, `${ru.length - ok} units not yet approved`)); return; }
    const two = ids.length > 1;
    const fd = await A.ask(L(`Ronde ${rn} afsluiten`, `Close cycle ${rn}`), H`<p>${two ? L(`Alle ${ru.length} onderdelen zijn goedgekeurd. ${B.vn(ids[0])} en ${B.vn(ids[1])} vormen één ronde en worden samen definitief: niemand kan de cijfers nog wijzigen en de rapporten tonen ze als vastgestelde versies.`, `All ${ru.length} units are approved. ${B.vn(ids[0])} and ${B.vn(ids[1])} form one cycle and become final together: nobody can change the figures any more and the reports show them as adopted versions.`) : L(`Alle ${ru.length} onderdelen zijn goedgekeurd. ${v.naam} wordt definitief: niemand kan de cijfers nog wijzigen en de rapporten tonen hem als vastgestelde versie.`, `All ${ru.length} units are approved. ${v.naam} becomes final: nobody can change the figures any more and the reports show it as an adopted version.`)}</p><p class="note">${L('Heropenen kan later, met een reden die in het logboek komt.', 'You can reopen it later, with a reason that goes into the log.')}</p>`, L('Afsluiten', 'Close'));
    if (!fd) return;
    ids.forEach(x => {
      B.ver(x).st = 'definitief';
      A.logEvt({ obj: B.vn(x), regel: 'Ronde afgesloten', van: 'Wordt ingevuld', naar: 'Definitief', note: 'Alle onderdelen goedgekeurd; versie definitief', ver: x });
    });
    A.changed();
    A.toast(two ? L(`${rn} zijn definitief`, `${rn} are final`) : L(`${v.naam} is definitief`, `${v.naam} is final`));
  };
  ACT.reopenver = async el => {
    const id = B.sid((el && el.dataset.v) || S.ver), v = B.ver(id), ids = roundVers(id), rn = roundName(id), two = ids.length > 1;
    if (!v || !isAdmin() || v.st === 'open' || v.kind === 'ac') return;
    const fd = await A.ask(L(`${rn} heropenen`, `Reopen ${rn}`), H`<p>${two ? L(`${rn} vormen één ronde en krijgen samen weer de status Wordt ingevuld.`, `${rn} form one cycle and both get the status In progress again.`) : L(`${v.naam} krijgt weer de status Wordt ingevuld.`, `${v.naam} gets the status In progress again.`)} ${L('De onderdelen blijven goedgekeurd en dus vergrendeld; heropen daarna per onderdeel wat aangepast moet worden.', 'The units stay approved and therefore locked; then reopen each unit that needs changing.')}</p><label>${L('Reden (komt in het logboek)', 'Reason (goes into the log)')}<textarea name="t" required maxlength="300"></textarea></label>`, L('Heropenen', 'Reopen'));
    if (!fd) return;
    const why = String(fd.get('t') || '').trim();
    ids.forEach(x => {
      const xv = B.ver(x), old = xv.st;
      xv.st = 'open';
      A.logEvt({ obj: xv.naam, regel: 'Versie heropend', van: old === 'definitief' ? 'Definitief' : 'Afgesloten', naar: 'Wordt ingevuld', note: why, ver: x });
    });
    A.changed();
    A.toast(two ? L(`${rn} zijn heropend`, `${rn} have been reopened`) : L(`${v.naam} is heropend`, `${v.naam} has been reopened`));
  };
  ACT.delver = async el => {
    const id0 = el.dataset.v, v0 = B.ver(id0);
    if (!v0 || v0.seed || !isAdmin()) return;
    const rk = B.sid(id0), ids = roundVers(id0).filter(x => !B.ver(x).seed), two = ids.length > 1, rn = ids.map(x => B.vn(x)).join(L(' en ', ' and '));
    const fd = await A.ask(two ? L(`${rn} verwijderen`, `Delete ${rn}`) : L(`${v0.naam} verwijderen`, `Delete ${v0.naam}`), H`${two ? H`<p><b>${L(`${B.vn(ids[0])} en ${B.vn(ids[1])} vormen samen één gecombineerde ronde; beide versies worden verwijderd.`, `${B.vn(ids[0])} and ${B.vn(ids[1])} together form one combined cycle; both versions will be deleted.`)}</b></p>` : ''}<p>${L(`De ${two ? 'versies' : 'versie'}, de invoer, de statussen, de checklist en de toelichtingen van ${rn} verdwijnen. De regels in het logboek blijven staan. Dit kan niet ongedaan worden gemaakt.`, `The ${two ? 'versions' : 'version'}, input, statuses, checklist and explanations of ${rn} are removed. The lines in the change log remain. This cannot be undone.`)}</p>`, two ? L('Beide verwijderen', 'Delete both') : L('Verwijderen', 'Delete'));
    if (!fd) return;
    const names = ids.map(x => B.vn(x));
    ids.forEach(id => {
      B.delVer(id);
      delete ST.W[id];
      Object.keys(ST.CM).forEach(k => { if (k.startsWith(id + '/')) delete ST.CM[k]; });
      Object.keys(ST.CHG).forEach(k => { if (k.startsWith(id + ':')) delete ST.CHG[k]; });
    });
    if (!B.ver(rk)) delete ST.PROC[rk];
    ST.SNAP = ST.SNAP.filter(s => !ids.includes(s.ver));
    names.forEach((n, i) => A.logEvt({ obj: n, regel: 'Versie verwijderd', note: two ? `Gecombineerd met ${names[1 - i]}` : '', ver: '' }));
    if (ids.includes(S.cmp)) S.cmp = 'BU';
    if (ids.includes(S.ver)) A.setVer('FC'); else A.changed();
    A.toast(two ? L(`${rn} zijn verwijderd`, `${rn} have been deleted`) : L(`${names[0]} is verwijderd`, `${names[0]} has been deleted`));
  };

  // Rondekeuze: alle planningsversies (forecast en budget), de bekeken versie gemarkeerd; een gecombineerde ronde is één knop (één status)
  const roundSw = () => H`<div class="rsw" role="group" aria-label="${L('Ronde kiezen', 'Choose cycle')}">${B.VERS.filter(v => v.kind !== 'ac' && !(v.pair && !v.lead && B.ver(v.pair))).map(v => {
    const ids = roundVers(v.id), on = ids.includes(S.ver), two = ids.length > 1;
    return H`<button type="button" data-act="rver" data-v="${on ? S.ver : v.id}" aria-pressed="${on}"><b>${ids.map(x => B.vn(x)).join(' + ')}</b><span class="rpills">${two ? H`<span class="pill blue" data-tip="${L('Eén ronde met één status per onderdeel voor beide versies', 'One cycle with one status per unit for both versions')}">${L('gecombineerd', 'combined')}</span>` : ''}<span class="pill ${A.VSP[v.st]}">${v.status}</span></span></button>`;
  })}</div>`;
  const roundActs = (v, ok, n) => {
    if (!isAdmin()) return '';
    const b = [H`<button class="btn" data-act="newround">${L('Nieuwe ronde', 'New cycle')}</button>`];
    if (v && v.kind !== 'ac') {
      if (v.st === 'open') b.push(H`<button class="btn pri" data-act="closeround" data-v="${v.id}" ${ok === n && n ? '' : raw('aria-disabled="true"')} data-tip="${ok === n ? L('Alle onderdelen zijn goedgekeurd', 'All units are approved') : L(`Kan als alle ${n} onderdelen zijn goedgekeurd (nu ${ok})`, `Possible once all ${n} units are approved (now ${ok})`)}">${L('Ronde afsluiten', 'Close cycle')}</button>`);
      else b.push(H`<button class="btn" data-act="reopenver" data-v="${v.id}">${L('Versie heropenen', 'Reopen version')}</button>`);
      if (!v.seed) b.push(H`<button class="btn" data-act="delver" data-v="${v.id}">${L('Verwijderen', 'Delete')}</button>`);
    }
    return H`<div class="acts">${b}</div>`;
  };
  V.ronde = {
    render() {
      const u = A.USERS[S.role], v = B.ver(S.ver), info = k => A.info(k);
      if (v.kind === 'ac') {
        return H`<div class="vh"><div><h1>${L(`${v.naam} heeft geen ronde`, `${v.naam} has no cycle`)}</h1><p>${L('Actuals komen uit de administratie en worden niet ingevuld of goedgekeurd.', 'Actuals come from the accounting system and are not filled in or approved.')}</p></div>${roundActs(null)}</div>
          ${A.uitleg(L('Kies hieronder een forecast- of budgetronde om de voortgang te zien.', 'Choose a forecast or budget cycle below to see its progress.'))}
          <section class="card"><h2>${L('Rondes', 'Cycles')}${info('rd.round')}</h2>${roundSw()}</section>`;
      }
      const ru = A.rUnits(), n = ru.length, ok = ru.filter(x => A.W(x.id).st === 'goedgekeurd').length, wait = ru.filter(x => A.W(x.id).st === 'ingediend').length, open = v.st === 'open';
      const out = A.UNITS.filter(x => !A.inRound(x.id));
      const rows = ru.map(x => {
        const w = A.W(x.id), ch = A.checkUnit(x.id), d = A.unitDelta(x.id), ne = ch.err.length, nw = ch.warn.length;
        let acts = H`<button class="btn sm" data-act="task" data-a="${x.go}" data-v="${x.id}">${L('Bekijken', 'View')}</button>`;
        if (open && u.approve && w.st === 'ingediend') acts = H`${acts} <button class="btn sm pri" data-act="approve" data-u="${x.id}">${L('Goedkeuren', 'Approve')}</button> <button class="btn sm" data-act="return" data-u="${x.id}">${L('Terugsturen', 'Return')}</button>`;
        else if (open && u.approve && w.st === 'goedgekeurd') acts = H`${acts} <button class="btn sm" data-act="reopen" data-u="${x.id}">${L('Heropenen', 'Reopen')}</button>`;
        else if (open && u.approve) acts = H`${acts} <button class="btn sm" data-act="remind" data-u="${x.id}">${L('Herinnering', 'Reminder')}</button>`;
        return H`<tr><th scope="row" class="tl">${x.naam}<br><span class="note">${x.soort}</span></th><td class="tl">${x.wie}</td><td>${A.pill(w.st)}</td><td class="tl note" style="white-space:normal;min-width:180px">${w.t ? `${td(w.t)} · ${w.wie}` : '–'}${w.st === 'teruggestuurd' && w.note ? H`<br><span style="color:var(--err)">${L('Reden', 'Reason')}: ${tr(w.note)}</span>` : ''}</td>
          <td>${ne ? H`<span class="pill err" data-tip="${ch.err.map(e => e.t).join('\n')}">${ne} ${ne === 1 ? L('fout', 'error') : L('fouten', 'errors')}</span>` : nw ? H`<span class="pill warn" data-tip="${ch.warn.map(e => e.t).join('\n')}">${nw} ${L('let op', nw === 1 ? 'warning' : 'warnings')}</span>` : H`<span class="pill ok">${L('In orde', 'OK')}</span>`}</td>
          <td class="${cls(d, 500)}">${F.dk(d)}</td><td class="tl" style="white-space:nowrap">${acts}</td></tr>`;
      });
      const ref = B.refOf(S.ver), refN = ref === 'BU' ? 'budget' : B.short(ref), pn = pairNote(S.ver), rn = roundName(S.ver);
      const h1 = open ? L(`${ok} van ${n} onderdelen goedgekeurd; ${wait} wachten op review`, `${ok} of ${n} units approved; ${wait} awaiting review`) : L(`Ronde ${rn} is ${v.st}`, `Cycle ${rn} is ${v.st === 'definitief' ? 'final' : 'closed'}`);
      const sub = L(`Ronde ${v.naam} · ${v.soort.toLowerCase()}${pn ? ` · ${pn}` : ''} · kopie van ${v.basis} · actuals ${v.act} · invullen tot ${A.fdateL(v.deadline)} · ${n} van ${A.UNITS.length} onderdelen doen mee`, `Cycle ${v.naam} · ${v.soort.toLowerCase()}${pn ? ` · ${pn}` : ''} · copy of ${v.basis} · actuals ${v.act.toLowerCase()} · input until ${A.fdateL(v.deadline)} · ${n} of ${A.UNITS.length} units take part`);
      return H`<div class="vh"><div><h1>${h1}</h1><p>${sub}</p></div>${roundActs(v, ok, n)}</div>
        ${A.uitleg(L('Hier volg je per onderdeel de status in de ronde van de bekeken versie en keur je goed of stuur je terug.', 'Here you follow the status of each unit in the cycle of the version you are viewing, and approve or return it.'), L('Elke ronde is een eigen versie met vaste fases. Een onderdeel is open, ingediend, goedgekeurd of teruggestuurd. Indienen kan pas als de controles in orde zijn; terugsturen gaat altijd met een reden. Afsluiten kan pas als alle deelnemende onderdelen zijn goedgekeurd; de versie wordt dan definitief. In een gecombineerde ronde (forecast plus budget voor volgend jaar) delen beide versies één status per onderdeel en worden ze samen afgesloten. Als beheerder maak je hier ook een nieuwe ronde aan, of heropen je een definitieve versie.', 'Each cycle is its own version with fixed phases. A unit is open, submitted, approved or returned. A unit can only be submitted once the checks pass; returning always needs a reason. The cycle can only be closed once all participating units are approved; the version then becomes final. In a combined cycle (forecast plus next year’s budget) both versions share one status per unit and are closed together. As administrator you also create a new cycle here, or reopen a final version.'))}
        <section class="card rcard"><h2 class="sr">${L('Ronde kiezen', 'Choose cycle')}</h2>${roundSw()}</section>
        ${A.pairSw()}
        <div class="phases ph6">${phases(v).map(([l, d, t, st]) => H`<div class="${st}"><b>${l}</b>${d}<br><span style="opacity:.8">${t}</span></div>`)}</div>
        <section class="card"><div class="figbar"><div><h2>${L(`Onderdelen in ${v.naam}`, `Units in ${v.naam}`)}${info('rd.round')}</h2><p class="sub">${L(`Δ is het verschil met ${refN}, positief = gunstiger`, `Δ is the difference with ${refN}, positive = more favourable`)}</p></div></div><div class="scroll"><table><thead><tr><th class="tl">${L('Onderdeel', 'Unit')}</th><th class="tl">${L('Invuller', 'Contributor')}</th><th>Status</th><th class="tl">${L('Laatste actie', 'Last action')}</th><th>${L('Controles', 'Checks')}</th><th>Δ ${refN} k</th><th class="tl">${L('Acties', 'Actions')}</th></tr></thead><tbody>${rows}</tbody></table></div>
          <p class="note" style="margin-top:10px">${open ? L(H`<b>Nodig om af te sluiten:</b> alle ${n} deelnemende onderdelen goedgekeurd (nu ${ok}).`, H`<b>Needed to close:</b> all ${n} participating units approved (now ${ok}).`) : L(`Afgesloten versie: alle cijfers zijn vergrendeld.`, `Closed version: all figures are locked.`)}${pn ? L(` Gecombineerde ronde: de status geldt voor ${rn} samen; afsluiten sluit beide versies.`, ` Combined cycle: the status applies to ${rn} together; closing closes both versions.`) : ''}${out.length ? L(` Doen niet mee: ${out.map(x => x.naam).join(', ')}.`, ` Not taking part: ${out.map(x => x.naam).join(', ')}.`) : ''}</p>
          <p class="note" style="margin:6px 0 0"><a href="#proces">${L('Stappen, team en overleggen van deze ronde', 'Steps, team and meetings of this cycle')}</a> · <a href="#checks">${L('Checks', 'Checks')}</a> · <a href="#status">${L('Status & verschillen', 'Status & differences')}</a></p></section>`;
    }
  };

  /* ---------- proces & checklist: gegevens per ronde (ST.PROC[ronde-sleutel]) ---------- */
  // ST.PROC[B.sid(versie)] = { steps: { stapId: {done, wie, t, note, nwie, nt, own, dl} }, team: [{naam, mail, rol, units}], meet: [{id, uid, d, t, dur, ph, wie, top, note}] }
  // ST.PROC.$act = { t, wie, n }: wanneer de actuals opnieuw uit Power BI zijn geladen
  const PO = () => A.USERS.beheer.naam, CTL = 'Thomas de Graaf', DIRN = () => A.USERS.dir.naam;
  const ROLES = ['Proceseigenaar', 'Controller', 'Invuller', 'Directie', 'Overig'];
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const mailOf = n => plain(n).replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') + '@example.com'; // fictieve adressen
  const slug = s => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'ronde';
  // Onderdelen per overleg: de review gaat over alle ingediende onderdelen (businesses, entiteiten, Dokkingen, Afschrijvingen & activa);
  // de consolidatie (intercompany, kasprognose, balans) over de entiteiten, de dokkingen en de afschrijvingen & activa
  const REVU = () => A.UNITS.filter(u => u.id !== 'top').map(u => u.id);
  const CONSU = () => [...B.ENT.map(e => e.id), 'dock', 'afs'];
  // Team: proceseigenaar, Group Control (controller, ook invuller van Afschrijvingen & activa), invullers per onderdeel
  // (de controllers van de entiteiten H10, S20, C30 en P40 met de rol Controller) en de directie
  function seedTeam(id) {
    const by = {};
    A.rUnits(id).forEach(u => (by[u.wie] = by[u.wie] || []).push(u.id));
    const t = [{ naam: PO(), rol: 'Proceseigenaar', units: by[PO()] || [] }, { naam: CTL, rol: 'Controller', units: by[CTL] || [] }];
    Object.keys(by).filter(n => n !== PO() && n !== CTL).forEach(n => t.push({ naam: n, rol: by[n].some(u => A.isEnt(u)) ? 'Controller' : 'Invuller', units: by[n] }));
    t.push({ naam: DIRN(), rol: 'Directie', units: [] });
    return t.map(p => ({ ...p, mail: mailOf(p.naam) }));
  }
  // Vier vaste overleggen, afgeleid van start en deadline (FC1 2027: 8 apr, 26 apr, 30 apr, 7 mei)
  function seedMeet(id, team) {
    const v = B.ver(id), dl = v.deadline || '2027-04-23', st0 = v.start || addD(dl, -15);
    const has = n => team.some(p => p.naam === n), core = [PO(), CTL].filter(has);
    const of = ids => team.filter(p => p.units.some(u => ids.includes(u))).map(p => p.naam);
    return [
      { id: 'm1', d: st0, t: '09:30', dur: 60, ph: 0, wie: team.map(p => p.naam), top: 'Kick-off', note: id === 'FC' ? 'Uitgangspunten, koersen en planning toegelicht. Vragen over de vloottoewijzing vóór 12 april bij Group Control.' : '' },
      { id: 'm2', d: werkdag(addD(dl, 3)), t: '10:00', dur: 90, ph: 2, wie: [...new Set([...core, ...of(REVU())])], top: 'Review ingediende onderdelen', note: '' },
      { id: 'm3', d: werkdag(addD(dl, 9)), t: '13:00', dur: 120, ph: 3, wie: [...new Set([...core, ...of(CONSU())])], top: 'Consolidatie en kasprognose', note: '' },
      { id: 'm4', d: werkdag(addD(dl, 16)), t: '14:00', dur: 60, ph: 4, wie: [DIRN(), ...core].filter(has), top: 'Directieoverleg: cijfers bespreken', note: '' }
    ].map(m => ({ ...m, uid: `bt-${slug(v.naam)}-${m.id}@budgettool.example.com` }));
  }
  const seedSteps = () => ({
    'p-uit': { done: true, wie: CTL, t: '6 apr 16:20', note: 'Budgetkoers 1,10 USD per EUR; tarieven volgens de commerciële planning.', nwie: CTL, nt: '6 apr 16:20' },
    'i-toe': { done: true, wie: PO(), t: '8 apr 09:10' },
    'p-rec': { done: false, note: 'Power BI is op 14 april ververst; de nagekomen boekingen laden we vóór de review.', nwie: CTL, nt: '14 apr 08:15' }
  });
  function proc(id) {
    const k = B.sid(id);
    let p = ST.PROC[k];
    if (!p || typeof p !== 'object') p = ST.PROC[k] = {};
    if (!p.steps || typeof p.steps !== 'object') p.steps = k === 'FC' ? seedSteps() : {};
    if (!Array.isArray(p.team)) p.team = seedTeam(k);
    if (!Array.isArray(p.meet)) p.meet = seedMeet(k, p.team);
    return p;
  }
  const meets = p => p.meet.slice().sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1));
  // Excel-uploads (excel.js schrijft ST.XL.hist); het aansluitresultaat kan een boolean, getal of object zijn
  const xlHist = () => (ST.XL && Array.isArray(ST.XL.hist) ? ST.XL.hist : []);
  function recInfo(r) {
    const OK = L('sluit aan', 'reconciles');
    if (r == null) return { ok: null, t: L('niet gecontroleerd', 'not checked') };
    if (typeof r === 'boolean') return { ok: r, t: r ? OK : L('wijkt af', 'differs') };
    if (typeof r === 'number') return { ok: r === 0, t: r === 0 ? OK : L(`${r} ${r === 1 ? 'verschil' : 'verschillen'}`, `${r} ${r === 1 ? 'difference' : 'differences'}`) };
    if (typeof r === 'string') return { ok: /^(ok|sluit aan|reconciles|true)$/i.test(r), t: tr(r) };
    if (Array.isArray(r)) return recInfo(r.length);
    const n = typeof r.n === 'number' ? r.n : Array.isArray(r.rows) ? r.rows.length : Array.isArray(r.diffs) ? r.diffs.length : typeof r.diff === 'number' ? r.diff : null;
    const ok = r.ok != null ? !!r.ok : n != null ? n === 0 : null;
    const txt = r.t || r.msg || r.note;
    return { ok, t: txt ? tr(String(txt)) : ok ? OK : n != null ? recInfo(n).t : '–' };
  }
  const cnt = x => (Array.isArray(x) ? x.length : typeof x === 'number' ? F.n(x) : x == null || x === '' ? '–' : String(x));
  const actStamp = () => (B.LEDGER.synced && ST.PROC.$act ? ST.PROC.$act : null);

  // Stappen per fase. Titels als [nl, en]; het logboek bewaart de Nederlandse titel
  const STT = {
    'p-ver': ['Versie aangemaakt en deelnemende onderdelen gekozen', 'Version created and participating units chosen'],
    'p-act': ['Actuals t/m maart geladen en vergrendeld', 'Actuals to March loaded and locked'],
    'p-rec': ['Actuals sluiten aan op het grootboek (Power BI)', 'Actuals reconcile with the ledger (Power BI)'],
    'p-uit': ['Uitgangspunten, koersen en tarieven vastgesteld', 'Assumptions, FX rates and tariffs agreed'],
    'p-kick': ['Kick-off met de invullers', 'Kick-off with the contributors'],
    'i-toe': ['Invullers hebben toegang en een uitnodiging', 'Contributors have access and an invitation'],
    'i-com': ['Vlootinzet en charterposities afgestemd met commercie', 'Fleet deployment and charter positions agreed with commercial'],
    'i-bal': ['Balans & kasstroom ingevuld en beoordeeld', 'Balance sheet & cash flow completed and reviewed'],
    'i-sub': ['Alle onderdelen ingediend', 'All units submitted'],
    'i-err': ['Geen blokkerende fouten in de controles', 'No blocking errors in the checks'],
    'i-dq': ['Geen signalen over de datakwaliteit', 'No data-quality signals'],
    'i-xl': ['Excel-uploads sluiten aan', 'Excel uploads reconcile'],
    'r-toel': ['Toelichtingen bij materiële afwijkingen beoordeeld', 'Explanations of material variances reviewed'],
    'r-ret': ['Teruggestuurde onderdelen opnieuw ingediend', 'Returned units resubmitted'],
    'r-app': ['Alle onderdelen goedgekeurd', 'All units approved'],
    'r-mtg': ['Reviewoverleg gehouden', 'Review meeting held'],
    'c-grp': ['Groepscijfers en intercompany tussen de entiteiten gecontroleerd', 'Group figures and intercompany between the entities checked'],
    'c-kas': ['Kasprognose en convenanten bijgewerkt', 'Cash forecast and covenants updated'],
    'c-afw': ['Afwijkingen t.o.v. budget en vorige forecast geanalyseerd', 'Variances against budget and previous forecast analysed'],
    'c-bud': ['Budget volgend jaar vergeleken met de forecast', 'Next year’s budget compared with the forecast'],
    'm-pak': ['Rapportagepakket en presentatie klaargezet', 'Reporting pack and presentation prepared'],
    'm-dir': ['Cijfers besproken in het directieoverleg', 'Figures discussed in the management meeting'],
    'm-opm': ['Opmerkingen van de directie verwerkt', 'Management comments processed'],
    'a-def': ['Ronde afgesloten; versie definitief', 'Cycle closed; version final'],
    'a-arc': ['Logboek en momentopnamen vastgelegd voor de accountant', 'Change log and snapshots archived for the auditors'],
    'a-eva': ['Ronde geëvalueerd en verbeterpunten vastgelegd', 'Cycle evaluated and improvements recorded']
  };
  I.add(Object.fromEntries(Object.values(STT)));
  I.add({ 'Opmerking verwijderd': 'Comment removed',
    'Factuur reparatie motorschade nageboekt': 'Engine damage repair invoice posted late', 'Creditnota bijkomende opbrengsten': 'Credit note for additional revenue',
    'Havengeld nagekomen': 'Port dues received late', 'Licenties eerste kwartaal nagekomen': 'First-quarter licences received late',
    'Afrondingsverschil auditfactuur': 'Rounding difference on audit invoice', 'Herwaardering EUR-rekening': 'Revaluation of EUR account' });
  const R = (s, r, go) => ({ s, r, go });
  const dNL = iso => `${+iso.slice(8)} ${I.M.nl[+iso.slice(5, 7) - 1]}`; // datum in de opslagvorm (14 apr)
  // Elke stap: fase, eigenaar, deadline en een automatische controle (live) of een plek om het werk te doen
  function stepDefs(cx) {
    const pd = cx.pd, st0 = pd[1][0], dl = pd[1][1], thr = F.n(cx.thr), ru = cx.ru, n = ru.length;
    const by = f => ru.filter(u => f(cx.st[u.id])), names = xs => xs.map(u => u.naam).join(', ');
    const tnk = (A.unit('TNK') || {}).wie || PO(), am = cx.fc ? B.amOf(cx.fc) : -1;
    const list = [
      { id: 'p-ver', ph: 0, own: PO(), dl: addD(st0, -5), auto: () => (n ? R('ok', L(`${n} van ${A.UNITS.length} onderdelen doen mee`, `${n} of ${A.UNITS.length} units take part`)) : R('warn', L('Er doen geen onderdelen mee', 'No units are taking part'), 'ronde')) },
      { id: 'p-act', ph: 0, own: PO(), dl: addD(st0, -1), auto: () => (cx.fc ? R('ok', L(`Jan t/m ${A.MLONG.nl[am]} geladen op ${td((actStamp() || {}).t || A.stamp().act)}`, `Jan to ${A.MLONG.en[am]} loaded on ${td((actStamp() || {}).t || A.stamp().act)}`), 'checks') : R('na', L('Een budget heeft geen actuals', 'A budget has no actuals'))) },
      { id: 'p-rec', ph: 0, own: CTL, dl: addD(st0, -1), auto: () => (!cx.ld ? R('na', L('Geen actuals in deze ronde', 'No actuals in this cycle')) : cx.ld.rows.length ? R('warn', L(`${cx.ld.rows.length} verschillen boven ${thr} USD met het grootboek`, `${cx.ld.rows.length} differences above ${thr} USD with the ledger`), 'checks') : R('ok', cx.ld.small ? L(`Sluit aan; ${cx.ld.small} kleine verschillen onder ${thr} USD genegeerd`, `Reconciles; ${cx.ld.small} small differences below ${thr} USD ignored`) : L('Sluit aan op het grootboek', 'Reconciles with the ledger'), 'checks')) },
      { id: 'p-uit', ph: 0, own: CTL, dl: addD(st0, -2) },
      { id: 'p-kick', ph: 0, own: PO(), dl: st0, auto: () => { const m = meets(cx.proc).find(x => +x.ph === 0); return m ? R('ok', L(`Gepland op ${A.fdate(m.d)} om ${m.t}`, `Scheduled on ${A.fdate(m.d)} at ${m.t}`), '#pr-meet') : R('warn', L('Nog geen kick-off gepland', 'No kick-off scheduled yet'), '#pr-meet'); } },
      { id: 'i-toe', ph: 1, own: PO(), dl: st0, go: '#pr-team' },
      { id: 'i-com', ph: 1, own: tnk, dl: addD(dl, -4), go: 'schepen' },
      { id: 'i-bal', ph: 1, own: CTL, dl, auto: () => balStep(cx) },
      { id: 'i-sub', ph: 1, own: PO(), dl, auto: () => { const o = by(s => s === 'open' || s === 'teruggestuurd'); return o.length ? R('warn', L(`Nog ${o.length} van ${n} open: ${names(o)}`, `${o.length} of ${n} still open: ${names(o)}`), 'ronde') : R('ok', L(`Alle ${n} onderdelen ingediend of goedgekeurd`, `All ${n} units submitted or approved`), 'ronde'); } },
      { id: 'i-err', ph: 1, own: PO(), dl, auto: () => { const e = cx.all.filter(x => x.lv === 'err'), nu = new Set(e.map(x => x.uid)).size, dg = [...new Set(e.filter(x => x.kind === 'dagen' && A.ves(x.vid)).map(x => A.ves(x.vid).naam))]; const dt = dg.length ? L(`; dagen tellen niet op bij ${dg.join(', ')}`, `; days do not add up for ${dg.join(', ')}`) : ''; return e.length ? R('warn', L(`${e.length} ${e.length === 1 ? 'fout' : 'fouten'} bij ${nu} ${nu === 1 ? 'onderdeel' : 'onderdelen'}${dt}`, `${e.length} ${e.length === 1 ? 'error' : 'errors'} in ${nu} ${nu === 1 ? 'unit' : 'units'}${dt}`), 'checks') : R('ok', L('Geen fouten', 'No errors'), 'checks'); } },
      { id: 'i-dq', ph: 1, own: CTL, dl, auto: () => { const q = cx.dq, us = [...new Set(q.map(x => A.unit(x.uid).naam))].join(', '); return q.length ? R('warn', L(`${q.length} ${q.length === 1 ? 'signaal' : 'signalen'}: ${us}`, `${q.length} ${q.length === 1 ? 'signal' : 'signals'}: ${us}`), 'checks') : R('ok', L('Geen signalen', 'No signals'), 'checks'); } },
      { id: 'i-xl', ph: 1, own: CTL, dl, auto: () => { const h = cx.xl, bad = h.filter(x => recInfo(x.rec).ok === false).length; return !h.length ? R('na', L('Nog geen Excel-uploads in deze ronde', 'No Excel uploads in this cycle yet'), 'checks') : bad ? R('warn', L(`${bad} van ${h.length} uploads sluiten niet aan`, `${bad} of ${h.length} uploads do not reconcile`), 'checks') : R('ok', L(`${h.length} ${h.length === 1 ? 'upload sluit' : 'uploads sluiten'} aan`, `${h.length} ${h.length === 1 ? 'upload reconciles' : 'uploads reconcile'}`), 'checks'); } },
      { id: 'r-toel', ph: 2, own: CTL, dl: addD(dl, 3), go: 'afwijking' },
      { id: 'r-ret', ph: 2, own: PO(), dl: addD(dl, 4), auto: () => { const r = by(s => s === 'teruggestuurd'); return r.length ? R('warn', L(`Teruggestuurd: ${names(r)}`, `Returned: ${names(r)}`), 'ronde') : R('ok', L('Niets teruggestuurd', 'Nothing returned')); } },
      { id: 'r-app', ph: 2, own: PO(), dl: addD(dl, 5), auto: () => { const a = by(s => s === 'goedgekeurd').length; return n && a === n ? R('ok', L(`Alle ${n} onderdelen goedgekeurd`, `All ${n} units approved`), 'ronde') : R('warn', L(`${a} van ${n} goedgekeurd`, `${a} of ${n} approved`), 'ronde'); } },
      { id: 'r-mtg', ph: 2, own: PO(), dl: addD(dl, 3), go: '#pr-meet' },
      { id: 'c-grp', ph: 3, own: CTL, dl: addD(dl, 9), go: 'pl' },
      { id: 'c-kas', ph: 3, own: CTL, dl: addD(dl, 10), go: 'kas' },
      { id: 'c-afw', ph: 3, own: CTL, dl: addD(dl, 11), go: 'afwijking' },
      { id: 'c-bud', ph: 3, own: CTL, dl: addD(dl, 12), go: 'afwijking', pair: 1 },
      { id: 'm-pak', ph: 4, own: CTL, dl: addD(dl, 14), go: 'presentatie' },
      { id: 'm-dir', ph: 4, own: PO(), dl: addD(dl, 16), go: '#pr-meet' },
      { id: 'm-opm', ph: 4, own: PO(), dl: addD(dl, 16) },
      { id: 'a-def', ph: 5, own: PO(), dl: addD(dl, 17), auto: () => (cx.v.st !== 'open' ? R('ok', cx.ids.length > 1 ? L(`${roundName(cx.lead)} zijn definitief`, `${roundName(cx.lead)} are final`) : L(`${cx.v.naam} is definitief`, `${cx.v.naam} is final`), 'ronde') : R('na', L('Nog open; afsluiten kan als alle onderdelen zijn goedgekeurd', 'Still open; you can close once all units are approved'), 'ronde')) },
      { id: 'a-arc', ph: 5, own: PO(), dl: addD(dl, 18), go: 'log' },
      { id: 'a-eva', ph: 5, own: PO(), dl: addD(dl, 19) }
    ];
    return list.filter(s => !s.pair || cx.ids.length > 1).map(s => ({ ...s, t: STT[s.id] }));
  }
  // Checkliststap Balans & kasstroom: verkopen, investeringen en financiering, werkkapitaal (december beoordeeld) en liquiditeit boven het minimum
  function balStep(cx) {
    if (!cx.ru.some(u => u.id === 'bal')) return R('na', L('Balans & kasstroom doet niet mee aan deze ronde', 'Balance sheet & cash flow is not taking part in this cycle'));
    const b = B.bal(cx.lead);
    if (!b) return R('na', L('Geen balans in deze versie', 'No balance sheet in this version'));
    const am = b.am, open = B.M12.filter(m => m > am), P = B.data[cx.lead].bal, todo = [];
    if (!['capex', 'repay', 'loan'].some(k => open.some(m => +((P[k] || [])[m])))) todo.push(L('investeringen en financiering nog leeg', 'investments and financing still empty'));
    if (am < 11 && ['trrec', 'trpay'].some(k => !b.wc[k].dec)) todo.push(L('werkkapitaal nog niet beoordeeld (december leeg)', 'working capital not reviewed yet (December empty)'));
    const low = open.filter(m => b.liq[m].free < b.liq[m].min);
    if (low.length) todo.push(L(`liquiditeit onder het minimum in ${low.map(m => MND[m]).join(', ')}`, `liquidity below the minimum in ${low.map(m => MND[m]).join(', ')}`));
    const ns = L(`${b.sales.length} ${b.sales.length === 1 ? 'verkoop' : 'verkopen'}`, `${b.sales.length} ${b.sales.length === 1 ? 'sale' : 'sales'}`);
    return todo.length ? R('warn', L(`Nog open: ${todo.join('; ')} · ${ns}`, `Still open: ${todo.join('; ')} · ${ns}`), 'bal')
      : R('ok', L(`Verkopen, investeringen en financiering ingevuld; werkkapitaal beoordeeld; liquiditeit boven het minimum · ${ns}`, `Sales, investments and financing completed; working capital reviewed; liquidity above the minimum · ${ns}`), 'bal');
  }
  // Datakwaliteit = signalen met dq: 1, behalve de controlepunten van Dokkingen ('dok') en Afschrijvingen & activa ('afs'):
  // die staan bij de controles per onderdeel
  const isDQ = x => !!x.dq && x.kind !== 'dok' && x.kind !== 'afs';
  // Alles wat proces, checks en status per ronde nodig hebben, één keer per tekenbeurt berekend
  function ctxOf(v0) {
    const ids = roundVers(v0.id), lead = ids[0], v = B.ver(lead), ru = A.rUnits(lead), st = {}, chk = {}, all = [];
    ru.forEach(u => {
      st[u.id] = A.W(u.id, lead).st;
      const c = chk[u.id] = A.checkUnit(u.id, lead); // in een gecombineerde ronde: beide versies (item.ver)
      c.err.forEach(x => all.push({ ...x, uid: u.id, lv: 'err' }));
      c.warn.forEach(x => all.push({ ...x, uid: u.id, lv: 'warn' }));
    });
    const fc = ids.find(id => B.ver(id).kind === 'fc' && B.amOf(id) >= 0) || null;
    const cx = { v, ids, lead, ru, st, chk, all, dq: all.filter(isDQ), thr: A.recThr(), fc, ld: fc ? A.ledgerDiffs(fc) : null, xl: xlHist().filter(h => ids.includes(h.ver)), proc: proc(lead), pd: phaseDates(v) };
    cx.steps = stepDefs(cx).map(s => {
      const rec = cx.proc.steps[s.id] || {}, a = s.auto ? s.auto() : null;
      return { ...s, own0: s.own, dl0: s.dl, rec, a, done: !!rec.done || (!!a && a.s === 'ok'), own: rec.own || s.own, dl: rec.dl || s.dl };
    });
    // Een afgeronde ronde uit de begintoestand (Budget 2027) heeft een volledig afgevinkte checklist
    if (v.seed && v.st !== 'open' && !cx.proc.seedDone) {
      cx.steps.forEach(s => { if (!s.rec.done) s.rec = cx.proc.steps[s.id] = { ...s.rec, done: true, wie: s.own, t: `${dNL(s.dl)} 17:00` }; s.done = true; });
      cx.proc.seedDone = 1;
    }
    cx.on = curPhase(v, cx);
    return cx;
  }
  // Open punten van een teamlid: eigen onderdelen die nog open of teruggestuurd zijn, en eigen stappen tot en met de huidige fase
  function openFor(p, cx) {
    const units = (p.units || []).filter(id => cx.st[id] === 'open' || cx.st[id] === 'teruggestuurd');
    const lim = Math.min(5, Math.max(cx.on, 1)), steps = cx.steps.filter(s => !s.done && s.own === p.naam && s.ph <= lim);
    return { units, steps, n: units.length + steps.length };
  }
  const noRound = what => {
    const v = B.ver(S.ver);
    return H`<div class="vh"><div><h1>${L(`${v.naam} heeft geen ronde`, `${v.naam} has no cycle`)}</h1><p>${what}</p></div></div>
      <section class="card"><h2>${L('Rondes', 'Cycles')}</h2><p class="sub">${L('Kies een forecast- of budgetronde.', 'Choose a forecast or budget cycle.')}</p>${roundSw()}</section>`;
  };
  ACT.pscroll = el => { const t = document.getElementById(el.dataset.id); if (t) { t.scrollIntoView({ block: 'start' }); const f = t.querySelector('h2'); if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); } } };
  // Openstand van de fases in de checklist onthouden (details-element)
  if (!S.pOpen) S.pOpen = {};
  document.addEventListener('toggle', e => { const d = e.target; if (d && d.matches && d.matches('details.pph')) S.pOpen[d.dataset.ph] = d.open; }, true);

  /* ---------- herinneringen (e-mailconcept) ---------- */
  let MAIL = null;
  function mailText(list, cx) {
    const rn = roundName(cx.lead), dl = cx.v.deadline || cx.pd[1][1], me = A.U(), one = list.length === 1;
    const uLine = id => {
      const w = A.W(id, cx.lead), c = cx.chk[id], ne = c ? c.err.length : 0;
      return `- ${A.unit(id).naam}: ${tr(A.STP[w.st][0]).toLowerCase()}${ne ? L(` (${ne} ${ne === 1 ? 'punt' : 'punten'} op te lossen vóór indienen)`, ` (${ne} ${ne === 1 ? 'issue' : 'issues'} to resolve before submitting)`) : ''}${w.st === 'teruggestuurd' && w.note ? L(`; reden: ${tr(w.note)}`, `; reason: ${tr(w.note)}`) : ''}`;
    };
    const sLine = s => `- ${L(...s.t)} (deadline ${A.fdateL(s.dl)})`;
    const block = (x, head) => {
      const b = head ? [head] : [];
      if (x.o.units.length) b.push(L('Onderdelen om in te vullen en in te dienen:', 'Units to fill in and submit:'), ...x.o.units.map(uLine));
      if (x.o.steps.length) b.push(L('Stappen in de checklist:', 'Steps in the checklist:'), ...x.o.steps.map(sLine));
      return b.join('\n');
    };
    const first = one ? list[0].p.naam.split(' ')[0] : '';
    const subj = L(`Herinnering ${rn}: open punten vóór ${A.fdateL(dl)}`, `Reminder ${rn}: open items before ${A.fdateL(dl)}`);
    const body = [one ? L(`Beste ${first},`, `Dear ${first},`) : L('Beste collega’s,', 'Dear colleagues,'), '',
      one ? L(`In de ronde ${rn} staan voor jou nog deze punten open:`, `In the ${rn} cycle the following items are still open for you:`) : L(`In de ronde ${rn} staan nog deze punten open:`, `In the ${rn} cycle the following items are still open:`), '',
      list.map(x => block(x, one ? '' : `${x.p.naam}:`)).join('\n\n'), '',
      L(`De deadline voor de invullers is ${A.fdateL(dl)} ${dl.slice(0, 4)}. Je vindt alles in de budgettool onder Proces & checklist; met vragen kun je bij mij terecht.`, `The deadline for contributors is ${A.fdateL(dl)} ${dl.slice(0, 4)}. You will find everything in the budget tool under Process & checklist; feel free to come to me with questions.`), '',
      L('Met vriendelijke groet,', 'Kind regards,'), me.naam, me.admin ? 'Group Control' : tr(me.team), '',
      L('(Fictieve gegevens uit het budgettool-prototype; er wordt niets verstuurd.)', '(Fictitious data from the budget tool prototype; nothing is sent.)')].join('\n');
    return { subj, body };
  }
  function logMail() {
    if (!MAIL || MAIL.logged) return;
    MAIL.logged = true;
    A.logEvt({ obj: 'Team', regel: 'Herinnering', note: MAIL.note, soort: 'Beheer', ver: MAIL.ver });
    A.save();
  }
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#dlgf a[data-mail]')) logMail(); });
  ACT.pmcopy = () => { if (MAIL) A.copyText(`${L('Aan', 'To')}: ${MAIL.to}\n${L('Onderwerp', 'Subject')}: ${MAIL.subj}\n\n${MAIL.body}`, L('Gekopieerd. Plak de tekst in je e-mail.', 'Copied. Paste the text into your email.')); };
  async function remindDlg(list, cx) {
    if (!isAdmin()) return;
    if (!list.length) { A.toast(L('Niemand heeft open punten', 'Nobody has open items')); return; }
    const { subj, body } = mailText(list, cx), to = list.map(x => x.p.mail).filter(Boolean);
    const href = 'mailto:' + to.map(m => encodeURIComponent(m).replace(/%40/g, '@')).join(',') + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
    MAIL = { to: to.join(', '), subj, body, logged: false, ver: cx.lead, note: list.length === 1 ? `Herinnering aan ${list[0].p.naam}` : `Herinnering aan ${list.length} personen met open punten` };
    const title = list.length === 1 ? L(`Herinnering aan ${list[0].p.naam}`, `Reminder to ${list[0].p.naam}`) : L(`Herinnering aan ${list.length} personen met open punten`, `Reminder to ${list.length} people with open items`);
    const fd = await A.ask(title, H`<p class="note">${L('Concepttekst: in het prototype wordt niets verstuurd. Kopieer de tekst of open hem in je e-mailprogramma.', 'Draft text: nothing is sent in the prototype. Copy the text or open it in your email program.')}</p>
      <div class="pmail"><p><b>${L('Aan', 'To')}:</b> <span class="pmto">${MAIL.to}</span></p><p><b>${L('Onderwerp', 'Subject')}:</b> <span class="pmsubj">${subj}</span></p>
        <label>${L('Tekst', 'Text')}<textarea class="pmbody" readonly rows="11">${body}</textarea></label></div>
      <div class="acts"><button type="button" class="btn" data-act="pmcopy">${A.ico('note')}${L('Tekst kopiëren', 'Copy text')}</button><a class="btn" href="${href}" target="_blank" rel="noopener" data-mail="1">${A.ico('mail')}${L('Openen in e-mail', 'Open in email')}</a></div>`, L('Markeren als verstuurd', 'Mark as sent'));
    if (fd) { logMail(); A.toast(L('Herinnering vastgelegd in het logboek', 'Reminder recorded in the change log')); A.changed(); }
    MAIL = null;
  }
  ACT.prem = el => { const cx = ctxOf(B.ver(S.ver)), p = cx.proc.team.find(x => x.naam === el.dataset.n); if (p) remindDlg([{ p, o: openFor(p, cx) }], cx); };
  ACT.premall = () => { const cx = ctxOf(B.ver(S.ver)), me = A.U().naam; remindDlg(cx.proc.team.filter(p => p.naam !== me).map(p => ({ p, o: openFor(p, cx) })).filter(x => x.o.n), cx); };

  /* ---------- checklist: afvinken, opmerking, eigenaar en deadline ---------- */
  const stepOf = id => { const cx = ctxOf(B.ver(S.ver)); return { cx, s: cx.steps.find(x => x.id === id) }; };
  const canTick = s => isAdmin() || s.own === A.U().naam;
  CHGH.ptick = el => {
    const { cx, s } = stepOf(el.dataset.s);
    if (!s || !canTick(s)) { A.render(true); return; }
    const rec = cx.proc.steps[s.id] = { ...(cx.proc.steps[s.id] || {}), done: el.checked, wie: A.U().naam, t: A.nowStr() };
    A.logEvt({ obj: 'Checklist', regel: s.t[0], van: rec.done ? 'open' : 'afgevinkt', naar: rec.done ? 'afgevinkt' : 'open', soort: 'Beheer', note: rec.done ? 'Stap afgevinkt' : 'Vinkje weggehaald', ver: cx.lead });
    A.changed();
    A.toast(rec.done ? L(`Afgevinkt: ${L(...s.t)}`, `Ticked off: ${L(...s.t)}`) : L(`Vinkje weggehaald: ${L(...s.t)}`, `Tick removed: ${L(...s.t)}`));
  };
  ACT.pstep = async el => {
    const { cx, s } = stepOf(el.dataset.s);
    if (!s || !canTick(s)) return;
    const adm = isAdmin(), rec = cx.proc.steps[s.id] || {}, cur = rec.note ? tr(rec.note) : '';
    const names = [...new Set([...cx.proc.team.map(p => p.naam), s.own])];
    const fd = await A.ask(L(...s.t), H`<p class="note">${L(`Fase ${L(...PH[s.ph])} · ronde ${roundName(cx.lead)}`, `${L(...PH[s.ph])} phase · cycle ${roundName(cx.lead)}`)}</p>
      ${adm ? H`<div class="fgrid"><label>${L('Eigenaar', 'Owner')}<select name="o">${names.map(n => H`<option value="${n}" ${n === s.own ? raw('selected') : ''}>${n}</option>`)}</select></label><label>Deadline<input type="date" name="d" required min="2026-01-01" max="2028-12-31" value="${s.dl}"></label></div>` : ''}
      <label>${L('Opmerking', 'Comment')}<textarea name="t" maxlength="400" placeholder="${L('Bijvoorbeeld wat er nog moet gebeuren of waarom een verschil is geaccepteerd', 'For example what still needs doing or why a difference was accepted')}">${cur}</textarea></label>`, L('Opslaan', 'Save'));
    if (!fd) return;
    const r = { ...rec }, t = String(fd.get('t') || '').trim();
    let ch = 0;
    if (t !== cur) {
      r.note = t; r.nwie = A.U().naam; r.nt = A.nowStr(); ch++;
      A.logEvt({ obj: 'Checklist', regel: s.t[0], soort: 'Opmerking', note: t || 'Opmerking verwijderd', ver: cx.lead });
    }
    if (adm) {
      const o = String(fd.get('o') || s.own), d = /^\d{4}-\d{2}-\d{2}$/.test(String(fd.get('d'))) ? String(fd.get('d')) : s.dl;
      if (o !== s.own || d !== s.dl) {
        if (o !== s.own0) r.own = o; else delete r.own;
        if (d !== s.dl0) r.dl = d; else delete r.dl;
        ch++;
        A.logEvt({ obj: 'Checklist', regel: s.t[0], van: `${s.own} · ${dNL(s.dl)}`, naar: `${o} · ${dNL(d)}`, soort: 'Beheer', note: `Eigenaar ${o}, deadline ${dNL(d)}`, ver: cx.lead });
      }
    }
    if (!ch) return;
    cx.proc.steps[s.id] = r;
    A.changed();
    A.toast(L('Stap bijgewerkt', 'Step updated'));
  };

  /* ---------- team ---------- */
  const roleSel = cur => H`<select name="r">${ROLES.map(r => H`<option value="${r}" ${r === cur ? raw('selected') : ''}>${tr(r)}</option>`)}</select>`;
  const unitBoxes = (sel, ids) => H`<fieldset class="units"><legend>${L('Onderdelen', 'Units')}</legend><div class="ucols">${ids.map(id => H`<label class="chk"><input type="checkbox" name="u" value="${id}" ${sel.includes(id) ? raw('checked') : ''}>${A.unit(id).naam}</label>`)}</div></fieldset>`;
  const okMail = m => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i.test(m);
  ACT.ptadd = async () => {
    if (!isAdmin()) return;
    const id = B.sid(S.ver), p = proc(id);
    const fd = await A.ask(L('Persoon toevoegen', 'Add person'), H`<div class="fgrid"><label>${L('Naam', 'Name')}<input type="text" name="n" required maxlength="40" autocomplete="off"></label><label>${L('E-mail', 'Email')}<input type="email" name="m" required maxlength="80" placeholder="naam@example.com" autocomplete="off"></label><label>${L('Rol in het proces', 'Role in the process')}${roleSel('Invuller')}</label></div>${unitBoxes([], A.rUnits(id).map(u => u.id))}<p class="note">${L('Gebruik in het prototype alleen fictieve adressen (…@example.com).', 'Only use fictitious addresses in the prototype (…@example.com).')}</p>`, L('Toevoegen', 'Add'));
    if (!fd) return;
    const naam = String(fd.get('n') || '').trim().replace(/\s+/g, ' '), mail = String(fd.get('m') || '').trim(), rol = ROLES.includes(String(fd.get('r'))) ? String(fd.get('r')) : 'Overig';
    if (!naam) return;
    if (p.team.some(x => x.naam.toLowerCase() === naam.toLowerCase())) { A.toast(L(`${naam} staat al in het team`, `${naam} is already in the team`)); return; }
    if (!okMail(mail)) { A.toast(L('Geen geldig e-mailadres', 'Not a valid email address')); return; }
    p.team.push({ naam, mail, rol, units: fd.getAll('u').map(String) });
    A.logEvt({ obj: 'Team', regel: 'Persoon toegevoegd', note: `${naam} · ${rol}`, ver: id });
    A.changed();
    A.toast(L(`${naam} toegevoegd aan het team`, `${naam} added to the team`));
  };
  ACT.pted = async el => {
    if (!isAdmin()) return;
    const id = B.sid(S.ver), p = proc(id), x = p.team.find(q => q.naam === el.dataset.n);
    if (!x) return;
    const fd = await A.ask(L(`${x.naam} bewerken`, `Edit ${x.naam}`), H`<div class="fgrid"><label>${L('E-mail', 'Email')}<input type="email" name="m" required maxlength="80" value="${x.mail}" autocomplete="off"></label><label>${L('Rol in het proces', 'Role in the process')}${roleSel(x.rol)}</label></div>${unitBoxes(x.units || [], A.rUnits(id).map(u => u.id))}`, L('Opslaan', 'Save'));
    if (!fd) return;
    const mail = String(fd.get('m') || '').trim(), rol = ROLES.includes(String(fd.get('r'))) ? String(fd.get('r')) : x.rol, units = fd.getAll('u').map(String);
    if (!okMail(mail)) { A.toast(L('Geen geldig e-mailadres', 'Not a valid email address')); return; }
    if (mail === x.mail && rol === x.rol && units.join() === (x.units || []).join()) return;
    A.logEvt({ obj: 'Team', regel: 'Gegevens gewijzigd', van: `${x.mail} · ${x.rol}`, naar: `${mail} · ${rol}`, note: `${x.naam} · ${rol}`, ver: id });
    Object.assign(x, { mail, rol, units });
    A.changed();
    A.toast(L(`${x.naam} bijgewerkt`, `${x.naam} updated`));
  };
  ACT.ptdel = async el => {
    if (!isAdmin()) return;
    const id = B.sid(S.ver), p = proc(id), x = p.team.find(q => q.naam === el.dataset.n);
    if (!x) return;
    const fd = await A.ask(L(`${x.naam} uit het team halen`, `Remove ${x.naam} from the team`), H`<p>${L(`${x.naam} verdwijnt uit het team van ${roundName(id)} en krijgt geen herinneringen meer. Stappen waarvan ${x.naam} eigenaar is, houden die naam tot je een andere eigenaar kiest.`, `${x.naam} is removed from the team of ${roundName(id)} and no longer receives reminders. Steps owned by ${x.naam} keep that name until you choose another owner.`)}</p>`, L('Verwijderen', 'Remove'));
    if (!fd) return;
    p.team.splice(p.team.indexOf(x), 1);
    A.logEvt({ obj: 'Team', regel: 'Persoon verwijderd', note: `${x.naam} · ${x.rol}`, ver: id });
    A.changed();
    A.toast(L(`${x.naam} is uit het team gehaald`, `${x.naam} has been removed from the team`));
  };

  /* ---------- overleggen en agenda (.ics) ---------- */
  const DUR = [30, 45, 60, 90, 120, 180];
  const WD = { nl: ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
  const wday = iso => WD[I.lang][new Date(iso + 'T12:00:00Z').getUTCDay()];
  const meetForm = (m, team, pd) => H`<div class="fgrid">
      <label class="span2">${L('Onderwerp', 'Topic')}<input type="text" name="o" required maxlength="80" value="${m ? tr(m.top) : ''}" autocomplete="off"></label>
      <label>${L('Datum', 'Date')}<input type="date" name="d" required min="2026-10-01" max="2028-12-31" value="${m ? m.d : TODAY}"></label>
      <label>${L('Begintijd', 'Start time')}<input type="time" name="t" required step="300" value="${m ? m.t : '10:00'}"></label>
      <label>${L('Duur', 'Duration')}<select name="du">${DUR.map(x => H`<option value="${x}" ${(m ? +m.dur : 60) === x ? raw('selected') : ''}>${x} min</option>`)}</select></label>
      <label>${L('Fase', 'Phase')}<select name="f">${PH.map((p, i) => H`<option value="${i}" ${(m ? +m.ph : 1) === i ? raw('selected') : ''}>${L(...p)} (${rng(pd[i][0], pd[i][1])})</option>`)}</select></label>
    </div>
    <fieldset class="units"><legend>${L('Deelnemers', 'Attendees')} <button type="button" class="btn sm" data-act="rdall" data-v="1">${L('Alle', 'All')}</button> <button type="button" class="btn sm" data-act="rdall" data-v="0">${L('Geen', 'None')}</button></legend>
      <div class="ucols">${team.map(p => H`<label class="chk"><input type="checkbox" name="u" value="${p.naam}" ${!m || (m.wie || []).includes(p.naam) ? raw('checked') : ''}>${p.naam}</label>`)}</div></fieldset>
    <label>${L('Notities', 'Notes')}<textarea name="n" maxlength="600">${m ? tr(m.note) : ''}</textarea></label>`;
  function readMeet(fd, m) {
    const top = String(fd.get('o') || '').trim(), d = String(fd.get('d') || ''), t = String(fd.get('t') || '').slice(0, 5);
    if (!top) { A.toast(L('Geef het overleg een onderwerp', 'Give the meeting a topic')); return null; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}$/.test(t)) { A.toast(L('Kies een geldige datum en tijd', 'Choose a valid date and time')); return null; }
    const note = String(fd.get('n') || '').trim();
    return { top: m && top === tr(m.top) ? m.top : top, d, t, dur: DUR.includes(+fd.get('du')) ? +fd.get('du') : 60, ph: Math.max(0, Math.min(5, +fd.get('f') || 0)), wie: fd.getAll('u').map(String), note: m && note === tr(m.note) ? m.note : note };
  }
  ACT.pmadd = async () => {
    if (!isAdmin()) return;
    const cx = ctxOf(B.ver(S.ver));
    const fd = await A.ask(L('Overleg toevoegen', 'Add meeting'), meetForm(null, cx.proc.team, cx.pd), L('Toevoegen', 'Add'));
    if (!fd) return;
    const x = readMeet(fd, null);
    if (!x) return;
    const id = 'm' + Date.now().toString(36);
    cx.proc.meet.push({ id, uid: `bt-${slug(cx.v.naam)}-${id}@budgettool.example.com`, ...x });
    A.logEvt({ obj: 'Overleg', regel: 'Overleg toegevoegd', note: `${x.top} · ${dNL(x.d)} ${x.t}`, ver: cx.lead });
    A.changed();
    A.toast(L(`Overleg ${x.top} toegevoegd`, `Meeting ${x.top} added`));
  };
  ACT.pmed = async el => {
    if (!isAdmin()) return;
    const cx = ctxOf(B.ver(S.ver)), m = cx.proc.meet.find(x => x.id === el.dataset.id);
    if (!m) return;
    const fd = await A.ask(L('Overleg bewerken', 'Edit meeting'), meetForm(m, cx.proc.team, cx.pd), L('Opslaan', 'Save'));
    if (!fd) return;
    const x = readMeet(fd, m);
    if (!x) return;
    Object.assign(m, x);
    A.logEvt({ obj: 'Overleg', regel: 'Overleg gewijzigd', note: `${m.top} · ${dNL(m.d)} ${m.t}`, ver: cx.lead });
    A.changed();
    A.toast(L('Overleg bijgewerkt', 'Meeting updated'));
  };
  ACT.pmdel = async el => {
    if (!isAdmin()) return;
    const cx = ctxOf(B.ver(S.ver)), m = cx.proc.meet.find(x => x.id === el.dataset.id);
    if (!m) return;
    const fd = await A.ask(L('Overleg verwijderen', 'Delete meeting'), H`<p>${L(`${tr(m.top)} op ${A.fdateL(m.d)} om ${m.t} verdwijnt uit de lijst. Wie het al in de agenda heeft gezet, moet het daar zelf verwijderen.`, `${tr(m.top)} on ${A.fdateL(m.d)} at ${m.t} is removed from the list. Anyone who already added it to their calendar has to delete it there.`)}</p>`, L('Verwijderen', 'Delete'));
    if (!fd) return;
    cx.proc.meet.splice(cx.proc.meet.indexOf(m), 1);
    A.logEvt({ obj: 'Overleg', regel: 'Overleg verwijderd', note: `${m.top} · ${dNL(m.d)} ${m.t}`, ver: cx.lead });
    A.changed();
    A.toast(L('Overleg verwijderd', 'Meeting deleted'));
  };
  const canNote = m => isAdmin() || (A.U().edit.length > 0 && (m.wie || []).includes(A.U().naam));
  ACT.pmnote = async el => {
    const cx = ctxOf(B.ver(S.ver)), m = cx.proc.meet.find(x => x.id === el.dataset.id);
    if (!m || !canNote(m)) return;
    const cur = m.note ? tr(m.note) : '';
    const fd = await A.ask(L(`Notities: ${tr(m.top)}`, `Notes: ${tr(m.top)}`), H`<p class="note">${wday(m.d)} ${A.fdateL(m.d)} · ${m.t} · ${m.dur} min</p><label>${L('Notities', 'Notes')}<textarea name="n" maxlength="600" rows="6">${cur}</textarea></label>`, L('Opslaan', 'Save'));
    if (!fd) return;
    const t = String(fd.get('n') || '').trim();
    if (t === cur) return;
    m.note = t;
    A.logEvt({ obj: 'Overleg', regel: 'Notities bijgewerkt', note: `${m.top} · ${dNL(m.d)} ${m.t}`, ver: cx.lead });
    A.changed();
    A.toast(L('Notities opgeslagen', 'Notes saved'));
  };
  // iCalendar (RFC 5545): CRLF, regels gevouwen op 75 octets, tekst ge-escaped, tijden in Europe/Amsterdam met VTIMEZONE
  const icsEsc = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const icsCN = s => { const t = String(s).replace(/["\r\n]/g, ''); return /[;:,]/.test(t) ? `"${t}"` : t; };
  const ENC = new TextEncoder();
  function fold(line) {
    let out = '', n = 0;
    for (const ch of line) {
      const b = ENC.encode(ch).length;
      if (n + b > 75) { out += '\r\n '; n = 1; }
      out += ch; n += b;
    }
    return out;
  }
  const p2 = n => String(n).padStart(2, '0');
  const icsDT = (d, t, plus = 0) => { const [Y, M, D] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number), x = new Date(Date.UTC(Y, M - 1, D, h, mi + plus)); return `${x.getUTCFullYear()}${p2(x.getUTCMonth() + 1)}${p2(x.getUTCDate())}T${p2(x.getUTCHours())}${p2(x.getUTCMinutes())}00`; };
  const VTZ = ['BEGIN:VTIMEZONE', 'TZID:Europe/Amsterdam', 'X-LIC-LOCATION:Europe/Amsterdam', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
  function icsText(list, cx) {
    const rn = roundName(cx.lead), team = cx.proc.team, now = new Date();
    const stamp = `20270414T${p2(now.getUTCHours())}${p2(now.getUTCMinutes())}${p2(now.getUTCSeconds())}Z`; // prototype-datum
    const org = team.find(p => p.rol === 'Proceseigenaar') || { naam: PO(), mail: mailOf(PO()) };
    const mailN = n => (team.find(p => p.naam === n) || {}).mail || mailOf(n);
    const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fictieve rederij//Budgettool prototype//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(`${L('Overleggen', 'Meetings')} ${rn}`), 'X-WR-TIMEZONE:Europe/Amsterdam', ...VTZ];
    list.forEach(m => {
      const desc = [`${L('Ronde', 'Cycle')}: ${rn}`, `${L('Fase', 'Phase')}: ${L(...(PH[+m.ph] || PH[0]))}`];
      if (m.note) desc.push(`${L('Notities', 'Notes')}: ${tr(m.note)}`);
      desc.push('', L('Fictieve gegevens uit het budgettool-prototype; alle namen en adressen zijn verzonnen.', 'Fictitious data (fictieve gegevens) from the budget tool prototype; all names and addresses are made up.'));
      out.push('BEGIN:VEVENT', 'UID:' + m.uid, 'DTSTAMP:' + stamp, `DTSTART;TZID=Europe/Amsterdam:${icsDT(m.d, m.t)}`, `DTEND;TZID=Europe/Amsterdam:${icsDT(m.d, m.t, +m.dur || 60)}`,
        'SUMMARY:' + icsEsc(`${tr(m.top)} · ${rn}`), 'DESCRIPTION:' + icsEsc(desc.join('\n')), 'LOCATION:' + icsEsc(L('Vergaderzaal Kompas, hoofdkantoor (fictief)', 'Meeting room Kompas, head office (fictitious)')),
        `ORGANIZER;CN=${icsCN(org.naam)}:mailto:${org.mail}`, ...(m.wie || []).map(n => `ATTENDEE;CN=${icsCN(n)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=FALSE:mailto:${mailN(n)}`),
        'STATUS:CONFIRMED', 'TRANSP:OPAQUE', 'SEQUENCE:0', 'END:VEVENT');
    });
    out.push('END:VCALENDAR');
    return out.map(fold).join('\r\n') + '\r\n';
  }
  ACT.pmics = async el => {
    const cx = ctxOf(B.ver(S.ver)), m = cx.proc.meet.find(x => x.id === el.dataset.id);
    if (!m) return;
    const r = await A.saveFile(`${slug(roundName(cx.lead))}-${slug(tr(m.top)).slice(0, 40)}-${m.d}.ics`, icsText([m], cx));
    A.toast(r.msg);
  };
  ACT.pmicsall = async () => {
    const cx = ctxOf(B.ver(S.ver)), ms = meets(cx.proc);
    if (!ms.length) { A.toast(L('Er zijn geen overleggen', 'There are no meetings')); return; }
    const r = await A.saveFile(`${slug(roundName(cx.lead))}-${L('overleggen', 'meetings')}.ics`, icsText(ms, cx));
    A.toast(r.msg);
  };

  /* ---------- scherm: proces & checklist ---------- */
  const SYM = { ok: '✓', warn: '!', na: '–' };
  const linkH = go => (go[0] === '#'
    ? H`<button type="button" class="plink" data-act="pscroll" data-id="${go.slice(1)}">${go === '#pr-meet' ? L('naar de overleggen', 'go to the meetings') : L('naar het team', 'go to the team')}</button>`
    : H`<a href="#${go}">${L(`naar ${A.routeLabel(go)}`, `go to ${A.routeLabel(go)}`)}</a>`);
  const chkH = (a, later) => {
    const s = a.s === 'warn' && later ? 'na' : a.s;
    const sr = s === 'ok' ? L('Controle in orde: ', 'Check passed: ') : s === 'warn' ? L('Let op: ', 'Attention: ') : later && a.s === 'warn' ? L('Later in de ronde: ', 'Later in the cycle: ') : L('Nog niet van toepassing: ', 'Not applicable yet: ');
    return H`<span class="pchk ${s}"><span class="pi" aria-hidden="true">${SYM[s]}</span><span><span class="sr">${sr}</span>${a.r}${a.go ? H` · ${linkH(a.go)}` : ''}</span></span>`;
  };
  const late = s => !s.done && s.dl < TODAY;
  // Opgeslagen namen en teksten tonen: eerst als geheel vertalen ("S20 · 0400 ICT"), anders per deel tussen de punten
  // ("Stormvogel · Intermediate survey", "Software planningssysteem · S20")
  const objT = o => { const s = String(o == null ? '' : o), t = tr(s); return t !== s ? t : s.split(' · ').map(p => tr(p)).join(' · '); };
  // Regelnamen. Het vessel-template blijft in beide talen Engels: tonen met A.rl, nooit met tr() (dat maakt in het Nederlands van
  // 'Calendar days' 'Kalenderdagen'). Een vast bedrag krijgt "· vast bedrag". Andere opgeslagen regelnamen (G&A, dokken, logboek) via tr().
  const OVT = () => L('vast bedrag', 'fixed amount');
  let VRL = null;
  const vrowOf = regel => { if (!VRL) { VRL = {}; A.VROWS.forEach(r => { if (r.k) VRL[r.l] = r; }); } return VRL[regel]; };
  const regT = regel => { const r = regel ? vrowOf(regel) : null; return r ? A.rl(r) : tr(regel); };
  const rowLbl = x => (x.kind === 'v' && x.r && x.r.lit ? A.rl(x.r) : regT(x.regel)) + (x.ov ? ` · ${OVT()}` : '');
  const CALC = () => L('berekend', 'calculated');
  V.proces = {
    render() {
      const v = B.ver(S.ver);
      if (!v || v.kind === 'ac') return noRound(L('Actuals komen uit de administratie; er is geen proces of checklist. Kies hieronder een ronde.', 'Actuals come from the accounting system; there is no process or checklist. Choose a cycle below.'));
      const cx = ctxOf(v), me = A.U(), adm = me.admin, rn = roundName(v.id), pd = cx.pd, info = k => A.info(k);
      const nDone = cx.steps.filter(s => s.done).length, nAll = cx.steps.length, nLate = cx.steps.filter(late).length;
      const phN = cx.on >= 6 ? '' : L(...PH[cx.on]).toLowerCase();
      const h1 = cx.on >= 6 ? L(`Ronde ${rn} is afgerond: ${nDone} van ${nAll} stappen klaar`, `Cycle ${rn} is complete: ${nDone} of ${nAll} steps done`) : L(`Ronde ${rn}: fase ${phN}, ${nDone} van ${nAll} stappen klaar`, `Cycle ${rn}: ${phN} phase, ${nDone} of ${nAll} steps done`);
      const sub = L(`Start ${A.fdateL(pd[1][0])} · deadline invullers ${A.fdateL(pd[1][1])} · afsluiten rond ${A.fdateL(pd[5][1])} · ${cx.ru.length} onderdelen · stand 14 april 2027`, `Start ${A.fdateL(pd[1][0])} · contributor deadline ${A.fdateL(pd[1][1])} · close around ${A.fdateL(pd[5][1])} · ${cx.ru.length} units · as of 14 April 2027`);
      const stepLi = s => {
        const can = canTick(s), rec = s.rec, auto = !!s.a && s.a.s === 'ok' && !rec.done;
        const box = auto ? H`<input type="checkbox" checked disabled aria-label="${L('Automatisch afgevinkt', 'Ticked off automatically')}: ${L(...s.t)}">` : H`<input type="checkbox" data-chg="ptick" data-s="${s.id}" ${rec.done ? raw('checked') : ''} ${can ? '' : raw('disabled')} aria-label="${L('Afvinken', 'Tick off')}: ${L(...s.t)}">`;
        const why = auto ? L('Automatisch afgevinkt: de controle is in orde', 'Ticked off automatically: the check passes') : !can ? L(`Alleen ${s.own} of de beheerder kan deze stap afvinken`, `Only ${s.own} or the administrator can tick off this step`) : '';
        return H`<li class="pstep ${s.done ? 'done' : ''} ${late(s) ? 'late' : ''}" data-s="${s.id}">
          <span class="ptick" data-tip="${why}">${box}</span>
          <div class="grow"><b>${L(...s.t)}</b>
            <span class="note">${s.own} · deadline ${A.fdate(s.dl)}${late(s) ? H` <span class="pill err">${L('te laat', 'overdue')}</span>` : ''}${rec.done ? L(` · afgevinkt door ${rec.wie} op ${td(rec.t)}`, ` · ticked off by ${rec.wie} on ${td(rec.t)}`) : auto ? L(' · automatisch afgevinkt', ' · ticked off automatically') : ''}</span>
            ${s.a ? chkH(s.a, s.ph > cx.on) : s.go ? H`<span class="pchk none">${linkH(s.go)}</span>` : ''}
            ${rec.note ? H`<span class="pnote">${tr(rec.note)}<span class="note"> · ${rec.nwie || rec.wie || ''}${rec.nt ? `, ${td(rec.nt)}` : ''}</span></span>` : ''}
          </div>
          ${can ? H`<button type="button" class="btn sm" data-act="pstep" data-s="${s.id}">${adm ? L('Bewerken', 'Edit') : L('Opmerking', 'Comment')}</button>` : ''}</li>`;
      };
      const strip = phases(v, cx).map(([l, d, , st, i]) => { const ss = cx.steps.filter(s => s.ph === i), dn = ss.filter(s => s.done).length; return H`<div class="${st}"><b>${l}</b>${d}<br><span class="pp">${L(`${dn} van ${ss.length} stappen klaar`, `${dn} of ${ss.length} steps done`)}</span></div>`; });
      const blocks = PH.map((p, i) => {
        const ss = cx.steps.filter(s => s.ph === i), dn = ss.filter(s => s.done).length, nl = ss.filter(late).length, key = `${cx.lead}:${i}`;
        const open = S.pOpen[key] != null ? S.pOpen[key] : i === cx.on || nl > 0;
        return H`<details class="pph ${i === cx.on ? 'cur' : ''}" data-ph="${key}" ${open ? raw('open') : ''}><summary><span class="pphn"><b>${L(...p)}</b> <span class="note">${rng(pd[i][0], pd[i][1])}</span></span><span class="pphs">${i === cx.on ? H`<span class="pill blue">${L('huidige fase', 'current phase')}</span>` : ''}${nl ? H`<span class="pill err">${L(`${nl} te laat`, `${nl} overdue`)}</span>` : ''}<span class="pill ${dn === ss.length ? 'ok' : ''}">${dn}/${ss.length}</span></span></summary><ul class="psteps">${ss.map(stepLi)}</ul></details>`;
      });
      // team
      const tm = cx.proc.team.map(p => ({ p, o: openFor(p, cx) })), withOpen = tm.filter(x => x.o.n && x.p.naam !== me.naam);
      const teamRows = tm.map(({ p, o }) => H`<tr><th class="tl">${p.naam}<br><span class="note">${p.mail}</span></th><td class="tl">${tr(p.rol)}</td><td class="tl">${(p.units || []).length ? p.units.filter(u => A.unit(u)).map(u => A.unit(u).naam).join(', ') : '–'}</td>
        <td class="tl">${o.n ? H`<span class="pill warn">${L(`${o.n} open`, `${o.n} open`)}</span><br><span class="note">${[...o.units.map(u => `${A.unit(u).naam} (${tr(A.STP[cx.st[u]][0]).toLowerCase()})`), ...o.steps.map(s => L(...s.t))].join(' · ')}</span>` : H`<span class="pill ok">${L('geen', 'none')}</span>`}</td>
        ${adm ? H`<td class="tl pacts"><button type="button" class="btn sm" data-act="prem" data-n="${p.naam}" ${o.n && p.naam !== me.naam ? '' : raw('disabled')} data-tip="${o.n ? '' : L('Geen open punten', 'No open items')}">${A.ico('mail')}${L('Herinnering', 'Reminder')}</button> <button type="button" class="btn sm" data-act="pted" data-n="${p.naam}">${L('Bewerken', 'Edit')}</button> <button type="button" class="btn sm" data-act="ptdel" data-n="${p.naam}" aria-label="${L(`${p.naam} uit het team halen`, `Remove ${p.naam} from the team`)}">${L('Verwijderen', 'Remove')}</button></td>` : ''}</tr>`);
      // overleggen
      const ms = meets(cx.proc);
      const meetRows = ms.map(m => {
        const w = m.wie || [], past = m.d < TODAY;
        return H`<tr class="${past ? 'past' : ''}"><td class="tl">${wday(m.d)} ${A.fdate(m.d)}${past ? H`<br><span class="note">${L('geweest', 'held')}</span>` : ''}</td><td>${m.t}</td><td>${m.dur} min</td><td class="tl ptop">${tr(m.top)}</td><td class="tl">${L(...(PH[+m.ph] || PH[0]))}</td>
          <td class="tl"><span data-tip="${w.join(', ')}" tabindex="0">${w.slice(0, 3).join(', ')}${w.length > 3 ? L(` en ${w.length - 3} anderen`, ` and ${w.length - 3} others`) : ''}</span></td>
          <td class="tl pnotes">${m.note ? tr(m.note) : H`<span class="muted">–</span>`}</td>
          <td class="tl pacts"><button type="button" class="btn sm" data-act="pmics" data-id="${m.id}" aria-label="${L(`${tr(m.top)} als agenda-item (.ics)`, `${tr(m.top)} as calendar item (.ics)`)}">${A.ico('cal')}.ics</button>${canNote(m) ? H` <button type="button" class="btn sm" data-act="pmnote" data-id="${m.id}">${L('Notities', 'Notes')}</button>` : ''}${adm ? H` <button type="button" class="btn sm" data-act="pmed" data-id="${m.id}">${L('Bewerken', 'Edit')}</button> <button type="button" class="btn sm" data-act="pmdel" data-id="${m.id}" aria-label="${L(`${tr(m.top)} verwijderen`, `Delete ${tr(m.top)}`)}">${L('Verwijderen', 'Delete')}</button>` : ''}</td></tr>`;
      });
      return H`<div class="vh"><div><h1>${h1}</h1><p>${sub}</p></div></div>
        ${A.uitleg(L('De fases en stappen van de ronde met eigenaar, deadline en afvinklijst, plus het team en de overleggen.', 'The phases and steps of the cycle with owner, deadline and checklist, plus the team and the meetings.'), L('Stappen met een automatische controle (actuals geladen, aansluiting met het grootboek, alles ingediend, geen fouten, datakwaliteit, alles goedgekeurd, versie definitief) worden live bijgewerkt en tellen als klaar zodra de controle in orde is; de link brengt je naar de plek waar je het oplost. Andere stappen vink je af; de beheerder kan alles afvinken, de eigenaar van een stap zijn eigen stap. Herinneringen maken een e-mailconcept dat je kopieert of in je e-mailprogramma opent; er wordt niets verstuurd. Overleggen download je als agenda-item (.ics).', 'Steps with an automatic check (actuals loaded, reconciliation with the ledger, everything submitted, no errors, data quality, everything approved, version final) update live and count as done once the check passes; the link takes you to where you fix it. Other steps you tick off; the administrator can tick off everything, the owner of a step their own step. Reminders create an email draft that you copy or open in your email program; nothing is sent. You can download meetings as calendar items (.ics).'))}
        <section class="card rcard"><h2 class="sr">${L('Ronde kiezen', 'Choose cycle')}</h2>${roundSw()}</section>
        ${A.pairSw()}
        <div class="phases ph6" aria-label="${L('Fases van de ronde', 'Phases of the cycle')}">${strip}</div>
        <section class="card" id="pr-steps"><div class="figbar"><div><h2>${L('Checklist per fase', 'Checklist by phase')}${info('pr.steps')}</h2><p class="sub">${L(`${nDone} van ${nAll} stappen klaar`, `${nDone} of ${nAll} steps done`)}${nLate ? L(` · ${nLate} te laat`, ` · ${nLate} overdue`) : ''} · ${L('✓ in orde · ! let op · – nog niet van toepassing', '✓ passed · ! attention · – not applicable yet')}</p></div></div>${blocks}</section>
        <section class="card" id="pr-team"><div class="figbar"><div><h2>Team${info('pr.team')}</h2><p class="sub">${L(`${tm.length} personen · ${withOpen.length} met open punten tot en met de huidige fase`, `${tm.length} people · ${withOpen.length} with open items up to the current phase`)}</p></div>${adm ? H`<div class="acts"><button type="button" class="btn" data-act="premall" ${withOpen.length ? '' : raw('disabled')}>${A.ico('mail')}${L('Herinnering aan iedereen met open punten', 'Remind everyone with open items')}</button><button type="button" class="btn" data-act="ptadd">${L('Persoon toevoegen', 'Add person')}</button></div>` : ''}</div>
          <div class="scroll"><table class="wrap ptm"><thead><tr><th class="tl">${L('Naam', 'Name')}</th><th class="tl">${L('Rol in het proces', 'Role in the process')}</th><th class="tl">${L('Onderdelen', 'Units')}</th><th class="tl">${L('Open punten', 'Open items')}</th>${adm ? H`<th class="tl">${L('Acties', 'Actions')}</th>` : ''}</tr></thead><tbody>${teamRows}</tbody></table></div>
          <p class="note" style="margin-top:8px">${L('Alle namen en e-mailadressen zijn fictief (…@example.com).', 'All names and email addresses are fictitious (…@example.com).')}</p></section>
        <section class="card" id="pr-meet"><div class="figbar"><div><h2>${L('Overleggen', 'Meetings')}${info('pr.meet')}</h2><p class="sub">${L(`${ms.length} overleggen · tijden in Nederlandse tijd`, `${ms.length} meetings · times in Amsterdam time`)}</p></div><div class="acts"><button type="button" class="btn" data-act="pmicsall" ${ms.length ? '' : raw('disabled')}>${A.ico('cal')}${L('Alle overleggen als agenda (.ics)', 'All meetings as calendar (.ics)')}</button>${adm ? H`<button type="button" class="btn" data-act="pmadd">${L('Overleg toevoegen', 'Add meeting')}</button>` : ''}</div></div>
          ${ms.length ? H`<div class="scroll"><table class="wrap pmt"><thead><tr><th class="tl">${L('Datum', 'Date')}</th><th>${L('Tijd', 'Time')}</th><th>${L('Duur', 'Duration')}</th><th class="tl">${L('Onderwerp', 'Topic')}</th><th class="tl">${L('Fase', 'Phase')}</th><th class="tl">${L('Deelnemers', 'Attendees')}</th><th class="tl">${L('Notities', 'Notes')}</th><th class="tl">${L('Acties', 'Actions')}</th></tr></thead><tbody>${meetRows}</tbody></table></div>` : H`<p class="muted">${L('Nog geen overleggen gepland.', 'No meetings scheduled yet.')}</p>`}</section>`;
    },
    after() { if (A.dlCap) A.dlCap(); }
  };

  /* ---------- scherm: checks ---------- */
  // Label bij een regelsleutel. Schepen: templatesleutel (HIRE, CAL …) → Engelse regelnaam; 'ov:CH' → "Charter hire · vast bedrag";
  // de W&V-regels van het grootboek (hire, othr, comm, voy en de opex-categorieën crewA, techA …) → de naam in de W&V.
  const PLV = { hire: 'Charterhuur', othr: 'Overige opbrengsten', comm: 'Commissies', voy: 'Reiskosten' };
  const lineName = (kind, k) => {
    if (kind === 'v') {
      const ov = /^ov:(\w+)$/.exec(k), r = A.VROW[ov ? ov[1] : k];
      if (r) return A.rl(r) + (ov ? ` · ${OVT()}` : '');
      if (PLV[k]) return tr(PLV[k]);
      const cat = /^(\w+)A$/.exec(k);
      return cat && A.OPXL[cat[1]] ? tr(A.OPXL[cat[1]]) : k;
    }
    const r = ({ cc: A.GROWS, afs: A.AFROWS, oa: A.OAROWS }[kind] || A.TROWS).find(x => x.k === k);
    return tr(r ? r.l : k);
  };
  // Object van een grootboekregel: schip, kostenplaats ("S20 · 0400 ICT"), schip bij de afschrijving, naam van een overig activum
  const objName = (x, ver) => {
    if (x.kind === 'v' || x.kind === 'afs') return (A.ves(x.o) || {}).naam || x.o;
    if (x.kind === 'cc') return tr(B.ccName(x.o, 1));
    if (x.kind === 'oa') { const a = ((B.data[ver] || {}).oa || {})[x.o] || A.listMeta('oa', x.o); return a ? tr(a.naam) : x.o; }
    return tr('Overige posten');
  };
  // Aantal vergeleken cellen per maand (zelfde indeling als B.ledger: schepen in de vloot met W&V en afschrijving,
  // kostenplaatsen van de entiteiten, overige posten en overige activa)
  const cellsIn = (ver, m) => VES.reduce((s, x) => s + (B.calcV(ver, x.id).inF[m] ? B.GBK.v.length + B.GBK.afs.length : 0), 0) + CC.length * B.GBK.cc.length + B.GBK.top.length + B.oas(ver).length * B.GBK.oa.length;
  // Naar het scherm van een controlepunt (A.goFix); eerst naar de juiste versie als het in de andere versie van de ronde speelt
  ACT.pfix = el => {
    let x = null;
    try { x = JSON.parse(el.dataset.fix || 'null'); } catch (e) { x = null; }
    if (!x) return;
    if (x.ver && x.ver !== S.ver && B.ver(x.ver)) A.setVer(x.ver);
    A.goFix(x);
  };
  ACT.pgoreg = () => { S.bt = 'regels'; A.go('beheer'); };
  ACT.preload = () => {
    if (!isAdmin()) return;
    if (B.LEDGER.synced) { A.toast(L('De actuals sluiten al aan op het grootboek', 'The actuals already reconcile with the ledger')); return; }
    const before = A.ledgerDiffs(B.ACTSRC), n = B.reloadAct();
    ST.PROC.$act = { t: A.nowStr(), wie: A.U().naam, n };
    A.logEvt({ obj: 'Actuals', regel: 'Actuals opnieuw geladen', van: String(before.rows.length), naar: '0', note: `${n} nagekomen boekingen uit Power BI verwerkt`, soort: 'Beheer', ver: B.ACTSRC });
    A.changed();
    A.toast(L(`${n} nagekomen boekingen geladen; de actuals sluiten aan op het grootboek`, `${n} late postings loaded; the actuals reconcile with the ledger`));
  };
  // Knop naar het scherm van een controlepunt: alleen de velden die A.goFix nodig heeft (H ontsnapt de JSON in het attribuut)
  const fixBtn = (x, cls, label) => { const f = {}; ['go', 'vid', 'cc', 'dk', 'oa', 'ver'].forEach(k => { if (x[k] != null && x[k] !== '') f[k] = x[k]; }); return H`<button type="button" class="${cls}" data-act="pfix" data-fix="${JSON.stringify(f)}" aria-label="${L('Naar het scherm', 'Go to the screen')}: ${x.t}">${label}</button>`; };
  // Soorten controlepunten (fouten en waarschuwingen buiten de datakwaliteit). kind komt van de kern ('dagen', 'dok', 'afs');
  // punten zonder kind (hire per day, toelichting, kosten per dag of FTE) herkennen we aan de tekst in beide talen.
  const CKC = [
    { id: 'dagen', t: ['Dagen tellen niet op', 'Days do not add up'], d: ['OPEX days (operational plus non-operational days) moeten per maand gelijk zijn aan Calendar days. De maand staat op de Schepen-pagina rood; dokdagen uit Dokkingen tellen mee. Indienen kan pas als de dagen kloppen.', 'OPEX days (operational plus non-operational days) must equal calendar days in every month. The month is red on the Vessels page; drydock days from Drydockings count too. You can only submit once the days add up.'], f: x => x.kind === 'dagen' },
    { id: 'hire', t: ['Hire per day ontbreekt', 'Hire per day missing'], d: ['Employed days zonder hire per day (en zonder vast bedrag voor charter hire) geven geen omzet.', 'Employed days without a hire per day (and without a fixed amount for charter hire) produce no revenue.'], f: x => x.kind === 'hire' || /hire per day (ontbreekt|missing)/i.test(x.t) },
    { id: 'toel', t: ['Toelichting ontbreekt', 'Explanation missing'], d: ['Een materiële afwijking op het trading result van een schip of de G&A van een kostenplaats heeft een toelichting nodig (drempels onder Beheer › Regels).', 'A material variance on a vessel’s trading result or a cost centre’s G&A needs an explanation (thresholds under Admin › Rules).'], f: x => x.kind === 'toel' || /toelichting ontbreekt|explanation missing/i.test(x.t) },
    { id: 'kost', t: ['Kosten per dag of per FTE hoger', 'Costs per day or per FTE higher'], d: ['Operating expenses per day of G&A per FTE ligt meer dan de waarschuwingsdrempel boven de vergelijking. Dit blokkeert niet.', 'Operating expenses per day or G&A per FTE is above the comparison by more than the warning threshold. This does not block.'], f: x => x.kind === 'opex' || /operating expenses per (dag|day)|G&A per FTE/i.test(x.t) },
    { id: 'dok', t: ['Dokkingen', 'Drydockings'], f: x => x.kind === 'dok' },
    { id: 'afs', t: ['Afschrijvingen & activa', 'Depreciation & assets'], f: x => x.kind === 'afs' },
    { id: 'bal', t: ['Balans & kasstroom', 'Balance sheet & cash flow'], d: ['Controles op de balans, de verkopen, het werkkapitaal en de liquiditeit. Een melding (zoals een niet verklaard kasverschil in de actuals) blokkeert niet.', 'Checks on the balance sheet, the sales, working capital and liquidity. A notice (such as an unexplained cash difference in the actuals) does not block.'], f: x => x.kind === 'bal' },
    { id: 'rest', t: ['Overige punten', 'Other items'], f: () => true }
  ];
  const ckCat = x => CKC.find(c => c.f(x));
  if (!S.ckF) S.ckF = {};
  if (!S.ckAll) S.ckAll = {};
  CHGH.ckf = el => { S.ckF = { ...S.ckF, [el.dataset.k]: el.value }; A.render(true); };
  ACT.ckclr = () => { S.ckF = {}; A.render(true); };
  ACT.ckall = el => { S.ckAll[el.dataset.c] = 1; A.render(true); };
  // Vanuit de tabel per onderdeel: de lijst filteren op dat onderdeel en die soort
  ACT.ckfset = el => { S.ckF = { u: el.dataset.u || '', c: el.dataset.c || '' }; A.render(true); const t = document.getElementById('ck-list'); if (t) { t.scrollIntoView({ block: 'start' }); const f = t.querySelector('select'); if (f) f.focus({ preventScroll: true }); } };
  V.checks = {
    render() {
      const v = B.ver(S.ver), plan = !!v && v.kind !== 'ac', adm = isAdmin(), info = k => A.info(k);
      const lv = plan && v.kind === 'fc' && B.amOf(v.id) >= 0 ? v.id : B.ACTSRC, cx = plan ? ctxOf(v) : null;
      const thr = A.recThr(), ld = A.ledgerDiffs(lv), am = B.amOf(lv), sp = A.stamp(), ra = actStamp(), syn = B.LEDGER.synced;
      const per = [...Array(Math.max(0, am + 1)).keys()].map(m => ({ m, n: cellsIn(lv, m), big: 0, small: 0, sb: 0, ss: 0 }));
      A.UNITS.forEach(u => B.ledger(u.id, lv).rows.forEach(x => { const p = per[x.m]; if (!p) return; if (Math.abs(x.d) >= thr) { p.big++; p.sb += x.d; } else { p.small++; p.ss += x.d; } }));
      const uix = id => A.UNITS.findIndex(u => u.id === id);
      const rows = ld.rows.slice().sort((a, b) => uix(a.u) - uix(b.u) || a.m - b.m);
      const nRec = rows.length;
      const recRows = rows.map(x => H`<tr><th scope="row" class="tl">${A.unit(x.u).naam}</th><td class="tl">${objName(x, lv)}</td><td class="tl">${lineName(x.kind, x.k)}</td><td class="tl">${MND[x.m]}</td><td>${F.n(x.tool)}</td><td>${F.n(x.gb)}</td><td><b>${F.dn(x.d)}</b></td><td class="tl pnotes">${tr(x.note) || '–'}</td></tr>`);
      const perRows = per.map(p => H`<tr><th scope="row" class="tl">${A.MLONG[I.lang][p.m]}</th><td>${F.n(p.n)}</td><td>${p.big ? H`<b>${p.big}</b>` : '0'}</td><td>${p.small}</td><td>${p.big ? F.dn(p.sb) : '0'}</td><td class="muted">${p.small ? F.dn(p.ss) : '0'}</td></tr>`);
      const tot = per.reduce((a, p) => ({ n: a.n + p.n, big: a.big + p.big, small: a.small + p.small, sb: a.sb + p.sb, ss: a.ss + p.ss }), { n: 0, big: 0, small: 0, sb: 0, ss: 0 });
      const fr = (l, val, n) => H`<div><dt>${l}</dt><dd class="num">${val}</dd><dd class="note">${n}</dd></div>`;
      const recSec = H`<section class="card" id="ck-rec"><div class="figbar"><div><h2>${L('Aansluiting actuals met het grootboek (Power BI)', 'Reconciliation of actuals with the ledger (Power BI)')}${info('ck.rec')} ${nRec ? H`<span class="pill warn">${L('Wijkt af', 'Differs')}</span>` : H`<span class="pill ok">${L('Sluit aan', 'Reconciles')}</span>`}</h2><p class="sub">${plan && !cx.fc ? L(`${v.naam} heeft geen actuals; dit gaat over de actualbron. `, `${v.naam} has no actuals; this covers the actuals source. `) : ''}${L(`${B.vn(lv)} · jan t/m ${A.MLONG.nl[am] || '–'} · per onderdeel, object, W&V-regel en maand`, `${B.vn(lv)} · Jan to ${A.MLONG.en[am] || '–'} · by unit, object, P&L line and month`)}</p></div>
          ${adm ? H`<div class="acts"><button type="button" class="btn ${syn ? '' : 'pri'}" data-act="preload" ${syn ? raw('aria-disabled="true"') : ''} data-tip="${syn ? L('De actuals zijn al opnieuw geladen en sluiten aan', 'The actuals have already been reloaded and reconcile') : L('Laadt de nagekomen boekingen in de bron en in alle open forecasts', 'Loads the late postings into the source and all open forecasts')}">${A.ico('download')}${L('Actuals opnieuw laden uit Power BI', 'Reload actuals from Power BI')}</button></div>` : ''}</div>
        <dl class="frl">${fr(L('Actuals geladen', 'Actuals loaded'), td(ra ? ra.t : sp.act), ra ? L(`opnieuw geladen door ${ra.wie}`, `reloaded by ${ra.wie}`) : L('jan t/m mrt, in de ronde', 'Jan to Mar, in the cycle'))}${fr(L('Power BI-model ververst', 'Power BI model refreshed'), td(sp.pbi), L('grootboek met de actuals per maand', 'ledger with the monthly actuals'))}${fr(L('Vergeleken', 'Compared'), `${F.n(ld.n)} ${L('cellen', 'cells')}`, L('onderdeel × object × regel × maand', 'unit × object × line × month'))}${fr(L('Drempel', 'Threshold'), `${F.n(thr)} USD`, adm ? H`<a href="#beheer" data-act="pgoreg">${L('instellen onder Beheer › Regels', 'set under Admin › Rules')}</a>` : L('kleinere verschillen tellen niet mee', 'smaller differences are ignored'))}</dl>
        ${nRec ? H`<p class="pbox warn"><span class="pi" aria-hidden="true">!</span><span>${L(`${nRec} ${nRec === 1 ? 'verschil' : 'verschillen'} boven ${F.n(thr)} USD: boekingen die na het laden van de actuals in Power BI zijn bijgekomen.`, `${nRec} ${nRec === 1 ? 'difference' : 'differences'} above ${F.n(thr)} USD: postings added in Power BI after the actuals were loaded.`)} ${adm ? L('Laad de actuals opnieuw om ze over te nemen.', 'Reload the actuals to take them over.') : L('De beheerder laadt de actuals opnieuw.', 'The administrator reloads the actuals.')}</span></p>` : H`<p class="pbox ok"><span class="pi" aria-hidden="true">✓</span><span>${L('Sluit aan: de actuals in de ronde zijn gelijk aan het grootboek.', 'Reconciles: the actuals in the cycle equal the ledger.')}${ld.small ? L(` ${ld.small} kleine ${ld.small === 1 ? 'verschil' : 'verschillen'} onder ${F.n(thr)} USD ${ld.small === 1 ? 'is' : 'zijn'} genegeerd.`, ` ${ld.small} small ${ld.small === 1 ? 'difference' : 'differences'} below ${F.n(thr)} USD ${ld.small === 1 ? 'was' : 'were'} ignored.`) : ''}</span></p>`}
        ${nRec ? H`<div class="scroll"><table class="wrap ckt"><thead><tr><th class="tl">${L('Onderdeel', 'Unit')}</th><th class="tl">Object</th><th class="tl">${L('W&V-regel', 'P&L line')}</th><th class="tl">${L('Maand', 'Month')}</th><th>${L('In de ronde', 'In the cycle')}</th><th>${L('Grootboek', 'Ledger')}</th><th>Δ</th><th class="tl">${L('Nagekomen boeking', 'Late posting')}</th></tr></thead><tbody>${recRows}</tbody></table></div>` : ''}
        <h3 class="ckh">${L('Per maand', 'By month')}${info('ck.month')}</h3>
        <div class="scroll"><table class="ckm"><thead><tr><th class="tl">${L('Maand', 'Month')}</th><th>${L('Vergeleken cellen', 'Cells compared')}</th><th>${L(`Verschillen ≥ ${F.n(thr)}`, `Differences ≥ ${F.n(thr)}`)}</th><th>${L('Kleiner (genegeerd)', 'Smaller (ignored)')}</th><th>${L('Σ Δ boven drempel', 'Σ Δ above threshold')}</th><th>${L('Σ Δ genegeerd', 'Σ Δ ignored')}</th></tr></thead><tbody>${perRows}<tr class="tot"><th scope="row" class="tl">${L('Totaal', 'Total')}</th><td>${F.n(tot.n)}</td><td>${tot.big}</td><td>${tot.small}</td><td>${F.dn(tot.sb)}</td><td>${F.dn(tot.ss)}</td></tr></tbody></table></div>
        <p class="note" style="margin-top:8px">${L(`Verschillen kleiner dan ${F.n(thr)} USD worden genegeerd. Bedragen in USD; Δ = grootboek − ronde. Schepen worden per W&V-regel vergeleken, de opex per categorie.`, `Differences smaller than ${F.n(thr)} USD are ignored. Amounts in USD; Δ = ledger − cycle. Vessels are compared per P&L line, opex per category.`)}</p></section>`;
      if (!plan) {
        return H`<div class="vh"><div><h1>${nRec ? L(`${nRec} verschillen tussen de actuals en het grootboek`, `${nRec} differences between the actuals and the ledger`) : L('De actuals sluiten aan op het grootboek', 'The actuals reconcile with the ledger')}</h1><p>${L(`${v.naam} heeft geen ronde; datakwaliteit en controles horen bij een forecast- of budgetronde.`, `${v.naam} has no cycle; data quality and checks belong to a forecast or budget cycle.`)}</p></div></div>
          ${A.uitleg(L('Aansluiting van de actuals met het grootboek. Kies een ronde voor datakwaliteit en controles per onderdeel.', 'Reconciliation of the actuals with the ledger. Choose a cycle for data quality and checks per unit.'))}
          ${recSec}<section class="card"><h2>${L('Rondes', 'Cycles')}</h2>${roundSw()}</section>`;
      }
      // datakwaliteit
      const KIND = [['leeg', L('Budget of forecast leeg', 'Budget or forecast empty'), L('Een regel is leeg terwijl de referentie hem wel heeft, of een nieuwe dokregel of een nieuw activum is nog niet ingevuld.', 'A line is empty while the reference has it, or a new drydock line or asset has not been filled in yet.')], ['fte', L('Salarissen en FTE passen niet bij elkaar, of inhuur', 'Salaries and FTE do not match, or contractors'), L('FTE, inhuur en salarissen moeten samen kloppen.', 'FTE, contractors and salaries must add up.')], ['', L('Overige signalen', 'Other signals'), '']];
      const lvP = x => (x.lv === 'err' ? H`<span class="pill err">${L('blokkeert indienen', 'blocks submitting')}</span>` : H`<span class="pill warn">${L('waarschuwing', 'warning')}</span>`);
      const dqGroups = KIND.map(([k, t, d]) => { const xs = cx.dq.filter(x => (k ? x.kind === k : x.kind !== 'leeg' && x.kind !== 'fte')); return xs.length ? H`<h3 class="ckh">${t} <span class="pill">${xs.length}</span></h3>${d ? H`<p class="note" style="margin:0 0 6px">${d}</p>` : ''}<ul class="tasks ckl">${xs.map(x => H`<li><span class="ic ${x.lv === 'err' ? 'err' : 'warn'}" aria-hidden="true">!</span><div class="grow"><b>${A.unit(x.uid).naam}</b> ${lvP(x)}<span class="note">${x.t}</span></div>${fixBtn(x, 'btn sm', L('Naar het scherm', 'Go to screen'))}</li>`)}</ul>` : ''; });
      const vers = cx.ids.map(x => B.vn(x)).join(L(' en ', ' and '));
      const dqSec = H`<section class="card" id="ck-dq"><div class="figbar"><div><h2>${L('Datakwaliteit', 'Data quality')}${info('ck.dq')} ${cx.dq.length ? H`<span class="pill warn">${cx.dq.length} ${cx.dq.length === 1 ? L('signaal', 'signal') : L('signalen', 'signals')}</span>` : H`<span class="pill ok">${L('In orde', 'OK')}</span>`}</h2><p class="sub">${L(`Alle onderdelen van de ronde · ${vers}`, `All units of the cycle · ${vers}`)}</p></div></div>
        ${cx.dq.length ? dqGroups : H`<p class="pbox ok"><span class="pi" aria-hidden="true">✓</span><span>${L('Geen signalen: geen lege regels en FTE, inhuur en salarissen passen bij elkaar.', 'No signals: no empty lines, and FTE, contractors and salaries match.')}</span></p>`}</section>`;
      // controles per onderdeel (zonder datakwaliteit), ingedeeld in soorten; lijsten filterbaar op onderdeel, soort en zoektekst
      const ckx = cx.all.filter(x => !isDQ(x)).map(x => ({ ...x, c: ckCat(x) }));
      const per2 = cx.ru.map(u => ({ u, e: ckx.filter(x => x.uid === u.id && x.lv === 'err'), w: ckx.filter(x => x.uid === u.id && x.lv === 'warn') }));
      const ne = per2.reduce((s, x) => s + x.e.length, 0), nw = per2.reduce((s, x) => s + x.w.length, 0), nu = per2.filter(x => x.e.length || x.w.length).length;
      const cf = S.ckF, q = plain(cf.q || '').trim(), fOn = !!(cf.u || cf.c || q);
      const hay = x => plain([A.unit(x.uid).naam, x.vid || '', x.vid && A.ves(x.vid) ? A.ves(x.vid).naam : '', x.cc ? B.ccName(x.cc) : '', x.t].join(' '));
      const shown = ckx.filter(x => (!cf.u || x.uid === cf.u) && (!cf.c || x.c.id === cf.c) && (!q || q.split(/\s+/).every(w => hay(x).includes(w))));
      // schepen in de vloot van de ronde (voor "dagen tellen op bij … schepen")
      const nVes = cx.ru.filter(u => A.isBiz(u.id)).reduce((s, u) => s + VES.filter(x => x.biz === u.id && B.data[cx.lead].fleet[x.id]).length, 0);
      const nDays = new Set(ckx.filter(x => x.c.id === 'dagen').map(x => `${x.ver || ''}:${x.vid}`)).size;
      const catPills = xs => CKC.filter(c => xs.some(x => x.c.id === c.id)).map(c => { const n = xs.filter(x => x.c.id === c.id).length, err = xs.some(x => x.c.id === c.id && x.lv === 'err'); return H`<button type="button" class="ckcat ${err ? 'err' : 'warn'}" data-act="ckfset" data-u="${xs[0].uid}" data-c="${c.id}" aria-label="${L(`${n} × ${L(...c.t).toLowerCase()} tonen`, `Show ${n} × ${L(...c.t).toLowerCase()}`)}"><b>${n}</b> ${L(...c.t)}</button>`; });
      const objOf = x => (x.vid && A.ves(x.vid) ? `${x.vid} ${A.ves(x.vid).naam}` : x.cc ? B.ccName(x.cc) : '');
      const gapChips = x => { if (x.c.id !== 'dagen' || !x.vid || !A.ves(x.vid)) return ''; const ver = x.ver || cx.lead, gs = A.vGaps(B.calcV(ver, x.vid), ver); return gs.length ? H`<span class="ckgaps">${gs.map(g => H`<span class="ckgap">${MND[g.m]} ${g.g > 0 ? '+' : '−'}${F.n(Math.abs(g.g))} ${L(Math.abs(g.g) === 1 ? 'dag' : 'dagen', Math.abs(g.g) === 1 ? 'day' : 'days')}</span>`)}</span>` : ''; };
      const itemLi = x => H`<li><span class="ic ${x.lv === 'err' ? 'err' : x.info ? 'blue' : 'warn'}" aria-hidden="true">${x.info ? 'i' : '!'}</span><div class="grow"><b>${A.unit(x.uid).naam}${objOf(x) ? ` · ${objOf(x)}` : ''}</b> ${x.lv === 'err' ? H`<span class="pill err">${L('blokkeert indienen', 'blocks submitting')}</span>` : x.info ? H`<span class="pill blue">${L('melding', 'notice')}</span>` : H`<span class="pill warn">${L('waarschuwing', 'warning')}</span>`}${gapChips(x)}<span class="note">${x.t}</span></div>${fixBtn(x, 'btn sm', x.vid && x.go === 'schepen' ? L('Naar het schip', 'Go to the vessel') : L('Naar het scherm', 'Go to screen'))}</li>`;
      const LIM = 8;
      const catBlocks = CKC.map(c => {
        const xs = shown.filter(x => x.c.id === c.id), all0 = ckx.filter(x => x.c.id === c.id);
        if (c.id === 'dagen' && !all0.length && !fOn && nVes) return H`<h3 class="ckh">${L(...c.t)} <span class="pill ok">0</span></h3><p class="pbox ok"><span class="pi" aria-hidden="true">✓</span><span>${L(`De dagen tellen op bij alle ${nVes} schepen in de vloot: OPEX days = Calendar days in elke open maand.`, `The days add up for all ${nVes} vessels in the fleet: OPEX days = calendar days in every open month.`)}</span></p>`;
        if (!xs.length) return '';
        const more = !fOn && !S.ckAll[c.id] && xs.length > LIM;
        return H`<h3 class="ckh">${L(...c.t)} <span class="pill ${xs.some(x => x.lv === 'err') ? 'err' : 'warn'}">${xs.length}</span></h3>${c.d ? H`<p class="note" style="margin:0 0 6px">${L(...c.d)}${c.id === 'dagen' && nVes ? L(` ${nDays} van ${nVes} schepen in de vloot.`, ` ${nDays} of ${nVes} vessels in the fleet.`) : ''}</p>` : ''}<ul class="tasks ckl">${(more ? xs.slice(0, LIM) : xs).map(itemLi)}</ul>${more ? H`<button type="button" class="btn sm ckmore" data-act="ckall" data-c="${c.id}">${L(`Alle ${xs.length} tonen`, `Show all ${xs.length}`)}</button>` : ''}`;
      });
      const cats = CKC.filter(c => ckx.some(x => x.c.id === c.id));
      const fsel = (k, l, opts) => H`<label class="note">${l} <select data-chg="ckf" data-k="${k}" data-m="ckf"><option value="">${L('Alle', 'All')}</option>${opts.map(([v, t]) => H`<option value="${v}" ${cf[k] === v ? raw('selected') : ''}>${t}</option>`)}</select></label>`;
      const unitSec = H`<section class="card" id="ck-unit"><div class="figbar"><div><h2>${L('Controles per onderdeel', 'Checks by unit')}${info('ck.unit')}</h2><p class="sub">${L(`${ne} ${ne === 1 ? 'fout' : 'fouten'} en ${nw} ${nw === 1 ? 'waarschuwing' : 'waarschuwingen'} bij ${nu} van ${cx.ru.length} onderdelen · fouten blokkeren het indienen`, `${ne} ${ne === 1 ? 'error' : 'errors'} and ${nw} ${nw === 1 ? 'warning' : 'warnings'} in ${nu} of ${cx.ru.length} units · errors block submitting`)}</p></div></div>
        <div class="scroll"><table class="wrap cku"><thead><tr><th class="tl">${L('Onderdeel', 'Unit')}</th><th class="tl">Status</th><th>${L('Fouten', 'Errors')}</th><th>${L('Waarsch.', 'Warnings')}</th><th class="tl">${L('Soort punten', 'Type of items')}</th></tr></thead><tbody>${per2.map(({ u, e, w }) => H`<tr class="${cf.u === u.id ? 'sel' : ''}"><th scope="row" class="tl">${u.naam}<br><span class="note">${u.wie}${A.isBiz(u.id) ? L(` · ${VES.filter(x => x.biz === u.id && B.data[cx.lead].fleet[x.id]).length} schepen`, ` · ${VES.filter(x => x.biz === u.id && B.data[cx.lead].fleet[x.id]).length} vessels`) : ''}</span></th><td class="tl">${A.pill(cx.st[u.id])}</td><td>${e.length ? H`<span class="pill err">${e.length}</span>` : '0'}</td><td>${w.length ? H`<span class="pill warn">${w.length}</span>` : '0'}</td>
          <td class="tl">${e.length + w.length ? H`<span class="ckcats">${catPills([...e, ...w])}</span>` : H`<span class="pill ok">${L('In orde', 'OK')}</span>`}</td></tr>`)}</tbody></table></div>
        <div id="ck-list">${ckx.length || fOn ? H`<div class="selrow ckf">${fsel('u', L('Onderdeel', 'Unit'), cx.ru.filter(u => ckx.some(x => x.uid === u.id)).map(u => [u.id, u.naam]))}${fsel('c', L('Soort', 'Type'), cats.map(c => [c.id, `${L(...c.t)} (${ckx.filter(x => x.c.id === c.id).length})`]))}<label class="note">${L('Zoeken', 'Search')} <input type="text" data-chg="ckf" data-k="q" data-m="ckf" value="${cf.q || ''}" placeholder="${L('Bijv. Pijlstaart of toelichting', 'E.g. Pijlstaart or explanation')}" aria-label="${L('Zoeken in de controlepunten', 'Search the check items')}"></label>${fOn ? H`<button type="button" class="btn sm" data-act="ckclr">${L('Filters wissen', 'Clear filters')}</button>` : ''}</div>
          ${fOn ? H`<p class="note">${L(`${shown.length} van ${ckx.length} punten met deze filters`, `${shown.length} of ${ckx.length} items with these filters`)}</p>` : ''}` : ''}
          ${catBlocks}${fOn && !shown.length ? H`<p class="muted">${L('Geen punten met deze filters.', 'No items with these filters.')}</p>` : ''}</div></section>`;
      // Excel-uploads (ST.XL.hist van excel.js)
      const xh = cx.xl.slice().sort((a, b) => A.tkey(b.t) - A.tkey(a.t)).slice(0, 10);
      const xlSec = H`<section class="card" id="ck-xl"><div class="figbar"><div><h2>${L('Excel-uploads', 'Excel uploads')}${info('ck.xl')}</h2><p class="sub">${xh.length ? L(`De laatste ${xh.length} van ${cx.xl.length} uploads in deze ronde, met de aansluiting`, `The latest ${xh.length} of ${cx.xl.length} uploads in this cycle, with the reconciliation`) : L('Uploads per onderdeel met hun aansluiting', 'Uploads per unit with their reconciliation')}</p></div></div>
        ${xh.length ? H`<div class="scroll"><table class="wrap ckx"><thead><tr><th class="tl">${L('Tijd', 'Time')}</th><th class="tl">${L('Wie', 'Who')}</th><th class="tl">${L('Onderdeel', 'Unit')}</th><th class="tl">${L('Versie', 'Version')}</th><th class="tl">${L('Bestand', 'File')}</th><th>${L('Overgenomen', 'Taken over')}</th><th>${L('Conflicten', 'Conflicts')}</th><th>${L('Genegeerd', 'Ignored')}</th><th>${L('Afgewezen', 'Rejected')}</th><th class="tl">${L('Aansluiting', 'Reconciliation')}</th></tr></thead><tbody>${xh.map(h => { const r = recInfo(h.rec); return H`<tr><td class="tl">${td(h.t)}</td><td class="tl">${h.wie || '–'}</td><td class="tl">${A.unit(h.unit) ? A.unit(h.unit).naam : h.unit || '–'}</td><td class="tl">${B.ver(h.ver) ? B.vn(h.ver) : '–'}</td><td class="tl pfile">${h.file || '–'}</td><td>${cnt(h.n)}</td><td>${cnt(h.conf)}${h.confExcel != null ? H`<br><span class="note">${L(`${cnt(h.confExcel)} uit Excel`, `${cnt(h.confExcel)} from Excel`)}</span>` : ''}</td><td>${cnt(h.ign)}</td><td>${cnt(h.rej)}</td><td class="tl"><span class="pill ${r.ok === true ? 'ok' : r.ok === false ? 'warn' : ''}">${r.t}</span></td></tr>`; })}</tbody></table></div>` : H`<p class="muted">${L('Nog geen Excel-uploads in deze ronde. Invullers kunnen per onderdeel een Excel-bestand downloaden en weer uploaden op de invoerschermen; elke upload verschijnt hier met de aansluiting.', 'No Excel uploads in this cycle yet. Contributors can download and upload an Excel file per unit on the input screens; each upload appears here with its reconciliation.')}</p>`}</section>`;
      const nIss = (cx.fc ? nRec : 0) + cx.dq.length + ne;
      const rT = cx.fc ? L(`${nRec} ${nRec === 1 ? 'verschil' : 'verschillen'} met het grootboek, `, `${nRec} ${nRec === 1 ? 'difference' : 'differences'} with the ledger, `) : '';
      const h1 = nIss ? L(`${nIss} ${nIss === 1 ? 'punt' : 'punten'} om na te lopen: ${rT}${cx.dq.length} ${cx.dq.length === 1 ? 'signaal' : 'signalen'} over datakwaliteit, ${ne} ${ne === 1 ? 'fout' : 'fouten'}`, `${nIss} ${nIss === 1 ? 'item' : 'items'} to review: ${rT}${cx.dq.length} data-quality ${cx.dq.length === 1 ? 'signal' : 'signals'}, ${ne} ${ne === 1 ? 'error' : 'errors'}`) : L('Alle checks zijn in orde', 'All checks pass');
      return H`<div class="vh"><div><h1>${h1}</h1><p>${L(`Ronde ${roundName(v.id)} · stand 14 april 2027 · Power BI ververst ${td(sp.pbi)}`, `Cycle ${roundName(v.id)} · as of 14 April 2027 · Power BI refreshed ${td(sp.pbi)}`)}</p></div></div>
        ${A.uitleg(L('Aansluiting van de actuals met het grootboek, signalen over de datakwaliteit, de controles per onderdeel en de Excel-uploads van de ronde.', 'Reconciliation of the actuals with the ledger, data-quality signals, the checks per unit and the Excel uploads of the cycle.'), L('De aansluiting vergelijkt elke actualcel in de ronde met het Power BI-model; verschillen onder de drempel tellen niet mee. Datakwaliteit vangt invoer die technisch klopt maar waarschijnlijk niet juist is. Elk punt heeft een knop naar het invoerscherm, in de juiste versie van de ronde.', 'The reconciliation compares every actual cell in the cycle with the Power BI model; differences below the threshold are ignored. Data quality catches input that is technically valid but probably wrong. Every item has a button to the input screen, in the right version of the cycle.'))}
        ${A.pairSw()}
        <nav class="cknav" aria-label="${L('Delen van deze pagina', 'Parts of this page')}">${[['ck-rec', L('Aansluiting', 'Reconciliation'), nRec, nRec ? 'warn' : 'ok'], ['ck-dq', L('Datakwaliteit', 'Data quality'), cx.dq.length, cx.dq.length ? 'warn' : 'ok'], ['ck-unit', L('Controles per onderdeel', 'Checks by unit'), ne + nw, ne ? 'err' : nw ? 'warn' : 'ok'], ['ck-xl', L('Excel-uploads', 'Excel uploads'), cx.xl.length, '']].map(([id, l, n, c]) => H`<button type="button" class="btn sm" data-act="pscroll" data-id="${id}">${l} <span class="pill ${c}">${n}</span></button>`)}</nav>
        ${recSec}${dqSec}${unitSec}${xlSec}`;
    }
  };

  /* ---------- scherm: status & verschillen ---------- */
  if (!S.sx) S.sx = {};
  if (!S.sxg) S.sxg = {};
  const ADD = { USD: 1, dagen: 1 }; // jaartotaal = som (een stand, r.st: december); anders het gemiddelde van de maanden met een waarde
  const yearOf = (r, arr) => { if (!arr) return null; if (r.st) return +arr[11] || 0; if (ADD[r.u]) return arr.reduce((s, x) => s + (+x || 0), 0); const xs = arr.filter(x => +x); return xs.length ? xs.reduce((s, x) => s + +x, 0) / xs.length : 0; };
  // Tekstregels van A.snap.diff (txt: 1): dokregel of activum toegevoegd of verwijderd, andere soort dokking; old/nu zijn opgeslagen tekst
  const txtV = s => { if (s == null || s === '' || s === '–') return '–'; const t = objT(s); return t !== String(s) ? t : trn(String(s)); };
  const snapLbl = s => (s.kind === 'nu' ? L('Nu (huidige invoer)', 'Now (current input)') : `${A.snapKind(s.kind)} · ${td(s.t)} · ${s.wie}`);
  // Aantallen in een verschil: tekstregels apart van de cellen, de cellen per regel (sleutel), vaste bedragen (ov) en schepen
  const cntOf = d => { const t = d.filter(x => x.txt), c = d.filter(x => !x.txt); return { txt: t.length, cells: c.length, lines: new Set(c.map(x => x.key)).size, ov: c.filter(x => x.ov).length, ves: new Set(d.filter(x => x.kind === 'v').map(x => x.sid)).size, regels: [...new Set(t.map(x => x.regel))] }; };
  const nCel = n => L(`${n} ${n === 1 ? 'cel' : 'cellen'}`, `${n} ${n === 1 ? 'cell' : 'cells'}`);
  const nTxt = n => L(`${n} ${n === 1 ? 'tekstregel' : 'tekstregels'}`, `${n} ${n === 1 ? 'text line' : 'text lines'}`);
  const nOv = n => L(`${n} ${n === 1 ? 'vast bedrag' : 'vaste bedragen'}`, `${n} ${n === 1 ? 'fixed amount' : 'fixed amounts'}`);
  const nLines = n => L(`${n} ${n === 1 ? 'regel' : 'regels'}`, `${n} ${n === 1 ? 'line' : 'lines'}`);
  // Zelfstandig naamwoord voor de objecten waarover een verschil gaat (groepen in de tabel)
  const NOUN = { v: ['schip', 'schepen', 'vessel', 'vessels'], afs: ['schip', 'schepen', 'vessel', 'vessels'], cc: ['kostenplaats', 'kostenplaatsen', 'cost centre', 'cost centres'], dk: ['dokregel', 'dokregels', 'drydock line', 'drydock lines'], oa: ['activum', 'activa', 'asset', 'assets'], dset: ['soort dokking', 'soorten dokking', 'drydock type', 'drydock types'], bal: ['regel', 'regels', 'line', 'lines'], sale: ['verkoop', 'verkopen', 'sale', 'sales'] };
  const nObj = (kind, n) => { const w = NOUN[kind] || ['object', 'objecten', 'item', 'items']; return L(`${n} ${n === 1 ? w[0] : w[1]}`, `${n} ${n === 1 ? w[2] : w[3]}`); };
  // Vaste bedragen: aaneengesloten maanden met dezelfde oude en nieuwe waarde samen ("jul–dec: berekend → 26.740")
  const ovRuns = xs => xs.reduce((out, x) => { const l = out[out.length - 1]; if (l && l.m1 === x.m - 1 && l.old === x.old && l.nu === x.nu) l.m1 = x.m; else out.push({ m0: x.m, m1: x.m, old: x.old, nu: x.nu }); return out; }, []);
  const mRun = u => (u.m1 > u.m0 ? `${MND[u.m0]}–${MND[u.m1]}` : MND[u.m0]);
  CHGH.stu = el => { S.stu = el.value; A.render(true); };
  CHGH.ssel = el => { S[el.dataset.k] = el.value; A.render(true); };
  ACT.stu = el => { S.stu = el.dataset.u; A.render(true); const t = document.getElementById('sd-det'); if (t) t.scrollIntoView({ block: 'start' }); };
  ACT.sxp = el => { S.sx[el.dataset.k] = !S.sx[el.dataset.k]; A.render(true); };
  // Groep (schip, kostenplaats, dokregel …) open- of dichtklappen; alles tegelijk via sxgall
  ACT.sxg = el => { S.sxg[el.dataset.k] = el.getAttribute('aria-expanded') !== 'true'; A.render(true); };
  ACT.sxgall = el => { S.sxg = {}; S.sxgAll = el.dataset.v === '1'; A.render(true); };
  ACT.scmp = el => { S.sa = el.dataset.id; S.sb = 'cur'; A.render(true); };
  // Herstellen: wat er verandert, gezien vanaf de huidige invoer (a = nu, b = momentopname). Cellen alleen in open maanden binnen de vlootperiode
  // en alleen voor regels die nu en toen bestaan; dokregels en activa die toen wel of niet bestonden komen terug of verdwijnen als geheel.
  // Vaste bedragen (ov) tellen altijd mee: null = berekend, dus een vast bedrag dat toen niet bestond wordt gewist.
  function restorePlan(s) {
    const am = B.amOf(s.ver), D = B.data[s.ver], d = A.snap.diff(A.snap.cur(s.unit, s.ver), s);
    const vidOf = x => (x.kind === 'v' || x.kind === 'afs' ? x.sid : x.kind === 'dk' ? (A.listMeta('dk', x.sid) || {}).vid : null);
    const open = x => { const vid = vidOf(x), fl = vid ? D.fleet[vid] : [0, 11]; return x.m > am && !!fl && x.m >= fl[0] && x.m <= fl[1]; };
    // termijnen en vervanging per soort dokking zet alleen de beheerder terug; voor anderen blijven ze staan (keep)
    const cells = d.filter(x => !x.txt && open(x) && (x.ov || (x.old != null && x.nu != null))), keep = d.filter(x => x.kind === 'dset' && !isAdmin()), txt = d.filter(x => x.txt && !keep.includes(x));
    const ovC = cells.filter(x => x.ov && x.nu == null).length, ovS = cells.filter(x => x.ov && x.nu != null).length, nc = cells.length - ovC - ovS;
    const hasAct = x => { const r = (D[x.kind] || {})[x.sid], ks = x.kind === 'dk' ? ['d', 'c'] : ['cap', 'dep']; return !!r && ks.some(k => (r[k] || []).some((v, m) => m <= am && +v)); };
    const SCW = { bv: ['boekwaarde bestaande dokkingen wordt weer', 'book value of existing drydockings goes back to'], mnd: ['afschrijvingstermijn wordt weer', 'depreciation term goes back to'], repl: ['vervangt vorige dokking wordt weer', 'replaces previous drydocking goes back to'],
      min: ['minimale liquiditeit wordt weer', 'minimum liquidity goes back to'], m: ['verkoopmaand wordt weer', 'month of sale goes back to'], opbr: ['opbrengst wordt weer', 'proceeds go back to'],
      kost: ['commissie en kosten worden weer', 'commission and costs go back to'], afl: ['aflossing bij verkoop wordt weer', 'repayment on sale goes back to'] };
    const what = x => { const k = x.key.split(':').pop(); return x.sc ? L(`${SCW[k][0]} ${txtV(x.nu)}`, `${SCW[k][1]} ${txtV(x.nu)}`) : k === 'add' ? L('komt terug', 'comes back') : k === 'del' ? (hasAct(x) ? L('de open maanden worden 0 (de regel heeft actuals en blijft staan)', 'the open months become 0 (the line has actuals and stays)') : L('wordt verwijderd', 'is deleted')) : L(`soort wordt weer ${txtV(x.nu)}`, `type goes back to ${txtV(x.nu)}`); };
    const nDk = txt.filter(x => x.kind === 'dk').length, nOa = txt.filter(x => x.kind === 'oa').length, nSa = txt.filter(x => x.kind === 'sale' && !x.sc).length, nSc = txt.filter(x => x.sc).length;
    const parts = [nc ? nCel(nc) : '', ovC + ovS ? nOv(ovC + ovS) : '', nDk ? L(`${nDk} ${nDk === 1 ? 'dokregel' : 'dokregels'}`, `${nDk} ${nDk === 1 ? 'drydock line' : 'drydock lines'}`) : '', nOa ? L(`${nOa} ${nOa === 1 ? 'activum' : 'activa'}`, `${nOa} ${nOa === 1 ? 'asset' : 'assets'}`) : '', nSa ? nObj('sale', nSa) : '', nSc ? L(`${nSc} ${nSc === 1 ? 'instelling' : 'instellingen'}`, `${nSc} ${nSc === 1 ? 'setting' : 'settings'}`) : ''].filter(Boolean).join(L(' en ', ' and '));
    return { cells, nc, ovC, ovS, txt, keep, what, parts, n: cells.length + txt.length };
  }
  ACT.srest = async el => {
    const s = A.snap.get(el.dataset.id);
    if (!s) return;
    const lock = A.lockMsg(s.unit, s.ver);
    if (lock) { A.toast(lock); return; }
    const p = restorePlan(s);
    if (!p.n) { A.toast(L('Deze momentopname is gelijk aan de huidige invoer', 'This snapshot equals the current input')); return; }
    const u = A.unit(s.unit), kl = A.snapKind(s.kind).toLowerCase();
    const fd = await A.ask(L(`${u.naam} herstellen`, `Restore ${u.naam}`), H`<p>${L(`Terug naar de momentopname ${kl} van ${td(s.t)} (${s.wie}) in ${B.vn(s.ver)}:`, `Back to the ${kl} snapshot of ${td(s.t)} (${s.wie}) in ${B.vn(s.ver)}:`)}</p>
      <ul class="srl">${p.nc ? H`<li>${L(`${p.nc} ${p.nc === 1 ? 'cel krijgt' : 'cellen krijgen'} weer de waarde van toen`, `${p.nc} ${p.nc === 1 ? 'cell gets' : 'cells get'} the value from then again`)}</li>` : ''}${p.ovS ? H`<li>${L(`${p.ovS} ${p.ovS === 1 ? 'vast bedrag krijgt' : 'vaste bedragen krijgen'} weer het bedrag van toen`, `${p.ovS} fixed ${p.ovS === 1 ? 'amount gets' : 'amounts get'} the amount from then again`)}</li>` : ''}${p.ovC ? H`<li>${L(`${p.ovC} ${p.ovC === 1 ? 'vast bedrag wordt' : 'vaste bedragen worden'} gewist; de tool rekent ${p.ovC === 1 ? 'die maand' : 'die maanden'} weer uit`, `${p.ovC} fixed ${p.ovC === 1 ? 'amount is' : 'amounts are'} cleared; the tool calculates ${p.ovC === 1 ? 'that month' : 'those months'} again`)}</li>` : ''}${p.txt.map(x => H`<li><b>${objT(x.obj)}</b>: ${p.what(x)}</li>`)}</ul>${p.keep.length ? H`<p class="note">${L(`Blijft staan: ${p.keep.map(x => `${objT(x.obj)} · ${tr(x.regel)}`).join(', ')}. Termijnen en vervanging per soort dokking wijzigt alleen de beheerder.`, `Stays as it is: ${p.keep.map(x => `${objT(x.obj)} · ${tr(x.regel)}`).join(', ')}. Only the administrator changes the terms and replacement per type of drydocking.`)}</p>` : ''}
      <p class="note">${L('Actualmaanden blijven zoals ze zijn. Het herstel komt in het logboek, er wordt een nieuwe momentopname gemaakt en je kunt het met Ongedaan maken terugdraaien.', 'Actual months stay as they are. The restore goes into the change log, a new snapshot is taken and you can reverse it with Undo.')}</p>`, L('Herstellen', 'Restore'));
    if (!fd) return;
    const n = A.snap.restore(s.id);
    if (n) { S.sa = null; S.sb = 'cur'; A.toast(L(`${u.naam} hersteld naar ${td(s.t)} (${p.parts}); ongedaan maken kan met Ctrl+Z`, `${u.naam} restored to ${td(s.t)} (${p.parts}); undo with Ctrl+Z`)); }
  };
  V.status = {
    render() {
      const v = B.ver(S.ver);
      if (!v || v.kind === 'ac') return noRound(L('Actuals worden niet ingevuld; er zijn geen momentopnamen. Kies hieronder een ronde.', 'Actuals are not filled in; there are no snapshots. Choose a cycle below.'));
      const ver = v.id, ru = A.rUnits(ver), info = k => A.info(k), me = A.U();
      if (!ru.length) return noRound(L('Er doen geen onderdelen mee aan deze ronde.', 'No units are taking part in this cycle.'));
      // overzicht: elk onderdeel tegen zijn laatste indiening, zonder indiening tegen de beginopname van de ronde
      const over = ru.map(u => {
        const w = A.W(u.id, ver), list = A.snap.list(u.id, ver), sub = list.find(s => s.kind === 'indiening'), ref = sub || list.find(s => s.kind === 'start');
        const d = ref ? A.snap.diff(ref, A.snap.cur(u.id, ver)) : null;
        return { u, w, sub, ref, c: d ? cntOf(d) : null, n: d ? d.length : null };
      });
      const nSub = over.filter(x => x.sub && x.n).length, nStart = over.filter(x => !x.sub && x.ref && x.n).length, nCh = nSub + nStart;
      const overRows = over.map(x => {
        const ex = x.c ? [A.isBiz(x.u.id) && x.c.ves ? nObj('v', x.c.ves) : '', x.c.ov ? L(`waarvan ${nOv(x.c.ov)}`, `of which ${nOv(x.c.ov)}`) : ''].filter(Boolean).join(' · ') : '';
        return H`<tr class="${S.stu === x.u.id ? 'sel' : ''}"><th scope="row" class="tl"><button type="button" class="plink sdu" data-act="stu" data-u="${x.u.id}" aria-label="${L(`Details van ${x.u.naam}`, `Details of ${x.u.naam}`)}">${x.u.naam}</button><br><span class="note">${x.u.wie}</span></th>
        <td class="tl">${A.pill(x.w.st)}<br><span class="note">${x.sub ? L(`ingediend ${td(x.sub.t)} door ${x.sub.wie}`, `submitted ${td(x.sub.t)} by ${x.sub.wie}`) : L('nog niet ingediend', 'not submitted yet')}</span></td>
        <td class="sdn">${x.n == null ? '–' : x.c.cells ? H`<b>${F.n(x.c.cells)}</b>` : '0'}${ex ? H`<br><span class="note">${ex}</span>` : ''}${x.c && x.c.txt ? H`<br><span class="note sdtn">${x.c.regels.map(r => tr(r)).join(', ')}</span>` : ''}${x.ref && !x.sub ? H`<br><span class="note">${L('sinds de start', 'since the start')}</span>` : ''}</td></tr>`;
      });
      // details van één onderdeel: standaard het eigen onderdeel, anders het eerste dat je mag wijzigen en dat gewijzigd is
      const chg = id => { const o = over.find(x => x.u.id === id); return !!(o && o.n); };
      const def = (ru.find(u => me.edit !== 'all' && me.edit.includes(u.id)) || ru.find(u => A.canEdit(u.id, ver) && chg(u.id)) || ru.find(u => chg(u.id)) || ru.find(u => A.canEdit(u.id, ver)) || ru[0]).id;
      if (!ru.some(u => u.id === S.stu)) S.stu = def;
      const uid = S.stu, list = A.snap.list(uid, ver), cur = A.snap.cur(uid, ver), key = uid + '|' + ver;
      if (S.stK !== key) { S.stK = key; S.sa = null; S.sb = 'cur'; S.sx = {}; S.sxg = {}; S.sxgAll = null; }
      const ok = id => id === 'cur' || list.some(s => s.id === id);
      if (!S.sa || !ok(S.sa)) { const d0 = list.find(s => s.kind === 'indiening') || list.find(s => s.kind === 'start') || list[list.length - 1]; S.sa = d0 ? d0.id : 'cur'; }
      if (!S.sb || !ok(S.sb)) S.sb = 'cur';
      const get = id => (id === 'cur' ? cur : A.snap.get(id)), sa = get(S.sa), sb = get(S.sb);
      const diff = sa && sb && sa !== sb ? A.snap.diff(sa, sb) : [];
      const grp = new Map();
      diff.forEach(x => { if (!grp.has(x.key)) grp.set(x.key, []); grp.get(x.key).push(x); });
      // Groepen per object (schip, kostenplaats, dokregel, activum) zodra het verschil over meer dan één object gaat: inklapbaar, met aantallen
      const objs = new Map();
      grp.forEach((xs, k) => { const g = `${xs[0].kind}:${xs[0].sid}`; if (!objs.has(g)) objs.set(g, { obj: xs[0].obj, kind: xs[0].kind, sid: xs[0].sid, keys: [] }); objs.get(g).keys.push(k); });
      const byObj = objs.size > 1, oKinds = new Set([...objs.values()].map(o => o.kind)), oKind = oKinds.size === 1 ? [...oKinds][0] : '';
      const gOpen = g => (S.sxg[g] != null ? S.sxg[g] : S.sxgAll != null ? S.sxgAll : objs.size <= 3);
      const gName = o => ((o.kind === 'v' || o.kind === 'afs') && A.ves(o.sid) ? `${o.sid} ${objT(o.obj)}` : objT(o.obj));
      const canE = A.canEdit(uid, ver), lock = canE ? '' : A.lockMsg(uid, ver), un = A.unit(uid);
      const fmt = (r, x) => (x == null ? '–' : A.fmtCell(r, x));
      const dlt = (r, d) => (d == null ? '–' : (d > 0 ? '+' : '') + fmt(r, d));
      // Vaste bedragen: null = berekend (geen vast bedrag), nooit 0 of '–'
      const ovV = (r, x) => (x == null ? H`<span class="sdcalc">${CALC()}</span>` : fmt(r, x));
      const keyRows = (k, xs, inG) => {
        const m0 = xs[0], r = m0.r || { u: '' }, lbl = inG ? rowLbl(m0) : `${objT(m0.obj)} · ${rowLbl(m0)}`;
        // tekstregel: toegevoegd, verwijderd of andere soort; geen bedrag
        if (m0.txt) return H`<tr class="sdtxt"><th scope="row" class="tl"><span class="sxs" aria-hidden="true"></span> ${inG ? tr(m0.regel) : `${objT(m0.obj)} · ${tr(m0.regel)}`}</th><td class="tl sdcu">${L('tekst', 'text')}</td><td class="tl sdtx" colspan="3"><span class="sdto">${txtV(m0.old)}</span> <span aria-hidden="true">→</span><span class="sr"> ${L('wordt', 'becomes')} </span> <b>${txtV(m0.nu)}</b></td><td class="sdcn">–</td></tr>`;
        const open = !!S.sx[k], sign = r.fav === -1 ? -1 : 1;
        const exp = H`<button type="button" class="sx" data-act="sxp" data-k="${k}" data-m="sx" aria-expanded="${open}" aria-label="${L('Per maand tonen', 'Show by month')}: ${objT(m0.obj)} · ${rowLbl(m0)}"><span aria-hidden="true">${open ? '▾' : '▸'}</span></button>`;
        // vast bedrag: per maand(en) "berekend → 123.456"; Δ alleen als beide kanten een vast bedrag hebben
        if (m0.ov) {
          const runs = ovRuns(xs), dy = xs.every(x => x.old != null && x.nu != null) ? xs.reduce((s, x) => s + x.d, 0) : null;
          const sm = runs.slice(0, 3).map(u => H`<span class="sdrun">${mRun(u)}: <span class="sdto">${u.old == null ? CALC() : fmt(r, u.old)}</span> <span aria-hidden="true">→</span><span class="sr"> ${L('wordt', 'becomes')} </span> <b>${u.nu == null ? CALC() : fmt(r, u.nu)}</b></span>`);
          return H`<tr class="sdrow sdov"><th scope="row" class="tl">${exp} ${lbl}</th><td class="tl sdcu">${tr(r.u) || '–'}</td><td class="tl sdtx" colspan="2">${sm}${runs.length > 3 ? H`<span class="note">${L(`en nog ${runs.length - 3} keer; klap open voor alle maanden`, `and ${runs.length - 3} more; expand for all months`)}</span>` : ''}</td><td class="${dy == null ? '' : cls(sign * dy, 1e-6)}">${dlt(r, dy)}</td><td class="sdcn">${xs.length}</td></tr>
            ${open ? xs.map(x => { const dm = x.old != null && x.nu != null ? x.d : null; return H`<tr class="kid"><th scope="row" class="tl">${A.MLONG[I.lang][x.m]}</th><td class="sdcu"></td><td>${ovV(r, x.old)}</td><td>${ovV(r, x.nu)}</td><td class="${dm == null ? '' : cls(sign * dm, 1e-6)}">${dlt(r, dm)}</td><td class="sdcn"></td></tr>`; }) : ''}`;
        }
        // celregel: jaartotaal of gemiddelde; old/nu null = de regel bestond toen of bestaat nu niet ('–')
        const yo = yearOf(r, (sa.d || {})[k]), yn = yearOf(r, (sb.d || {})[k]), add = !!ADD[r.u];
        const dy = yo == null && yn == null ? null : add ? (yn || 0) - (yo || 0) : yo == null || yn == null ? null : yn - yo;
        return H`<tr class="sdrow"><th scope="row" class="tl">${exp} ${lbl}</th><td class="tl sdcu">${tr(r.u) || '–'}${add ? '' : H` <span class="note">${L('gem.', 'avg')}</span>`}</td><td>${fmt(r, yo)}</td><td>${fmt(r, yn)}</td><td class="${dy == null ? '' : cls(sign * dy, 1e-6)}">${dlt(r, dy)}</td><td class="sdcn">${xs.length}</td></tr>
          ${open ? xs.map(x => { const dm = add || (x.old != null && x.nu != null) ? x.d : null; return H`<tr class="kid"><th scope="row" class="tl">${A.MLONG[I.lang][x.m]}</th><td class="sdcu"></td><td>${fmt(r, x.old)}</td><td>${fmt(r, x.nu)}</td><td class="${dm == null ? '' : cls(sign * dm, 1e-6)}">${dlt(r, dm)}</td><td class="sdcn"></td></tr>`; }) : ''}`;
      };
      const body = byObj ? [...objs.entries()].map(([g, o]) => {
        const xs = o.keys.flatMap(k => grp.get(k)), c = cntOf(xs), op = gOpen(g);
        const what = [c.txt ? nTxt(c.txt) : '', c.cells ? `${nCel(c.cells)} in ${nLines(c.lines)}` : '', c.ov ? L(`waarvan ${nOv(c.ov)}`, `of which ${nOv(c.ov)}`) : ''].filter(Boolean).join(' · ');
        return H`<tbody class="sdgb"><tr class="sdg"><th scope="rowgroup" colspan="6" class="tl"><button type="button" class="sx" data-act="sxg" data-k="${g}" data-m="sxg" aria-expanded="${op}" aria-label="${op ? L('Inklappen', 'Collapse') : L('Openklappen', 'Expand')}: ${gName(o)}"><span aria-hidden="true">${op ? '▾' : '▸'}</span></button> <b>${gName(o)}</b> <span class="note">${what}</span></th></tr>${op ? o.keys.map(k => keyRows(k, grp.get(k), true)) : ''}</tbody>`;
      }) : H`<tbody>${[...grp.entries()].map(([k, xs]) => keyRows(k, xs, false))}</tbody>`;
      const cd = cntOf(diff);
      const tl = [cur, ...list];
      const tline = tl.map(s => H`<li class="${s.id === S.sa ? 'from' : ''} ${s.id === S.sb ? 'to' : ''}"><span class="sk ${s.kind}">${s.kind === 'nu' ? L('Nu', 'Now') : A.snapKind(s.kind)}</span><div class="grow"><b>${s.kind === 'nu' ? L('Huidige invoer', 'Current input') : td(s.t)}</b><span class="note">${s.kind === 'nu' ? L('niet opgeslagen als momentopname', 'not saved as a snapshot') : `${s.wie}${s.note ? ' · ' + trn(s.note) : ''}`}</span></div>
        <span class="acts">${s.id === S.sa ? H`<span class="pill blue">${L('van', 'from')}</span>` : ''}${s.id === S.sb ? H`<span class="pill blue">${L('naar', 'to')}</span>` : ''}${s.kind !== 'nu' ? H`<button type="button" class="btn sm" data-act="scmp" data-id="${s.id}">${L('Vergelijk met nu', 'Compare with now')}</button>${canE ? H`<button type="button" class="btn sm" data-act="srest" data-id="${s.id}">${L('Herstellen', 'Restore')}</button>` : ''}` : ''}</span></li>`);
      const opt = (k, sel) => H`<label class="note">${k === 'sa' ? L('Van', 'From') : L('Naar', 'To')} <select data-chg="ssel" data-k="${k}">${tl.map(s => H`<option value="${s.id}" ${s.id === sel ? raw('selected') : ''}>${snapLbl(s)}</option>`)}</select></label>`;
      const what = [cd.txt ? nTxt(cd.txt) : '', cd.cells || !cd.txt ? L(`${nCel(cd.cells)} in ${cd.lines} ${cd.lines === 1 ? 'regel' : 'regels'}${cd.ov ? ` (waarvan ${nOv(cd.ov)})` : ''}`, `${nCel(cd.cells)} in ${cd.lines} ${cd.lines === 1 ? 'line' : 'lines'}${cd.ov ? ` (of which ${nOv(cd.ov)})` : ''}`) : ''].filter(Boolean).join(L(' en ', ' and ')) + (byObj ? L(` bij ${nObj(oKind, objs.size)}`, ` for ${nObj(oKind, objs.size)}`) : '');
      const h1 = !nCh ? L('Geen wijzigingen sinds de laatste indiening of de start van de ronde', 'No changes since the last submission or the start of the cycle')
        : nSub && nStart ? L(`${nCh} onderdelen gewijzigd: ${nSub} sinds de laatste indiening, ${nStart} sinds de start van de ronde`, `${nCh} units changed: ${nSub} since the last submission, ${nStart} since the start of the cycle`)
          : nSub ? L(`${nSub} ${nSub === 1 ? 'onderdeel is' : 'onderdelen zijn'} gewijzigd sinds de laatste indiening`, `${nSub} ${nSub === 1 ? 'unit has' : 'units have'} changed since the last submission`)
            : L(`${nStart} ${nStart === 1 ? 'onderdeel is' : 'onderdelen zijn'} gewijzigd sinds de start van de ronde`, `${nStart} ${nStart === 1 ? 'unit has' : 'units have'} changed since the start of the cycle`);
      const tools = byObj ? H`<div class="sdtools"><span class="note">${L(`Per ${(NOUN[oKind] || ['object'])[0]} gegroepeerd`, `Grouped by ${(NOUN[oKind] || [0, 0, 'item'])[2]}`)}</span><button type="button" class="btn sm" data-act="sxgall" data-v="1">${L('Alles openklappen', 'Expand all')}</button><button type="button" class="btn sm" data-act="sxgall" data-v="0">${L('Alles inklappen', 'Collapse all')}</button></div>` : '';
      return H`<div class="vh"><div><h1>${h1}</h1><p>${L(`Ronde ${roundName(ver)} · je bekijkt ${v.naam} · ${ru.length} onderdelen · momentopnamen bij de start, bij indienen, Excel-upload en herstel`, `Cycle ${roundName(ver)} · viewing ${v.naam} · ${ru.length} units · snapshots at the start, on submission, Excel upload and restore`)}</p></div></div>
        ${A.uitleg(L('Per onderdeel de status, de laatste indiening en wat er sindsdien is veranderd; daaronder de momentopnamen en de verschillen per regel.', 'For each unit the status, the last submission and what has changed since; below that the snapshots and the differences per line.'), L('Een momentopname legt de invoer van één onderdeel vast bij indienen, een Excel-upload, een herstel en aan het begin van de ronde, inclusief de vaste bedragen voor charter hire, commissie en C&O fee. Onderdelen die nog niet zijn ingediend vergelijk je met de beginopname. Kies van en naar om twee momenten te vergelijken; gaat het verschil over meer schepen (of kostenplaatsen, dokregels), dan staat het per schip gegroepeerd en klap je een schip open. Klap een regel open voor de maanden. Bij een vast bedrag betekent berekend dat er toen of nu geen vast bedrag was en de tool de waarde uitrekende. Toegevoegde of verwijderde dokregels en activa, een andere soort dokking en gewijzigde instellingen van Afschrijvingen & activa (boekwaarde bestaande dokkingen, termijn en vervanging per soort dokking) staan als tekstregel bovenaan. Herstellen zet de invoer terug naar een momentopname, ook de vaste bedragen en die instellingen (actualmaanden blijven staan), en kan met Ongedaan maken worden teruggedraaid.', 'A snapshot records one unit’s input at submission, an Excel upload, a restore and at the start of the cycle, including the fixed amounts for charter hire, commissions and the C&O fee. Units that have not been submitted yet are compared with the starting snapshot. Choose from and to to compare two moments; if the difference covers more than one vessel (or cost centre, drydock line), it is grouped by vessel and you expand a vessel to see its lines. Expand a line for the months. For a fixed amount, calculated means there was no fixed amount then or now and the tool calculated the value. Added or deleted drydock lines and assets, a different type of drydocking and changed settings of Depreciation & assets (book value of existing drydockings, period and replacement per type of drydocking) appear as text lines at the top. Restore resets the input to a snapshot, including the fixed amounts and those settings (actual months stay), and can be reversed with Undo.'))}
        ${A.pairSw()}
        <section class="card" id="sd-over"><div class="figbar"><div><h2>${L('Overzicht per onderdeel', 'Overview by unit')}${info('sd.over')}</h2><p class="sub">${L(`Gewijzigde cellen in ${v.naam} sinds de laatste indiening; nog niet ingediend: sinds de start van de ronde · klik op een onderdeel voor de details`, `Changed cells in ${v.naam} since the last submission; not submitted yet: since the start of the cycle · click a unit for the details`)}</p></div></div>
          <div class="scroll"><table class="wrap sdo"><thead><tr><th class="tl">${L('Onderdeel', 'Unit')}</th><th class="tl">${L('Status en laatste indiening', 'Status and last submission')}</th><th>${L('Gewijzigde cellen', 'Changed cells')}</th></tr></thead><tbody>${overRows}</tbody></table></div></section>
        <section class="card" id="sd-det"><div class="figbar"><div><h2>${L(`Verschillen in ${un.naam}`, `Differences in ${un.naam}`)}${info('sd.diff')}</h2><p class="sub">${v.naam} · ${A.pill(A.W(uid, ver).st)} · ${un.wie}</p></div><label class="note">${L('Onderdeel', 'Unit')} <select data-chg="stu" aria-label="${L('Onderdeel kiezen', 'Choose unit')}">${ru.map(u => H`<option value="${u.id}" ${u.id === uid ? raw('selected') : ''}>${u.naam}</option>`)}</select></label></div>
          <div class="sdgrid"><div><h3 class="ckh">${L('Momentopnamen', 'Snapshots')}${info('sd.time')}</h3><ol class="stl">${tline}</ol>${lock ? H`<p class="note" style="margin-top:8px">${L('Herstellen kan niet: ', 'Restoring is not possible: ')}${lock}</p>` : ''}</div>
          <div><div class="selrow">${opt('sa', S.sa)}${opt('sb', S.sb)}</div>
            <p class="note sdsum">${sa === sb ? L('Kies twee verschillende momenten.', 'Choose two different moments.') : L(`${what} gewijzigd van ${snapLbl(sa)} naar ${snapLbl(sb)}`, `${what} changed from ${snapLbl(sa)} to ${snapLbl(sb)}`)}</p>
            ${grp.size ? H`${tools}<div class="scroll"><table class="sdt${byObj ? ' sdgrp' : ''}"><thead><tr><th class="tl">${L('Object · regel', 'Object · line')}</th><th class="tl sdcu">${L('Eenheid', 'Unit')}</th><th>${L('Van (jaar)', 'From (year)')}</th><th>${L('Naar (jaar)', 'To (year)')}</th><th>Δ</th><th class="sdcn">${L('Mnd', 'Mths')}</th></tr></thead>${body}</table></div><p class="note" style="margin-top:6px">${L('Jaar = som voor bedragen en dagen, de stand van december voor niet vrij beschikbare kas en contingency reserve, gemiddelde (gem.) voor tarieven, percentages en FTE. – = de regel bestond toen niet of bestaat nu niet. Vaste bedragen (charter hire, commissie, C&O fee) staan per maand; berekend = geen vast bedrag, de tool rekent de waarde uit. Tekstregels (dokregel, activum of verkoop toegevoegd of verwijderd, andere soort dokking, boekwaarde bestaande dokkingen, afschrijvingstermijn of vervanging per soort dokking, verkoopmaand en bedragen van een verkoop, minimale liquiditeit) hebben geen bedrag in de kolommen; de waarde staat in de tekst. Kleur: blauw = gunstig, rood = ongunstig.', 'Year = sum for amounts and days, the December balance for restricted cash and contingency reserve, average (avg) for rates, percentages and FTE. – = the line did not exist then or does not exist now. Fixed amounts (charter hire, commissions, C&O fee) are shown by month; calculated = no fixed amount, the tool calculates the value. Text lines (drydock line, asset or sale added or deleted, different type of drydocking, book value of existing drydockings, depreciation period or replacement per type of drydocking, month and amounts of a sale, minimum liquidity) have no amount in the columns; the value is in the text. Colour: blue = favourable, red = unfavourable.')}</p>` : sa !== sb ? H`<p class="pbox ok"><span class="pi" aria-hidden="true">✓</span><span>${L('Geen verschillen tussen deze twee momenten.', 'No differences between these two moments.')}</span></p>` : ''}</div></div></section>`;
    }
  };
  /* ---------- uitleg bij proces, checks en status (i-knoppen) ---------- */
  A.help.add({
    'pr.steps': { t: ['Checklist per fase', 'Checklist by phase'],
      what: ['De stappen van de ronde in zes fases, elk met een eigenaar, een deadline en de stand: afgevinkt, automatisch in orde of nog open.', 'The steps of the cycle in six phases, each with an owner, a deadline and its state: ticked off, passed automatically or still open.'],
      how: ['Stappen met een automatische controle (✓ in orde, ! let op, – nog niet van toepassing) volgen de ronde live; de link brengt je naar de plek waar je het oplost. Andere stappen vink je af: de beheerder elke stap, de eigenaar zijn eigen stap. Afvinken en opmerkingen komen in het logboek.', 'Steps with an automatic check (✓ passed, ! attention, – not applicable yet) follow the cycle live; the link takes you to where you fix it. Other steps you tick off: the administrator any step, the owner their own step. Ticks and comments go into the change log.'],
      good: ['Elke fase afgerond vóór de deadline; rode labels ‘te laat’ vragen om actie of een nieuwe deadline.', 'Every phase completed before its deadline; red ‘overdue’ labels call for action or a new deadline.'], terms: ['ronde', 'aansluiting', 'datakwaliteit'] },
    'pr.team': { t: ['Team van de ronde', 'Cycle team'],
      what: ['Wie er aan de ronde meewerkt, met de rol, de onderdelen en wat er per persoon nog open staat.', 'Who works on the cycle, with their role, units and what is still open per person.'],
      how: ['Open punten zijn eigen onderdelen die nog open of teruggestuurd zijn, plus eigen stappen tot en met de huidige fase. De beheerder past het team aan en maakt herinneringen: een e-mailconcept om te kopiëren of in je e-mailprogramma te openen.', 'Open items are own units that are still open or returned, plus own steps up to the current phase. The administrator edits the team and creates reminders: an email draft to copy or open in your email program.'],
      good: ['Niemand met open punten vlak voor de deadline van de invullers.', 'Nobody with open items just before the contributor deadline.'], terms: ['ronde', 'invuller'] },
    'pr.meet': { t: ['Overleggen', 'Meetings'],
      what: ['De vaste overleggen van de ronde: kick-off, review, consolidatie en directieoverleg, met deelnemers en notities.', 'The fixed meetings of the cycle: kick-off, review, consolidation and management meeting, with attendees and notes.'],
      how: ['De data volgen uit de start en de deadline van de ronde. Download een overleg of alle overleggen als .ics en open het bestand in je agenda. De beheerder plant en wijzigt; deelnemers kunnen notities bijhouden.', 'The dates follow from the start and deadline of the cycle. Download a meeting or all meetings as .ics and open the file in your calendar. The administrator schedules and edits; attendees can keep notes.'],
      good: ['Elk overleg heeft notities met de afspraken.', 'Every meeting has notes with the agreements.'], terms: ['ronde'] },
    'ck.rec': { t: ['Aansluiting met het grootboek', 'Reconciliation with the ledger'],
      what: ['Per onderdeel, object, W&V-regel en actualmaand het verschil tussen de actuals in de ronde en het grootboek in Power BI.', 'For each unit, object, P&L line and actual month, the difference between the actuals in the cycle and the ledger in Power BI.'],
      how: ['Δ = grootboek − ronde. Schepen worden per W&V-regel vergeleken (charterhuur, overige opbrengsten, commissies, reiskosten en de zes opex-categorieën), niet per regel van het template. Verschillen kleiner dan de drempel (Beheer › Regels, standaard 1.000 USD) tellen niet mee. Opnieuw laden neemt de nagekomen boekingen over in de actuals en in alle open forecasts.', 'Δ = ledger − cycle. Vessels are compared per P&L line (charter hire, other revenue, commissions, voyage costs and the six opex categories), not per template line. Differences smaller than the threshold (Admin › Rules, 1,000 USD by default) are ignored. Reloading takes the late postings into the actuals and all open forecasts.'],
      good: ['‘Sluit aan’ vóór de review, zodat iedereen met dezelfde actuals werkt.', '‘Reconciles’ before the review, so everyone works with the same actuals.'], terms: ['grootboek', 'aansluiting', 'nagekomen'] },
    'ck.month': { t: ['Aansluiting per maand', 'Reconciliation by month'],
      what: ['Per actualmaand hoeveel cellen zijn vergeleken en hoeveel verschillen er boven en onder de drempel zijn.', 'For each actual month how many cells were compared and how many differences there are above and below the threshold.'],
      how: ['Een cel is één W&V-regel in één maand van een schip (ook de afschrijving van schip en bestaande dokkingen), een kostenplaats van een entiteit, de overige posten of een overig activum (afschrijving); schepen tellen alleen in maanden dat ze in de vloot zijn.', 'A cell is one P&L line in one month for a vessel (including the depreciation of the vessel and existing drydockings), a cost centre of an entity, the other items or another asset (depreciation); vessels only count in months they are in the fleet.'],
      good: ['Nul verschillen boven de drempel in elke maand.', 'Zero differences above the threshold in every month.'], terms: ['aansluiting'] },
    'ck.dq': { t: ['Datakwaliteit', 'Data quality'],
      what: ['Signalen over invoer die technisch klopt maar waarschijnlijk niet juist is: lege regels die de referentie wel heeft, of FTE, inhuur en salarissen die niet bij elkaar passen.', 'Signals about input that is technically valid but probably wrong: empty lines that the reference does have, or FTE, contractors and salaries that do not match.'],
      how: ['De controles lopen over alle onderdelen van de ronde en, in een gecombineerde ronde, over beide versies. Openen gaat naar het invoerscherm in de juiste versie.', 'The checks run over all units of the cycle and, in a combined cycle, over both versions. Open takes you to the input screen in the right version.'],
      good: ['Geen signalen bij het indienen.', 'No signals at submission.'], terms: ['datakwaliteit'] },
    'ck.unit': { t: ['Controles per onderdeel', 'Checks by unit'],
      what: ['De fouten en waarschuwingen van elk onderdeel, zonder de datakwaliteit.', 'The errors and warnings of each unit, excluding data quality.'],
      how: ['De punten staan per soort: dagen die niet optellen (OPEX days ≠ Calendar days, ook door dokdagen uit Dokkingen), ontbrekende hire per day, ontbrekende toelichting bij een materiële afwijking, kosten per dag of per FTE boven de drempel, en de controles van Dokkingen en Afschrijvingen & activa. Fouten blokkeren het indienen, waarschuwingen niet. Filter op onderdeel, soort of een schip; een soort in de tabel filtert de lijst. Naar het schip opent het schip in de juiste versie.', 'Items are grouped by type: days that do not add up (OPEX days ≠ calendar days, also caused by drydock days from Drydockings), missing hire per day, missing explanation for a material variance, costs per day or per FTE above the threshold, and the checks of Drydockings and Depreciation & assets. Errors block submitting, warnings do not. Filter by unit, type or vessel; a type in the table filters the list. Go to the vessel opens it in the right version.'],
      good: ['Geen fouten bij de deadline.', 'No errors at the deadline.'], terms: ['materieel'] },
    'ck.xl': { t: ['Excel-uploads', 'Excel uploads'],
      what: ['De laatste uploads van de ronde: wie, welk onderdeel en bestand, hoeveel cellen zijn overgenomen en of de actuals in het bestand aansluiten op het grootboek.', 'The latest uploads of the cycle: who, which unit and file, how many cells were taken over and whether the actuals in the file reconcile with the ledger.'],
      how: ['Excel-uploads worden op de invoerschermen verwerkt; elke upload is ook een momentopname.', 'Excel uploads are processed on the input screens; every upload is also a snapshot.'],
      good: ['Weinig conflicten en afgewezen cellen.', 'Few conflicts and rejected cells.'], terms: ['momentopname', 'aansluiting'] },
    'sd.over': { t: ['Status per onderdeel', 'Status by unit'],
      what: ['Per onderdeel de status, de laatste indiening en het aantal cellen dat sindsdien is gewijzigd.', 'For each unit the status, the last submission and the number of cells changed since then.'],
      how: ['Vergelijkt de huidige invoer met de laatste momentopname bij indienen; is een onderdeel nog niet ingediend, dan met de beginopname van de ronde (‘sinds de start’). Bij een business staat erbij bij hoeveel schepen iets is gewijzigd en hoeveel vaste bedragen. Toegevoegde of verwijderde dokregels en activa en een andere soort dokking staan eronder als tekst.', 'Compares the current input with the latest submission snapshot; if a unit has not been submitted yet, with the starting snapshot of the cycle (‘since the start’). For a business it also shows how many vessels changed and how many fixed amounts. Added or deleted drydock lines and assets and a different type of drydocking are shown below as text.'],
      good: ['Na een terugsturing zie je precies wat de invuller heeft aangepast.', 'After a return you see exactly what the contributor changed.'], terms: ['momentopname'] },
    'sd.time': { t: ['Momentopnamen', 'Snapshots'],
      what: ['De vastgelegde standen van dit onderdeel, nieuwste eerst, met bovenaan de huidige invoer.', 'The recorded states of this unit, newest first, with the current input at the top.'],
      how: ['Een momentopname ontstaat bij het begin van de ronde, bij indienen, bij een Excel-upload en bij een herstel, en bevat ook de vaste bedragen. Herstellen zet de invoer terug, ook de vaste bedragen (actualmaanden blijven staan), en kan ongedaan worden gemaakt.', 'A snapshot is taken at the start of the cycle, on submission, on an Excel upload and on a restore, and includes the fixed amounts. Restore resets the input, including the fixed amounts (actual months stay), and can be undone.'],
      good: ['Herstel alleen na overleg met de invuller; alles komt in het logboek.', 'Only restore after consulting the contributor; everything goes into the change log.'], terms: ['momentopname'] },
    'sd.diff': { t: ['Verschillen tussen momenten', 'Differences between moments'],
      what: ['Per regel het jaartotaal op twee momenten en het verschil, met per maand de details.', 'For each line the annual total at two moments and the difference, with details by month.'],
      how: ['Bedragen en dagen worden opgeteld, tarieven, percentages en FTE gemiddeld. Gaat het verschil over meer schepen, kostenplaatsen of dokregels, dan staat het per object gegroepeerd met het aantal regels en cellen; klap een groep open of alles tegelijk. Bovenaan staan de tekstregels: een dokregel of activum toegevoegd of verwijderd, of een andere soort dokking. Daarna de cellen; – betekent dat de regel toen niet bestond of nu niet bestaat. Een vast bedrag (charter hire, commissie, C&O fee) staat per maand, bijvoorbeeld ‘aug: berekend → 123.456’; berekend betekent geen vast bedrag.', 'Amounts and days are summed, rates, percentages and FTE averaged. If the difference covers several vessels, cost centres or drydock lines, it is grouped by item with the number of lines and cells; expand a group or all at once. Text lines come first: a drydock line or asset added or deleted, or a different type of drydocking. Then the cells; – means the line did not exist then or does not exist now. A fixed amount (charter hire, commissions, C&O fee) is shown by month, for example ‘Aug: calculated → 123,456’; calculated means no fixed amount.'],
      good: ['Elk groot verschil heeft een toelichting.', 'Every large difference has an explanation.'], terms: ['momentopname'] }
  });

  /* ---------- wijzigingen ---------- */
  CHGH.logf = el => { S.logF = { ...S.logF, [el.dataset.k]: el.value }; A.render(true); };
  ACT.logclear = () => { S.logF = {}; A.render(true); };
  const vName = id => (!id ? '' : B.ver(id) ? B.vn(id) : L('verwijderde versie', 'deleted version'));
  // Van en naar in de gekozen taal; "(berekend)" staat erbij als een vast bedrag een berekende waarde vervangt
  // Van/naar in het logboek (opslag in het Nederlands): getallen, korte en volledige maandnamen in de gekozen taal. Ook voor de Excel-export.
  const LONGM = new RegExp(`\\b(${A.MLONG.nl.join('|')})\\b`, 'g');
  const vT = (s, lg) => { const t = td(tv(s, lg)); return typeof t === 'string' && I.lang === 'en' ? t.replace(/\(berekend\)/g, '(calculated)').replace(LONGM, w => A.MLONG.en[A.MLONG.nl.indexOf(w)]) : t; };
  A.logV = vT;
  ACT.logcopy = () => A.copyText([L('Tijd\tWie\tVersie\tOnderdeel\tObject\tRegel\tMaand\tVan\tNaar\tSoort\tToelichting', 'Time\tWho\tVersion\tUnit\tObject\tLine\tMonth\tFrom\tTo\tType\tNote'), ...filtered().map(e => [td(e.t), e.wie, vName(e.ver == null ? 'FC' : e.ver), e.unit ? A.unit(e.unit).naam : '', tr(e.obj), regT(e.regel), tr(e.m), vT(e.van, e.lg), vT(e.naar, e.lg), tr(e.soort), trn(e.note)].join('\t'))].join('\n'));
  function filtered() {
    const f = S.logF, q = (f.q || '').toLowerCase().trim();
    const hay = e => { const xs = [e.obj, e.regel, e.note, e.wie, e.van, e.naar, e.m]; return xs.concat(xs.map(x => tr(x)), [regT(e.regel), A.unit(e.unit) ? A.unit(e.unit).naam : '']).join(' ').toLowerCase(); };
    return ST.LOG.filter(e => (!f.ver || (e.ver == null ? 'FC' : e.ver) === f.ver) && (!f.u || e.unit === f.u) && (!f.wie || e.wie === f.wie) && (!f.soort || e.soort === f.soort) && (!q || q.split(/\s+/).every(w => hay(e).includes(w))));
  }
  V.log = {
    render() {
      const f = S.logF, list = filtered(), wies = [...new Set(ST.LOG.map(e => e.wie))].sort(), sel = (k, l, opts) => H`<label class="note">${l} <select data-chg="logf" data-k="${k}"><option value="">${L('Alle', 'All')}</option>${opts.map(([v, t]) => H`<option value="${v}" ${f[k] === v ? raw('selected') : ''}>${t}</option>`)}</select></label>`;
      const CLR = L('Filters wissen', 'Clear filters'), fv = f.ver && B.ver(f.ver) ? B.vn(f.ver) : '';
      return H`<div class="vh"><div><h1>${fv ? L(`${list.length} wijzigingen in ${fv}, elke cel herleidbaar`, `${list.length} changes in ${fv}, every cell traceable`) : L(`${ST.LOG.length} wijzigingen, elke cel herleidbaar`, `${ST.LOG.length} changes, every cell traceable`)}</h1><p>${L('Wie, wat, wanneer, van en naar · nieuwste eerst · alle versies en rondes', 'Who, what, when, from and to · newest first · all versions and cycles')}</p></div><div class="acts"><button class="btn" data-act="logcopy">${L('Kopiëren voor Excel', 'Copy for Excel')}</button></div></div>
        ${A.uitleg(L('Elke invoer, statuswijziging, opmerking en beheeractie staat hier, met wie, wanneer, van en naar.', 'Every input, status change, comment and admin action is here, with who, when, from and to.'), L('Ongedaan maken, vaste bedragen (ingevuld of gewist) en het wisselen van planningsmethode bij G&A worden ook gelogd. Regels van het vessel-template staan met hun Engelse naam, zoals op de Schepen-pagina. Filter op versie, onderdeel, persoon of soort, of zoek op een schip of regel. In de Fabric-versie staat dit in een eigen tabel in de SQL-database, zodat accountant en controller het kunnen opvragen.', 'Undo, fixed amounts (entered or cleared) and switching planning method for G&A are logged too. Lines of the vessel template appear with their English name, as on the Vessels page. Filter by version, unit, person or type, or search for a vessel or line. In the Fabric version this sits in its own table in the SQL database, so auditors and controllers can query it.'))}
        <div class="selrow">${sel('ver', L('Versie', 'Version'), B.VERS.map(v => [v.id, v.naam]))}${sel('u', L('Onderdeel', 'Unit'), A.UNITS.map(x => [x.id, x.naam]))}${sel('wie', L('Wie', 'Who'), wies.map(w => [w, w]))}${sel('soort', L('Soort', 'Type'), ['Invoer', 'Status', 'Opmerking', 'Beheer'].map(s => [s, tr(s)]))}<label class="note">${L('Zoeken', 'Search')} <input type="text" data-chg="logf" data-k="q" value="${f.q || ''}" placeholder="${L('Bijv. IJsvogel hire per day', 'E.g. IJsvogel hire per day')}" aria-label="${L('Zoeken in het logboek', 'Search the log')}"></label>${Object.values(f).some(Boolean) ? H`<button class="btn sm" data-act="logclear">${CLR}</button>` : ''}</div>
        <section class="card">${list.length ? H`<div class="scroll"><table><thead><tr><th class="tl">${L('Tijd', 'Time')}</th><th class="tl">${L('Wie', 'Who')}</th><th class="tl">${L('Wat', 'What')}</th><th>${L('Van', 'From')}</th><th>${L('Naar', 'To')}</th><th class="tl">${L('Soort', 'Type')}</th><th class="tl">${L('Toelichting', 'Note')}</th></tr></thead><tbody>${list.slice(0, 300).map(e => H`<tr><td class="tl">${td(e.t)}</td><td class="tl">${e.wie}</td><td class="tl" style="white-space:normal;min-width:180px">${[tr(e.obj), regT(e.regel), tr(e.m)].filter(Boolean).join(' · ')}${e.ver !== '' ? H`<br><span class="note">${vName(e.ver == null ? 'FC' : e.ver)}</span>` : ''}</td><td class="muted">${vT(e.van, e.lg)}</td><td>${vT(e.naar, e.lg)}</td><td class="tl"><span class="pill ${e.soort === 'Status' ? 'blue' : e.soort === 'Opmerking' ? 'warn' : ''}">${tr(e.soort)}</span></td><td class="tl" style="white-space:normal;min-width:200px">${trn(e.note)}</td></tr>`)}</tbody></table></div>` : H`<p class="muted">${L('Geen wijzigingen gevonden met deze filters.', 'No changes found with these filters.')}</p><button class="btn" data-act="logclear">${CLR}</button>`}</section>`;
    }
  };

  /* ---------- beheer ---------- */
  // Beheer → Structuur: afschrijvingstermijn en vervanging per soort dokking, per versie (alleen een open versie is te wijzigen)
  function dtermCard() {
    const ver = S.ver, cv = A.otherVer(), ed = isAdmin() && B.isOpen(ver), vn = B.vn(ver), sb = B.short(cv);
    const note = t => { const x = B.dterm(ver, t.id), y = B.dterm(cv, t.id), d = [];
      if (x.mnd !== y.mnd) d.push(L(`${y.mnd} maanden in ${sb}`, `${y.mnd} months in ${sb}`));
      if (x.repl !== y.repl) d.push(y.repl ? L(`vervangt in ${sb} wel`, `replaces in ${sb}`) : L(`vervangt in ${sb} niet`, `does not replace in ${sb}`));
      if (!d.length && (x.mnd !== t.mnd || x.repl !== !!t.repl)) d.push(L('afwijkend van de standaard', 'differs from the default'));
      return d.join(' · '); };
    return H`<section class="card"><h2>${L('Dokkingen: soort en afschrijvingstermijn', 'Drydockings: type and depreciation term')}</h2>
      <p class="sub">${L(`Voor ${vn}. De kosten van een dokking worden vanaf de maand na de dokking afgeschreven over de termijn van de soort. Een soort die de vorige dokking vervangt, stopt de afschrijving van de bestaande dokkingen en boekt hun restwaarde af.`, `For ${vn}. The cost of a drydocking is depreciated from the month after the drydocking over the term of its type. A type that replaces the previous drydocking stops the depreciation of the existing drydockings and writes off their residual value.`)}</p>
      <div class="scroll"><table class="dterm"><thead><tr><th class="tl">${L('Soort dokking', 'Type of drydocking')}</th><th>${L('Termijn (maanden)', 'Term (months)')}</th><th class="tl">${L('Vervangt vorige dokking', 'Replaces previous drydocking')}</th><th class="tl">${L('Vergelijking', 'Comparison')}</th></tr></thead>
      <tbody>${B.DTYPE.map(t => { const x = B.dterm(ver, t.id);
        return H`<tr><th class="tl">${t.naam}</th>
          <td>${ed ? H`<input type="text" class="num" inputmode="numeric" autocomplete="off" data-chg="dterm" data-k="${t.id}" value="${x.mnd}" aria-label="${L(`Afschrijvingstermijn ${t.naam} in maanden`, `Depreciation term ${t.naam} in months`)}">` : L(`${x.mnd} maanden`, `${x.mnd} months`)}</td>
          <td class="tl">${ed ? H`<label class="chk"><input type="checkbox" data-chg="drepl" data-k="${t.id}" ${x.repl ? raw('checked') : ''}>${x.repl ? L('ja', 'yes') : L('nee', 'no')}</label>` : x.repl ? L('ja', 'yes') : L('nee', 'no')}</td>
          <td class="tl note">${note(t)}</td></tr>`; })}</tbody></table></div>
      <p class="note" style="margin-top:8px">${ed ? L('Een wijziging rekent direct door in Afschrijvingen & activa, de W&V en de kasstroom van deze versie, en komt in het logboek. Gesloten versies houden hun eigen termijn.', 'A change flows through immediately to Depreciation & assets, the P&L and the cash flow of this version, and is recorded in the log. Closed versions keep their own term.') : isAdmin() ? L(`${vn} is niet open; de termijnen zijn hier alleen te lezen.`, `${vn} is not open; the terms are read-only here.`) : L('Alleen de beheerder wijzigt de termijnen.', 'Only the administrator changes the terms.')} ${L('Het schip zelf en de bestaande dokkingen vul je in bij Afschrijvingen & activa, met per schip de boekwaarde van de bestaande dokkingen per 1 januari.', 'You enter the vessel itself and the existing drydockings under Depreciation & assets, with the book value of the existing drydockings at 1 January per vessel.')}</p></section>`;
  }
  CHGH.dterm = el => {
    const t = B.dtype(el.dataset.k), v = A.parse(el.value);
    if (!isAdmin() || !B.isOpen(S.ver)) { A.render(true); return; }
    if (v == null || v < 1 || v > 600 || Math.round(v) !== v) { A.toast(L('Vul een termijn in van 1 tot 600 hele maanden', 'Enter a term of 1 to 600 whole months')); A.render(true); return; }
    const old = B.dterm(S.ver, t.id).mnd;
    if (!A.apply([{ path: ['dset', t.id, 'mnd'], v, unit: 'afs', obj: t.naam, regel: 'Afschrijvingstermijn', m: null, van: `${old} maanden`, naar: `${v} maanden` }], L(`${t.naam}: termijn ${v} maanden`, `${t.naam}: term ${v} months`))) A.render(true);
    A.toast(L(`${t.naam}: afschrijvingstermijn ${v} maanden in ${B.vn(S.ver)}`, `${t.naam}: depreciation term ${v} months in ${B.vn(S.ver)}`));
  };
  CHGH.drepl = el => {
    const t = B.dtype(el.dataset.k), v = !!el.checked;
    if (!isAdmin() || !B.isOpen(S.ver)) { A.render(true); return; }
    const yn = x => (x ? 'ja' : 'nee');
    A.apply([{ path: ['dset', t.id, 'repl'], v, unit: 'afs', obj: t.naam, regel: 'Vervangt vorige dokking', m: null, van: yn(B.dterm(S.ver, t.id).repl), naar: yn(v) }], L(`${t.naam}: vervangt vorige dokking ${yn(v)}`, `${t.naam}: replaces previous drydocking ${v ? 'yes' : 'no'}`));
  };
  CHGH.thr = el => {
    const v = A.parse(el.value);
    if (v == null || v < 0) { A.toast(L('Geen geldig getal', 'Not a valid number')); A.render(true); return; }
    const k = el.dataset.k, old = k === 'rec' ? A.recThr() : ST.THR[k], fmt = x => F.n(x, k === 'abs' || k === 'rec' ? 0 : 1);
    ST.THR[k] = v; A.logEvt({ obj: 'Regels', regel: el.dataset.l, van: fmt(old), naar: fmt(v), soort: 'Beheer' }); A.changed();
  };
  ACT.reset = async () => {
    const fd = await A.ask(L('Prototype terugzetten', 'Reset prototype'), H`<p>${L('Alle invoer, statussen, opmerkingen en het logboek gaan terug naar de begintoestand. Dit kan niet ongedaan worden gemaakt.', 'All input, statuses, comments and the log go back to the starting state. This cannot be undone.')}</p>`, L('Terugzetten', 'Reset'));
    if (!fd) return;
    try { localStorage.removeItem(A.KEY || 'bt-proto-2'); } catch (e) { /* niets bewaard */ } // opslagsleutel van de kern
    location.reload();
  };
  ACT.json = () => A.copyText(JSON.stringify({ versie: B.vn(S.ver), status_versie: B.ver(S.ver).st, invoer: B.data[S.ver], status: ST.W[S.ver] || {}, toelichtingen: ST.CM, logboek: ST.LOG }, null, 1));
  ACT.btab = el => { S.bt = el.dataset.v; A.render(true); };
  const MAP = () => [
    [tr('Charterhuur'), L('Schepen: Charter hire = Hire per day × Employed days, of een vast bedrag', 'Vessels: Charter hire = Hire per day × Employed days, or a fixed amount'), '8000–8049'],
    [tr('Overige opbrengsten'), L('Schepen: Charges to charterer, relief vessel revenues min expenses (offshore) en Net revenue unfixed, bedragen per maand', 'Vessels: Charges to charterer, relief vessel revenues less expenses (offshore) and Net revenue unfixed, amounts per month'), '8050–8099'],
    [tr('Commissies'), L('Schepen: External commissions & fees (%) × Charter hire, of een vast bedrag', 'Vessels: External commissions & fees (%) × Charter hire, or a fixed amount'), '7900–7949'],
    [tr('Reiskosten'), L('Schepen: C&O fee (2,5% van Gross revenue, of een vast bedrag) plus Other voyage, Port en Bunker expenses per maand', 'Vessels: C&O fee (2.5% of Gross revenue, or a fixed amount) plus Other voyage, Port and Bunker expenses per month'), '7950–7999'],
    [L('Opex (zes categorieën)', 'Opex (six categories)'), L('Schepen: bedragen per maand per opex-regel van het vessel-template (crew, maintenance and repairs, consumables en lub-oil, insurance, shipmanagement fees, ICT en overig), inclusief de intercompany fees', 'Vessels: amounts per month per opex line of the vessel template (crew, maintenance and repairs, consumables and lub-oil, insurance, ship management fees, ICT and other), including the intercompany fees'), '6000–6599'],
    ['G&A', L('G&A per entiteit: per kostenplaats FTE × loonkosten + overige kosten; de controller van de entiteit dient in', 'G&A by entity: per cost centre FTE × salary cost + other costs; the entity controller submits'), '4000–4799'],
    [tr('Afschrijvingen'), L('Afschrijvingen & activa: per schip (schip en bestaande dokkingen), nieuwe dokkingen berekend, overige activa per entiteit', 'Depreciation & assets: per vessel (vessel and existing drydockings), new drydockings calculated, other assets by entity'), '4800–4899'],
    [L('Rente, koers en belastingen', 'Interest, FX and taxes'), L('Overige posten', 'Other items'), '9000–9299'],
    [L('Dokkingen (activa)', 'Drydockings (assets)'), L('Dokkingen: dagen en kosten per maand per dokregel; afschrijving volgens de soort', 'Drydockings: days and costs per month per drydock line; depreciated according to the type'), '0300–0399'],
    [L('Investeringen overige activa', 'Investments in other assets'), L('Afschrijvingen & activa › Overige activa: investering per maand (kasstroom en balans)', 'Depreciation & assets › Other assets: investment per month (cash flow and balance sheet)'), '0200–0299']
  ];
  // Rollen en onderdelen in de opslagvorm; tonen via tr(). Elke invuller hoort bij één onderdeel (A.UNITS); de controller van een entiteit
  // dient de G&A van de hele entiteit in. Budgethouders die geen invuller zijn, lezen hun kostenplaats.
  const PEOPLE = () => {
    const rows = [['Sanne Visser', 'Beheerder', 'Alles', [1, 1, 1, 1, 1]]];
    const by = {};
    A.UNITS.filter(u => u.wie !== 'Sanne Visser').forEach(u => (by[u.wie] = by[u.wie] || []).push(I.nl(u.naam)));
    Object.entries(by).forEach(([n, us]) => rows.push([n, 'Invuller', us.join(', '), [1, 1, 1, 0, 0]]));
    const own = {};
    CC.filter(c => !by[c.own] && c.own !== 'Sanne Visser').forEach(c => (own[c.own] = own[c.own] || []).push(B.ccName(c.id, 1)));
    Object.entries(own).forEach(([n, cs]) => rows.push([n, 'Budgethouder', cs.join(', '), [1, 0, 0, 0, 0]]));
    rows.push(['Joost Mulder', 'Directie', 'Alles', [1, 0, 0, 0, 0]]);
    return rows;
  };
  const OLDV = [['FC3 2026', 'Forecast', 'jan t/m sep', 'FC2 2026', 'Afgesloten'], ['FC2 2026', 'Forecast', 'jan t/m jun', 'FC1 2026', 'Afgesloten'], ['FC1 2026', 'Forecast', 'jan t/m mrt', 'Budget 2026', 'Afgesloten'], ['Budget 2026', 'Budget', 'geen', 'FC3 2025', 'Afgesloten']];
  // Eén rij per versie met de acties die bij de status passen
  function verRow(v) {
    const ru = A.rUnits(v.id), ok = ru.filter(u => A.W(u.id, v.id).st === 'goedgekeurd').length, plan = v.kind !== 'ac';
    const acts = [H`<button class="btn sm" data-act="rver" data-v="${v.id}" ${S.ver === v.id ? raw('aria-current="true" disabled') : ''}>${S.ver === v.id ? L('Bekeken', 'Viewing') : L('Bekijken', 'View')}</button>`];
    if (plan && v.st === 'open') acts.push(H`<button class="btn sm" data-act="closeround" data-v="${v.id}" ${ok === ru.length && ru.length ? '' : raw('aria-disabled="true"')} data-tip="${ok === ru.length ? L('Alle onderdelen zijn goedgekeurd', 'All units are approved') : L(`Kan als alle ${ru.length} onderdelen zijn goedgekeurd (nu ${ok})`, `Possible once all ${ru.length} units are approved (now ${ok})`)}">${L('Afsluiten', 'Close')}</button>`);
    if (plan && v.st !== 'open') acts.push(H`<button class="btn sm" data-act="reopenver" data-v="${v.id}">${L('Heropenen', 'Reopen')}</button>`);
    if (!v.seed) acts.push(H`<button class="btn sm" data-act="delver" data-v="${v.id}">${L('Verwijderen', 'Delete')}</button>`);
    return H`<tr><th class="tl">${v.naam}${v.seed ? '' : H`<br><span class="note">${L('aangemaakt in het prototype', 'created in the prototype')}</span>`}${partner(v.id) ? H`<br><span class="pill blue">${pairNote(v.id)}</span>` : ''}</th><td class="tl hm">${v.soort}</td><td class="tl hm">${v.act}</td><td class="tl hm">${v.basis}</td><td class="tl hs">${plan ? A.fdate(v.deadline) : '–'}</td><td class="hs">${plan ? L(`${ok}/${ru.length} goedgekeurd`, `${ok}/${ru.length} approved`) : '–'}</td><td class="tl">${A.vpill(v.id)}</td><td class="tl vacts">${acts}</td></tr>`;
  }
  V.beheer = {
    render() {
      const tabs = [['versies', L('Versies', 'Versions')], ['structuur', L('Structuur', 'Structure')], ['rechten', L('Gebruikers & rechten', 'Users & permissions')], ['regels', L('Regels', 'Rules')], ['data', L('Data & koppelingen', 'Data & integrations')], ['proto', 'Prototype']];
      const ON = L('Aan', 'On');
      let body;
      if (S.bt === 'versies') body = H`<section class="card"><div class="figbar"><div><h2>${L('Versies', 'Versions')}${A.info('rd.vers')}</h2><p class="sub">${L('Elke ronde is een eigen versie; oude versies blijven bewaard voor vergelijking en nauwkeurigheid.', 'Each cycle is its own version; old versions are kept for comparison and accuracy.')}</p></div><button class="btn pri" data-act="newround">${L('Nieuwe ronde', 'New cycle')}</button></div>
        <div class="scroll"><table class="vtab"><thead><tr><th class="tl">${L('Naam', 'Name')}</th><th class="tl hm">${L('Soort', 'Type')}</th><th class="tl hm">Actuals</th><th class="tl hm">${L('Basis', 'Based on')}</th><th class="tl hs">Deadline</th><th class="hs">${L('Onderdelen', 'Units')}</th><th class="tl">Status</th><th class="tl">${L('Acties', 'Actions')}</th></tr></thead><tbody>${B.VERS.map(verRow)}${OLDV.map(r => H`<tr class="old"><th class="tl">${r[0]}</th><td class="tl hm">${tr(r[1])}</td><td class="tl hm">${tr(r[2])}</td><td class="tl hm">${tr(r[3])}</td><td class="tl hs">–</td><td class="hs">–</td><td class="tl"><span class="pill">${tr(r[4])}</span></td><td class="tl note">${L('archief', 'archive')}</td></tr>`)}</tbody></table></div>
          <p class="note" style="margin-top:10px">${L('Vaste versies van het prototype kun je heropenen maar niet verwijderen. Versies uit het archief staan er ter illustratie.', 'Fixed versions of the prototype can be reopened but not deleted. Archived versions are shown for illustration.')}</p></section>`;
      else if (S.bt === 'structuur') body = H`<div class="cols2"><section class="card"><h2>${L('Vloot', 'Fleet')}</h2><p class="sub">${L(`${VES.length} schepen in ${B.BIZ.length} businesses met de vlootperiode per versie · klap een business open`, `${VES.length} vessels in ${B.BIZ.length} businesses with the fleet period per version · expand a business`)}</p>${B.BIZ.map(bz => { const vs = VES.filter(v => v.biz === bz.id), k = `fleet:${bz.id}`, op = S.pOpen[k] != null ? S.pOpen[k] : vs.length <= 8, p = f => (f ? (f[0] === 0 && f[1] === 11 ? L('hele jaar', 'full year') : `${MND[f[0]]}–${MND[f[1]]}`) : '–'); return H`<details class="pph stfl" data-ph="${k}" ${op ? raw('open') : ''}><summary><span class="pphn"><b>${A.bizName(bz.id)}</b> <span class="note">${L(`${vs.length} schepen`, `${vs.length} vessels`)} · ${(A.unit(bz.id) || {}).wie || ''}</span></span></summary><div class="scroll"><table class="stves"><thead><tr><th class="tl">${L('Schip', 'Vessel')}</th><th class="tl">Type</th><th class="tl">${B.short(S.ver)}</th><th class="tl">${B.short(A.otherVer())}</th></tr></thead><tbody>${vs.map(v => H`<tr><th class="tl">${v.id} ${v.naam}</th><td class="tl">${v.type}</td><td class="tl">${p(B.data[S.ver].fleet[v.id])}</td><td class="tl">${p(B.data[A.otherVer()].fleet[v.id])}</td></tr>`)}</tbody></table></div></details>`; })}</section>
        <section class="card"><h2>${L('Entiteiten en kostenplaatsen', 'Entities and cost centres')}</h2><p class="sub">${L('G&A wordt per entiteit ingediend door de controller en per kostenplaats gepland met de budgethouder', 'G&A is submitted by entity by the controller and planned per cost centre with the budget holder')}</p><div class="scroll"><table class="stent"><thead><tr><th class="tl">${L('Entiteit · kostenplaats', 'Entity · cost centre')}</th><th class="tl">${L('Budgethouder', 'Budget holder')}</th><th>${L('FTE budget', 'Budget FTE')}</th></tr></thead><tbody>${B.ENT.map(e => H`<tr class="eh"><th colspan="3" class="tl">${B.entName(e.id)} <span class="note">· ${L(`controller ${e.wie} dient in`, `controller ${e.wie} submits`)}</span></th></tr>${B.entCC(e.id).map(c => H`<tr class="cc"><th class="tl">${c.code} ${c.naam}</th><td class="tl">${c.own}</td><td>${F.n(B.calcCC('BU', c.id).fy.fte, 1)}</td></tr>`)}`)}</tbody></table></div><p class="note" style="margin-top:8px">${L('Hetzelfde kostenplaatsnummer kan in meer entiteiten voorkomen, zoals 0300 Finance & Control in H10, S20 en P40. Codes en namen zijn verzonnen.', 'The same cost centre number can occur in more than one entity, such as 0300 Finance & Control in H10, S20 and P40. Codes and names are made up.')}</p></section></div>
        <div class="cols2" style="margin-top:16px">${dtermCard()}
        <section class="card"><h2>${L('Overige activa', 'Other assets')}</h2><p class="sub">${L(`Investering en afschrijving per activum en entiteit · ${B.vn(S.ver)}`, `Investment and depreciation per asset and entity · ${B.vn(S.ver)}`)}</p><div class="scroll"><table class="wrap"><thead><tr><th class="tl">${L('Activum', 'Asset')}</th><th class="tl">${L('Entiteit', 'Entity')}</th><th>${L('Investering', 'Investment')}</th><th>${L('Afschrijving', 'Depreciation')}</th></tr></thead><tbody>${B.oas(S.ver).map(x => { const c = B.calcOa(S.ver, x.id); return H`<tr><th class="tl">${tr(x.naam)}</th><td class="tl">${x.ent}</td><td>${F.n(c.fy.cap)}</td><td>${F.n(c.fy.dep)}</td></tr>`; })}</tbody></table></div>${B.oas(S.ver).length ? '' : H`<p class="muted">${L(`Geen overige activa in ${B.vn(S.ver)}.`, `No other assets in ${B.vn(S.ver)}.`)}</p>`}</section></div>
        <section class="card" style="margin-top:16px"><h2>${L('W&V-indeling en herkomst', 'P&L structure and source')}</h2><p class="sub">${L('Waar elke regel vandaan komt. Grootboekreeksen zijn voorbeelden; in de Fabric-versie komt de koppeling uit het rekeningschema van de administratie.', 'Where each line comes from. The GL ranges are examples; in the Fabric version the mapping comes from the chart of accounts.')}</p><div class="scroll"><table class="wrap stmap"><thead><tr><th class="tl">${L('W&V-regel', 'P&L line')}</th><th class="tl">${L('Bron in de tool', 'Source in the tool')}</th><th class="tl">${L('Grootboek (voorbeeld)', 'GL account (example)')}</th></tr></thead><tbody>${MAP().map(r => H`<tr><th class="tl">${r[0]}</th><td class="tl">${r[1]}</td><td class="tl">${r[2]}</td></tr>`)}</tbody></table></div></section>`;
      else if (S.bt === 'rechten') body = H`<section class="card"><h2>${L('Gebruikers & rechten', 'Users & permissions')}</h2><p class="sub">${L('Rollen bepalen wat iemand mag; onderdelen bepalen waar. De controller van een entiteit dient de G&A van de hele entiteit in; budgethouders lezen hun kostenplaats. In Fabric komt dit uit Entra ID-groepen.', 'Roles determine what someone may do; units determine where. The controller of an entity submits the G&A of the whole entity; budget holders read their cost centre. In Fabric this comes from Entra ID groups.')}</p><div class="scroll"><table><thead><tr><th class="tl">${L('Naam', 'Name')}</th><th class="tl">${L('Rol', 'Role')}</th><th class="tl">${L('Onderdelen', 'Units')}</th>${[L('Lezen', 'Read'), L('Invullen', 'Input'), L('Indienen', 'Submit'), L('Goedkeuren', 'Approve'), L('Beheren', 'Administer')].map(x => H`<th>${x}</th>`)}</tr></thead><tbody>${PEOPLE().map(p => H`<tr><th class="tl">${p[0]}</th><td class="tl">${tr(p[1])}</td><td class="tl">${p[2].split(', ').map(x => tr(x)).join(', ')}</td>${p[3].map(x => H`<td>${x ? L('ja', 'yes') : raw('<span class="muted">–</span>')}</td>`)}</tr>`)}</tbody></table></div></section>`;
      else if (S.bt === 'regels') body = H`<section class="card"><h2>${L('Regels en drempels', 'Rules and thresholds')}</h2><p class="sub">${L('Wijzigingen gelden direct voor alle controles en worden gelogd.', 'Changes apply immediately to all checks and are logged.')}</p>
        <div class="cols2"><div class="stack16">
          <label class="sl" style="grid-template-columns:minmax(0,1fr) 110px"><span>${L('Materiële afwijking: percentage van het budget', 'Material variance: percentage of budget')}</span><input type="text" class="num" data-chg="thr" data-k="pct" data-l="Drempel %" value="${F.n(ST.THR.pct, 1)}"></label>
          <label class="sl" style="grid-template-columns:minmax(0,1fr) 110px"><span>${L('Materiële afwijking: minimaal bedrag (k USD)', 'Material variance: minimum amount (k USD)')}</span><input type="text" class="num" data-chg="thr" data-k="abs" data-l="Drempel k USD" value="${F.n(ST.THR.abs)}"></label>
          <label class="sl" style="grid-template-columns:minmax(0,1fr) 110px"><span>${L('Waarschuwing operating expenses per day en G&A per FTE boven budget (%)', 'Warning: operating expenses per day and G&A per FTE above budget (%)')}</span><input type="text" class="num" data-chg="thr" data-k="opex" data-l="Waarschuwing %" value="${F.n(ST.THR.opex, 1)}"></label>
          <label class="sl" style="grid-template-columns:minmax(0,1fr) 110px"><span>${L('Aansluiting grootboek: negeren onder (USD)', 'Ledger reconciliation: ignore below (USD)')}${A.info('ck.rec')}</span><input type="text" class="num" data-chg="thr" data-k="rec" data-l="Aansluiting grootboek: negeren onder (USD)" value="${F.n(A.recThr())}" aria-label="${L('Aansluiting grootboek: negeren onder (USD)', 'Ledger reconciliation: ignore below (USD)')}"></label></div>
          <ul class="tasks"><li><div class="grow"><b>${L('Toelichting verplicht', 'Explanation required')}</b><span class="note">${L('bij een materiële afwijking op het trading result of de G&A (groter van de twee drempels)', 'for a material variance on the trading result or G&A (the larger of the two thresholds)')}</span></div><span class="pill ok">${ON}</span></li><li><div class="grow"><b>${L('Actuals vergrendeld', 'Actuals locked')}</b><span class="note">${L('januari t/m maart, uit de administratie', 'January to March, from the accounts')}</span></div><span class="pill ok">${ON}</span></li><li><div class="grow"><b>${L('Budgetkoers', 'Budget FX rate')}</b><span class="note">1 EUR = ${F.n(1.1, 2)} USD</span></div><span class="pill">${L('Vast', 'Fixed')}</span></li><li><div class="grow"><b>${L('Indienen blokkeert bij fouten', 'Submitting is blocked on errors')}</b><span class="note">${L('dagen die niet optellen (OPEX days ≠ Calendar days), ontbrekende hire per day, ontbrekende toelichting', 'days that do not add up (OPEX days ≠ Calendar days), missing hire per day, missing explanation')}</span></div><span class="pill ok">${ON}</span></li></ul></div></section>`;
      else if (S.bt === 'data') body = H`<section class="card"><h2>${L('Data en koppelingen', 'Data and integrations')}</h2><p class="sub">${L('In het prototype staat alles in de browser. Voor de Fabric-versie is dit het voorstel.', 'In the prototype everything is stored in the browser. This is the proposal for the Fabric version.')}</p><ul class="tasks">
        ${[['Actuals', L('Maandelijks na afsluiting uit de administratie via de Lakehouse (D365-koppeling met Fabric), per schip, entiteit, kostenplaats en rekening.', 'Monthly after close, from the accounts via the Lakehouse (D365 link with Fabric), by vessel, entity, cost centre and account.')], [L('Stamgegevens', 'Master data'), L('Schepen, businesses, entiteiten, kostenplaatsen, vlootperiodes en het activaregister (schepen, dokkingen, overige activa) uit de Lakehouse; beheer van uitzonderingen in de tool.', 'Vessels, businesses, entities, cost centres, fleet periods and the asset register (vessels, drydockings, other assets) from the Lakehouse; exceptions managed in the tool.')], [L('Planningsdata', 'Planning data'), L('Invoer, versies, statussen, toelichtingen en logboek in de SQL-database van de Fabric-app.', 'Input, versions, statuses, explanations and the log in the SQL database of the Fabric app.')], [L('Rapportage', 'Reporting'), L('Semantisch model (Direct Lake) op Lakehouse en planningsdata; de rapporten in deze tool en in Power BI lezen hetzelfde model.', 'Semantic model (Direct Lake) on the Lakehouse and planning data; the reports in this tool and in Power BI read the same model.')], [L('Koersen', 'FX rates'), L('Budget- en forecastkoersen als beheertabel; actuele koersen uit de administratie.', 'Budget and forecast rates as an admin table; actual rates from the accounts.')]].map(([t, d]) => H`<li><span class="ic blue" aria-hidden="true">→</span><div class="grow"><b>${t}</b><span class="note">${d}</span></div><span class="pill">${L('Gepland', 'Planned')}</span></li>`)}</ul></section>`;
      else body = H`<section class="card"><h2>Prototype</h2><p class="sub">${L('Voor testen en overdracht', 'For testing and handover')}</p><div class="acts"><button class="btn" data-act="json">${L('Alle invoer kopiëren (JSON)', 'Copy all input (JSON)')}</button><button class="btn" data-act="reset">${L('Alles terugzetten', 'Reset everything')}</button></div><p class="note" style="margin-top:12px">${L('Wijzigingen worden alleen in deze browser bewaard. Er gaat niets naar een server.', 'Changes are only stored in this browser. Nothing is sent to a server.')}</p></section>`;
      return H`<div class="vh"><div><h1>${L('Beheer', 'Admin')}</h1><p>${L('Versies, structuur, rechten, regels en koppelingen · alleen voor beheerders', 'Versions, structure, permissions, rules and integrations · administrators only')}</p></div></div>
        ${A.uitleg(L('Instellingen voor de hele tool: versies, structuur, rechten, regels en koppelingen.', 'Settings for the whole tool: versions, structure, permissions, rules and integrations.'), L('Alleen beheerders zien dit scherm. Wijzigingen in regels en drempels gelden direct voor alle controles en komen in het logboek. Onder Versies maak je een nieuwe ronde aan, sluit je hem af, heropen je een versie of verwijder je een zelf aangemaakte versie; gebruikers worden in het prototype niet echt aangemaakt. Onder Prototype, en in je gebruikersmenu, zet je alle invoer terug naar de begintoestand.', 'Only administrators see this screen. Changes to rules and thresholds apply immediately to all checks and are recorded in the log. Under Versions you create a new cycle, close it, reopen a version or delete a version you created; users are not really created in the prototype. Under Prototype, and in your user menu, you can reset all input to the starting state.'))}
        <div class="tabs" role="tablist">${tabs.map(([id, l]) => H`<button role="tab" aria-selected="${S.bt === id}" data-act="btab" data-k="bt" data-v="${id}">${l}</button>`)}</div>${body}`;
    }
  };

  /* ---------- over dit prototype (ontwerpprincipes) ---------- */
  // [titel, beschrijving, waar] als [nl, en]; bronnen als [nl, en, url]
  const PR = [
    [['Eén plek, vaste versies', 'One place, fixed versions'], ['Budget, forecasts en actuals zijn aparte versies in één model. Je vergelijkt elke versie met elke andere, en oude versies blijven bewaard.', 'Budget, forecasts and actuals are separate versions in one model. You can compare any version with any other, and old versions are kept.'], ['Contextregel bovenin (versie, vergelijking, periode), Beheer › Versies', 'Context bar at the top (version, comparison, period), Admin › Versions'], 'beheer', [['Datarails: budgetversies en scenario’s', 'Datarails: budget versions and scenarios', 'https://www.datarails.com/blog/fpa-software-budget-versions-scenarios/'], ['G2: versiebeheer in FP&A-software', 'G2: version control in FP&A software', 'https://www.g2.com/categories/fp-a-financial-planning-analysis/f/version-control']]],
    [['Plannen met drivers', 'Driver-based planning'], ['Schepen volgen het vessel-template: je vult dagen, hire per day, commissie % en per opex-regel een bedrag per maand in; charter hire, commissie en C&O fee rekent de tool uit, met een vast bedrag als uitzondering die je per maand kunt invullen en weer wissen. G&A plan je per kostenplaats met drivers (FTE × loonkosten per FTE) of als bedrag. Dat maakt de cijfers verklaarbaar en snel bij te stellen.', 'Vessels follow the vessel template: you enter days, hire per day, commission % and an amount per month for each opex line; charter hire, commissions and the C&O fee are calculated, with a fixed amount as an exception that you can enter and clear per month. G&A is planned per cost centre with drivers (FTE × salary cost per FTE) or as an amount. That makes the figures explainable and quick to adjust.'], ['Schepen, G&A per entiteit (per kostenplaats)', 'Vessels, G&A by entity (per cost centre)'], 'schepen', [['G2: beste FP&A-software', 'G2: best FP&A software', 'https://learn.g2.com/best-fpa-software'], ['Prophix: budgettering en planning', 'Prophix: budgeting and planning', 'https://www.prophix.com/solutions/budgeting-planning/']]],
    [['Herkenbare cellen', 'Recognisable cells'], ['Geel is invoer, grijs is een vergrendelde actual, wit is berekend en oranje is een vast bedrag in plaats van de berekening. Een blauw streepje markeert wat in deze ronde is gewijzigd; een driehoekje een opmerking. Een maand waarin de dagen niet optellen staat rood.', 'Yellow is input, grey is a locked actual, white is calculated and orange is a fixed amount instead of the calculation. A blue mark shows what changed in this cycle; a small triangle marks a comment. A month in which the days do not add up is red.'], ['Invoerraster, legenda onder het raster', 'Input grid, legend below the grid'], 'schepen', [['Phocas: best practices voor budgetteren', 'Phocas: best practices for budgeting', 'https://docs.phocassoftware.com/budgets-forecasts/manage-budgets-and-forecasts/create-a-budget/best-practices-for-efficient-budgeting'], ['ServiceNow: weergavemodi in SPM Financials', 'ServiceNow: display modes in SPM Financials', 'https://www.servicenow.com/community/spm-articles/introducing-display-modes-in-spm-financials-a-smarter-way-to/ta-p/3378703']]],
    [['Formule en herkomst bij elke cel', 'Formula and source for every cell'], ['De celbalk toont voor elke cel de berekening met de echte getallen, wie hem het laatst wijzigde en wat het budget was.', 'The cell bar shows the calculation for each cell with the actual numbers, who last changed it and what the budget was.'], ['Celbalk boven het raster', 'Cell bar above the grid'], 'schepen', [['Phocas: budget of forecast reviewen', 'Phocas: reviewing a budget or forecast', 'https://docs.phocassoftware.com/budgets-forecasts/review-the-budget-or-forecast']]],
    [['Excel-gewoontes blijven werken', 'Excel habits keep working'], ['Plakken van een blok uit Excel, Enter naar de cel eronder, Ctrl+Z, jaarbedrag verdelen, naar rechts kopiëren en elke tabel terug naar Excel kopiëren.', 'Paste a block from Excel, Enter to move to the cell below, Ctrl+Z, spread an annual amount, copy to the right and copy any table back to Excel.'], ['Invoerraster, knoppen Kopiëren', 'Input grid, Copy buttons'], 'schepen', [['Planview: actuals en forecast bijhouden', 'Planview: tracking actuals and forecast', 'https://success.planview.com/Planview_Portfolios/Best_Practices/Tracking_Actuals_and_Forecast_Financial_Data_via_the_Financial_Plan']]],
    [['Workflow met rollen', 'Workflow with roles'], ['Invullen, indienen, goedkeuren of terugsturen met reden. Rollen bepalen wat je mag, onderdelen bepalen waar. De ronde heeft vaste fases en deadlines.', 'Input, submit, approve or return with a reason. Roles determine what you may do, units determine where. The cycle has fixed phases and deadlines.'], ['Ronde & goedkeuring, rolwissel in het gebruikersmenu rechtsboven', 'Cycle & approval, role switch in the user menu at the top right'], 'ronde', [['G2: beste budget- en forecastsoftware', 'G2: best budgeting and forecasting software', 'https://learn.g2.com/best-budgeting-and-forecasting-software'], ['G2: Planful-functies', 'G2: Planful features', 'https://www.g2.com/products/planful/features']]],
    [['Controle vóór indienen', 'Checks before submitting'], ['Fouten blokkeren (dagen die niet optellen tot Calendar days, ontbrekende hire per day, materiële afwijking zonder toelichting), waarschuwingen niet. De drempels zijn instelbaar; Checks toont alle punten per soort, met een knop naar het schip.', 'Errors block submission (days that do not add up to calendar days, missing hire per day, material variance without explanation), warnings do not. The thresholds are configurable; Checks lists every item by type, with a button to the vessel.'], ['Knop Indienen, Checks, Beheer › Regels', 'Submit button, Checks, Admin › Rules'], 'checks', [['Phocas: best practices voor budgetteren', 'Phocas: best practices for budgeting', 'https://docs.phocassoftware.com/budgets-forecasts/manage-budgets-and-forecasts/create-a-budget/best-practices-for-efficient-budgeting']]],
    [['Volledig logboek', 'Complete audit trail'], ['Elke wijziging met wie, wanneer, van en naar, ook statuswijzigingen, opmerkingen en ongedaan maken. Filterbaar en te kopiëren.', 'Every change with who, when, from and to, including status changes, comments and undo. Filterable and copyable.'], ['Logboek', 'Change log'], 'log', [['G2: versiebeheer in FP&A-software', 'G2: version control in FP&A software', 'https://www.g2.com/categories/fp-a-financial-planning-analysis/f/version-control']]],
    [['Afwijking met verhaal', 'Variances with a story'], ['Afwijkingen absoluut en in procenten, gunstig of ongunstig, van totaal naar detail (brug, regel, schip × maand) en altijd met de toelichting van de invuller erbij.', 'Variances in absolute terms and percentages, favourable or unfavourable, from total to detail (bridge, line, vessel × month) and always with the contributor’s explanation alongside.'], ['Afwijkingen', 'Variances'], 'afwijking', [['NetSuite: flux- en afwijkingsanalyse', 'NetSuite: flux and variance analysis', 'https://www.netsuite.com/portal/resource/articles/accounting/flux-variance-analysis.shtml'], ['Wall Street Prep: budget vs actual', 'Wall Street Prep: budget vs actual', 'https://www.wallstreetprep.com/knowledge/budget-actual-variance-analysis-fpa/'], ['CFI: soorten afwijkingen', 'CFI: types of variances', 'https://corporatefinanceinstitute.com/resources/fpa/types-of-variances-fpa']]],
    [['IBCS-notatie', 'IBCS notation'], ['Vorig jaar grijs, budget als open kader, actual zwart, forecast gearceerd. Kleur alleen voor afwijkingen, met een teken erbij. Titels zeggen wat je ziet.', 'Previous year grey, budget as an outline, actual black, forecast hatched. Colour only for variances, always with a sign. Titles say what you see.'], ['Winst & verlies, Kasstroom, Afwijkingen', 'Profit & loss, Cash flow, Variances'], 'pl', [['SAP Design System: IBCS', 'SAP Design System: IBCS', 'https://www.sap.com/design-system/sac-dashboard-design-best-practices/ibcs'], ['Zebra BI: IBCS', 'Zebra BI: IBCS', 'https://zebrabi.com/ibcs/'], ['Zebra BI: IBCS als ISO-norm', 'Zebra BI: IBCS as an ISO standard', 'https://zebrabi.com/zbi_blog/ibcs-iso-standards/']]],
    [['Rolling forecast en scenario’s', 'Rolling forecast and scenarios'], ['De forecast loopt door na de actuals; scenario’s en een tornado laten zien welke aanname het zwaarst weegt en waar het break-evenpunt ligt.', 'The forecast continues after the actuals; scenarios and a tornado chart show which assumption weighs most and where the break-even point lies.'], ['Scenario’s, Trend', 'Scenarios, Trend'], 'scenario', [['NetSuite: best practices rolling forecast', 'NetSuite: rolling forecast best practices', 'https://www.netsuite.com/portal/resource/articles/financial-management/rolling-forecast-best-practices.shtml'], ['Workday: rolling forecast', 'Workday: rolling forecast', 'https://www.workday.com/en-gb/topics/fpa/rolling-forecast.html'], ['Wolters Kluwer: budgetteren, plannen, forecasten', 'Wolters Kluwer: budgeting, planning, forecasting', 'https://www.wolterskluwer.com/en/expert-insights/enterprise-budgeting-planning-forecasting-ultimate-guide']]],
    [['Scheepvaartlogica', 'Shipping logic'], ['Schepen volgen het vessel-template: de dagen (operational plus non-operational) moeten per maand optellen tot Calendar days; TCE = net revenue ÷ operational days; Utilization = employed ÷ operational days; de C&O fee is 2,5% van gross revenue; voyage related expenses staan boven het trading result, afschrijving eronder. Dokkingen staan apart per maand met eigen non-operational days en een afschrijvingstermijn volgens de soort.', 'Vessels follow the vessel template: the days (operational plus non-operational) must add up to calendar days in every month; TCE = net revenue ÷ operational days; Utilization = employed ÷ operational days; the C&O fee is 2.5% of gross revenue; voyage related expenses sit above the trading result, depreciation below it. Drydockings are kept separate per month with their own non-operational days and a depreciation term according to the type.'], ['Schepen, Dokkingen, Afschrijvingen & activa, Vloot-KPI’s', 'Vessels, Drydockings, Depreciation & assets, Fleet KPIs'], 'kpi', [['ShipUniverse: dagelijkse opex per schip', 'ShipUniverse: daily vessel opex', 'https://www.shipuniverse.com/maritime-tools/vessel-daily-operating-cost-calculator/'], ['Drewry: Ship Operating Costs', 'Drewry: Ship Operating Costs', 'https://www.drewry.co.uk/soc'], ['ShipFinex: opex en capex bij schepen', 'ShipFinex: opex and capex for ships', 'https://www.shipfinex.com/blog/opex-capex-on-ships']]],
    [['Nauwkeurigheid meten', 'Measuring accuracy'], ['Hoe goed voorspelden eerdere versies de uitkomst? Een structurele afwijking zegt iets over het proces, niet alleen over de cijfers.', 'How well did earlier versions predict the outcome? A structural variance says something about the process, not just the numbers.'], ['Trend & nauwkeurigheid', 'Trend & accuracy'], 'trend', [['Workday: best practices voor FP&A', 'Workday: FP&A best practices', 'https://www.workday.com/en-us/perspectives/finance/fp-a-best-practices-for-success.html']]]
  ];
  V.principes = {
    render() {
      return H`<div class="vh"><div><h1>${L('Dertien ontwerpprincipes achter dit prototype', 'Thirteen design principles behind this prototype')}</h1><p>${L('Uit onderzoek naar planningssoftware, afwijkingsrapportage, IBCS en scheepvaartbudgetten', 'From research into planning software, variance reporting, IBCS and shipping budgets')}</p></div></div>
        ${A.uitleg(L('Waarom het prototype zo werkt: dertien principes, elk met de plek in het prototype en de bron.', 'Why the prototype works the way it does: thirteen principles, each with where it appears and its source.'), L('De links onder Bronnen gaan naar externe sites. Alle schepen, mensen en bedragen in dit prototype zijn verzonnen; de rederij bestaat niet.', 'The links under Sources go to external sites. All vessels, people and amounts in this prototype are made up; the shipping company does not exist.'))}
        <div class="princ">${PR.map(([t, d, w, r, src], i) => H`<section class="card"><h3>${i + 1}. ${L(...t)}</h3><p>${L(...d)}</p><p class="note"><b>${L('Waar', 'Where')}:</b> <a href="#${r}">${L(...w)}</a></p><p class="note"><b>${L('Bronnen', 'Sources')}:</b> ${src.map(([nl, en, u], j) => H`${j ? ' · ' : ''}<a href="${u}" target="_blank" rel="noopener">${L(nl, en)}</a>`)}</p></section>`)}</div>`;
    }
  };


  /* ---------- uitleg bij invoer en ronde (i-knoppen) ---------- */
  A.help.add({
    'in.grid': { t: ['Het invoerraster', 'The input grid'],
      what: ['Eén regel per driver of bedrag, één kolom per maand, met het jaar en de vergelijking rechts. Bij schepen zijn dat de regels van het vessel-template (Engelse namen). Gele cellen zijn invoer, grijze zijn vergrendelde actuals, witte rekent de tool uit, oranje is een vast bedrag.', 'One line per driver or amount, one column per month, with the year and the comparison on the right. For vessels these are the lines of the vessel template (English names). Yellow cells are input, grey ones are locked actuals, white ones are calculated by the tool, orange is a fixed amount.'],
      how: ['Typ een getal en druk op Enter; plak een blok uit Excel; Ctrl+Z maakt ongedaan. Klik op een cel om in de celbalk de formule, de herkomst en de vergelijking te zien. Met ⋯ achter een regel verdeel je een jaarbedrag, kopieer je naar rechts of neem je de vergelijking over; bij G&A wissel je er ook van planningsmethode. Bij schepen typ je in charter hire, commissie of C&O fee een vast bedrag in plaats van de berekening; maak de cel leeg om weer uit te rekenen.', 'Type a number and press Enter; paste a block from Excel; Ctrl+Z undoes. Click a cell to see its formula, source and comparison in the cell bar. Use ⋯ next to a line to spread an annual amount, copy to the right or take over the comparison; for G&A you can also switch planning method there. For vessels, type a fixed amount in charter hire, commissions or the C&O fee instead of the calculation; clear the cell to calculate again.'],
      good: ['Bij schepen tellen de dagen per maand op tot Calendar days (anders staat de maand rood en kun je niet indienen). Een blauw streepje markeert wat in deze ronde is gewijzigd, een driehoekje een opmerking. Elke wijziging staat met wie, wanneer, van en naar in het logboek.', 'For vessels the days add up to calendar days in every month (otherwise the month is red and you cannot submit). A blue mark shows what changed in this cycle, a small triangle a comment. Every change is in the change log with who, when, from and to.'], terms: ['fc', 'ac'] },
    'in.meth': { t: ['Planningsmethode (G&A)', 'Planning method (G&A)'],
      what: ['Een kostenregel van een kostenplaats plan je met een driver (FTE × loonkosten per FTE, sociale lasten als % van de salarissen) of als bedrag per maand. Schepen hebben geen planningsmethode: zij volgen het vessel-template, met een vast bedrag voor charter hire, commissie en C&O fee als uitzondering.', 'You plan a cost centre’s cost line with a driver (FTE × salary cost per FTE, social charges as % of salaries) or as an amount per month. Vessels have no planning method: they follow the vessel template, with a fixed amount for charter hire, commissions and the C&O fee as the exception.'],
      how: ['Klik op ‘driver’ of ‘bedrag’ in de regel, of kies het via ⋯. Bij omschakelen naar een bedrag vult de tool de huidige uitkomst in, zodat er niets verandert. Terug naar de driver: de oude drivers gelden weer en de bedragen blijven bewaard.', 'Click ‘driver’ or ‘amount’ in the line, or choose it via ⋯. When you switch to an amount the tool fills in the current outcome, so nothing changes. Back to the driver: the old drivers apply again and the amounts are kept.'],
      good: ['Kerncijfers zoals loonkosten per FTE en G&A per FTE blijven werken: bij een bedrag rekent de tool ze terug. De methode geldt per versie en per kostenplaats; elke omschakeling staat in het logboek.', 'Key figures such as salary cost per FTE and G&A per FTE keep working: with an amount the tool calculates them back. The method applies per version and per cost centre; every switch is in the change log.'], terms: ['fte', 'methode'] },
    'in.toel': { t: ['Toelichting bij de afwijking', 'Variance explanation'],
      what: ['Waarom het resultaat afwijkt van de referentie (het budget voor een forecast, vorig jaar voor een budget): bij een schip het trading result, bij een kostenplaats de G&A.', 'Why the result differs from the reference (the budget for a forecast, last year for a budget): the trading result for a vessel, G&A for a cost centre.'],
      how: ['Verplicht als de afwijking groter is dan de drempel (percentage en bedrag, onder Beheer › Regels). Schrijf de oorzaak, of het eenmalig of structureel is en het effect op de rest van het jaar.', 'Required when the variance exceeds the threshold (percentage and amount, under Admin › Rules). Write down the cause, whether it is one-off or structural, and the effect on the rest of the year.'],
      good: ['De toelichting verschijnt bij de afwijkingsanalyse en in de presentatie. Zonder toelichting kun je een materiële afwijking niet indienen.', 'The explanation appears in the variance analysis and in the presentation. Without it you cannot submit a material variance.'], terms: ['materieel', 'delta'] },
    // Staat hier sinds versie 3 (invoerschermen); bijgewerkt voor de dokregels van versie 4.1
    'rd.round': { t: ['Ronde en goedkeuring', 'Cycle and approval'],
      what: ['Per deelnemend onderdeel de status in de ronde van de bekeken versie, de controles en het verschil met de referentie.', 'For each participating unit the status in the cycle of the version you are viewing, the checks and the difference with the reference.'],
      how: ['Kies bovenaan een andere ronde. Als beheerder keur je ingediende onderdelen goed, stuur je ze terug met een reden, heropen je een goedgekeurd onderdeel of stuur je een herinnering.', 'Choose another cycle at the top. As administrator you approve submitted units, return them with a reason, reopen an approved unit or send a reminder.'],
      good: ['Afsluiten kan als alle deelnemende onderdelen zijn goedgekeurd; de versie wordt dan definitief en is voor iedereen alleen nog te lezen.', 'You can close the cycle once all participating units are approved; the version then becomes final and read-only for everyone.'], terms: ['ronde', 'invuller'] },
    'rd.vers': { t: ['Versies en rondes', 'Versions and cycles'],
      what: ['Alle versies: forecasts en budgetten, elk met een eigen ronde, en de actuals van vorig jaar.', 'All versions: forecasts and budgets, each with its own cycle, and last year’s actuals.'],
      how: ['Nieuwe ronde: kies soort, naam, de versie om van te kopiëren, de deadline en de onderdelen die meedoen. Een forecast neemt de actuals t/m maart over uit de administratie.', 'New cycle: choose the type, name, the version to copy from, the deadline and the units taking part. A forecast takes the actuals up to March from the accounts.'],
      good: ['Een definitieve versie kun je heropenen met een reden; een zelf aangemaakte versie kun je verwijderen. Alles komt in het logboek.', 'You can reopen a final version with a reason; a version you created can be deleted. Everything goes into the change log.'], terms: ['fc', 'bu', 'ronde'] }
  });
  // Uitleg bij het scherm Afschrijvingen & activa; alleen als een ander bestand (help.js, rapport.js) deze sleutels nog niet heeft
  const helpIfMissing = o => Object.entries(o).forEach(([k, v]) => { if (!(A.help.REG || {})[k]) A.help.add({ [k]: v }); });
  helpIfMissing({
    'in.afs': { t: ['Afschrijvingen per schip', 'Depreciation per vessel'],
      what: ['Per schip de afschrijving van het schip en van de dokkingen van vóór dit jaar, plus de berekende afschrijving van nieuwe dokkingen, naast de vergelijkingsversie.', 'For each vessel the depreciation of the vessel and of drydockings from before this year, plus the calculated depreciation of new drydockings, next to the comparison version.'],
      how: ['Vul de afschrijving van het schip en van de bestaande dokkingen per maand in; actualmaanden staan vast. De afschrijving van nieuwe dokkingen rekent de tool uit: dokkosten gedeeld door de termijn van de soort, vanaf de maand na de dokking. Vul per schip ook de boekwaarde van de bestaande dokkingen per 1 januari in: na een dokking die de vorige vervangt, stopt de tool hun afschrijving en boekt hij de restwaarde af.', 'Enter the depreciation of the vessel and of existing drydockings per month; actual months are locked. The tool calculates the depreciation of new drydockings: drydock costs divided by the term of the type, from the month after the drydocking. Also enter the book value of the existing drydockings at 1 January per vessel: after a drydocking that replaces the previous one, the tool stops their depreciation and writes off the residual value.'],
      good: ['Geen afschrijving in maanden dat een schip niet in de vloot is; de controles melden het als dat wel zo is.', 'No depreciation in months when a vessel is not in the fleet; the checks flag it if there is.'], terms: ['dokking'] },
    'in.oa': { t: ['Overige activa', 'Other assets'],
      what: ['Activa buiten de vloot, zoals kantoor, ICT en software, per entiteit met investering en afschrijving per maand.', 'Assets outside the fleet, such as office, IT and software, by entity with investment and depreciation per month.'],
      how: ['Investeringen gaan naar de kasstroom, afschrijvingen naar de W&V. Regels uit het budget of een eerdere forecast blijven staan; een eigen activum voeg je toe en kun je weer verwijderen.', 'Investments go to cash flow, depreciation to the P&L. Lines from the budget or an earlier forecast stay; you can add an asset of your own and delete it again.'],
      good: ['Een verschoven investering (bijvoorbeeld van juni naar juli) zie je terug onder Status & verschillen en in de kasstroom.', 'A postponed investment (for example from June to July) shows up under Status & differences and in the cash flow.'], terms: [] }
  });
  A.help.term({
    methode: { t: ['Planningsmethode', 'Planning method'], d: ['Alleen bij G&A: hoe een kostenregel van een kostenplaats gepland wordt, met een driver (zoals FTE × loonkosten per FTE) of als bedrag per maand. Per regel te kiezen; de tool rekent de kerncijfers in beide gevallen uit. Schepen hebben geen planningsmethode; zij volgen het vessel-template.', 'G&A only: how a cost centre’s cost line is planned, with a driver (such as FTE × salary cost per FTE) or as an amount per month. Chosen per line; the tool calculates the key figures either way. Vessels have no planning method; they follow the vessel template.'], w: ['ga'] }
  });

})();
