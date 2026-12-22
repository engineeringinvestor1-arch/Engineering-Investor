/**
 * Osem preverb pred oddajo. Vsaka pove, ali je v redu, in če ni, kaj narediti.
 */

import { dan, iso, letoOd, slDatum } from './datumi.js';
import { popisniListi, povzetekLeta } from './kdvp.js';
import { poljaLet } from './leta.js';
import { ENOTA } from './posli.js';

const zadnjiDanIzpiskov = (izpiski) => izpiski.reduce((d, iz) => (iz.do > d ? iz.do : d), '');
const st = (x) => String(Math.round(x * 10_000) / 10_000).replace('.', ',');

// Prvi dan izpiska, pred katerim manjka obdobje: noben zgodnejši izpisek ne sega vsaj do pet dni prej.
export function luknja(izpiski) {
  const prvi = izpiski.reduce((d, iz) => (!d || iz.od < d ? iz.od : d), '');
  const l = izpiski.filter((iz) => iz.od > prvi && !izpiski.some((x) => x.od < iz.od && dan(x.do) >= dan(iz.od) - 5));
  return l.map((iz) => iz.od).sort()[0] ?? null;
}

// Količine iz poslov proti stanju v zadnjem izpisku. Računa z istim zadnjim dnem se seštejeta.
export function neujemanja(knjiga, izpiski) {
  const zadnji = zadnjiDanIzpiskov(izpiski);
  if (!zadnji) return [];
  const poRacunih = new Map();
  izpiski.forEach((iz, n) => { if (iz.do === zadnji) poRacunih.set(iz.racun || JSON.stringify(iz.stanja), { iz, n }); });
  const priIbkr = new Map();
  for (const { iz, n } of poRacunih.values()) {
    for (const s of iz.stanja) {
      const k = knjiga.kljucZa(s.oznaka, '', n);
      priIbkr.set(k, { oznaka: s.oznaka, kolicina: (priIbkr.get(k)?.kolicina ?? 0) + s.kolicina });
    }
  }
  const izid = [];
  for (const p of knjiga.papirji) {
    const izPoslov = p.posli.reduce((v, x) => (x.priIbkr ? v + x.smer * x.enote : v), 0) / ENOTA;
    const ibkr = priIbkr.get(p.kljuc)?.kolicina ?? 0;
    if (Math.abs(ibkr - izPoslov) > 0.002) izid.push({ kljuc: p.kljuc, oznaka: p.oznaka, ibkr, izPoslov });
    priIbkr.delete(p.kljuc);
  }
  for (const [kljuc, s] of priIbkr) if (Math.abs(s.kolicina) > 0.002) izid.push({ kljuc, oznaka: s.oznaka, ibkr: s.kolicina, izPoslov: 0 });
  return izid;
}

// Posli in dividende, ki jim manjka tečaj.
export const brezTecaja = (knjiga) => [...knjiga.papirji.flatMap((p) => p.posli), ...knjiga.dividende].filter((x) => x.tecaj == null);

