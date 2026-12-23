// Zamenja geslo za stran /davki/. Gesla samega ni v repozitoriju, le besedilo, zaklenjeno z njim.
//
//   DAVKI_GESLO=... node scripts/davki/geslo.mjs

import { writeFileSync } from 'node:fs';
import { pocistiKodo, zakleni } from '../../src/components/sledilnik/navodila.js';

const geslo = process.env.DAVKI_GESLO;
if (!pocistiKodo(geslo)) {
  console.error('Uporaba: DAVKI_GESLO=... node scripts/davki/geslo.mjs (črke A do Z in številke)');
  process.exit(1);
}
writeFileSync(new URL('../../src/components/davki/vrata.json', import.meta.url), `${JSON.stringify(await zakleni('Naložbe in davek', geslo), null, 2)}\n`);
console.log('Geslo za /davki/ je zamenjano.');
