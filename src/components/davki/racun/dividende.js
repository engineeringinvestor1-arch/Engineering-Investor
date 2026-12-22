/**
 * Dividende: izplačila in tuji davek iz izpiskov, združena po papirju in dnevu, v evrih po tečaju na dan izplačila.
 */

import { letoOd } from './datumi.js';
import { STOPNJA_DIVIDEND } from './pravila.js';
import { tecajPosla } from './tecaji.js';

// IBKR popravek tujega davka knjiži pozneje, a z dnem prvotnega izplačila, dneva knjiženja pa v izpisku ni. Enaka
// vrstica v dveh izpiskih je zato ista knjižba, če se obdobji prekrivata in velja eno od tega:
// - eno obdobje je v celoti v drugem (mesečni in letni izpisek), zato so v daljšem vse knjižbe krajšega;
// - dan izplačila je v obeh obdobjih ali v nobenem;
// - izpisek z dnem izplačila ima za to izplačilo več knjižb kot drugi, ker ima poleg popravkov še prvotno.
const vObdobju = (iz, datum) => iz.od <= datum && datum <= iz.do;
const jeV = (a, b) => b.od <= a.od && a.do <= b.do;
function istaKnjizba(a, b, datum) {
  if (a.iz.od > b.iz.do || b.iz.od > a.iz.do) return false;
  const vA = vObdobju(a.iz, datum);
  if (jeV(a.iz, b.iz) || jeV(b.iz, a.iz) || vA === vObdobju(b.iz, datum)) return true;
  return vA ? a.knjizb > b.knjizb : b.knjizb > a.knjizb;
}

/**
 * Izid je seznam izplačil, najnovejše prvo: { id, kljuc, isin, oznaka, ime, sklad, drzava, datum, leto, valuta, tecaj,
 * brutoValuta, bruto, tuji, neto }. Brez tečaja je tecaj null, zneski v evrih pa 0.
 */
export function izplacila({ izpiski = [], rocneDividende = [] }, tecaji, { kljucZa, podatki }) {
  const skupine = new Map();
  const dodaj = (d, kljuc, vir, id) => {
    const k = `${kljuc}|${d.datum}`;
    const s = skupine.get(k) ?? { id: k, kljuc, datum: d.datum, valuta: d.valuta, oznaka: d.oznaka, vrstice: [], vir };
    s.vrstice.push(d);
    if (id) s.rocni = id;
    skupine.set(k, s);
  };
  const videne = new Map();
  izpiski.forEach((iz, n) => {
    const tu = new Map();
    const vrstice = iz.dividende.map((d) => {
      const kljuc = kljucZa(d.oznaka, d.isin.length === 12 ? d.isin : '', n);
      return { d, kljuc, izplacilo: `${d.davek}|${d.datum}|${kljuc}` };
    });
    const knjizbe = new Map();
    for (const { izplacilo } of vrstice) knjizbe.set(izplacilo, (knjizbe.get(izplacilo) ?? 0) + 1);
    for (const { d, kljuc, izplacilo } of vrstice) {
      const enaka = `${izplacilo}|${d.znesek}`;
      const zap = (tu.get(enaka)?.stevilo ?? 0) + 1;
      tu.set(enaka, { stevilo: zap, knjizb: knjizbe.get(izplacilo) });
      const prej = (videne.get(enaka) ?? []).reduce((v, x) => (istaKnjizba(x, { iz, knjizb: knjizbe.get(izplacilo) }, d.datum) ? Math.max(v, x.stevilo) : v), 0);
      if (zap > prej) dodaj(d, kljuc, 'IBKR');
    }
    for (const [enaka, x] of tu) videne.set(enaka, [...(videne.get(enaka) ?? []), { iz, ...x }]);
  });
  for (const r of rocneDividende) {
    const osnova = { datum: r.datum, valuta: r.valuta || 'EUR', oznaka: r.oznaka || r.isin };
    const kljuc = kljucZa(osnova.oznaka, r.isin);
    dodaj({ ...osnova, davek: false, znesek: r.bruto }, kljuc, 'ročno', r.id);
    if (r.tuji) dodaj({ ...osnova, davek: true, znesek: -r.tuji }, kljuc, 'ročno', r.id);
  }

  return [...skupine.values()].map((s) => {
    let bruto = 0, tuji = 0, brutoValuta = 0, brezTecaja = false;
    for (const d of s.vrstice) {
      const t = tecajPosla(tecaji, d.valuta, d.datum)?.tecaj;
      if (!t) { brezTecaja = true; continue; }
      if (d.davek) tuji -= d.znesek / t;
      else { bruto += d.znesek / t; brutoValuta += d.znesek; }
    }
    const p = podatki(s.kljuc);
    const isin = /^[A-Z]{2}[A-Z0-9]{10}$/.test(s.kljuc) ? s.kljuc : '';
    return {
      id: s.id, rocni: s.rocni ?? null, vir: s.vir, kljuc: s.kljuc, isin, oznaka: p?.oznaka || s.oznaka, ime: p?.ime || s.oznaka,
      sklad: Boolean(p?.sklad), drzava: isin.slice(0, 2), datum: s.datum, leto: letoOd(s.datum), valuta: s.valuta,
      tecaj: brezTecaja ? null : tecajPosla(tecaji, s.valuta, s.datum).tecaj, brutoValuta, bruto, tuji, neto: bruto - tuji,
    };
  }).sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : a.oznaka.localeCompare(b.oznaka)));
}

export function dividendeLeta(dividende, leto) {
  const vrstice = dividende.filter((d) => d.leto === leto);
  const v = (polje) => vrstice.reduce((s, d) => s + d[polje], 0);
  // Tuji davek zmanjša slovenskega največ do nič, za vsako izplačilo posebej.
  const doplacilo = vrstice.reduce((s, d) => s + Math.max(0, STOPNJA_DIVIDEND * d.bruto - Math.max(0, d.tuji)), 0);
  return { vrstice, bruto: v('bruto'), tuji: v('tuji'), neto: v('neto'), doplacilo };
}
