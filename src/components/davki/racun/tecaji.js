/**
 * Tečaji: koliko enot tuje valute je vreden 1 EUR. Navodilo FURS zahteva tečaj, ki ga objavlja Banka Slovenije, na dan
 * pridobitve oziroma odsvojitve; to so referenčni tečaji ECB. Za dan brez objave velja zadnji prejšnji.
 *
 * Vgrajeni tečaji so v public/davki/tecaji.json ({ dnevi: [...], valute: { USD: [...] } }), dodatne naloži uporabnik.
 */

import { dan, iso, jeDatum, zadnjiDanTecajev } from './datumi.js';

// Vgrajeni in dodani tečaji v eno tečajnico. Za isti dan velja vgrajeni.
export function tecajnica(vgrajeni, dodani = {}) {
  const valute = new Map();
  const imena = new Set([...Object.keys(vgrajeni?.valute ?? {}), ...Object.keys(dodani)]);
  for (const v of imena) {
    const poDnevih = new Map(Object.entries(dodani[v] ?? {}).map(([d, t]) => [dan(d), t]));
    (vgrajeni?.valute?.[v] ?? []).forEach((t, i) => { if (t) poDnevih.set(dan(vgrajeni.dnevi[i]), t); });
    const dnevi = [...poDnevih.keys()].sort((a, b) => a - b);
    valute.set(v, { dnevi, tecaji: dnevi.map((d) => poDnevih.get(d)) });
  }
  return valute;
}

// Zadnji tečaj, objavljen do vključno danega dne: { tecaj, datum } ali null.
export function zadnjiTecaj(tecaji, valuta, datum) {
  if (valuta === 'EUR') return { tecaj: 1, datum };
  const t = tecaji.get(valuta);
  if (!t) return null;
  const d = dan(datum);
  let a = 0, b = t.dnevi.length;
  while (a < b) {
    const s = (a + b) >> 1;
    if (t.dnevi[s] <= d) a = s + 1; else b = s;
  }
  return a === 0 ? null : { tecaj: t.tecaji[a - 1], datum: iso(t.dnevi[a - 1]) };
}

// Tečaj za posel. Če zadnji znani tečaj ni z zadnjega dne objave, manjka: s starim bi bil znesek napačen.
export function tecajPosla(tecaji, valuta, datum) {
  const t = zadnjiTecaj(tecaji, valuta, datum);
  if (!t || valuta === 'EUR') return t;
  return dan(t.datum) >= zadnjiDanTecajev(dan(datum)) ? t : null;
}

// Zadnji dan, za katerega ima tečajnica katerikoli tečaj.
export function zadnjiDan(tecaji) {
  let d = 0;
  for (const t of tecaji.values()) d = Math.max(d, t.dnevi.at(-1) ?? 0);
  return d ? iso(d) : null;
}

// Valute, ki jih objavlja Banka Slovenije, in tri ukinjene, ki so pri starejših poslih še mogoče (BGN, HRK, RUB).
export const VALUTE = ['AUD', 'BGN', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'GBP', 'HKD', 'HRK', 'HUF', 'IDR', 'ILS', 'INR', 'ISK', 'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RON', 'RUB', 'SEK', 'SGD', 'THB', 'TRY', 'USD', 'ZAR'];

/**
 * Iz naloženih tečajev vzame samo potrebne: pri vgrajenih valutah nove dneve, starejše dneve in druge valute pa samo,
 * če kakšnemu poslu manjkajo. Cel seznam Banke Slovenije bi vzel skoraj dva milijona znakov shrambe brskalnika, ki je
 * skupna z ostalimi stranmi Engineering Investor.
 */
export function potrebniTecaji(novi, vgrajeni, manjkajo) {
  const prvi = vgrajeni?.dnevi[0];
  const zadnji = vgrajeni?.dnevi.at(-1);
  const vzemi = (valuta, datum) => (vgrajeni?.valute[valuta] ? datum > zadnji || (datum < prvi && manjkajo.has(valuta)) : manjkajo.has(valuta));
  return Object.fromEntries(Object.entries(novi)
    .map(([valuta, dnevi]) => [valuta, Object.fromEntries(Object.entries(dnevi).filter(([datum]) => vzemi(valuta, datum)))])
    .filter(([, dnevi]) => Object.keys(dnevi).length));
}

// Dnevna datoteka ECB ima datum "21 December 2026", zgodovina pa "2026-12-21".
const MESECI = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function datumEcb(niz) {
  const [, d, mesec, leto] = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(niz ?? '') ?? [];
  const m = MESECI.indexOf(mesec) + 1;
  return m ? `${leto}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}` : niz;
}

/**
 * Tečaji iz datoteke, ki jo naloži uporabnik: { USD: { '2026-12-21': 1.0707 } }. Bere seznam Banke Slovenije (XML),
 * seznam ECB (XML) ter dnevno datoteko in zgodovino ECB (CSV, prva vrstica Date,USD,JPY,...). Neprepoznana datoteka
 * vrne prazen izid.
 */
export function preberiTecaje(besedilo) {
  const izid = {};
  const dodaj = (valuta, datum, niz) => {
    const t = Number(niz);
    if (/^[A-Z]{3}$/.test(valuta) && jeDatum(datum) && t > 0) (izid[valuta] ??= {})[datum] = t;
  };
  if (/<tecajnica\b/.test(besedilo)) {
    for (const [, datum, dnevni] of besedilo.matchAll(/<tecajnica[^>]*\bdatum="([^"]+)"[^>]*>([\s\S]*?)<\/tecajnica>/g)) {
      for (const [, valuta, t] of dnevni.matchAll(/<tecaj[^>]*\boznaka="([A-Z]{3})"[^>]*>([^<]+)</g)) dodaj(valuta, datum, t.trim());
    }
  } else if (/<Cube\b/.test(besedilo)) {
    for (const [, datum, dnevni] of besedilo.matchAll(/<Cube\s+time=["']([^"']+)["']\s*>([\s\S]*?)<\/Cube>/g)) {
      for (const [, valuta, t] of dnevni.matchAll(/currency=["']([A-Z]{3})["']\s+rate=["']([^"']+)["']/g)) dodaj(valuta, datum, t);
    }
  } else {
    const [glava, ...ostale] = besedilo.replace(/^\uFEFF/, '').split(/\r?\n/).map((v) => v.split(',').map((x) => x.trim()));
    if (glava?.[0] === 'Date') for (const v of ostale) glava.forEach((valuta, i) => { if (i > 0) dodaj(valuta, datumEcb(v[0]), v[i]); });
  }
  return izid;
}
