/** Okna za vnos: posel, delitev delnic, dividenda, papir in tečaj. Vsako vrne pregledan zapis ali pove, kaj manjka. */

import { useEffect, useState } from 'react';
import { Button, Field, Input, Modal, Select } from '../sledilnik/ui.jsx';
import { cena, eur, izVnosa, tecaj as zapisTecaja, vVnos } from './oblike.js';
import { jeDatum, slDatum } from './racun/datumi.js';
import { NACINI } from './racun/pravila.js';
import { noviId } from './racun/shramba.js';
import { tecajPosla, VALUTE } from './racun/tecaji.js';

const jeIsin = (x) => /^[A-Z]{2}[A-Z0-9]{10}$/.test(x);
const velike = (x) => x.toUpperCase().replace(/\s/g, '');

function useObrazec(zacetek) {
  const [v, setV] = useState(zacetek);
  const [napaka, setNapaka] = useState('');
  const nastavi = (sprememba) => { setNapaka(''); setV((s) => ({ ...s, ...sprememba })); };
  const polje = (ime, vec = {}) => ({ value: v[ime] ?? '', onChange: (e) => nastavi({ [ime]: vec.pretvori ? vec.pretvori(e.target.value) : e.target.value }) });
  return { v, nastavi, polje, napaka, setNapaka };
}

function Gumbi({ napaka, onIzbrisi, onPreklici, shrani = 'Shrani' }) {
  return (
    <>
      <div role="alert" className="dv-napaka">{napaka}</div>
      <div className="sl-form-actions">
        <div>{onIzbrisi && <Button type="button" variant="danger" onClick={onIzbrisi}>Izbriši</Button>}</div>
        <div>
          <Button type="button" variant="ghost" onClick={onPreklici}>Prekliči</Button>
          <Button type="submit">{shrani}</Button>
        </div>
      </div>
    </>
  );
}

function Valute({ o, ...vec }) {
  return <Select {...vec}>{['EUR', ...[...new Set([...VALUTE, ...o.tecaji.keys()])].sort()].map((x) => <option key={x}>{x}</option>)}</Select>;
}

// Oznaka, ISIN in ime; ob znani oznaki se ISIN, ime in valuta izpolnijo sami.
function PoljaPapirja({ o, f, brezImena }) {
  const izberi = (oznaka) => {
    const p = o.knjiga.papirji.find((x) => x.oznaka === oznaka);
    f.nastavi(p ? { oznaka, isin: p.isin, ime: p.ime, valuta: p.posli.at(-1).valuta } : { oznaka });
  };
  return (
    <>
      <div className="sl-form-2">
        <Field label="Oznaka">
          <Input list="dv-papirji" value={f.v.oznaka} onChange={(e) => izberi(velike(e.target.value))} maxLength={20} autoComplete="off" />
        </Field>
        <Field label="ISIN"><Input {...f.polje('isin', { pretvori: velike })} maxLength={12} autoComplete="off" /></Field>
      </div>
      <datalist id="dv-papirji">{o.knjiga.papirji.map((p) => <option key={p.kljuc} value={p.oznaka}>{p.ime}</option>)}</datalist>
      {!brezImena && <Field label="Ime papirja (neobvezno)"><Input {...f.polje('ime')} maxLength={100} autoComplete="off" /></Field>}
    </>
  );
}

function preveriPapir(v) {
  if (!v.oznaka && !v.isin) return 'Vpiši oznako ali ISIN papirja.';
  if (v.isin && !jeIsin(v.isin)) return 'ISIN ima 2 črki in še 10 znakov, na primer IE00B4L5Y983.';
  return '';
}
const preveriDatum = (datum, o) => (!jeDatum(datum) ? 'Vpiši datum.' : datum > o.danes ? 'Datum je v prihodnosti.' : '');

// Vrednost v evrih in uporabljeni tečaj, da se napačen vnos opazi takoj.
function Vrednost({ o, valuta, datum, znesek, kaj = 'Vrednost' }) {
  if (!(znesek > 0) || !jeDatum(datum)) return null;
  const t = tecajPosla(o.tecaji, valuta, datum);
  return (
    <p className="dv-izracun">
      {!t ? `Za ${slDatum(datum)} ni tečaja ${valuta}. Dodaj ga v zavihku Podatki.` : <>{kaj}: <b>{eur(znesek / t.tecaj)}</b>{valuta !== 'EUR' && `, tečaj ${zapisTecaja(t.tecaj)} z dne ${slDatum(t.datum)}`}</>}
    </p>
  );
}

