// Prenos datotek iz brskalnika in izvoz v Excel. Datoteke nastanejo na napravi, nikamor se ne pošljejo.

import { xlsx } from '../sledilnik/excel.js';
import { popisniListi } from './racun/kdvp.js';

export function prenesi(ime, vsebina, vrsta) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([vsebina], { type: vrsta }));
  a.download = ime;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

const z2 = (x) => (x == null ? '' : Math.round((x + Number.EPSILON) * 100) / 100);
const z8 = (x) => (x == null ? '' : Math.round(x * 1e8) / 1e8);

// Listi za Excel; prazen list se izpusti. Stolpec z "(EUR)" v imenu dobi obliko zneska in vsoto.
export function listi(knjiga, leto, moznosti) {
  const popisni = popisniListi(knjiga, leto, moznosti).flatMap((l) => l.vrstice.map((v) => {
    const nakup = v.vrsta === 'nakup';
    return {
      Oznaka: l.oznaka, ISIN: l.isin, Ime: l.ime, 'Zap. št.': v.zap,
      '1 Datum pridobitve': nakup ? v.datum : '', '2 Način': nakup ? v.nacin : '', '3 Količina': nakup ? z8(v.kolicina) : '',
      '4 Nabavna vrednost na enoto v EUR': nakup ? z8(v.cena) : '', '5 Davek na dediščine in darila': nakup ? 0 : '',
      '6 Datum odsvojitve': nakup ? '' : v.datum, '7 Količina odsvojenega': nakup ? '' : z8(v.kolicina), '8 Zaloga': z8(v.zaloga),
      '9 Vrednost ob odsvojitvi na enoto v EUR': nakup ? '' : z8(v.cena), '10 Izguba šteje': nakup ? '' : v.steje ? 'DA' : 'NE',
      'Dobiček ali izguba (EUR)': nakup ? '' : z2(v.rezultat),
    };
  }));
  const posli = knjiga.papirji.flatMap((p) => p.posli.map((t) => ({ p, t }))).sort((a, b) => a.t.cas - b.t.cas || a.t.vrstni - b.t.vrstni).map(({ p, t }) => ({
    Datum: t.datum, Vrsta: t.smer > 0 ? 'Nakup' : 'Prodaja', Oznaka: p.oznaka, ISIN: p.isin, Ime: p.ime, Količina: z8(Math.abs(t.kolicina)), Cena: t.cena, Valuta: t.valuta,
    Provizija: z8(t.provizija), Tečaj: t.tecaj ?? '', 'Dan tečaja': t.valuta === 'EUR' ? '' : t.danTecaja ?? '', 'Vrednost (EUR)': z2(t.znesekEur), 'Provizija (EUR)': z2(t.provizijaEur), Borznik: t.borznik,
  }));
  const dividende = [...knjiga.dividende].reverse().map((d) => ({
    Datum: d.datum, Oznaka: d.oznaka, ISIN: d.isin, Ime: d.ime, Država: d.drzava, Valuta: d.valuta, 'Bruto v valuti': z8(d.brutoValuta), Tečaj: d.tecaj ?? '',
    'Bruto (EUR)': z2(d.bruto), 'Tuji davek (EUR)': z2(d.tuji), 'Neto (EUR)': z2(d.neto),
  }));
  const nalozbe = knjiga.pregled.nalozbe.map((n) => ({
    Oznaka: n.oznaka, ISIN: n.isin, Ime: n.ime, Količina: z8(n.kolicina), 'Povprečna cena v EUR': z8(n.povprecna), 'Zadnja cena v EUR': z8(n.cena), 'Vloženo (EUR)': z2(n.vlozeno),
    'Vrednost (EUR)': z2(n.vrednost), 'Dobiček (EUR)': z2(n.dobicek), 'Realizirano (EUR)': z2(n.realizirano), 'Dividende neto (EUR)': z2(n.dividende), 'Skupaj (EUR)': z2(n.skupaj), 'Davek ob prodaji danes (EUR)': z2(n.davek),
  }));
  const leta = knjiga.pregled.leta.map((l) => ({
    Leto: String(l.leto), 'Nakupi (EUR)': z2(l.nakupi), 'Prodaje (EUR)': z2(l.prodaje), 'Realizirano (EUR)': z2(l.realizirano), 'Dividende bruto (EUR)': z2(l.dividende),
    'Tuji davek (EUR)': z2(l.tuji), 'Provizije (EUR)': z2(l.provizije), 'Davek Doh-KDVP (EUR)': z2(l.davek),
  }));
  return [
    { name: `Popisni list ${leto}`, rows: popisni },
    { name: 'Posli', rows: posli, filter: true },
    { name: 'Dividende', rows: dividende, filter: true, skupaj: true },
    { name: 'Naložbe', rows: nalozbe, skupaj: true },
    { name: 'Po letih', rows: leta, skupaj: true },
  ].filter((l) => l.rows.length);
}

export const prenesiExcel = (knjiga, leto, moznosti) => prenesi(`nalozbe-in-davek-${leto}.xlsx`, xlsx(listi(knjiga, leto, moznosti)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
