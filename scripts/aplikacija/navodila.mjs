// Zaklepanje navodil za preizkuševalce aplikacije (avtor, 14. 12. 2026). Besedilo navodil ni v repozitoriju,
// v njem je le zaklenjena različica src/pages/aplikacija/_navodila.json; koda je samo pri avtorju.
//
//   NAVODILA_KODA=... node scripts/aplikacija/navodila.mjs zakleni navodila.html
//   NAVODILA_KODA=... node scripts/aplikacija/navodila.mjs odkleni navodila.html   (za urejanje besedila)

import { readFileSync, writeFileSync } from 'node:fs';
import { odkleni, zakleni } from '../../src/components/sledilnik/navodila.js';

const [, , ukaz, datoteka] = process.argv;
const koda = process.env.NAVODILA_KODA;
const zaklenjeno = new URL('../../src/pages/aplikacija/_navodila.json', import.meta.url);

if (!koda || !datoteka || !['zakleni', 'odkleni'].includes(ukaz)) {
  console.error('Uporaba: NAVODILA_KODA=... node scripts/aplikacija/navodila.mjs zakleni|odkleni <datoteka.html>');
  process.exit(1);
}

if (ukaz === 'zakleni') {
  writeFileSync(zaklenjeno, `${JSON.stringify(await zakleni(readFileSync(datoteka, 'utf8'), koda), null, 2)}\n`);
  console.log('Navodila so zaklenjena v src/pages/aplikacija/_navodila.json');
} else {
  writeFileSync(datoteka, await odkleni(JSON.parse(readFileSync(zaklenjeno, 'utf8')), koda));
  console.log(`Navodila so odklenjena v ${datoteka}`);
}
