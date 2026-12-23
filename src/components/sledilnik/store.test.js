// Preizkusi spomina trgovin in hitrega vnosa. Poženi: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  blockedRecurring, cistoIme, danPravila, datumPoPavzi, findPayee, freshState, potrebnaKopija, excelSheets, MAX_CATCH_UP, nextOccurrence, parseAmount, payeesFromTransactions,
  postDueRecurring, rememberPayee, suggestPayees, topPayees, temaZaPrikaz, BARVA_TEME, stanjeIzShrambe, pregledPripomockov, preklopiPripomocek, PRIPOMOCKI, PRIVZETI_PREGLED,
  accountBalance, akcijaNasveta, danPoPlaci, gladkaPot, kamGreDenar, primerjavaDne, koncaNasvet, mesecniStolpci, opomnikiPrenosov, prihranjenoZZeljami, stanjeZelje, dniOpazovanja, ikonaKategorije, mesecnoZaCilj, pripraviPrototip, razdelitev503020, redniStroskiNaMesec, skladZaNujnePrimere, KLJUC_PROTOTIP, mesecevZVnosi, obdobjePorocila, premakniPripomocek, vrstniRedPripomockov, parseStanje, uskladitevStanja, zacetnoZaStanje, kopijaSSlikami, nepotrebneSlike, oznakeSlik, razdeliKopijo, velikostSlike,
  categoryBreakdown, cumulativeSpend, denarniTok, dnevnaPoraba, mesecnaPoraba, stopnjePorabe, tedenskaPoraba, monthName, monthOverview, monthTotals, payeeBreakdown, shiftMonth, upcomingRecurring,
} from './store.js';
import { reducer } from './reducer.js';
import { crc32, xlsx } from './excel.js';
import { nastaviJezik } from './jezik.js';
// Preizkusi angleške različice (prevodi, jezik.js, nasveti) tečejo s temi, da seznam v package.json ostane, kot je.
import './jezik.test.js';
import './vodniki.test.js';
import './vrata.test.js';
import { fmtDanMesec, fmtDate, fmtEur, kratekMesec, oznakaVrsteRacuna, prevediPrivzeta } from './store.js';

const tx = (over) => ({ id: 't', type: 'expense', date: '2026-10-03', amount: 23.4, accountId: 'trr', categoryId: 'hrana', payee: 'Hofer', ...over });

test('trgovina se zapomni ob prvi transakciji in naslednjič ve kategorijo', () => {
  let state = { ...freshState(), payees: [] };
  state = reducer(state, { type: 'tx/add', tx: tx() });
  assert.equal(state.payees.length, 1);
  const hofer = findPayee(state.payees, '  HOFER ');
  assert.equal(hofer.name, 'Hofer');
  assert.equal(hofer.categoryId, 'hrana');
  assert.equal(hofer.accountId, 'trr');
  assert.equal(hofer.count, 1);

  // Drugi nakup v isti trgovini je ne podvoji, samo prišteje.
  state = reducer(state, { type: 'tx/add', tx: tx({ id: 't2', payee: 'hofer', amount: 8, date: '2026-10-04' }) });
  assert.equal(state.payees.length, 1);
  assert.equal(state.payees[0].count, 2);
  assert.equal(state.payees[0].lastAmount, 8);
  assert.equal(state.payees[0].name, 'Hofer', 'ime ostane, kot je bilo vpisano prvič');
});

test('popravek kategorije popravi tudi spomin, a nakupa ne šteje dvakrat', () => {
  let state = reducer({ ...freshState(), payees: [] }, { type: 'tx/add', tx: tx({ payee: 'Petrol', categoryId: 'hrana' }) });
  state = reducer(state, { type: 'tx/update', tx: tx({ payee: 'Petrol', categoryId: 'promet' }) });
  assert.equal(state.payees[0].categoryId, 'promet');
  assert.equal(state.payees[0].count, 1);
});

test('vnos za nazaj ne povozi novejše kategorije', () => {
  let payees = rememberPayee([], tx({ date: '2026-10-03', categoryId: 'hrana' }));
  payees = rememberPayee(payees, tx({ date: '2026-09-01', categoryId: 'drugo' }));
  assert.equal(payees[0].categoryId, 'hrana');
  assert.equal(payees[0].lastUsed, '2026-10-03');
  assert.equal(payees[0].count, 2);
});

test('prenos, redni strošek in transakcija brez trgovine se ne zapomnijo; prihodek je ločen od odhodka', () => {
  let payees = rememberPayee([], tx({ type: 'transfer' }));
  payees = rememberPayee(payees, tx({ payee: '   ' }));
  payees = rememberPayee(payees, tx({ payee: 'Najemnina', recurringId: 'r1' }));
  assert.deepEqual(payees, []);
  payees = rememberPayee(payees, tx({ type: 'income', payee: 'Acme', categoryId: 'placa' }));
  payees = rememberPayee(payees, tx({ payee: 'Acme', categoryId: 'drugo' }));
  assert.equal(payees.length, 2);
  assert.equal(findPayee(payees, 'acme', 'income').categoryId, 'placa');
  assert.equal(findPayee(payees, 'acme', 'expense').categoryId, 'drugo');
});

test('pogoste trgovine in predlogi med tipkanjem', () => {
  const payees = payeesFromTransactions([
    tx({ payee: 'Hofer', date: '2026-09-01' }), tx({ payee: 'Hofer', date: '2026-09-08' }), tx({ payee: 'Hofer', date: '2026-09-15' }),
    tx({ payee: 'Petrol', date: '2026-09-20', categoryId: 'promet' }),
    tx({ payee: 'Lidl', date: '2026-09-25' }),
    tx({ payee: 'Hotel Union', date: '2026-08-01', categoryId: 'prosti' }),
    tx({ payee: 'Plača', type: 'income', date: '2026-09-10', categoryId: 'placa' }),
  ]);
  assert.deepEqual(topPayees(payees, 'expense', 3).map((p) => p.name), ['Hofer', 'Lidl', 'Petrol']);
  assert.deepEqual(topPayees(payees, 'income').map((p) => p.name), ['Plača']);
  assert.deepEqual(suggestPayees(payees, 'expense', 'ho').map((p) => p.name), ['Hofer', 'Hotel Union']);
  assert.deepEqual(suggestPayees(payees, 'expense', 'tro').map((p) => p.name), ['Petrol']);
  assert.deepEqual(suggestPayees(payees, 'expense', ' '), []);
});

test('uvožena kopija brez seznama trgovin ga dobi iz zgodovine', () => {
  const old = { ...freshState(), transactions: [tx(), tx({ id: 't2', payee: 'Lidl' })] };
  delete old.payees;
  const state = reducer(freshState(), { type: 'state/replace', state: old });
  assert.deepEqual(state.payees.map((p) => p.name).sort(), ['Hofer', 'Lidl']);
});

test('znesek: slovenski in angleški zapis, brez ugibanja', () => {
  assert.equal(parseAmount('12,5'), 12.5);
  assert.equal(parseAmount('12.50'), 12.5);
  assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount(' 7 € '), 7);
  for (const bad of ['', 'abc', '0', '-5', '12,555', '1.234', '1,2,3']) assert.equal(parseAmount(bad), null, bad);
});

/* ---------- redni stroški ---------- */

const rule = (over) => ({ id: 'r1', name: 'Najemnina', type: 'expense', amount: 500, accountId: 'trr', categoryId: 'stan', frequency: 'monthly', nextDate: '2026-08-01', active: true, ...over });
const withRules = (...rules) => ({ ...freshState(), accounts: [{ id: 'trr', name: 'TRR', type: 'checking', startingBalance: 0 }], payees: [], recurring: rules });

test('naslednji datum: mesečno pravilo se drži svojega dne tudi čez krajše mesece', () => {
  const r = rule({ anchorDay: 31 });
  assert.equal(nextOccurrence(r, '2027-01-31'), '2027-02-28');
  assert.equal(nextOccurrence(r, '2027-02-28'), '2027-03-31');
  assert.equal(nextOccurrence(r, '2027-03-31'), '2027-04-30');
  assert.equal(nextOccurrence(rule({ anchorDay: 15 }), '2026-12-15'), '2027-01-15');
  assert.equal(nextOccurrence(rule({ frequency: 'weekly' }), '2026-12-28'), '2027-01-04');
  assert.equal(nextOccurrence(rule({ frequency: 'yearly', anchorDay: 29 }), '2028-02-29'), '2029-02-28');
});

test('zapadli redni stroški se vpišejo sami, tudi zamujeni meseci, in pravilo se premakne naprej', () => {
  const start = withRules(rule(), rule({ id: 'r2', name: 'Spotify', amount: 9.99, nextDate: '2026-10-03', categoryId: 'narocnine' }));
  const state = reducer(start, { type: 'recurring/run', today: '2026-10-03' });

  assert.deepEqual(state.transactions.map((t) => [t.date, t.payee, t.amount]), [
    ['2026-08-01', 'Najemnina', 500], ['2026-09-01', 'Najemnina', 500], ['2026-10-01', 'Najemnina', 500],
    ['2026-10-03', 'Spotify', 9.99],
  ]);
  assert.ok(state.transactions.every((t) => t.type === 'expense' && t.accountId === 'trr' && t.recurringId));
  assert.deepEqual(state.recurring.map((r) => r.nextDate), ['2026-11-01', '2026-11-03']);
  // Redni stroški ne gredo med pogoste trgovine hitrega vnosa.
  assert.deepEqual(state.payees, []);

  // Drugi zagon isti dan ne vpiše ničesar in vrne isto stanje.
  assert.equal(reducer(state, { type: 'recurring/run', today: '2026-10-03' }), state);
});

test('prihodnje pravilo, pavza in pravilo brez računa se ne vpišejo', () => {
  const start = withRules(
    rule({ nextDate: '2026-11-01' }),
    rule({ id: 'r2', active: false }),
    rule({ id: 'r3', name: 'Zavarovanje', accountId: 'izbrisan' }),
    rule({ id: 'r4', name: 'Nič', amount: 0 }),
  );
  assert.equal(reducer(start, { type: 'recurring/run', today: '2026-10-03' }), start);
  // Kar je zapadlo, a se ne da vpisati, pogled pokaže z razlogom.
  assert.deepEqual(blockedRecurring(start, '2026-10-03').map((r) => r.name), ['Zavarovanje', 'Nič']);
});

test('napačno vpisano leto ne zasuje sledilnika: največ MAX_CATCH_UP vpisov na pravilo', () => {
  const { state, posted } = postDueRecurring(withRules(rule({ frequency: 'weekly', nextDate: '2020-01-06' })), '2026-10-03');
  assert.equal(posted.length, MAX_CATCH_UP);
  assert.ok(state.recurring[0].nextDate > '2026-10-03');
});

/* ---------- pregled meseca ---------- */

