// Vzorčni izpisek iz avtorjeve preglednice (izmišljeni papirji in cene). Pričakovane vrednosti je izračunal Excel,
// zato ta preizkus varuje, da spletni račun ostane enak logiki v preglednici.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { izracunaj } from './izracunaj.js';
import { preberiIzpiske } from './ibkr.js';
import { popisniListi, povzetekLeta, letaZPodatki } from './kdvp.js';
import { dividendeLeta } from './dividende.js';
import { preverbe } from './preverbe.js';
import { tecajnica } from './tecaji.js';

const beri = (pot) => readFileSync(new URL(pot, import.meta.url), 'utf8');
export const TECAJI = tecajnica(JSON.parse(beri('../../../../public/davki/tecaji.json')));
export const VZOREC = beri('../vzorec/izpiski.csv');

const { izpiski, napaka } = preberiIzpiske(VZOREC);
const stanje = { izpiski, rocni: [], delitve: [], papirji: {} };
const knjiga = izracunaj(stanje, TECAJI, '2026-12-22');

const blizu = (a, b, kaj, d = 1e-8) => assert.ok(Math.abs(a - b) <= d, `${kaj}: ${a}, pričakovano ${b}`);

test('izpisek: obdobja, posli, dividende in denar', () => {
  assert.equal(napaka, null);
  assert.equal(izpiski.length, 6);
  assert.deepEqual([izpiski[0].od, izpiski[0].do, izpiski[5].do], ['2021-01-01', '2021-12-31', '2026-12-18']);
  assert.equal(izpiski.flatMap((x) => x.posli).length, 25);
  assert.equal(izpiski.flatMap((x) => x.dividende).length, 31);
  assert.equal(izpiski[5].gotovina, 1284.37);
  assert.ok(izpiski.every((x) => x.vzorec && x.racun === '0000' && x.valuta === 'EUR'));
  // Ime, naslov in cela številka računa se ne shranijo.
  assert.ok(!JSON.stringify(izpiski).includes('U0000000'));
});

test('davčno leto 2026: vsote kot v listu FURS', () => {
  const p = povzetekLeta(knjiga, 2026);
  assert.equal(p.prodaj, 3);
  blizu(p.vrednost, 9482.230562085231, 'vrednost prodaj');
  blizu(p.dobicki, 3517.277612305563, 'dobički');
  blizu(p.stejejo, -674.3281687890649, 'izgube, ki štejejo');
  blizu(p.neStejejo, -224.89513467349968, 'izgube, ki ne štejejo');
  blizu(p.normirani, 103.86086363065178, 'normirani stroški');
  blizu(p.pozitivne, 3413.416748674911, 'pozitivne osnove');
  blizu(p.osnova, 2739.0885798858462, 'davčna osnova');
  blizu(p.davek, 650.2267694588286, 'davek');
  assert.equal(p.oproscene, 0);
  blizu(povzetekLeta(knjiga, 2025).davek, 141.00625, 'davek 2025');
});

test('popisni list 2026: devet vrstic, izguba razdeljena na NE in DA', () => {
  const listi = popisniListi(knjiga, 2026);
  const vrstice = listi.flatMap((l) => l.vrstice.map((v) => [l.oznaka, v.zap, v.vrsta, v.datum, v.kolicina, v.zaloga, v.vrsta === 'nakup' ? v.nacin : v.steje ? 'DA' : 'NE']));
  assert.deepEqual(vrstice, [
    ['ALFA', 1, 'nakup', '2021-11-05', 30, 30, 'B'],
    ['ALFA', 2, 'prodaja', '2026-03-17', 30, 0, 'DA'],
    ['BETA', 1, 'nakup', '2024-10-21', 30, 30, 'B'],
    ['BETA', 2, 'nakup', '2025-03-06', 20, 50, 'B'],
    ['BETA', 3, 'prodaja', '2026-09-15', 15, 35, 'NE'],
    ['BETA', 4, 'prodaja', '2026-09-15', 35, 0, 'DA'],
    ['VZRW', 1, 'nakup', '2021-02-10', 20, 20, 'B'],
    ['VZRW', 2, 'nakup', '2021-06-15', 5, 25, 'B'],
    ['VZRW', 3, 'prodaja', '2026-05-12', 25, 0, 'DA'],
  ]);
  const cene = listi.flatMap((l) => l.vrstice.map((v) => v.cena));
  [67.28014584599359, 148.556066256179, 65.60398046623054, 73.08262319377549, 50.610971487997226, 50.610971487997226, 55.2, 62.4, 99.8].forEach((c, i) => blizu(cene[i], c, `cena ${i}`, 1e-10));
  const rezultati = listi.flatMap((l) => l.vrstice.filter((v) => v.vrsta === 'prodaja').map((v) => v.rezultat));
  [2438.277612305563, -224.89513467349968, -674.3281687890649, 1079].forEach((r, i) => blizu(rezultati[i], r, `rezultat ${i}`));
  assert.deepEqual(listi.map((l) => l.isin), ['US00VZOREC35', 'US00VZOREC43', 'IE00VZOREC19']);
});

