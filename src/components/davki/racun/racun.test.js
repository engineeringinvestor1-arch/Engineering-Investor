// Robni primeri: datumi, tečaji, branje izpiska, podvojeni posli, delitve, leta imetništva, popisni list, preverbe, XML.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brezTecajev, dan, dodajLeta, iso, jeDatum, rokOddaje, slDatum } from './datumi.js';
import { izBajtov, polja, stevilo } from './csv.js';
import { izracunaj } from './izracunaj.js';
import { preberiIzpiske } from './ibkr.js';
import { stopnja } from './fifo.js';
import { izpiskiZaLeto, letaOd, poljaLet, stanjeLeta } from './leta.js';
import { deliLeta, poStopnjah, popisniListi, povzetekLeta } from './kdvp.js';
import { razcleniDogodek } from './posli.js';
import { brezTecaja, preverbe } from './preverbe.js';
import { xirr } from './pregled.js';
import { dodajIzpiske, izKopije, izbrisiPoskodovano, kopija, nalozi, prazno, shrani, uredi, KLJUC } from './shramba.js';
import { potrebniTecaji, preberiPreglednicoTecajev, preberiTecaje, tecajPosla, tecajnica, zadnjiDan } from './tecaji.js';
import { divXml, kdvpXml, vrsticeDiv } from './xml.js';

const VGRAJENI = JSON.parse(readFileSync(new URL('../../../../public/davki/tecaji.json', import.meta.url), 'utf8'));
const TECAJI = tecajnica(VGRAJENI);
const blizu = (a, b, d = 1e-9) => assert.ok(Math.abs(a - b) <= d, `${a}, pričakovano ${b}`);

const posel = (vrsta, datum, kolicina, cena, ostalo = {}) => ({ id: `${datum}${vrsta}${kolicina}`, vrsta, datum, kolicina, cena, oznaka: 'TEST', isin: 'SI0000000001', valuta: 'EUR', provizija: 0, ...ostalo });
const rocno = (rocni, ostalo = {}) => ({ ...prazno(), rocni, ...ostalo });
const racun = (s) => izracunaj(s, TECAJI, '2026-12-22');

// Najmanjši izpisek z glavami, kot jih zapiše IBKR.
function izpisek({ od = 'January 1, 2025', do: konec = 'December 31, 2025', racun: r = 'U1111111', posli = [], ostalo = [] } = {}) {
  return [
    'Statement,Header,Field Name,Field Value',
    `Statement,Data,Period,"${od} - ${konec}"`,
    'Account Information,Header,Field Name,Field Value',
    `Account Information,Data,Account,${r}`,
    'Account Information,Data,Base Currency,EUR',
    'Trades,Header,DataDiscriminator,Asset Category,Currency,Symbol,Date/Time,Quantity,T. Price,C. Price,Proceeds,Comm/Fee,Basis,Realized P/L,MTM P/L,Code',
    ...posli.map(([oznaka, cas, kolicina, cena, koda = 'O', valuta = 'EUR', vrsta = 'Stocks']) => `Trades,Data,Order,${vrsta},${valuta},${oznaka},"${cas}","${kolicina}",${cena},${cena},${-kolicina * cena},-1,0,0,0,${koda}`),
    'Financial Instrument Information,Header,Asset Category,Symbol,Description,Conid,Security ID,Underlying,Listing Exch,Multiplier,Type,Code',
    'Financial Instrument Information,Data,Stocks,AAA,AAA SKLAD,1,IE00000000A1,,IBIS2,1,ETF,',
    'Financial Instrument Information,Data,Stocks,BBB,BBB DRUZBA,2,US00000000B2,,NYSE,1,COMMON,',
    ...ostalo,
  ].join('\n');
}
const beri = (...besedila) => preberiIzpiske(besedila.join('\n')).izpiski;

test('datumi: obletnica, 29. februar, veljavnost in rok oddaje', () => {
  assert.equal(dodajLeta('2020-02-29', 5), '2025-02-28');
  assert.equal(dodajLeta('2020-02-29', 4), '2024-02-29');
  assert.equal(iso(dan('2026-12-31') + 1), '2027-01-01');
  assert.deepEqual(['2026-02-30', '2026-2-3', '', null, '2026-13-01'].map(jeDatum), [false, false, false, false, false]);
  assert.equal(slDatum('2026-03-01'), '1. 3. 2026');
  assert.deepEqual([2024, 2025, 2026, 2027].map(rokOddaje), ['2025-02-28', '2026-03-02', '2027-03-01', '2028-02-28']);
});

test('dnevi brez tečajev se ujemajo z vsemi dnevi v tečajnici od leta 2015', () => {
  const objavljeni = new Set(VGRAJENI.dnevi);
  for (let d = dan('2015-01-02'); d <= dan(VGRAJENI.dnevi.at(-1)); d++) assert.equal(!brezTecajev(d), objavljeni.has(iso(d)), iso(d));
});

test('CSV: narekovaji, vejice in tisočice', () => {
  assert.deepEqual(polja('a,"b, ""c""",,"1,234.5"'), ['a', 'b, "c"', '', '1,234.5']);
  assert.deepEqual(['1,234.5', '-0.5', '', '.25'].map(stevilo), [1234.5, -0.5, 0, 0.25]);
  assert.ok(Number.isNaN(stevilo('abc')) && Number.isNaN(stevilo('1.2.3')));
});

test('tečaji: vikend vzame petek, zastarel ali neznan tečaj manjka, dodani dopolnijo vgrajene', () => {
  assert.deepEqual(tecajPosla(TECAJI, 'EUR', '2030-01-01'), { tecaj: 1, datum: '2030-01-01' });
  assert.equal(tecajPosla(TECAJI, 'USD', '2026-03-15').datum, '2026-03-13');
  assert.equal(tecajPosla(TECAJI, 'USD', '2025-04-21').datum, '2025-04-17'); // velikonočni ponedeljek
  assert.equal(tecajPosla(TECAJI, 'USD', '2014-12-31'), null);
  assert.equal(tecajPosla(TECAJI, 'XYZ', '2026-03-13'), null);
  // Datoteka se podaljšuje, zato je konec tečajnice tu odrezan pri znanem dnevu.
  const n = VGRAJENI.dnevi.indexOf('2026-12-18') + 1;
  const odrezani = { dnevi: VGRAJENI.dnevi.slice(0, n), valute: { USD: VGRAJENI.valute.USD.slice(0, n) } };
  const krajsa = tecajnica(odrezani);
  assert.equal(zadnjiDan(krajsa), '2026-12-18');
  assert.equal(tecajPosla(krajsa, 'USD', '2026-12-20').datum, '2026-12-18');
  assert.equal(tecajPosla(krajsa, 'USD', '2026-12-21'), null);
  const vec = tecajnica(odrezani, { USD: { '2026-12-21': 1.1, '2026-12-18': 99 }, TRY: { '2026-12-21': 50 } });
  assert.equal(tecajPosla(vec, 'USD', '2026-12-21').tecaj, 1.1);
  assert.notEqual(tecajPosla(vec, 'USD', '2026-12-18').tecaj, 99);
  assert.equal(tecajPosla(vec, 'TRY', '2026-12-21').tecaj, 50);
});

