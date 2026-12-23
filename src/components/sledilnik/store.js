/**
 * Money tracker: local storage store, types and helpers.
 * All amounts are EUR, stored as numbers (use cents-precision when needed).
 */

import { xlsx } from './excel.js';
import { T, zaPrevod, oblikaStevila, oblikaDatuma, jezikovnaOznaka, trenutniJezik } from './jezik.js';

const STORAGE_KEY = 'ei-tracker-v1';
export const KLJUC_PODATKOV = STORAGE_KEY;

// Prototip z nasveti (avtor, 17. 12. 2026: "naredi prototip tako da ne pokvariš originalne aplikacije") dela na
// svoji kopiji podatkov pod drugim ključem; prava aplikacija in njeni vnosi ostanejo nedotaknjeni.
export const KLJUC_PROTOTIP = 'ei-tracker-prototip';
let kljucShrambe = STORAGE_KEY;
export function nastaviKljucShrambe(kljuc) { kljucShrambe = kljuc; }

// Prvič (ali na zahtevo z osvezi) skopira prave podatke v kopijo za prototip. Vrne, ali je kopiral.
export function pripraviPrototip(shramba, osvezi = false) {
  if (!osvezi && shramba.getItem(KLJUC_PROTOTIP) != null) return false;
  const pravi = shramba.getItem(STORAGE_KEY);
  if (pravi == null) return false;
  shramba.setItem(KLJUC_PROTOTIP, pravi);
  return true;
}

export const ACCOUNT_TYPES = [
  { id: 'checking',   label: zaPrevod('TRR / tekoči račun') },
  { id: 'savings',    label: zaPrevod('Varčevalni račun') },
  { id: 'cash',       label: zaPrevod('Gotovina') },
  { id: 'card',       label: zaPrevod('Kreditna kartica') },
  { id: 'investment', label: zaPrevod('Naložbeni račun') },
  { id: 'loan',       label: zaPrevod('Posojilo / hipoteka') },
];

export const ACCOUNT_TYPE_LABEL = Object.fromEntries(ACCOUNT_TYPES.map((t) => [t.id, t.label]));
// Vrsta računa v jeziku aplikacije.
export const oznakaVrsteRacuna = (type) => (ACCOUNT_TYPE_LABEL[type] ? T(ACCOUNT_TYPE_LABEL[type]) : type);

export const PALETTE = [
  '#2563eb', '#059669', '#d97706', '#db2777', '#a855f7',
  '#0891b2', '#dc2626', '#65a30d', '#ea580c', '#7c3aed',
  '#0d9488', '#ca8a04', '#e11d48', '#16a34a', '#4f46e5',
];

// Privzete kategorije in računi z imenom v obeh jezikih (en: angleško ime, avtor 21. 12. 2026).
const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Plača',               en: 'Salary',                    color: '#059669' },
  { name: 'Honorar / s.p.',      en: 'Freelance / self-employed', color: '#16a34a' },
  { name: 'Dividende & obresti', en: 'Dividends & interest',      color: '#65a30d' },
  { name: 'Najemnina',           en: 'Rental income',             color: '#0d9488' },
  { name: 'Drugi prihodki',      en: 'Other income',              color: '#0891b2' },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Stanovanje',            en: 'Housing',               color: '#2563eb' },
  { name: 'Hrana & gospodinjstvo', en: 'Groceries & household', color: '#d97706' },
  { name: 'Promet',                en: 'Transport',             color: '#dc2626' },
  { name: 'Računi & naročnine',    en: 'Bills & subscriptions', color: '#7c3aed' },
  { name: 'Zdravje',               en: 'Health',                color: '#db2777' },
  { name: 'Prosti čas',            en: 'Leisure',               color: '#a855f7' },
  { name: 'Oblačila',              en: 'Clothing',              color: '#ea580c' },
  { name: 'Izobraževanje',         en: 'Education',             color: '#4f46e5' },
  { name: 'Davki & prispevki',     en: 'Taxes & contributions', color: '#e11d48' },
  { name: 'Naložbe',               en: 'Investments',           color: '#059669' },
  { name: 'Drugo',                 en: 'Other',                 color: '#0891b2' },
];

const DEFAULT_ACCOUNTS = [
  { name: 'TRR',        en: 'Current account', type: 'checking', color: '#2563eb' },
  { name: 'Varčevanje', en: 'Savings',         type: 'savings',  color: '#059669' },
  { name: 'Gotovina',   en: 'Cash',            type: 'cash',     color: '#d97706' },
];

// Kategorija za uskladitev s stanjem na banki (uskladitevStanja) nastane šele ob prvi uskladitvi.
const USKLADITEV_IME = { name: 'Uskladitev', en: 'Balance adjustment' };

// Drugo je imelo do 4. 11. 2026 sivo, ki se v temni temi skoraj ne vidi (avtor: "se res slabo vidi").
// Ob nalaganju se zamenja samo ta stara privzeta siva; barva, ki jo je uporabnik izbral sam, ostane.
const STARA_SIVA_DRUGO = '#64748b';
const novaBarvaDrugo = (c) => (c.name === 'Drugo' && c.color === STARA_SIVA_DRUGO ? { ...c, color: '#0891b2' } : c);

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Začetno stanje z imeni računov in kategorij v jeziku aplikacije.
export function freshState(jezik = trenutniJezik()) {
  const today = new Date().toISOString().slice(0, 10);
  const ime = (x) => (jezik === 'en' ? x.en : x.name);
  const accounts = DEFAULT_ACCOUNTS.map((a) => ({ id: uid(), name: ime(a), type: a.type, startingBalance: 0, color: a.color, archived: false, createdAt: today }));
  const categories = [
    ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ id: uid(), type: 'income',  archived: false, name: ime(c), color: c.color })),
    ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ id: uid(), type: 'expense', archived: false, name: ime(c), color: c.color })),
  ];
  return {
    version: 1,
    accounts,
    categories,
    transactions: [],
    payees: [],
    budgets: [],
    goals: [],
    recurring: [],
    zelje: [],
    settings: {
      currency: 'EUR',
      locale: 'sl-SI',
      firstDayOfMonth: 1,
      onboarded: false,
    },
  };
}

// Menjava jezika v Nastavitvah (avtor, 21. 12. 2026): privzeta imena kategorij in računov se prevedejo v izbrani
// jezik, da je aplikacija vsa v enem jeziku. Prevede se samo ime, ki je točno privzeto (pri kategorijah iste vrste);
// imena, ki jih je uporabnik spremenil ali dodal sam, ostanejo, kot so. Nazaj v drug jezik se prevedejo enako.
export function prevediPrivzeta(state, jezik) {
  const iz = jezik === 'en' ? 'name' : 'en';
  const v = jezik === 'en' ? 'en' : 'name';
  const prevedi = (seznam, ime) => seznam.find((x) => x[iz] === ime)?.[v] ?? ime;
  const kategorije = { income: DEFAULT_INCOME_CATEGORIES, expense: DEFAULT_EXPENSE_CATEGORIES };
  return {
    ...state,
    categories: state.categories.map((c) => {
      const seznam = c.id === USKLADITEV.expense || c.id === USKLADITEV.income ? [USKLADITEV_IME] : kategorije[c.type];
      const name = seznam ? prevedi(seznam, c.name) : c.name;
      return name === c.name ? c : { ...c, name };
    }),
    accounts: state.accounts.map((a) => {
      const name = prevedi(DEFAULT_ACCOUNTS, a.name);
      return name === a.name ? a : { ...a, name };
    }),
  };
}

export function loadState() {
  if (typeof window === 'undefined') return freshState();
  try {
    return stanjeIzShrambe(localStorage.getItem(kljucShrambe));
  } catch {
    return freshState();
  }
}

// Shranjeni zapis v stanje. Nova polja dobijo privzete vrednosti, obstoječi vnosi ostanejo, kot so bili
// (avtor, 19. 10. 2026: posodobitev aplikacije ne sme izbrisati vpisanega). Preizkus v store.test.js.
export function stanjeIzShrambe(raw) {
  if (!raw) return freshState();
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return freshState(); }
  if (!parsed || parsed.version !== 1) return freshState();
  const stanje = {
    ...freshState(),
    ...parsed,
    settings: { ...freshState().settings, ...(parsed.settings || {}) },
  };
  return withPayees({ ...stanje, categories: stanje.categories.map(novaBarvaDrugo) }, parsed.payees);
}

// Pripomočki na pregledu (avtor, 19. 10. 2026: "kot widgeti na Androidu"). Vrstni red na pregledu je ta;
// prvih šest je dosedanji pregled in so izbrani, dokler uporabnik izbire ne spremeni (settings.pregled).
export const PRIPOMOCKI = ['poraba', 'stevilke', 'skozi-mesec', 'kategorije', 'trgovine', 'zadnji', 'koledar', 'tedni', 'meseci', 'razporeditev', 'proracun', 'cilji', 'redni', 'racuni'];
export const PRIVZETI_PREGLED = PRIPOMOCKI.slice(0, 6);

