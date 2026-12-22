// Branje datotek CSV, kot jih pripravi IBKR: vejica loči polja, narekovaji ščitijo vejico v polju, števila so angleška.

export function polja(vrstica, locilo = ',') {
  const izid = [];
  let polje = '';
  let vNarekovajih = false;
  for (let i = 0; i < vrstica.length; i++) {
    const z = vrstica[i];
    if (z === '"') {
      if (vNarekovajih && vrstica[i + 1] === '"') { polje += '"'; i++; } else vNarekovajih = !vNarekovajih;
    } else if (z === locilo && !vNarekovajih) {
      izid.push(polje.trim());
      polje = '';
    } else polje += z;
  }
  izid.push(polje.trim());
  return izid;
}

// Znak na začetku datoteke, ki označuje UTF-8, ni del besedila.
export const vrstice = (besedilo) => besedilo.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);

// Datoteka je lahko urejena v Beležnici ali Excelu, zato zapis ni vedno UTF-8. Zvezek Excel (xlsx, xls) ni besedilo: null.
export function izBajtov(bajti) {
  if ((bajti[0] === 0x50 && bajti[1] === 0x4b) || (bajti[0] === 0xd0 && bajti[1] === 0xcf)) return null;
  if (bajti[0] === 0xff && bajti[1] === 0xfe) return new TextDecoder('utf-16le').decode(bajti);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bajti);
  } catch {
    return new TextDecoder('windows-1250').decode(bajti);
  }
}

/**
 * Excel v slovenskih nastavitvah pusti vsako vrstico izpiska v eni celici. Ob shranjevanju vrstice z narekovaji ovije v
 * nove narekovaje, na konec pa doda podpičja. Vrednosti se ne spremenijo, zato se izvirna vrstica lahko obnovi.
 */
export function brezOvojaExcela(vse) {
  // Kopirano iz celic: namesto podpičij so tabulatorji, ki jih v izpisku IBKR sicer ni.
  if (vse.some((v) => v.includes('\t'))) return brezOvojaExcela(vse.map((v) => v.replaceAll('\t', ';').replace(/;+$/, '')));
  if (!vse.some((v) => /^"[^",;]+,(Header|Data|Total|SubTotal),/.test(v))) return vse;
  return vse.map((v) => polja(v, ';').join(';').replace(/;+$/, ''));
}

// "1,234.5" v 1234.5. Prazno polje je 0, kar ni število, je NaN.
export function stevilo(niz) {
  const s = (niz ?? '').replace(/[,\s]/g, '');
  if (s === '') return 0;
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
}