function OknoPosel({ o, zapis, zapri }) {
  const f = useObrazec({
    vrsta: 'nakup', datum: '', oznaka: '', isin: '', ime: '', valuta: 'EUR', borznik: '', nacin: 'B', ...zapis,
    kolicina: vVnos(zapis?.kolicina), cena: vVnos(zapis?.cena), provizija: vVnos(zapis?.provizija),
  });
  const { v } = f;
  const stevila = { kolicina: izVnosa(v.kolicina), cena: izVnosa(v.cena), provizija: v.provizija.trim() ? izVnosa(v.provizija) : 0 };

  function shrani(e) {
    e.preventDefault();
    const napaka = preveriDatum(v.datum, o) || preveriPapir(v) || (!(stevila.kolicina > 0) && 'Vpiši količino, večjo od 0.')
      || (!(stevila.cena >= 0 && stevila.cena !== null) && 'Vpiši ceno na enoto.') || (!(stevila.provizija >= 0 && stevila.provizija !== null) && 'Provizija ni pravo število.');
    if (napaka) { f.setNapaka(napaka); return; }
    const posel = { ...v, ...stevila, id: zapis?.id ?? noviId(), ime: v.ime.trim(), borznik: v.borznik.trim(), nacin: v.vrsta === 'nakup' ? v.nacin : 'B' };
    o.spremeni((s) => ({ rocni: [...s.rocni.filter((r) => r.id !== posel.id), posel] }), zapis?.id ? 'Posel je spremenjen.' : 'Posel je dodan.');
    zapri();
  }

  return (
    <form className="sl-form" onSubmit={shrani} noValidate>
      <div className="sl-seg" role="group" aria-label="Vrsta posla">
        {[['nakup', 'Nakup'], ['prodaja', 'Prodaja']].map(([id, ime]) => <button key={id} type="button" aria-pressed={v.vrsta === id} onClick={() => f.nastavi({ vrsta: id })}>{ime}</button>)}
      </div>
      <PoljaPapirja o={o} f={f} />
      <div className="sl-form-2">
        <Field label="Datum"><Input type="date" max={o.danes} {...f.polje('datum')} /></Field>
        <Field label="Valuta"><Valute o={o} {...f.polje('valuta')} /></Field>
        <Field label="Količina"><Input inputMode="decimal" autoComplete="off" {...f.polje('kolicina')} /></Field>
        <Field label="Cena na enoto"><Input inputMode="decimal" autoComplete="off" {...f.polje('cena')} /></Field>
        <Field label="Provizija (neobvezno)"><Input inputMode="decimal" autoComplete="off" {...f.polje('provizija')} /></Field>
        <Field label="Borznik (neobvezno)"><Input autoComplete="off" maxLength={40} {...f.polje('borznik')} /></Field>
      </div>
      {v.vrsta === 'nakup' && (
        <Field label="Način pridobitve" hint="Pri dedovanju, darilu in prenosu vpiši datum in vrednost ob pridobitvi.">
          <Select {...f.polje('nacin')}>{NACINI.map((n) => <option key={n.id} value={n.id}>{n.id}, {n.ime}</option>)}</Select>
        </Field>
      )}
      <Vrednost o={o} valuta={v.valuta} datum={v.datum} znesek={stevila.kolicina * stevila.cena} />
      <Gumbi napaka={f.napaka} onPreklici={zapri} onIzbrisi={zapis?.id && (() => { o.spremeni((s) => ({ rocni: s.rocni.filter((r) => r.id !== zapis.id) }), 'Posel je izbrisan.'); zapri(); })} />
    </form>
  );
}

