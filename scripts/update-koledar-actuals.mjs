#!/usr/bin/env node
/**
 * Daily job: finds koledar events from the last few days that don't yet have
 * an "actual" result recorded, and fills them in from official free data
 * sources — no AI, no web search, no hallucination risk:
 *
 *   - FRED (Federal Reserve Economic Data, stlouisfed.org) for US macro
 *     releases: CPI, PPI, PCE, NFP, retail sales, GDP, Fed funds rate.
 *     Each must use the series behind the official headline figure; the
 *     run happens a day or so after the release, so it records the first print.
 *   - Finnhub (free key) and Nasdaq's public earnings calendar (no key) for
 *     actual reported EPS, compared with each other (scripts/koledar/izidi.mjs).
 *     When they differ by more than rounding, both numbers go in with their
 *     source (author, 31 Oct 2026: "napiši obe števili in tudi napiši od kje").
 *
 * Since 2 Oct 2026 it also writes the consensus forecast ("napoved") for events
 * in the next two weeks, from Nasdaq's economic calendar checked against Forex
 * Factory (scripts/koledar/pricakovanja.mjs). The author asked for this to be
 * published automatically: "robot naj avtomatsko vpisuje pričakovanja".
 *
 * EU events (ECB, EU CPI/PMI) and ISM PMI aren't on either free source, so
 * they're left for manual entry — the UI already handles a missing `actual`
 * gracefully.
 *
 * Since 10 Oct 2026 it also adds earnings dates of the 20 largest S&P 500
 * companies (src/data/koledar-podjetja.json) once the company has scheduled
 * them, recognised by Nasdaq's earnings calendar listing a release time
 * (scripts/koledar/objave.mjs). The author asked for this: "avtomatiziraj,
 * da se koledar posodablja z dogodki".
 *
 * Safe by construction: it fills in previously-empty `actual` / `actualEps`
 * fields on events whose date has already passed, refreshes `forecast`
 * only on future events that have no result yet, and adds earnings events
 * that are not in the calendar yet. It never touches dates, titles or times
 * of existing events, and every change lands in a normal git commit that can
 * be reviewed or reverted like any other.
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchForexFactory, fetchNasdaqDay, forecastFor, ruleFor } from './koledar/pricakovanja.mjs';
import { DNI_NAPREJ, dopolniObjave, dopolniPredvidene, fetchNasdaqEarningsDay, fetchYahooEarnings, izberiPredvidene, ocenjeneObjave, razpisaneObjave, yahooObjave } from './koledar/objave.mjs';
import { fetchFinnhubEarnings, izberiFinnhub, izidRezultata } from './koledar/izidi.mjs';
import { izidCpi } from './koledar/cpi.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, '../src/data/koledar-events.json');
const PODJETJA_PATH = path.join(__dirname, '../src/data/koledar-podjetja.json');
const LOOKBACK_DAYS = 4; // covers weekends / a missed run without re-scanning ancient history
// Earnings: an after-close report reaches Finnhub a day later; ten days also cover a week of missed runs.
const EARNINGS_LOOKBACK_DAYS = 10;
const FORECAST_DAYS = 14; // the calendar looks two weeks ahead; consensus appears a few days before a release

function parseDateUTC(str) {
  const [y, m, d] = str.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function todayUTC() {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

function fmtNum(v, decimals = 1) {
  return v.toLocaleString('sl-SI', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/* ------------------------------------------------------------------ */
/* FRED (US macro actuals)                                             */
/* ------------------------------------------------------------------ */

const SL_MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, maj: 5, jun: 6,
  jul: 7, avg: 8, sep: 9, okt: 10, nov: 11, dec: 12,
};

/**
 * The reference period an event is *about*, taken from its title, as the FRED
 * observation date for that period (FRED stamps monthly and quarterly series
 * with the first day of the period).
 *
 *   "US NFP (jul 2026)"        -> 2026-07-01
 *   "US GDP Q2 2026 (advance)" -> 2026-04-01
 *   "Seja FOMC - obrestne mere" -> null (a current level, not a period)
 */