test('pregled: skupne vrednosti, letni donos in davek ob prodaji danes', () => {
  const { skupaj, dan } = knjiga.pregled;
  assert.equal(dan, '2026-12-18');
  blizu(skupaj.vrednost, 25964.01853497838, 'vrednost');
  blizu(skupaj.vlozeno, 16953.77838384179, 'vloženo');
  blizu(skupaj.dobicek, 9010.24015113659, 'nerealizirano');
  blizu(skupaj.realizirano, 3206.585674961382, 'realizirano');
  blizu(skupaj.dividende, 405.368560170063, 'dividende');
  blizu(skupaj.letniDonos, 0.13318098187446598, 'letni donos', 1e-6);
  blizu(skupaj.davek, 2048.014779446411, 'davek danes');
});

test('pregled po letih in po naložbah', () => {
  const leta = knjiga.pregled.leta;
  assert.deepEqual(leta.map((l) => l.leto), [2021, 2022, 2023, 2024, 2025, 2026]);
  const pricakovano = [
    [6417.205833839744, 0, 0, 0, 0, 4.618130914141853, null],
    [4371.624218305856, 0, 0, 0, 0, 4.697508053818457, 0],
    [3848.2617514868116, 0, 0, 62.872690628149144, 9.49, 7.154912153266446, 0],
    [4173.61409218185, 0, 0, 151.58899342550086, 20.96103092203318, 3.0961314255057126, 0],
    [3868.4774638755093, 2073.5, 595.75, 124.71895158663447, 9.57726863898066, 4.6762689885142645, 141.00625],
    [2593.0528953229395, 9482.230562085231, 2610.8356749613818, 113.52117797604011, 7.3049538852477, 6.44406441767977, 650.2267694588286],
  ];
  leta.forEach((l, i) => [l.nakupi, l.prodaje, l.realizirano, l.dividende, l.tuji, l.provizije, l.davek].forEach((x, j) => {
    if (pricakovano[i][j] === null) assert.equal(x, null);
    else blizu(x, pricakovano[i][j], `${l.leto}, stolpec ${j}`);
  }));

  const n = knjiga.pregled.nalozbe;
  assert.deepEqual(n.map((x) => x.oznaka), ['VZRW', 'ALFA', 'VZRE', 'DELT', 'BETA', 'GAMA']);
  assert.deepEqual(n.map((x) => x.odprto), [true, true, true, true, true, false]);
  const [vzrw, alfa] = n;
  blizu(vzrw.povprecna, 69.67989577069552, 'povprečna cena');
  blizu(vzrw.davek, 671.5123999999998, 'davek VZRW');
  // Delitev 4 za 1: količina kot pri IBKR, nakupna cena preračunana.
  assert.equal(alfa.kolicina, 46);
  blizu(alfa.povprecna, 75.61597006409897, 'povprečna cena po delitvi');
  blizu(alfa.vrednost, 7853.6061285500755, 'vrednost ALFA');
  blizu(alfa.skupaj, 6934.1242593736515, 'skupaj ALFA');
  blizu(n[5].realizirano, 595.75, 'realizirano GAMA');
  blizu(n[5].dividende, 71.97, 'dividende GAMA');
});

test('dividende 2026', () => {
  const d = dividendeLeta(knjiga.dividende, 2026);
  assert.equal(d.vrstice.length, 6);
  blizu(d.bruto, 113.52117797604011, 'bruto');
  blizu(d.tuji, 7.3049538852477, 'tuji davek');
  blizu(d.neto, 106.2162240907924, 'neto');
  // Pri vsakem izplačilu je tuji davek nižji od 25 %, zato je doplačilo razlika vsot.
  blizu(d.doplacilo, 0.25 * 113.52117797604011 - 7.3049538852477, 'doplačilo');
  assert.deepEqual([d.vrstice[0].datum, d.vrstice[0].oznaka, d.vrstice[0].drzava], ['2026-12-10', 'ALFA', 'US']);
  assert.deepEqual(letaZPodatki(knjiga), [2026, 2025, 2024, 2023]);
});

test('vseh osem preverb je v redu', () => {
  const p = preverbe(knjiga, stanje, 2026);
  assert.equal(p.length, 8);
  assert.deepEqual(p.filter((x) => !x.ok), []);
  assert.equal(p[0].opis, 'Izpiskov: 6, obdobje od 1. 1. 2021 do 18. 12. 2026.');
  assert.equal(p[1].opis, 'Prebranih poslov: 25.');
});
