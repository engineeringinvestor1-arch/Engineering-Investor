/**
 * Doh-KDVP: povzetek davčnega leta in popisni listi, kot jih zahtevajo eDavki.
 *
 * V napoved ne gredo prodaje po 15 letih imetništva in papirji, ki jih uporabnik izloči (na primer kripto).
 */

import { dan, letoOd } from './datumi.js';
import { ENOTA } from './posli.js';
import { OKNO_DNI, PRVO_LETO_STOPENJ } from './pravila.js';

const vsota = (seznam, f) => seznam.reduce((v, x) => v + f(x), 0);

// Deli prodaj, ki sodijo v napoved za izbrano leto.
export const deliLeta = (knjiga, leto) => knjiga.papirji.flatMap((p) => (p.vKdvp ? p.deli.filter((d) => letoOd(d.prodaja.datum) === leto && d.stopnja > 0) : []));

// Izgube zmanjšajo dobičke istega leta. Osnova z različnimi stopnjami se zmanjša sorazmerno (97. člen ZDoh-2, četrti odstavek).
export function davekLeta(deli) {
  const pozitivne = vsota(deli, (d) => d.osnova);
  const osnova = Math.max(0, pozitivne + vsota(deli, (d) => d.steje));
  const davek = pozitivne === 0 ? 0 : (osnova / pozitivne) * vsota(deli, (d) => d.stopnja * d.osnova);
  return { pozitivne, osnova, davek };
}

// Isti davek po stopnjah, da je razvidno, od kod znesek: [{ stopnja, osnova, poIzgubah, davek }].
export function poStopnjah(deli) {
  const { pozitivne, osnova } = davekLeta(deli);
  const delez = pozitivne === 0 ? 0 : osnova / pozitivne;
  const stopnje = [...new Set(deli.filter((d) => d.osnova > 0).map((d) => d.stopnja))].sort((x, y) => y - x);
  return stopnje.map((stopnja) => {
    const o = vsota(deli, (d) => (d.stopnja === stopnja ? d.osnova : 0));
    return { stopnja, osnova: o, poIzgubah: o * delez, davek: stopnja * o * delez };
  });
}

export function povzetekLeta(knjiga, leto) {
  const deli = deliLeta(knjiga, leto);
  const vKdvp = knjiga.papirji.filter((p) => p.vKdvp);
  const prodaje = vKdvp.flatMap((p) => p.prodaje.filter((s) => letoOd(s.datum) === leto));
  const zIzgubo = prodaje.filter((s) => s.zIzgubo > 0);
  const { pozitivne, osnova, davek } = davekLeta(deli);
  return {
    leto,
    prodaj: new Set(deli.map((d) => d.prodaja)).size,
    vrednost: vsota(deli, (d) => d.prodajna),
    dobicki: vsota(deli, (d) => Math.max(0, d.rezultat)),
    stejejo: vsota(deli, (d) => d.steje),
    neStejejo: vsota(deli, (d) => d.neSteje),
    normirani: vsota(deli, (d) => d.normirani),
    pozitivne,
    osnova,
    davek: leto >= PRVO_LETO_STOPENJ ? davek : null,
    oproscene: vKdvp.flatMap((p) => p.deli).filter((d) => letoOd(d.prodaja.datum) === leto && d.stopnja === 0).length,
    // Do tega dne lahko nov nakup razveljavi zadnjo izgubo v letu.
    oknoDo: zIzgubo.length ? Math.max(...zIzgubo.map((s) => dan(s.datum))) + OKNO_DNI : null,
  };
}

// Leta, v katerih je bila kakšna prodaja ali izplačana dividenda, najnovejše prvo.
export function letaZPodatki(knjiga) {
  const leta = new Set(knjiga.papirji.flatMap((p) => p.prodaje.map((s) => letoOd(s.datum))));
  for (const d of knjiga.dividende) leta.add(d.leto);
  return [...leta].sort((a, b) => b - a);
}

const kolicina = (enote) => enote / ENOTA;

/**
 * Popisni listi za leto, en na papir: [{ kljuc, oznaka, isin, ime, sklad, vrstice }]. Vrstica je nakup ali prodaja z zalogo po njej.
 *
 * nakupi = 'prodano' (privzeto, kot v Excelu): pri nakupu je samo del, prodan v tem letu, zato je zaloga na koncu 0.
 * nakupi = 'zaloga' (kot v primeru FURS, vprašanje 17): pri nakupu je vsa količina, ki je bila na začetku leta še v lasti,
 * in vsi nakupi leta; na koncu ostane dejanska zaloga. Davek je pri obeh enak.
 */
export function popisniListi(knjiga, leto, { nakupi = 'prodano' } = {}) {
  const listi = [];
  for (const p of knjiga.papirji) {
    if (!p.vKdvp) continue;
    const deli = p.deli.filter((d) => letoOd(d.prodaja.datum) === leto && d.stopnja > 0);
    if (!deli.length) continue;

    const enoteNakupa = new Map();
    if (nakupi === 'zaloga') {
      for (const n of p.nakupi) {
        if (letoOd(n.datum) > leto) continue;
        // Odštejejo se prodaje prejšnjih let in letošnje oproščene prodaje, ki jih v napovedi ni.
        const zunaj = vsota(p.deli, (d) => (d.nakup === n && (letoOd(d.prodaja.datum) < leto || (letoOd(d.prodaja.datum) === leto && d.stopnja === 0)) ? d.enote : 0));
        if (n.posel.enote - zunaj > 0) enoteNakupa.set(n, n.posel.enote - zunaj);
      }
    } else for (const d of deli) enoteNakupa.set(d.nakup, (enoteNakupa.get(d.nakup) ?? 0) + d.enote);

    const prodaje = new Map();
    for (const d of deli) {
      const s = prodaje.get(d.prodaja) ?? { ne: 0, da: 0, rezultatNe: 0, rezultatDa: 0 };
      s.ne += d.vNe;
      s.da += d.enote - d.vNe;
      s.rezultatNe += (d.rezultat * d.vNe) / d.enote;
      s.rezultatDa += (d.rezultat * (d.enote - d.vNe)) / d.enote;
      prodaje.set(d.prodaja, s);
    }

    const posli = [
      ...[...enoteNakupa].map(([n, enote]) => ({ posel: n.posel, nakup: true, enote })),
      ...[...prodaje].flatMap(([s, x]) => [
        ...(x.ne > 0 ? [{ posel: s.posel, enote: x.ne, steje: false, rezultat: x.rezultatNe }] : []),
        ...(x.da > 0 ? [{ posel: s.posel, enote: x.da, steje: true, rezultat: x.rezultatDa }] : []),
      ]),
    ].sort((a, b) => a.posel.zapored - b.posel.zapored);

    let zaloga = 0;
    const vrstice = posli.map((x, i) => {
      zaloga += x.nakup ? x.enote : -x.enote;
      const skupno = { zap: i + 1, datum: x.posel.datum, kolicina: kolicina(x.enote), cena: x.posel.cenaEur, zaloga: kolicina(zaloga), posel: x.posel };
      return x.nakup ? { vrsta: 'nakup', nacin: x.posel.nacin, ...skupno } : { vrsta: 'prodaja', steje: x.steje, rezultat: x.rezultat, ...skupno };
    });
    listi.push({ kljuc: p.kljuc, oznaka: p.oznaka, isin: p.isin, ime: p.ime, sklad: p.sklad, vrstice });
  }
  return listi;
}