const pregled = () => ({
  ...freshState(),
  accounts: [{ id: 'trr', name: 'TRR', type: 'checking', startingBalance: 0 }],
  categories: [
    { id: 'hrana', name: 'Hrana', type: 'expense', color: '#d97706' },
    { id: 'stan', name: 'Stanovanje', type: 'expense', color: '#2563eb' },
    { id: 'placa', name: 'Plača', type: 'income', color: '#059669' },
  ],
  budgets: [{ id: 'b1', categoryId: 'hrana', monthlyLimit: 300 }],
  payees: [],
  transactions: [
    tx({ id: 'a', date: '2026-09-01', amount: 500, payee: 'Najemnina', categoryId: 'stan', recurringId: 'r1' }),
    tx({ id: 'b', date: '2026-09-02', amount: 40, payee: 'Hofer' }),
    tx({ id: 'c', date: '2026-09-20', amount: 60, payee: 'Lidl' }),
    tx({ id: 'd', date: '2026-10-01', amount: 500, payee: 'Najemnina', categoryId: 'stan', recurringId: 'r1' }),
    tx({ id: 'e', date: '2026-10-02', amount: 25, payee: 'Hofer' }),
    tx({ id: 'f', date: '2026-10-03', amount: 15.5, payee: 'hofer' }),
    tx({ id: 'g', date: '2026-10-03', amount: 9, payee: '' }),
    tx({ id: 'h', date: '2026-10-03', amount: 2000, type: 'income', payee: 'Acme', categoryId: 'placa' }),
    tx({ id: 'i', date: '2026-10-03', amount: 300, type: 'transfer', payee: '' }),
  ],
  recurring: [
    rule({ id: 'r1', nextDate: '2026-11-01', anchorDay: 1 }),
    rule({ id: 'r2', name: 'Spotify', amount: 9.99, nextDate: '2026-10-15', anchorDay: 15 }),
    rule({ id: 'r3', name: 'Telovadba', amount: 12, frequency: 'weekly', nextDate: '2026-10-05' }),
    rule({ id: 'r4', name: 'Pavza', amount: 99, nextDate: '2026-10-10', active: false }),
  ],
});

test('mesec: imena, premik in vsote brez prenosov', () => {
  assert.equal(monthName('2026-10'), 'oktober');
  assert.equal(monthName('2026-09', 'gen'), 'septembra');
  assert.equal(monthName('2026-10', 'loc'), 'oktobru');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.deepEqual(monthTotals(pregled().transactions, '2026-10'), { expense: 549.5, income: 2000 });
  assert.deepEqual(monthTotals(pregled().transactions, '2026-10', 2), { expense: 525, income: 0 });
  assert.deepEqual(cumulativeSpend(pregled().transactions, '2026-10', 3), [500, 525, 549.5]);
});

test('pregled tekočega meseca se primerja s prejšnjim do istega dne', () => {
  const o = monthOverview(pregled(), '2026-10', '2026-10-03');
  assert.equal(o.isCurrent, true);
  assert.equal(o.expense, 549.5);
  assert.equal(o.income, 2000);
  assert.equal(o.net, 1450.5);
  // Do 3. septembra je bilo porabljenih 540, ne 600 kot v celem septembru.
  assert.deepEqual([o.compare.basis, o.compare.day, o.compare.prevExpense], ['toDate', 3, 540]);
  assert.equal(Math.round(o.compare.pct * 10) / 10, 1.8);
  assert.equal(o.current.length, 3);
  assert.equal(o.previous.length, 30);
  assert.equal(o.previous.at(-1), 600);
  assert.equal(o.count, 5, 'prenos ni vnos porabe');
});

test('pregled preteklega meseca se primerja s celim mesecem prej in nima prihajajočih stroškov', () => {
  const o = monthOverview(pregled(), '2026-09', '2026-10-03');
  assert.equal(o.isCurrent, false);
  assert.equal(o.lastDay, 30);
  assert.deepEqual([o.compare.basis, o.compare.prevExpense, o.compare.pct], ['full', 0, null]);
  assert.deepEqual(o.upcoming, []);
});

test('za kaj in kje: kategorije z deležem in mejo, trgovine brez rednih stroškov', () => {
  const cats = categoryBreakdown(pregled(), '2026-10');
  assert.deepEqual(cats.map((c) => [c.name, c.value, c.count, c.limit]), [['Stanovanje', 500, 1, 0], ['Hrana', 49.5, 3, 300]]);
  assert.equal(Math.round(cats[0].share * 1000), 910);
  // "Hofer" in "hofer" sta ista trgovina; najemnina je redni strošek, vnos brez trgovine se ne šteje.
  assert.deepEqual(payeeBreakdown(pregled().transactions, '2026-10'), [{ name: 'Hofer', value: 40.5, count: 2 }]);
});

test('še pride ta mesec: redni stroški po današnjem dnevu do konca meseca', () => {
  const up = upcomingRecurring(pregled(), '2026-10-03', '2026-10-31');
  assert.deepEqual(up.map((x) => [x.date, x.name]), [
    ['2026-10-05', 'Telovadba'], ['2026-10-12', 'Telovadba'], ['2026-10-15', 'Spotify'], ['2026-10-19', 'Telovadba'], ['2026-10-26', 'Telovadba'],
  ]);
  const o = monthOverview(pregled(), '2026-10', '2026-10-03');
  assert.equal(Math.round(o.upcomingExpense * 100) / 100, 57.99);
  assert.equal(o.totalBudget, 300);
});

// Prebere nestisnjen arhiv zip iz izvoza nazaj v { ime: besedilo } in sproti preveri CRC vsake datoteke.
function odpriZip(bajti) {
  const v = new DataView(bajti.buffer, bajti.byteOffset, bajti.byteLength);
  const besedilo = (od, dolzina) => new TextDecoder().decode(bajti.subarray(od, od + dolzina));
  const datoteke = {};
  let o = 0;
  while (v.getUint32(o, true) === 0x04034b50) {
    const velikost = v.getUint32(o + 18, true);
    const dolzinaImena = v.getUint16(o + 26, true);
    const ime = besedilo(o + 30, dolzinaImena);
    const zacetek = o + 30 + dolzinaImena;
    assert.equal(crc32(bajti.subarray(zacetek, zacetek + velikost)), v.getUint32(o + 14, true), `CRC ${ime}`);
    datoteke[ime] = besedilo(zacetek, velikost);
    o = zacetek + velikost;
  }
  assert.equal(v.getUint32(bajti.length - 22, true), 0x06054b50, 'konec arhiva');
  assert.equal(v.getUint16(bajti.length - 12, true), Object.keys(datoteke).length, 'vse datoteke so v imeniku');
  return datoteke;
}

