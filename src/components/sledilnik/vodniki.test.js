// Preizkusi vodnikov (avtor, 23. 12. 2026): vsak napis v vodniku v aplikaciji res obstaja in vsaka trditev o tem, kaj
// aplikacija naredi, drži na pravi kodi. Uvožen iz store.test.js, ker seznam v package.json ureja drug pogovor.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EN } from './besedila-en.js';
import { nastaviJezik, T } from './jezik.js';
import { NAPISI, VODNIKI, vodnik, vodnikiNaVoljo } from './vodniki.js';
import { accountBalance, datumPoPavzi, freshState, kopijaSSlikami, monthTotals, nextOccurrence, opomnikiPrenosov, postDueRecurring, potrebnaKopija, USKLADITEV, uskladitevStanja, zacetnoZaStanje } from './store.js';
import { reducer } from './reducer.js';

const koda = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
// Vsa besedila vodnikov in vsi kosi sličic, ne glede na globino.
function* nizi(x) {
  if (typeof x === 'string') yield x;
  else if (x && typeof x === 'object') for (const v of Object.values(x)) yield* nizi(v);
}
function* kosi(x) {
  if (!x || typeof x !== 'object') return;
  if (x.vrsta) yield x;
  for (const v of Object.values(x)) yield* kosi(v);
}
// Slovar vsebuje natanko besedila, ki jih aplikacija uporablja (jezik.test.js), zato je dober seznam njenih napisov.
const slovenski = new Set(Object.keys(EN));
const angleski = new Set(Object.values(EN));

test('vodniki so popolni in imajo svoje oznake', () => {
  assert.deepEqual(VODNIKI.map((v) => v.id), ['kopija', 'selitev', 'prenos', 'uskladitev', 'redni']);
  for (const v of VODNIKI) {
    for (const k of ['naslov', 'opis', 'ikona', 'zakaj', 'napaka']) assert.ok(v[k], `${v.id}: ${k}`);
    assert.ok(v.kdaj.length >= 2, v.id);
    assert.ok(v.deli.some((d) => d.koraki?.length >= 3), `${v.id}: koraki`);
    for (const d of v.deli) assert.ok(d.naslov && (d.koraki || d.tocke), `${v.id}: ${d.naslov}`);
    for (const s of v.sorodni ?? []) assert.ok(vodnik(s) && s !== v.id, `${v.id}: ${s}`);
  }
});

