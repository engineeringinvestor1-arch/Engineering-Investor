/**
 * Branje izpiska Interactive Brokers: Activity Statement, jezik English, oblika CSV. Ena datoteka ima lahko več
 * izpiskov zaporedoma. Vrstice se prepoznajo po začetku, stolpci po imenu iz zadnje glave, ker jih IBKR premika.
 *
 * Iz izpiska se vzame samo, kar račun potrebuje. Ime, naslov in cela številka računa se ne shranijo. Datoteko je pred
 * uvozom mogoče urediti v Beležnici ali Excelu in osebne vrstice izbrisati (avtor, 22. 12. 2026).
 */

import { brezOvojaExcela, polja, stevilo, vrstice } from './csv.js';
import { jeDatum } from './datumi.js';

const MESECI = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const VZORCNI_RACUN = 'U0000000';

// "January 1, 2021" v 2021-01-01.
function anglDatum(niz) {
  const m = niz.trim().match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/);
  const mesec = m ? MESECI.indexOf(m[1]) + 1 : 0;
  if (!mesec) return null;
  const datum = `${m[3]}-${String(mesec).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return jeDatum(datum) ? datum : null;
}

// "January 1, 2021 - December 31, 2021" ali en sam dan.
function obdobje(niz) {
  const [od, konec = od] = niz.split(' - ');
  return { od: anglDatum(od), do: anglDatum(konec) };
}

// "2021-09-20, 11:14:26" v datum in uro; ura po newyorškem času ostane, kot je.
function datumInUra(niz) {
  const m = (niz ?? '').match(/^(\d{4}-\d{2}-\d{2})(?:[,;T ]+(\d{2}:\d{2}:\d{2}))?/);
  return m && jeDatum(m[1]) ? { datum: m[1], ura: m[2] ?? '00:00:00' } : { datum: '', ura: '00:00:00' };
}

// "ALFA(US00VZOREC35) Cash Dividend ..." v oznako in ISIN.
function papirIzOpisa(opis) {
  const m = opis.match(/^([^()]+)\(([^)]*)\)/);
  return m ? { oznaka: m[1].trim(), isin: m[2].trim() } : { oznaka: '', isin: '' };
}

const delnicaAliSklad = (vrsta = '') => vrsta.startsWith('Stocks') || vrsta.startsWith('Mutual Funds');

// V teh razdelkih se stolpci berejo po imenu, zato brez svoje glave niso uporabni.
const Z_GLAVO = new Set(['Trades', 'Dividends', 'Payment In Lieu Of Dividends', 'Withholding Tax', 'Financial Instrument Information', 'Open Positions', 'Corporate Actions']);

const prazen = () => ({
  od: null, do: null, racun: '', vzorec: false, valuta: '', gotovina: null, obresti: 0,
  posli: [], dividende: [], papirji: [], stanja: [], dogodki: [], drugi: {},
});

function posel(st) {
  const t = {
    oznaka: st('Symbol'), valuta: st('Currency', 2), ...datumInUra(st('Date/Time')),
    kolicina: stevilo(st('Quantity')), cena: stevilo(st('T. Price')), znesek: stevilo(st('Proceeds')),
    provizija: -stevilo(st('Comm/Fee')), koda: st('Code'),
  };
  if (!Number.isFinite(t.provizija) || Object.is(t.provizija, -0)) t.provizija = 0;
  const popoln = t.oznaka && t.datum && Number.isFinite(t.kolicina) && t.kolicina !== 0 && t.cena >= 0 && /^[A-Z]{3}$/.test(t.valuta);
  // Količina krat cena se mora ujemati z zneskom posla; drugače je bila vrstica napačno prebrana.
  const zneskaNi = popoln && !(Math.abs(Math.abs(t.znesek) - Math.abs(t.kolicina * t.cena)) <= Math.max(0.05, 0.005 * Math.abs(t.znesek)));
  if (!popoln || zneskaNi) t.napaka = true;
  if (!popoln) t.nepopoln = true;
  return t;
}

/**
 * Vrne { izpiski, napaka }. Napaka je besedilo za uporabnika, kadar datoteka ni pravi izpisek.
 */
export function preberiIzpiske(besedilo) {
  const zavrni = (napaka) => ({ izpiski: [], napaka });
  // Ob razdelitvi v stolpce Excel iz cene 28.1 naredi datum, izvirnih števil pa ni več mogoče obnoviti.
  if (/^[A-Z][A-Za-z /&]+[;\t](Header|Data)[;\t]/m.test(besedilo)) return zavrni('Vrstice so v Excelu razdeljene v stolpce, zato so nekatera števila spremenjena v datume. Izpisek prenesi znova in vrstice samo izbriši, besedila pa ne razdeli.');
  const izpiski = [];
  let iz = null;
  let glava = [];

  for (const [n, vrstica] of brezOvojaExcela(vrstice(besedilo)).entries()) {
    if (!vrstica.includes(',')) continue;
    const p = polja(vrstica);
    const [razdelek, vrsta] = p;
    if (razdelek === 'Statement' && vrsta === 'Header') { iz = prazen(); izpiski.push(iz); }
    if (vrsta === 'Header') { glava = p; continue; }
    // Če je prva vrstica izbrisana, se izpisek začne z obdobjem.
    if (razdelek === 'Statement' && p[2] === 'Period' && (!iz || iz.od)) { iz = prazen(); izpiski.push(iz); }
    if (!iz || vrsta !== 'Data') continue;
    if (Z_GLAVO.has(razdelek) && glava[0] !== razdelek) return zavrni(`Manjka vrstica z imeni stolpcev, ki se začne z ${razdelek},Header. Izpisek prenesi znova in te vrstice ne izbriši.`);
    const spremenjena = () => zavrni(`Ni mogoče prebrati polja datum ali znesek (vrstica ${n + 1}). Verjetno ga je spremenil Excel. Izpisek prenesi znova in vrstice samo izbriši.`);
    const st = (ime, sicer = -1) => { const i = glava.indexOf(ime); return p[i >= 0 ? i : sicer] ?? ''; };
    const vsota = (p[2] ?? '').startsWith('Total');

    switch (razdelek) {
      case 'Statement':
        if (p[2] === 'Period') Object.assign(iz, obdobje(p[3] ?? ''));
        break;
      case 'Account Information':
        if (p[2] === 'Account') {
          const racun = (p[3] ?? '').split(/[\s(]/)[0];
          iz.vzorec = racun === VZORCNI_RACUN;
          iz.racun = racun.slice(-4);
        }
        if (p[2] === 'Base Currency' && p[3]) iz.valuta = p[3];
        break;
      case 'Trades':
        if (p[2] !== 'Order') break;
        if (st('Date/Time') && !datumInUra(st('Date/Time')).datum) return spremenjena();
        if (delnicaAliSklad(p[3])) iz.posli.push(posel(st));
        else if (!p[3].startsWith('Forex')) iz.drugi[p[3]] = (iz.drugi[p[3]] ?? 0) + 1;
        break;
      case 'Dividends':
      case 'Payment In Lieu Of Dividends':
      case 'Withholding Tax': {
        if (vsota) break;
        // Davek od obresti nima oznake papirja in ne sodi k dividendam.
        const papir = papirIzOpisa(st('Description', 4));
        const { datum } = datumInUra(st('Date', 3));
        const znesek = stevilo(st('Amount', 5));
        if (papir.oznaka && (!datum || !Number.isFinite(znesek))) return spremenjena();
        if (papir.oznaka && znesek !== 0) {
          iz.dividende.push({ davek: razdelek === 'Withholding Tax', valuta: p[2], datum, ...papir, znesek });
        }
        break;
      }
      case 'Interest':
        if (!vsota) iz.obresti += 1;
        break;
      case 'Financial Instrument Information':
        if (delnicaAliSklad(p[2])) {
          iz.papirji.push({
            oznake: st('Symbol').split(',').map((x) => x.trim()).filter(Boolean),
            ime: st('Description'), isin: st('Security ID'), vrsta: st('Type'),
          });
        }
        break;
      case 'Open Positions':
        if (p[2] === 'Summary' && delnicaAliSklad(p[3])) {
          iz.stanja.push({ oznaka: st('Symbol'), valuta: st('Currency', 4), kolicina: stevilo(st('Quantity')), cena: stevilo(st('Close Price')) });
        }
        break;
      case 'Corporate Actions':
        if ((p[2] ?? '').startsWith('Stocks')) iz.dogodki.push({ ...datumInUra(st('Date/Time')), opis: st('Description') });
        break;
      case 'Cash Report':
        if (p[2] === 'Ending Cash' && p[3] === 'Base Currency Summary') iz.gotovina = stevilo(st('Total', 4));
        break;
      default:
    }
  }

  if (!izpiski.length && [...Z_GLAVO].some((r) => besedilo.includes(`${r},Data,`))) return zavrni('Manjka vrstica z obdobjem izpiska. Vrstic, ki se začnejo s Statement, ne izbriši.');
  if (!izpiski.length) return { izpiski, napaka: 'To ni izpisek IBKR. Potrebna je datoteka Activity Statement v jeziku English in obliki CSV.' };
  if (izpiski.some((x) => !x.od || !x.do)) return { izpiski: [], napaka: 'Obdobja izpiska ni mogoče prebrati. Izpisek mora biti v jeziku English, vrstice Statement pa morajo ostati v datoteki.' };
  // Brez osnovne valute se ne ve, v čem je gotovina.
  for (const x of izpiski) if (!x.valuta) x.gotovina = null;
  return { izpiski, napaka: null };
}
