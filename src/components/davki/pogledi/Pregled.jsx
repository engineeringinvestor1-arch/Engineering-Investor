import { Card, Notice, PageHeader, SectionHeader, Stats } from '../../sledilnik/ui.jsx';
import { cena, eur, eurZnak, kolicina, odstotek, odstotekZnak, znesek } from '../oblike.js';
import { slDatum } from '../racun/datumi.js';
import { preverbe } from '../racun/preverbe.js';
import { Eur, Oznaka, Tabela } from '../skupno.jsx';

const NAJVECJIH = 6;
const barva = (x) => (x > 0.005 ? 'sl-in' : x < -0.005 ? 'dv-minus' : 'dv-nic');
export const Znesek = ({ x }) => <span className={barva(x)}>{eurZnak(x)}</span>;

// Gotovina iz zadnjih izpiskov, če so računi v isti valuti.
function gotovina(izpiski) {
  const zadnji = izpiski.reduce((d, iz) => (iz.do > d ? iz.do : d), '');
  const racuni = [...new Map(izpiski.filter((iz) => iz.do === zadnji && iz.gotovina != null).map((iz) => [iz.racun || JSON.stringify(iz.stanja), iz])).values()];
  if (!racuni.length || new Set(racuni.map((r) => r.valuta)).size > 1) return '';
  return ` Gotovina pri IBKR: ${znesek(racuni.reduce((v, r) => v + r.gotovina, 0))} ${racuni[0].valuta}.`;
}

