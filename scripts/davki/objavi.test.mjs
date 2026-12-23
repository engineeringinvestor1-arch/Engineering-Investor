import assert from 'node:assert/strict';
import test from 'node:test';
import { izidObjave, napakeStrani, razlicica, tuje } from './objavi.mjs';

const VREDU = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self'; object-src 'none'"><meta name="robots" content="noindex, nofollow"><astro-island component-url="/_astro/Vrata.abc.js">`;

test('objava sme spremeniti samo datoteke izdelka', () => {
  assert.deepEqual(tuje(['src/components/davki/davki.css', 'public/davki/tecaji.json', 'package.json', 'astro.config.mjs']), []);
  assert.deepEqual(tuje(['src/components/sledilnik/ui.jsx', 'package-lock.json', 'src/pages/index.astro']), ['src/components/sledilnik/ui.jsx', 'package-lock.json', 'src/pages/index.astro']);
});

test('stran mora ostati skrita in zaprta za druge strežnike', () => {
  assert.deepEqual(napakeStrani(VREDU, '<loc>https://engineering-investor.com/koledar/</loc>'), []);
  assert.deepEqual(napakeStrani(VREDU.replaceAll("'", '&#39;'), ''), []);
  assert.equal(napakeStrani('<html></html>', '<loc>https://engineering-investor.com/davki/</loc>').length, 4);
  assert.equal(napakeStrani(VREDU.replace("connect-src 'self'", 'connect-src *'), '').length, 1);
  assert.deepEqual(napakeStrani(VREDU.replace('Vrata', 'Davki'), ''), ['stran ni zaklenjena z geslom']);
});

test('različica strani je ime zgrajene datoteke', () => {
  assert.equal(razlicica(VREDU), '/_astro/Vrata.abc.js');
  assert.equal(razlicica(''), null);
});

test('konec objave pove GitHub za poslani commit', () => {
  const zagon = (status, conclusion, path = '.github/workflows/deploy.yml') => ({ path, status, conclusion });
  assert.equal(izidObjave([]), 'caka');
  assert.equal(izidObjave([zagon('in_progress', null)]), 'caka');
  assert.equal(izidObjave([zagon('completed', 'success', '.github/workflows/update-koledar.yml')]), 'caka');
  assert.equal(izidObjave([zagon('completed', 'success')]), 'uspela');
  assert.equal(izidObjave([zagon('completed', 'cancelled')]), 'ni uspela');
});
