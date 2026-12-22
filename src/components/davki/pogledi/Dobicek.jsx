import { Card, Notice, PageHeader, SectionHeader, Stats, Tag } from '../../sledilnik/ui.jsx';
import { prenesi } from '../izvoz.js';
import { cena4, eur, kolicina, odstotek, sklon } from '../oblike.js';
import { rokOddaje, slDatum } from '../racun/datumi.js';
import { deliLeta, popisniListi, poStopnjah, povzetekLeta } from '../racun/kdvp.js';
import { PRVO_LETO_STOPENJ } from '../racun/pravila.js';
import { preverbe } from '../racun/preverbe.js';
import { kdvpXml } from '../racun/xml.js';
import { Ikona, IzbiraLeta, Oddaja, Tabela } from '../skupno.jsx';
import { Znesek } from './Pregled.jsx';

// Kam po rešitev, če kontrola najde težavo.
const RESITEV = { izpisek: 'podatki', branje: 'posli', pokritje: 'posli', stanje: 'posli', tecaji: 'podatki', okno: 'podatki', isin: 'posli' };

function Kontrole({ kontrole }) {
  const zaPreveriti = kontrole.filter((k) => !k.ok).length;
  return (
    <Card>
      <SectionHeader title="Kontrole pred oddajo" action={<Tag color={zaPreveriti ? 'var(--sl-warn)' : 'var(--sl-in)'}>{zaPreveriti ? `za preveriti: ${zaPreveriti}` : 'vse v redu'}</Tag>} />
      <ul className="dv-kontrole">
        {kontrole.map((k) => (
          <li key={k.id} className={k.ok ? undefined : 'dv-preveri'}>
            <span className="dv-kontrola-ikona"><Ikona ime={k.ok ? 'vredu' : 'preveri'} velikost={15} /></span>
            <b>{k.ime}<span className="dv-skrito">{k.ok ? ', v redu' : ', preveri'}</span></b>
            <span>{k.opis} {!k.ok && RESITEV[k.id] && <a className="sl-link" href={`#${RESITEV[k.id]}`}>Popravi</a>}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PopisniList({ o, listi }) {
  const vse = o.stanje.nakupi === 'zaloga';
  const nakup = (v) => v.vrsta === 'nakup';
  return (
    <Card padding="0">
      <div className="dv-glava">
        <SectionHeader
          title="Popisni list" subtitle="Stolpci imajo enake številke kot v eDavkih. Zneski so v evrih na enoto, brez provizij. Stolpec 5 (davek na dediščine in darila) je 0."
          action={(
            <div className="sl-seg" role="group" aria-label="Kaj je vpisano pri nakupu">
              {[['prodano', 'Prodani del'], ['zaloga', 'Vsa zaloga']].map(([id, ime]) => <button key={id} type="button" aria-pressed={o.stanje.nakupi === id} onClick={() => o.spremeni({ nakupi: id })}>{ime}</button>)}
            </div>
          )}
        />
      </div>
      <Tabela
        opis="Popisni list" skupine={listi.map((l) => ({ id: l.kljuc, glava: `${l.oznaka}, ${l.isin || 'brez ISIN'}, ${l.ime}${l.sklad ? ' (sklad)' : ''}`, vrstice: l.vrstice }))} kljuc={(v) => v.zap}
        stolpci={[
          { ime: 'Zap. št.', v: (v) => v.zap },
          { stolpec: 1, ime: 'Datum pridobitve', v: (v) => (nakup(v) ? slDatum(v.datum) : '') },
          { stolpec: 2, ime: 'Način', v: (v) => (nakup(v) ? v.nacin : '') },
          { stolpec: 3, ime: 'Količina', st: true, v: (v) => (nakup(v) ? kolicina(v.kolicina) : '') },
          { stolpec: 4, ime: 'Nabavna vrednost', st: true, v: (v) => (nakup(v) ? cena4(v.cena) : '') },
          { stolpec: 6, ime: 'Datum odsvojitve', v: (v) => (nakup(v) ? '' : slDatum(v.datum)) },
          { stolpec: 7, ime: 'Količina odsvojenega', st: true, v: (v) => (nakup(v) ? '' : kolicina(v.kolicina)) },
          { stolpec: 8, ime: 'Zaloga', st: true, v: (v) => kolicina(v.zaloga) },
          { stolpec: 9, ime: 'Vrednost ob odsvojitvi', st: true, v: (v) => (nakup(v) ? '' : cena4(v.cena)) },
          { stolpec: 10, ime: 'Izguba šteje', v: (v) => (nakup(v) ? '' : v.steje ? 'DA' : 'NE') },
          { ime: 'Dobiček ali izguba', st: true, v: (v) => (nakup(v) ? '' : <Znesek x={v.rezultat} />) },
        ]}
      />
      <div className="dv-opombe">
        <p>{vse
          ? 'Pri nakupu je vpisana vsa količina, ki je bila na začetku leta še v lasti, in vsi nakupi leta. Zaloga na koncu je dejansko stanje. Tako je v primeru FURS.'
          : 'Pri nakupu je vpisan samo del, ki je bil prodan v tem letu, zato je zaloga na koncu 0. Davek je pri obeh načinih enak.'}
        </p>
        <p>Stolpec 10: NE pomeni, da izguba ne šteje, ker je bil isti papir kupljen v 30 dneh pred prodajo ali po njej. Nakupe družinskih članov upoštevaj posebej, ker jih tu ni. Pri dobičku stolpec nima vpliva.</p>
      </div>
    </Card>
  );
}

export default function Dobicek({ o }) {
  const { knjiga, stanje, leto } = o;
  const p = povzetekLeta(knjiga, leto);
  const listi = popisniListi(knjiga, leto, stanje);
  const stopnje = poStopnjah(deliLeta(knjiga, leto));
  const vLetu = leto >= PRVO_LETO_STOPENJ;
  const kontrole = preverbe(knjiga, stanje, leto);

  return (
    <>
      <PageHeader title="Dobiček iz prodaje" subtitle={`Obrazec Doh-KDVP za leto ${leto}. Rok za oddajo v eDavkih je ${slDatum(rokOddaje(leto))}.`} action={<IzbiraLeta o={o} />} />
      {listi.length > 0 ? (
        <>
          <Stats items={[
            { label: 'Dobički', value: eur(p.dobicki), sub: `${sklon(p.prodaj, 'prodaja', 'prodaji', 'prodaje', 'prodaj')} za ${eur(p.vrednost)}` },
            { label: 'Izgube, ki štejejo', value: eur(p.stejejo), sub: 'zmanjšajo davčno osnovo' },
            { label: 'Izgube, ki ne štejejo', value: eur(p.neStejejo), sub: 'zaradi pravila 30 dni' },
            { label: 'Normirani stroški', value: eur(p.normirani), sub: 'priznani namesto provizij' },
            { label: 'Davčna osnova', value: eur(p.osnova), sub: 'po stroških in izgubah' },
            { label: 'Ocena davka', value: vLetu ? eur(p.davek) : 'ni znano', sub: vLetu ? 'znesek določi FURS z odločbo' : 'takrat so veljale druge stopnje' },
          ]} />
          {p.oproscene > 0 && <Notice>Del prodaj je po 15 letih imetništva. Zanje davka ni in jih v popisnem listu ni.</Notice>}
        </>
      ) : <Notice>V letu {leto} ni prodaj, ki jih je treba napovedati v obrazcu Doh-KDVP.</Notice>}
      <Kontrole kontrole={kontrole} />
      {listi.length > 0 && (
        <>
          <PopisniList o={o} listi={listi} />
          {vLetu && stopnje.length > 0 && (
            <Card padding="0">
              <div className="dv-glava"><SectionHeader title="Davek po stopnjah" subtitle="Stopnja je odvisna od dopolnjenih let imetništva. Izgube zmanjšajo osnovo pri vseh stopnjah v enakem razmerju." /></div>
              <Tabela
                opis="Davek po stopnjah" vrstice={stopnje} kljuc={(s) => s.stopnja}
                stolpci={[
                  { ime: 'Stopnja', v: (s) => odstotek(s.stopnja).replace(',0', '') },
                  { ime: 'Osnova pred izgubami', st: true, v: (s) => eur(s.osnova) },
                  { ime: 'Osnova po izgubah', st: true, v: (s) => eur(s.poIzgubah) },
                  { ime: 'Davek', st: true, v: (s) => eur(s.davek) },
                ]}
                noga={['Skupaj', eur(p.pozitivne), eur(p.osnova), eur(p.davek)]}
              />
            </Card>
          )}
          <Oddaja
            o={o} obrazec="Doh-KDVP" opis={`${sklon(listi.length, 'papir', 'papirja', 'papirji', 'papirjev')} v popisnem listu za leto ${leto}. Obrazec oddaš in podpišeš v eDavkih.`}
            naredi={(zavezanec) => prenesi(`Doh-KDVP-${leto}.xml`, kdvpXml({ leto, listi, zavezanec, oznaciSklade: stanje.oznaciSklade }), 'application/xml')}
            opozorilo={kontrole.some((k) => k.id === 'pokritje' && !k.ok) && 'Pri nekaterih prodajah manjkajo nakupi, zato popisni list morda ni popoln. Pred oddajo jih dodaj v zavihku Podatki ali Posli.'}
            izbire={listi.some((l) => l.sklad) && (
              <label className="dv-kljukica">
                <input type="checkbox" checked={stanje.oznaciSklade} onChange={(e) => o.spremeni({ oznaciSklade: e.target.checked })} />
                <span>Sklade in ETF v datoteki označi kot sklad, kot določa shema eDavkov. Na davek ne vpliva. Če eDavki datoteke ne sprejmejo, odznači in jo prenesi znova.</span>
              </label>
            )}
            koraki={[
              'Prenesi datoteko XML.',
              <>V eDavkih izberi <b>Dokument &gt; Uvoz</b> in izberi preneseno datoteko.</>,
              <>Pri vsakem papirju klikni <b>Izračun</b> in preveri, da je zaloga na koncu {stanje.nakupi === 'zaloga' ? 'enaka tvojemu stanju' : '0'}.</>,
              'Preveri podatke, obrazec podpiši in oddaj. Izpiske borznika shrani, ker jih FURS lahko zahteva.',
            ]}
          />
        </>
      )}
    </>
  );
}