test('tečaji iz datotek Banke Slovenije in ECB', () => {
  const bsi = '<?xml version="1.0"?><DtecBS xmlns="http://www.bsi.si"><tecajnica datum="2026-12-21"><tecaj oznaka="USD" sifra="840">1.0901</tecaj><tecaj oznaka="JPY" sifra="392">170.5</tecaj></tecajnica></DtecBS>';
  assert.deepEqual(preberiTecaje(bsi), { USD: { '2026-12-21': 1.0901 }, JPY: { '2026-12-21': 170.5 } });
  const ecb = "<Cube><Cube time='2026-12-21'><Cube currency='USD' rate='1.0901'/><Cube currency='GBP' rate='0.86'/></Cube></Cube>";
  assert.deepEqual(preberiTecaje(ecb), { USD: { '2026-12-21': 1.0901 }, GBP: { '2026-12-21': 0.86 } });
  assert.deepEqual(preberiTecaje('Date,USD,RUB,\n2026-12-21,1.0901,N/A,\n'), { USD: { '2026-12-21': 1.0901 } });
  assert.deepEqual(preberiTecaje('Date, USD, JPY, \n21 December 2026, 1.0707, 173.05, \n'), { USD: { '2026-12-21': 1.0707 }, JPY: { '2026-12-21': 173.05 } }, 'dnevna datoteka ECB');
  assert.deepEqual(preberiTecaje('nekaj drugega'), {});
});

test('preprosta preglednica tečajev: datum, valuta, tečaj', () => {
  const prav = { tecaji: { USD: { '2026-12-21': 1.0707 }, TRY: { '2025-06-02': 44.5 } }, napake: [] };
  assert.deepEqual(preberiPreglednicoTecajev('\uFEFFDatum;Valuta;Tečaj\r\n21. 12. 2026;USD;1,0707\r\n2.6.2025;try;44,5\r\n;;\r\n'), prav, 'slovenski Excel');
  assert.deepEqual(preberiPreglednicoTecajev('2026-12-21,USD,1.0707\n2025-06-02,TRY,44.5'), prav, 'z vejicami, brez glave');
  assert.deepEqual(preberiPreglednicoTecajev('21. 12. 2026\tUSD\t1,0707\n2. 6. 2025\tTRY\t44,5'), prav, 's tabulatorji');
});

test('preglednica z napačno vrstico pove, katera vrstica je napačna', () => {
  const napake = (b) => preberiPreglednicoTecajev(b).napake;
  assert.deepEqual(napake('datum;valuta;tečaj\n21. 12. 2026;USD;1,07\n12/21/2026;USD;1,07\n31. 2. 2026;USD;1,07\n21. 12. 2026;dolar;1,07\n21. 12. 2026;USD;0\n21. 12. 2026;USD;1.234,5'), [3, 4, 5, 6, 7]);
  assert.deepEqual(napake('21. 12. 2026,USD,1,0707'), [1], 'decimalna vejica med vejicami ni enoumna');
  assert.deepEqual(napake('21. 12. 2026;USD;1,07\n21. 12. 2026;USD;1,08'), [2], 'dva različna tečaja za isti dan');
  assert.deepEqual(napake('21. 12. 2026;IDR;18.234'), [1], 'pika je lahko ločilo tisočic');
  assert.deepEqual(preberiPreglednicoTecajev(''), { tecaji: {}, napake: [] });
});

test('iz naloženega seznama ostanejo samo tečaji, ki jih posli potrebujejo', () => {
  const vgrajeni = { dnevi: ['2015-01-02', '2026-12-18'], valute: { USD: [1.2, 1.08], GBP: [0.78, 0.84] } };
  const dnevi = { '2012-03-05': 1.3, '2015-01-02': 9, '2026-12-21': 1.07 };
  const novi = { USD: dnevi, GBP: dnevi, TRY: dnevi, RON: dnevi };
  // Nov dan vgrajene valute se vzame vedno, dnevi pred vgrajenimi in druge valute pa samo, če kakšnemu poslu manjkajo.
  assert.deepEqual(potrebniTecaji(novi, vgrajeni, new Set(['USD', 'TRY'])), { USD: { '2012-03-05': 1.3, '2026-12-21': 1.07 }, GBP: { '2026-12-21': 1.07 }, TRY: dnevi });
  assert.deepEqual(potrebniTecaji({ RON: dnevi }, vgrajeni, new Set()), {});
  assert.deepEqual(potrebniTecaji(novi, null, new Set(['USD'])), { USD: dnevi }, 'brez vgrajenih tečajev');
  const stari = racun(rocno([posel('nakup', '2012-03-06', 1, 10, { valuta: 'USD' })], { rocneDividende: [{ id: 'd', datum: '2025-06-02', oznaka: 'TEST', isin: '', valuta: 'TRY', bruto: 5 }] }));
  assert.deepEqual(brezTecaja(stari).map((x) => x.valuta), ['USD', 'TRY']);
});

test('leta imetništva: obletnica že šteje, dan prej še ne', () => {
  assert.deepEqual(['2026-01-14', '2026-01-15'].map((d) => stopnja('2021-01-15', d)), [0.25, 0.2]);
  assert.deepEqual(['2031-01-14', '2031-01-15'].map((d) => stopnja('2021-01-15', d)), [0.2, 0.15]);
  assert.deepEqual(['2036-01-14', '2036-01-15'].map((d) => stopnja('2021-01-15', d)), [0.15, 0]);
});

