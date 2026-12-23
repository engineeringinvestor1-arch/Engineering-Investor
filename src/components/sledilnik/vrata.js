/**
 * Geslo pred aplikacijo (avtor, 23. 12. 2026: "da, zakleni tudi aplikacijo Sledilnik financ"). Geslo je isto kot za
 * navodila za preizkuševalce in ni zapisano v repozitoriju: v vrata.json je besedilo, ki ga odklene samo pravo geslo
 * (navodila.js). Ustavi naključnega obiskovalca, ne poznavalca, ker je koda strani javna.
 *
 * Naprava si geslo zapomni pod svojim ključem, ločeno od vnosov (ei-tracker-v1): ni v varnostni kopiji in ga
 * ponastavitev ne izbriše. Zraven je oznaka ključavnice (sol), zato se zapomnjeno geslo ne preverja ob vsakem odprtju,
 * po menjavi gesla pa ne velja več.
 */

import { odkleni, pocistiKodo } from './navodila.js';

export const KLJUC_GESLA = 'sledilnik-geslo';
// Kdor je v tem brskalniku že odprl navodila z isto kodo (aplikacija/preizkus), je ne vpisuje še enkrat.
export const KLJUC_NAVODIL = 'sledilnik-preizkus-koda';

const preberi = (shramba, kljuc) => { try { return shramba.getItem(kljuc); } catch { return null; } };
const zapisi = (shramba, kljuc, vrednost) => {
  try {
    if (vrednost == null) shramba.removeItem(kljuc); else shramba.setItem(kljuc, vrednost);
  } catch { /* zasebno okno: geslo velja do zaprtja */ }
};
function zapomnjeno(shramba) {
  try { return JSON.parse(preberi(shramba, KLJUC_GESLA)) ?? {}; } catch { return {}; }
}

// Geslo za to ključavnico je bilo na tej napravi že vpisano: aplikacija se odpre takoj.
export const jeOdklenjeno = (shramba, zaklenjeno) => zapomnjeno(shramba).sol === zaklenjeno.sol;

// Gesla, ki jih je na tej napravi vredno poskusiti brez vprašanja.
export const shranjenaGesla = (shramba) => [...new Set([zapomnjeno(shramba).koda, preberi(shramba, KLJUC_NAVODIL)].filter(Boolean))];

export async function poskusiGeslo(shramba, zaklenjeno, geslo) {
  const pravo = await odkleni(zaklenjeno, geslo).then(() => true, () => false);
  if (pravo) zapisi(shramba, KLJUC_GESLA, JSON.stringify({ koda: pocistiKodo(geslo), sol: zaklenjeno.sol }));
  return pravo;
}

export async function poskusiShranjena(shramba, zaklenjeno) {
  for (const geslo of shranjenaGesla(shramba)) if (await poskusiGeslo(shramba, zaklenjeno, geslo)) return true;
  zapisi(shramba, KLJUC_GESLA, null);
  return false;
}
