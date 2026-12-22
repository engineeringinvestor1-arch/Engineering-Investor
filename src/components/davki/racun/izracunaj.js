/**
 * Ves račun na enem mestu: iz shranjenega stanja in tečajnice v knjigo, ki jo prikažejo pogledi.
 */

import { izplacila } from './dividende.js';
import { fifo } from './fifo.js';
import { pripraviPosle } from './posli.js';
import { danStanja, pregled } from './pregled.js';

// IBKR v stolpcu Type označi sklade kot ETF, MUTUAL FUND, CLOSED-END FUND in podobno.
const jeSklad = (vrsta) => /\bETF\b|FUND/i.test(vrsta ?? '');

export function izracunaj(stanje, tecaji, danes) {
  const p = pripraviPosle(stanje, tecaji);
  const vrste = new Map(stanje.izpiski.flatMap((iz) => iz.papirji).reverse().map((x) => [x.isin, x]));

  // Podatki o papirju so potrebni tudi za tistega, ki ima samo dividende.
  const podatki = (kljuc) => {
    const nastavitve = stanje.papirji?.[kljuc] ?? {};
    const znan = vrste.get(kljuc);
    const izPoslov = p.papirji.get(kljuc);
    const vrsta = znan?.vrsta ?? '';
    return {
      nastavitve, vrsta, oznaka: izPoslov?.oznaka || znan?.oznake[0] || '', ime: znan?.ime || izPoslov?.ime || '',
      sklad: nastavitve.sklad ?? jeSklad(vrsta), vKdvp: nastavitve.vKdvp !== false,
    };
  };
  const papirji = [...p.papirji.values()]
    .map((x) => ({ ...x, ...podatki(x.kljuc), oznaka: x.oznaka, ime: x.ime, ...fifo(x.posli, { delitev: x.delitev }) }))
    .sort((a, b) => a.oznaka.localeCompare(b.oznaka) || a.kljuc.localeCompare(b.kljuc));

  const knjiga = {
    posli: p.posli, papirji, delitve: p.delitve, nepoznani: p.nepoznani, kljucZa: p.kljucZa, podatki,
    dividende: izplacila(stanje, tecaji, { kljucZa: p.kljucZa, podatki }),
    stanjeNaDan: danStanja(stanje.izpiski, papirji.flatMap((x) => x.posli), danes),
  };
  knjiga.pregled = pregled(knjiga, stanje.izpiski, tecaji);
  return knjiga;
}