test('izpisek: napačna datoteka, tuj jezik, izvedeni instrumenti, valute in davek od obresti', () => {
  assert.match(preberiIzpiske('Datum,Znesek\n1. 1. 2026,5').napaka, /ni izpisek IBKR/);
  assert.match(preberiIzpiske(izpisek({ od: 'Januar 1, 2025', do: '31. Dezember 2025' })).napaka, /English/);
  assert.match(preberiIzpiske('Statement;Header;Field Name;Field Value\nStatement;Data;Period;x').napaka, /Excel/);
  const [iz] = beri(izpisek({
    posli: [['AAA', '2025-02-03, 10:00:00', 10, 20], ['EUR.USD', '2025-02-03, 10:00:00', 5, 1.1, 'O', 'USD', 'Forex'], ['AAA 20JUN25 25 C', '2025-02-03, 10:00:00', 1, 2, 'O', 'USD', 'Equity and Index Options']],
    ostalo: ['Withholding Tax,Header,Currency,Date,Description,Amount,Code', 'Withholding Tax,Data,EUR,2025-03-01,Withholding @ 20% on Credit Interest for Feb-2025,-1.2,', 'Withholding Tax,Data,USD,2025-03-01,BBB(US00000000B2) Cash Dividend USD 1 per Share - US Tax,-1.5,', 'Interest,Header,Currency,Date,Description,Amount', 'Interest,Data,EUR,2025-03-01,EUR Credit Interest for Feb-2025,6'],
  }));
  assert.equal(iz.posli.length, 1);
  assert.deepEqual(iz.drugi, { 'Equity and Index Options': 1 });
  assert.equal(iz.dividende.length, 1);
  assert.equal(iz.obresti, 1);
  assert.equal(iz.racun, '1111');
});

test('napačno prebrana vrstica je označena; brez količine ne gre v račun, ob neujemanju zneska gre z opozorilom', () => {
  const besedilo = izpisek({ posli: [['AAA', '2025-02-03, 10:00:00', 10, 20], ['AAA', '2025-02-04, 10:00:00', 0, 20]] }).replace(',-200,', ',-900,');
  const k = racun({ ...prazno(), izpiski: beri(besedilo) });
  assert.equal(k.posli.filter((p) => p.napaka).length, 2);
  assert.equal(k.papirji[0].posli.length, 1);
  const p = preverbe(k, { ...prazno(), izpiski: beri(besedilo) }, 2025).find((x) => x.id === 'branje');
  assert.equal(p.ok, false);
  assert.match(p.opis, /^Napačno prebranih vrstic: 2 \(prva: AAA, 3\. 2\. 2025\)/);
  // Surova vrstica skupnega izpiska ima lahko celo številko računa, zato se ne shrani.
  assert.ok(!JSON.stringify(k.posli).includes('Trades,Data'));
});

test('skupni izpisek več računov ima stolpec Account: stolpci se berejo po imenu, številka računa se ne shrani', () => {
  const besedilo = [
    'Statement,Header,Field Name,Field Value', 'Statement,Data,Period,"January 1, 2025 - December 31, 2025"',
    'Account Information,Header,Field Name,Field Value', 'Account Information,Data,Account,U1234567 (Custom Consolidated)', 'Account Information,Data,Base Currency,EUR',
    'Open Positions,Header,DataDiscriminator,Asset Category,Currency,Account,Symbol,Quantity,Mult,Cost Price,Cost Basis,Close Price,Value,Unrealized P/L,Code',
    'Open Positions,Data,Summary,Stocks,EUR,U1234567,AAA,"1,000",1,20,20000,25,25000,5000,',
    'Trades,Header,DataDiscriminator,Asset Category,Currency,Account,Symbol,Date/Time,Quantity,T. Price,C. Price,Proceeds,Comm/Fee,Basis,Realized P/L,MTM P/L,Code',
    'Trades,Data,Order,Stocks,EUR,U1234567,AAA,"2025-02-03, 10:00:00","1,000",20,20,-20000,-1,20001,0,0,O',
    'Trades,Data,Order,Stocks,EUR,U1234567,AAA,"2025-02-04, 10:00:00",5,20,20,-900,-1,20001,0,0,O',
    'Trades,Data,SubTotal,,Stocks,EUR,U1234567,AAA,,"1,000",,,-20000,-1,20001,0,0,',
    'Dividends,Header,Currency,Account,Date,Description,Amount', 'Dividends,Data,EUR,U1234567,2025-05-05,AAA(IE00000000A1) Cash Dividend EUR 1 per Share (Ordinary Dividend),"1,000"', 'Dividends,Data,Total,,,,"1,000"',
    'Cash Report,Header,Currency Summary,Currency,Account,Total,Securities,Futures', 'Cash Report,Data,Ending Cash,Base Currency Summary,U1234567,12.5,12.5,0',
  ].join('\n');
  const [iz] = beri(besedilo);
  assert.deepEqual([iz.posli[0].oznaka, iz.posli[0].kolicina, iz.stanja[0].kolicina, iz.dividende[0].znesek, iz.gotovina, iz.racun], ['AAA', 1000, 1000, 1000, 12.5, '4567']);
  assert.equal(iz.posli.length, 2);
  assert.ok(iz.posli[1].napaka);
  assert.ok(!JSON.stringify(iz).includes('U1234567'));
});

test('prekrivajoča se izpiska: posel šteje enkrat, dva enaka v istem izpisku štejeta dvakrat', () => {
  const dva = [['AAA', '2025-02-03, 10:00:00', 10, 20], ['AAA', '2025-02-03, 10:00:00', 10, 20]];
  const izpiski = beri(izpisek({ do: 'June 30, 2025', posli: dva }), izpisek({ od: 'February 1, 2025', posli: [...dva, ['AAA', '2025-09-01, 10:00:00', -5, 30, 'C']] }));
  const k = racun({ ...prazno(), izpiski });
  assert.equal(k.posli.filter((p) => p.podvojen).length, 2);
  assert.equal(k.papirji[0].posli.length, 3);
  assert.equal(k.papirji[0].isin, 'IE00000000A1');
});

test('delitev z zamenjavo ISIN: stari nakupi se preračunajo, ista delitev v dveh izpiskih šteje enkrat', () => {
  assert.deepEqual(razcleniDogodek('BBB(US00000000B2) Split 4 for 1 (BBB, BBB DRUZBA, US00000000C3)'), { isin: 'US00000000B2', novi: 'US00000000C3', razmerje: 4 });
  assert.deepEqual(razcleniDogodek('BBB(US00000000B2) CUSIP/ISIN Change to (US00000000C3) (BBB, BBB DRUZBA, US00000000C3)').razmerje, null);
  assert.equal(razcleniDogodek('BBB(US00000000B2) Merged(Acquisition) for USD 5 (BBB, BBB DRUZBA, US00000000B2)'), null);
  const delitev = ['Corporate Actions,Header,Asset Category,Currency,Report Date,Date/Time,Description,Quantity,Proceeds,Value,Realized P/L,Code', 'Corporate Actions,Data,Stocks,USD,2025-06-02,"2025-05-30, 20:25:00","BBB(US00000000B2) Split 4 for 1 (BBB, BBB DRUZBA, US00000000C3)",30,0,0,0,'];
  const nakup = ['BBB', '2025-02-03, 10:00:00', 10, 100];
  const izpiski = beri(izpisek({ do: 'June 30, 2025', posli: [nakup], ostalo: delitev }), izpisek({ posli: [nakup, ['BBB', '2025-09-01, 10:00:00', -40, 30, 'C']], ostalo: delitev }));
  const k = racun({ ...prazno(), izpiski });
  assert.equal(k.delitve.length, 1);
  assert.equal(k.papirji.length, 1);
  assert.equal(k.papirji[0].isin, 'US00000000C3');
  const [d] = k.papirji[0].deli;
  assert.equal(d.kolicina, 40);
  blizu(d.nabavna, 1000);
  blizu(d.prodajna, 1200);
});

