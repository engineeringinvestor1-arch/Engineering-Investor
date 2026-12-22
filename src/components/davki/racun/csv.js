// Branje datotek CSV, kot jih pripravi IBKR: vejica loči polja, narekovaji ščitijo vejico v polju, števila so angleška.

export function polja(vrstica) {
  const izid = [];
  let polje = '';
  let vNarekovajih = false;
  for (let i = 0; i < vrstica.length; i++) {
    const z = vrstica[i];
    if (z === '"') {
      if (vNarekovajih && vrstica[i + 1] === '"') { polje += '"'; i++; } else vNarekovajih = !vNarekovajih;
    } else if (z === ',' && !vNarekovajih) {
      izid.push(polje.trim());
      polje = '';
    } else polje += z;
  }
  izid.push(polje.trim());
  return izid;
}

// Znak na začetku datoteke, ki označuje UTF-8, ni del besedila.
export const vrstice = (besedilo) => besedilo.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);

// "1,234.5" v 1234.5. Prazno polje je 0, kar ni število, je NaN.
export function stevilo(niz) {
  const s = (niz ?? '').replace(/[,\s]/g, '');
  if (s === '') return 0;
  return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
}
