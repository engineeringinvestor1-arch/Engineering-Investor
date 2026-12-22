/**
 * Podaljša vgrajene tečaje za /davki/ (public/davki/tecaji.json) z dnevi, ki jih v datoteki še ni.
 *
 *   node scripts/davki/tecaji.mjs             samo pove, kaj manjka
 *   node scripts/davki/tecaji.mjs --zapisi    nove dneve tudi zapiše
 *
 * Vir je tečajnica Banke Slovenije, ker jo zahteva FURS. Tečaj je podlaga za davek, zato se vsak nov dan primerja
 * z ECB in se ob razliki ne zapiše nič: 23. 10. 2025 ima Banka Slovenije pri NOK 11,8529, ECB pa 11,5829.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { preberiTecaje } from '../../src/components/davki/racun/tecaji.js';

const DATOTEKA = new URL('../../public/davki/tecaji.json', import.meta.url);
const BSI = 'https://www.bsi.si/_data/tecajnice/dtecbs-l.xml';
const ECB = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist';

// Datoteka ECB za zadnjih 90 dni je majhna. Če je zadnji vgrajeni dan starejši, je potrebna vsa zgodovina (8 MB).
export const naslovEcb = (zadnji, danes = new Date()) => `${ECB}${danes - new Date(zadnji) < 80 * 86_400_000 ? '-90d' : ''}.xml`;

// bsi in ecb: { USD: { '2026-12-21': 1.0707 } }. Izid: { novi: [dnevi], razlike: [besedilo], tecaji: podaljšana datoteka }.
export function podaljsaj(stari, bsi, ecb) {
  const valute = Object.keys(stari.valute);
  const zadnji = stari.dnevi.at(-1);
  const novi = [...new Set(valute.flatMap((v) => Object.keys(bsi[v] ?? {})))].filter((d) => d > zadnji).sort();
  const razlike = novi.flatMap((d) => valute
    .filter((v) => !bsi[v]?.[d] || bsi[v][d] !== ecb[v]?.[d])
    .map((v) => `${d} ${v}: Banka Slovenije ${bsi[v]?.[d] ?? 'ni znano'}, ECB ${ecb[v]?.[d] ?? 'ni znano'}`));
  return {
    novi, razlike,
    tecaji: { ...stari, dnevi: [...stari.dnevi, ...novi], valute: Object.fromEntries(valute.map((v) => [v, [...stari.valute[v], ...novi.map((d) => bsi[v]?.[d])]])) },
  };
}

// Vsaka valuta je v svoji vrstici, da je sprememba v zgodovini pregledna.
export const zapis = (t) => `{"vir":${JSON.stringify(t.vir)},\n"dnevi":${JSON.stringify(t.dnevi)},\n"valute":{\n${Object.entries(t.valute).map(([v, x]) => `"${v}":${JSON.stringify(x)}`).join(',\n')}\n}}\n`;

async function preberi(naslov) {
  const res = await fetch(naslov, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${naslov}: ${res.status}`);
  return preberiTecaje(await res.text());
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const stari = JSON.parse(readFileSync(DATOTEKA, 'utf8'));
  const { novi, razlike, tecaji } = podaljsaj(stari, await preberi(BSI), await preberi(naslovEcb(stari.dnevi.at(-1))));
  if (razlike.length) {
    console.error(`Tečaji se ne ujemajo, nič ni zapisano:\n${razlike.join('\n')}`);
    process.exitCode = 1;
  } else if (!novi.length) console.log(`Tečaji so popolni do ${stari.dnevi.at(-1)}.`);
  else if (process.argv.includes('--zapisi')) {
    writeFileSync(DATOTEKA, zapis(tecaji));
    console.log(`Dodani dnevi: ${novi.join(', ')}.`);
  } else console.log(`Manjkajo dnevi: ${novi.join(', ')}. Za zapis dodaj --zapisi.`);
}
