import { Button, Card, Notice, PageHeader, SectionHeader } from '../../sledilnik/ui.jsx';
import { prenesi, prenesiExcel } from '../izvoz.js';
import { cena, sklon } from '../oblike.js';
import { slDatum } from '../racun/datumi.js';
import { jePrazno, kopija } from '../racun/shramba.js';
import { brezTecaja } from '../racun/preverbe.js';
import { potrebniTecaji, preberiTecaje, tecajnica, zadnjiDan } from '../racun/tecaji.js';
import { GumbDatoteka, Ikona, NavodiloIbkr, Oznaka, Tabela, Uvoz } from '../skupno.jsx';

const SEZNAM_BSI = 'https://www.bsi.si/_data/tecajnice/dtecbs-l.xml';

function Izpiski({ o }) {
  const { izpiski } = o.stanje;
  return (
    <Card>
      <SectionHeader title="Izpiski IBKR" subtitle="Nov izpisek istega obdobja zamenja starega, podvojeni posli štejejo enkrat." />
      {o.vPrimeru ? <Notice>V primeru uvoza ni. Zapri primer in dodaj svoje izpiske.</Notice> : <Uvoz o={o} />}
      {izpiski.length > 0 && (
        <ul className="dv-seznam">
          {izpiski.map((iz) => (
            <li key={`${iz.racun}${iz.od}${iz.do}`}>
              <span>
                <b>{slDatum(iz.od)} do {slDatum(iz.do)}</b>
                <small>{iz.racun && `račun …${iz.racun}, `}{sklon(iz.posli.length, 'posel', 'posla', 'posli', 'poslov')}, {sklon(iz.dividende.length, 'vrstica dividend', 'vrstici dividend', 'vrstice dividend', 'vrstic dividend')}</small>
              </span>
              <button type="button" className="sl-iconbtn" aria-label={`Odstrani izpisek ${slDatum(iz.od)} do ${slDatum(iz.do)}`} onClick={() => o.spremeni({ izpiski: izpiski.filter((x) => x !== iz) }, 'Izpisek je odstranjen.')}><Ikona ime="brisi" velikost={17} /></button>
            </li>
          ))}
        </ul>
      )}
      <NavodiloIbkr odprto={izpiski.length === 0} />
    </Card>
  );
}

function Tecaji({ o }) {
  const dodani = Object.entries(o.stanje.tecaji).flatMap(([valuta, dnevi]) => (Object.keys(dnevi).length ? [{ valuta, dni: Object.keys(dnevi).sort() }] : []));
  const doDne = zadnjiDan(tecajnica(o.vgrajeni));
  async function nalozi([datoteka]) {
    const novi = datoteka ? preberiTecaje(await datoteka.text()) : {};
    const potrebni = potrebniTecaji(novi, o.vgrajeni, new Set(brezTecaja(o.knjiga).map((x) => x.valuta)));
    if (Object.keys(potrebni).length) o.dodajTecaje(potrebni);
    else o.sporoci(Object.keys(novi).length ? 'V datoteki ni tečajev, ki bi jih tvoji posli še potrebovali.' : 'V datoteki ni tečajev. Naloži seznam Banke Slovenije (XML) ali ECB (CSV).');
  }
  return (
    <Card>
      <SectionHeader title="Devizni tečaji" subtitle={doDne ? `Vgrajeni so uradni tečaji 13 valut od 2. 1. 2015 do ${slDatum(doDne)}.` : 'Vgrajenih tečajev ni bilo mogoče naložiti.'} />
      <p className="dv-besedilo">Za novejše ali starejše posle in druge valute prenesi <a className="sl-link" href={SEZNAM_BSI} target="_blank" rel="noreferrer">seznam tečajev Banke Slovenije</a> in datoteko naloži tukaj, ali pa tečaj vpiši ročno.</p>
      <div className="dv-gumbi">
        <GumbDatoteka variant="secondary" sprejmi=".xml,.csv" onDatoteke={nalozi}>Naloži tečaje</GumbDatoteka>
        <Button variant="ghost" onClick={() => o.odpri({ vrsta: 'tecaj' })}>Vpiši tečaj</Button>
      </div>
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
      <Izpiski o={o} />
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
