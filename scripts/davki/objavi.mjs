/**
 * Objava strani /davki/ z enim ukazom. Požene se v delovni kopiji veje davki/furs.
 *
 *   node scripts/davki/objavi.mjs             vaja: vse razen objave
 *   node scripts/davki/objavi.mjs --objavi    ista pot, nato potisne na main in počaka, da je stran živa
 *
 * Potisk na main objavi celo stran, zato se --objavi uporabi samo na izrecno avtorjevo besedo.
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const VEJA = 'davki/furs';
const STRAN = 'https://engineering-investor.com';
const SOAVTOR = 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>';
const NASE = /^(src\/components\/davki\/|src\/pages\/davki\/|public\/davki\/|scripts\/davki\/|astro\.config\.mjs$|package\.json$)/;

// Datoteke, ki jih objava tega izdelka ne sme spremeniti.
export const tuje = (datoteke) => datoteke.filter((d) => !NASE.test(d));

// Kar mora veljati za zgrajeno stran: skrita iskalnikom, zaprta za druge strežnike in brez vpisa v zemljevid strani.
export function napakeStrani(html, zemljevid) {
  return [
    !/<meta name="robots" content="noindex/.test(html) && 'stran ni skrita iskalnikom',
    !/http-equiv="Content-Security-Policy"[^>]*connect-src 'self';/.test(html.replace(/&#39;/g, "'")) && 'pravilo, ki prepove pošiljanje podatkov, manjka',
    !/component-url="\/_astro\/Vrata\./.test(html) && 'stran ni zaklenjena z geslom',
    zemljevid.includes('/davki/') && 'stran je v zemljevidu strani',
  ].filter(Boolean);
}

// Ime zgrajene datoteke z izdelkom. Spremeni se ob vsaki spremembi kode, zato pove, katera različica je živa.
export const razlicica = (html) => html.match(/component-url="([^"]+)"/)?.[1] ?? null;

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const ustavi = (razlog) => { console.error(`USTAVLJENO: ${razlog}`); process.exit(1); };
const npm = (...a) => new Promise((resi) => {
  const p = spawn(`npm run ${a.join(' ')}`, { shell: true });
  let izpis = '';
  for (const tok of [p.stdout, p.stderr]) tok.on('data', (x) => { izpis += x; });
  p.on('close', (koda) => resi({ ime: a.join(' '), koda, izpis }));
});
const preveri = (izidi) => {
  for (const { ime, koda, izpis } of izidi) {
    if (koda) ustavi(`npm run ${ime} ni uspel.\n${izpis.slice(-3000)}`);
    console.log(`${ime}: v redu${izpis.match(/pass (\d+)/) ? `, preizkusov ${izpis.match(/pass (\d+)/)[1]}` : ''}`);
  }
};

async function pocakajNaStran(pricakovana) {
  for (let i = 0; i < 40; i++) {
    const html = await fetch(`${STRAN}/davki/?${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
    if (razlicica(html) === pricakovana) return true;
    await new Promise((r) => { setTimeout(r, 15_000); });
  }
  return false;
}

async function glavno() {
  const zares = process.argv.includes('--objavi');
  if (git('branch', '--show-current') !== VEJA) ustavi(`to ni delovna kopija veje ${VEJA}.`);
  if (git('status', '--porcelain')) ustavi('v delovni kopiji so neshranjene spremembe.');

  // 1. Najnovejša stran je podlaga, da objava ne povozi dela drugih.
  git('fetch', '-q', 'origin');
  const paketi = git('rev-parse', 'HEAD:package-lock.json');
  if (spawnSync('git', ['rebase', '-q', 'origin/main'], { stdio: 'inherit' }).status) {
    spawnSync('git', ['rebase', '--abort']);
    ustavi('spremembe se križajo z novostmi na strani, potrebna je ročna uskladitev.');
  }
  if (git('rev-parse', 'HEAD:package-lock.json') !== paketi) ustavi('paketi strani so se spremenili. Najprej npm ci, nato znova.');
  console.log(`Podlaga: ${git('log', '-1', '--format=%h %s', 'origin/main')}`);

  // 2. Tečaji do zadnjega dne. Ob razliki med virom in ECB ostanejo stari, manjkajoče dni pove kontrola v izdelku.
  const t = spawnSync(process.execPath, ['scripts/davki/tecaji.mjs', '--zapisi'], { encoding: 'utf8' });
  console.log((t.stdout + t.stderr).trim());
  if (git('status', '--porcelain')) {
    const dan = JSON.parse(readFileSync('public/davki/tecaji.json', 'utf8')).dnevi.at(-1);
    execFileSync('git', ['commit', '-q', '-a', '-m', `Naložbe in davek: tečaji do ${dan}`, '-m', SOAVTOR]);
  }

  // 3. Iste preverbe kot pri vsaki objavi strani.
  const drugo = tuje(git('diff', '--name-only', 'origin/main', 'HEAD').split('\n').filter(Boolean));
  if (drugo.length) ustavi(`objava bi spremenila tudi: ${drugo.join(', ')}.`);
  preveri(await Promise.all([npm('test'), npm('test:prevodi')]));
  preveri([await npm('build')]);
  if (!existsSync('dist/davki/index.html')) ustavi('zgrajene strani /davki/ ni.');
  const html = readFileSync('dist/davki/index.html', 'utf8');
  const napake = napakeStrani(html, readdirSync('dist').filter((d) => /^sitemap.*\.xml$/.test(d)).map((d) => readFileSync(`dist/${d}`, 'utf8')).join(''));
  if (napake.length) ustavi(`${napake.join(', ')}.`);
  if (!razlicica(html) || !existsSync(`dist${razlicica(html)}`)) ustavi('v zgrajeni strani ni izdelka.');

  if (!zares) { console.log('VAJA USPELA: vse je pripravljeno, nič ni objavljeno.'); return; }

  // 4. Objava. Če je medtem kdo drug objavil, Git potisk zavrne in ukaz se požene znova.
  if (spawnSync('git', ['push', 'origin', 'HEAD:main'], { stdio: 'inherit' }).status) ustavi('Git je potisk zavrnil. Poženi znova.');
  if (!await pocakajNaStran(razlicica(html))) ustavi('spremembe so na main, nova stran pa po desetih minutah še ni živa. Preveri GitHub Actions.');
  console.log(`OBJAVLJENO: ${STRAN}/davki/`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await glavno();
