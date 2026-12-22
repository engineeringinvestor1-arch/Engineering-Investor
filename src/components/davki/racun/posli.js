/**
 * Iz izpiskov in ročnega vnosa pripravi enotno knjigo poslov: papir po ISIN, brez podvojenih, količina in cena po
 * delitvah, tečaj na dan posla. Podvojeni posli in posli z napako ostanejo v seznamu, označeni, v račun pa ne gredo.
 */

import { dan } from './datumi.js';
import { tecajPosla } from './tecaji.js';

// Količine so cela števila stomilijonink delnice, da seštevanje delnih delnic nima zaokrožitvenih napak.
export const ENOTA = 100_000_000;
const PET_DNI = 5 * 86_400;

const sekunde = (datum, ura = '00:00:00') => dan(datum) * 86_400 + +ura.slice(0, 2) * 3600 + +ura.slice(3, 5) * 60 + +ura.slice(6, 8);
const jeIsin = (x) => /^[A-Z]{2}[A-Z0-9]{10}$/.test(x);

// Oznaka papirja v ISIN: najprej podatki istega izpiska, nato kateregakoli, nazadnje ročni vnos.
function iskalnikIsin(izpiski, rocni) {
  const vIzpisku = izpiski.map((iz) => new Map(iz.papirji.flatMap((p) => p.oznake.map((o) => [o, p.isin])).reverse()));
  const kjerkoli = new Map();
  for (const m of vIzpisku) for (const [o, isin] of m) if (isin && !kjerkoli.has(o)) kjerkoli.set(o, isin);
  for (const r of rocni) if (r.oznaka && r.isin && !kjerkoli.has(r.oznaka)) kjerkoli.set(r.oznaka, r.isin);
  return (oznaka, izpisek) => vIzpisku[izpisek]?.get(oznaka) || kjerkoli.get(oznaka) || '';
}

// "ALFA(US...) Split 4 for 1 (ALFA, ALFA PROGRAMI INC, US...)" ali "...(US...) ... ISIN Change (..., US...)".
export function razcleniDogodek(opis) {
  const razmerje = opis.match(/\) Split ([\d.,]+) for ([\d.,]+) \(/i);
  const zamenjava = /ISIN Change/i.test(opis);
  if (!razmerje && !zamenjava) return null;
  const stari = opis.match(/\(([^)]*)\)/)?.[1].trim() ?? '';
  const novi = opis.trim().match(/([A-Z0-9]{12})\)$/)?.[1] ?? '';
  const st = (x) => Number(x.replace(/,/g, ''));
  return {
    isin: stari,
    novi: jeIsin(stari) && jeIsin(novi) && stari !== novi ? novi : null,
    razmerje: razmerje ? st(razmerje[1]) / st(razmerje[2]) : null,
  };
}

function dogodki(izpiski, delitve, isinZa) {
  const zamenjave = new Map();
  const surove = [];
  const nepoznani = [];
  izpiski.forEach((iz) => iz.dogodki.forEach((d) => {
    const r = razcleniDogodek(d.opis);
    if (!r || (r.razmerje != null && !(r.razmerje > 0))) { nepoznani.push(d); return; }
    if (r.novi) zamenjave.set(r.isin, r.novi);
    if (r.razmerje) surove.push({ papir: r.isin, cas: sekunde(d.datum, d.ura), datum: d.datum, razmerje: r.razmerje, vir: 'IBKR' });
  }));
  for (const d of delitve) {
    if (d.papir && d.datum && d.novih > 0 && d.starih > 0) {
      surove.push({ id: d.id, papir: jeIsin(d.papir) ? d.papir : isinZa(d.papir) || d.papir, cas: sekunde(d.datum), datum: d.datum, razmerje: d.novih / d.starih, vir: 'ročno' });
    }
  }
  // ISIN se lahko zamenja večkrat zapored; krog v podatkih se ustavi po nekaj korakih.
  const kljuc = (x) => { for (let i = 0; i < 5 && zamenjave.has(x); i++) x = zamenjave.get(x); return x; };
  const veljavne = [];
  for (const d of surove) {
    const k = kljuc(d.papir);
    // Ista delitev je lahko v več izpiskih in še v ročnem vnosu; v petih dneh šteje enkrat.
    if (!veljavne.some((v) => v.kljuc === k && Math.abs(v.cas - d.cas) < PET_DNI)) veljavne.push({ ...d, kljuc: k });
  }
  return { kljuc, delitve: veljavne, nepoznani };
}