function OknoDelitev({ o, zapri }) {
  const f = useObrazec({ papir: '', datum: '', novih: '', starih: '1' });
  function shrani(e) {
    e.preventDefault();
    const d = { id: noviId(), papir: f.v.papir, datum: f.v.datum, novih: izVnosa(f.v.novih), starih: izVnosa(f.v.starih) };
    const napaka = (!d.papir && 'Izberi papir.') || preveriDatum(d.datum, o) || (!(d.novih > 0 && d.starih > 0) && 'Vpiši razmerje delitve.');
    if (napaka) { f.setNapaka(napaka); return; }
    o.spremeni((s) => ({ delitve: [...s.delitve, d] }), 'Delitev je dodana.');
    zapri();
  }
  return (
    <form className="sl-form" onSubmit={shrani} noValidate>
      <p className="dv-besedilo">Delitve iz izpiskov IBKR se preberejo same. Vpiši samo tiste, ki jih v izpisku ni. Količina in cena starejših nakupov se preračunata, datum nakupa ostane.</p>
      <Field label="Papir">
        <Select {...f.polje('papir')}><option value="">Izberi</option>{o.knjiga.papirji.map((p) => <option key={p.kljuc} value={p.kljuc}>{p.oznaka}, {p.ime}</option>)}</Select>
      </Field>
      <Field label="Datum delitve"><Input type="date" max={o.danes} {...f.polje('datum')} /></Field>
      <div className="sl-form-2">
        <Field label="Novih delnic"><Input inputMode="decimal" placeholder="4" {...f.polje('novih')} /></Field>
        <Field label="Za starih"><Input inputMode="decimal" {...f.polje('starih')} /></Field>
      </div>
      <Gumbi napaka={f.napaka} onPreklici={zapri} />
    </form>
  );
}

function OknoDividenda({ o, zapis, zapri }) {
  const f = useObrazec({ datum: '', oznaka: '', isin: '', valuta: 'EUR', ...zapis, bruto: vVnos(zapis?.bruto), tuji: vVnos(zapis?.tuji) });
  const { v } = f;
  const bruto = izVnosa(v.bruto);
  const tuji = v.tuji.trim() ? izVnosa(v.tuji) : 0;
  function shrani(e) {
    e.preventDefault();
    const napaka = preveriDatum(v.datum, o) || preveriPapir(v) || (!(bruto > 0) && 'Vpiši bruto znesek.') || (!(tuji >= 0 && tuji !== null) && 'Tuji davek ni pravo število.') || (tuji > bruto && 'Tuji davek ne more biti višji od bruto zneska.');
    if (napaka) { f.setNapaka(napaka); return; }
    const d = { id: zapis?.id ?? noviId(), datum: v.datum, oznaka: v.oznaka, isin: v.isin, valuta: v.valuta, bruto, tuji };
    o.spremeni((s) => ({ rocneDividende: [...s.rocneDividende.filter((x) => x.id !== d.id), d] }), zapis?.id ? 'Dividenda je spremenjena.' : 'Dividenda je dodana.');
    zapri();
  }
  return (
    <form className="sl-form" onSubmit={shrani} noValidate>
      <p className="dv-besedilo">Dividende iz izpiskov IBKR se preberejo same. Tu vpiši izplačila drugih borznikov.</p>
      <PoljaPapirja o={o} f={f} brezImena />
      <div className="sl-form-2">
        <Field label="Datum izplačila"><Input type="date" max={o.danes} {...f.polje('datum')} /></Field>
        <Field label="Valuta"><Valute o={o} {...f.polje('valuta')} /></Field>
        <Field label="Bruto znesek"><Input inputMode="decimal" {...f.polje('bruto')} /></Field>
        <Field label="Davek, odtegnjen v tujini"><Input inputMode="decimal" {...f.polje('tuji')} /></Field>
      </div>
      <Vrednost o={o} valuta={v.valuta} datum={v.datum} znesek={bruto} kaj="Bruto" />
      <Gumbi napaka={f.napaka} onPreklici={zapri} onIzbrisi={zapis?.id && (() => { o.spremeni((s) => ({ rocneDividende: s.rocneDividende.filter((x) => x.id !== zapis.id) }), 'Dividenda je izbrisana.'); zapri(); })} />
    </form>
  );
}