export function preverbe(knjiga, stanje, leto) {
  const { izpiski } = stanje;
  const veljavni = knjiga.papirji.flatMap((p) => p.posli);
  const zadnji = zadnjiDanIzpiskov(izpiski);
  const izid = [];
  const dodaj = (id, ime, tezava, vRedu) => izid.push({ id, ime, ok: !tezava, opis: tezava || vRedu });

  // 1. Izpiski
  const manjka = luknja(izpiski);
  const praznaLeta = poljaLet(stanje).filter((p) => !p.izpiski.length).map((p) => p.leto);
  dodaj('izpisek', 'Izpisek IBKR',
    !izpiski.length && !veljavni.length ? 'Ni podatkov. Dodaj izpisek IBKR ali posle vpiši ročno.' : manjka ? `Manjka izpisek za obdobje pred ${slDatum(manjka)}.`
      : praznaLeta.length && `${praznaLeta.length > 1 ? `Polja za leta ${praznaLeta.join(', ')} so prazna` : `Polje za leto ${praznaLeta[0]} je prazno`}. V zavihku Podatki prilepi izpisek ali polje odstrani.`,
    !izpiski.length ? 'Brez izpiska IBKR, upoštevan je samo ročni vnos.'
      : `Izpiskov: ${izpiski.length}, obdobje od ${slDatum(izpiski.reduce((d, x) => (x.od < d ? x.od : d), izpiski[0].od))} do ${slDatum(zadnji)}.`);

  // 2. Branje poslov
  const napacni = knjiga.posli.filter((p) => p.napaka);
  const podvojenih = knjiga.posli.filter((p) => p.podvojen).length;
  dodaj('branje', 'Branje poslov',
    napacni.length && `Napačno prebranih vrstic: ${napacni.length} (prva: ${napacni[0].oznaka || 'brez oznake'}${napacni[0].datum ? `, ${slDatum(napacni[0].datum)}` : ''}). Izpisek prenesi znova v obliki CSV. Pri urejanju v Excelu vrstice samo izbriši, besedila ne razdeli v stolpce.`,
    `Prebranih poslov: ${veljavni.length}${podvojenih ? `, podvojeni preskočeni: ${podvojenih}` : ''}.`);

  // 3. Pokritje prodaj
  const brezNakupov = knjiga.papirji.map((p) => ({ oznaka: p.oznaka, kosov: p.prodaje.reduce((v, s) => v + s.manjka, 0) / ENOTA })).filter((x) => x.kosov > 0.0005).sort((a, b) => b.kosov - a.kosov);
  dodaj('pokritje', 'Pokritje prodaj',
    brezNakupov.length && `Papirji brez vseh nakupov: ${brezNakupov.length}, največ manjka pri ${brezNakupov[0].oznaka} (kosov: ${st(brezNakupov[0].kosov)}). Dodaj starejše izpiske ali ročni vnos.`,
    'Vsaka prodaja ima pokritje v nakupih.');

  // 4. Stanje pri IBKR
  const razlike = neujemanja(knjiga, izpiski);
  dodaj('stanje', 'Stanje pri IBKR',
    razlike.length && `Količina se ne ujema z zadnjim izpiskom: ${razlike[0].oznaka} (IBKR ${st(razlike[0].ibkr)}, iz poslov ${st(razlike[0].izPoslov)})${razlike.length > 1 ? ` in še ${razlike.length - 1}` : ''}. Manjka posel, prenos ali delitev delnic.`,
    izpiski.length ? 'Količine se ujemajo z zadnjim izpiskom.' : 'Brez izpiska ni primerjave.');

  // 5. Tečaji
  const brez = brezTecaja(knjiga);
  dodaj('tecaji', 'Devizni tečaji',
    brez.length && `Manjka tečaj: ${brez[0].valuta} za ${slDatum(brez[0].datum)}${brez.length > 1 ? ` in še ${brez.length - 1}` : ''}. Dodaj ga v zavihku Podatki.`,
    'Vsi tečaji so najdeni.');

  // 6. Pravilo 30 dni
  const { oknoDo } = povzetekLeta(knjiga, leto);
  dodaj('okno', 'Pravilo 30 dni',
    oknoDo && oknoDo > dan(zadnji || knjiga.stanjeNaDan) && `Nakup do ${slDatum(iso(oknoDo))} lahko razveljavi izgubo. Po tem dnevu dodaj nov izpisek.`,
    oknoDo ? 'Nakupi 30 dni pred prodajo z izgubo in 30 dni po njej so preverjeni.' : 'V tem letu ni prodaj z izgubo.');

  // 7. ISIN
  const brezIsin = popisniListi(knjiga, leto).filter((l) => !l.isin);
  dodaj('isin', 'Oznake ISIN',
    brezIsin.length && `Papirji brez ISIN v popisnem listu: ${brezIsin.map((l) => l.oznaka).slice(0, 5).join(', ')}. ISIN dopiši pri ročnem vnosu ali v eDavkih.`,
    'Vsi papirji v popisnem listu imajo ISIN.');

  // 8. Posebni dogodki
  const drugi = new Map();
  for (const iz of izpiski) for (const [vrsta, n] of Object.entries(iz.drugi)) drugi.set(vrsta, (drugi.get(vrsta) ?? 0) + n);
  const kratkih = veljavni.filter((p) => p.kratka || p.preklic).length;
  const etc = knjiga.papirji.filter((p) => p.vrsta === 'ETC' || p.vrsta === 'ETN');
  const posebno = [
    knjiga.nepoznani.length && `Dogodki družb: ${knjiga.nepoznani.length} (${knjiga.nepoznani[0].opis.slice(0, 90)}).`,
    drugi.size && `Posli, ki jih ta napoved ne zajema: ${[...drugi].map(([v, n]) => `${v} ${n}`).join(', ')}. Opcije, CFD in podobno sodijo v obrazec D-IFI.`,
    kratkih && `Kratke prodaje ali preklici: ${kratkih}.`,
    etc.length && `ETC ali ETN: ${etc.map((p) => p.oznaka).join(', ')}. Preveri, ali sodijo v D-IFI.`,
  ].filter(Boolean);
  dodaj('posebno', 'Posebni dogodki', posebno.length && `Preveri ročno. ${posebno.join(' ')}`, 'Ni dogodkov družb, izvedenih instrumentov ali kratkih prodaj.');

  return izid;
}

// Obresti v izpisku niso napaka, a jih ta izdelek ne napove.
export const vrsticObresti = (izpiski, leto) => izpiski.filter((iz) => letoOd(iz.do) === leto).reduce((v, iz) => v + (iz.obresti ?? 0), 0);