test('ročna delitev po oznaki ali ISIN; ponovljena v petih dneh šteje enkrat', () => {
  const posli = [posel('nakup', '2024-01-10', 3, 90), posel('prodaja', '2025-01-10', 6, 50)];
  for (const papir of ['TEST', 'SI0000000001']) {
    const k = racun(rocno(posli, { delitve: [{ id: 'a', papir, datum: '2024-06-10', novih: 3, starih: 1 }, { id: 'b', papir, datum: '2024-06-12', novih: 3, starih: 1 }] }));
    blizu(k.papirji[0].deli[0].nabavna, 180);
    assert.equal(k.pregled.nalozbe[0].kolicina, 3);
  }
});

test('sorazmerno zmanjšanje osnove pri različnih stopnjah in izločen papir', () => {
  const posli = [
    posel('nakup', '2015-06-01', 10, 100), posel('prodaja', '2026-06-01', 10, 200),
    posel('nakup', '2025-06-02', 10, 100, { oznaka: 'B', isin: 'SI0000000002' }), posel('prodaja', '2026-06-01', 10, 150, { oznaka: 'B', isin: 'SI0000000002' }),
    posel('nakup', '2025-01-02', 10, 100, { oznaka: 'C', isin: 'SI0000000003' }), posel('prodaja', '2026-06-01', 10, 70, { oznaka: 'C', isin: 'SI0000000003' }),
  ];
  const p = povzetekLeta(racun(rocno(posli)), 2026);
  // Osnovi 1000 - 30 = 970 (15 %) in 500 - 25 = 475 (25 %), izguba 300 ju zmanjša sorazmerno.
  blizu(p.osnova, 1145);
  blizu(p.davek, (1145 / 1445) * (0.15 * 970 + 0.25 * 475));
  const poStop = poStopnjah(deliLeta(racun(rocno(posli)), 2026));
  assert.deepEqual(poStop.map((x) => [x.stopnja, x.osnova]), [[0.25, 475], [0.15, 970]]);
  blizu(poStop.reduce((v, x) => v + x.davek, 0), p.davek);
  blizu(poStop.reduce((v, x) => v + x.poIzgubah, 0), p.osnova);
  const brez = povzetekLeta(racun(rocno(posli, { papirji: { SI0000000003: { vKdvp: false } } })), 2026);
  blizu(brez.davek, 0.15 * 970 + 0.25 * 475);
  assert.equal(brez.prodaj, 2);
});

test('normirani stroški ne presežejo dobička, izguba nad dobičkom da davek 0', () => {
  const mali = povzetekLeta(racun(rocno([posel('nakup', '2026-01-05', 1, 100), posel('prodaja', '2026-06-01', 1, 101)])), 2026);
  blizu(mali.normirani, 1);
  blizu(mali.davek, 0);
  const izguba = povzetekLeta(racun(rocno([posel('nakup', '2026-01-05', 10, 100), posel('prodaja', '2026-06-01', 10, 50)])), 2026);
  assert.equal(izguba.osnova, 0);
  assert.equal(izguba.davek, 0);
  assert.equal(povzetekLeta(racun(rocno([posel('nakup', '2019-01-07', 1, 100), posel('prodaja', '2021-06-01', 1, 200)])), 2021).davek, null);
});

test('po 15 letih prodaja ni v popisnem listu, del iste prodaje z mlajšim nakupom pa je', () => {
  const k = racun(rocno([posel('nakup', '2010-03-01', 10, 10), posel('nakup', '2020-03-02', 10, 20), posel('prodaja', '2026-03-02', 15, 50)]));
  const [list] = popisniListi(k, 2026);
  assert.deepEqual(list.vrstice.map((v) => [v.vrsta, v.datum, v.kolicina, v.zaloga]), [['nakup', '2020-03-02', 5, 5], ['prodaja', '2026-03-02', 5, 0]]);
  assert.deepEqual([povzetekLeta(k, 2026).oproscene, povzetekLeta(k, 2026).prodaj], [1, 1]);
  // Prodaja, ki je oproščena v celoti, se ne napove in zato ne šteje.
  const vsaOproscena = povzetekLeta(racun(rocno([posel('nakup', '2010-03-01', 10, 10), posel('prodaja', '2026-03-02', 5, 50)])), 2026);
  assert.deepEqual([vsaOproscena.prodaj, vsaOproscena.vrednost, vsaOproscena.oproscene], [0, 0, 1]);
  const [vsa] = popisniListi(k, 2026, { nakupi: 'zaloga' });
  assert.deepEqual(vsa.vrstice.map((v) => [v.vrsta, v.kolicina, v.zaloga]), [['nakup', 10, 10], ['prodaja', 5, 5]]);
});

test('popisni list s celotno zalogo: primer iz pojasnil FURS (vprašanje 17)', () => {
  const k = racun(rocno([posel('nakup', '2020-01-13', 320, 10), posel('prodaja', '2024-05-06', 160, 12), posel('prodaja', '2025-05-06', 160, 13)]));
  const oblika = (leto, nakupi) => popisniListi(k, leto, { nakupi })[0].vrstice.map((v) => [v.vrsta, v.kolicina, v.zaloga]);
  assert.deepEqual(oblika(2024, 'zaloga'), [['nakup', 320, 320], ['prodaja', 160, 160]]);
  assert.deepEqual(oblika(2025, 'zaloga'), [['nakup', 160, 160], ['prodaja', 160, 0]]);
  assert.deepEqual(oblika(2024, 'prodano'), [['nakup', 160, 160], ['prodaja', 160, 0]]);
});

test('letni donos: 10 % po enem letu, brez obeh predznakov ga ni', () => {
  blizu(xirr([{ datum: '2025-01-01', znesek: -100 }, { datum: '2026-01-01', znesek: 110 }]), 0.1);
  blizu(xirr([{ datum: '2025-01-01', znesek: -100 }, { datum: '2026-01-01', znesek: 40 }]), -0.6);
  assert.equal(xirr([{ datum: '2025-01-01', znesek: -100 }]), null);
});

