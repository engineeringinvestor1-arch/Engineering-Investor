/**
 * Pregled naložb: stanje, vrednost, realizirano, dividende, letni donos in davek, če bi se vse prodalo danes.
 * Tu so provizije upoštevane (za razliko od napovedi, kjer jih nadomestijo normirani stroški).
 */

import { dan, letoOd } from './datumi.js';
import { stopnja, normirani } from './fifo.js';
import { ENOTA } from './posli.js';
import { davekLeta, deliLeta } from './kdvp.js';
import { PRVO_LETO_STOPENJ } from './pravila.js';
import { zadnjiTecaj } from './tecaji.js';

const vsota = (seznam, f) => seznam.reduce((v, x) => v + f(x), 0);
// Cena iz izpiska velja za papir, ki je bil v zadnjem mesecu pred zadnjim dnem izpiskov še v seznamu.
const CENA_VELJA_DNI = 31;

/**
 * Letna stopnja donosa denarnih tokov [{ datum, znesek }], leto ima 365 dni (enako kot XIRR v Excelu).
 * Brez vsaj enega vplačila in enega izplačila donosa ni (null).
 */
export function xirr(tokovi) {
  if (!tokovi.some((t) => t.znesek > 0) || !tokovi.some((t) => t.znesek < 0)) return null;
  const prvi = Math.min(...tokovi.map((t) => dan(t.datum)));
  const cas = tokovi.map((t) => (dan(t.datum) - prvi) / 365);
  const nsv = (r) => tokovi.reduce((v, t, i) => v + t.znesek / (1 + r) ** cas[i], 0);
  // Razpolavljanje: počasnejše od Newtona, a vedno najde ničlo med mejama.
  let a = -0.9999, b = 1;
  while (nsv(b) > 0 && b < 1e6) b *= 4;
  if (nsv(a) * nsv(b) > 0) return null;
  for (let i = 0; i < 200 && b - a > 1e-13; i++) {
    const s = (a + b) / 2;
    if (nsv(a) * nsv(s) <= 0) b = s; else a = s;
  }
  return (a + b) / 2;
}

// Dan, na katerega se vrednotijo naložbe: zadnji dan izpiskov ali zadnji posel, brez izpiskov današnji dan.
export function danStanja(izpiski, posli, danes) {
  const zadnjiPosel = posli.reduce((d, p) => (p.datum > d ? p.datum : d), '');
  const zadnjiIzpisek = izpiski.reduce((d, iz) => (iz.do > d ? iz.do : d), '');
  return zadnjiIzpisek ? (zadnjiIzpisek > zadnjiPosel ? zadnjiIzpisek : zadnjiPosel) : danes;
}

// Zadnja znana cena papirja: ročna, sicer Close Price iz najnovejšega izpiska.
function zadnjaCena(papir, izpiski, kljucZa) {
  const r = papir.nastavitve;
  let najdena = null;
  const zadnji = izpiski.reduce((d, iz) => (iz.do > d ? iz.do : d), '');
  izpiski.forEach((iz, n) => iz.stanja.forEach((s) => {
    if (kljucZa(s.oznaka, '', n) !== papir.kljuc || dan(iz.do) < dan(zadnji) - CENA_VELJA_DNI) return;
    if (!najdena || iz.do >= najdena.do) najdena = { do: iz.do, cena: s.cena, valuta: s.valuta };
  }));
  if (r?.cena > 0) return { cena: r.cena, valuta: r.valuta || najdena?.valuta || 'EUR', rocna: true };
  return najdena?.cena > 0 ? najdena : null;
}