test('gumb na koncu vodnika odpre stran, ki obstaja', () => {
  const strani = [...koda('./MoneyTracker.jsx').matchAll(/\{ id: '(\w+)', +label:/g)].map((m) => m[1]);
  assert.ok(strani.includes('vodniki'));
  for (const v of VODNIKI) if (v.akcija) assert.ok(v.akcija.cilj === 'kopija' || strani.includes(v.akcija.cilj), v.id);
});

test('vsak krepki napis v vodniku je napis v aplikaciji', () => {
  for (const v of VODNIKI) {
    for (const s of nizi(v)) {
      for (const [, napis] of s.matchAll(/<b>(.*?)<\/b>/g)) assert.ok(slovenski.has(napis) || angleski.has(napis), `${v.id}: "${napis}"`);
    }
  }
});

test('napisi na sličicah so napisi v aplikaciji', () => {
  const vsi = [];
  for (const k of kosi(VODNIKI)) {
    if (k.vrsta === 'gumbi') vsi.push(...k.gumbi.map((g) => g.ime));
    if (k.vrsta === 'polja') vsi.push(...k.polja.map(([napis]) => napis));
    if (k.vrsta === 'izbira') vsi.push(...k.moznosti);
    if (k.vrsta === 'noga') vsi.push(k.gumb, k.besedilo);
    if (k.vrsta === 'stevci') vsi.push(...k.stevci.map(([ime]) => ime));
    if (k.vrsta === 'vrstice') vsi.push(...k.vrstice.map((r) => r.naslov).filter((n) => n !== 'Excel'));
  }
  assert.ok(vsi.length > 15);
  const imeniJezikov = ['Slovenščina', 'English'];
  assert.deepEqual(vsi.filter((n) => !slovenski.has(n) && !imeniJezikov.includes(n)), []);
});

test('vse vrste sličic in vse ikone so narisane', () => {
  const slike = koda('./VodnikSlika.jsx');
  const znaki = koda('./ikone.jsx') + slike;
  for (const k of kosi(VODNIKI)) {
    assert.match(slike, new RegExp(`^  ${k.vrsta}: \\(`, 'm'), k.vrsta);
    for (const { znak } of k.vrstice ?? k.postaje ?? []) assert.match(znaki, new RegExp(`\\b${znak}: `), znak);
  }
  for (const v of VODNIKI) assert.match(koda('./ikone.jsx'), new RegExp(`^  ${v.ikona}: <`, 'm'), v.ikona);
});

test('brez dolgih pomišljajev in brez oblike za en spol', () => {
  for (const s of nizi([VODNIKI, NAPISI])) {
    assert.ok(!s.includes('\u2014'), s);
    // "si shranil", "boš preveril": bralec je nagovorjen v sedanjiku ali velelniku. Napisi aplikacije v <b> so izjema.
    assert.doesNotMatch(s.replace(/<b>.*?<\/b>/g, ''), /\b(si|boš|bi) \p{L}+(l|la)\b/u, s);
  }
});

test('vodniki so samo v slovenski aplikaciji', () => {
  try {
    nastaviJezik('en');
    assert.equal(vodnikiNaVoljo(), false);
    assert.deepEqual([T('Več'), T('Nastavitve'), T('Jezik')], ['More', 'Settings', 'Language'], 'napisi v vodniku za nov telefon');
    nastaviJezik('sl');
    assert.equal(vodnikiNaVoljo(), true);
  } finally {
    nastaviJezik('sl');
  }
});

/* ---------- trditve v vodnikih ---------- */

const osnova = () => {
  const s = freshState('sl');
  const [trr, varcevanje, gotovina] = s.accounts;
  return { s, trr, varcevanje, gotovina };
};
let st = 0;
const vnos = (o) => ({ id: `t${++st}`, date: '2026-12-10', payee: '', notes: '', tags: [], transferToAccountId: '', categoryId: null, ...o });

test('vodnik Prenos: dvig kot odhodek da 62 € porabe, kot prenos 12 €', () => {
  const { s, trr, gotovina } = osnova();
  const kosilo = vnos({ type: 'expense', amount: 12, accountId: gotovina.id });
  const narobe = [vnos({ type: 'expense', amount: 50, accountId: trr.id }), kosilo];
  const prav = [vnos({ type: 'transfer', amount: 50, accountId: trr.id, transferToAccountId: gotovina.id }), kosilo];
  assert.equal(monthTotals(narobe, '2026-12').expense, 62);
  assert.equal(monthTotals(prav, '2026-12').expense, 12);
  const po = { ...s, transactions: prav };
  assert.equal(accountBalance(po, trr.id), -50);
  assert.equal(accountBalance(po, gotovina.id), 38);
});

test('vodnik Stanje: uskladitev je vnos in šteje v porabo, začetno stanje popravi samo stanje', () => {
  const { s, trr } = osnova();
  const a = { ...s, accounts: s.accounts.map((x) => (x.id === trr.id ? { ...x, startingBalance: 1250 } : x)) };
  const { razlika, tx } = uskladitevStanja(a, trr.id, 1237.5, '2026-12-23');
  assert.equal(razlika, -12.5);
  assert.deepEqual([tx.type, tx.amount, tx.date, tx.categoryId], ['expense', 12.5, '2026-12-23', USKLADITEV.expense]);
  assert.equal(uskladitevStanja(a, trr.id, 1260, '2026-12-23').tx.type, 'income', 'presežek je prihodek');
  const b = { ...a, accounts: a.accounts.map((x) => (x.id === trr.id ? { ...x, startingBalance: zacetnoZaStanje(a, trr.id, 1237.5) } : x)) };
  assert.equal(accountBalance(b, trr.id), 1237.5);
  assert.equal(b.transactions.length, 0);
});

test('vodnik Redni stroški: preteklost, pavza, konec pavze, preskok, nov znesek', () => {
  const { s, trr } = osnova();
  const danes = '2026-12-23';
  const pravilo = { id: 'r', name: 'Najemnina', type: 'expense', amount: 550, accountId: trr.id, frequency: 'monthly', nextDate: '2026-10-05', active: true };
  const datumi = (r) => postDueRecurring({ ...s, recurring: [r] }, danes).posted.map((t) => t.date);
  assert.deepEqual(datumi(pravilo), ['2026-10-05', '2026-11-05', '2026-12-05'], 'datum v preteklosti vpiše zamujene z njihovim datumom');
  assert.deepEqual(datumi({ ...pravilo, active: false }), [], 'na pavzi se ne vpisuje');
  assert.deepEqual(datumi({ ...pravilo, nextDate: datumPoPavzi(pravilo, danes) }), [], 'po pavzi se vmesni meseci ne vpišejo');
  assert.equal(datumPoPavzi(pravilo, danes), '2027-01-05', 'nadaljuje se s prvim naslednjim datumom');
  assert.deepEqual(datumi({ ...pravilo, nextDate: '2027-01-05' }), [], 'prihodnji datum: nič za nazaj');
  assert.equal(nextOccurrence(pravilo, '2027-01-05'), '2027-02-05', 'preskok gre na naslednji mesec');

  let stanje = reducer({ ...s, recurring: [pravilo] }, { type: 'recurring/run', today: danes });
  stanje = reducer(stanje, { type: 'recurring/update', rule: { ...stanje.recurring[0], amount: 600 } });
  stanje = reducer(stanje, { type: 'recurring/run', today: '2027-01-05' });
  assert.deepEqual(stanje.transactions.map((t) => t.amount), [550, 550, 550, 600], 'nov znesek velja od naslednjega vpisa');
  stanje = reducer(stanje, { type: 'recurring/remove', id: 'r' });
  assert.equal(stanje.transactions.length, 4, 'izbris pravila pusti vnose');
});

test('vodnik Redni stroški: prenos z opomnikom čaka na potrditev, samodejni se vpiše', () => {
  const { s, trr, varcevanje } = osnova();
  const r = { id: 'r', name: 'Varčevanje', type: 'transfer', amount: 100, accountId: trr.id, transferToAccountId: varcevanje.id, frequency: 'monthly', nextDate: '2026-12-20', active: true, nacin: 'opomnik' };
  const z = { ...s, recurring: [r] };
  assert.equal(postDueRecurring(z, '2026-12-23').posted.length, 0);
  assert.equal(opomnikiPrenosov(z, '2026-12-23').length, 1);
  assert.equal(postDueRecurring({ ...s, recurring: [{ ...r, nacin: 'samodejno' }] }, '2026-12-23').posted.length, 1);
});

test('vodnik Varnostna kopija: vsebina, zamenjava ob uvozu, opomnik po sedmih dneh', () => {
  const { s, trr } = osnova();
  const prvi = vnos({ type: 'expense', amount: 5, accountId: trr.id });
  const drugi = vnos({ type: 'expense', amount: 7, accountId: trr.id });
  const kopija = JSON.parse(JSON.stringify(kopijaSSlikami({ ...s, transactions: [prvi] }, { x: 'data:' })));
  for (const k of ['transactions', 'accounts', 'categories', 'budgets', 'goals', 'recurring', 'zelje', 'slike']) assert.ok(k in kopija, k);
  const poUvozu = reducer({ ...s, transactions: [prvi, drugi] }, { type: 'state/replace', state: { ...s, transactions: [prvi] } });
  assert.deepEqual(poUvozu.transactions.map((t) => t.id), [prvi.id], 'novejšega vnosa po uvozu ni več');
  const zVnosom = { ...s, transactions: [prvi] };
  assert.equal(potrebnaKopija(zVnosom, '2026-12-17', '2026-12-23'), false);
  assert.equal(potrebnaKopija(zVnosom, '2026-12-16', '2026-12-23'), true);
});