test('izvoz v Excel: CRC-32 kot ga zahteva zip', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('izvoz v Excel: mesečni povzetek pred transakcijami, prenosi niso ne prihodek ne odhodek', () => {
  const state = { ...freshState(), transactions: [
    tx({ id: 'a', date: '2026-10-02', amount: 23.4 }),
    tx({ id: 'b', date: '2026-10-03', type: 'income', amount: 1500, payee: 'Plača', categoryId: 'placa' }),
    tx({ id: 'c', date: '2026-09-30', amount: 100 }),
    tx({ id: 'd', date: '2026-09-12', type: 'transfer', amount: 300, transferToAccountId: 'gotovina' }),
  ] };
  const listi = excelSheets(state);
  assert.deepEqual(listi.slice(0, 2).map((l) => l.name), ['Po mesecih', 'Transakcije']);
  assert.deepEqual(listi[0].rows, [
    { Mesec: 'Oktober 2026', 'Prihodki (EUR)': 1500, 'Odhodki (EUR)': 23.4, 'Ostane (EUR)': 1476.6 },
    { Mesec: 'September 2026', 'Prihodki (EUR)': 0, 'Odhodki (EUR)': 100, 'Ostane (EUR)': -100 },
  ]);
});

test('izvoz v Excel: prava datoteka .xlsx s krepko glavo, datumi kot datumi in zneski kot števila', () => {
  const state = { ...freshState(), transactions: [
    tx({ id: 'a', date: '2026-10-02', amount: 23.4, payee: 'Hofer & Co <1>' }),
    tx({ id: 'b', date: '2026-10-03', type: 'income', amount: 1500, payee: 'Plača', categoryId: 'placa' }),
    tx({ id: 'c', date: '2026-09-30', amount: 100 }),
  ] };
  const listi = excelSheets(state);
  const d = odpriZip(xlsx(listi));
  assert.ok(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml'].every((ime) => ime in d));
  listi.forEach((l, i) => {
    assert.ok(`xl/worksheets/sheet${i + 1}.xml` in d, l.name);
    assert.ok(d['[Content_Types].xml'].includes(`/xl/worksheets/sheet${i + 1}.xml`));
    assert.ok(d['xl/workbook.xml'].includes(`<sheet name="${l.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`));
  });

  const povzetek = d['xl/worksheets/sheet1.xml'];
  assert.ok(povzetek.includes('<c r="A1" s="1" t="inlineStr"><is><t>Mesec</t></is></c>'), 'krepka glava');
  assert.match(povzetek, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/, 'glava ostane na vrhu');
  assert.ok(povzetek.includes('<c r="A4" s="4" t="inlineStr"><is><t>Skupaj</t></is></c>'), 'vrstica Skupaj');
  assert.ok(povzetek.includes('<c r="B4" s="5"><f>SUM(B2:B3)</f><v>1500</v></c>'), 'seštevek prihodkov kot formula');
  assert.ok(povzetek.includes('<c r="D3" s="3"><v>-100</v></c>'), 'zneski kot števila');

  const transakcije = d['xl/worksheets/sheet2.xml'];
  assert.ok(transakcije.includes('<c r="A2" s="2"><v>46298</v></c>'), '3. 10. 2026 kot datum');
  assert.ok(transakcije.includes('<v>-23.4</v>'), 'odhodek kot negativno število');
  assert.ok(transakcije.includes('Hofer &amp; Co &lt;1&gt;'), 'posebni znaki');
  assert.ok(transakcije.includes('<autoFilter ref="A1:G4"/>'), 'filter na transakcijah');
  assert.ok(d['xl/workbook.xml'].includes(`<definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'Transakcije'!$A$1:$G$4</definedName>`));
});

test('opomnik za varnostno kopijo: ob prvem vnosu in po tednu dni brez kopije', () => {
  const prazno = freshState();
  const zVnosom = { ...freshState(), transactions: [tx()] };
  assert.equal(potrebnaKopija(prazno, null, '2026-10-18'), false, 'brez vnosov ni kaj shraniti');
  assert.equal(potrebnaKopija({ ...freshState(), transactions: [tx({ demo: true })] }, null, '2026-10-18'), false, 'testni podatki ne štejejo');
  assert.equal(potrebnaKopija(zVnosom, null, '2026-10-18'), true);
  assert.equal(potrebnaKopija(zVnosom, '2026-10-12', '2026-10-18'), false);
  assert.equal(potrebnaKopija(zVnosom, '2026-10-11', '2026-10-18'), true);
});

// Najdeno 18. 10. 2026: preimenovanje trgovine v Nastavitvah je imelo /s+/g namesto /\s+/g in je vsako
// malo črko "s" zamenjalo s presledkom ("Lekarna Moste" je postala "Lekarna Mo te").
test('18. 10. 2026: čisto ime trgovine ohrani črke s in strne presledke', () => {
  assert.equal(cistoIme('  Lekarna   Moste '), 'Lekarna Moste');
  assert.equal(cistoIme('Spar\tSupermarket'), 'Spar Supermarket');
  assert.equal(cistoIme(''), '');
  assert.equal(cistoIme(undefined), '');
});

test('koledar porabe: odhodki po dnevih meseca, brez prihodkov, prenosov in drugih mesecev', () => {
  const dni = dnevnaPoraba([
    tx({ date: '2026-10-03', amount: 10 }), tx({ date: '2026-10-03', amount: 2.5 }), tx({ date: '2026-10-05', amount: 7 }),
    tx({ date: '2026-10-05', type: 'income', amount: 1000 }), tx({ date: '2026-10-06', type: 'transfer', amount: 300 }),
    tx({ date: '2026-09-30', amount: 99 }),
  ], '2026-10');
  assert.equal(dni.length, 31);
  assert.equal(dni[2], 12.5);
  assert.equal(dni[4], 7);
  assert.equal(dni[5], 0);
  assert.equal(dni.reduce((s, v) => s + v, 0), 19.5);
});

test('stopnje barve v koledarju: četrtine dni s porabo, en velik strošek ne zatemni ostalih', () => {
  assert.deepEqual(stopnjePorabe([0, 10, 20, 30, 40]), [0, 1, 2, 3, 4]);
  assert.deepEqual(stopnjePorabe([650, 10, 12, 15, 0]), [4, 1, 2, 3, 0], 'najemnina je najtemnejša, drugi dnevi ostanejo ločeni');
  assert.deepEqual(stopnjePorabe([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(stopnjePorabe([0, 25, 25]), [0, 2, 2], 'enaki zneski dobijo srednjo stopnjo');
});

test('tedni v mesecu: od ponedeljka do nedelje, robna tedna obrezana na mesec', () => {
  // 1. 10. 2026 je četrtek, 31. 10. 2026 sobota.
  const tedni = tedenskaPoraba([tx({ date: '2026-10-02', amount: 20 }), tx({ date: '2026-10-05', amount: 5 }), tx({ date: '2026-10-31', amount: 8 })], '2026-10');
  assert.deepEqual(tedni.map((t) => [t.od, t.do, t.dni]), [[1, 4, 4], [5, 11, 7], [12, 18, 7], [19, 25, 7], [26, 31, 6]]);
  assert.deepEqual(tedni.map((t) => t.value), [20, 5, 0, 0, 8]);
});

test('meseci za primerjavo: zadnjih n mesecev do izbranega, od najstarejšega', () => {
  const meseci = mesecnaPoraba([tx({ date: '2026-08-10', amount: 100 }), tx({ date: '2026-10-01', amount: 40 }), tx({ date: '2026-10-02', type: 'income', amount: 900 })], '2026-10', 3);
  assert.deepEqual(meseci, [{ ym: '2026-08', value: 100 }, { ym: '2026-09', value: 0 }, { ym: '2026-10', value: 40 }]);
});

// Avtor, 19. 10. 2026: "Ker sem v aplikacijo že vpisoval številke, pri posodobitvi nočem, da se mi vse izbriše."
test('posodobitev ohrani shranjene vnose: stari zapis brez izbire pregleda dobi privzeto izbiro', () => {
  const star = { ...freshState(), transactions: [tx(), tx({ id: 't2', amount: 8 })], settings: { currency: 'EUR', locale: 'sl-SI', firstDayOfMonth: 1, onboarded: true } };
  delete star.payees;
  const nalozen = stanjeIzShrambe(JSON.stringify(star));
  assert.equal(nalozen.transactions.length, 2);
  assert.deepEqual(nalozen.transactions.map((t) => t.id), ['t', 't2']);
  assert.equal(nalozen.settings.onboarded, true, 'obstoječe nastavitve ostanejo');
  assert.deepEqual(pregledPripomockov(nalozen.settings), PRIVZETI_PREGLED);
  assert.equal(nalozen.payees.length, 1, 'trgovine se sestavijo iz vnosov');
  assert.equal(stanjeIzShrambe('ni json').transactions.length, 0, 'pokvarjen zapis da prazno stanje, ne napake');
  assert.equal(stanjeIzShrambe(null).transactions.length, 0);
});

test('pripomočki na pregledu: vklop in izklop v stalnem vrstnem redu, neznani se izpustijo', () => {
  assert.deepEqual(pregledPripomockov({ pregled: ['zadnji', 'neobstojec', 'poraba'] }), ['poraba', 'zadnji']);
  assert.deepEqual(pregledPripomockov({ pregled: [] }), [], 'prazen pregled je dovoljen');
  assert.deepEqual(pregledPripomockov({}), PRIVZETI_PREGLED);
  const z = preklopiPripomocek(['poraba', 'zadnji'], 'koledar');
  assert.deepEqual(z, ['poraba', 'zadnji', 'koledar']);
  assert.deepEqual(preklopiPripomocek(z, 'poraba'), ['zadnji', 'koledar']);
  assert.ok(PRIVZETI_PREGLED.every((id) => PRIPOMOCKI.includes(id)));
});

test('tema aplikacije: svetla in temna veljata vedno, sistemska sledi telefonu, brez izbire velja tema strani', () => {
  assert.equal(temaZaPrikaz('light', 'dark', true), 'light');
  assert.equal(temaZaPrikaz('dark', 'light', false), 'dark');
  assert.equal(temaZaPrikaz('system', 'light', true), 'dark', 'sistemska prezre temo strani');
  assert.equal(temaZaPrikaz('system', null, false), 'light');
  assert.equal(temaZaPrikaz(null, 'dark', false), 'dark', 'brez izbire kot doslej: tema strani');
  assert.equal(temaZaPrikaz(null, null, true), 'dark');
  assert.equal(temaZaPrikaz('neznano', null, false), 'light');
});

test('svetla tema aplikacije je bela, ne kremasta kot stran', () => {
  // Avtor, 21. 10. 2026: "ko dam na svetlo temo je aplikacija sivkasta". Stran ima podlago #F4F2EC.
  const beri = (pot) => readFileSync(new URL(pot, import.meta.url), 'utf8');
  assert.equal(BARVA_TEME.light, '#FFFFFF');
  const css = beri('./sledilnik.css');
  assert.match(css, /html\[data-theme='light'\] \{[^}]*--color-bg: #FFFFFF;/, 'podlaga aplikacije');
  assert.match(css, /html\[data-theme='light'\] \{[^}]*--color-surface: #FFFFFF;/, 'ploskve aplikacije');
  assert.ok(beri('../../pages/aplikacija/index.astro').includes(`<meta name="theme-color" content="${BARVA_TEME.light}" media="(prefers-color-scheme: light)" />`), 'vrstica telefona ob odprtju');
  // Zaslon ob zagonu je temen (avtor, 4. 11. 2026: belo ozadje ob odpiranju je "prevec intenzivno za oci").
  const manifest = JSON.parse(beri('../../../public/aplikacija/manifest.webmanifest'));
  assert.deepEqual([manifest.background_color, manifest.theme_color], [BARVA_TEME.dark, BARVA_TEME.dark], 'zaslon ob zagonu');
});

test('denarni tok: prihodki, odhodki od največjega navzdol kot koraki, na koncu kar ostane', () => {
  const kat = (id, value) => ({ id, label: id, value, color: '#000' });
  const tok = denarniTok([kat('placa', 6000), kat('drugo', 450)], [
    kat('hrana', 1500), kat('stanovanje', 2200), kat('promet', 500), kat('prosti', 460), kat('oblacila', 230), kat('zdravje', 170), kat('racuni', 150), kat('ostalo', 70),
  ]);
  assert.equal(tok.prihodki, 6450);
  assert.equal(tok.odhodki, 5280);
  assert.equal(tok.ostane, 1170);
  assert.deepEqual(tok.koraki.map((k) => k.label), ['stanovanje', 'hrana', 'promet', 'prosti', 'oblacila', 'zdravje', 'Ostalo']);
  assert.deepEqual(tok.koraki[0], { id: 'stanovanje', label: 'stanovanje', value: 2200, color: '#000', od: 6450, do: 4250 });
  assert.deepEqual(tok.koraki[6], { id: 'ostalo-skupaj', label: 'Ostalo', value: 220, count: 2, od: 1390, do: 1170 }, 'zadnji dve kategoriji skupaj');
  assert.deepEqual([tok.min, tok.max], [0, 6450]);
});

test('denarni tok: sedem kategorij ostane vseh sedem, ena sama se ne skrije v Ostalo', () => {
  const kat = (id, value) => ({ id, label: id, value });
  const sedem = denarniTok([kat('placa', 1000)], [1, 2, 3, 4, 5, 6, 7].map((v) => kat(`k${v}`, v * 10)));
  assert.equal(sedem.koraki.length, 7);
  assert.ok(!sedem.koraki.some((k) => k.label === 'Ostalo'));
  assert.equal(denarniTok([kat('placa', 1000)], [kat('a', 0), kat('b', 5)]).koraki.length, 1, 'kategorije brez porabe ne štejejo');
});

test('denarni tok: ko so odhodki višji od prihodkov ali prihodkov ni, gre os pod nič', () => {
  const kat = (id, value) => ({ id, label: id, value });
  const vec = denarniTok([kat('placa', 1000)], [kat('a', 700), kat('b', 500)]);
  assert.equal(vec.ostane, -200);
  assert.deepEqual(vec.koraki.map((k) => [k.od, k.do]), [[1000, 300], [300, -200]]);
  assert.deepEqual([vec.min, vec.max], [-200, 1000]);

  const brez = denarniTok([], [kat('a', 50)]);
  assert.deepEqual([brez.prihodki, brez.ostane, brez.min, brez.max], [0, -50, -50, 0]);
  assert.equal(denarniTok([], []), null, 'brez podatkov ni grafa');
});

test('trenutno stanje računa: vpisano stanje velja danes, vnosi od zdaj naprej ga spreminjajo', () => {
  // Avtor, 4. 11. 2026: "bolje bi bilo da bi to bilo trenutno stanje in od danes naprej odsteva stroske".
  let state = { ...freshState(), accounts: [{ id: 'trr', name: 'TRR', type: 'checking', startingBalance: 1900 }, { id: 'var', name: 'Varčevanje', type: 'savings', startingBalance: 0 }], transactions: [
    tx({ id: 'a', amount: 300 }),
    tx({ id: 'b', type: 'income', amount: 100, categoryId: 'placa' }),
    tx({ id: 'c', type: 'transfer', amount: 50, transferToAccountId: 'var' }),
  ] };
  assert.equal(accountBalance(state, 'trr'), 1650);
  const zacetno = zacetnoZaStanje(state, 'trr', 1569.04);
  assert.equal(zacetno, 1819.04);
  state = reducer(state, { type: 'account/update', account: { ...state.accounts[0], startingBalance: zacetno } });
  assert.equal(Math.round(accountBalance(state, 'trr') * 100) / 100, 1569.04, 'stanje je točno vpisani znesek');
  state = reducer(state, { type: 'tx/add', tx: tx({ id: 'd', amount: 13.23 }) });
  assert.equal(Math.round(accountBalance(state, 'trr') * 100) / 100, 1555.81, 'nov odhodek ga zmanjša');
  assert.equal(zacetnoZaStanje(state, 'trr', 1555.81), zacetno, 'nespremenjeno stanje ne premakne začetnega');
  assert.equal(zacetnoZaStanje(state, 'nov', 250), 250, 'nov račun brez vnosov');
});

test('trenutno stanje računa: vejica, ločilo tisočic, nič in minus (prekoračen račun)', () => {
  assert.equal(parseStanje('1.569,04'), 1569.04);
  assert.equal(parseStanje('1569.04 €'), 1569.04);
  assert.equal(parseStanje('-25,5'), -25.5);
  assert.equal(parseStanje('−25,5'), -25.5);
  assert.equal(parseStanje(''), 0);
  assert.equal(parseStanje('0'), 0);
  assert.equal(parseStanje('abc'), null);
  assert.equal(parseStanje('12,345'), null);
});

test('uskladitev s stanjem na banki: razlika postane vnos v kategoriji Uskladitev in stanje se ujema', () => {
  // Avtor, 4. 11. 2026: razliko, ko pozabiš račun ali zaokrožiš znesek, "nekako drugače označil".
  let state = { ...freshState(), accounts: [{ id: 'trr', name: 'TRR', type: 'checking', startingBalance: 1000 }], payees: [], transactions: [tx({ id: 'a', amount: 100 })] };
  assert.equal(uskladitevStanja(state, 'trr', 900, '2026-11-30'), null, 'brez razlike ni vnosa');

  const manjka = uskladitevStanja(state, 'trr', 876.6, '2026-11-30');
  assert.equal(manjka.razlika, -23.4);
  assert.deepEqual({ ...manjka.tx, id: 'x' }, {
    id: 'x', date: '2026-11-30', type: 'expense', amount: 23.4, accountId: 'trr', transferToAccountId: '',
    categoryId: 'uskladitev-odhodek', payee: '', notes: 'Razlika ob uskladitvi s stanjem na banki', tags: [],
  });
  assert.deepEqual(manjka.kategorija, { id: 'uskladitev-odhodek', name: 'Uskladitev', type: 'expense', color: '#78716c', archived: false });
  state = reducer(state, { type: 'category/add', category: manjka.kategorija });
  state = reducer(state, { type: 'tx/add', tx: manjka.tx });
  assert.equal(Math.round(accountBalance(state, 'trr') * 100) / 100, 876.6, 'stanje je zdaj dejansko');
  assert.deepEqual(state.payees, [], 'uskladitev ni trgovina za hitri vnos');
  assert.equal(uskladitevStanja(state, 'trr', 800, '2026-12-31').kategorija, null, 'kategorija že obstaja');

  const vec = uskladitevStanja(state, 'trr', 900, '2026-12-31');
  assert.deepEqual([vec.razlika, vec.tx.type, vec.tx.amount, vec.tx.categoryId, vec.kategorija.type], [23.4, 'income', 23.4, 'uskladitev-prihodek', 'income']);
});

test('Drugo dobi močnejšo barvo, če ima še staro privzeto sivo; barva, ki jo je izbral uporabnik, ostane', () => {
  // Avtor, 4. 11. 2026: "dodaš malo močnejšo barvo za drugo ker se res slabo vidi".
  const nalozi = (barva) => stanjeIzShrambe(JSON.stringify({ ...freshState(), transactions: [tx()], categories: [
    { id: 'd', name: 'Drugo', type: 'expense', color: barva, archived: false },
    { id: 'h', name: 'Hrana', type: 'expense', color: '#64748b', archived: false },
  ] }));
  assert.equal(nalozi('#64748b').categories[0].color, '#0891b2');
  assert.equal(nalozi('#64748b').categories[1].color, '#64748b', 'druge kategorije ostanejo');
  assert.equal(nalozi('#64748b').transactions.length, 1, 'vnosi ostanejo');
  assert.equal(nalozi('#e11d48').categories[0].color, '#e11d48', 'izbrana barva ostane');
  assert.equal(freshState().categories.find((c) => c.name === 'Drugo').color, '#0891b2', 'tudi nov uporabnik');
});

test('slike računov: pomanjšanje na 1600 točk po daljši stranici, manjše ostanejo', () => {
  // Avtor, 4. 11. 2026: slika računa za pomembne nakupe, "za npr uveljavljanje garancije".
  assert.deepEqual(velikostSlike(4000, 3000), { w: 1600, h: 1200 });
  assert.deepEqual(velikostSlike(3000, 4000), { w: 1200, h: 1600 });
  assert.deepEqual(velikostSlike(800, 600), { w: 800, h: 600 });
});

test('slike računov: odvečne so samo slike, ki jih ne uporablja nobena transakcija', () => {
  const vnosi = [tx({ id: 'a', slike: ['s1', 's2'] }), tx({ id: 'b' }), tx({ id: 'c', slike: ['s3'] })];
  assert.deepEqual(oznakeSlik({ transactions: vnosi }), ['s1', 's2', 's3']);
  assert.deepEqual(nepotrebneSlike(['s1', 's2', 's3', 's9'], vnosi), ['s9']);
  assert.deepEqual(nepotrebneSlike([], vnosi), []);
});

test('slike računov: varnostna kopija jih vsebuje, uvoz jih loči od vnosov', () => {
  const state = { ...freshState(), transactions: [tx({ id: 'a', slike: ['s1'] })] };
  assert.equal(kopijaSSlikami(state, {}), state, 'brez slik je kopija enaka kot doslej');
  const kopija = JSON.parse(JSON.stringify(kopijaSSlikami(state, { s1: 'data:image/jpeg;base64,AAAA' })));
  assert.equal(kopija.version, 1);
  const { stanje, slike } = razdeliKopijo(kopija);
  assert.deepEqual(slike, { s1: 'data:image/jpeg;base64,AAAA' });
  assert.equal('slike' in stanje, false, 'slike ne gredo v shrambo vnosov');
  assert.deepEqual(stanje.transactions[0].slike, ['s1']);
  assert.deepEqual(razdeliKopijo(JSON.parse(JSON.stringify(state))).slike, {}, 'stara kopija brez slik');
});

test('ikone kategorij: pogosta imena dobijo svoj simbol, ožja imena pred širšimi', () => {
  // Avtor, 14. 12. 2026: "za pijačo simbol P ki deluje kot parking in ni tako samoumeven".
  const odhodek = (name) => ikonaKategorije({ name }, 'expense');
  const pricakovano = {
    'Pijača': 'kozarec', 'Kava': 'skodelica', 'Kavarna': 'skodelica', 'Restavracije': 'pribor', 'Parkirnina': 'parking',
    'Gorivo': 'gorivo', 'Javni prevoz': 'avtobus', 'Promet': 'avto', 'Stanovanje': 'dom', 'Hrana & gospodinjstvo': 'kosarica',
    'Elektronika': 'prenosnik', 'Računalnik': 'prenosnik', 'Elektrika': 'strela', 'Voda': 'kapljica', 'Telefon': 'telefon',
    'Internet': 'wifi', 'Računi & naročnine': 'racun', 'Naročnine': 'ponavljanje', 'Zdravje': 'kriz', 'Lekarna': 'tableta',
    'Zavarovanje': 'scit', 'Šport': 'utez', 'Potovanja': 'letalo', 'Prosti čas': 'vstopnica', 'Oblačila': 'majica',
    'Izobraževanje': 'kapa', 'Knjige': 'knjiga', 'Frizer': 'skarje', 'Hišni ljubljenčki': 'tacka', 'Darila': 'darilo',
    'Dobrodelnost': 'srce', 'Davki & prispevki': 'ustanova', 'Naložbe': 'rast', 'Drugo': 'drugo', 'Uskladitev': 'tehtnica',
  };
  for (const [ime, ikona] of Object.entries(pricakovano)) assert.equal(odhodek(ime), ikona, ime);
  assert.equal(odhodek('Xyz'), null, 'neznano ime dobi začetnico');
  assert.equal(ikonaKategorije({ name: 'Najemnina' }, 'income'), 'kljuc');
  assert.equal(ikonaKategorije({ name: 'Najemnina' }, 'expense'), 'dom');
  assert.equal(ikonaKategorije({ name: 'Plača' }, 'income'), 'aktovka');
  assert.equal(ikonaKategorije({ name: 'Žepnina' }, 'income'), 'denarnica');
  assert.equal(ikonaKategorije({ name: 'Drugi prihodki' }, 'income'), 'prihodek');

  // Vsaka ikona iz pravil mora biti narisana v ikone.jsx.
  const ikone = readFileSync(new URL('./ikone.jsx', import.meta.url), 'utf8');
  for (const ikona of [...new Set(Object.values(pricakovano)), 'aktovka', 'kovanci', 'kljuc', 'denarnica', 'prihodek', 'prenos']) {
    assert.match(ikone, new RegExp(`^  ${ikona}: `, 'm'), ikona);
  }
});

test('povprečje na mesec v Poročilih: šteje samo meseci od prvega z vnosi naprej', () => {
  // Pri 6 mesecih, ko so vnosi šele od oktobra, je povprečje delilo s 6 namesto s 3 (14. 12. 2026).
  const meseci = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const vnosi = [tx({ id: 'a', date: '2026-10-03' }), tx({ id: 'b', date: '2026-12-01', type: 'income', amount: 100 })];
  assert.equal(mesecevZVnosi(vnosi, meseci), 3);
  assert.equal(mesecevZVnosi([tx({ id: 'c', date: '2026-08-15' })], meseci), 5, 'vmesni prazni meseci štejejo');
  assert.equal(mesecevZVnosi([tx({ id: 'd', date: '2026-05-01' })], meseci), 0, 'vnos pred obdobjem ne šteje');
  assert.equal(mesecevZVnosi([tx({ id: 'e', date: '2026-09-02', type: 'transfer', transferToAccountId: 'x' })], meseci), 0, 'prenos ni prihodek ne odhodek');
  assert.equal(mesecevZVnosi([], meseci), 0);
});

test('navodila za preizkus: zaklenjena s kodo, prava koda jih odklene, napačna ne', async () => {
  // Avtor, 14. 12. 2026: navodila naj bodo na strani dostopna "samo z neko kodo ki bi jim jo dal".
  const { zakleni, odkleni, pocistiKodo } = await import('./navodila.js');
  const zaklenjeno = await zakleni('<h2>Navodila</h2><p>Šumniki: čšž</p>', 'ab12-cd34');
  assert.ok(!JSON.stringify(zaklenjeno).includes('Navodila'), 'besedilo ni berljivo');
  assert.equal(await odkleni(zaklenjeno, 'AB12CD34'), '<h2>Navodila</h2><p>Šumniki: čšž</p>', 'velike črke in brez vezaja');
  assert.equal(await odkleni(zaklenjeno, ' ab12 cd34 '), '<h2>Navodila</h2><p>Šumniki: čšž</p>', 'presledki ne motijo');
  await assert.rejects(() => odkleni(zaklenjeno, 'AB12CD35'), 'napačna koda');
  assert.equal(pocistiKodo('sled-7q4m x'), 'SLED7Q4MX');
});

test('service worker: druge strani pod /aplikacija/ ne zamenjajo shranjene strani aplikacije', async () => {
  // Napaka (14. 12. 2026): vsaka stran pod /aplikacija/ se je shranila kot stran aplikacije, zato bi se brez
  // povezave namesto aplikacije odprla navodila za preizkus.
  const { runInNewContext } = await import('node:vm');
  const poslusalci = {};
  const shranjeno = [];
  const okolje = {
    self: { addEventListener: (vrsta, fn) => { poslusalci[vrsta] = fn; }, location: { origin: 'https://primer.si' } },
    caches: { open: async () => ({ put: async (kljuc) => { shranjeno.push(typeof kljuc === 'string' ? kljuc : new URL(kljuc.url).pathname); } }), match: async () => undefined },
    fetch: async () => new Response('<html></html>', { status: 200 }),
    Response, URL,
  };
  runInNewContext(readFileSync(new URL('../../../public/aplikacija/sw.js', import.meta.url), 'utf8'), okolje);
  const odpri = async (pot) => {
    let odgovor;
    poslusalci.fetch({ request: { method: 'GET', url: `https://primer.si${pot}`, mode: 'navigate' }, respondWith: (p) => { odgovor = p; } });
    await odgovor;
  };
  await odpri('/aplikacija/');
  await odpri('/aplikacija/preizkus/');
  assert.deepEqual(shranjeno, ['/aplikacija/', '/aplikacija/preizkus/']);
});

test('obdobja v Poročilih: zadnji teden, tekoči in prejšnji mesec ter zadnji meseci', () => {
  // Avtor, 17. 12. 2026: "dodaj izbiro prejsnji mesec, tekoci mesec in zadnji teden".
  assert.deepEqual(obdobjePorocila('teden', '2026-12-17'), { od: '2026-12-11', do: '2026-12-17', meseci: ['2026-12'], vObdobju: 'v zadnjih 7 dneh', kratko: true });
  assert.deepEqual(obdobjePorocila('teden', '2026-12-03').meseci, ['2026-11', '2026-12'], 'teden čez mejo meseca');
  assert.equal(obdobjePorocila('teden', '2026-12-03').od, '2026-11-27');
  assert.deepEqual(obdobjePorocila('mesec', '2026-12-17'), { od: '2026-12-01', do: '2026-12-31', meseci: ['2026-12'], vObdobju: 'ta mesec', kratko: true });
  assert.deepEqual(obdobjePorocila('prejsnji', '2026-12-17'), { od: '2026-11-01', do: '2026-11-30', meseci: ['2026-11'], vObdobju: 'prejšnji mesec', kratko: true });
  assert.equal(obdobjePorocila('prejsnji', '2027-01-05').od, '2026-12-01', 'januarja je prejšnji mesec december');
  assert.deepEqual(obdobjePorocila(3, '2026-12-17'), { od: '2026-10-01', do: '2026-12-31', meseci: ['2026-10', '2026-11', '2026-12'], vObdobju: 'v zadnjih 3 mesecih', kratko: false });
  assert.equal(obdobjePorocila('24', '2026-12-17').meseci.length, 24, 'število iz izbirnika kot besedilo');
});

test('vrstni red pripomočkov: uporabnik ga spremeni s premikanjem, izbira ostane ločena', () => {
  // Avtor, 17. 12. 2026: "če držim s prstom na enem ga lahko premikam naprej in nazaj in tako spreminjam zaporedje".
  assert.deepEqual(vrstniRedPripomockov({}), PRIPOMOCKI, 'brez lastnega reda kot doslej');
  const red = vrstniRedPripomockov({ vrstniRed: ['zadnji', 'neobstojec', 'poraba'] });
  assert.deepEqual(red.slice(0, 2), ['zadnji', 'poraba'], 'shranjeni red, neznani izpuščeni');
  assert.equal(red.length, PRIPOMOCKI.length, 'manjkajoči na koncu');
  assert.deepEqual(pregledPripomockov({ pregled: ['poraba', 'zadnji'], vrstniRed: ['zadnji', 'poraba'] }), ['zadnji', 'poraba'], 'pregled sledi redu');
  assert.deepEqual(pregledPripomockov({ pregled: ['poraba', 'zadnji'] }), ['poraba', 'zadnji']);
  assert.deepEqual(premakniPripomocek(['a', 'b', 'c', 'd'], 'd', 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(premakniPripomocek(['a', 'b', 'c', 'd'], 'a', 3), ['b', 'c', 'd', 'a']);
  assert.deepEqual(premakniPripomocek(['a', 'b'], 'x', 0), ['a', 'b'], 'neznan ostane brez sprememb');
});

test('vpogledi: deset korakov z nalogo, brez dolgih pomišljajev, gumbi le na obstoječe strani', async () => {
  // Avtor, 17. 12. 2026: "pri vpogledu bi napisal teh 10 tipov".
  const { NASVETI, OPOMBA } = await import('./nasveti.js');
  assert.equal(NASVETI.length, 10);
  for (const n of NASVETI) {
    assert.ok(n.naslov && n.naredi && n.vsebina.length, n.naslov);
    assert.ok(!JSON.stringify(n).includes('—'), `brez dolgega pomišljaja: ${n.naslov}`);
    if (n.pogled) assert.ok(['proracun', 'ponavljajoce', 'cilji', 'analiza', 'transakcije', 'zelje'].includes(n.pogled) && n.gumb, n.naslov);
  }
  assert.equal(OPOMBA, 'Izobraževalna vsebina, ne osebni finančni nasvet.');
});

test('prototip z nasveti dela na kopiji podatkov, prava aplikacija ostane nedotaknjena', () => {
  // Avtor, 17. 12. 2026: "naredi prototip tako da ne pokvariš originalne aplikacije".
  const mapa = new Map([['ei-tracker-v1', '{"version":1,"x":1}']]);
  const shramba = { getItem: (k) => (mapa.has(k) ? mapa.get(k) : null), setItem: (k, v) => mapa.set(k, v) };
  assert.equal(pripraviPrototip(shramba), true, 'prvič kopira');
  assert.equal(mapa.get(KLJUC_PROTOTIP), '{"version":1,"x":1}');
  mapa.set(KLJUC_PROTOTIP, '{"version":1,"x":2}');
  assert.equal(pripraviPrototip(shramba), false, 'obstoječe kopije ne prepiše');
  assert.equal(mapa.get(KLJUC_PROTOTIP), '{"version":1,"x":2}');
  assert.equal(pripraviPrototip(shramba, true), true, 'osvežitev na zahtevo');
  assert.equal(mapa.get(KLJUC_PROTOTIP), '{"version":1,"x":1}');
  assert.equal(mapa.get('ei-tracker-v1'), '{"version":1,"x":1}', 'pravi podatki ostanejo');
});

test('nasveti: dnevi opazovanja, redni stroški, 50/30/20, sklad in cilj', () => {
  assert.equal(dniOpazovanja([tx({ date: '2026-12-10' }), tx({ id: 'b', date: '2026-12-01', demo: true })], '2026-12-17'), 8, 'testni ne štejejo');
  assert.equal(dniOpazovanja([], '2026-12-17'), null);

  const redni = redniStroskiNaMesec([
    { id: 'a', name: 'Najemnina', type: 'expense', amount: 650, frequency: 'monthly', active: true },
    { id: 'b', name: 'Netflix', type: 'expense', amount: 13.99, frequency: 'monthly', active: true },
    { id: 'c', name: 'Zavarovanje', type: 'expense', amount: 240, frequency: 'yearly', active: true },
    { id: 'd', name: 'Fitnes', type: 'expense', amount: 10, frequency: 'weekly', active: true },
    { id: 'e', name: 'Ustavljeno', type: 'expense', amount: 99, frequency: 'monthly', active: false },
    { id: 'f', name: 'Plača', type: 'income', amount: 2000, frequency: 'monthly', active: true },
  ]);
  assert.deepEqual(redni.postavke.map((p) => [p.ime, p.naMesec]), [['Najemnina', 650], ['Fitnes', 43.33], ['Zavarovanje', 20], ['Netflix', 13.99]]);
  assert.equal(redni.naMesec, 727.32);
  assert.equal(redni.naLeto, 8727.88);

  assert.deepEqual(razdelitev503020(2150), { potrebe: 1075, zelje: 645, varcevanje: 430 });

  const state = { ...freshState(), transactions: [
    tx({ id: '1', date: '2026-09-05', amount: 900 }),
    tx({ id: '2', date: '2026-10-05', amount: 1100 }),
    tx({ id: '3', date: '2026-11-05', amount: 1000 }),
    tx({ id: '4', date: '2026-11-06', amount: 500, categoryId: 'nalozbe' }),
    tx({ id: '5', date: '2026-12-02', amount: 5000 }),
  ], categories: [...freshState().categories, { id: 'nalozbe', name: 'Naložbe', type: 'expense', color: '#059669' }] };
  assert.deepEqual(skladZaNujnePrimere(state, '2026-12-17'), { povprecje: 1000, od: 3000, do: 6000 }, 'zadnji trije polni meseci, brez naložb in tekočega meseca');
  assert.equal(skladZaNujnePrimere({ ...freshState(), transactions: [] }, '2026-12-17'), null);

  assert.equal(mesecnoZaCilj({ targetAmount: '1200', currentAmount: '0', deadline: '2027-06-17' }, '2026-12-17'), 200, '6 mesecev');
  assert.equal(mesecnoZaCilj({ targetAmount: '1200', currentAmount: '1200', deadline: '2027-06-17' }, '2026-12-17'), null, 'dosežen');
  assert.equal(mesecnoZaCilj({ targetAmount: '1200', currentAmount: '0', deadline: '' }, '2026-12-17'), null, 'brez roka');
});

test('prava aplikacija ostane brez prototipa, prototip je na svoji strani brez namestitve', () => {
  const beri = (pot) => readFileSync(new URL(pot, import.meta.url), 'utf8');
  const prava = beri('../../pages/aplikacija/index.astro');
  const prototip = beri('../../pages/aplikacija/prototip.astro');
  assert.ok(prava.includes('<Vrata client:only="react" />'), 'prava aplikacija dela na pravih podatkih');
  assert.ok(prototip.includes('<Vrata client:only="react" prototip />'));
  assert.ok(!prototip.includes('rel="manifest"') && !prototip.includes('serviceWorker.register'), 'prototip ni za namestitev in ne posega v delo brez povezave');
  assert.ok(prototip.includes('noindex'));
});

test('nasvet ob kliku odpre mesto v aplikaciji, kjer ga izvedeš, z izpolnjenim obrazcem', () => {
  const s = freshState();
  const trr = s.accounts.find((a) => a.type === 'checking');
  const varc = s.accounts.find((a) => a.type === 'savings');
  const placa = s.categories.find((c) => c.type === 'income');
  const [prva, druga] = s.categories.filter((c) => c.type === 'expense');
  s.transactions = [
    tx({ id: 'p', type: 'income', amount: 2150, date: '2026-12-05', accountId: trr.id, categoryId: placa.id }),
    tx({ id: 'o1', amount: 40, date: '2026-12-06', accountId: trr.id, categoryId: prva.id }),
    tx({ id: 'o2', amount: 300, date: '2026-12-07', accountId: trr.id, categoryId: druga.id }),
  ];
  const danes = '2026-12-17';

  // 1: odpre vnos, kjerkoli si
  assert.deepEqual(akcijaNasveta(1, s, danes, 'pregled'), { gumb: 'Vnesi strošek', namen: { vrsta: 'vnos' } });
  // 2: drugje odpre Proračun, na Proračunu mejo za kategorijo z največ porabe, ki še nima meje
  assert.deepEqual(akcijaNasveta(2, s, danes, 'pregled'), { gumb: 'Odpri Proračun', pogled: 'proracun' });
  assert.deepEqual(akcijaNasveta(2, s, danes, 'proracun').namen, { vrsta: 'meja', predloga: { categoryId: druga.id } });
  const zMejo = { ...s, budgets: [{ id: 'b', categoryId: druga.id, monthlyLimit: 200 }] };
  assert.equal(akcijaNasveta(2, zMejo, danes, 'proracun').namen.predloga.categoryId, prva.id);
  // 3: redni prenos 10 % prihodkov s TRR na varčevalni račun dan po plači, z opomnikom (avtor, 17. 12. 2026)
  assert.deepEqual(akcijaNasveta(3, s, danes, 'pregled'), { gumb: 'Nastavi redni prenos', pogled: 'ponavljajoce', namen: { vrsta: 'pravilo', predloga: { name: 'Najprej sebi', type: 'transfer', amount: '215', accountId: trr.id, transferToAccountId: varc.id, frequency: 'monthly', nextDate: '2027-01-06', nacin: 'opomnik' } } });
  const sPrenosom = { ...s, recurring: [{ id: 'x', type: 'transfer', active: true, accountId: trr.id, transferToAccountId: varc.id }] };
  assert.deepEqual(akcijaNasveta(3, sPrenosom, danes, 'pregled'), { gumb: 'Odpri Redne stroške', pogled: 'ponavljajoce' });
  assert.equal(akcijaNasveta(3, sPrenosom, danes, 'ponavljajoce'), null);
  const brezVarcevanja = { ...s, accounts: s.accounts.filter((a) => a.type !== 'savings') };
  assert.deepEqual(akcijaNasveta(3, brezVarcevanja, danes).namen, { vrsta: 'racun', predloga: { name: 'Varčevanje', type: 'savings' } });
  // 4: najprej račun za sklad, nato cilj zanj, potem samo Cilji; prenos iz koraka 3 ne gre na sklad
  assert.deepEqual(akcijaNasveta(4, s, danes).namen, { vrsta: 'racun', predloga: { name: 'Sklad za nujne primere', type: 'savings' } });
  const sSkladom = { ...s, accounts: [...s.accounts, { ...varc, id: 'sk', name: 'Sklad za nujne primere' }] };
  assert.deepEqual(akcijaNasveta(4, sSkladom, danes).namen, { vrsta: 'cilj', predloga: { name: 'Sklad za nujne primere', targetAmount: '1000', accountId: 'sk' } });
  assert.equal(akcijaNasveta(3, sSkladom, danes).namen.predloga.transferToAccountId, varc.id);
  const sCiljem = { ...sSkladom, goals: [{ id: 'g', name: 'Sklad za nujne primere' }] };
  assert.deepEqual(akcijaNasveta(4, sCiljem, danes, 'pregled'), { gumb: 'Odpri Cilje', pogled: 'cilji' });
  assert.equal(akcijaNasveta(4, sCiljem, danes, 'cilji'), null);
  // 5, 8, 10: obrazci za dolg in cilje
  assert.deepEqual(akcijaNasveta(5, s, danes).namen, { vrsta: 'racun', predloga: { type: 'loan', notes: 'Obrestna mera: ' } });
  assert.deepEqual(akcijaNasveta(8, s, danes).namen, { vrsta: 'cilj', predloga: {} });
  assert.equal(akcijaNasveta(10, s, danes).namen.vrsta, 'cilj');
  // 6 in 9 odpreta stran; na njej gumba ni. 7 odpre novo željo.
  assert.deepEqual(akcijaNasveta(6, s, danes, 'pregled'), { gumb: 'Odpri Redne stroške', pogled: 'ponavljajoce' });
  assert.equal(akcijaNasveta(6, s, danes, 'ponavljajoce'), null);
  assert.deepEqual(akcijaNasveta(9, s, danes, 'pregled'), { gumb: 'Odpri Analizo', pogled: 'analiza' });
  assert.deepEqual(akcijaNasveta(7, s, danes, 'pregled'), { gumb: 'Zapiši željo', pogled: 'zelje', namen: { vrsta: 'zelja' } });
  // Redni stroški imajo id, da nasvet odpre pravilo.
  assert.equal(redniStroskiNaMesec([{ id: 'n', name: 'Netflix', type: 'expense', amount: 14, frequency: 'monthly', active: true }]).postavke[0].id, 'n');
});

test('graf Meseci: vsi meseci od prvega vnosa do danes, izbrani mesec ne skrije poznejših', () => {
  // Avtor 17. 12. 2026: ob izbiri prejšnjega meseca so poznejši izginili iz grafa (graf je kazal šest mesecev do
  // izbranega). Zdaj so v grafu vedno vsi meseci do tega meseca, najmanj šest.
  const vnosi = [tx({ date: '2026-10-03', amount: 100 }), tx({ id: 'b', date: '2026-11-10', amount: 50 })];
  const zaOktober = mesecniStolpci(vnosi, '2026-12', '2026-10');
  assert.deepEqual(zaOktober.map((m) => m.ym), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual(zaOktober.map((m) => m.value), [0, 0, 0, 100, 50, 0]);
  assert.deepEqual(mesecniStolpci(vnosi, '2026-12', '2026-12'), zaOktober);
  // Starejši vnosi: od meseca prvega vnosa, tudi lani; prihodki ne štejejo v odhodke, mesec pa začnejo.
  const lani = mesecniStolpci([...vnosi, tx({ id: 'c', type: 'income', date: '2025-03-05', amount: 900 })], '2026-12', '2026-12');
  assert.equal(lani[0].ym, '2025-03');
  assert.equal(lani[0].value, 0);
  assert.equal(lani.length, 22);
  // Izbrani mesec pred prvim vnosom ali v prihodnosti je tudi v grafu.
  assert.equal(mesecniStolpci(vnosi, '2026-12', '2026-01')[0].ym, '2026-01');
  assert.equal(mesecniStolpci(vnosi, '2026-12', '2027-02').at(-1).ym, '2027-02');
});

test('redni prenos: z opomnikom ga potrdiš sam, ko je trajni nalog na banki, se vpiše sam', () => {
  // Avtor 17. 12. 2026: "bi uporabnika spomnil da more preložit in uporabnik samo potrdi če je to naredil ... ko pa
  // to avtomatizira na banki lahko preklopi na to da mu tudi v aplikaciji samo prenaša".
  const s = freshState();
  const trr = s.accounts.find((a) => a.type === 'checking');
  const varc = s.accounts.find((a) => a.type === 'savings');
  const pravilo = { id: 'r1', name: 'Najprej sebi', type: 'transfer', amount: 200, accountId: trr.id, transferToAccountId: varc.id, frequency: 'monthly', nextDate: '2026-12-06', anchorDay: 6, active: true, nacin: 'opomnik' };
  const st = { ...s, recurring: [pravilo] };

  // Opomnik se ne vpiše sam, pokaže se od dneva prenosa naprej.
  assert.equal(postDueRecurring(st, '2026-12-17').posted.length, 0);
  assert.deepEqual(opomnikiPrenosov(st, '2026-12-17').map((r) => r.id), ['r1']);
  assert.equal(opomnikiPrenosov(st, '2026-12-05').length, 0);

  // Preneseno: prenos z današnjim datumom, naslednji opomnik čez mesec.
  const po = reducer(st, { type: 'recurring/potrdi', id: 'r1', today: '2026-12-17', preneseno: true });
  const t = po.transactions.at(-1);
  assert.deepEqual([t.type, t.amount, t.accountId, t.transferToAccountId, t.date, t.recurringId, t.categoryId], ['transfer', 200, trr.id, varc.id, '2026-12-17', 'r1', null]);
  assert.equal(po.recurring[0].nextDate, '2027-01-06');
  assert.equal(opomnikiPrenosov(po, '2026-12-17').length, 0);
  assert.equal(accountBalance(po, varc.id), 200);

  // Preskoči: nič se ne vpiše, datum gre naprej.
  const preskok = reducer(st, { type: 'recurring/potrdi', id: 'r1', today: '2026-12-17', preneseno: false });
  assert.equal(preskok.transactions.length, 0);
  assert.equal(preskok.recurring[0].nextDate, '2027-01-06');

  // Samodejno (trajni nalog na banki): vpiše se sam kot prenos, opomnika ni.
  const samo = { ...st, recurring: [{ ...pravilo, nacin: 'samodejno' }] };
  const { posted } = postDueRecurring(samo, '2026-12-17');
  assert.deepEqual(posted.map((p) => [p.type, p.transferToAccountId, p.categoryId, p.date]), [['transfer', varc.id, null, '2026-12-06']]);
  assert.equal(opomnikiPrenosov(samo, '2026-12-17').length, 0);

  // Ciljnega računa ni več: nič se ne vpiše, pravilo je med tistimi, ki jih ni bilo mogoče vpisati.
  const brezCilja = { ...st, recurring: [{ ...pravilo, nacin: 'samodejno', transferToAccountId: 'izbrisan' }] };
  assert.equal(postDueRecurring(brezCilja, '2026-12-17').posted.length, 0);
  assert.equal(blockedRecurring(brezCilja, '2026-12-17').length, 1);
  assert.equal(opomnikiPrenosov({ ...brezCilja, recurring: [{ ...pravilo, transferToAccountId: 'izbrisan' }] }, '2026-12-17').length, 0);
});

test('dan po plači: naslednji dan po zadnjem prihodku, ta ali naslednji mesec', () => {
  const prihodek = (date) => tx({ id: date, type: 'income', date, amount: 2000 });
  assert.equal(danPoPlaci([prihodek('2026-12-05')], '2026-12-17'), '2027-01-06');
  assert.equal(danPoPlaci([prihodek('2026-11-25')], '2026-12-17'), '2026-12-26');
  // Plača zadnji dan v mesecu: prenos 1. v mesecu.
  assert.equal(danPoPlaci([prihodek('2026-11-30')], '2026-12-17'), '2027-01-01');
  // Šteje zadnji prihodek; brez prihodkov danes.
  assert.equal(danPoPlaci([prihodek('2026-11-25'), prihodek('2026-12-10')], '2026-12-17'), '2027-01-11');
  assert.equal(danPoPlaci([], '2026-12-17'), '2026-12-17');
});

test('seznam želja: odločiš se po 48 urah, opuščene štejejo kot prihranek', () => {
  const z = { id: 'z', ime: 'Slušalke', znesek: 120, dodano: '2026-12-17T10:00:00.000Z', stanje: 'caka' };
  assert.deepEqual(stanjeZelje(z, Date.parse('2026-12-17T10:00:00Z')), { preostaloUr: 48, lahko: false });
  assert.deepEqual(stanjeZelje(z, Date.parse('2026-12-18T16:30:00Z')), { preostaloUr: 18, lahko: false });
  assert.deepEqual(stanjeZelje(z, Date.parse('2026-12-19T10:00:00Z')), { preostaloUr: 0, lahko: true });
  // Ura naprave malo zaostaja za časom zapisa: nikoli več kot 48 ur (prej "čez 49 ur").
  assert.deepEqual(stanjeZelje(z, Date.parse('2026-12-17T09:30:00Z')), { preostaloUr: 48, lahko: false });
  assert.equal(prihranjenoZZeljami([
    { ...z, stanje: 'opusceno' }, { ...z, id: 'b', stanje: 'opusceno', znesek: null }, { ...z, id: 'c', stanje: 'kupljeno', znesek: 50 }, { ...z, id: 'd', znesek: 30 },
  ]), 120);

  // Deluje tudi na kopiji iz časa pred seznamom želja (brez zelje).
  const brez = { ...freshState() };
  delete brez.zelje;
  let st = reducer(brez, { type: 'zelja/add', zelja: z });
  assert.equal(st.zelje.length, 1);
  st = reducer(st, { type: 'zelja/update', zelja: { ...z, stanje: 'kupljeno', odlocitev: '2026-12-19' } });
  assert.equal(st.zelje[0].stanje, 'kupljeno');
  st = reducer(st, { type: 'zelja/remove', id: 'z' });
  assert.equal(st.zelje.length, 0);
  assert.deepEqual(stanjeIzShrambe(JSON.stringify({ ...brez })).zelje, []);
});

test('nasvet izgine šele, ko ga izvedeš: shranjen obrazec, ki ga je nasvet odprl', () => {
  // Avtor 17. 12. 2026: "tudi če ga ne izvršim in samo zaprem samodejno izgine ... odstrani se samo ko ga končaš ali
  // pa zapreš nasvete". Shranjen obrazec iz koraka "Naredi zdaj" konča korak; zaprt obrazec ga ne.
  assert.equal(koncaNasvet(3, { type: 'recurring/add', rule: { type: 'transfer' } }), true);
  assert.equal(koncaNasvet(3, { type: 'recurring/add', rule: { type: 'expense' } }), false);
  assert.equal(koncaNasvet(4, { type: 'account/add', account: {} }), true);
  assert.equal(koncaNasvet(5, { type: 'account/add', account: {} }), true);
  assert.equal(koncaNasvet(7, { type: 'zelja/add', zelja: {} }), true);
  assert.equal(koncaNasvet(8, { type: 'goal/add', goal: {} }), true);
  assert.equal(koncaNasvet(10, { type: 'goal/add', goal: {} }), true);
  // Drugo dejanje ne konča koraka; koraki, ki trajajo (30 dni, proračun, naročnine, tedenski pregled), se končajo z
  // oznako Opravljeno v Vpogledih.
  assert.equal(koncaNasvet(8, { type: 'account/add', account: {} }), false);
  for (const korak of [1, 2, 6, 9]) assert.equal(koncaNasvet(korak, { type: 'tx/add', tx: {} }), false);
  assert.equal(koncaNasvet(2, { type: 'budget/add', budget: {} }), false);
});

test('kam gre denar: kategorije in znotraj njih trgovine, vsote se ujemajo z odhodki meseca', () => {
  // Avtor 20. 12. 2026: "pri analizi bi rad videl kam dejansko gre denar".
  const state = {
    ...freshState(),
    categories: [
      { id: 'hrana', name: 'Hrana', type: 'expense', color: '#0a0' },
      { id: 'dom', name: 'Stanovanje', type: 'expense', color: '#00a' },
    ],
    transactions: [
      tx({ id: 'a', date: '2026-11-02', amount: 30, payee: 'Hofer' }),
      tx({ id: 'b', date: '2026-11-09', amount: 20, payee: ' hofer ' }),
      tx({ id: 'c', date: '2026-11-10', amount: 10, payee: '', notes: 'tržnica' }),
      tx({ id: 'd', date: '2026-11-11', amount: 5, payee: '', notes: '' }),
      tx({ id: 'e', date: '2026-11-01', amount: 100, categoryId: 'dom', payee: 'Najemnina', recurringId: 'r1' }),
      tx({ id: 'f', date: '2026-11-12', amount: 15, categoryId: null, payee: 'Hofer' }),
      // Prihodek, prenos in drug mesec niso odhodki novembra.
      tx({ id: 'g', date: '2026-11-12', amount: 900, type: 'income' }),
      tx({ id: 'h', date: '2026-11-12', amount: 50, type: 'transfer' }),
      tx({ id: 'i', date: '2026-10-12', amount: 70 }),
    ],
  };
  const k = kamGreDenar(state, '2026-11');
  assert.equal(k.skupaj, 180);
  assert.equal(k.skupaj, monthTotals(state.transactions, '2026-11').expense);
  assert.deepEqual(k.kategorije.map((c) => [c.name, c.value]), [['Stanovanje', 100], ['Hrana', 65], ['Brez kategorije', 15]]);
  // Redni strošek se šteje, ker je denar res odšel; "Hofer" in "hofer" sta ista trgovina; vnos brez trgovine ima
  // opis, vnos brez obojega je zadnji, da vsota kategorije vedno drži.
  const hrana = k.kategorije[1];
  assert.deepEqual(hrana.kraji.map((p) => [p.name, p.value, p.count]), [['Hofer', 50, 2], ['tržnica', 10, 1], ['Brez trgovine', 5, 1]]);
  assert.equal(Math.round(hrana.kraji[0].share * 100), 77);
  for (const c of k.kategorije) assert.equal(c.kraji.reduce((s, p) => s + p.value, 0), c.value);
  // Po trgovinah: ista trgovina čez vse kategorije skupaj, z barvo kategorije, v kateri je porabljeno največ.
  assert.deepEqual(k.kraji.map((p) => [p.name, p.value, p.count]), [['Najemnina', 100, 1], ['Hofer', 65, 3], ['tržnica', 10, 1], ['Brez trgovine', 5, 1]]);
  assert.equal(k.kraji[1].categoryId, 'hrana');
  assert.equal(k.kraji.reduce((s, p) => s + p.value, 0), k.skupaj);
});

test('kam gre denar: mesec brez odhodkov in seštevek brez repov decimalk', () => {
  assert.deepEqual(kamGreDenar(freshState(), '2026-11'), { skupaj: 0, kategorije: [], kraji: [] });
  const state = { ...freshState(), transactions: [0.1, 0.2].map((amount, i) => tx({ id: `x${i}`, date: '2026-11-03', amount })) };
  assert.equal(kamGreDenar(state, '2026-11').skupaj, 0.3);
  assert.equal(kamGreDenar(state, '2026-11').kraji[0].value, 0.3);
});

test('poraba skozi mesec: primerjava na izbrani dan', () => {
  // Avtor 20. 12. 2026: graf "bolj kakovosten (boljši, lepši, preglednejši)". Vrstica nad grafom pove oba zneska
  // in razliko za izbrani dan; brez izbire za zadnji dan tekočega meseca.
  const tekoci = [10, 10, 40, 55];
  const prejsnji = [0, 20, 20, 60, 60, 90];
  assert.deepEqual(primerjavaDne(tekoci, prejsnji, null), { dan: 4, zdaj: 55, prej: 60, razlika: -5 });
  assert.deepEqual(primerjavaDne(tekoci, prejsnji, 2), { dan: 2, zdaj: 10, prej: 20, razlika: -10 });
  // Dan, ki v tekočem mesecu še ni prišel: znesek ni znan, razlike ni.
  assert.deepEqual(primerjavaDne(tekoci, prejsnji, 6), { dan: 6, zdaj: null, prej: 90, razlika: null });
  // Krajši prejšnji mesec (30 dni) na 31. dan: ves prejšnji mesec.
  assert.deepEqual(primerjavaDne([5, 5, 5], [1, 2], 3), { dan: 3, zdaj: 5, prej: 2, razlika: 3 });
  // Brez prejšnjega meseca ni razlike; prihodnji mesec brez dni nima zneska.
  assert.deepEqual(primerjavaDne([7], [], null), { dan: 1, zdaj: 7, prej: null, razlika: null });
  assert.deepEqual(primerjavaDne([], [3, 4], null), { dan: 1, zdaj: null, prej: 3, razlika: null });
  // Razlika brez repov decimalk.
  assert.equal(primerjavaDne([0.3], [0.1], null).razlika, 0.2);
});

test('poraba skozi mesec: mehka črta ne zaniha čez vrednosti', () => {
  // Seštevek porabe nikoli ne pada, zato tudi črta med dvema dnevoma ne sme iti pod prejšnji ali nad naslednji znesek.
  const tocke = [[0, 100], [10, 100], [20, 40], [30, 38], [40, 0], [50, 0]];
  const pot = gladkaPot(tocke);
  assert.ok(pot.startsWith('M0,100'));
  const odseki = [...pot.matchAll(/C([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/g)].map((m) => m.slice(1).map(Number));
  assert.equal(odseki.length, tocke.length - 1);
  odseki.forEach(([, y1, , y2, x, y], i) => {
    const [, ya] = tocke[i];
    assert.deepEqual([x, y], tocke[i + 1]);
    for (const yc of [y1, y2]) assert.ok(yc <= Math.max(ya, y) + 1e-9 && yc >= Math.min(ya, y) - 1e-9, `odsek ${i}: ${yc}`);
  });
  // Ravni del ostane raven (dnevi brez porabe).
  assert.deepEqual(odseki[0].slice(0, 4).filter((_, j) => j % 2 === 1), [100, 100]);
  assert.equal(gladkaPot([[3, 4]]), 'M3,4');
  assert.equal(gladkaPot([]), '');
});

test('nasveti so v pravi aplikaciji, prototip ostane samo kopija podatkov', () => {
  // Avtor 20. 12. 2026: "objavi skupaj z nasveti vse". Kartice, akcije in kljukice opravljenih veljajo povsod;
  // ločeno ostanejo samo shramba kopije, pasica prototipa in čiščenje slik.
  const beri = (pot) => readFileSync(new URL(pot, import.meta.url), 'utf8');
  const mt = beri('./MoneyTracker.jsx');
  assert.ok(!/const nasveti = prototip/.test(mt), 'nasveti niso vezani na prototip');
  assert.ok(!/const dispatchStrani = prototip/.test(mt), 'shranjen obrazec iz nasveta konča korak tudi v pravi aplikaciji');
  // Nastavitve prototip prepoznajo po oznaki, ne po tem, ali so nasveti, sicer bi okno za ponastavitev v pravi
  // aplikaciji pisalo, da se briše samo kopija.
  assert.match(beri('./views/Settings.jsx'), /useNasveti\(\)\?\.prototip/);
});

/* ---------- angleška različica (avtor, 21. 12. 2026) ---------- */

const vJeziku = (jezik, fn) => {
  nastaviJezik(jezik);
  try { return fn(); } finally { nastaviJezik('sl'); }
};

test('angleščina: nov uporabnik dobi angleška imena kategorij in računov, vrste in barve so enake', () => {
  const sl = freshState('sl');
  const en = freshState('en');
  assert.deepEqual(en.accounts.map((a) => [a.name, a.type]), [['Current account', 'checking'], ['Savings', 'savings'], ['Cash', 'cash']]);
  assert.deepEqual(sl.accounts.map((a) => a.name), ['TRR', 'Varčevanje', 'Gotovina']);
  assert.deepEqual(en.categories.map((c) => [c.type, c.color]), sl.categories.map((c) => [c.type, c.color]));
  assert.ok(en.categories.some((c) => c.name === 'Groceries & household'));
  assert.equal(freshState().accounts[0].name, 'TRR', 'brez izbire slovensko');
});

test('angleščina: menjava jezika prevede samo privzeta imena, nazaj se vrnejo enaka', () => {
  const sl = freshState('sl');
  const moja = { id: 'moja', type: 'expense', name: 'Hišni ljubljenčki', color: '#000000', archived: false };
  const prihodek = { id: 'p-stan', type: 'income', name: 'Stanovanje', color: '#111111', archived: false };
  const mojRacun = { id: 'nlb', name: 'NLB tekoči', type: 'checking', startingBalance: 0 };
  const zacetno = { ...sl, categories: [...sl.categories, moja, prihodek], accounts: [...sl.accounts, mojRacun] };

  const en = prevediPrivzeta(zacetno, 'en');
  assert.deepEqual(en.categories.slice(0, sl.categories.length).map((c) => c.name), freshState('en').categories.map((c) => c.name));
  assert.equal(en.categories.find((c) => c.id === 'moja'), moja, 'svoja kategorija ostane nespremenjena');
  assert.equal(en.categories.find((c) => c.id === 'p-stan').name, 'Stanovanje', 'privzeto ime odhodkov pri prihodku ni privzeto');
  assert.equal(en.accounts.find((a) => a.id === 'nlb'), mojRacun);
  assert.deepEqual(en.accounts.slice(0, 3).map((a) => a.name), ['Current account', 'Savings', 'Cash']);
  assert.deepEqual(prevediPrivzeta(en, 'sl'), zacetno);
  assert.equal(prevediPrivzeta(zacetno, 'sl').categories[0], zacetno.categories[0], 'brez spremembe isti predmet');
});

test('angleščina: kategorija Uskladitev se ob menjavi jezika prevede', () => {
  const s = { ...freshState('sl'), accounts: [{ id: 'trr', name: 'TRR', type: 'checking', startingBalance: 100 }] };
  const u = uskladitevStanja(s, 'trr', 90, '2026-12-21');
  const zKategorijo = { ...s, categories: [...s.categories, u.kategorija] };
  assert.equal(u.kategorija.name, 'Uskladitev');
  assert.equal(prevediPrivzeta(zKategorijo, 'en').categories.at(-1).name, 'Balance adjustment');
  assert.equal(vJeziku('en', () => uskladitevStanja(s, 'trr', 90, '2026-12-21')).kategorija.name, 'Balance adjustment');
});

test('angleščina: privzete kategorije imajo v obeh jezikih enake ikone', () => {
  const sl = freshState('sl');
  const en = freshState('en');
  sl.categories.forEach((c, i) => assert.equal(ikonaKategorije(en.categories[i]), ikonaKategorije(c), `${c.name} / ${en.categories[i].name}`));
  assert.equal(ikonaKategorije({ name: 'Balance adjustment', type: 'expense' }), ikonaKategorije({ name: 'Uskladitev', type: 'expense' }));
});

test('angleščina: zneski, datumi, meseci in vrste računov v angleški obliki', () => {
  vJeziku('en', () => {
    assert.equal(fmtEur(1528), '€1,528');
    assert.equal(fmtEur(12.4, true), '€12.40');
    assert.equal(fmtDate('2026-12-20'), '20 Dec 2026');
    assert.equal(fmtDanMesec('2026-12-05'), '5 Dec');
    assert.equal(kratekMesec('2026-12'), 'Dec', 'oznaka meseca v grafu poročil');
    assert.equal(monthName('2026-12'), 'December');
    assert.equal(monthName('2026-12', 'loc'), 'December');
    assert.equal(oznakaVrsteRacuna('checking'), 'Current account');
    assert.equal(obdobjePorocila(3, '2026-12-21').vObdobju, 'in the last 3 months');
  });
  assert.equal(fmtDanMesec('2026-12-05'), '5. 12.');
  assert.equal(kratekMesec('2026-12'), '12.');
  assert.equal(kratekMesec('2026-03'), '03.', 'kot do zdaj');
  assert.equal(monthName('2026-12', 'loc'), 'decembru');
  assert.equal(oznakaVrsteRacuna('checking'), 'TRR / tekoči račun');
  assert.equal(oznakaVrsteRacuna('neznana'), 'neznana');
});

test('angleščina: znesek z ločilom tisočic v angleški in slovenski obliki', () => {
  assert.equal(parseAmount('1,234.56'), 1234.56);
  assert.equal(parseAmount('1.234,56'), 1234.56);
  assert.equal(parseAmount('12.40'), 12.4);
  assert.equal(parseStanje('-1,234.56'), -1234.56);
  assert.equal(parseStanje('1.569,04'), 1569.04);
  for (const bad of ['1,234', '1,234.5.6', '1.234,56.7']) assert.equal(parseAmount(bad), null, bad);
});

test('angleščina: izvoz v Excel z angleškimi listi in stolpci, zneski ostanejo števila', () => {
  const state = { ...freshState('en'), transactions: [tx({ id: 'a', date: '2026-10-02', amount: 23.4 })] };
  vJeziku('en', () => {
    const listi = excelSheets(state);
    assert.deepEqual(listi.slice(0, 2).map((l) => l.name), ['By month', 'Transactions']);
    assert.deepEqual(listi[0].rows[0], { Month: 'October 2026', 'Income (EUR)': 0, 'Expenses (EUR)': 23.4, 'Left (EUR)': -23.4 });
    const d = odpriZip(xlsx(listi));
    assert.ok(d['xl/worksheets/sheet1.xml'].includes('<t>Total</t>'), 'vrstica Total');
    assert.ok(d['xl/worksheets/sheet1.xml'].includes('<c r="C2" s="3"><v>23.4</v></c>'), 'znesek kot število');
  });
});

// Avtor, 23. 12. 2026: "da, popravi pavzo". Pravilo je ob koncu pavze vpisalo še vse mesece, ko ni bilo aktivno.
test('konec pavze: vpisi med pavzo se preskočijo, dan v mesecu ostane', () => {
  const r = (o) => ({ frequency: 'monthly', nextDate: '2026-09-05', anchorDay: 5, active: false, ...o });
  assert.equal(datumPoPavzi(r(), '2026-12-23'), '2027-01-05');
  assert.equal(datumPoPavzi(r(), '2026-12-05'), '2026-12-05', 'vpis na današnji dan se ne preskoči');
  assert.equal(datumPoPavzi(r({ nextDate: '2027-02-05' }), '2026-12-23'), '2027-02-05', 'prihodnji datum ostane');
  assert.equal(datumPoPavzi(r({ frequency: 'weekly', nextDate: '2026-12-01' }), '2026-12-23'), '2026-12-29');
  assert.equal(datumPoPavzi(r({ frequency: 'yearly', nextDate: '2025-03-10', anchorDay: 10 }), '2026-12-23'), '2027-03-10');
  assert.equal(datumPoPavzi(r({ nextDate: '2026-08-31', anchorDay: 31 }), '2027-02-10'), '2027-02-28');
  assert.equal(datumPoPavzi(r({ nextDate: '2026-08-31', anchorDay: undefined }), '2027-03-10'), '2027-03-31', 'pravilo brez shranjenega dne');
  assert.equal(datumPoPavzi(r({ nextDate: '' }), '2026-12-23'), '', 'brez datuma ni kaj premakniti');
});

test('dan pravila ostane 31., tudi ko ga shraniš februarja; nov datum ga zamenja', () => {
  assert.equal(danPravila({ nextDate: '2027-02-28', anchorDay: 31 }), 31);
  assert.equal(danPravila({ nextDate: '2027-03-28', anchorDay: 31 }), 28);
  assert.equal(danPravila({ nextDate: '2027-01-17', anchorDay: 3 }), 17, 'tedensko pravilo, spremenjeno v mesečno');
  assert.equal(danPravila({ nextDate: '2027-01-17' }), 17);
});