// Vrstni red vseh pripomočkov (avtor, 17. 12. 2026: zaporedje si uredi sam s premikanjem v oknu Prilagodi
// pregled). Shranjen je v settings.vrstniRed, ločeno od izbire, zato kartica ob obkljukanju ne skoči drugam.
export function vrstniRedPripomockov(settings) {
  const red = Array.isArray(settings?.vrstniRed) ? settings.vrstniRed.filter((id) => PRIPOMOCKI.includes(id)) : [];
  return [...new Set([...red, ...PRIPOMOCKI])];
}

export function pregledPripomockov(settings) {
  const izbira = Array.isArray(settings?.pregled) ? settings.pregled : PRIVZETI_PREGLED;
  return vrstniRedPripomockov(settings).filter((id) => izbira.includes(id));
}

// Pripomoček id premakne na mesto (indeks) v vrstnem redu.
export function premakniPripomocek(red, id, mesto) {
  if (!red.includes(id)) return red;
  const brez = red.filter((x) => x !== id);
  return [...brez.slice(0, mesto), id, ...brez.slice(mesto)];
}

// Obdobja v Poročilih (avtor, 17. 12. 2026: "dodaj izbiro prejsnji mesec, tekoci mesec in zadnji teden").
// kratko: obdobje do enega meseca, kjer grafi po mesecih nimajo smisla.
export const OBDOBJA_POROCIL = [
  { v: 'teden', label: zaPrevod('Zadnji teden') },
  { v: 'mesec', label: zaPrevod('Tekoči mesec') },
  { v: 'prejsnji', label: zaPrevod('Prejšnji mesec') },
  { v: 3, label: zaPrevod('Zadnji 3 meseci') },
  { v: 6, label: zaPrevod('Zadnjih 6 mesecev') },
  { v: 12, label: zaPrevod('Zadnjih 12 mesecev') },
  { v: 24, label: zaPrevod('Zadnjih 24 mesecev') },
];

