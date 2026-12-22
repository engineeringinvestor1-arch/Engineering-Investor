// Pravilo 30 dni: vseh 23 primerov iz razlage FURS "Dobiček iz kapitala, pravilo navidezne odsvojitve kapitala"
// (1. izdaja, januar 2015, prej pojasnilo DURS 42153-22/2009). P je pridobitev, O odsvojitev z izgubo; NE je količina,
// pri kateri izguba ne šteje, DA količina, pri kateri šteje.

import test from 'node:test';
import assert from 'node:assert/strict';
import { fifo } from './fifo.js';
import { ENOTA } from './posli.js';

const PRIMERI = {
  1: 'P 12.12.2007 50; O 5.1.2008 50 DA-50; P 7.7.2008 50; O 14.7.2008 50 DA-50',
  2: 'P 12.12.2007 50; O 5.1.2008 25 DA-25; P 7.7.2008 50; O 14.7.2008 50 NE-50',
  3: 'P 12.12.2007 50; O 5.1.2008 25 NE-20 DA-5; P 31.1.2008 20; P 7.7.2008 50; O 14.7.2008 50 NE-50',
  4: 'P 12.12.2007 50; P 5.1.2008 50; P 5.2.2008 50; P 5.3.2008 50; O 15.4.2008 100 NE-20 DA-80; P 5.5.2008 20',
  5: 'P 1.1.2008 100; P 1.4.2008 100; O 15.4.2008 100 NE-100',
  6: 'P 12.12.2007 50; O 5.1.2008 50 DA-50',
  7: 'P 12.12.2007 50; O 5.1.2008 25 DA-25',
  8: 'P 12.12.2007 50; O 5.1.2008 25 NE-25; P 31.1.2008 50',
  9: 'P 12.12.2007 50; O 5.1.2008 50 NE-50; P 31.1.2008 50',
  10: 'P 1.2.2007 50; P 12.12.2007 10; O 5.1.2008 40 NE-10 DA-30',
  11: 'P 1.1.2008 200; O 10.3.2008 100 NE-100; O 15.3.2008 100 DA-100; P 20.3.2008 100',
  12: 'P 1.1.2008 200; O 10.3.2008 200 NE-100 DA-100; P 15.3.2008 100',
  13: 'P 1.1.2008 50; P 31.3.2008 50; P 2.4.2008 50; O 10.4.2008 50 NE-50',
  14: 'P 1.9.2007 100; P 17.9.2007 100; P 18.9.2007 100; P 4.2.2008 100; P 5.2.2008 100; O 5.2.2008 500 DA-500',
  15: 'P 24.9.2007 100; P 18.12.2007 50; P 26.12.2007 25; O 6.1.2008 100 NE-75 DA-25',
  16: 'P 24.9.2008 600; P 24.9.2008 350; P 24.9.2008 50; P 24.9.2008 500; O 15.11.2008 600 NE-550 DA-50; O 19.11.2008 350 DA-350; O 19.11.2008 50 DA-50; O 21.11.2008 500 DA-500; P 5.12.2008 550; O 12.12.2008 550 DA-550',
  17: 'P 29.5.2008 10; P 29.5.2008 4; P 29.5.2008 10; O 18.6.2008 22 NE-3 DA-19; O 10.7.2008 2 NE-2; P 16.7.2008 3; P 19.7.2008 5; O 6.8.2008 8 NE-8; P 8.8.2008 10; O 18.9.2008 10 DA-10',
  18: 'P 25.7.2008 120; P 26.7.2008 20; P 2.8.2008 400; P 2.8.2008 400; P 8.8.2008 600; O 17.8.2008 1540 DA-1540',
  19: 'P 1.2.2008 500; O 10.3.2008 100 NE-100; O 15.3.2008 100 DA-100; P 20.3.2008 100',
  20: 'P 24.9.2007 100; O 3.2.2008 100 NE-100; P 10.2.2008 50; P 11.2.2008 50; P 12.2.2008 50; P 13.2.2008 50',
  21: 'P 24.9.2007 100; O 3.2.2008 100 NE-40 DA-60; P 10.2.2008 10; P 11.2.2008 10; P 12.2.2008 10; P 13.2.2008 10',
  22: 'P 1.2.2008 100; O 3.2.2008 100 DA-100; P 10.4.2008 10',
  23: 'P 1.2.2008 100; O 3.2.2008 30 DA-30; P 10.4.2008 10',
};

const datum = (d) => d.split('.').reverse().map((x) => x.padStart(2, '0')).join('-');

export function posliIz(zapis, { nakup = 10, prodaja = 5 } = {}) {
  return zapis.split(';').map((v, i) => {
    const [vrsta, d, n] = v.trim().split(' ');
    return { smer: vrsta === 'P' ? 1 : -1, datum: datum(d), enote: Math.round(+n * ENOTA), cenaEur: vrsta === 'P' ? nakup : prodaja, provizijaEur: 0, zapored: i };
  });
}

const pricakovano = (zapis) => zapis.split(';').map((v) => v.trim().split(' ')).filter((v) => v[0] === 'O').map((v) => {
  const n = Object.fromEntries(v.slice(3).map((x) => x.split('-')));
  return { ne: +(n.NE ?? 0), da: +(n.DA ?? 0) };
});

for (const [st, zapis] of Object.entries(PRIMERI)) {
  test(`FURS, navidezna odsvojitev, primer ${st}`, () => {
    const { prodaje } = fifo(posliIz(zapis));
    assert.deepEqual(prodaje.map((s) => ({ ne: s.ne / ENOTA, da: (s.zIzgubo - s.ne) / ENOTA })), pricakovano(zapis));
    assert.ok(prodaje.every((s) => s.manjka === 0));
  });
}

test('dobiček pravila ne sproži, tudi če je nakup v oknu', () => {
  const { prodaje, deli } = fifo(posliIz('P 1.1.2024 100; O 1.6.2024 50; P 5.6.2024 50', { nakup: 10, prodaja: 20 }));
  assert.equal(prodaje[0].ne, 0);
  assert.equal(deli[0].neSteje, 0);
  assert.equal(deli[0].osnova, 500 - 0.01 * (500 + 1000));
});

test('trideseti dan je še v oknu, enaintrideseti ni', () => {
  assert.equal(fifo(posliIz('P 1.1.2024 10; O 1.6.2024 10; P 1.7.2024 10')).prodaje[0].ne, 10 * ENOTA);
  assert.equal(fifo(posliIz('P 1.1.2024 10; O 1.6.2024 10; P 2.7.2024 10')).prodaje[0].ne, 0);
  // Nakup 30 dni pred prodajo šteje, 31 dni prej ne več.
  assert.equal(fifo(posliIz('P 1.1.2024 10; P 2.5.2024 10; O 1.6.2024 10')).prodaje[0].ne, 10 * ENOTA);
  assert.equal(fifo(posliIz('P 1.1.2024 10; P 1.5.2024 10; O 1.6.2024 10')).prodaje[0].ne, 0);
});

test('nakup istega dne po delni prodaji je nadomestek, ne izvorni nakup', () => {
  const p = posliIz('P 3.6.2024 10; O 3.6.2024 5; P 3.6.2024 10');
  assert.equal(fifo(p).prodaje[0].ne, 5 * ENOTA);
});
