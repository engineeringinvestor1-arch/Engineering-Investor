/**
 * Podatki uporabnika. Shranjeni so samo v brskalniku (localStorage), nikamor se ne pošiljajo; za prenos na drugo
 * napravo in za varnost je datoteka z varnostno kopijo.
 */

import { jeDatum } from './datumi.js';

export const KLJUC = 'ei-davki-v1';
const IZDELEK = 'ei-davki';

export const prazno = () => ({
  // leta: polja za izpiske, ki jih uporabnik ustvari vnaprej.
  razlicica: 1, leta: [], izpiski: [], rocni: [], delitve: [], rocneDividende: [], papirji: {}, tecaji: {},
  // Podatki za eDavke se shranijo samo, če uporabnik to izbere.
  zapomni: false, zavezanec: {},
  nakupi: 'prodano',
  // Skladi in ETF imajo v datoteki za Doh-KDVP oznako sklada.
  oznaciSklade: true,
});

export const jePrazno = (s) => !s.izpiski.length && !s.rocni.length && !s.rocneDividende.length;
export const noviId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const besedilo = (x) => (typeof x === 'string' ? x : '');
const seznam = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
const predmet = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

// Iz prebranega predmeta naredi veljavno stanje: česar ni ali je napačne oblike, dobi privzeto vrednost.
export function uredi(surovo) {
  const s = predmet(surovo);
  const izpiski = seznam(s.izpiski).filter((iz) => jeDatum(iz.od) && jeDatum(iz.do)).map((iz) => ({
    ...iz, racun: besedilo(iz.racun), drugi: predmet(iz.drugi),
    ...Object.fromEntries(['posli', 'dividende', 'papirji', 'stanja', 'dogodki'].map((k) => [k, seznam(iz[k])])),
  }));
  return {
    ...prazno(),
    leta: [...new Set(Array.isArray(s.leta) ? s.leta : [])].filter((l) => Number.isInteger(l) && l >= 1990 && l <= 2100).sort((a, b) => a - b),
    izpiski,
    rocni: seznam(s.rocni).filter((r) => jeDatum(r.datum) && r.kolicina > 0 && r.cena >= 0 && (r.oznaka || r.isin)),
    delitve: seznam(s.delitve).filter((d) => jeDatum(d.datum) && d.papir && d.novih > 0 && d.starih > 0),
    rocneDividende: seznam(s.rocneDividende).filter((d) => jeDatum(d.datum) && d.bruto > 0 && (d.oznaka || d.isin)),
    papirji: predmet(s.papirji),
    tecaji: predmet(s.tecaji),
    zapomni: s.zapomni === true,
    zavezanec: s.zapomni === true ? predmet(s.zavezanec) : {},
    nakupi: s.nakupi === 'zaloga' ? 'zaloga' : 'prodano',
    oznaciSklade: s.oznaciSklade !== false,
  };
}

export function nalozi(shramba = globalThis.localStorage) {
  let zapis = null;
  try {
    zapis = shramba.getItem(KLJUC);
    return zapis ? uredi(JSON.parse(zapis)) : prazno();
  } catch {
    // Poškodovanega zapisa ne prepišemo: ostane pod drugim ključem, da ga je mogoče rešiti.
    try { if (zapis) shramba.setItem(`${KLJUC}-poskodovano`, zapis); } catch { /* zasebno okno */ }
    return prazno();
  }
}

// Ob izbrisu vseh podatkov gre tudi poškodovani zapis.
export function izbrisiPoskodovano(shramba = globalThis.localStorage) {
  try { shramba.removeItem(`${KLJUC}-poskodovano`); } catch { /* zasebno okno */ }
}

// Vrne false, kadar brskalnik zapisa ne sprejme (zasebno okno ali polna shramba).
export function shrani(stanje, shramba = globalThis.localStorage) {
  try {
    shramba.setItem(KLJUC, JSON.stringify(stanje.zapomni ? stanje : { ...stanje, zavezanec: {} }));
    return true;
  } catch {
    return false;
  }
}

export const kopija = (stanje) => JSON.stringify({ izdelek: IZDELEK, ...stanje, zavezanec: stanje.zapomni ? stanje.zavezanec : {} });

export function izKopije(zapis) {
  try {
    const s = JSON.parse(zapis);
    return s?.izdelek === IZDELEK ? uredi(s) : null;
  } catch {
    return null;
  }
}

const odtis = (iz) => [...iz.posli.map((t) => `T|${t.oznaka}|${t.datum}|${t.ura}|${t.kolicina}`), ...iz.dividende.map((d) => `D|${d.davek}|${d.oznaka}|${d.datum}|${d.znesek}`)];

// Številka računa je lahko pred uvozom izbrisana. Takrat o istem računu ob istem zadnjem dnevu odloči stanje papirjev.
const istiRacun = (a, b) => (a.racun && b.racun ? a.racun === b.racun : a.do !== b.do || JSON.stringify(a.stanja) === JSON.stringify(b.stanja));

// Izpisek a pove vse, kar pove b: isti račun, daljše ali enako obdobje in vsi njegovi posli in dividende.
function vsebuje(a, b) {
  if (!istiRacun(a, b) || a.od > b.od || a.do < b.do) return false;
  const vA = new Set(odtis(a));
  return odtis(b).every((x) => vA.has(x));
}

/**
 * Doda izpiske. Novejši izpisek istega obdobja (na primer Year to Date) zamenja starega; izpisek, ki ne pove nič
 * novega, se preskoči. Prekrivanje obdobij ni težava, ker račun podvojene posle prepozna.
 */
export function dodajIzpiske(obstojeci, novi) {
  let izpiski = [...obstojeci];
  const izid = { dodani: 0, zamenjani: 0, preskoceni: 0 };
  for (const n of novi) {
    const stari = izpiski.filter((x) => vsebuje(n, x));
    if (stari.length) {
      izpiski = [...izpiski.filter((x) => !stari.includes(x)), n];
      izid.zamenjani += 1;
    } else if (izpiski.some((x) => vsebuje(x, n))) izid.preskoceni += 1;
    else {
      izpiski.push(n);
      izid.dodani += 1;
    }
  }
  izpiski.sort((a, b) => a.od.localeCompare(b.od) || a.do.localeCompare(b.do));
  return { izpiski, ...izid };
}