export function obdobjePorocila(izbira, danes) {
  const ym = danes.slice(0, 7);
  if (izbira === 'teden') {
    const d = new Date(`${danes}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 6);
    const od = d.toISOString().slice(0, 10);
    return { od, do: danes, meseci: [...new Set([od.slice(0, 7), ym])], vObdobju: T('v zadnjih 7 dneh'), kratko: true };
  }
  if (izbira === 'mesec' || izbira === 'prejsnji') {
    const m = izbira === 'mesec' ? ym : shiftMonth(ym, -1);
    const { from, to } = monthRange(m);
    return { od: from, do: to, meseci: [m], vObdobju: izbira === 'mesec' ? T('ta mesec') : T('prejšnji mesec'), kratko: true };
  }
  const n = Number(izbira) || 6;
  const meseci = lastNMonths(n, danes);
  return { od: monthRange(meseci[0]).from, do: monthRange(meseci[meseci.length - 1]).to, meseci, vObdobju: T('v zadnjih {n} mesecih', { n }), kratko: false };
}

// Tema aplikacije (avtor, 19. 10. 2026): svetla, temna ali sistemska (kot telefon). Dokler je uporabnik ne
// izbere, velja kot doslej tema strani, sicer telefon. Ista pravila ima zagonski skript v aplikacija/index.astro.
export function temaZaPrikaz(izbira, temaStrani, sistemTemna) {
  if (izbira === 'light' || izbira === 'dark') return izbira;
  if (izbira !== 'system' && (temaStrani === 'light' || temaStrani === 'dark')) return temaStrani;
  return sistemTemna ? 'dark' : 'light';
}

// Barva podlage v vsaki temi: vrstica telefona nad aplikacijo (tema.js). Svetla je bela, ne kremasta kot stran
// (avtor, 21. 10. 2026: "ko dam na svetlo temo je aplikacija sivkasta"). Zaslon ob zagonu (manifest) ima temno,
// ker je belo ozadje ob odpiranju "prevec intenzivno za oci" (avtor, 4. 11. 2026).
export const BARVA_TEME = { light: '#FFFFFF', dark: '#0E0E0E' };

export function preklopiPripomocek(izbira, id) {
  const nova = izbira.includes(id) ? izbira.filter((x) => x !== id) : [...izbira, id];
  return PRIPOMOCKI.filter((x) => nova.includes(x));
}

export function saveState(state) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(kljucShrambe, JSON.stringify(state));
  } catch (e) {
    console.error('saveState failed', e);
  }
}

// Listi za izvoz v Excel kot navadni podatki, da jih preverjajo preizkusi brez brskalnika.
// Do 3. 10. 2026 je izvoz bral polja, ki ne obstajajo: opombo iz t.note (pravilno t.notes) in mejo proračuna
// iz b.limit (pravilno b.monthlyLimit), zato sta bila stolpca prazna; trgovine sploh ni izvozil.
export function excelSheets(state) {
  const catById = Object.fromEntries(state.categories.map((c) => [c.id, c]));
  const accById = Object.fromEntries(state.accounts.map((a) => [a.id, a.name]));
  const vrsta = (type) => (type === 'income' ? T('Prihodek') : type === 'expense' ? T('Odhodek') : T('Prenos'));
  const pogostost = { monthly: T('Mesečno'), weekly: T('Tedensko'), yearly: T('Letno') };

  const transakcije = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((t) => ({
      [T('Datum')]: t.date,
      [T('Vrsta')]: vrsta(t.type),
      [T('Trgovina ali plačnik')]: t.payee ?? '',
      [T('Kategorija')]: catById[t.categoryId]?.name ?? '',
      [T('Račun')]: t.type === 'transfer' ? `${accById[t.accountId] ?? ''} → ${accById[t.transferToAccountId] ?? ''}` : accById[t.accountId] ?? '',
      [T('Znesek (EUR)')]: t.type === 'expense' ? -Math.abs(Number(t.amount)) : Number(t.amount),
      [T('Opomba')]: t.notes ?? '',
    }));

  const racuni = state.accounts
    .filter((a) => !a.archived)
    .map((a) => ({
      [T('Račun')]: a.name,
      [T('Vrsta')]: oznakaVrsteRacuna(a.type),
      [T('Začetno stanje (EUR)')]: Number(a.startingBalance) || 0,
      [T('Trenutno stanje (EUR)')]: Math.round(accountBalance(state, a.id) * 100) / 100,
    }));

  const proracun = state.budgets.map((b) => ({
    [T('Kategorija')]: catById[b.categoryId]?.name ?? '',
    [T('Mesečna meja (EUR)')]: Number(b.monthlyLimit) || 0,
  }));

  const redni = (state.recurring ?? []).map((r) => ({
    [T('Ime')]: r.name,
    [T('Vrsta')]: vrsta(r.type),
    [T('Znesek (EUR)')]: Number(r.amount) || 0,
    [T('Pogostost')]: pogostost[r.frequency] ?? r.frequency,
    [T('Naslednji vpis')]: r.nextDate ?? '',
    [T('Kategorija')]: catById[r.categoryId]?.name ?? '',
    [T('Račun')]: r.type === 'transfer' ? `${accById[r.accountId] ?? ''} → ${accById[r.transferToAccountId] ?? ''}` : accById[r.accountId] ?? '',
    [T('Stanje')]: !r.active ? T('Pavza') : r.type === 'transfer' && r.nacin === 'opomnik' ? T('Aktivno, z opomnikom') : T('Aktivno'),
  }));

  const odlocitev = { caka: T('Čaka'), kupljeno: T('Kupljeno'), opusceno: T('Ne potrebujem') };
  const zelje = (state.zelje ?? []).map((z) => ({
    [T('Želja')]: z.ime,
    [T('Cena (EUR)')]: z.znesek == null ? '' : Number(z.znesek) || 0,
    [T('Zapisano')]: (z.dodano ?? '').slice(0, 10),
    [T('Odločitev')]: odlocitev[z.stanje] ?? '',
  }));

  // Pregled po mesecih na prvem listu, najnovejši zgoraj (avtor, 21. 10. 2026: "excel pregledni obliki").
  const meseci = [...new Set(state.transactions.filter((t) => t.type !== 'transfer').map((t) => t.date.slice(0, 7)))].sort().reverse();
  const poMesecih = meseci.map((ym) => {
    const { income, expense } = monthTotals(state.transactions, ym);
    const ime = monthName(ym);
    return {
      [T('Mesec')]: `${ime.charAt(0).toUpperCase()}${ime.slice(1)} ${ym.slice(0, 4)}`,
      [T('Prihodki (EUR)')]: round2(income),
      [T('Odhodki (EUR)')]: round2(expense),
      [T('Ostane (EUR)')]: round2(income - expense),
    };
  });

  return [
    { name: T('Po mesecih'), rows: poMesecih, skupaj: true },
    { name: T('Transakcije'), rows: transakcije, filter: true },
    { name: T('Računi'), rows: racuni },
    { name: T('Proračun'), rows: proracun },
    { name: T('Redni stroški'), rows: redni },
    { name: T('Seznam želja'), rows: zelje },
  ].filter((sheet) => sheet.rows.length > 0);
}

function prenesi(blob, ime) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ime;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 0);
}

// Izvoz v Excel kot datoteka .xlsx (excel.js); do 21. 10. 2026 je bil to CSV samo s transakcijami.
// Vrne null ob uspehu ali sporočilo napake.
export function exportXlsx(state) {
  if (!state.transactions.length) return T('Ni še nobenega vnosa za izvoz.');
  prenesi(new Blob([xlsx(excelSheets(state))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${T('sledilnik')}-${todayIso()}.xlsx`);
  return null;
}

// slike: { oznaka: slika kot besedilo } iz slike.js; brez slik je kopija enaka kot doslej.
export function exportJson(state, slike = {}) {
  prenesi(new Blob([JSON.stringify(kopijaSSlikami(state, slike), null, 2)], { type: 'application/json' }), `${T('sledilnik')}-${todayIso()}.json`);
  zapisiKopijo();
}

/* ---------- slike računov (avtor, 4. 11. 2026: "sliko računa za pomembne nakupe ... za npr uveljavljanje
   garancije"). Shramba slik je v slike.js; tu so izračuni s preizkusi. ---------- */

// Fotografija s kamere ima lahko 4000 točk in več; za berljiv račun zadošča 1600 po daljši stranici.
export function velikostSlike(w, h, najvec = 1600) {
  const k = Math.min(1, najvec / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

// Oznake vseh slik, ki jih uporabljajo transakcije (t.slike).
export const oznakeSlik = (state) => [...new Set(state.transactions.flatMap((t) => t.slike ?? []))];

// Slike, ki jih ne uporablja nobena transakcija: ostanejo po izbrisu vnosa ali preklicanem urejanju.
export function nepotrebneSlike(oznake, transactions) {
  const rabljene = new Set(transactions.flatMap((t) => t.slike ?? []));
  return oznake.filter((id) => !rabljene.has(id));
}

// Varnostna kopija s slikami (zapisanimi kot besedilo) in nazaj: slike gredo ob uvozu v svojo shrambo, ne med vnose.
export const kopijaSSlikami = (state, slike) => (Object.keys(slike).length ? { ...state, slike } : state);

export function razdeliKopijo(data) {
  const { slike, ...stanje } = data;
  return { stanje, slike: slike && typeof slike === 'object' ? slike : {} };
}

// Varnostna kopija. V aplikaciji na telefonu so podatki samo na napravi: izbrisani podatki brskalnika ali
// izgubljen telefon pomenijo izgubljene vnose. Opomnik se pokaže, ko kopije ni bilo že teden dni.
const KOPIJA_KEY = 'sledilnik-zadnja-kopija';
export const DNI_DO_OPOMNIKA = 7;

export function zadnjaKopija() {
  try { return localStorage.getItem(KOPIJA_KEY); } catch { return null; }
}

export function zapisiKopijo(iso = todayIso()) {
  try { localStorage.setItem(KOPIJA_KEY, iso); } catch { /* zasebno okno: opomnik ostane */ }
}

// Ali je čas za kopijo: vnosi obstajajo, kopije pa ni ali je starejša od DNI_DO_OPOMNIKA dni.
export function potrebnaKopija(state, zadnja, danes = todayIso()) {
  if (!state.transactions.some((t) => !t.demo)) return false;
  if (!zadnja) return true;
  const dni = Math.round((Date.parse(`${danes}T00:00:00Z`) - Date.parse(`${zadnja}T00:00:00Z`)) / 86_400_000);
  return dni >= DNI_DO_OPOMNIKA;
}

export function importJson(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || data.version !== 1) throw new Error(T('Nezdružljiva datoteka'));
        resolve(data);
      } catch (e) { reject(e); }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/* ---------- trgovine in storitve ---------- */

// Avtor, 3. 10. 2026: "ko enkrat dodaš trgovino ali storitev vse ti shrani in naslednjič jo lahko kar izbereš
// in takoj ve da npr. Hofer je za hrano". Trgovina se zapomni ob prvi transakciji; naslednjič zadošča
// znesek in en klik nanjo. Velja zadnja izbrana kategorija: če jo uporabnik popravi, se popravi tudi spomin.

// "  HOFER " in "Hofer" sta ista trgovina.
export const payeeKey = (name) => String(name ?? '').trim().toLocaleLowerCase('sl-SI').replace(/\s+/g, ' ');

// Ime, kot se shrani: brez presledkov na robovih, notranji strnjeni v enega.
export const cistoIme = (name) => String(name ?? '').trim().replace(/\s+/g, ' ');

export function findPayee(payees, name, type = 'expense') {
  const key = payeeKey(name);
  if (!key) return null;
  return (payees ?? []).find((p) => p.type === type && payeeKey(p.name) === key) ?? null;
}

// Vrne nov seznam trgovin po shranjeni transakciji. Prenos med računi ni nakup in se ne zapomni.
// count: false pri popravku obstoječe transakcije, da se ista ne šteje dvakrat.
export function rememberPayee(payees, tx, { count = true } = {}) {
  const list = payees ?? [];
  const name = String(tx?.payee ?? '').trim().replace(/\s+/g, ' ');
  // Samodejno vpisan redni strošek (najemnina) ni trgovina, ki bi jo izbirali pri hitrem vnosu.
  if (!name || tx.recurringId || (tx.type !== 'expense' && tx.type !== 'income')) return list;
  const known = findPayee(list, name, tx.type);
  if (!known) {
    return [...list, {
      id: uid(), name, type: tx.type,
      categoryId: tx.categoryId || null, accountId: tx.accountId || null,
      count: 1, lastUsed: tx.date, lastAmount: Number(tx.amount) || 0,
    }];
  }
  const newer = !known.lastUsed || tx.date >= known.lastUsed;
  const { demo: _testna, ...mine } = known;
  const base = tx.demo ? known : mine;
  return list.map((p) => (p.id !== known.id ? p : {
    ...base,
    categoryId: newer && tx.categoryId ? tx.categoryId : p.categoryId,
    accountId: newer && tx.accountId ? tx.accountId : p.accountId,
    count: p.count + (count ? 1 : 0),
    lastUsed: newer ? tx.date : p.lastUsed,
    lastAmount: newer ? Number(tx.amount) || 0 : p.lastAmount,
  }));
}

// Za podatke iz časa pred spominom trgovin: seznam se sestavi iz zgodovine transakcij.
export function payeesFromTransactions(transactions) {
  return [...(transactions ?? [])]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .reduce((list, tx) => rememberPayee(list, tx), []);
}

export function withPayees(state, payees) {
  return { ...state, payees: Array.isArray(payees) ? payees : payeesFromTransactions(state.transactions) };
}

// Najpogostejše najprej; pri enakem številu tista, ki je bila uporabljena nazadnje.
const byUse = (a, b) => b.count - a.count || String(b.lastUsed).localeCompare(String(a.lastUsed)) || a.name.localeCompare(b.name, 'sl');

export function topPayees(payees, type = 'expense', limit = 8) {
  return (payees ?? []).filter((p) => p.type === type).sort(byUse).slice(0, limit);
}

// Predlogi med tipkanjem: najprej imena, ki se začnejo z vpisanim, nato tista, ki ga vsebujejo.
export function suggestPayees(payees, type, query, limit = 6) {
  const q = payeeKey(query);
  if (!q) return [];
  const all = (payees ?? []).filter((p) => p.type === type);
  const starts = all.filter((p) => payeeKey(p.name).startsWith(q)).sort(byUse);
  const contains = all.filter((p) => !payeeKey(p.name).startsWith(q) && payeeKey(p.name).includes(q)).sort(byUse);
  return [...starts, ...contains].slice(0, limit);
}

// "12,5" -> 12.5; "1.234,56" -> 1234.56; "12.50" -> 12.5; angleško "1,234.56" -> 1234.56 (pri obeh ločilih je
// decimalno zadnje). Neveljaven vnos, nič ali negativno število da null.
// Dvoumnega "1.234" ne ugibamo (tisoč dvesto ali ena cela dve): raje null kot napačen znesek.
const decimalnaPika = (t) => (t.includes(',') && t.includes('.') && t.lastIndexOf('.') > t.lastIndexOf(',')
  ? t.replace(/,/g, '')
  : t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
export function parseAmount(text) {
  let t = String(text ?? '').replace(/[\s€]/g, '');
  if (!t) return null;
  t = decimalnaPika(t);
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/* ---------- redni stroški in prihodki ---------- */

// Avtor, 3. 10. 2026: redni stroški (najemnina, naročnine) naj se vpišejo sami. Do zdaj je bilo treba pri
// vsakem zapadlem pravilu klikniti "Knjiži". Zdaj se ob odprtju sledilnika vpiše vse, kar je zapadlo.

const pad2 = (n) => String(n).padStart(2, '0');
const daysInMonth = (y, m) => new Date(y, m, 0).getDate(); // m: 1-12

// Naslednji datum pravila. Mesečno in letno pravilo se drži svojega dne (anchorDay): pravilo z 31. v mesecu
// gre februarja na 28., marca pa nazaj na 31. Brez tega bi po februarju za vedno ostalo na 28.
export function nextOccurrence(rule, fromIso) {
  const [y, m, d] = fromIso.split('-').map(Number);
  if (rule.frequency === 'weekly') return isoDay(new Date(y, m - 1, d + 7));
  const anchor = rule.anchorDay ?? d;
  if (rule.frequency === 'yearly') return `${y + 1}-${pad2(m)}-${pad2(Math.min(anchor, daysInMonth(y + 1, m)))}`;
  const [ny, nm] = m === 12 ? [y + 1, 1] : [y, m + 1];
  return `${ny}-${pad2(nm)}-${pad2(Math.min(anchor, daysInMonth(ny, nm)))}`;
}

// Dan v mesecu, ki se ga pravilo drži. Shranjeni 31. ostane, tudi ko pravilo urejaš, medtem ko čaka na 28. februar;
// če je v obrazcu izbran drug datum, velja njegov dan.
export function danPravila(rule) {
  const [y, m, d] = rule.nextDate.split('-').map(Number);
  return rule.anchorDay && Math.min(rule.anchorDay, daysInMonth(y, m)) === d ? rule.anchorDay : d;
}

// Konec pavze (avtor, 23. 12. 2026): prvi datum pravila od danes naprej. Brez tega bi se ob ponovnem vklopu vpisali še
// vsi meseci, ko je bilo pravilo na pavzi.
export function datumPoPavzi(rule, danes) {
  if (!rule.nextDate) return rule.nextDate;
  const r = { ...rule, anchorDay: danPravila(rule) };
  let next = r.nextDate;
  while (next < danes) next = nextOccurrence(r, next);
  return next;
}

// Varovalo pred napačno vpisanim letom: eno pravilo za nazaj vpiše največ toliko transakcij, starejše preskoči.
// Obrazec dovoli začetek največ leto dni nazaj (tedensko pravilo: 53 vpisov), zato se meja običajno ne doseže.
export const MAX_CATCH_UP = 60;

// Vpiše vse zapadle redne stroške in prihodke do vključno danes in pravila premakne naprej.
// Vrne isti objekt stanja, kadar ni kaj vpisati. Pravilo brez veljavnega računa ali zneska ostane zapadlo,
// da ga pogled pokaže; neaktivno pravilo (pavza) se ne vpisuje.
export function postDueRecurring(state, today) {
  const posted = [];
  const accountIds = new Set((state.accounts ?? []).map((acc) => acc.id));
  const recurring = (state.recurring ?? []).map((rule) => {
    if (!rule.active || !rule.nextDate || rule.nextDate > today) return rule;
    // Prenos z opomnikom se ne vpiše sam: uporabnik ga potrdi, ko denar res prenese (opomnikiPrenosov).
    if (rule.type === 'transfer' && rule.nacin === 'opomnik') return rule;
    if (!accountIds.has(rule.accountId) || !(Number(rule.amount) > 0) || brezCiljaPrenosa(rule, accountIds)) return rule;
    const r = { ...rule, anchorDay: rule.anchorDay ?? Number(rule.nextDate.slice(8, 10)) };
    let next = r.nextDate;
    for (let n = 0; next <= today && n < MAX_CATCH_UP; n++) {
      posted.push({
        id: uid(), date: next, type: r.type, amount: Number(r.amount),
        accountId: r.accountId, transferToAccountId: r.type === 'transfer' ? r.transferToAccountId : '', categoryId: r.type === 'transfer' ? null : r.categoryId || null,
        payee: r.name, notes: T('Vpisano samodejno (redno)'), tags: ['recurring'], recurringId: r.id,
        ...(r.demo ? { demo: true } : {}),
      });
      next = nextOccurrence(r, next);
    }
    while (next <= today) next = nextOccurrence(r, next);
    return { ...r, nextDate: next };
  });
  if (!posted.length) return { state, posted };
  return { state: { ...state, recurring, transactions: [...state.transactions, ...posted] }, posted };
}

// Pravila, ki so zapadla, a jih ni mogoče vpisati (račun izbrisan, znesek nič). Pogled jih pokaže z razlogom.
export function blockedRecurring(state, today) {
  const accountIds = new Set((state.accounts ?? []).map((acc) => acc.id));
  return (state.recurring ?? []).filter((r) => r.active && r.nextDate && r.nextDate <= today
    && (!accountIds.has(r.accountId) || !(Number(r.amount) > 0) || brezCiljaPrenosa(r, accountIds)));
}

// Redni prenos med računi (avtor, 17. 12. 2026: "bi uporabnika spomnil da more preložit in uporabnik samo potrdi če
// je to naredil (če tega še ni avtomatiziral) ko pa to avtomatizira na banki lahko preklopi na to da mu tudi v
// aplikaciji samo prenaša"). nacin: 'opomnik' (potrdiš sam) ali 'samodejno' (vpiše se sam kot drugi redni stroški).
function brezCiljaPrenosa(rule, accountIds) {
  return rule.type === 'transfer' && (!accountIds.has(rule.transferToAccountId) || rule.transferToAccountId === rule.accountId);
}

// Prenosi z opomnikom, ki so na vrsti: od dneva prenosa naprej, dokler jih ne potrdiš ali preskočiš.
export function opomnikiPrenosov(state, today) {
  const accountIds = new Set((state.accounts ?? []).map((acc) => acc.id));
  return (state.recurring ?? [])
    .filter((r) => r.active && r.type === 'transfer' && r.nacin === 'opomnik' && r.nextDate && r.nextDate <= today
      && accountIds.has(r.accountId) && Number(r.amount) > 0 && !brezCiljaPrenosa(r, accountIds))
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate));
}

// Potrditev opomnika: preneseno vpiše prenos z današnjim datumom, sicer se ta prenos preskoči. V obeh primerih gre
// pravilo na naslednji datum; če je zamujenih več, se naslednji opomnik pokaže takoj.
export function potrdiOpomnik(state, id, today, preneseno) {
  const rule = (state.recurring ?? []).find((r) => r.id === id);
  if (!rule) return state;
  const r = { ...rule, anchorDay: rule.anchorDay ?? Number(rule.nextDate.slice(8, 10)) };
  const recurring = state.recurring.map((x) => (x.id === id ? { ...r, nextDate: nextOccurrence(r, r.nextDate) } : x));
  if (!preneseno) return { ...state, recurring };
  const prenos = {
    id: uid(), date: today, type: 'transfer', amount: Number(r.amount),
    accountId: r.accountId, transferToAccountId: r.transferToAccountId, categoryId: null,
    payee: r.name, notes: T('Prenos po opomniku (redno)'), tags: ['recurring'], recurringId: r.id,
  };
  return { ...state, recurring, transactions: [...state.transactions, prenos] };
}

// Dan po plači (korak 3, trajni nalog): dan za zadnjim prihodkom, letos ta mesec ali, če je že minil, naslednji.
export function danPoPlaci(transactions, danes) {
  const zadnji = (transactions ?? []).filter((t) => t.type === 'income').map((t) => t.date).sort().at(-1);
  if (!zadnji) return danes;
  const [y, m, d] = zadnji.split('-').map(Number);
  const dan = new Date(Date.UTC(y, m - 1, d + 1)).getUTCDate();
  const datum = (ym) => `${ym}-${pad2(Math.min(dan, daysInMonthKey(ym)))}`;
  const taMesec = datum(danes.slice(0, 7));
  return taMesec >= danes ? taMesec : datum(shiftMonth(danes.slice(0, 7), 1));
}

/* ---------- pregled meseca ---------- */

// Avtor, 3. 10. 2026: sledilnik naj "vse, kar potrebuješ, dobro prikazuje" in bo enostaven. Pregled zato
// odgovori na štiri vprašanja po vrsti: koliko sem ta mesec porabil, za kaj, kje in koliko mi ostane.
// Vsi izračuni so tukaj, brez Reacta, da jih preverjajo preizkusi.

export const MONTHS_SL = {
  nom: ['januar', 'februar', 'marec', 'april', 'maj', 'junij', 'julij', 'avgust', 'september', 'oktober', 'november', 'december'],
  gen: ['januarja', 'februarja', 'marca', 'aprila', 'maja', 'junija', 'julija', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'],
  loc: ['januarju', 'februarju', 'marcu', 'aprilu', 'maju', 'juniju', 'juliju', 'avgustu', 'septembru', 'oktobru', 'novembru', 'decembru'],
};
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Ime meseca; slovenski sklon (nom, gen, loc) je za stavke "v decembru", angleščina ga nima.
export const monthName = (ym, form = 'nom') => (trenutniJezik() === 'en' ? MONTHS_EN : MONTHS_SL[form])[Number(ym.slice(5, 7)) - 1];

export function shiftMonth(ym, by) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
export const daysInMonthKey = (ym) => daysInMonth(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)));

const amountOf = (t) => Number(t.amount) || 0;
const inMonth = (t, ym, uptoDay = 31) => t.date.slice(0, 7) === ym && Number(t.date.slice(8, 10)) <= uptoDay;

// Vsota odhodkov in prihodkov v mesecu do vključno danega dne. Prenosi med računi niso ne eno ne drugo.
export function monthTotals(transactions, ym, uptoDay = 31) {
  let expense = 0, income = 0;
  for (const t of transactions) {
    if (!inMonth(t, ym, uptoDay)) continue;
    if (t.type === 'expense') expense += amountOf(t);
    else if (t.type === 'income') income += amountOf(t);
  }
  return { expense, income };
}

// Poraba od prvega v mesecu, seštevek po dnevih: [po 1. dnevu, po 2. dnevu, ...] do lastDay.
export function cumulativeSpend(transactions, ym, lastDay = daysInMonthKey(ym)) {
  const perDay = new Array(lastDay).fill(0);
  for (const t of transactions) {
    if (t.type !== 'expense' || t.date.slice(0, 7) !== ym) continue;
    const day = Number(t.date.slice(8, 10));
    if (day <= lastDay) perDay[day - 1] += amountOf(t);
  }
  let sum = 0;
  return perDay.map((v) => (sum += v));
}

// Odhodki meseca po kategorijah, največja najprej, z deležem in mesečno mejo iz proračuna, če je nastavljena.
export function categoryBreakdown(state, ym) {
  const byCat = new Map();
  for (const t of state.transactions) {
    if (t.type !== 'expense' || !inMonth(t, ym)) continue;
    const key = t.categoryId || '';
    const row = byCat.get(key) ?? { value: 0, count: 0 };
    row.value += amountOf(t);
    row.count += 1;
    byCat.set(key, row);
  }
  const total = [...byCat.values()].reduce((sum, r) => sum + r.value, 0);
  return [...byCat.entries()].map(([id, r]) => {
    const cat = state.categories.find((c) => c.id === id);
    const limit = Number(state.budgets.find((b) => b.categoryId === id)?.monthlyLimit) || 0;
    return { id, name: cat?.name ?? T('Brez kategorije'), color: cat?.color ?? '#64748b', value: r.value, count: r.count, share: total > 0 ? r.value / total : 0, limit };
  }).sort((x, y) => y.value - x.value || x.name.localeCompare(y.name, jezikovnaOznaka()));
}

// Kje je šel denar: trgovine in storitve meseca. Redni stroški (najemnina) niso trgovina in so izpuščeni.
export function payeeBreakdown(transactions, ym, limit = 5) {
  const by = new Map();
  for (const t of transactions) {
    if (t.type !== 'expense' || t.recurringId || !inMonth(t, ym)) continue;
    const name = String(t.payee ?? '').trim();
    if (!name) continue;
    const key = payeeKey(name);
    const row = by.get(key) ?? { name, value: 0, count: 0 };
    row.value += amountOf(t);
    row.count += 1;
    by.set(key, row);
  }
  return [...by.values()].sort((x, y) => y.value - x.value || x.name.localeCompare(y.name, 'sl')).slice(0, limit);
}

// Analiza, "Kam gre denar" (avtor, 20. 12. 2026): vsi odhodki meseca po kategorijah in znotraj njih po trgovinah, ter
// iste trgovine čez vse kategorije. Za razliko od payeeBreakdown šteje tudi redne stroške in vnose brez trgovine
// (pokaže njihov opis, sicer "Brez trgovine", ki je vedno zadnja), zato se vsote ujemajo z odhodki meseca.
export function kamGreDenar(state, ym) {
  const BREZ_TRGOVINE = T('Brez trgovine');
  const skupine = (vnosi, vsota) => {
    const by = new Map();
    for (const t of vnosi) {
      const name = cistoIme(t.payee) || cistoIme(t.notes) || BREZ_TRGOVINE;
      const key = payeeKey(name);
      const row = by.get(key) ?? { name, value: 0, count: 0, poKategoriji: new Map() };
      row.value += amountOf(t);
      row.count += 1;
      row.poKategoriji.set(t.categoryId || '', (row.poKategoriji.get(t.categoryId || '') ?? 0) + amountOf(t));
      by.set(key, row);
    }
    return [...by.values()]
      .map(({ name, value, count, poKategoriji }) => ({
        name, value: round2(value), count, share: vsota > 0 ? value / vsota : 0,
        categoryId: [...poKategoriji.entries()].sort((x, y) => y[1] - x[1])[0][0],
      }))
      .sort((x, y) => (x.name === BREZ_TRGOVINE) - (y.name === BREZ_TRGOVINE) || y.value - x.value || x.name.localeCompare(y.name, jezikovnaOznaka()));
  };
  const vnosi = state.transactions.filter((t) => t.type === 'expense' && inMonth(t, ym));
  const skupaj = round2(vnosi.reduce((sum, t) => sum + amountOf(t), 0));
  return {
    skupaj,
    kategorije: categoryBreakdown(state, ym).map((c) => ({
      ...c, value: round2(c.value), kraji: skupine(vnosi.filter((t) => (t.categoryId || '') === c.id), c.value),
    })),
    kraji: skupine(vnosi, skupaj),
  };
}

// Redni stroški in prihodki, ki pridejo po današnjem dnevu do vključno untilIso (konec meseca).
export function upcomingRecurring(state, today, untilIso) {
  const out = [];
  for (const rule of state.recurring ?? []) {
    if (!rule.active || !rule.nextDate || !(Number(rule.amount) > 0)) continue;
    const r = { ...rule, anchorDay: rule.anchorDay ?? Number(rule.nextDate.slice(8, 10)) };
    let next = r.nextDate;
    for (let n = 0; next <= untilIso && n < MAX_CATCH_UP; n++) {
      if (next > today) out.push({ id: r.id, name: r.name, type: r.type, amount: Number(r.amount), date: next });
      next = nextOccurrence(r, next);
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.name.localeCompare(y.name, 'sl'));
}

// Vse, kar Pregled pokaže za izbrani mesec. today: današnji dan (LLLL-MM-DD).
// Tekoči mesec se primerja s prejšnjim do istega dne, pretekli mesec s celim mesecem prej: primerjava
// 3. oktobra s celim septembrom bi vedno kazala, da je poraba majhna.
export function monthOverview(state, ym, today) {
  const currentYm = today.slice(0, 7);
  const isCurrent = ym === currentYm;
  const isFuture = ym > currentYm;
  const days = daysInMonthKey(ym);
  const lastDay = isCurrent ? Number(today.slice(8, 10)) : isFuture ? 0 : days;
  const { expense, income } = monthTotals(state.transactions, ym);
  const prevYm = shiftMonth(ym, -1);
  const prevDays = daysInMonthKey(prevYm);
  const compareDay = isCurrent ? Math.min(lastDay, prevDays) : prevDays;
  const toDate = monthTotals(state.transactions, ym, isCurrent ? lastDay : 31).expense;
  const prevExpense = monthTotals(state.transactions, prevYm, compareDay).expense;
  const upcoming = isCurrent ? upcomingRecurring(state, today, `${ym}-${pad2(days)}`) : [];
  const upcomingExpense = upcoming.filter((u) => u.type === 'expense').reduce((sum, u) => sum + u.amount, 0);
  const upcomingIncome = upcoming.filter((u) => u.type === 'income').reduce((sum, u) => sum + u.amount, 0);
  const totalBudget = state.budgets.reduce((sum, b) => sum + (Number(b.monthlyLimit) || 0), 0);
  return {
    ym, isCurrent, isFuture, days, lastDay,
    expense, income, net: income - expense,
    compare: { prevYm, basis: isCurrent ? 'toDate' : 'full', day: compareDay, expense: toDate, prevExpense, diff: toDate - prevExpense, pct: prevExpense > 0 ? ((toDate - prevExpense) / prevExpense) * 100 : null },
    current: cumulativeSpend(state.transactions, ym, lastDay),
    previous: cumulativeSpend(state.transactions, prevYm, prevDays),
    categories: categoryBreakdown(state, ym),
    payees: payeeBreakdown(state.transactions, ym),
    upcoming, upcomingExpense, upcomingIncome,
    totalBudget,
    count: state.transactions.filter((t) => t.type !== 'transfer' && t.date.slice(0, 7) === ym).length,
  };
}

/* ---------- analiza: koledar porabe, tedni, meseci (avtor, 18. 10. 2026) ---------- */

const round2 = (v) => Math.round(v * 100) / 100;

// Odhodki po dnevih izbranega meseca: [1. dan, 2. dan, ...]. Prihodki in prenosi niso poraba.
export function dnevnaPoraba(transactions, ym) {
  const dni = new Array(daysInMonthKey(ym)).fill(0);
  for (const t of transactions) {
    if (t.type !== 'expense' || !inMonth(t, ym)) continue;
    dni[Number(t.date.slice(8, 10)) - 1] += amountOf(t);
  }
  return dni.map(round2);
}

// Stopnja barve v koledarju: 0 za dan brez porabe, 1 do 4 po četrtinah dni s porabo istega meseca.
// Meje iz četrtin namesto deleža največjega dne: sicer bi najemnina vse druge dni obarvala najsvetleje.
// Kadar so vsi zneski enaki, med njimi ni razlike in dobijo srednjo stopnjo.
export function stopnjePorabe(values) {
  const pos = values.filter((v) => v > 0).sort((a, b) => a - b);
  if (!pos.length) return values.map(() => 0);
  if (pos[0] === pos[pos.length - 1]) return values.map((v) => (v > 0 ? 2 : 0));
  const q = (p) => pos[Math.floor(p * (pos.length - 1))];
  const [a, b, c] = [q(0.25), q(0.5), q(0.75)];
  return values.map((v) => (v <= 0 ? 0 : v <= a ? 1 : v <= b ? 2 : v <= c ? 3 : 4));
}

// Tedni od ponedeljka do nedelje, ki sežejo v mesec, obrezani na mesec: [{ od, do, dni, value }].
export function tedenskaPoraba(transactions, ym) {
  const dni = dnevnaPoraba(transactions, ym);
  const [y, m] = ym.split('-').map(Number);
  const tedni = [];
  for (let d = 1; d <= dni.length; d++) {
    const ponedeljek = new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 1;
    if (d === 1 || ponedeljek) tedni.push({ od: d, do: d, value: 0 });
    const t = tedni[tedni.length - 1];
    t.do = d;
    t.value += dni[d - 1];
  }
  return tedni.map((t) => ({ ...t, dni: t.do - t.od + 1, value: round2(t.value) }));
}

// Poraba skozi mesec (avtor, 20. 12. 2026: graf "boljši, lepši, preglednejši"). Znesek tekočega in prejšnjega meseca
// do izbranega dne in razlika; brez izbire zadnji vpisani dan tekočega meseca. Kadar je prejšnji mesec krajši, velja
// ves prejšnji mesec. Dan, ki še ni prišel, nima zneska ne razlike. current in previous sta iz cumulativeSpend.
export function primerjavaDne(current, previous, izbran) {
  const dan = izbran ?? Math.max(1, current.length);
  const zdaj = dan <= current.length ? current[dan - 1] : null;
  const prej = previous.length ? previous[Math.min(dan, previous.length) - 1] : null;
  return { dan, zdaj, prej, razlika: zdaj != null && prej != null ? round2(zdaj - prej) : null };
}

// Mehka črta skozi točke [[x, y], ...] po Fritsch in Carlson (monotona kubična krivulja): med dvema točkama ne gre
// pod nižjo ne nad višjo, zato seštevek porabe na grafu nikoli ne pade in ravni deli ostanejo ravni. Vrne pot za SVG.
export function gladkaPot(tocke) {
  const n = tocke.length;
  if (n === 0) return '';
  const st = (v) => String(Math.round(v * 10) / 10);
  if (n === 1) return `M${st(tocke[0][0])},${st(tocke[0][1])}`;
  const d = tocke.slice(1).map(([x, y], i) => (y - tocke[i][1]) / (x - tocke[i][0]));
  const m = tocke.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  });
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let pot = `M${st(tocke[0][0])},${st(tocke[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = tocke[i], [x1, y1] = tocke[i + 1], h = (x1 - x0) / 3;
    pot += `C${st(x0 + h)},${st(y0 + m[i] * h)} ${st(x1 - h)},${st(y1 - m[i + 1] * h)} ${st(x1)},${st(y1)}`;
  }
  return pot;
}

// Odhodki zadnjih n mesecev do vključno ym, od najstarejšega: [{ ym, value }].
export function mesecnaPoraba(transactions, ym, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const k = shiftMonth(ym, i - n + 1);
    return { ym: k, value: round2(monthTotals(transactions, k).expense) };
  });
}

// Graf Meseci: odhodki vseh mesecev od prvega vnosa do tega meseca, najmanj šest (avtor, 17. 12. 2026: "hočem
// vpogled vseh mesecev ... da lahko prosto slajdaš npr na začetek prejšnjega leta"). Prej je graf kazal šest mesecev
// do izbranega, zato so ob izbiri prejšnjega poznejši izginili. Izbrani mesec (ym) je v grafu vedno.
export function mesecniStolpci(transactions, currentYm, ym = currentYm) {
  let prvi = shiftMonth(currentYm, -5);
  if (ym < prvi) prvi = ym;
  for (const t of transactions) {
    const m = t.date?.slice(0, 7);
    if (m && m < prvi) prvi = m;
  }
  const zadnji = ym > currentYm ? ym : currentYm;
  const meseci = [];
  for (let m = prvi; m <= zadnji; m = shiftMonth(m, 1)) meseci.push({ ym: m, value: round2(monthTotals(transactions, m).expense) });
  return meseci;
}

// Koliko mesecev obdobja (meseci: ['2026-07', ...] od najstarejšega) šteje za povprečje v Poročilih: od prvega
// meseca s prihodkom ali odhodkom do konca obdobja. Prej je štel tudi prazne mesece pred začetkom uporabe.
export function mesecevZVnosi(transactions, meseci) {
  const zVnosi = new Set(transactions.filter((t) => t.type === 'income' || t.type === 'expense').map((t) => t.date.slice(0, 7)));
  const prvi = meseci.findIndex((ym) => zVnosi.has(ym));
  return prvi < 0 ? 0 : meseci.length - prvi;
}

// Denarni tok v Poročilih (avtor, 21. 10. 2026: prejšnji graf brez imen in zneskov "ni najbolj intuitiven").
// Začne pri vsoti prihodkov, vsak odhodek od največjega navzdol jo zmanjša za en korak (od, do), na koncu je,
// kar ostane. Več kot najvec + 1 kategorij: najmanjše gredo skupaj v Ostalo. min in max sta meji osi, ki
// vključuje nič, da se vidi tudi, koliko so odhodki presegli prihodke.
export function denarniTok(prihodki, odhodki, najvec = 6) {
  const prihodkiSkupaj = round2(prihodki.reduce((s, k) => s + Math.max(0, k.value), 0));
  const urejeni = odhodki.filter((k) => k.value > 0).sort((a, b) => b.value - a.value);
  if (!prihodkiSkupaj && !urejeni.length) return null;
  const ostali = urejeni.slice(najvec);
  const koraki = ostali.length > 1
    ? [...urejeni.slice(0, najvec), { id: 'ostalo-skupaj', label: T('Ostalo'), value: round2(ostali.reduce((s, k) => s + k.value, 0)), count: ostali.length }]
    : urejeni;
  let raven = prihodkiSkupaj;
  const tok = koraki.map((k) => {
    const od = raven;
    raven = round2(raven - k.value);
    return { ...k, od, do: raven };
  });
  return {
    prihodki: prihodkiSkupaj,
    odhodki: round2(urejeni.reduce((s, k) => s + k.value, 0)),
    ostane: raven,
    koraki: tok,
    min: Math.min(0, raven),
    max: prihodkiSkupaj,
  };
}

/* ---------- formatters ---------- */

// Zapis v jeziku aplikacije (jezik.js): slovensko "1.528 €", angleško "€1,528".
export function fmtEur(n, precise = false) {
  const v = Number.isFinite(n) ? n : 0;
  return oblikaStevila(precise
    ? { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);
}
export function fmtDate(iso) {
  if (!iso) return '';
  try { return oblikaDatuma({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)); } catch { return iso; }
}
export function fmtMonth(iso) {
  if (!iso) return '';
  return oblikaDatuma({ month: 'long', year: 'numeric' }).format(new Date(iso));
}
// Kratek datum brez leta: slovensko "20. 12.", angleško "20 Dec".
export function fmtDanMesec(iso) {
  if (trenutniJezik() !== 'en') return `${Number(iso.slice(8, 10))}. ${Number(iso.slice(5, 7))}.`;
  return oblikaDatuma({ day: 'numeric', month: 'short' }).format(new Date(`${iso.slice(0, 10)}T12:00:00`));
}
// Mesec v grafu poročil: slovensko "12.", angleško "Dec".
export function kratekMesec(ym) {
  if (trenutniJezik() !== 'en') return `${ym.slice(5, 7)}.`;
  return oblikaDatuma({ month: 'short' }).format(new Date(`${ym.slice(0, 7)}-15T12:00:00`));
}
// Dan po uri uporabnika. toISOString() da dan po UTC, zato je bil med polnočjo in 2.00 "danes" še včerajšnji datum.
export function isoDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function todayIso() { return isoDay(); }
export function yesterdayIso() { const d = new Date(); d.setDate(d.getDate() - 1); return isoDay(d); }
export function monthKey(iso) { return iso.slice(0, 7); }

/* ---------- selectors / derived ---------- */

export function accountBalance(state, accountId) {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  let bal = Number(acc.startingBalance) || 0;
  for (const t of state.transactions) {
    if (t.type === 'income' && t.accountId === accountId) bal += Number(t.amount) || 0;
    else if (t.type === 'expense' && t.accountId === accountId) bal -= Number(t.amount) || 0;
    else if (t.type === 'transfer') {
      if (t.accountId === accountId) bal -= Number(t.amount) || 0;
      if (t.transferToAccountId === accountId) bal += Number(t.amount) || 0;
    }
  }
  return bal;
}

// Trenutno stanje računa (avtor, 4. 11. 2026: "bolje bi bilo da bi to bilo trenutno stanje in od danes naprej
// odšteva stroške"). Uporabnik vpiše stanje danes; shrani se začetno stanje, ki skupaj z že vpisanimi vnosi
// da prav ta znesek. Vsak nov vnos ga od tu naprej spremeni. Račun, ki ga še ni, nima vnosov.
export function zacetnoZaStanje(state, accountId, trenutno) {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return round2(trenutno);
  return round2((Number(acc.startingBalance) || 0) + trenutno - accountBalance(state, accountId));
}

// Uskladitev s stanjem na banki (avtor, 4. 11. 2026: ko se čez mesec stanje ne ujema, ker si pozabil račun ali
// znesek zaokrožil, naj se razlika "nekako drugače označi"). Razlika postane vnos v svoji kategoriji Uskladitev:
// manjko kot odhodek, presežek kot prihodek. Šteje v porabo, ker je manjko večinoma denar, ki je res odšel.
// Brez imena trgovine, da se ne pojavi med pogostimi trgovinami pri vnosu.
export const USKLADITEV = { expense: 'uskladitev-odhodek', income: 'uskladitev-prihodek' };

export function uskladitevStanja(state, accountId, dejansko, datum) {
  const razlika = round2(dejansko - accountBalance(state, accountId));
  if (!razlika) return null;
  const type = razlika < 0 ? 'expense' : 'income';
  const id = USKLADITEV[type];
  const kategorija = state.categories.some((c) => c.id === id) ? null : { id, name: T('Uskladitev'), type, color: '#78716c', archived: false };
  const tx = {
    id: uid(), date: datum, type, amount: Math.abs(razlika), accountId, transferToAccountId: '',
    categoryId: id, payee: '', notes: T('Razlika ob uskladitvi s stanjem na banki'), tags: [],
  };
  return { razlika, tx, kategorija };
}

// Znesek stanja kot parseAmount, a dovoli nič in minus (prekoračen račun). Prazno je nič, neveljavno null.
export function parseStanje(text) {
  let t = String(text ?? '').replace(/[\s€]/g, '').replace(/^−/, '-');
  if (!t) return 0;
  const minus = t.startsWith('-');
  if (minus) t = t.slice(1);
  t = decimalnaPika(t);
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return (minus ? -1 : 1) * Number(t) || 0;
}

export function totalBalance(state) {
  return state.accounts
    .filter((a) => !a.archived && a.type !== 'loan' && a.type !== 'card')
    .reduce((sum, a) => sum + accountBalance(state, a.id), 0);
}

export function totalDebt(state) {
  return state.accounts
    .filter((a) => !a.archived && (a.type === 'loan' || a.type === 'card'))
    .reduce((sum, a) => sum + Math.abs(accountBalance(state, a.id)), 0);
}

export function txInRange(state, fromIso, toIso) {
  return state.transactions.filter((t) => t.date >= fromIso && t.date <= toIso);
}

export function sumByType(transactions, type) {
  return transactions
    .filter((t) => t.type === type)
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
}

export function sumByCategory(transactions, type) {
  const m = new Map();
  for (const t of transactions) {
    if (t.type !== type) continue;
    const key = t.categoryId || 'unkat';
    m.set(key, (m.get(key) || 0) + (Number(t.amount) || 0));
  }
  return m;
}

export function monthRange(yyyymm) {
  const [y, m] = yyyymm.split('-').map(Number);
  const from = `${yyyymm}-01`;
  const last = new Date(y, m, 0).getDate();
  const to = `${yyyymm}-${String(last).padStart(2, '0')}`;
  return { from, to };
}

export function lastNMonths(n, anchor = todayIso()) {
  const out = [];
  const d = new Date(anchor);
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

/* ---------- ikone kategorij (ikone.jsx) ---------- */

// Prvo pravilo, ki se ujema z imenom, določi ikono, zato so ožja imena pred širšimi ("Elektronika" pred
// "elektrika", "Računalnik" pred "Računi"). Prihodki imajo svoja pravila ("Najemnina" kot prihodek je
// ključ, kot odhodek pa dom). Preizkus v store.test.js.
const PRIHODKI = [
  [['plač', 'honorar', 's.p.', 'regres', 'bonus', 'služb', 'salary', 'wage', 'payroll', 'freelance', 'self-employed'], 'aktovka'],
  [['dividend', 'obrest', 'kupon', 'interest'], 'kovanci'],
  [['najem', 'rent'], 'kljuc'],
  [['žepnin', 'gotovin', 'pocket money', 'cash'], 'denarnica'],
  [['other income'], 'prihodek'],
];
const ODHODKI = [
  [['usklad', 'adjustment'], 'tehtnica'],
  [['parkir', 'parking'], 'parking'],
  [['gorivo', 'bencin', 'dizel', 'polnjen', 'fuel', 'petrol', 'diesel', 'charging'], 'gorivo'],
  [['javni prevoz', 'avtobus', 'vlak', 'taksi', 'urbana', 'public transport', 'bus', 'train', 'taxi'], 'avtobus'],
  [['restavr', 'gostiln', 'kosil', 'malic', 'večerj', 'dostav', 'pizz', 'restaurant', 'eating out', 'takeaway', 'delivery', 'lunch', 'dinner'], 'pribor'],
  [['kav', 'coffee', 'cafe', 'café'], 'skodelica'],
  [['pijač', 'pijac', 'pivo', 'vino', 'alkohol', 'koktajl', 'drinks', 'beer', 'wine', 'cocktail'], 'kozarec'],
  [['elektronik', 'računalnik', 'tehnik', 'electronics', 'computer', 'gadget'], 'prenosnik'],
  [['elektr', 'energij', 'ogrev', 'plin', 'electric', 'energy', 'heating'], 'strela'],
  [['voda', 'vodovod', 'vodarin', 'water'], 'kapljica'],
  [['stanovan', 'najem', 'dom', 'komunal', 'pohištv', 'housing', 'home', 'rent', 'mortgage', 'utilities', 'furniture'], 'dom'],
  [['hrana', 'gospodinj', 'živil', 'trgovin', 'market', 'grocer', 'household', 'food'], 'kosarica'],
  [['promet', 'avto', 'prevoz', 'cestnin', 'vinjet', 'transport', 'vehicle', 'toll'], 'avto'],
  [['telefon', 'mobi', 'phone'], 'telefon'],
  [['internet', 'wifi'], 'wifi'],
  [['račun', 'položnic', 'bill'], 'racun'],
  [['naročnin', 'pretakan', 'streaming', 'subscription'], 'ponavljanje'],
  [['lekarn', 'zdravil', 'vitamin', 'pharmacy', 'medicine'], 'tableta'],
  [['zdrav', 'health', 'medical', 'doctor'], 'kriz'],
  [['zavarovan', 'insurance'], 'scit'],
  [['šport', 'fitnes', 'telovadb', 'rekreacij', 'vadb', 'sport', 'gym', 'fitness', 'workout'], 'utez'],
  [['potovan', 'dopust', 'počitnic', 'letal', 'hotel', 'travel', 'holiday', 'vacation', 'flight'], 'letalo'],
  [['prosti', 'zabav', 'hobi', 'kino', 'koncert', 'igre', 'leisure', 'entertainment', 'hobby', 'hobbies', 'cinema', 'concert', 'games'], 'vstopnica'],
  [['oblačil', 'obutev', 'obleke', 'čevlj', 'cloth', 'shoe', 'apparel'], 'majica'],
  [['izobraž', 'šol', 'tečaj', 'študij', 'vrtec', 'educat', 'school', 'course', 'tuition', 'study', 'kindergarten'], 'kapa'],
  [['knjig', 'book'], 'knjiga'],
  [['frizer', 'lepot', 'kozmetik', 'hairdress', 'barber', 'beauty', 'cosmetic'], 'skarje'],
  [['žival', 'ljubljenč', 'pes', 'mačk', 'veterin', 'pets', 'dog'], 'tacka'],
  [['daril', 'rojstn', 'gift', 'birthday'], 'darilo'],
  [['dobrodel', 'donacij', 'humanitar', 'charity', 'donation'], 'srce'],
  [['davk', 'prispev', 'tax', 'contribution'], 'ustanova'],
  [['naložb', 'varčev', 'invest', 'saving'], 'rast'],
  [['drugo', 'ostalo', 'razno', 'other', 'misc'], 'drugo'],
];

export function ikonaKategorije(category, type = category?.type) {
  const ime = String(category?.name ?? '').toLocaleLowerCase('sl-SI');
  if (!ime) return null;
  for (const [besede, ikona] of type === 'income' ? [...PRIHODKI, ...ODHODKI] : ODHODKI) {
    if (besede.some((b) => ime.includes(b))) return ikona;
  }
  return type === 'income' ? 'prihodek' : null;
}

/* ---------- nasveti v aplikaciji (prototip, avtor 17. 12. 2026) ---------- */

// Korak 1: koliko dni že vpisuješ (od prvega pravega vnosa do danes, oba dneva štejeta).
export function dniOpazovanja(transactions, danes) {
  const pravi = transactions.filter((t) => !t.demo).map((t) => t.date).sort();
  if (!pravi.length) return null;
  return Math.round((Date.parse(`${danes}T00:00:00Z`) - Date.parse(`${pravi[0]}T00:00:00Z`)) / 86_400_000) + 1;
}

// Korak 6: aktivni redni stroški, preračunani na mesec (tedensko 52/12, letno /12) in na leto.
export function redniStroskiNaMesec(recurring) {
  const faktor = { monthly: 1, weekly: 52 / 12, yearly: 1 / 12 };
  const postavke = (recurring ?? [])
    .filter((r) => r.active && r.type === 'expense')
    .map((r) => ({ id: r.id, ime: r.name, nm: (Number(r.amount) || 0) * (faktor[r.frequency] ?? 1) }))
    .sort((a, b) => b.nm - a.nm);
  const vsota = postavke.reduce((s, p) => s + p.nm, 0);
  return { postavke: postavke.map((p) => ({ id: p.id, ime: p.ime, naMesec: round2(p.nm) })), naMesec: round2(vsota), naLeto: round2(vsota * 12) };
}

// Korak 2: razdelitev zneska na potrebe, želje in varčevanje.
export const razdelitev503020 = (znesek) => ({ potrebe: round2(znesek * 0.5), zelje: round2(znesek * 0.3), varcevanje: round2(znesek * 0.2) });

// Korak 4: sklad za nujne primere je 3 do 6 mesečnih stroškov. Stroški so povprečje zadnjih treh polnih mesecev z
// odhodki, brez naložb in varčevanja (to ni poraba) in brez tekočega meseca, ki še ni končan.
export function skladZaNujnePrimere(state, danes) {
  const nalozbe = new Set(state.categories.filter((c) => ikonaKategorije(c, 'expense') === 'rast').map((c) => c.id));
  const ym = danes.slice(0, 7);
  const meseci = [1, 2, 3].map((i) => shiftMonth(ym, -i));
  const zneski = meseci
    .map((m) => state.transactions.filter((t) => t.type === 'expense' && t.date.slice(0, 7) === m && !nalozbe.has(t.categoryId))
      .reduce((s, t) => s + (Number(t.amount) || 0), 0))
    .filter((v) => v > 0);
  if (!zneski.length) return null;
  const povprecje = round2(zneski.reduce((a, b) => a + b, 0) / zneski.length);
  return { povprecje, od: round2(povprecje * 3), do: round2(povprecje * 6) };
}

// Korak 8: koliko je treba na mesec, da je cilj dosežen do roka. Brez roka, po roku ali pri doseženem cilju null.
export function mesecnoZaCilj(goal, danes) {
  const manjka = (Number(goal.targetAmount) || 0) - (Number(goal.currentAmount) || 0);
  if (!goal.deadline || manjka <= 0 || goal.deadline <= danes) return null;
  const [y1, m1, d1] = danes.split('-').map(Number);
  const [y2, m2, d2] = goal.deadline.split('-').map(Number);
  const meseci = Math.max(1, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
  return round2(manjka / meseci);
}

// Prototip z nasveti (avtor, 17. 12. 2026: "če želiš nasvet izvesti te s klikom nanje nesejo v ta del aplikacije kjer
// to tudi lahko izvedeš"): kaj odpre gumb pri koraku. pogled je stran aplikacije, namen pa obrazec, ki se na njej odpre
// z že izpolnjenimi polji (vnos, racun, cilj, prenos, meja). zdaj je stran, na kateri si; korak, ki samo odpre stran,
// na njej ne ponudi ničesar.
export function akcijaNasveta(korak, state, danes, zdaj = '') {
  const racuni = state.accounts.filter((a) => !a.archived);
  const jeSklad = (ime) => /sklad|nujn|emergency/i.test(ime ?? '');
  const stran = (pogled, gumb) => (pogled === zdaj ? null : { gumb, pogled });
  const ym = danes.slice(0, 7);
  switch (korak) {
    case 1: return { gumb: T('Vnesi strošek'), namen: { vrsta: 'vnos' } };
    case 2: {
      if (zdaj !== 'proracun') return { gumb: T('Odpri Proračun'), pogled: 'proracun' };
      const zMejo = new Set(state.budgets.map((b) => b.categoryId));
      const poraba = {};
      for (const t of state.transactions) {
        if (t.type === 'expense' && t.date.slice(0, 7) === ym) poraba[t.categoryId] = (poraba[t.categoryId] ?? 0) + (Number(t.amount) || 0);
      }
      const kat = state.categories
        .filter((c) => c.type === 'expense' && !c.archived && !zMejo.has(c.id))
        .sort((a, b) => (poraba[b.id] ?? 0) - (poraba[a.id] ?? 0))[0];
      return kat ? { gumb: T('Nastavi mejo: {ime}', { ime: kat.name }), pogled: 'proracun', namen: { vrsta: 'meja', predloga: { categoryId: kat.id } } } : null;
    }
    case 3: {
      const varcevalni = racuni.filter((a) => a.type === 'savings');
      const na = varcevalni.find((a) => !jeSklad(a.name)) ?? varcevalni[0];
      if (!na) return { gumb: T('Odpri varčevalni račun'), pogled: 'racuni', namen: { vrsta: 'racun', predloga: { name: T('Varčevanje'), type: 'savings' } } };
      const naVarcevanje = new Set(varcevalni.map((a) => a.id));
      if ((state.recurring ?? []).some((r) => r.active && r.type === 'transfer' && naVarcevanje.has(r.transferToAccountId))) return stran('ponavljajoce', T('Odpri Redne stroške'));
      const iz = racuni.find((a) => a.type === 'checking') ?? racuni.find((a) => a.id !== na.id);
      const prihodki = monthTotals(state.transactions, ym).income || monthTotals(state.transactions, shiftMonth(ym, -1)).income;
      return {
        gumb: T('Nastavi redni prenos'), pogled: 'ponavljajoce',
        namen: { vrsta: 'pravilo', predloga: { name: T('Najprej sebi'), type: 'transfer', amount: prihodki ? String(round2(prihodki * 0.1)) : '', accountId: iz?.id ?? '', transferToAccountId: na.id, frequency: 'monthly', nextDate: danPoPlaci(state.transactions, danes), nacin: 'opomnik' } },
      };
    }
    case 4: {
      const sklad = racuni.find((a) => jeSklad(a.name));
      if (!sklad) return { gumb: T('Odpri račun za sklad'), pogled: 'racuni', namen: { vrsta: 'racun', predloga: { name: T('Sklad za nujne primere'), type: 'savings' } } };
      if (!(state.goals ?? []).some((g) => jeSklad(g.name))) {
        return { gumb: T('Dodaj cilj za sklad'), pogled: 'cilji', namen: { vrsta: 'cilj', predloga: { name: T('Sklad za nujne primere'), targetAmount: '1000', accountId: sklad.id } } };
      }
      return stran('cilji', T('Odpri Cilje'));
    }
    case 5: return { gumb: T('Vpiši dolg'), pogled: 'racuni', namen: { vrsta: 'racun', predloga: { type: 'loan', notes: T('Obrestna mera: ') } } };
    case 6: return stran('ponavljajoce', T('Odpri Redne stroške'));
    case 7: return { gumb: T('Zapiši željo'), pogled: 'zelje', namen: { vrsta: 'zelja' } };
    case 8: return { gumb: T('Dodaj cilj'), pogled: 'cilji', namen: { vrsta: 'cilj', predloga: {} } };
    case 9: return stran('analiza', T('Odpri Analizo'));
    case 10: return { gumb: T('Zapiši cilj naložbe'), pogled: 'cilji', namen: { vrsta: 'cilj', predloga: { notes: T('Za kaj vlagam in koliko let denarja ne bom potreboval: ') } } };
    default: return null;
  }
}

// Kdaj je korak izveden (avtor, 17. 12. 2026: "odstrani se samo ko ga končaš ali pa zapreš nasvete"): ko shraniš
// obrazec, ki ga je odprl nasvet, z dejanjem iz "Naredi zdaj". Koraki, ki trajajo (1 opazovanje, 2 proračun,
// 6 naročnine, 9 tedenski pregled), se končajo z oznako Opravljeno v Vpogledih.
const KONCA_NASVET = {
  3: (a) => a.type === 'recurring/add' && a.rule?.type === 'transfer',
  4: (a) => a.type === 'account/add',
  5: (a) => a.type === 'account/add',
  7: (a) => a.type === 'zelja/add',
  8: (a) => a.type === 'goal/add',
  10: (a) => a.type === 'goal/add',
};
export const koncaNasvet = (korak, action) => Boolean(KONCA_NASVET[korak]?.(action));

// Seznam želja (korak 7, pravilo 48 ur; avtor, 17. 12. 2026: "seznam želja lahko dodaš"). Želja čaka 48 ur od
// zapisa, potem se odločiš: kupljeno ali ne potrebujem. Opuščene z ceno so prihranek.
export const ZELJA_UR = 48;
export function stanjeZelje(zelja, zdajMs) {
  const minilo = (zdajMs - Date.parse(zelja.dodano)) / 3600000;
  return { preostaloUr: Math.min(ZELJA_UR, Math.max(0, Math.ceil(ZELJA_UR - minilo))), lahko: minilo >= ZELJA_UR };
}
export function prihranjenoZZeljami(zelje) {
  return round2((zelje ?? []).filter((z) => z.stanje === 'opusceno').reduce((s, z) => s + (Number(z.znesek) || 0), 0));
}