function expectedPeriod(title) {
  const m = title.match(/\((\w{3})\s+(\d{4})\)/);
  if (m && SL_MONTHS[m[1].toLowerCase()]) {
    return `${m[2]}-${String(SL_MONTHS[m[1].toLowerCase()]).padStart(2, '0')}-01`;
  }
  const q = title.match(/Q([1-4])\s+(\d{4})/);
  if (q) {
    const month = (Number(q[1]) - 1) * 3 + 1;
    return `${q[2]}-${String(month).padStart(2, '0')}-01`;
  }
  return null;
}

async function fredLatest(apiKey, seriesId, { units, asOf } = {}) {
  const params = [
    `series_id=${seriesId}`,
    `api_key=${apiKey}`,
    'file_type=json',
    'sort_order=desc',
    'limit=1',
  ];
  if (units) params.push(`units=${units}`);
  if (asOf) params.push(`observation_end=${asOf}`); // value as it stood on the event date
  const res = await fetch(`https://api.stlouisfed.org/fred/series/observations?${params.join('&')}`);
  if (!res.ok) throw new Error(`FRED ${seriesId} ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const obs = json.observations?.[0];
  if (!obs || obs.value === '.') return null;
  return { value: Number(obs.value), date: obs.date };
}

/**
 * Fetch a series and refuse the value unless it covers the period the event is
 * about. Without this the job silently writes, say, June's payrolls under the
 * July release, because FRED's newest observation lags the release date.
 */
async function fredForEvent(apiKey, seriesId, evt, units) {
  const obs = await fredLatest(apiKey, seriesId, { units });
  if (!obs) return null;
  const want = expectedPeriod(evt.title);
  if (want && obs.date !== want) {
    console.log(`  skip ${evt.id}: FRED ima ${obs.date}, dogodek pa se nanaša na ${want}`);
    return null;
  }
  return obs;
}

async function fetchMacroActual(apiKey, evt) {
  if (evt.region !== 'US') return null; // no free EU source configured
  const t = evt.title;

  if (evt.category === 'Centralna banka') {
    if (!t.includes('FOMC')) return null; // e.g. Jackson Hole: a speech, not a rate decision
    // A policy rate is a level, not a period. A decision announced on the meeting day takes effect
    // the next day, so read the range as it stood the day after the meeting. Until 2 Oct 2026 this read
    // the meeting day and recorded the old range: the 16 Sep 2026 hike showed 3,50-3,75 % instead of 3,75-4,00 %.
    const dayAfter = new Date(parseDateUTC(evt.date) + 86_400_000).toISOString().slice(0, 10);
    if (parseDateUTC(dayAfter) > todayUTC()) return null; // the new range is not on FRED yet
    const [lower, upper] = await Promise.all([
      fredLatest(apiKey, 'DFEDTARL', { asOf: dayAfter }),
      fredLatest(apiKey, 'DFEDTARU', { asOf: dayAfter }),
    ]);
    if (!lower || !upper || lower.date !== dayAfter || upper.date !== dayAfter) return null;
    return `Fed obrestna mera: ${fmtNum(lower.value, 2)}-${fmtNum(upper.value, 2)} %`;
  }

  if (evt.category === 'Inflacija') {
    // Each inflation measure from its own series. Until 2 Oct 2026 everything that was not PPI got CPI,
    // so the PCE release of 30 Sep 2026 showed "CPI 3,4 % letno".
    if (t.includes('PCE')) {
      const obs = await fredForEvent(apiKey, 'PCEPI', evt, 'pc1');
      if (!obs) return null;
      const core = await fredForEvent(apiKey, 'PCEPILFE', evt, 'pc1');
      return `PCE ${fmtNum(obs.value)} % medletno${core ? `; jedrni ${fmtNum(core.value)} %` : ''}`;
    }
    // The headline year-over-year figures BLS publishes (and investing.com shows) are computed from the
    // indexes before seasonal adjustment. Until 2 Oct 2026 CPI came from the seasonally adjusted CPIAUCSL
    // (July 2026: 3,3 % here, 3,4 % at BLS) and PPI from PPIACO, the old all-commodities index rather than
    // final demand (August 2026: 9,9 % here, 5,4 % at BLS).
    if (t.includes('PPI')) {
      const obs = await fredForEvent(apiKey, 'PPIFID', evt, 'pc1');
      if (!obs) return null;
      return `PPI ${fmtNum(obs.value)} % medletno`;
    }
    if (t.includes('CPI')) {
      const obs = await fredForEvent(apiKey, 'CPIAUCNS', evt, 'pc1');
      if (obs) {
        const core = await fredForEvent(apiKey, 'CPILFENS', evt, 'pc1');
        return izidCpi({ medletno: obs.value, jedrnaMedletno: core?.value });
      }
      // Brez medletne stopnje (oktober 2026) mesečna sprememba prilagojenih indeksov (scripts/koledar/cpi.mjs).
      const mesecno = await fredForEvent(apiKey, 'CPIAUCSL', evt, 'pch');
      if (!mesecno) return null;
      const jedrna = await fredForEvent(apiKey, 'CPILFESL', evt, 'pch');
      return izidCpi({ mesecno: mesecno.value, jedrnaMesecno: jedrna?.value });
    }
    return null; // unknown inflation measure: leave for manual entry rather than guess
  }

  if (evt.category === 'Trg dela' && t.includes('NFP')) {
    const obs = await fredForEvent(apiKey, 'PAYEMS', evt, 'chg');
    if (!obs) return null;
    const jobs = Math.round(obs.value * 1000);
    return `${jobs >= 0 ? '+' : ''}${jobs.toLocaleString('sl-SI')} delovnih mest`;
  }

  if (evt.category === 'GDP') {
    const obs = await fredForEvent(apiKey, 'A191RL1Q225SBEA', evt);
    if (!obs) return null;
    return `${fmtNum(obs.value)} % (anualizirano)`;
  }

  if (evt.category === 'Poraba') {
    const obs = await fredForEvent(apiKey, 'RSAFS', evt, 'pch');
    if (!obs) return null;
    return `${fmtNum(obs.value)} % mesečno`;
  }

  return null; // PMI (ISM) has no free FRED series
}

/* ------------------------------------------------------------------ */
/* Earnings actuals: Finnhub and Nasdaq compared (koledar/izidi.mjs)    */
/* ------------------------------------------------------------------ */

async function fetchEarningsActual(finnhubKey, evt, nasdaqDays, konecLeta) {
  let finnhub = null;
  if (finnhubKey) {
    try {
      finnhub = izberiFinnhub(await fetchFinnhubEarnings(finnhubKey, evt.ticker), evt, konecLeta);
    } catch (err) {
      console.warn(`  earnings: ${evt.id} Finnhub ni prebran: ${err.message}`);
    }
  }
  let nasdaq = null;
  try {
    nasdaqDays[evt.date] ??= await fetchNasdaqEarningsDay(evt.date);
    nasdaq = nasdaqDays[evt.date].find((r) => r.symbol === evt.ticker) ?? null;
  } catch (err) {
    console.warn(`  earnings: ${evt.id} Nasdaq ni prebran: ${err.message}`);
  }
  return izidRezultata({ finnhub, nasdaq });
}

/* ------------------------------------------------------------------ */
/* Pričakovanja (consensus forecasts)                                   */
/* ------------------------------------------------------------------ */

async function updateForecasts(data, today) {
  const end = today + FORECAST_DAYS * 86_400_000;
  const events = data.macroEvents.filter((e) => {
    const t = parseDateUTC(e.date);
    return t >= today && t <= end && !e.actual && ruleFor(e);
  });
  if (events.length === 0) {
    console.log(`Pričakovanja: v naslednjih ${FORECAST_DAYS} dneh ni dogodkov, za katere jih znamo poiskati.`);
    return 0;
  }

  let ffItems = null;
  try {
    ffItems = await fetchForexFactory();
  } catch (err) {
    console.warn(`  Forex Factory ni dosegljiv: ${err.message}`);
  }
  const days = new Map();
  const nasdaqDay = (date) => {
    if (!days.has(date)) {
      days.set(date, fetchNasdaqDay(date).catch((err) => {
        console.warn(`  Nasdaq ${date} ni dosegljiv: ${err.message}`);
        return null;
      }));
    }
    return days.get(date);
  };

  let changed = 0;
  for (const evt of events) {
    // Nasdaq returns the previous day's events for a date, so both days are read and the event must be in
    // exactly one. If either read failed, Nasdaq is left out for this event rather than half-trusted.
    const next = new Date(parseDateUTC(evt.date) + 86_400_000).toISOString().slice(0, 10);
    const both = await Promise.all([nasdaqDay(evt.date), nasdaqDay(next)]);
    const nasdaqResponses = both.every(Boolean) ? both : [];
    const out = forecastFor(evt, { nasdaqResponses, ffItems });
    if (!out.text) {
      console.log(`  napoved: ${evt.id} brez (${out.problem})`);
      continue;
    }
    const rest = out.skipped.length ? `; brez dela: ${out.skipped.join('; ')}` : '';
    if (evt.forecast === out.text) {
      console.log(`  napoved: ${evt.id} nespremenjena, ${out.text} [${out.sources.join(' + ')}${rest}]`);
      continue;
    }
    console.log(`  napoved: ${evt.id} ${evt.forecast ?? 'brez'} -> ${out.text} [${out.sources.join(' + ')}${rest}]`);
    evt.forecast = out.text;
    evt.forecastSource = out.sources.join(', ');
    changed++;
  }
  return changed;
}

/* ------------------------------------------------------------------ */

// Nove objave rezultatov: za vsak delovni dan naslednjih tednov pogleda Nasdaqov koledar in doda objave
// spremljanih podjetij, ki imajo razpisan datum. Dan, ki ga ni mogoče prebrati, se preskoči; jutri je nov poskus.
// Za podjetja, ki datuma še niso razpisala, vpiše predviden datum z oznako ocene.
async function addScheduledEarnings(data, today) {
  const podjetja = JSON.parse(await readFile(PODJETJA_PATH, 'utf-8')).companies;
  const rowsByDate = {};
  for (let i = 0; i <= DNI_NAPREJ; i++) {
    const d = new Date(today + i * 86_400_000);
    if ([0, 6].includes(d.getUTCDay())) continue;
    const date = d.toISOString().slice(0, 10);
    try {
      rowsByDate[date] = await fetchNasdaqEarningsDay(date);
    } catch (err) {
      console.warn(`  objave:   ${date} ni prebran: ${err.message}`);
    }
  }
  const { earnings, dodane, razhajanja, potrjene } = dopolniObjave(data.earnings, razpisaneObjave(rowsByDate, podjetja));
  for (const e of dodane) console.log(`  objave:   dodano ${e.id} ${e.date} ${e.when}`);
  for (const p of potrjene) console.log(`  objave:   razpisano ${p.id} ${p.date} ${p.when} (predvideno je bilo ${p.prej})`);
  for (const r of razhajanja) console.warn(`  objave:   ${r.id} je v koledarju ${r.na_strani}, Nasdaq navaja ${r.nasdaq}; datuma ne premikam`);

  // Predvideni datumi za objave, ki jih podjetje še ni razpisalo (scripts/koledar/objave.mjs). Če Yahoo ne
  // odgovori, ostanejo Nasdaqove ocene in že vpisane ocene; jutri je nov poskus.
  let yahoo = [];
  try {
    yahoo = yahooObjave(await fetchYahooEarnings(podjetja), podjetja);
  } catch (err) {
    console.warn(`  objave:   Yahoo ni prebran (${err.message}), predvideni datumi po Nasdaqu`);
  }
  const danes = new Date(today).toISOString().slice(0, 10);
  const predvidene = izberiPredvidene(yahoo, ocenjeneObjave(rowsByDate, podjetja), { today: danes });
  const ocene = dopolniPredvidene(earnings, predvidene, { today: danes });
  for (const e of ocene.dodane) console.log(`  objave:   predvideno ${e.id} ${e.date} (${e.estimateSource})`);
  for (const p of ocene.premaknjene) console.log(`  objave:   predviden datum ${p.id} premaknjen z ${p.prej} na ${p.zdaj}`);
  for (const e of ocene.odstranjene) console.log(`  objave:   predviden datum ${e.id} ${e.date} je minil brez razpisa, vpis odstranjen`);
  // Oznaka ocene izgine tudi pri vpisu, ki je medtem dobil izid; to se pozna samo v primerjavi seznamov.
  const spremenjeno = JSON.stringify(ocene.earnings) !== JSON.stringify(data.earnings);
  data.earnings = ocene.earnings;
  return spremenjeno ? Math.max(1, dodane.length + potrjene.length + ocene.dodane.length + ocene.premaknjene.length + ocene.odstranjene.length) : 0;
}

async function main() {
  const fredKey = process.env.FRED_API_KEY;
  const finnhubKey = process.env.FINNHUB_API_KEY;
  const raw = await readFile(DATA_PATH, 'utf-8');
  const data = JSON.parse(raw);

  const today = todayUTC();
  const cutoff = today - LOOKBACK_DAYS * 86_400_000;
  const inWindow = (dateStr) => {
    const t = parseDateUTC(dateStr);
    return t >= cutoff && t <= today;
  };

  const pendingMacro = data.macroEvents.filter((e) => inWindow(e.date) && !e.actual);
  const earningsCutoff = today - EARNINGS_LOOKBACK_DAYS * 86_400_000;
  const pendingEarnings = data.earnings.filter((e) => {
    const t = parseDateUTC(e.date);
    return t >= earningsCutoff && t <= today && !e.actualEps && !e.estimated;
  });

  let changed = 0;
  if (pendingMacro.length === 0 && pendingEarnings.length === 0) {
    console.log('Koledar: no recent events pending actual results.');
  }

  if (fredKey) {
    for (const evt of pendingMacro) {
      try {
        const actual = await fetchMacroActual(fredKey, evt);
        if (actual) {
          evt.actual = actual;
          changed++;
          console.log(`  macro:    ${evt.id} -> ${actual}`);
        }
      } catch (err) {
        console.warn(`  macro:    ${evt.id} failed: ${err.message}`);
      }
    }
  } else if (pendingMacro.length) {
    console.log('FRED_API_KEY missing, skipping macro events.');
  }

  if (!finnhubKey && pendingEarnings.length) console.log('FINNHUB_API_KEY missing, earnings from Nasdaq only.');
  const nasdaqDays = {};
  // Mesec konca poslovnega leta po podjetjih: četrtletje vpisa je poslovno, Finnhubov period koledarski.
  const konciLeta = new Map(JSON.parse(await readFile(PODJETJA_PATH, 'utf-8')).companies.map((p) => [p.ticker, p.konecPoslovnegaLeta]));
  for (const evt of pendingEarnings) {
    const result = await fetchEarningsActual(finnhubKey, evt, nasdaqDays, konciLeta.get(evt.ticker));
    if (!result) continue;
    evt.actualEps = result.actualEps;
    if (result.actualNote) evt.actualNote = result.actualNote;
    changed++;
    console.log(`  earnings: ${evt.id} -> ${result.actualEps} (${result.actualNote ?? 'ni ocene'})`);
  }

  changed += await updateForecasts(data, today);
  changed += await addScheduledEarnings(data, today);

  if (changed === 0) {
    console.log('Koledar: nothing new to write.');
    return;
  }

  await writeFile(DATA_PATH, JSON.stringify(data, null, 2) + '\n', 'utf-8');
  console.log(`Koledar: updated ${changed} event(s).`);
}

main().catch((err) => {
  console.error('Koledar update failed:', err);
  process.exit(1);
});