test('preverbe opozorijo: vrzel, manjkajoči nakupi, razlika pri IBKR, tečaj, okno, ISIN, posebni dogodki', () => {
  const ostalo = ['Open Positions,Header,DataDiscriminator,Asset Category,Currency,Symbol,Quantity,Mult,Cost Price,Cost Basis,Close Price,Value,Unrealized P/L,Code', 'Open Positions,Data,Summary,Stocks,EUR,AAA,7,1,20,140,25,175,35,'];
  const izpiski = beri(izpisek({ do: 'March 31, 2025' }), izpisek({ od: 'June 1, 2025', posli: [['AAA', '2025-07-01, 10:00:00', 10, 20], ['BBB', '2025-12-16, 10:00:00', -4, 30, 'O;Ca', 'TRY'], ['AAA', '2025-12-15, 10:00:00', -2, 10, 'C']], ostalo }));
  const s = { ...prazno(), izpiski, rocni: [posel('nakup', '2025-01-06', 1, 10, { oznaka: 'BREZ', isin: '' }), posel('prodaja', '2025-02-06', 1, 12, { oznaka: 'BREZ', isin: '' })] };
  const p = Object.fromEntries(preverbe(racun(s), s, 2025).map((x) => [x.id, x]));
  assert.ok(Object.entries(p).every(([id, x]) => x.ok === (id === 'branje')));
  assert.equal(p.izpisek.opis, 'Manjka izpisek za obdobje pred 1. 6. 2025.');
  assert.match(p.pokritje.opis, /^Papirji brez vseh nakupov: 1, največ manjka pri BBB \(kosov: 4\)/);
  assert.match(p.stanje.opis, /AAA \(IBKR 7, iz poslov 8\) in še 1/);
  assert.match(p.tecaji.opis, /^Manjka tečaj: TRY za 16\. 12\. 2025/);
  assert.match(p.okno.opis, /^Nakup do 14\. 1\. 2026/);
  assert.match(p.isin.opis, /BREZ/);
  assert.match(p.posebno.opis, /Kratke prodaje ali preklici: 1/);
});

test('dividende: isti dan se združijo, podvojene iz prekrivajočih se izpiskov ne, ročne se dodajo', () => {
  const vrstice = ['Dividends,Header,Currency,Date,Description,Amount', 'Dividends,Data,EUR,2025-05-05,AAA(IE00000000A1) Cash Dividend EUR 1 per Share (Ordinary Dividend),10', 'Dividends,Data,EUR,2025-05-05,AAA(IE00000000A1) Cash Dividend EUR 0.2 per Share (Bonus),2', 'Dividends,Data,Total,,,12'];
  const izpiski = beri(izpisek({ do: 'June 30, 2025', ostalo: vrstice }), izpisek({ ostalo: vrstice }));
  const k = racun({ ...prazno(), izpiski, rocneDividende: [{ id: 'x', datum: '2025-06-02', oznaka: 'BBB', isin: '', valuta: 'USD', bruto: 11.419, tuji: 1.1419 }] });
  assert.equal(k.dividende.length, 2);
  const [bbb, aaa] = k.dividende;
  assert.deepEqual([aaa.bruto, aaa.sklad, aaa.drzava, bbb.sklad, bbb.drzava, bbb.rocni], [12, true, 'IE', false, 'US', 'x']);
  blizu(bbb.bruto, 11.419 / tecajPosla(TECAJI, 'USD', '2025-06-02').tecaj);
  blizu(bbb.tuji * 10, bbb.bruto);
});

test('popravek tujega davka, knjižen za nazaj v izpisku naslednjega leta, ni podvojena vrstica', () => {
  const glava = 'Withholding Tax,Header,Currency,Date,Description,Amount,Code';
  const davek = (z) => `Withholding Tax,Data,EUR,2025-12-10,BBB(US00000000B2) Cash Dividend EUR 1 per Share - US Tax,${z},`;
  const izplacilo = ['Dividends,Header,Currency,Date,Description,Amount', 'Dividends,Data,EUR,2025-12-10,BBB(US00000000B2) Cash Dividend EUR 1 per Share (Ordinary Dividend),10'];
  const leto2025 = izpisek({ ostalo: [...izplacilo, glava, davek(-3)] });
  // IBKR prvotnih 3 evre vrne, znova zaračuna in nato prizna nižjo stopnjo: skupaj ostane 1,5.
  const leto2026 = izpisek({ od: 'January 1, 2026', do: 'December 18, 2026', ostalo: [glava, davek(3), davek(-3), davek(1.5)] });
  const tuji = (...b) => racun({ ...prazno(), izpiski: beri(...b) }).dividende[0].tuji;
  blizu(tuji(leto2025), 3);
  blizu(tuji(leto2025, leto2026), 1.5);
  // Isti popravki v dveh prekrivajočih se izpiskih štejejo enkrat.
  blizu(tuji(leto2025, leto2026, izpisek({ od: 'February 1, 2026', do: 'December 20, 2026', ostalo: [glava, davek(3), davek(-3), davek(1.5)] })), 1.5);
});

test('popravek tujega davka v mesečnem in letnem izpisku šteje enkrat, v poljubnem vrstnem redu', () => {
  const glava = 'Withholding Tax,Header,Currency,Date,Description,Amount,Code';
  const davek = (z) => `Withholding Tax,Data,EUR,2025-03-10,BBB(US00000000B2) Cash Dividend EUR 1 per Share - US Tax,${z},`;
  const izplacilo = ['Dividends,Header,Currency,Date,Description,Amount', 'Dividends,Data,EUR,2025-03-10,BBB(US00000000B2) Cash Dividend EUR 1 per Share (Ordinary Dividend),10'];
  const tuji = (...b) => racun({ ...prazno(), izpiski: beri(...b) }).dividende[0].tuji;
  const september = (...z) => izpisek({ od: 'September 1, 2025', do: 'September 30, 2025', ostalo: [glava, ...z.map(davek)] });
  const leto = (...z) => izpisek({ ostalo: [...izplacilo, glava, ...z.map(davek)] });
  // Marca zaračunanih 3 evre IBKR septembra vrne in zaračuna 1,5.
  blizu(tuji(september(3, -1.5), leto(-3, 3, -1.5)), 1.5);
  blizu(tuji(leto(-3, 3, -1.5), september(3, -1.5)), 1.5);
  // Davek je zaračunan šele septembra, zato ima letni izpisek enako knjižb kot mesečni.
  blizu(tuji(september(-3), leto(-3)), 3);
  blizu(tuji(leto(-3), september(-3)), 3);
  // Obdobji se prekrivata samo deloma: popravek iz leta 2026 je nova knjižba, popravek iz leta 2025 pa ista.
  const cezLeto = (...z) => izpisek({ od: 'July 1, 2025', do: 'June 30, 2026', ostalo: [glava, ...z.map(davek)] });
  blizu(tuji(leto(-3), cezLeto(3, -3, 1)), 2);
  blizu(tuji(leto(-3, 3, -1.5), cezLeto(3, -1.5)), 1.5);
});

