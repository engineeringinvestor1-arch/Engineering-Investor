/** Gradniki, ki jih potrebuje samo ta izdelek. Kartice, gumbi, polja in okna so iz Sledilnika (ui.jsx). */

import { useId, useRef, useState } from 'react';
import { Button, Card, Field, Input, Notice, SectionHeader, Select } from '../sledilnik/ui.jsx';
import { eur } from './oblike.js';
import { jeDavcna } from './racun/xml.js';

const POTI = {
  pregled: <><path d="M4 19.5h16" /><path d="M6.5 16v-4M11 16V6.5M15.5 16v-6.5M20 16V9" transform="translate(-1 0)" /></>,
  posli: <><path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11" /><path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" /></>,
  dobicek: <><path d="m4 16 5-5 3.5 3.5L20 7" /><path d="M15 7h5v5" /></>,
  dividende: <><circle cx="12" cy="12" r="8" /><path d="M14.8 9.4c-.6-.8-1.5-1.2-2.6-1.2-2.2 0-3.7 1.6-3.7 3.8s1.5 3.8 3.7 3.8c1.1 0 2-.4 2.6-1.2" /><path d="M7.3 11.2h4.6M7.3 13h4" /></>,
  podatki: <><path d="M12 15.5V4.5" /><path d="m7.5 9 4.5-4.5L16.5 9" /><path d="M4.5 14.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" /></>,
  pravila: <><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H18a1 1 0 0 1 1 1v14.5H6.5A1.5 1.5 0 0 1 5 18z" /><path d="M5 18a1.5 1.5 0 0 1 1.5-1.5H19" /><path d="M9 8h6M9 11h4" /></>,
  vredu: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  preveri: <><path d="M12 7v6" /><path d="M12 17h.01" /></>,
  brisi: <><path d="M5 7h14" /><path d="M9.5 7V4.5h5V7" /><path d="M7 7l.8 12a1 1 0 0 0 1 1h6.4a1 1 0 0 0 1-1L17 7" /></>,
};

export function Ikona({ ime, velikost = 20 }) {
  return (
    <svg width={velikost} height={velikost} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {POTI[ime]}
    </svg>
  );
}

/**
 * Preglednica, ki se na ozkem zaslonu pomika vstran, prvi stolpec pa ostane viden.
 * stolpci: [{ ime, v: (vrstica) => vsebina, st: število je poravnano desno, stolpec: številka v obrazcu }],
 * skupine: [{ glava, vrstice }] ali vrstice.
 */
export function Tabela({ opis, stolpci, vrstice, skupine = [{ vrstice }], kljuc, noga, razred }) {
  const slog = (s) => (s.st ? 'dv-d' : undefined);
  return (
    <div className="dv-tabela" role="region" aria-label={opis} tabIndex={0}>
      <table>
        <thead>
          <tr>{stolpci.map((s, i) => <th key={i} scope="col" className={slog(s)}>{s.stolpec && <small>{s.stolpec} </small>}{s.ime}</th>)}</tr>
        </thead>
        {skupine.map((g, n) => (
          <tbody key={g.id ?? n}>
            {g.glava && <tr className="dv-skupina"><th scope="colgroup" colSpan={stolpci.length}><span>{g.glava}</span></th></tr>}
            {g.vrstice.map((v, i) => (
              <tr key={kljuc ? kljuc(v) : i} className={razred?.(v)}>
                {stolpci.map((s, j) => <td key={j} className={slog(s)}>{s.v(v)}</td>)}
              </tr>
            ))}
          </tbody>
        ))}
        {noga && <tfoot><tr>{noga.map((x, i) => <td key={i} className={slog(stolpci[i])}>{x}</td>)}</tr></tfoot>}
      </table>
    </div>
  );
}

export function IzbiraLeta({ o }) {
  const leta = o.leta.includes(o.leto) ? o.leta : [o.leto, ...o.leta];
  return (
    <label className="dv-leto">
      <span className="sl-label">Davčno leto</span>
      <Select value={o.leto} onChange={(e) => o.setLeto(+e.target.value)}>{leta.map((l) => <option key={l} value={l}>{l}</option>)}</Select>
    </label>
  );
}

// Znesek, pri katerem ničla ne vleče pogleda.
export const Eur = ({ x }) => <span className={x != null && Math.abs(x) < 0.005 ? 'dv-nic' : undefined}>{eur(x)}</span>;

// Oznaka papirja, ki odpre okno za urejanje.
export const Oznaka = ({ ime, onClick, children }) => <button type="button" className="sl-link dv-papir" title={ime} onClick={onClick}>{children}</button>;

// Gumb, ki odpre izbiro datoteke.
export function GumbDatoteka({ vec, sprejmi, onDatoteke, children, ...gumb }) {
  const polje = useRef(null);
  return (
    <>
      <Button {...gumb} type="button" onClick={() => polje.current.click()}>{children}</Button>
      <input ref={polje} type="file" accept={sprejmi} multiple={vec} hidden onChange={(e) => { onDatoteke([...e.target.files]); e.target.value = ''; }} />
    </>
  );
}