function VlozekInVrednost({ nalozbe }) {
  const najvec = Math.max(...nalozbe.map((n) => Math.max(n.vlozeno, n.vrednost)));
  const sirina = (x) => ({ width: `${(x / najvec) * 100}%` });
  return (
    <Card>
      <SectionHeader title="Vložek in vrednost" subtitle={nalozbe.length < NAJVECJIH ? 'Odprte naložbe' : `${NAJVECJIH} največjih naložb`} action={<div className="dv-legenda"><span><i className="dv-vlozek" />Vloženo</span><span><i className="dv-vrednost" />Vrednost</span></div>} />
      <ul className="dv-graf">
        {nalozbe.map((n) => (
          <li key={n.kljuc} tabIndex={0} aria-label={`${n.oznaka}: vloženo ${eur(n.vlozeno)}, vrednost ${eur(n.vrednost)}`}>
            <span className="dv-graf-ime">{n.oznaka}</span>
            <span className="dv-graf-proga">
              <i className="dv-vlozek" style={sirina(n.vlozeno)} />
              <i className="dv-vrednost" style={sirina(n.vrednost)}><b>{eur(n.vrednost)}</b></i>
            </span>
            <span className="dv-namig" aria-hidden="true"><b>{eur(n.vrednost)}</b> vrednost<br /><b>{eur(n.vlozeno)}</b> vloženo<br /><b>{odstotekZnak(n.dobicek / n.vlozeno)}</b> razlika</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function Pregled({ o }) {
  const { nalozbe, leta, skupaj, dan } = o.knjiga.pregled;
  const odprte = nalozbe.filter((n) => n.odprto);
  const zaPreveriti = preverbe(o.knjiga, o.stanje, o.leto).filter((k) => !k.ok);
  const brezCene = odprte.filter((n) => n.brezCene);

  return (
    <>
      <PageHeader title="Pregled naložb" subtitle={`Stanje na ${slDatum(dan)}, vrednosti v evrih po tečaju ECB.${gotovina(o.stanje.izpiski)}`} />
      {zaPreveriti.length > 0 && <Notice tone="warn" action={<a className="sl-link" href="#dobicek">Odpri kontrole</a>}>{zaPreveriti[0].opis}{zaPreveriti.length > 1 && ` Za preveriti je še ${zaPreveriti.length - 1}.`}</Notice>}
      {brezCene.length > 0 && <Notice tone="warn">Brez zadnje cene: {brezCene.map((n) => n.oznaka).join(', ')}. Vrednost je zato enaka vložku. Izberi oznako v preglednici in vpiši ceno.</Notice>}
      <Stats items={[
        { label: 'Vrednost naložb', value: eur(skupaj.vrednost), sub: `vloženo ${eur(skupaj.vlozeno)}` },
        { label: 'Nerealiziran dobiček', value: <Znesek x={skupaj.dobicek} />, sub: skupaj.vlozeno > 0 ? `${odstotekZnak(skupaj.dobicek / skupaj.vlozeno)} na vložek` : '' },
        { label: 'Realiziran dobiček', value: <Znesek x={skupaj.realizirano} />, sub: 'po provizijah, pred davkom' },
        { label: 'Dividende', value: eur(skupaj.dividende), sub: 'neto, po tujem davku' },
        { label: 'Letni donos', value: skupaj.letniDonos == null ? 'ni znano' : odstotek(skupaj.letniDonos), sub: skupaj.letniDonos == null ? 'potrebno je vsaj leto podatkov' : 'upošteva čas vložkov (XIRR)' },
        { label: 'Davek ob prodaji danes', value: eur(skupaj.davek), sub: `po davku ostane ${eur(skupaj.poDavku)}` },
      ]} />
      {odprte.length > 0 && <VlozekInVrednost nalozbe={odprte.slice(0, NAJVECJIH)} />}
      <Card padding="0">
        <div className="dv-glava"><SectionHeader title="Naložbe" subtitle="Cene so v evrih na enoto. Izberi oznako za ceno, izjeme in podatke o izplačevalcu." /></div>
        <Tabela
          opis="Naložbe" vrstice={nalozbe} kljuc={(n) => n.kljuc} razred={(n) => (n.odprto ? undefined : 'dv-bledo')}
          stolpci={[
            { ime: 'Papir', v: (n) => <Oznaka ime={n.ime} onClick={() => o.odpri({ vrsta: 'papir', kljuc: n.kljuc })}>{n.oznaka}</Oznaka> },
            { ime: 'Vrednost', st: true, v: (n) => (n.odprto ? eur(n.vrednost) : <span className="dv-beseda">prodano</span>) },
            { ime: 'Dobiček', st: true, v: (n) => (n.odprto ? <><Znesek x={n.dobicek} /> <small>{odstotekZnak(n.dobicek / n.vlozeno)}</small></> : '') },
            { ime: 'Delež', st: true, v: (n) => (n.odprto ? odstotek(n.vrednost / skupaj.vrednost) : '') },
            { ime: 'Količina', st: true, v: (n) => (n.odprto ? kolicina(n.kolicina) : '') },
            { ime: 'Povprečna cena', st: true, v: (n) => cena(n.povprecna) },
            { ime: 'Zadnja cena', st: true, v: (n) => (n.odprto ? cena(n.cena) || 'ni znano' : '') },
            { ime: 'Vloženo', st: true, v: (n) => (n.odprto ? eur(n.vlozeno) : '') },
            { ime: 'Realizirano', st: true, v: (n) => <Znesek x={n.realizirano} /> },
            { ime: 'Dividende', st: true, v: (n) => <Eur x={n.dividende} /> },
            { ime: 'Skupaj', st: true, v: (n) => <Znesek x={n.skupaj} /> },
            { ime: 'Davek danes', st: true, v: (n) => (n.odprto ? eur(n.davek) : '') },
          ]}
          noga={['Skupaj', eur(skupaj.vrednost), eurZnak(skupaj.dobicek), '', '', '', '', eur(skupaj.vlozeno), eurZnak(skupaj.realizirano), eur(skupaj.dividende), eurZnak(skupaj.dobicek + skupaj.realizirano + skupaj.dividende), eur(skupaj.davek)]}
        />
      </Card>
      <Card padding="0">
        <div className="dv-glava"><SectionHeader title="Po letih" subtitle="Nakupi in prodaje brez provizij, dividende pred davkom. Davka pred letom 2022 ni, ker so veljale druge stopnje." /></div>
        <Tabela
          opis="Po letih" vrstice={[...leta].reverse()} kljuc={(l) => l.leto}
          stolpci={[
            { ime: 'Leto', v: (l) => l.leto },
            { ime: 'Nakupi', st: true, v: (l) => <Eur x={l.nakupi} /> },
            { ime: 'Prodaje', st: true, v: (l) => <Eur x={l.prodaje} /> },
            { ime: 'Realizirano', st: true, v: (l) => <Znesek x={l.realizirano} /> },
            { ime: 'Davek od dobička', st: true, v: (l) => <Eur x={l.davek} /> },
            { ime: 'Dividende bruto', st: true, v: (l) => <Eur x={l.dividende} /> },
            { ime: 'Tuji davek', st: true, v: (l) => <Eur x={l.tuji} /> },
            { ime: 'Provizije', st: true, v: (l) => <Eur x={l.provizije} /> },
          ]}
        />
      </Card>
    </>
  );
}