test('XML: posebni znaki, brez ISIN ni elementa, prazna polja izpuščena', () => {
  const k = racun(rocno([posel('nakup', '2025-01-06', 1.5, 10, { oznaka: 'DOLGA OZNAKA', isin: '', ime: 'A & B <d.d.>' }), posel('prodaja', '2026-02-06', 1.5, 12, { oznaka: 'DOLGA OZNAKA', isin: '', ime: 'A & B <d.d.>' })]));
  const x = kdvpXml({ leto: 2026, listi: popisniListi(k, 2026), zavezanec: { davcna: '12345678', ime: 'Vzorec' } });
  assert.match(x, /<Name>A &amp; B &lt;d\.d\.&gt;<\/Name>/);
  assert.match(x, /<Code>DOLGA OZNA<\/Code>/);
  assert.ok(!/<ISIN>|<Email>|<TelephoneNumber>|edp:address1/.test(x));
  assert.match(x, /<Row><ID>0<\/ID><Purchase><F1>2025-01-06<\/F1><F2>B<\/F2><F3>1\.50000000<\/F3><F4>10\.00000000<\/F4><F5>0\.0000<\/F5><\/Purchase><F8>1\.50000000<\/F8><\/Row>/);
  assert.match(x, /<Sale><F6>2026-02-06<\/F6><F7>1\.50000000<\/F7><F9>12\.00000000<\/F9><F10>true<\/F10><\/Sale><F8>0\.00000000<\/F8>/);
});

test('Doh-KDVP: sklad in ETF imata oznako sklada, delnica in ETC ne, oznako je mogoče izklopiti ali popraviti', () => {
  const vrste = [['AAA', 'IE00000000A1', 'ETF'], ['BBB', 'US00000000B2', 'COMMON'], ['CCC', 'IE00000000C3', 'ETC'], ['DDD', 'IE00000000D4', 'CLOSED-END FUND']];
  const izpiski = beri(izpisek({
    posli: vrste.flatMap(([o]) => [[o, '2025-02-03, 10:00:00', 10, 20], [o, '2025-06-03, 10:00:00', -10, 25]]),
    ostalo: ['Financial Instrument Information,Header,Asset Category,Symbol,Description,Conid,Security ID,Underlying,Listing Exch,Multiplier,Type,Code',
      ...vrste.map(([o, isin, vrsta], i) => `Financial Instrument Information,Data,Stocks,${o},PAPIR ${o},${i + 1},${isin},${o},IBIS,1,${vrsta},`)],
  }));
  const oznake = (dodatno = {}, moznosti = {}) => {
    const listi = popisniListi(racun({ ...prazno(), izpiski, ...dodatno }), 2025);
    const x = kdvpXml({ leto: 2025, listi, zavezanec: { davcna: '12345678' }, ...moznosti });
    return [...x.matchAll(/<Code>(\w+)<\/Code>.*?<IsFond>(\w+)<\/IsFond>/g)].map((m) => `${m[1]} ${m[2]}`).join(', ');
  };
  assert.equal(oznake(), 'AAA true, BBB false, CCC false, DDD true');
  assert.equal(oznake({}, { oznaciSklade: false }), 'AAA false, BBB false, CCC false, DDD false');
  assert.equal(oznake({ papirji: { IE00000000A1: { sklad: false }, US00000000B2: { sklad: true } } }), 'AAA false, BBB true, CCC false, DDD true');
});

test('ročno vpisan papir je sklad, če je v imenu ETF ali UCITS', () => {
  const k = racun(rocno([['X1', 'VZOREC SVETOVNI UCITS'], ['X2', 'VZOREC ETF ACC'], ['X3', 'FUNDING VZOREC PLC']].map(([oznaka, ime]) => posel('nakup', '2026-01-05', 1, 100, { oznaka, ime, isin: '' }))));
  assert.deepEqual(k.papirji.map((p) => p.sklad), [true, true, false]);
});

test('oznaka skladov je privzeto vključena, izklop se shrani', () => {
  assert.equal(uredi({}).oznaciSklade, true);
  assert.equal(uredi({ oznaciSklade: false }).oznaciSklade, false);
  assert.equal(izKopije(kopija({ ...prazno(), oznaciSklade: false })).oznaciSklade, false);
});

test('Doh-Div: šifre, manjkajoči naslov, različni številki istega dne, slovenski izplačevalec', () => {
  const rocneDividende = [
    { id: 'a', datum: '2026-05-05', oznaka: 'X', isin: 'US0000000001', valuta: 'EUR', bruto: 10.005, tuji: 1.5 },
    { id: 'b', datum: '2026-05-05', oznaka: 'Y', isin: 'IE0000000002', valuta: 'EUR', bruto: 5 },
    { id: 'c', datum: '2026-06-05', oznaka: 'Z', isin: 'SI0000000003', valuta: 'EUR', bruto: 7, tuji: 0 },
  ];
  const papirji = { IE0000000002: { sklad: true, placnik: { naslov: 'Dublin' } }, SI0000000003: { placnik: { id: '87654321', naslov: 'Ljubljana', ime: 'Z d.d.' } } };
  const k = racun({ ...prazno(), rocneDividende, papirji });
  const v = vrsticeDiv(k.dividende, k.podatki);
  assert.deepEqual(v.map((x) => [x.oznaka, x.vrsta, x.id, x.manjka.join()]), [['X', '1', '1', 'naslov'], ['Y', '4', '2', ''], ['Z', '1', '87654321', '']]);
  const x = divXml({ leto: 2026, vrstice: v, zavezanec: { davcna: '12345678' } });
  assert.match(x, /<Value>10\.01<\/Value><ForeignTax>1\.50<\/ForeignTax><SourceCountry>US<\/SourceCountry>/);
  assert.match(x, /<PayerTaxNumber>87654321<\/PayerTaxNumber><PayerName>Z d\.d\.<\/PayerName>/);
  assert.match(x, /<Value>7\.00<\/Value><SourceCountry>SI<\/SourceCountry>/);
});

