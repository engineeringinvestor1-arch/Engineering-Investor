/**
 * Izpiski IBKR po letih (avtor, 22. 12. 2026): najprej ustvariš polja za leta, nato v vsako prilepiš besedilo izpiska,
 * ki ga prej v Beležnici očistiš osebnih podatkov. Besedilo se samo prebere in se ne shrani. Datoteko je mogoče tudi
 * naložiti ali spustiti na kartico.
 */

import { useState } from 'react';
import { Button, Card, Notice, SectionHeader, Select, Tag } from '../sledilnik/ui.jsx';
import { sklon } from './oblike.js';
import { letoOd, slDatum } from './racun/datumi.js';
import { letaIzpiska, letaOd, poljaLet, stanjeLeta } from './racun/leta.js';
import { GumbDatoteka, Ikona, NavodiloIbkr } from './skupno.jsx';

// Še starejše posle je mogoče vpisati ročno.
const NAJSTAREJSE = 2000;
const OZNAKE = { manjka: ['var(--sl-warn)', 'manjka izpisek'], delno: ['var(--sl-warn)', 'manjka konec leta'], cel: ['var(--sl-in)', 'vneseno'] };

function PoljeBesedila({ leto, preberi, napaka }) {
  const [besedilo, setBesedilo] = useState('');
  // Ob lepljenju se izpisek prebere takoj, zato se osebni podatki v polju sploh ne pokažejo.
  const obLepljenju = (e) => {
    const t = e.clipboardData?.getData('text/plain');
    if (!t) return;
    e.preventDefault();
    setBesedilo('');
    preberi(t);
  };
  return (
    <div className="dv-lepi">
      <textarea
        className="sl-input" rows={2} value={besedilo} spellCheck={false} autoComplete="off" aria-label={`Besedilo izpiska za leto ${leto}`}
        placeholder="Klikni sem in prilepi besedilo iz Beležnice (Ctrl + V)" onPaste={obLepljenju} onChange={(e) => setBesedilo(e.target.value)}
      />
      {besedilo && <Button size="sm" onClick={() => { setBesedilo(''); preberi(besedilo); }}>Preberi besedilo</Button>}
      <p className="dv-napaka" role="alert">{napaka}</p>
    </div>
  );
}

function Leto({ o, polje }) {
  const { leto, izpiski } = polje;
  const [odprto, setOdprto] = useState(false);
  const [napaka, setNapaka] = useState('');
  const [barva, oznaka] = OZNAKE[stanjeLeta(polje, o.danes)];
  const preberi = (besedilo) => {
    const n = o.prilepiIzpisek(leto, besedilo);
    setNapaka(n ?? '');
    if (!n) setOdprto(false);
  };
  // Polje ostane tudi po odstranitvi izpiska, da vanj lahko prilepiš pravega.
  const odstraniIzpisek = (iz) => o.spremeni((s) => ({ izpiski: s.izpiski.filter((x) => x !== iz), leta: [...new Set([...s.leta, ...letaIzpiska(iz)])] }), 'Izpisek je odstranjen.');
  return (
    <li>
      <div className="dv-leto-glava">
        <h4>{leto}</h4>
        <Tag color={barva}>{oznaka}</Tag>
        {!o.vPrimeru && izpiski.length > 0 && <Button size="sm" variant="ghost" aria-expanded={odprto} onClick={() => { setOdprto(!odprto); setNapaka(''); }}>{odprto ? 'Zapri polje' : 'Prilepi še en izpisek'}</Button>}
        {!izpiski.length && <button type="button" className="sl-iconbtn" aria-label={`Odstrani polje za leto ${leto}`} onClick={() => o.spremeni((s) => ({ leta: s.leta.filter((l) => l !== leto) }), `Polje za leto ${leto} je odstranjeno.`)}><Ikona ime="brisi" velikost={17} /></button>}
      </div>
      {izpiski.map((iz) => (
        <div key={`${iz.racun}${iz.od}${iz.do}${iz.posli.length}`} className="dv-leto-izpisek">
          <span>
            <b>{slDatum(iz.od)} do {slDatum(iz.do)}</b>
            <small>{iz.racun && `račun …${iz.racun}, `}{sklon(iz.posli.length, 'posel', 'posla', 'posli', 'poslov')}, {sklon(iz.dividende.length, 'vrstica dividend', 'vrstici dividend', 'vrstice dividend', 'vrstic dividend')}</small>
          </span>
          <button type="button" className="sl-iconbtn" aria-label={`Odstrani izpisek ${slDatum(iz.od)} do ${slDatum(iz.do)}`} onClick={() => odstraniIzpisek(iz)}><Ikona ime="brisi" velikost={17} /></button>
        </div>
      ))}
      {!o.vPrimeru && (odprto || !izpiski.length) && <PoljeBesedila leto={leto} preberi={preberi} napaka={napaka} />}
    </li>
  );
}