// Izpiske izbereš ali jih spustiš v okvir. Berejo se na napravi.
export function Uvoz({ o }) {
  const [nad, setNad] = useState(false);
  return (
    <div
      className={`dv-uvoz${nad ? ' dv-uvoz--nad' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setNad(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setNad(false); }}
      onDrop={(e) => { e.preventDefault(); setNad(false); o.uvoziIzpiske([...e.dataTransfer.files]); }}
    >
      <span className="dv-uvoz-ikona"><Ikona ime="podatki" velikost={24} /></span>
      <div>
        <strong>Dodaj izpiske IBKR</strong>
        <p>Activity Statement, jezik English, oblika CSV. Lahko jih je več naenkrat. Osebne podatke lahko prej izbrišeš iz datoteke.</p>
      </div>
      <GumbDatoteka vec sprejmi=".csv,.txt,.xlsx,.xls,text/csv,text/plain" onDatoteke={o.uvoziIzpiske}>Izberi datoteke</GumbDatoteka>
    </div>
  );
}

export function NavodiloIbkr({ odprto }) {
  return (
    <details className="dv-podrobno" open={odprto}>
      <summary>Kako do izpiska IBKR</summary>
      <ol className="dv-koraki">
        <li>V IBKR odpri <b>Performance &amp; Reports &gt; Statements</b> in izberi <b>Activity</b>.</li>
        <li>Za vsako preteklo leto izberi obdobje <b>Annual</b>, za letos <b>Year to Date</b>. Potrebna so vsa leta od prvega nakupa naprej.</li>
        <li>Jezik naj bo <b>English</b>, oblika <b>CSV</b>. Nato klikni <b>Download</b>.</li>
        <li>Po želji izbriši osebne podatke, kot je opisano spodaj, nato datoteke dodaj tukaj.</li>
      </ol>
      <h4 className="dv-podnaslov">Brez osebnih podatkov</h4>
      <ol className="dv-koraki">
        <li>Datoteko odpri v <b>Beležnici</b> ali <b>Excelu</b>.</li>
        <li>Izbriši vrstice, ki se začnejo z <b>Account Information</b>. V njih so ime, številka računa in vrsta računa. Pusti samo vrstico <b>Base Currency</b>.</li>
        <li>Shrani jo v isti obliki (<b>CSV</b>) in zapri. V Excelu besedila ne razdeli v stolpce, ker se cena 28.1 spremeni v datum.</li>
      </ol>
      <ul className="dv-tocke">
        <li>Izbrišeš lahko tudi razdelka Deposits &amp; Withdrawals in Transfers, ker ju izračun ne uporablja. Drugih vrstic ne briši, posebej ne vrstic Statement in vrstic z imeni stolpcev (Header).</li>
        <li>Številka računa je pogosto tudi v imenu datoteke. Ime lahko spremeniš.</li>
        <li>Obdobja se lahko prekrivajo. Posel, ki je v dveh izpiskih, šteje enkrat.</li>
        <li>Če je IBKR račun leta 2024 preselil na irsko podružnico, prenesi tudi izpiske starega računa (Migrated).</li>
        <li>Pred oddajo dodaj še izpisek tekočega leta. Pravilo 30 dni gleda tudi naprej, IBKR pa popravke tujega davka včasih knjiži za nazaj.</li>
      </ul>
    </details>
  );
}

/** Podatki za eDavke in prenos XML. Davčna številka je obvezna, drugo je neobvezno. */
export function Oddaja({ o, obrazec, opis, koraki, ovira, naredi }) {
  const [napaka, setNapaka] = useState('');
  const z = o.stanje.zavezanec;
  const id = useId();
  const polje = (ime, oznaka, vec = {}) => (
    <Field label={oznaka}><Input value={z[ime] ?? ''} onChange={(e) => o.spremeni({ zavezanec: { ...z, [ime]: e.target.value } })} {...vec} /></Field>
  );
  const prenesi = () => {
    if (!jeDavcna(z.davcna)) { setNapaka('Vpiši davčno številko, 8 števk.'); return; }
    setNapaka('');
    naredi(z);
  };
  return (
    <Card>
      <SectionHeader title="Oddaja v eDavkih" subtitle={opis} />
      {o.jePrimer ? <Notice>To so vzorčni podatki z izmišljenimi papirji, zato datoteke XML tu ni. Na voljo bo pri tvojih izpiskih.</Notice> : ovira ? <Notice>{ovira}</Notice> : (
        <form className="sl-form" onSubmit={(e) => { e.preventDefault(); prenesi(); }}>
          <div className="dv-oddaja">
            {polje('davcna', 'Davčna številka', { inputMode: 'numeric', maxLength: 8, autoComplete: 'off', 'aria-describedby': id })}
            <Button type="submit" size="lg">Prenesi XML za {obrazec}</Button>
          </div>
          <div id={id} role="alert" className="dv-napaka">{napaka}</div>
          <details className="dv-podrobno">
            <summary>Neobvezni podatki</summary>
            <div className="dv-mreza">
              {polje('ime', 'Ime in priimek', { autoComplete: 'name' })}
              {polje('naslov', 'Naslov', { autoComplete: 'street-address' })}
              {polje('posta', 'Poštna številka', { autoComplete: 'postal-code', maxLength: 12 })}
              {polje('kraj', 'Kraj', { autoComplete: 'address-level2' })}
              {polje('telefon', 'Telefon', { type: 'tel', autoComplete: 'tel' })}
              {polje('eposta', 'E-pošta', { type: 'email', autoComplete: 'email' })}
            </div>
          </details>
          <label className="dv-kljukica">
            <input type="checkbox" checked={o.stanje.zapomni} onChange={(e) => o.spremeni({ zapomni: e.target.checked })} />
            <span>Zapomni si te podatke v tem brskalniku. Brez kljukice se ob zaprtju strani izbrišejo.</span>
          </label>
        </form>
      )}
      <ol className="dv-koraki">{koraki.map((k, i) => <li key={i}>{k}</li>)}</ol>
    </Card>
  );
}