function OknoPapir({ o, kljuc, zapri }) {
  const p = o.knjiga.podatki(kljuc);
  const n = p.nastavitve;
  const nalozba = o.knjiga.pregled.nalozbe.find((x) => x.kljuc === kljuc);
  const f = useObrazec({ cena: vVnos(n.cena), valuta: n.valuta || 'EUR', vKdvp: p.vKdvp, sklad: p.sklad, ime: n.placnik?.ime ?? '', naslov: n.placnik?.naslov ?? '', drzava: n.placnik?.drzava ?? '', id: n.placnik?.id ?? '' });
  const { v } = f;
  const drzava = /^[A-Z]{2}/.test(kljuc) && kljuc.length === 12 ? kljuc.slice(0, 2) : '';
  const slovenski = (v.drzava || drzava) === 'SI';

  function shrani(e) {
    e.preventDefault();
    const c = v.cena.trim() ? izVnosa(v.cena) : null;
    if (v.cena.trim() && !(c > 0)) { f.setNapaka('Zadnja cena ni pravo število.'); return; }
    if (v.drzava && !/^[A-Z]{2}$/.test(v.drzava)) { f.setNapaka('Država ima 2 črki, na primer US ali IE.'); return; }
    if (slovenski && v.id && !/^\d{8}$/.test(v.id)) { f.setNapaka('Davčna številka izplačevalca ima 8 števk.'); return; }
    const placnik = Object.fromEntries(['ime', 'naslov', 'drzava', 'id'].map((k) => [k, v[k].trim()]).filter(([, x]) => x));
    const zapis = { ...(c ? { cena: c, valuta: v.valuta } : {}), ...(v.vKdvp ? {} : { vKdvp: false }), ...(v.sklad !== p.sklad || n.sklad != null ? { sklad: v.sklad } : {}), ...(Object.keys(placnik).length ? { placnik } : {}) };
    o.spremeni((s) => ({ papirji: { ...s.papirji, [kljuc]: zapis } }), `${p.oznaka || kljuc}: shranjeno.`);
    zapri();
  }

  return (
    <form className="sl-form" onSubmit={shrani} noValidate>
      <p className="dv-besedilo">{p.ime}{p.ime && kljuc !== p.oznaka ? ', ' : ''}{kljuc !== p.oznaka && kljuc}</p>
      <div className="sl-form-2">
        <Field label="Zadnja cena" hint={nalozba?.cena != null && !n.cena ? `Iz izpiska: ${cena(nalozba.cena)} €` : 'Ročna cena ima prednost pred izpiskom.'}><Input inputMode="decimal" {...f.polje('cena')} /></Field>
        <Field label="Valuta cene"><Valute o={o} {...f.polje('valuta')} /></Field>
      </div>
      <label className="dv-kljukica"><input type="checkbox" checked={v.vKdvp} onChange={(e) => f.nastavi({ vKdvp: e.target.checked })} /><span>Vključi v Doh-KDVP. Odznači na primer kripto.</span></label>
      <label className="dv-kljukica"><input type="checkbox" checked={v.sklad} onChange={(e) => f.nastavi({ sklad: e.target.checked })} /><span>To je sklad ali ETF. V Doh-KDVP dobi oznako sklada, izplačila pa so v Doh-Div vrsta 4 namesto 1.</span></label>
      <h4 className="dv-podnaslov">Izplačevalec dividend</h4>
      <p className="dv-besedilo">FURS v Doh-Div zahteva naziv, naslov in državo izplačevalca. Naslov je v letnem poročilu družbe ali v prospektu sklada.</p>
      <Field label="Naziv"><Input placeholder={p.ime} maxLength={100} {...f.polje('ime')} /></Field>
      <Field label="Naslov"><Input maxLength={200} {...f.polje('naslov')} /></Field>
      <div className="sl-form-2">
        <Field label="Država (2 črki)"><Input placeholder={drzava} maxLength={2} {...f.polje('drzava', { pretvori: velike })} /></Field>
        <Field label={slovenski ? 'Davčna številka' : 'Številka (neobvezno)'}><Input maxLength={20} {...f.polje('id')} /></Field>
      </div>
      {!slovenski && <p className="dv-besedilo">Številka je davčna ali druga identifikacijska številka izplačevalca v njegovi državi. Če je ne vpišeš, dobi datoteka zaporedno številko, kot priporoča FURS.</p>}
      <Gumbi napaka={f.napaka} onPreklici={zapri} />
    </form>
  );
}