// Prvič se ustvarijo vsa leta od prvega nakupa do danes, ker račun potrebuje vsa. Pozneje se dodaja po eno leto.
function NovoLeto({ o, polja }) {
  const letos = letoOd(o.danes);
  const prosta = letaOd(NAJSTAREJSE, letos).filter((l) => !polja.some((p) => p.leto === l)).reverse();
  const [izbrano, setIzbrano] = useState('');
  const prvic = polja.length === 0;
  const leto = +izbrano || (prvic ? 0 : prosta[0]);
  if (!prosta.length) return null;
  const dodaj = () => {
    const nova = prvic ? letaOd(leto, letos) : [leto];
    o.spremeni((s) => ({ leta: [...new Set([...s.leta, ...nova])].sort((a, b) => a - b) }), prvic ? `Ustvarjenih polj: ${nova.length}.` : `Polje za leto ${leto} je dodano.`);
    setIzbrano('');
  };
  return (
    <div className="dv-novo-leto">
      <label>
        <span className="sl-label">{prvic ? 'Leto prvega nakupa pri IBKR' : 'Dodaj še eno leto'}</span>
        <Select value={leto || ''} onChange={(e) => setIzbrano(e.target.value)}>
          {prvic && <option value="" disabled>Izberi leto</option>}
          {prosta.map((l) => <option key={l} value={l}>{l}</option>)}
        </Select>
      </label>
      <Button variant={prvic ? 'primary' : 'secondary'} disabled={!leto} onClick={dodaj}>{prvic ? 'Ustvari polja' : 'Dodaj leto'}</Button>
    </div>
  );
}

export function IzpiskiPoLetih({ o }) {
  const [nad, setNad] = useState(false);
  const polja = poljaLet(o.stanje);
  const spust = o.vPrimeru ? {} : {
    onDragOver: (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setNad(true); } },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setNad(false); },
    onDrop: (e) => { setNad(false); if (e.dataTransfer.files.length) { e.preventDefault(); o.uvoziIzpiske([...e.dataTransfer.files]); } },
  };
  return (
    <Card className={nad ? 'dv-nad' : undefined} {...spust}>
      <SectionHeader title="Izpiski IBKR po letih" subtitle={polja.length ? 'V vsako polje prilepi izpisek tega leta. Novejši izpisek istega obdobja zamenja starega.' : 'Izberi leto prvega nakupa. Za vsako leto do danes nastane polje, v katero prilepiš izpisek.'} />
      {o.vPrimeru && <Notice>V primeru vnosa ni. Zapri primer in dodaj svoje izpiske.</Notice>}
      {polja.length > 0 && <ul className="dv-leta">{polja.map((p) => <Leto key={p.leto} o={o} polje={p} />)}</ul>}
      {!o.vPrimeru && (
        <div className="dv-leta-noga">
          <NovoLeto o={o} polja={polja} />
          <GumbDatoteka vec variant="ghost" sprejmi=".csv,.txt,.xlsx,.xls,text/csv,text/plain" onDatoteke={o.uvoziIzpiske}>Ali naloži datoteke</GumbDatoteka>
        </div>
      )}
      <NavodiloIbkr odprto={!o.stanje.izpiski.length && polja.length > 0} />
    </Card>
  );
}
