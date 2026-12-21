// Preizkusi angleške različice (avtor, 21. 12. 2026). Vsako besedilo iz kode ima prevod, v slovarju ni odvečnih,
// oznake {ime} in <b> se ujemajo, v JSX ni neprevedenega besedila. Poženi: npm test

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import { EN } from './besedila-en.js';
import { T, jezikovnaOznaka, mnozina, nastaviJezik, odstotek, trenutniJezik, zacetniJezik, zaporedna } from './jezik.js';
import { NASVETI, NASVETI_EN, nasveti } from './nasveti.js';

const mapa = path.dirname(fileURLToPath(import.meta.url));
const datoteke = [...fs.readdirSync(mapa), ...fs.readdirSync(path.join(mapa, 'views')).map((f) => `views/${f}`)]
  .filter((f) => /\.jsx?$/.test(f) && !/\.test\.js$/.test(f) && f !== 'besedila-en.js');
const kode = Object.fromEntries(datoteke.map((f) => [f, fs.readFileSync(path.join(mapa, f), 'utf8')]));
const drevesa = Object.fromEntries(datoteke.map((f) => [f, parse(kode[f], { sourceType: 'module', plugins: ['jsx'] })]));

const PRESKOCI = new Set(['loc', 'start', 'end', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments']);
function sprehod(v, obisk, stars = null) {
  if (!v || typeof v.type !== 'string') return;
  obisk(v, stars);
  for (const k of Object.keys(v)) {
    if (PRESKOCI.has(k)) continue;
    const x = v[k];
    if (Array.isArray(x)) x.forEach((y) => sprehod(y, obisk, v));
    else if (x && typeof x.type === 'string') sprehod(x, obisk, v);
  }
}

// Ključi iz klicev T('...') in zaPrevod('...'); klici z drugačnim argumentom posebej.
const kljuci = new Set();
const drugi = [];
for (const [f, drevo] of Object.entries(drevesa)) {
  sprehod(drevo, (n) => {
    if (n.type !== 'CallExpression' || n.callee.type !== 'Identifier' || !['T', 'zaPrevod'].includes(n.callee.name)) return;
    const a = n.arguments[0];
    if (a?.type === 'StringLiteral') kljuci.add(a.value);
    else drugi.push({ kje: `${f}:${n.loc.start.line}`, koda: kode[f].slice(a.start, a.end) });
  });
}
const oznake = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const krepko = (s) => (s.match(/<b>/g) ?? []).length;

test('vsako besedilo iz kode ima angleški prevod', () => {
  assert.ok(kljuci.size > 400, `najdenih le ${kljuci.size} ključev`);
  assert.deepEqual([...kljuci].filter((k) => !Object.hasOwn(EN, k)), []);
});

test('v angleškem slovarju ni besedil, ki jih koda ne uporablja', () => {
  assert.deepEqual(Object.keys(EN).filter((k) => !kljuci.has(k)), []);
});

test('prevod ima iste oznake {ime}, enako odebeljenih delov in stolpci zneskov ostanejo (EUR)', () => {
  for (const [sl, en] of Object.entries(EN)) {
    assert.equal(typeof en, 'string', sl);
    assert.ok(en.trim(), `prazen prevod: ${sl}`);
    assert.deepEqual(oznake(en), oznake(sl), sl);
    assert.equal(krepko(en), krepko(sl), sl);
    if (sl.includes('(EUR)')) assert.ok(en.includes('(EUR)'), `excel.js prepozna znesek po (EUR): ${sl}`);
    assert.equal(en.startsWith(' '), sl.startsWith(' '), `presledek na začetku: ${sl}`);
  }
});

test('T brez besedila samo za oznake, ki so označene z zaPrevod', () => {
  for (const { kje, koda } of drugi) assert.match(koda, /\.(label|naslov|opis)\b|^OPOMBA$|^ACCOUNT_TYPE_LABEL\[type\]$/, kje);
});

// Besedilo, ki ga uporabnik vidi, mora iti skozi T(). Dovoljeno je le ime blagovne znamke.
const ATRIBUTI = new Set(['title', 'aria-label', 'placeholder', 'label', 'subtitle', 'description', 'hint', 'naslov', 'alt', 'centerLabel', 'oznaka']);
const DOVOLJENO = new Set(['Engineering Investor']);
test('v JSX ni neprevedenega besedila', () => {
  const najdeno = [];
  for (const [f, drevo] of Object.entries(drevesa)) {
    sprehod(drevo, (n, stars) => {
      if (n.type === 'JSXText') {
        const t = n.value.replace(/\s+/g, ' ').trim();
        if (/\p{L}/u.test(t) && !DOVOLJENO.has(t)) najdeno.push(`${f}:${n.loc.start.line} ${t}`);
      }
      if (n.type === 'StringLiteral' && stars?.type === 'JSXAttribute' && ATRIBUTI.has(stars.name.name) && /\p{L}/u.test(n.value)) {
        najdeno.push(`${f}:${n.loc.start.line} ${stars.name.name}="${n.value}"`);
      }
    });
  }
  assert.deepEqual(najdeno, []);
});

test('brez dolgih pomišljajev v prevodih in nasvetih', () => {
  const vse = [...Object.values(EN), JSON.stringify(NASVETI_EN), JSON.stringify(NASVETI)];
  for (const s of vse) assert.ok(!s.includes('\u2014'), s.slice(0, 80));
});

test('angleški nasveti imajo enako zgradbo kot slovenski', () => {
  assert.equal(NASVETI_EN.length, NASVETI.length);
  NASVETI.forEach((sl, i) => {
    const en = NASVETI_EN[i];
    assert.equal(en.pogled, sl.pogled, `korak ${i + 1}`);
    assert.equal(Boolean(en.gumb), Boolean(sl.gumb), `korak ${i + 1}`);
    assert.ok(en.naslov && en.naredi, `korak ${i + 1}`);
    assert.deepEqual(en.vsebina.map((d) => (Array.isArray(d) ? d.length : 'odstavek')), sl.vsebina.map((d) => (Array.isArray(d) ? d.length : 'odstavek')), `korak ${i + 1}`);
  });
});

test('nov uporabnik dobi angleščino, obstoječi ostane pri slovenščini, izbira velja pred vsem', () => {
  assert.equal(zacetniJezik(null, false), 'en');
  assert.equal(zacetniJezik(null, true), 'sl');
  assert.equal(zacetniJezik('en', true), 'en');
  assert.equal(zacetniJezik('sl', false), 'sl');
  assert.equal(zacetniJezik('de', true), 'sl', 'neznana izbira se ne upošteva');
});

test('množina: slovenska ednina, dvojina in množina, angleška ednina in množina', () => {
  const sl = ['{n} dan', '{n} dneva', '{n} dnevi', '{n} dni'];
  const en = ['{n} day', '{n} days'];
  try {
    nastaviJezik('sl');
    assert.deepEqual([0, 1, 2, 3, 4, 5, 11, 21, 101, 102, 104, 111].map((n) => mnozina(n, sl, en)),
      ['0 dni', '1 dan', '2 dneva', '3 dnevi', '4 dnevi', '5 dni', '11 dni', '21 dni', '101 dan', '102 dneva', '104 dnevi', '111 dni']);
    nastaviJezik('en');
    assert.deepEqual([0, 1, 2, 21].map((n) => mnozina(n, sl, en)), ['0 days', '1 day', '2 days', '21 days']);
  } finally {
    nastaviJezik('sl');
  }
});

test('T prevede in vstavi vrednosti; brez prevoda ostane slovensko', () => {
  try {
    nastaviJezik('en');
    assert.equal(trenutniJezik(), 'en');
    assert.equal(T('Pregled'), 'Overview');
    assert.equal(T('Do {dan}. dne', { dan: 5 }), 'Up to day 5');
    assert.equal(T('Ni v slovarju {x}', { x: 1 }), 'Ni v slovarju 1');
    assert.equal(T('Napaka pri uvozu: {napaka}', { napaka: '{n} ostane' }), 'Import failed: {n} ostane', 'vrednost se ne prevaja znova');
    assert.equal(odstotek(29), '29%');
    assert.equal(zaporedna(5), '5', 'dan na osi grafa brez pike');
    assert.equal(jezikovnaOznaka(), 'en-GB');
    assert.equal(nasveti(), NASVETI_EN);
    nastaviJezik('sl');
    assert.equal(T('Pregled'), 'Pregled');
    assert.equal(T('Do {dan}. dne', { dan: 5 }), 'Do 5. dne');
    assert.equal(odstotek(29), '29 %');
    assert.equal(zaporedna(5), '5.');
    assert.equal(jezikovnaOznaka(), 'sl-SI');
    assert.equal(nasveti(), NASVETI);
  } finally {
    nastaviJezik('sl');
  }
});