test('Doh-Div: vpisana številka se istega dne ne ponovi, slovenski izplačevalec brez davčne številke ni popoln', () => {
  const izplacilo = (id, datum, oznaka, isin) => ({ id, datum, oznaka, isin, valuta: 'EUR', bruto: 10 });
  // W in X imata istega izplačevalca, zato tudi isto številko; Y je brez nje.
  const rocneDividende = [
    izplacilo('a', '2026-05-05', 'W', 'US0000000001'), izplacilo('b', '2026-05-05', 'X', 'US0000000002'), izplacilo('c', '2026-05-05', 'Y', 'IE0000000002'),
    izplacilo('d', '2026-06-05', 'X', 'US0000000002'), izplacilo('e', '2026-07-05', 'Z', 'SI0000000003'),
  ];
  const placnik = { id: '2', naslov: 'A' };
  const papirji = { US0000000001: { placnik }, US0000000002: { placnik }, SI0000000003: { placnik: { naslov: 'Ljubljana', ime: 'Z d.d.' } } };
  const k = racun({ ...prazno(), rocneDividende, papirji });
  const v = vrsticeDiv(k.dividende, k.podatki);
  const stevilke = v.filter((x) => x.datum === '2026-05-05').map((x) => x.id);
  assert.equal(new Set(stevilke).size, 3, stevilke.join());
  assert.equal(v.find((x) => x.datum === '2026-06-05').id, '2');
  assert.deepEqual(v.find((x) => x.oznaka === 'Z').manjka, ['davčna številka']);
});

test('shramba: kopija, poškodovan zapis, podatki za eDavke samo na željo', () => {
  const m = new Map();
  const shramba = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  assert.deepEqual(nalozi(shramba), prazno());
  const s = rocno([posel('nakup', '2026-01-05', 1, 100)], { zavezanec: { davcna: '12345678' } });
  assert.equal(shrani(s, shramba), true);
  assert.deepEqual(nalozi(shramba), { ...s, zavezanec: {} });
  shrani({ ...s, zapomni: true }, shramba);
  assert.equal(nalozi(shramba).zavezanec.davcna, '12345678');
  assert.deepEqual(izKopije(kopija(s)), { ...s, zavezanec: {} });
  assert.equal(izKopije('{"a":1}'), null);
  assert.equal(izKopije('ni json'), null);
  m.set(KLJUC, '{pokvarjeno');
  assert.deepEqual(nalozi(shramba), prazno());
  assert.equal(m.get(`${KLJUC}-poskodovano`), '{pokvarjeno');
  izbrisiPoskodovano(shramba);
  assert.equal(m.has(`${KLJUC}-poskodovano`), false);
  assert.equal(shrani(s, { setItem() { throw new Error('polno'); } }), false);
  assert.deepEqual(uredi({ izpiski: [{ od: 'x' }], rocni: [{ datum: '2026-01-05', kolicina: -1, cena: 1, oznaka: 'A' }], papirji: [] }), prazno());
});

test('dodajanje izpiskov: novejši Year to Date zamenja starega, isti ali krajši se ne podvoji', () => {
  const a = beri(izpisek({ do: 'June 30, 2025', posli: [['AAA', '2025-02-03, 10:00:00', 10, 20]] }));
  const b = beri(izpisek({ do: 'December 19, 2025', posli: [['AAA', '2025-02-03, 10:00:00', 10, 20], ['AAA', '2025-10-03, 10:00:00', 1, 20]] }));
  const drugRacun = beri(izpisek({ racun: 'U2222222', posli: [['AAA', '2025-02-03, 10:00:00', 10, 20]] }));
  const prvi = dodajIzpiske([], a);
  assert.deepEqual([prvi.dodani, prvi.izpiski.length], [1, 1]);
  const drugi = dodajIzpiske(prvi.izpiski, b);
  assert.deepEqual([drugi.zamenjani, drugi.izpiski.length, drugi.izpiski[0].do], [1, 1, '2025-12-19']);
  assert.equal(dodajIzpiske(drugi.izpiski, a).preskoceni, 1);
  assert.equal(dodajIzpiske(drugi.izpiski, drugRacun).izpiski.length, 2);
  // Če starejši izpisek pozna posel, ki ga novi nima, ostaneta oba.
  const brez = beri(izpisek({ posli: [['AAA', '2025-10-03, 10:00:00', 1, 20]] }));
  assert.equal(dodajIzpiske(a, brez).izpiski.length, 2);
});

// Kot shrani Excel v slovenskih nastavitvah (preizkušeno v Excelu 16): vsaka vrstica je v eni celici, vrstica z narekovaji
// dobi še zunanje, podpičje v kodi pa naredi nov stolpec.
const izExcela = (besedilo) => besedilo.split('\n').map((v) => {
  const celice = v.split(';').map((c) => (c.includes('"') ? `"${c.replaceAll('"', '""')}"` : c));
  return celice.length > 1 ? celice.join(';') : `${celice[0]}${celice[0].startsWith('"') ? '' : ';'}`;
}).join('\r\n');
const brezOsebnih = (besedilo) => besedilo.split('\n').filter((v) => !v.startsWith('Account Information') || v.includes('Base Currency')).join('\n');
const DIVIDENDE = ['Dividends,Header,Currency,Date,Description,Amount', 'Dividends,Data,USD,2025-03-01,BBB(US00000000B2) Cash Dividend USD 1 per Share (Ordinary Dividend),10'];

test('izpisek brez osebnih vrstic, shranjen v Beležnici ali Excelu, da iste posle in dividende', () => {
  const cel = izpisek({ posli: [['AAA', '2025-02-03, 10:00:00', '1,000', 28.1, 'O;P'], ['BBB', '2025-02-04, 11:00:00', 5, 182.75, 'O', 'USD']], ostalo: DIVIDENDE });
  // Tisočice v pomočniku ne znajo množiti, zato je znesek vpisan.
  const pravi = cel.replace(',NaN,', ',-28100,');
  const [a] = beri(pravi);
  assert.equal(a.posli[0].kolicina, 1000);
  assert.equal(a.posli[0].koda, 'O;P');
  for (const b of [brezOsebnih(pravi), izExcela(brezOsebnih(pravi)), brezOsebnih(pravi).split('\n').slice(1).join('\n')]) {
    const r = preberiIzpiske(b);
    assert.equal(r.napaka, null);
    assert.deepEqual(r.izpiski[0], { ...a, racun: '' });
  }
});

test('izpisek brez osnovne valute nima gotovine, ker valute ni mogoče uganiti', () => {
  const denar = ['Cash Report,Header,Currency Summary,Currency,Total,Securities,Futures,', 'Cash Report,Data,Ending Cash,Base Currency Summary,250,250,0,'];
  assert.equal(beri(izpisek({ ostalo: denar }))[0].gotovina, 250);
  const brez = izpisek({ ostalo: denar }).split('\n').filter((v) => !v.startsWith('Account Information')).join('\n');
  assert.equal(beri(brez)[0].gotovina, null);
});

