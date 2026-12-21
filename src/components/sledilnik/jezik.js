/**
 * Jezik aplikacije (avtor, 21. 12. 2026: "v aplikaciji nastaviš jezik poleg slovenščine še angleščino").
 *
 * Slovenščina je izvirnik. Besedilo v kodi je slovensko in je hkrati ključ za angleški prevod v besedila-en.js:
 * T('Pregled') da v angleščini 'Overview'. Novo besedilo vmesnika zato vedno dobi tudi angleški prevod;
 * preizkus jezik.test.js ustavi besedilo brez prevoda in slovensko besedilo, ki ni v T().
 *
 * Kdo dobi kateri jezik (avtor, 21. 12. 2026): nov uporabnik vedno angleško, kdor aplikacijo že uporablja
 * (ima shranjene podatke), ostane v slovenščini. Izbira v Nastavitvah se shrani v lasten ključ, kot tema,
 * zato se podatki ob menjavi jezika ne spremenijo (razen privzetih imen, glej prevediPrivzeta v store.js).
 * Zagonski skript v aplikacija/index.astro ponovi pravilo, da ima nameščena aplikacija pravo ime.
 */

import { EN } from './besedila-en.js';

export const JEZIKI = [
  { id: 'sl', ime: 'Slovenščina' },
  { id: 'en', ime: 'English' },
];
export const KLJUC_JEZIKA = 'sledilnik-jezik';

let jezik = 'sl';

export const trenutniJezik = () => jezik;
export function nastaviJezik(j) {
  jezik = j === 'en' ? 'en' : 'sl';
}

// Shranjena izbira, sicer slovenščina za obstoječe podatke in angleščina za novega uporabnika.
export function zacetniJezik(shranjen, imaPodatke) {
  if (shranjen === 'sl' || shranjen === 'en') return shranjen;
  return imaPodatke ? 'sl' : 'en';
}

const preberi = (kljuc) => {
  try { return localStorage.getItem(kljuc); } catch { return null; }
};

// Ob odprtju aplikacije: določi jezik in ga shrani, da ostane enak tudi, ko nov uporabnik vpiše prve podatke.
export function pripraviJezik(kljucPodatkov) {
  const j = zacetniJezik(preberi(KLJUC_JEZIKA), preberi(kljucPodatkov) != null);
  izberiJezik(j);
  return j;
}

// Izbira v Nastavitvah (in ob prvem odprtju): velja takoj, ostane shranjena, ime strani se prilagodi.
export function izberiJezik(j) {
  nastaviJezik(j);
  try { localStorage.setItem(KLJUC_JEZIKA, jezik); } catch { /* zasebno okno: jezik velja do zaprtja */ }
  if (typeof document === 'undefined') return;
  document.documentElement.lang = jezik;
  // Naslov in manifest samo na strani aplikacije; prototip ima svoj naslov in manifesta nima.
  if (document.title === 'Sledilnik financ' || document.title === EN['Sledilnik financ']) document.title = T('Sledilnik financ');
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', jezik === 'en' ? '/aplikacija/manifest-en.webmanifest' : '/aplikacija/manifest.webmanifest');
}

// Besedilo v trenutnem jeziku; {ime} v besedilu se zamenja z vrednostjo iz drugega argumenta.
export function T(besedilo, vrednosti) {
  let s = jezik === 'en' ? (EN[besedilo] ?? besedilo) : besedilo;
  if (vrednosti) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vrednosti ? String(vrednosti[k]) : m));
  return s;
}

// Označi besedilo, ki se prevede šele ob prikazu s T() (oznake v seznamih, ki nastanejo ob nalaganju kode,
// ko jezik še ni izbran). Preizkus tako najde tudi ta besedila.
export const zaPrevod = (s) => s;

// Število z ustrezno obliko besede; {n} v obliki se zamenja s številom.
// Slovenščina ima štiri oblike: 1 (101, 201 ...), 2, 3 in 4, ostalo. Angleščina dve: 1 in ostalo.
export function mnozina(n, sl, en) {
  if (jezik === 'en') return (Math.abs(n) === 1 ? en[0] : en[1]).replace('{n}', n);
  const s = Math.abs(n) % 100;
  return sl[s === 1 ? 0 : s === 2 ? 1 : s === 3 || s === 4 ? 2 : 3].replace('{n}', n);
}

// Zapis števil in datumov: slovensko "1.528 €" in "20. dec. 2026", angleško (britansko) "€1,528" in "20 Dec 2026".
export const jezikovnaOznaka = () => (jezik === 'en' ? 'en-GB' : 'sl-SI');

const oblike = new Map();
function oblika(vrsta, moznosti) {
  const kljuc = `${jezikovnaOznaka()}|${vrsta}|${JSON.stringify(moznosti)}`;
  if (!oblike.has(kljuc)) oblike.set(kljuc, vrsta === 'datum' ? new Intl.DateTimeFormat(jezikovnaOznaka(), moznosti) : new Intl.NumberFormat(jezikovnaOznaka(), moznosti));
  return oblike.get(kljuc);
}
export const oblikaStevila = (moznosti = {}) => oblika('stevilo', moznosti);
export const oblikaDatuma = (moznosti = {}) => oblika('datum', moznosti);

// Odstotek: slovensko s presledkom ("80 %"), angleško brez ("80%").
export const odstotek = (n) => (jezik === 'en' ? `${n}%` : `${n} %`);

// Zaporedna številka (dan na osi grafa, vrstica v preglednici): slovensko s piko ("5."), angleško brez ("5").
export const zaporedna = (n) => (jezik === 'en' ? String(n) : `${n}.`);
