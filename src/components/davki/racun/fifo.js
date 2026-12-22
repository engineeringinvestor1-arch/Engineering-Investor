/**
 * FIFO za en papir: vsaka prodaja se poveže z najstarejšimi nakupi, davek se računa za vsak povezani del posebej.
 *
 * Mesta nakupov (od, do) so zaporedna: prvi kupljeni kos ima mesto 1, naslednji naprej. Z njimi pravilo 30 dni ve,
 * kateri nakupi so že nadomestili prejšnjo prodajo z izgubo.
 */

import { dan, dodajLeta } from './datumi.js';
import { ENOTA } from './posli.js';
import { NORMIRANI_STROSKI, OKNO_DNI, STOPNJE } from './pravila.js';

// Do 0,0001 delnice velja, da je zaloga prazna. Po delitvi lahko ostane še manjši zaokrožitveni ostanek.
const PRAZNO = 10_000;
const OSTANEK_PO_DELITVI = 5_000;

export function stopnja(nakup, prodaja) {
  return STOPNJE.find((s) => prodaja >= dodajLeta(nakup, s.let)).stopnja;
}

export const normirani = (dobicek, nabavna, prodajna) => (dobicek > 0 ? Math.min(dobicek, NORMIRANI_STROSKI * (nabavna + prodajna)) : 0);

/**
 * Pravilo 30 dni za eno prodajo: koliko kosov, prodanih z izgubo, je nadomeščenih z nakupom v oknu (oznaka NE).
 *
 * Po razlagi FURS se prodaje obravnavajo po vrsti, vsak nadomestni kos šteje enkrat, izvorni nakup pa ni nadomestek.
 * Izvorni so vsi nakupi s prvega dne, ko se je zaloga začela (primer 17 v razlagi FURS); če prodaja izprazni
 * zalogo, so nadomestki samo še nakupi po njej.
 */
function nadomesceno({ zIzgubo, zaloga, doslej, pred, doKonca, izvorni, porabljeno }) {
  const zacetek = zaloga <= PRAZNO ? Math.max(porabljeno, doslej) : Math.max(porabljeno, pred, izvorni);
  const ne = Math.max(0, Math.min(zIzgubo, doKonca - zacetek));
  return { ne, porabljeno: ne > 0 ? zacetek + ne : porabljeno };
}

/**
 * Vhod: posli enega papirja po času (iz pripraviPosle). Izid: { nakupi, prodaje, deli }.
 * Del je { nakup, prodaja, enote, kolicina, nabavna, prodajna, rezultat, normirani, stopnja, osnova, steje, neSteje, poProvizijah }.
 */
export function fifo(posli, { delitev = false } = {}) {
  const nakupi = [];
  const prodaje = [];
  const deli = [];
  const ostanek = delitev ? OSTANEK_PO_DELITVI : 0;
  let kupljeno = 0;
  let zaloga = 0;
  let prvi = 0;
  let cikel = { datum: '', izvorni: 0, prodano: false };

  for (const p of posli) {
    if (p.smer > 0) {
      const n = { posel: p, datum: p.datum, od: kupljeno, do: kupljeno + p.enote, ostane: p.enote };
      nakupi.push(n);
      kupljeno = n.do;
      if (zaloga <= PRAZNO) cikel = { datum: p.datum, izvorni: n.do, prodano: false };
      else if (p.datum === cikel.datum && !cikel.prodano) cikel.izvorni = n.do;
      zaloga += p.enote;
      continue;
    }
    const s = { posel: p, datum: p.datum, deli: [], manjka: p.enote, doslej: kupljeno };
    while (s.manjka > 0 && prvi < nakupi.length) {
      const n = nakupi[prvi];
      if (n.ostane === 0) { prvi++; continue; }
      const enote = Math.min(s.manjka, n.ostane);
      const od = n.do - n.ostane;
      n.ostane -= enote;
      s.manjka -= enote;
      if (enote <= ostanek) continue;
      const kolicina = enote / ENOTA;
      const nabavna = kolicina * n.posel.cenaEur;
      const prodajna = kolicina * p.cenaEur;
      const rezultat = prodajna - nabavna;
      const st = stopnja(n.datum, p.datum);
      const stroski = normirani(rezultat, nabavna, prodajna);
      const del = {
        nakup: n, prodaja: s, enote, od, do: od + enote, kolicina, nabavna, prodajna, rezultat, stopnja: st, normirani: stroski,
        osnova: st > 0 && rezultat > 0 ? rezultat - stroski : 0,
        izguba: st > 0 && rezultat < -0.000001, ne: 0,
        poProvizijah: rezultat - (n.posel.provizijaEur * enote) / n.posel.enote - (p.provizijaEur * enote) / p.enote,
      };
      s.deli.push(del);
      deli.push(del);
    }
    cikel.prodano = true;
    zaloga = Math.max(0, zaloga - (p.enote - s.manjka));
    s.zaloga = zaloga;
    s.izvorni = cikel.izvorni;
    prodaje.push(s);
  }

  // Okno gleda tudi nakupe po prodaji, zato pravilo teče šele, ko so znani vsi nakupi.
  const kupljenoDo = (d, vkljucno) => nakupi.reduce((v, n) => (dan(n.datum) < d || (vkljucno && dan(n.datum) === d) ? v + n.posel.enote : v), 0);
  let porabljeno = 0;
  for (const s of prodaje) {
    s.zIzgubo = s.deli.reduce((v, d) => (d.izguba ? v + d.enote : v), 0);
    s.ne = 0;
    s.mejaNe = 0;
    if (!s.zIzgubo) continue;
    const d = dan(s.datum);
    const r = nadomesceno({ zIzgubo: s.zIzgubo, zaloga: s.zaloga, doslej: s.doslej, pred: kupljenoDo(d - OKNO_DNI, false), doKonca: kupljenoDo(d + OKNO_DNI, true), izvorni: s.izvorni, porabljeno });
    porabljeno = r.porabljeno;
    s.ne = r.ne;
    let ostane = r.ne;
    for (const x of s.deli) {
      if (!x.izguba || ostane <= 0) continue;
      x.ne = Math.min(x.enote, ostane);
      ostane -= x.ne;
      s.mejaNe = x.od + x.ne;
    }
  }
  for (const x of deli) {
    x.steje = x.izguba ? (x.rezultat * (x.enote - x.ne)) / x.enote : 0;
    x.neSteje = x.izguba ? (x.rezultat * x.ne) / x.enote : 0;
    // Prodaja se v popisnem listu razdeli na del NE (do zadnjega nadomeščenega kosa) in del DA.
    x.vNe = Math.max(0, Math.min(x.do, x.prodaja.mejaNe) - x.od);
  }
  return { nakupi, prodaje, deli };
}