/** Vhod je knjiga iz izracunaj.js in izpiski. Izid: { dan, nalozbe, leta, skupaj }. */
export function pregled(knjiga, izpiski, tecaji) {
  const { stanjeNaDan } = knjiga;
  const nalozbe = knjiga.papirji.map((p) => {
    const odprti = p.nakupi.filter((n) => n.ostane > 0);
    const enote = vsota(odprti, (n) => n.ostane);
    const odprto = enote / ENOTA > 0.0001;
    const cena = zadnjaCena(p, izpiski, knjiga.kljucZa);
    const tecaj = cena ? zadnjiTecaj(tecaji, cena.valuta, stanjeNaDan)?.tecaj : null;
    const cenaEur = tecaj ? cena.cena / tecaj : null;
    const vlozeno = odprto ? vsota(odprti, (n) => (n.ostane / ENOTA) * n.posel.cenaEur + (n.posel.provizijaEur * n.ostane) / n.posel.enote) : 0;
    const vrednost = !odprto ? 0 : cenaEur == null ? vlozeno : (enote / ENOTA) * cenaEur;
    const davek = !odprto || cenaEur == null || !p.vKdvp ? 0 : vsota(odprti, (n) => {
      const kosov = n.ostane / ENOTA;
      const dobicek = kosov * (cenaEur - n.posel.cenaEur);
      return stopnja(n.datum, stanjeNaDan) * (dobicek - normirani(dobicek, kosov * n.posel.cenaEur, kosov * cenaEur));
    });
    const dividende = vsota(knjiga.dividende.filter((d) => d.kljuc === p.kljuc), (d) => d.neto);
    const realizirano = vsota(p.deli, (d) => d.poProvizijah);
    return {
      kljuc: p.kljuc, oznaka: p.oznaka, ime: p.ime, isin: p.isin, vKdvp: p.vKdvp, odprto, kolicina: enote / ENOTA,
      povprecna: odprto ? vlozeno / (enote / ENOTA) : null, cena: cenaEur, brezCene: odprto && cenaEur == null, vlozeno, vrednost,
      dobicek: vrednost - vlozeno, realizirano, dividende, skupaj: vrednost - vlozeno + realizirano + dividende, davek,
    };
  }).sort((a, b) => (Number(b.odprto) - Number(a.odprto)) || (a.odprto ? b.vrednost - a.vrednost : b.realizirano - a.realizirano));

  const vrednost = vsota(nalozbe, (n) => n.vrednost);
  const vlozeno = vsota(nalozbe, (n) => n.vlozeno);
  const upostevani = knjiga.papirji.flatMap((p) => p.posli);
  const prviDan = [...upostevani, ...knjiga.dividende].reduce((d, x) => (!d || x.datum < d ? x.datum : d), '');
  const tokovi = [
    ...upostevani.map((p) => ({ datum: p.datum, znesek: -p.smer * p.znesekEur - p.provizijaEur })),
    ...knjiga.dividende.map((d) => ({ datum: d.datum, znesek: d.neto })),
    { datum: stanjeNaDan, znesek: vrednost },
  ];
  const letniDonos = prviDan && dan(stanjeNaDan) - dan(prviDan) >= 365 ? xirr(tokovi) : null;

  const prvoLeto = prviDan ? letoOd(prviDan) : letoOd(stanjeNaDan);
  const leta = !prviDan ? [] : Array.from({ length: letoOd(stanjeNaDan) - prvoLeto + 1 }, (_, i) => {
    const leto = prvoLeto + i;
    const tega = upostevani.filter((p) => letoOd(p.datum) === leto);
    const div = knjiga.dividende.filter((d) => d.leto === leto);
    return {
      leto,
      nakupi: vsota(tega, (p) => (p.smer > 0 ? p.znesekEur : 0)),
      prodaje: vsota(tega, (p) => (p.smer < 0 ? p.znesekEur : 0)),
      realizirano: vsota(knjiga.papirji.flatMap((p) => p.deli), (d) => (letoOd(d.prodaja.datum) === leto ? d.poProvizijah : 0)),
      dividende: vsota(div, (d) => d.bruto),
      tuji: vsota(div, (d) => d.tuji),
      provizije: vsota(tega, (p) => p.provizijaEur),
      davek: leto >= PRVO_LETO_STOPENJ ? davekLeta(deliLeta(knjiga, leto)).davek : null,
    };
  });

  const davek = Math.max(0, vsota(nalozbe, (n) => n.davek));
  return {
    dan: stanjeNaDan, nalozbe, leta,
    skupaj: {
      vrednost, vlozeno, dobicek: vrednost - vlozeno, realizirano: vsota(nalozbe, (n) => n.realizirano),
      dividende: vsota(knjiga.dividende, (d) => d.neto), letniDonos, davek, poDavku: vrednost - davek,
    },
  };
}
