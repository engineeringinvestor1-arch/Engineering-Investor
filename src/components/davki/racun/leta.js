/**
 * Polja po letih: uporabnik jih ustvari vnaprej in v vsako prilepi besedilo izpiska iz Beležnice (avtor, 22. 12. 2026:
 * "da bi imel vse ločeno in na enem mestu"). Besedilo se samo prebere, shranijo se le podatki, ki jih potrebuje račun.
 */

import { letoOd } from './datumi.js';
import { preberiIzpiske } from './ibkr.js';

export const letaOd = (prvo, zadnje) => Array.from({ length: Math.max(0, zadnje - prvo + 1) }, (_, i) => prvo + i);
export const letaIzpiska = (iz) => letaOd(letoOd(iz.od), letoOd(iz.do));

// Ustvarjena leta in leta iz izpiskov, najstarejše prvo. Izpisek, ki sega čez novo leto, je pri obeh letih.
export function poljaLet({ leta = [], izpiski }) {
  const vsa = new Set([...leta, ...izpiski.flatMap(letaIzpiska)]);
  return [...vsa].sort((a, b) => a - b).map((leto) => ({ leto, izpiski: izpiski.filter((iz) => letaIzpiska(iz).includes(leto)) }));
}

// "manjka", "delno" (preteklo leto nima izpiska do konca leta) ali "cel". Začetek leta lahko manjka, če računa še ni bilo.
export function stanjeLeta({ leto, izpiski }, danes) {
  if (!izpiski.length) return 'manjka';
  return leto < letoOd(danes) && !izpiski.some((iz) => iz.do >= `${leto}-12-31`) ? 'delno' : 'cel';
}

/** Vrne { izpiski, napaka, osebno }; osebno pove, da sta bila v besedilu še ime ali številka računa. */
export function izpiskiZaLeto(besedilo, leto) {
  if (!besedilo.trim()) return { izpiski: [], napaka: 'Besedilo je prazno. V Beležnici izberi vse (Ctrl + A), kopiraj (Ctrl + C) in prilepi sem.', osebno: false };
  const r = preberiIzpiske(besedilo);
  const tuj = r.izpiski.find((iz) => !letaIzpiska(iz).includes(leto));
  if (tuj) return { izpiski: [], napaka: `To je izpisek za leto ${letaIzpiska(tuj).join(' in ')}, polje pa je za leto ${leto}. Prilepi ga v pravo polje.`, osebno: false };
  return { ...r, osebno: /^"?Account Information,Data,(Name|Account|Account Alias),/m.test(besedilo) };
}