/**
 * Vhod: { izpiski, rocni, delitve } in tečajnica. Izid: { posli, papirji (Map po ključu), delitve, nepoznani, kljucZa }.
 */
export function pripraviPosle({ izpiski = [], rocni = [], delitve = [] }, tecaji) {
  const isinZa = iskalnikIsin(izpiski, rocni);
  const dog = dogodki(izpiski, delitve, isinZa);
  const kljucZa = (oznaka, isin, izpisek = -1) => dog.kljuc(isin || isinZa(oznaka, izpisek) || oznaka);

  const posli = [];
  const prvic = new Map();
  izpiski.forEach((iz, n) => iz.posli.forEach((t) => {
    const p = { ...t, vir: 'IBKR', izpisek: n, borznik: 'IBKR', priIbkr: true, nacin: 'B' };
    if (!t.nepopoln) {
      p.cas = sekunde(t.datum, t.ura);
      p.kljuc = kljucZa(t.oznaka, '', n);
      // Isti posel v zgodnejšem izpisku pomeni, da se obdobji prekrivata. Dva enaka posla v istem izpisku sta res dva.
      const enak = `${t.oznaka}|${p.cas}|${t.kolicina}`;
      if ((prvic.get(enak) ?? n) < n) p.podvojen = true;
      else prvic.set(enak, n);
      p.kratka = t.kolicina < 0 && t.koda.split(';').includes('O');
      p.preklic = t.koda.split(';').includes('Ca');
    }
    posli.push(p);
  }));
  for (const r of rocni) {
    const oznaka = r.oznaka || r.isin;
    const prodaja = r.vrsta === 'prodaja';
    posli.push({
      id: r.id, vir: 'ročno', izpisek: -1, oznaka, ime: r.ime, valuta: r.valuta || 'EUR', datum: r.datum, ura: prodaja ? '23:59:59' : '00:00:00',
      cas: sekunde(r.datum, prodaja ? '23:59:59' : '00:00:00'), kolicina: prodaja ? -Math.abs(r.kolicina) : Math.abs(r.kolicina), cena: r.cena,
      provizija: Math.abs(r.provizija || 0), koda: '', borznik: r.borznik || 'ročno', priIbkr: /ibkr/i.test(r.borznik ?? ''), nacin: r.nacin || 'B',
      kljuc: kljucZa(oznaka, r.isin),
    });
  }

  const papirji = new Map();
  const vrste = new Map(izpiski.flatMap((iz) => iz.papirji).reverse().map((p) => [p.isin, p]));
  posli.forEach((p, i) => {
    p.vrstni = i;
    if (p.nepopoln || p.podvojen) return;
    p.smer = p.kolicina > 0 ? 1 : -1;
    const faktor = dog.delitve.reduce((f, d) => (d.kljuc === p.kljuc && d.cas > p.cas ? f * d.razmerje : f), 1);
    p.enote = Math.round(Math.abs(p.kolicina) * faktor * ENOTA);
    p.faktor = faktor;
    const t = tecajPosla(tecaji, p.valuta, p.datum);
    p.tecaj = t?.tecaj ?? null;
    p.danTecaja = t?.datum ?? null;
    p.cenaEur = t ? p.cena / t.tecaj / faktor : 0;
    p.provizijaEur = t ? p.provizija / t.tecaj : 0;
    p.znesekEur = t ? (Math.abs(p.kolicina) * p.cena) / t.tecaj : 0;

    const znan = vrste.get(p.kljuc);
    const s = papirji.get(p.kljuc) ?? { kljuc: p.kljuc, isin: jeIsin(p.kljuc) ? p.kljuc : '', oznaka: '', ime: '', vrsta: znan?.vrsta ?? '', posli: [], delitev: dog.delitve.some((d) => d.kljuc === p.kljuc) };
    // Oznaka iz izpiska ima prednost pred ročno; velja zadnja, ker se oznake med leti menjajo.
    if (!s.oznaka || p.vir === 'IBKR') s.oznaka = p.oznaka;
    s.ime = znan?.ime || p.ime || s.ime || s.oznaka;
    s.posli.push(p);
    papirji.set(p.kljuc, s);
  });
  for (const s of papirji.values()) {
    // Ob isti sekundi gre nakup pred prodajo.
    s.posli.sort((a, b) => a.cas - b.cas || b.smer - a.smer || a.vrstni - b.vrstni);
    s.posli.forEach((p, i) => { p.zapored = i; });
  }

  return { posli, papirji, delitve: dog.delitve, nepoznani: dog.nepoznani, kljucZa };
}
