import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { naslovEcb, podaljsaj, zapis } from './tecaji.mjs';

const DATOTEKA = readFileSync(new URL('../../public/davki/tecaji.json', import.meta.url), 'utf8');
const stari = { vir: 'ECB', dnevi: ['2026-12-17', '2026-12-18'], valute: { USD: [1.07, 1.08], NOK: [11.5, 11.6] } };
const bsi = { USD: { '2026-12-18': 9, '2026-12-22': 1.1, '2026-12-21': 1.09 }, NOK: { '2026-12-21': 11.7, '2026-12-22': 11.8 }, TRY: { '2026-12-21': 50 } };

test('doda samo nove dneve po vrsti, stari ostanejo, kot so', () => {
  const { novi, razlike, tecaji } = podaljsaj(stari, bsi, bsi);
  assert.deepEqual(novi, ['2026-12-21', '2026-12-22']);
  assert.deepEqual(razlike, []);
  assert.deepEqual(tecaji, { vir: 'ECB', dnevi: ['2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22'], valute: { USD: [1.07, 1.08, 1.09, 1.1], NOK: [11.5, 11.6, 11.7, 11.8] } });
  assert.deepEqual(podaljsaj(tecaji, bsi, bsi).novi, []);
});

test('razlika do ECB ali manjkajoča valuta se pove', () => {
  const ecb = { USD: bsi.USD, NOK: { '2026-12-21': 11.07, '2026-12-22': 11.8 } };
  assert.deepEqual(podaljsaj(stari, bsi, ecb).razlike, ['2026-12-21 NOK: Banka Slovenije 11.7, ECB 11.07']);
  assert.deepEqual(podaljsaj(stari, { USD: { '2026-12-21': 1.09 } }, ecb).razlike, ['2026-12-21 NOK: Banka Slovenije ni znano, ECB 11.07']);
});

test('po daljšem premoru se tečaji primerjajo z vso zgodovino ECB', () => {
  assert.match(naslovEcb('2026-12-22', new Date('2027-01-15')), /-hist-90d\.xml$/);
  assert.match(naslovEcb('2026-12-22', new Date('2027-04-15')), /-hist\.xml$/);
});

test('vgrajena datoteka: dnevi naraščajo, vsaka valuta ima tečaj za vsak dan, zapis ohrani obliko', () => {
  const t = JSON.parse(DATOTEKA);
  assert.ok(t.dnevi.every((d, i) => i === 0 || d > t.dnevi[i - 1]));
  for (const [v, x] of Object.entries(t.valute)) assert.ok(x.length === t.dnevi.length && x.every((y) => y > 0), v);
  assert.equal(zapis(t), DATOTEKA.replace(/\r\n/g, '\n'));
});
