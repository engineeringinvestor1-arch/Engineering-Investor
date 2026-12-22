import assert from 'node:assert/strict';
import test from 'node:test';
import { napakeStrani, razlicica, tuje } from './objavi.mjs';

const VREDU = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self'; object-src 'none'"><meta name="robots" content="noindex, nofollow"><astro-island component-url="/_astro/Davki.abc.js">`;

test('objava sme spremeniti samo datoteke izdelka', () => {
  assert.deepEqual(tuje(['src/components/davki/davki.css', 'public/davki/tecaji.json', 'package.json', 'astro.config.mjs']), []);
  assert.deepEqual(tuje(['src/components/sledilnik/ui.jsx', 'package-lock.json', 'src/pages/index.astro']), ['src/components/sledilnik/ui.jsx', 'package-lock.json', 'src/pages/index.astro']);
});

test('stran mora ostati skrita in zaprta za druge strežnike', () => {
  assert.deepEqual(napakeStrani(VREDU, '<loc>https://engineering-investor.com/koledar/</loc>'), []);
  assert.deepEqual(napakeStrani(VREDU.replaceAll("'", '&#39;'), ''), []);
  assert.equal(napakeStrani('<html></html>', '<loc>https://engineering-investor.com/davki/</loc>').length, 3);
  assert.equal(napakeStrani(VREDU.replace("connect-src 'self'", 'connect-src *'), '').length, 1);
});

test('različica strani je ime zgrajene datoteke', () => {
  assert.equal(razlicica(VREDU), '/_astro/Davki.abc.js');
  assert.equal(razlicica(''), null);
});