function OknoTecaj({ o, zapri }) {
  const f = useObrazec({ valuta: 'USD', datum: '', tecaj: '' });
  function shrani(e) {
    e.preventDefault();
    const t = izVnosa(f.v.tecaj);
    const napaka = (!/^[A-Z]{3}$/.test(f.v.valuta) && 'Valuta ima 3 črke, na primer USD.') || preveriDatum(f.v.datum, o) || (!(t > 0) && 'Vpiši tečaj, na primer 1,0855.');
    if (napaka) { f.setNapaka(napaka); return; }
    const vgrajen = o.vgrajeni?.valute[f.v.valuta]?.[o.vgrajeni.dnevi.indexOf(f.v.datum)];
    if (vgrajen) { f.setNapaka(`Za ta dan je uradni tečaj že vgrajen: ${zapisTecaja(vgrajen)}.`); return; }
    o.dodajTecaje({ [f.v.valuta]: { [f.v.datum]: t } });
    zapri();
  }
  return (
    <form className="sl-form" onSubmit={shrani} noValidate>
      <p className="dv-besedilo">Tečaj pove, koliko enot tuje valute je vreden 1 EUR. Uporabi tečaj Banke Slovenije za ta dan.</p>
      <div className="sl-form-2">
        <Field label="Valuta"><Input maxLength={3} {...f.polje('valuta', { pretvori: velike })} /></Field>
        <Field label="Datum"><Input type="date" max={o.danes} {...f.polje('datum')} /></Field>
      </div>
      <Field label="Tečaj za 1 EUR"><Input inputMode="decimal" {...f.polje('tecaj')} /></Field>
      <Gumbi napaka={f.napaka} onPreklici={zapri} />
    </form>
  );
}

function OknoIzbris({ o, zapri }) {
  return (
    <div className="sl-form">
      <p className="dv-besedilo">Iz tega brskalnika se izbrišejo vsi izpiski, ročni vnosi, dividende in nastavitve. Tega ni mogoče razveljaviti. Pred tem prenesi varnostno kopijo.</p>
      <div className="sl-form-actions">
        <div />
        <div>
          <Button type="button" variant="ghost" onClick={zapri}>Prekliči</Button>
          <Button type="button" variant="izbrisi" onClick={() => { o.izbrisiVse(); zapri(); }}>Izbriši vse</Button>
        </div>
      </div>
    </div>
  );
}

const OKNA = {
  posel: { naslov: (x) => (x.zapis?.id ? 'Uredi posel' : 'Dodaj posel'), Vsebina: OknoPosel },
  delitev: { naslov: () => 'Dodaj delitev delnic', Vsebina: OknoDelitev },
  dividenda: { naslov: (x) => (x.zapis?.id ? 'Uredi dividendo' : 'Dodaj dividendo'), Vsebina: OknoDividenda },
  papir: { naslov: (x, o) => o.knjiga.podatki(x.kljuc).oznaka || x.kljuc, Vsebina: OknoPapir },
  tecaj: { naslov: () => 'Dodaj tečaj', Vsebina: OknoTecaj },
  izbris: { naslov: () => 'Izbriši vse podatke?', Vsebina: OknoIzbris },
};

export function Okna({ o, okno, zapri }) {
  const { naslov, Vsebina } = OKNA[okno?.vrsta] ?? {};
  // Skupno okno ne pozna tipke Escape in ne prevzame fokusa. Ob zaprtju se fokus vrne tja, kjer je bil.
  useEffect(() => {
    if (!okno) return undefined;
    const prej = document.activeElement;
    // Okno se izriše šele v naslednjem koraku.
    const cas = setTimeout(() => {
      const el = document.querySelector('.dv .sl-dialog');
      if (el) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
    });
    const tipka = (e) => { if (e.key === 'Escape') zapri(); };
    window.addEventListener('keydown', tipka);
    return () => { clearTimeout(cas); window.removeEventListener('keydown', tipka); prej?.focus?.({ preventScroll: true }); };
  }, [okno]);
  return (
    <Modal open={Boolean(okno)} onClose={zapri} title={okno ? naslov(okno, o) : ''}>
      {okno && <Vsebina key={okno.zapis?.id ?? okno.kljuc ?? okno.vrsta} o={o} {...okno} zapri={zapri} />}
    </Modal>
  );
}
