import { useState } from 'react';
import { Button, Card, Notice, PageHeader, SectionHeader } from '../../sledilnik/ui.jsx';
import { prenesi, prenesiExcel } from '../izvoz.js';
import { cena, sklon } from '../oblike.js';
import { izBajtov } from '../racun/csv.js';
import { slDatum } from '../racun/datumi.js';
import { jePrazno, kopija } from '../racun/shramba.js';
import { brezTecaja } from '../racun/preverbe.js';
import { potrebniTecaji, preberiPreglednicoTecajev, preberiTecaje, tecajnica, zadnjiDan } from '../racun/tecaji.js';
import { IzpiskiPoLetih } from '../izpiski.jsx';
import { GumbDatoteka, Ikona, Oznaka, Tabela } from '../skupno.jsx';

const SEZNAM_BSI = 'https://www.bsi.si/_data/tecajnice/dtecbs-l.xml';

// Datoteka tečajev v { tecaji } ali { napaka }.
function izDatoteke(bajti) {
  const besedilo = izBajtov(bajti);
  if (besedilo === null) return { napaka: 'To je zvezek Excel. V Excelu izberi Shrani kot in vrsto CSV, nato naloži novo datoteko.' };
  const seznam = preberiTecaje(besedilo);
  if (Object.keys(seznam).length) return { tecaji: seznam };
  const { tecaji, napake } = preberiPreglednicoTecajev(besedilo);
  if (!Object.keys(tecaji).length) return { napaka: 'V datoteki ni tečajev v znani obliki. Oblike so opisane spodaj, pod Kako do datoteke s tečaji.' };
  if (napake.length) return { napaka: `Vrstica ${napake[0]} ni jasna${napake.length > 1 ? `, takih vrstic je ${napake.length}` : ''}. Nič ni dodano. Vsaka vrstica potrebuje datum, valuto in tečaj, na primer 21. 12. 2026;USD;1,0707. Tisočic ne ločuj s piko.` };
  return { tecaji };
}

function NavodiloTecaji() {
  return (
    <details className="dv-podrobno">
      <summary>Kako do datoteke s tečaji</summary>
      <ol className="dv-koraki">
        <li><a className="sl-link" href={SEZNAM_BSI} target="_blank" rel="noreferrer">Seznam tečajev Banke Slovenije</a> klikni z <b>desno tipko</b> in izberi <b>Shrani povezavo kot</b> (Save link as). Ob navadnem kliku brskalnik datoteko samo odpre in je ne shrani.</li>
        <li>Shrani jo na računalnik. Ime je <b>dtecbs-l.xml</b>, velika je približno 8 MB. Odpirati je ni treba.</li>
        <li>Tukaj klikni <b>Naloži tečaje</b> in izberi to datoteko.</li>
      </ol>
      <p className="dv-besedilo dv-podnaslov">Oblike, ki jih izdelek prebere</p>
      <ul className="dv-tocke">
        <li><b>XML Banke Slovenije</b> (dtecbs-l.xml), brez sprememb.</li>
        <li><b>XML ali CSV Evropske centralne banke</b>, brez sprememb. Datoteko zip prej razširi.</li>
        <li><b>Tvoja preglednica CSV</b> s tremi stolpci: datum, valuta, tečaj. Tečaj pove, koliko enot valute je vreden 1 EUR. V Excelu jo shrani kot CSV.</li>
      </ul>
      <pre className="dv-zgled">{'datum;valuta;tečaj\n21. 12. 2026;USD;1,0707\n22. 12. 2026;USD;1,0712'}</pre>
      <p className="dv-besedilo">Števila v zgledu so samo za prikaz oblike.</p>
    </details>
  );
}

