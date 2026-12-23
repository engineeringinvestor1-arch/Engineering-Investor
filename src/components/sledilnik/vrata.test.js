import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zakleni } from './navodila.js';
import { jeOdklenjeno, KLJUC_GESLA, KLJUC_NAVODIL, poskusiGeslo, poskusiShranjena, shranjenaGesla } from './vrata.js';

// Avtor, 23. 12. 2026: "da, zakleni tudi aplikacijo Sledilnik financ". Gesla v preizkusih so izmišljena.
const beri = (pot) => readFileSync(new URL(pot, import.meta.url), 'utf8');
const novaShramba = (zacetek = {}) => {
  const m = new Map(Object.entries(zacetek));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), vse: () => Object.fromEntries(m) };
};
const VNOSI = '{"transactions":[{"id":"a"}]}';

test('vrata: pravo geslo se zapomni, napačno ne, vnosi ostanejo nedotaknjeni', async () => {
  const kljucavnica = await zakleni('x', 'primer1');
  const s = novaShramba({ 'ei-tracker-v1': VNOSI });
  assert.equal(await poskusiGeslo(s, kljucavnica, 'primer2'), false);
  assert.equal(jeOdklenjeno(s, kljucavnica), false);
  assert.deepEqual(s.vse(), { 'ei-tracker-v1': VNOSI }, 'napačno geslo ne zapiše ničesar');
  assert.equal(await poskusiGeslo(s, kljucavnica, ' Primer1 '), true);
  assert.equal(jeOdklenjeno(s, kljucavnica), true);
  assert.equal(s.getItem('ei-tracker-v1'), VNOSI);
});

test('vrata: po menjavi gesla staro ne velja več, koda iz navodil velja brez vprašanja', async () => {
  const stara = await zakleni('x', 'primer1');
  const nova = await zakleni('x', 'primer2');
  const s = novaShramba({ 'ei-tracker-v1': VNOSI });
  await poskusiGeslo(s, stara, 'primer1');
  assert.equal(jeOdklenjeno(s, nova), false, 'druga ključavnica');
  assert.equal(await poskusiShranjena(s, nova), false);
  assert.deepEqual(s.vse(), { 'ei-tracker-v1': VNOSI }, 'neveljavno geslo se pozabi, vnosi ostanejo');
  s.setItem(KLJUC_NAVODIL, 'PRIMER2');
  assert.deepEqual(shranjenaGesla(s), ['PRIMER2']);
  assert.equal(await poskusiShranjena(s, nova), true);
  assert.equal(jeOdklenjeno(s, nova), true);
});

test('vrata: pokvarjen zapis ali zaprta shramba ne podre aplikacije', async () => {
  const kljucavnica = await zakleni('x', 'primer1');
  assert.equal(jeOdklenjeno(novaShramba({ [KLJUC_GESLA]: '{pokvarjeno' }), kljucavnica), false);
  assert.equal(jeOdklenjeno(novaShramba({ [KLJUC_GESLA]: 'null' }), kljucavnica), false);
  const zaprta = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } };
  assert.equal(await poskusiGeslo(zaprta, kljucavnica, 'primer1'), true, 'v zasebnem oknu velja do zaprtja');
});

test('vrata: obe strani aplikacije sta za geslom, geslo ni zapisano v kodi', () => {
  for (const stran of ['index', 'prototip']) {
    const koda = beri(`../../pages/aplikacija/${stran}.astro`);
    assert.ok(koda.includes('<Vrata client:only="react"'), stran);
    assert.ok(!koda.includes('MoneyTracker'), `${stran} ne naloži aplikacije mimo vrat`);
  }
  assert.deepEqual(Object.keys(JSON.parse(beri('./vrata.json'))), ['iteracije', 'sol', 'iv', 'podatki']);
});

test('service worker: ob namestitvi shrani tudi del aplikacije za geslom', async () => {
  // Brez tega bi po posodobitvi brez povezave ostala samo vrata, ker aplikacije v strani ni več.
  const { runInNewContext } = await import('node:vm');
  const strani = {
    '/aplikacija/': '<script src="/_astro/Vrata.a.js"></script><link href="/_astro/slog.a.css">',
    '/_astro/Vrata.a.js': 'const d=["_astro/MoneyTracker.b.js","_astro/drugo.b.css","_astro/manjka.b.js"];import{r}from"./react.c.js";import("./MoneyTracker.b.js")',
    '/_astro/MoneyTracker.b.js': 'import"./Vrata.a.js";import"./react.c.js";const x=()=>import(`./graf.d.js`)',
    '/_astro/react.c.js': '', '/_astro/graf.d.js': '', '/_astro/drugo.b.css': '', '/_astro/slog.a.css': '',
  };
  const shranjeno = new Map();
  const prenesi = async (pot) => new Response(strani[pot] ?? '', { status: pot in strani || !pot.startsWith('/_astro/') ? 200 : 404 });
  const shramba = {
    put: async (pot, odgovor) => { shranjeno.set(pot, odgovor); },
    match: async (pot) => shranjeno.get(pot)?.clone(),
    add: async (pot) => { const o = await prenesi(pot); if (!o.ok) throw new TypeError(pot); shranjeno.set(pot, o); },
    addAll: async (poti) => { for (const pot of poti) await shramba.add(pot); },
  };
  const poslusalci = {};
  runInNewContext(beri('../../../public/aplikacija/sw.js'), {
    self: { addEventListener: (v, fn) => { poslusalci[v] = fn; }, location: { origin: 'https://primer.si' }, skipWaiting: async () => {} },
    // Kot strežnik z Vary: Origin: brez ignoreVary shranjene datoteke ne najde.
    caches: { open: async () => shramba, match: async (z, m) => (m?.ignoreVary ? shranjeno.get(new URL(z.url).pathname)?.clone() : undefined) },
    fetch: async (zahteva) => prenesi(typeof zahteva === 'string' ? zahteva : new URL(zahteva.url).pathname),
    Request: class { constructor(pot) { this.url = new URL(pot, 'https://primer.si').href; } },
    Response, URL,
  });
  let konec;
  poslusalci.install({ waitUntil: (p) => { konec = p; } });
  await konec;
  for (const pot of Object.keys(strani).filter((p) => p.startsWith('/_astro/'))) assert.ok(shranjeno.has(pot), pot);
  assert.ok(!shranjeno.has('/_astro/manjka.b.js'), 'manjkajoča datoteka namestitve ne ustavi');

  let odgovor;
  strani['/_astro/MoneyTracker.b.js'] = undefined; // omrežje je ne da več
  poslusalci.fetch({ request: { method: 'GET', url: 'https://primer.si/_astro/MoneyTracker.b.js', mode: 'cors' }, respondWith: (p) => { odgovor = p; } });
  assert.ok((await (await odgovor).text()).includes('graf.d.js'), 'brez povezave pride iz shranjene kopije');
});
