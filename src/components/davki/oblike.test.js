import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cena, danes, eur, eurZnak, izVnosa, kolicina, odstotek, sklon, vVnos } from './oblike.js';
import { listi } from './izvoz.js';
import { xlsx } from '../sledilnik/excel.js';
import { izracunaj } from './racun/izracunaj.js';
import { preberiIzpiske } from './racun/ibkr.js';
import { prazno } from './racun/shramba.js';
import { tecajnica } from './racun/tecaji.js';

const n = (s) => s.replace(/[\u00a0\u202f]/g, ' ').replace(/\u2212/g, '-');

test('zapis števil po slovensko, brez minusa pri ničli', () => {
  assert.equal(n(eur(1284.37)), '1.284,37 €');
  assert.equal(n(eur(-0.001)), '0,00 €');
  assert.equal(n(eurZnak(5)), '+5,00 €');
  assert.equal(n(eurZnak(-5)), '-5,00 €');
  assert.equal(eur(null), '');
  assert.equal(cena(50.610971), '50,611');
  assert.equal(kolicina(0.12345678), '0,12345678');
  assert.equal(n(odstotek(0.1331)), '13,3 %');
});

test('vnos števila: vejica, pika in ločila tisočic', () => {
  assert.deepEqual(['2,5', '2.5', '1.234,56', '1,234.56', '1.234.567', '12', ',5', '-3'].map(izVnosa), [2.5, 2.5, 1234.56, 1234.56, 1234567, 12, 0.5, -3]);
  assert.deepEqual(['', 'abc', '1,2,3.4.5', null].map(izVnosa), [null, null, null, null]);
  assert.equal(vVnos(2.5), '2,5');
  assert.equal(vVnos(null), '');
});

test('sklon samostalnika ob številu in današnji dan', () => {
  assert.deepEqual([1, 2, 3, 5, 0, 101, 11].map((x) => sklon(x, 'posel', 'posla', 'posli', 'poslov')), ['1 posel', '2 posla', '3 posli', '5 poslov', '0 poslov', '101 posel', '11 poslov']);
  assert.equal(danes(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('izvoz v Excel: vsi listi, vsote in število vrstic', () => {
  const beri = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const { izpiski } = preberiIzpiske(beri('./vzorec/izpiski.csv'));
  const k = izracunaj({ ...prazno(), izpiski }, tecajnica(JSON.parse(beri('../../../public/davki/tecaji.json'))), '2026-12-22');
  const l = listi(k, 2026, {});
  assert.deepEqual(l.map((x) => [x.name, x.rows.length]), [['Popisni list 2026', 9], ['Posli', 25], ['Dividende', 19], ['Naložbe', 6], ['Po letih', 6]]);
  assert.equal(l[3].rows.reduce((v, r) => v + r['Vrednost (EUR)'], 0).toFixed(2), '25964.02');
  assert.ok(xlsx(l).length > 5000);
  assert.deepEqual(listi(izracunaj(prazno(), tecajnica(null), '2026-12-22'), 2026), []);
});