function Tecaji({ o }) {
  const [izid, setIzid] = useState(null);
  const dodani = Object.entries(o.stanje.tecaji).flatMap(([valuta, dnevi]) => (Object.keys(dnevi).length ? [{ valuta, dni: Object.keys(dnevi).sort() }] : []));
  const doDne = zadnjiDan(tecajnica(o.vgrajeni));
  const manjkajo = brezTecaja(o.knjiga);
  const imaPosle = o.knjiga.papirji.length > 0;
  async function nalozi([datoteka]) {
    if (!datoteka) return;
    const { tecaji, napaka } = izDatoteke(new Uint8Array(await datoteka.arrayBuffer()));
    if (napaka) { setIzid({ ton: 'bad', besedilo: napaka }); return; }
    const potrebni = potrebniTecaji(tecaji, o.vgrajeni, new Set(manjkajo.map((x) => x.valuta)));
    setIzid(Object.keys(potrebni).length ? null : { ton: 'info', besedilo: 'Datoteka je prebrana, a ni dodala ničesar: tečaji iz nje so že vgrajeni ali pa jih tvoji posli ne potrebujejo.' });
    if (Object.keys(potrebni).length) o.dodajTecaje(potrebni);
  }
  return (
    <Card>
      <SectionHeader title="Devizni tečaji" subtitle={doDne ? `Vgrajeni so uradni tečaji 13 valut od 2. 1. 2015 do ${slDatum(doDne)}.` : 'Vgrajenih tečajev ni bilo mogoče naložiti.'} />
      {imaPosle && (manjkajo.length
        ? <Notice tone="warn">Manjka tečaj {manjkajo[0].valuta} za {slDatum(manjkajo[0].datum)}{manjkajo.length > 1 && ` in še ${manjkajo.length - 1}`}. Naloži datoteko ali ga vpiši.</Notice>
        : <Notice tone="good">Tvojim poslom ne manjka noben tečaj. Nalagati ni treba ničesar.</Notice>)}
      <p className="dv-besedilo">Datoteko naloži samo, če tečaj manjka: pri novejših ali starejših poslih in pri drugih valutah.</p>
      <div className="dv-gumbi">
        <GumbDatoteka variant="secondary" sprejmi=".xml,.csv" onDatoteke={nalozi}>Naloži tečaje</GumbDatoteka>
        <Button variant="ghost" onClick={() => o.odpri({ vrsta: 'tecaj' })}>Vpiši tečaj</Button>
      </div>
      {izid && <div className="dv-izid"><Notice tone={izid.ton} onClose={() => setIzid(null)}>{izid.besedilo}</Notice></div>}
      <NavodiloTecaji />
      {dodani.length > 0 && (
        <ul className="dv-seznam">
          {dodani.map(({ valuta, dni }) => (
            <li key={valuta}>
              <span><b>{valuta}</b><small>{sklon(dni.length, 'dodan dan', 'dodana dneva', 'dodani dnevi', 'dodanih dni')}, zadnji {slDatum(dni.at(-1))}</small></span>
              <button type="button" className="sl-iconbtn" aria-label={`Odstrani dodane tečaje ${valuta}`} onClick={() => o.spremeni((s) => ({ tecaji: Object.fromEntries(Object.entries(s.tecaji).filter(([v]) => v !== valuta)) }), 'Dodani tečaji so odstranjeni.')}><Ikona ime="brisi" velikost={17} /></button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Podatki({ o }) {
  const { stanje, knjiga } = o;
  const papirji = knjiga.papirji.map((p) => ({ ...p, nalozba: knjiga.pregled.nalozbe.find((n) => n.kljuc === p.kljuc) }));
  const prazno = jePrazno(stanje);
  return (
    <>
      <PageHeader title="Podatki" subtitle="Izpiski, cene, tečaji in varnostna kopija. Vse je shranjeno samo v tem brskalniku." />
      <IzpiskiPoLetih o={o} />
      {papirji.length > 0 && (
        <Card padding="0">
          <div className="dv-glava"><SectionHeader title="Cene in izjeme" subtitle="Cena iz zadnjega izpiska se vzame sama. Izberi oznako, da jo spremeniš ali papir izločiš iz Doh-KDVP." /></div>
          <Tabela
            opis="Cene in izjeme" vrstice={papirji} kljuc={(p) => p.kljuc}
            stolpci={[
              { ime: 'Papir', v: (p) => <Oznaka ime={p.ime} onClick={() => o.odpri({ vrsta: 'papir', kljuc: p.kljuc })}>{p.oznaka}</Oznaka> },
              { ime: 'Ime', v: (p) => p.ime },
              { ime: 'ISIN', v: (p) => p.isin || <span className="dv-minus">manjka</span> },
              { ime: 'Zadnja cena v EUR', st: true, v: (p) => cena(p.nalozba?.cena) || (p.nalozba?.odprto ? 'ni znano' : '') },
              { ime: 'Vrsta', v: (p) => (p.sklad ? 'sklad' : 'delnica') },
              { ime: 'Doh-KDVP', v: (p) => (p.vKdvp ? 'da' : 'ne') },
            ]}
          />
        </Card>
      )}
      <Tecaji o={o} />
      <Card>
        <SectionHeader title="Varnostna kopija" subtitle="Če izbrišeš podatke brskalnika, se izbrišejo tudi ti. Kopija jih vrne na tej ali drugi napravi." />
        {o.vPrimeru ? <Notice>V primeru kopije ni. Na voljo bo pri tvojih podatkih.</Notice> : (
          <div className="dv-gumbi">
            <Button disabled={prazno} onClick={() => prenesi(`nalozbe-in-davek-kopija-${o.danes}.json`, kopija(stanje), 'application/json')}>Prenesi kopijo</Button>
            <GumbDatoteka variant="secondary" sprejmi=".json,application/json" onDatoteke={o.uvoziKopijo}>Uvozi kopijo</GumbDatoteka>
            <Button variant="secondary" disabled={prazno} onClick={() => prenesiExcel(knjiga, o.leto, stanje)}>Izvozi v Excel</Button>
            <Button variant="danger" disabled={prazno} onClick={() => o.odpri({ vrsta: 'izbris' })}>Izbriši vse</Button>
          </div>
        )}
      </Card>
    </>
  );
}
