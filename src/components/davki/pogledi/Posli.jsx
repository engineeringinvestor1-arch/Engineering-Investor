import { useState } from 'react';
import { Button, Card, PageHeader, SectionHeader, Select, Tag } from '../../sledilnik/ui.jsx';
import { cena, eur, kolicina, sklon, tecaj, znesek } from '../oblike.js';
import { letoOd, slDatum } from '../racun/datumi.js';
import { prenesiExcel } from '../izvoz.js';
import { Ikona, Oznaka, Tabela } from '../skupno.jsx';

const NAENKRAT = 200;

function Oznake({ p }) {
  return (
    <>
      {p.podvojen && <Tag>podvojen, ne šteje</Tag>}
      {p.nepopoln ? <Tag color="var(--sl-bad)">ni prebran</Tag> : p.napaka && <Tag color="var(--sl-warn)">preveri znesek</Tag>}
      {!p.podvojen && !p.nepopoln && p.tecaj == null && <Tag color="var(--sl-bad)">manjka tečaj</Tag>}
      {p.kratka && <Tag color="var(--sl-warn)">kratka prodaja</Tag>}
    </>
  );
}

export default function Posli({ o }) {
  const [leto, setLeto] = useState('');
  const [papir, setPapir] = useState('');
  const [vsi, setVsi] = useState(false);
  const { knjiga, stanje } = o;
  const leta = [...new Set(knjiga.posli.filter((p) => p.datum).map((p) => letoOd(p.datum)))].sort((a, b) => b - a);
  const izbrani = knjiga.posli
    .filter((p) => (!leto || p.datum.startsWith(leto)) && (!papir || p.kljuc === papir))
    .sort((a, b) => b.datum.localeCompare(a.datum) || (b.cas ?? 0) - (a.cas ?? 0) || b.vrstni - a.vrstni);
  const uredi = (p) => o.odpri({ vrsta: 'posel', zapis: stanje.rocni.find((r) => r.id === p.id) });

  return (
    <>
      <PageHeader
        title="Posli" subtitle="Vsi nakupi in prodaje: iz izpiskov IBKR in ročno vpisani pri drugih borznikih."
        action={<div className="dv-gumbi"><Button variant="secondary" onClick={() => prenesiExcel(knjiga, o.leto, stanje)}>Izvozi v Excel</Button><Button onClick={() => o.odpri({ vrsta: 'posel' })}>Dodaj posel</Button></div>}
      />
      <div className="dv-filtri">
        <Select aria-label="Leto" value={leto} onChange={(e) => setLeto(e.target.value)}><option value="">Vsa leta</option>{leta.map((l) => <option key={l}>{l}</option>)}</Select>
        <Select aria-label="Papir" value={papir} onChange={(e) => setPapir(e.target.value)}><option value="">Vsi papirji</option>{knjiga.papirji.map((p) => <option key={p.kljuc} value={p.kljuc}>{p.oznaka}, {p.ime}</option>)}</Select>
        <span className="sl-secsub">{sklon(izbrani.length, 'posel', 'posla', 'posli', 'poslov')}</span>
      </div>
      <Card padding="0">
        <Tabela
          opis="Posli" vrstice={vsi ? izbrani : izbrani.slice(0, NAENKRAT)} kljuc={(p) => p.vrstni} razred={(p) => (p.podvojen || p.nepopoln ? 'dv-bledo' : undefined)}
          stolpci={[
            { ime: 'Datum', v: (p) => (p.datum ? slDatum(p.datum) : 'ni znano') },
            { ime: 'Vrsta', v: (p) => (p.kolicina > 0 ? 'Nakup' : 'Prodaja') },
            { ime: 'Papir', v: (p) => (p.vir === 'ročno' ? <Oznaka ime={p.ime} onClick={() => uredi(p)}>{p.oznaka}</Oznaka> : p.oznaka) },
            { ime: 'Količina', st: true, v: (p) => kolicina(Math.abs(p.kolicina)) },
            { ime: 'Cena', st: true, v: (p) => `${cena(p.cena)} ${p.valuta}` },
            { ime: 'Vrednost', st: true, v: (p) => (p.tecaj ? eur(p.znesekEur) : '') },
            { ime: 'Provizija', st: true, v: (p) => (p.provizija ? `${znesek(p.provizija)} ${p.valuta}` : '') },
            { ime: 'Tečaj', st: true, v: (p) => (p.valuta === 'EUR' ? '' : <span title={p.danTecaja ? `z dne ${slDatum(p.danTecaja)}` : undefined}>{tecaj(p.tecaj)}</span>) },
            { ime: 'Borznik', v: (p) => <span className="dv-oznake">{p.borznik}<Oznake p={p} /></span> },
          ]}
        />
        {!vsi && izbrani.length > NAENKRAT && <div className="dv-vec"><Button variant="ghost" onClick={() => setVsi(true)}>Pokaži vse ({izbrani.length})</Button></div>}
      </Card>
      <p className="dv-besedilo">Ročno vpisan posel urediš z izbiro oznake papirja. FURS gleda isti ISIN pri vseh borznikih skupaj, zato vpiši tudi posle iz eToro, Trade Republic in od drugod.</p>
      <Card>
        <SectionHeader title="Delitve delnic" subtitle="Iz izpiskov se preberejo same. Dodaj samo tiste, ki jih v izpiskih ni." action={<Button size="sm" variant="secondary" onClick={() => o.odpri({ vrsta: 'delitev' })}>Dodaj delitev</Button>} />
        {knjiga.delitve.length === 0 ? <p className="dv-besedilo">Ni delitev.</p> : (
          <ul className="dv-seznam">
            {knjiga.delitve.map((d) => (
              <li key={`${d.kljuc}${d.cas}`}>
                <span><b>{knjiga.podatki(d.kljuc).oznaka || d.kljuc}</b>, {kolicina(d.razmerje)} za 1, {slDatum(d.datum)}, {d.vir === 'ročno' ? 'ročni vnos' : 'izpisek IBKR'}</span>
                {d.id && <button type="button" className="sl-iconbtn" aria-label="Izbriši delitev" onClick={() => o.spremeni((s) => ({ delitve: s.delitve.filter((x) => x.id !== d.id) }), 'Delitev je izbrisana.')}><Ikona ime="brisi" velikost={17} /></button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
