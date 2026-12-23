// Delovanje aplikacije Sledilnik financ brez povezave (18. 10. 2026).
//
// Podatki so v brskalniku telefona in jih ta datoteka ne prenaša nikamor. Shrani samo stran aplikacije in
// njene datoteke, da se aplikacija odpre tudi brez interneta.
// - Stran: najprej omrežje, da se popravki pokažejo takoj; brez povezave shranjena kopija.
// - Datoteke /_astro/ imajo v imenu zgoščeno oznako in se ne spreminjajo: najprej shranjena kopija.
// Ob novi različici aplikacije se številka v CACHE poveča in stare kopije se izbrišejo.

const CACHE = 'sledilnik-24';
const OBMOCJE = '/aplikacija/';
const STALNE = [OBMOCJE, `${OBMOCJE}manifest.webmanifest`, `${OBMOCJE}manifest-en.webmanifest`, `${OBMOCJE}ikona-v2-192.png`, `${OBMOCJE}ikona-v2-512.png`];

// Ob namestitvi shranimo stran in vse datoteke, ki jih stran naloži, da aplikacija deluje brez povezave
// že po prvem odprtju, ne šele po drugem.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shramba = await caches.open(CACHE);
    await shramba.addAll(STALNE);
    const html = await (await fetch(OBMOCJE, { cache: 'no-store' })).text();
    // Datoteke so v src, href ali v atributih otoka React (component-url, renderer-url).
    const datoteke = [...new Set([...html.matchAll(/["'(](\/_astro\/[^"')\s]+)/g)].map((m) => m[1]))];
    await shramba.addAll(datoteke);
    await shraniPovezane(shramba, datoteke);
    await self.skipWaiting();
  })());
});

// Datoteke, ki jih naložijo druge datoteke. Aplikacija je za geslom in se naloži šele po vpisu (23. 12. 2026), zato je
// v strani ni; brez tega bi po posodobitvi brez povezave ostala samo vrata. Manjkajoča datoteka namestitve ne ustavi.
async function shraniPovezane(shramba, zacetne) {
  const videne = new Set(zacetne);
  let vrsta = [...zacetne];
  while (vrsta.length) {
    const nove = new Set();
    for (const pot of vrsta) {
      if (!pot.endsWith('.js')) continue;
      const koda = await (await shramba.match(pot))?.text();
      for (const [, ime] of (koda ?? '').matchAll(/["'`](?:\.\/|\/?_astro\/)([\w.-]+\.(?:js|css))["'`]/g)) {
        const povezana = `/_astro/${ime}`;
        if (!videne.has(povezana)) { videne.add(povezana); nove.add(povezana); }
      }
    }
    vrsta = [...nove];
    await Promise.all(vrsta.map((pot) => shramba.add(pot).catch(() => {})));
  }
}

// Stran po prvem odprtju sporoči vse datoteke /_astro/, ki jih je naložila, tudi tiste, ki jih React
// naloži sproti in jih v strani ni. Brez tega bi aplikacija brez povezave delovala šele po drugem odprtju.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'shrani' || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.filter((u) => new URL(u, self.location.origin).pathname.startsWith('/_astro/'));
  event.waitUntil(caches.open(CACHE).then(async (shramba) => {
    for (const u of urls) if (!(await shramba.match(u))) await shramba.add(u).catch(() => {});
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const ime of await caches.keys()) if (ime !== CACHE) await caches.delete(ime);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const zahteva = event.request;
  const url = new URL(zahteva.url);
  if (zahteva.method !== 'GET' || url.origin !== self.location.origin) return;

  if (zahteva.mode === 'navigate' && url.pathname.startsWith(OBMOCJE)) {
    // Kot stran aplikacije se shrani samo /aplikacija/; druge strani v območju (navodila za preizkus) imajo svojo
    // kopijo. Prej se je vsaka shranila kot stran aplikacije (14. 12. 2026, preizkus v store.test.js).
    const kljuc = url.pathname === OBMOCJE ? OBMOCJE : url.pathname;
    event.respondWith((async () => {
      try {
        const odgovor = await fetch(zahteva);
        if (odgovor.ok) (await caches.open(CACHE)).put(kljuc, odgovor.clone());
        return odgovor;
      } catch {
        return (await caches.match(kljuc)) ?? Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith(OBMOCJE)) {
    event.respondWith((async () => {
      // ignoreVary: datoteka je ista ne glede na glave zahteve; s strežnikom, ki pošlje Vary: Origin, je sicer ne najde.
      const shranjeno = await caches.match(zahteva, { ignoreVary: true });
      if (shranjeno) return shranjeno;
      const odgovor = await fetch(zahteva);
      if (odgovor.ok) (await caches.open(CACHE)).put(zahteva, odgovor.clone());
      return odgovor;
    })());
  }
});
