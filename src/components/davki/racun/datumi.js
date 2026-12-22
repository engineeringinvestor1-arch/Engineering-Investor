/**
 * Datumi brez ure in časovnih pasov. V podatkih je datum niz LLLL-MM-DD, v računih število dni od 1. 1. 1970.
 */

const DAN = 86_400_000;

export const dan = (iso) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAN;
export const iso = (d) => new Date(d * DAN).toISOString().slice(0, 10);
export const letoOd = (datum) => +datum.slice(0, 4);

export function jeDatum(niz) {
  return /^\d{4}-\d{2}-\d{2}$/.test(niz ?? '') && +niz.slice(0, 4) >= 1900 && iso(dan(niz)) === niz;
}

// 2026-12-18 v "18. 12. 2026".
export const slDatum = (datum) => `${+datum.slice(8, 10)}. ${+datum.slice(5, 7)}. ${datum.slice(0, 4)}`;

// Isti dan čez n let; 29. februar se v neprestopnem letu premakne na 28. (enako kot EDATE v Excelu).
export function dodajLeta(datum, n) {
  const l = letoOd(datum) + n;
  const m = +datum.slice(5, 7);
  const zadnji = new Date(Date.UTC(l, m, 0)).getUTCDate();
  return `${l}-${datum.slice(5, 7)}-${String(Math.min(+datum.slice(8, 10), zadnji)).padStart(2, '0')}`;
}

// Velika noč po gregorijanskem koledarju (velikonočna nedelja), kot število dni.
function velikaNoc(l) {
  const a = l % 19, b = Math.floor(l / 100), c = l % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const k = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * k) / 451);
  const s = h + k - 7 * m + 114;
  return Date.UTC(l, Math.floor(s / 31) - 1, (s % 31) + 1) / DAN;
}

// Ob teh dneh ECB ne objavi tečajev: konec tedna, 1. 1., veliki petek, velikonočni ponedeljek, 1. 5., 25. in 26. 12.
export function brezTecajev(d) {
  const vTednu = new Date(d * DAN).getUTCDay();
  if (vTednu === 0 || vTednu === 6) return true;
  const datum = iso(d);
  if (['01-01', '05-01', '12-25', '12-26'].includes(datum.slice(5))) return true;
  const nedelja = velikaNoc(letoOd(datum));
  return d === nedelja - 2 || d === nedelja + 1;
}

// Zadnji dan z objavljenim tečajem, vključno z danim dnem.
export function zadnjiDanTecajev(d) {
  while (brezTecajev(d)) d -= 1;
  return d;
}

// Rok za Doh-KDVP in Doh-Div: 28. februar naslednjega leta; če je to sobota ali nedelja, prvi ponedeljek.
export function rokOddaje(l) {
  const d = Date.UTC(l + 1, 1, 28) / DAN;
  const vTednu = new Date(d * DAN).getUTCDay();
  return iso(d + (vTednu === 6 ? 2 : vTednu === 0 ? 1 : 0));
}
