// Prikaz in vnos števil po slovensko: 1.284,37 €, 13,3 %, 2,5 kosa.

const F = (o) => new Intl.NumberFormat('sl-SI', { useGrouping: 'always', ...o });
const EUR = F({ style: 'currency', currency: 'EUR' });
const EUR_PREDZNAK = F({ style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });
const DVE = F({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const CENA = F({ minimumFractionDigits: 2, maximumFractionDigits: 4 });
const CENA4 = F({ minimumFractionDigits: 4, maximumFractionDigits: 4 });
const TECAJ = F({ minimumFractionDigits: 4, maximumFractionDigits: 5 });
const KOLICINA = F({ maximumFractionDigits: 8 });
const ODSTOTEK = F({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ODSTOTEK_PREDZNAK = F({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });

// Ničla zaradi zaokrožitve ne sme dobiti minusa.
const brezMinusa = (x, meja) => (Math.abs(x) < meja ? 0 : x);
const ali = (f, meja) => (x) => (x == null || !Number.isFinite(x) ? '' : f.format(brezMinusa(x, meja)));

export const eur = ali(EUR, 0.005);
export const eurZnak = ali(EUR_PREDZNAK, 0.005);
export const znesek = ali(DVE, 0.005);
export const cena = ali(CENA, 0.00005);
// Štiri decimalke, da so v popisnem listu poravnane; v datoteki XML jih je osem.
export const cena4 = ali(CENA4, 0.00005);
export const tecaj = ali(TECAJ, 0);
export const kolicina = ali(KOLICINA, 5e-9);
export const odstotek = ali(ODSTOTEK, 0.0005);
export const odstotekZnak = ali(ODSTOTEK_PREDZNAK, 0.0005);

/**
 * Število iz polja za vnos: "2,5", "2.5", "1.234,56" in "1,234.56". Če sta v zapisu pika in vejica, je decimalno
 * ločilo zadnje od njiju; eno samo ločilo je vedno decimalno. Ob polju se pokaže, kako je bilo število razumljeno.
 */
export function izVnosa(niz) {
  let t = String(niz ?? '').replace(/[\s€]/g, '').replace(/^\+/, '');
  if (!t) return null;
  const pik = t.split('.').length - 1;
  const vejic = t.split(',').length - 1;
  if (pik && vejic) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (pik > 1) t = t.replace(/\./g, '');
  else if (vejic > 1) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

// Število v zapis za polje za vnos.
export const vVnos = (x) => (x == null || x === '' ? '' : String(x).replace('.', ','));

// 1 posel, 2 posla, 3 posli, 5 poslov.
export function sklon(n, ena, dve, tri, pet) {
  const o = n % 100;
  return `${KOLICINA.format(n)} ${o === 1 ? ena : o === 2 ? dve : o === 3 || o === 4 ? tri : pet}`;
}

export function danes(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
