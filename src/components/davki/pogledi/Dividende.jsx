import { Button, Card, Notice, PageHeader, SectionHeader, Stats, Tag } from '../../sledilnik/ui.jsx';
import { prenesi } from '../izvoz.js';
import { eur, odstotek, sklon, tecaj, znesek } from '../oblike.js';
import { rokOddaje, slDatum } from '../racun/datumi.js';
import { dividendeLeta } from '../racun/dividende.js';
import { vrsticObresti } from '../racun/preverbe.js';
import { divXml, vrsticeDiv } from '../racun/xml.js';
import { IzbiraLeta, Oddaja, Oznaka, Tabela } from '../skupno.jsx';

export default function Dividende({ o }) {
  const { knjiga, stanje, leto } = o;
  const d = dividendeLeta(knjiga.dividende, leto);
  const zaXml = vrsticeDiv(d.vrstice, knjiga.podatki);
  const izplacevalci = [...new Map(zaXml.map((v) => [v.kljuc, v])).values()];
  const brezPodatkov = izplacevalci.filter((v) => v.manjka.length);
  const brezTecaja = d.vrstice.filter((v) => v.tecaj == null);
  const uredi = (v) => o.odpri({ vrsta: 'dividenda', zapis: stanje.rocneDividende.find((r) => r.id === v.rocni) });

  return (
    <>
      <PageHeader title="Dividende" subtitle={`Obrazec Doh-Div za leto ${leto}. Rok za oddajo v eDavkih je ${slDatum(rokOddaje(leto))}.`} action={<IzbiraLeta o={o} />} />
      {d.vrstice.length > 0 ? (
        <Stats items={[
          { label: 'Bruto dividende', value: eur(d.bruto), sub: 'ta znesek se napove' },
          { label: 'Tuji davek', value: eur(d.tuji), sub: 'odtegnjen v tujini' },
          { label: 'Neto prejeto', value: eur(d.neto), sub: 'po tujem davku' },
          { label: 'Ocena doplačila', value: eur(d.doplacilo), sub: '25 % minus tuji davek, če ga FURS prizna' },
        ]} />
      ) : <Notice>V letu {leto} ni izplačanih dividend.</Notice>}
      {brezTecaja.length > 0 && <Notice tone="warn" action={<a className="sl-link" href="#podatki">Dodaj tečaj</a>}>Manjka tečaj {brezTecaja[0].valuta} za {slDatum(brezTecaja[0].datum)}, zato izplačilo ni všteto.</Notice>}
      {vrsticObresti(stanje.izpiski, leto) > 0 && <Notice>V izpisku so tudi obresti. Napovejo se v obrazcu Doh-Obr, ki ga ta izdelek ne pripravi.</Notice>}
      <Card padding="0">
        <div className="dv-glava"><SectionHeader title="Izplačila" subtitle="Zneski so preračunani po tečaju na dan izplačila." action={<Button size="sm" variant="secondary" onClick={() => o.odpri({ vrsta: 'dividenda' })}>Dodaj dividendo</Button>} /></div>
        {d.vrstice.length > 0 && (
          <Tabela
            opis="Izplačila" vrstice={d.vrstice} kljuc={(v) => v.id}
            stolpci={[
              { ime: 'Datum', v: (v) => slDatum(v.datum) },
              { ime: 'Papir', v: (v) => (v.rocni ? <Oznaka ime={v.ime} onClick={() => uredi(v)}>{v.oznaka}</Oznaka> : <span title={v.ime}>{v.oznaka}</span>) },
              { ime: 'Bruto', st: true, v: (v) => eur(v.bruto) },
              { ime: 'Tuji davek', st: true, v: (v) => <>{eur(v.tuji)} <small>{v.bruto > 0 && v.tuji > 0 ? odstotek(v.tuji / v.bruto) : ''}</small></> },
              { ime: 'Neto', st: true, v: (v) => eur(v.neto) },
              { ime: 'Bruto v valuti', st: true, v: (v) => `${znesek(v.brutoValuta)} ${v.valuta}` },
              { ime: 'Tečaj', st: true, v: (v) => (v.valuta === 'EUR' ? '' : tecaj(v.tecaj) || 'manjka') },
              { ime: 'Država', v: (v) => v.drzava },
            ]}
          />
        )}
      </Card>
      {zaXml.length > 0 && (
        <>
          <Card padding="0">
            <div className="dv-glava"><SectionHeader title="Izplačevalci" subtitle="Naziv, naslov in država so v obrazcu obvezni. Izberi oznako in vpiši, kar manjka. Velja za vsa leta." action={<Tag color={brezPodatkov.length ? 'var(--sl-warn)' : 'var(--sl-in)'}>{brezPodatkov.length ? `za dopolniti: ${brezPodatkov.length}` : 'vse izpolnjeno'}</Tag>} /></div>
            <Tabela
              opis="Izplačevalci" vrstice={izplacevalci} kljuc={(v) => v.kljuc}
              stolpci={[
                { ime: 'Papir', v: (v) => <Oznaka ime={v.ime} onClick={() => o.odpri({ vrsta: 'papir', kljuc: v.kljuc })}>{v.oznaka}</Oznaka> },
                { ime: 'Manjka', v: (v) => (v.manjka.length ? <span className="dv-minus">{v.manjka.join(', ')}</span> : <span className="dv-bledo">nič</span>) },
                { ime: 'Naziv', v: (v) => v.ime },
                { ime: 'Naslov', v: (v) => v.naslov },
                { ime: 'Država', v: (v) => v.drzava },
                { ime: 'Vrsta', v: (v) => (v.vrsta === '4' ? '4, sklad' : '1, dividenda') },
              ]}
            />
          </Card>
          <Oddaja
            o={o} obrazec="Doh-Div" opis={`${sklon(zaXml.length, 'izplačilo', 'izplačili', 'izplačila', 'izplačil')} za leto ${leto}. Obrazec oddaš in podpišeš v eDavkih.`}
            ovira={brezPodatkov.length > 0 && `Najprej dopolni podatke o izplačevalcih: ${brezPodatkov.map((v) => `${v.oznaka} (${v.manjka.join(', ')})`).join(', ')}.`}
            naredi={(zavezanec) => prenesi(`Doh-Div-${leto}.xml`, divXml({ leto, vrstice: zaXml, zavezanec }), 'application/xml')}
            koraki={[
              'Prenesi datoteko XML.',
              <>V eDavkih izberi <b>Dokument &gt; Uvoz</b> in izberi preneseno datoteko.</>,
              'Če uveljavljaš tuji davek, priloži dokazilo, iz katerega so razvidni znesek, osnova in da je davek dokončno plačan.',
              'Preveri podatke, obrazec podpiši in oddaj.',
            ]}
          />
        </>
      )}
      <p className="dv-besedilo">Dividend slovenskih družb, od katerih je davek že odtegnil izplačevalec, ni treba napovedati. Tuji davek FURS prizna največ do višine iz mednarodne pogodbe, zato je doplačilo lahko višje od ocene.</p>
    </>
  );
}