test('spremenjena datoteka je zavrnjena in pove razlog, nič ne izpade potihem', () => {
  const cel = izpisek({ posli: [['AAA', '2025-02-03, 10:00:00', 10, 20]], ostalo: DIVIDENDE });
  const napaka = (b) => { const r = preberiIzpiske(b); assert.equal(r.izpiski.length, 0); return r.napaka; };
  // Razdeljeno v stolpce: Excel iz cene 28.1 naredi datum.
  assert.match(napaka(cel.replaceAll(',', ';')), /stolpce/);
  assert.match(napaka(cel.split('\n').slice(3).join('\n').replaceAll(',', ';')), /stolpce/);
  assert.match(napaka(cel.replace('USD,2025-03-01', 'USD,3/1/2025')), /datum ali znesek \(vrstica 12\)/);
  assert.match(napaka(cel.replace('2025-02-03, 10:00:00', '3. 02. 2025 10:00')), /datum ali znesek \(vrstica 7\)/);
  assert.match(napaka(cel.split('\n').filter((v) => !v.startsWith('Statement')).join('\n')), /Statement/);
  assert.match(napaka(cel.split('\n').filter((v) => !v.startsWith('Trades,Header')).join('\n')), /Trades,Header/);
});

test('datoteka: UTF-8, zapis Windows in Unicode iz Beležnice; zvezek Excel ni besedilo', () => {
  assert.equal(izBajtov(new TextEncoder().encode('\uFEFFdružba')), 'družba');
  assert.equal(izBajtov(Uint8Array.from([0x64, 0x72, 0x75, 0x9e, 0x62, 0x61])), 'družba');
  assert.equal(izBajtov(Uint8Array.from([0xff, 0xfe, 0x7e, 0x01])), 'ž');
  assert.equal(izBajtov(Uint8Array.from([0x50, 0x4b, 3, 4])), null);
});

test('izpiska brez številke računa: isti se ne podvoji, različna računa ostaneta oba', () => {
  const stanja = (oznaka, n) => ['Open Positions,Header,DataDiscriminator,Asset Category,Currency,Symbol,Quantity,Mult,Cost Price,Cost Basis,Close Price,Value,Unrealized P/L,Code', `Open Positions,Data,Summary,Stocks,EUR,${oznaka},${n},1,1,1,20,1,0,`];
  const cel = izpisek({ posli: [['AAA', '2025-02-03, 10:00:00', 10, 20]], ostalo: stanja('AAA', 10) });
  const a = beri(brezOsebnih(cel));
  assert.equal(dodajIzpiske(a, beri(brezOsebnih(cel))).izpiski.length, 1);
  assert.equal(dodajIzpiske(beri(cel), a).izpiski.length, 1);
  const drugi = beri(brezOsebnih(izpisek({ ostalo: stanja('BBB', 5) })));
  const oba = dodajIzpiske(a, drugi).izpiski;
  assert.equal(oba.length, 2);
  const stanje = { ...prazno(), izpiski: oba, rocni: [] };
  // Stanji obeh računov se seštejeta: pri BBB manjka posel, AAA se ujema.
  assert.match(preverbe(racun(stanje), stanje, 2025).find((x) => x.id === 'stanje').opis, /BBB/);
});

test('polja po letih: ustvarjena in iz izpiskov, izpisek čez dve leti je pri obeh', () => {
  assert.deepEqual(letaOd(2024, 2026), [2024, 2025, 2026]);
  const izpiski = beri(izpisek({ od: 'July 1, 2023', do: 'June 30, 2024' }));
  const p = poljaLet({ leta: [2025, 2022], izpiski });
  assert.deepEqual(p.map((x) => [x.leto, x.izpiski.length]), [[2022, 0], [2023, 1], [2024, 1], [2025, 0]]);
  assert.deepEqual(p.map((x) => stanjeLeta(x, '2025-12-22')), ['manjka', 'cel', 'delno', 'manjka']);
  // Tekoče leto še ni končano, zato je izpisek do danes dovolj.
  assert.equal(stanjeLeta({ leto: 2025, izpiski: beri(izpisek({ do: 'December 19, 2025' })) }, '2025-12-22'), 'cel');
  assert.equal(stanjeLeta({ leto: 2025, izpiski: beri(izpisek({ do: 'December 19, 2025' })) }, '2026-01-10'), 'delno');
});

test('besedilo za leto: pravo leto se prebere, napačno je zavrnjeno in pove, kam sodi', () => {
  const cel = izpisek({ posli: [['AAA', '2025-02-03, 10:00:00', 10, 28.1]] });
  const r = izpiskiZaLeto(cel.replaceAll('\n', '\r\n'), 2025);
  assert.deepEqual([r.napaka, r.izpiski.length, r.osebno], [null, 1, true]);
  assert.equal(izpiskiZaLeto(brezOsebnih(cel), 2025).osebno, false);
  const n = izpiskiZaLeto(cel, 2024);
  assert.equal(n.izpiski.length, 0);
  assert.match(n.napaka, /leto 2025, polje pa je za leto 2024/);
  assert.match(izpiskiZaLeto('nekaj drugega', 2025).napaka, /ni izpisek IBKR/);
  assert.match(izpiskiZaLeto('  \n', 2025).napaka, /prazno/);
});

test('besedilo, kopirano iz celic v Excelu: odvečni tabulatorji ne motijo, razdeljeno v stolpce je zavrnjeno', () => {
  const cel = izpisek({ posli: [['AAA', '2025-02-03, 10:00:00', 10, 28.1, 'O;P']] });
  const kopirano = cel.split('\n').map((v) => (v.includes(';') ? v.replace(';', '\t') : `${v}\t`)).join('\r\n');
  assert.deepEqual(beri(kopirano), beri(cel));
  assert.match(preberiIzpiske(cel.replaceAll(',', '\t')).napaka, /stolpce/);
});

test('prazno polje za leto je opozorilo, shramba leta ohrani in napačna izpusti', () => {
  const s = { ...prazno(), leta: [2024, 2025], izpiski: beri(izpisek()) };
  const izpisekOk = (x) => preverbe(racun(x), x, 2025).find((p) => p.id === 'izpisek');
  assert.match(izpisekOk(s).opis, /leto 2024 je prazno/);
  assert.equal(izpisekOk({ ...s, leta: [2025] }).ok, true);
  assert.deepEqual(izKopije(kopija(s)).leta, [2024, 2025]);
  assert.deepEqual(uredi({ leta: [2025, '2024', 2023, 2025, 99999, null] }).leta, [2023, 2025]);
  assert.deepEqual(uredi({}).leta, []);
});
