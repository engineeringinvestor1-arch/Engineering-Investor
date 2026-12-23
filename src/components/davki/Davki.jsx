/**
 * Naložbe in davek: knjiga poslov, pregled naložb ter napovedi Doh-KDVP in Doh-Div (avtor, 22. 12. 2026: "izdelaj
 * finančni produkt za knjiženje in prijavo davka FURSU"). Logika je iz avtorjeve preglednice, račun je v mapi racun.
 *
 * Vse teče v brskalniku in podatki ostanejo v njem. Gradniki in videz so iz Sledilnika financ.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import '../sledilnik/sledilnik.css';
import './davki.css';
import { Button, Card, Notice, PageHeader } from '../sledilnik/ui.jsx';
import { Okna } from './okna.jsx';
import { danes as danasnji } from './oblike.js';
import { izBajtov } from './racun/csv.js';
import { letoOd } from './racun/datumi.js';
import { preberiIzpiske } from './racun/ibkr.js';
import { izracunaj } from './racun/izracunaj.js';
import { letaZPodatki } from './racun/kdvp.js';
import { dodajIzpiske, izbrisiPoskodovano, izKopije, jePrazno, KLJUC, nalozi, prazno, shrani } from './racun/shramba.js';
import { tecajnica } from './racun/tecaji.js';
import { IzpiskiPoLetih } from './izpiski.jsx';
import { izpiskiZaLeto, poljaLet } from './racun/leta.js';
import { GumbDatoteka, Ikona } from './skupno.jsx';
import Dividende from './pogledi/Dividende.jsx';
import Dobicek from './pogledi/Dobicek.jsx';
import Podatki from './pogledi/Podatki.jsx';
import Posli from './pogledi/Posli.jsx';
import Pravila from './pogledi/Pravila.jsx';
import Pregled from './pogledi/Pregled.jsx';

const POGLEDI = [
  { id: 'pregled', ime: 'Pregled', Pogled: Pregled },
  { id: 'posli', ime: 'Posli', Pogled: Posli },
  { id: 'dobicek', ime: 'Dobiček', obrazec: 'Doh-KDVP', Pogled: Dobicek },
  { id: 'dividende', ime: 'Dividende', obrazec: 'Doh-Div', Pogled: Dividende },
  { id: 'podatki', ime: 'Podatki', Pogled: Podatki, brezPodatkov: true },
  { id: 'pravila', ime: 'Pravila', Pogled: Pravila, brezPodatkov: true },
];
const izNaslova = () => POGLEDI.find((p) => `#${p.id}` === window.location.hash) ?? POGLEDI[0];
const OBVESTILO_MS = 6000;
// Gumb za testne podatke je samo v predogledu na računalniku (avtor, 23. 12. 2026), na objavljeni strani ga ni.
const NA_RACUNALNIKU = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

async function preberiDatoteko(d) {
  let besedilo;
  try {
    besedilo = izBajtov(new Uint8Array(await d.arrayBuffer()));
  } catch {
    return { izpiski: [], napaka: 'Datoteke ni mogoče odpreti. Če je odprta v Excelu, jo tam zapri in poskusi znova.' };
  }
  if (besedilo === null) return { izpiski: [], napaka: 'To je zvezek Excel. V Excelu izberi Shrani kot in vrsto CSV (razmejeno z vejico).' };
  return preberiIzpiske(besedilo);
}

// Izbrana tema je skupna z ostalimi stranmi Engineering Investor (ključ theme).
function Tema() {
  const [tema, setTema] = useState(() => document.documentElement.getAttribute('data-theme'));
  const izberi = (t) => {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('theme', t); } catch { /* zasebno okno */ }
    setTema(t);
  };
  return (
    <div className="sl-seg" role="group" aria-label="Videz">
      {[['light', 'Svetla'], ['dark', 'Temna']].map(([id, ime]) => <button key={id} type="button" aria-pressed={tema === id} onClick={() => izberi(id)}>{ime}</button>)}
    </div>
  );
}

function TestniPodatki({ o }) {
  if (!NA_RACUNALNIKU) return null;
  return <Button size="sm" variant="secondary" onClick={o.vPrimeru ? o.zapriPrimer : o.odpriPrimer}>{o.vPrimeru ? 'Zapri testne podatke' : 'Testni podatki'}</Button>;
}

function Zacetek({ o }) {
  return (
    <>
      <PageHeader title="Naložbe in davek" subtitle="Iz izpiska IBKR naredi pregled naložb ter datoteki XML za Doh-KDVP in Doh-Div." />
      <IzpiskiPoLetih o={o} />
      <div className="dv-gumbi">
        <Button variant="secondary" onClick={o.odpriPrimer}>Poglej primer</Button>
        <Button variant="secondary" onClick={() => o.odpri({ vrsta: 'posel' })}>Vpiši posel ročno</Button>
        <GumbDatoteka variant="ghost" sprejmi=".json,application/json" onDatoteke={o.uvoziKopijo}>Uvozi varnostno kopijo</GumbDatoteka>
      </div>
      <Card>
        <ul className="dv-tocke dv-tocke--prve">
          <li>Račun po pravilih FURS: najprej se proda najstarejši nakup, velja tečaj na dan posla, upoštevani so normirani stroški in pravilo 30 dni za izgube.</li>
          <li>Osem kontrol pred oddajo pove, ali kaj manjka in kako to popraviti.</li>
          <li>Podatki ostanejo v tem brskalniku. Nikamor se ne pošiljajo, tudi obrazec v eDavkih oddaš ti.</li>
        </ul>
      </Card>
    </>
  );
}

export default function Davki() {
  const [lastno, setLastno] = useState(() => nalozi());
  // Primer teče na svojem stanju, zato lastni podatki ob njem ostanejo nedotaknjeni.
  const [primer, setPrimer] = useState(null);
  const [vgrajeni, setVgrajeni] = useState(null);
  const [napakaTecajev, setNapakaTecajev] = useState(false);
  const [pogled, setPogled] = useState(izNaslova);
  const [izbranoLeto, setLeto] = useState(null);
  const [okno, setOkno] = useState(null);
  const [obvestilo, setObvestilo] = useState(null);
  const [neShranjeno, setNeShranjeno] = useState(false);
  const [napakeUvoza, setNapakeUvoza] = useState([]);
  const zapisano = useRef(lastno);

  const stanje = primer ?? lastno;
  const setStanje = primer ? setPrimer : setLastno;
  const danes = danasnji();
  const tecaji = useMemo(() => tecajnica(vgrajeni, stanje.tecaji), [vgrajeni, stanje.tecaji]);
  const knjiga = useMemo(() => izracunaj(stanje, tecaji, danes), [stanje, tecaji, danes]);
  const leta = useMemo(() => letaZPodatki(knjiga), [knjiga]);

  const naloziTecaje = () => {
    setNapakaTecajev(false);
    fetch('/davki/tecaji.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then(setVgrajeni).catch(() => setNapakaTecajev(true));
  };
  useEffect(naloziTecaje, []);

  useEffect(() => {
    if (zapisano.current === lastno) return;
    zapisano.current = lastno;
    setNeShranjeno(!shrani(lastno));
  }, [lastno]);

  useEffect(() => {
    const obNaslovu = () => { setPogled(izNaslova()); setOkno(null); window.scrollTo({ top: 0, behavior: 'instant' }); };
    // Sprememba v drugem zavihku: prevzame se, da je ta zavihek ne prepiše s starim stanjem.
    const obShrambi = (e) => { if (e.key === KLJUC) { zapisano.current = nalozi(); setLastno(zapisano.current); } };
    window.addEventListener('hashchange', obNaslovu);
    window.addEventListener('storage', obShrambi);
    return () => { window.removeEventListener('hashchange', obNaslovu); window.removeEventListener('storage', obShrambi); };
  }, []);

  useEffect(() => {
    if (!obvestilo) return undefined;
    const t = setTimeout(() => setObvestilo(null), OBVESTILO_MS);
    return () => clearTimeout(t);
  }, [obvestilo]);

  // Sprememba je predmet ali funkcija stanja. Ob sporočilu je na voljo tudi razveljavitev, in to samo zadnje spremembe.
  function spremeni(sprememba, sporocilo) {
    const novo = { ...stanje, ...(typeof sprememba === 'function' ? sprememba(stanje) : sprememba) };
    setStanje(novo);
    setObvestilo(sporocilo ? { besedilo: primer ? `${sporocilo} Velja samo v primeru.` : sporocilo, razveljavi: () => { setStanje(stanje); setObvestilo(null); } } : null);
  }

  // Ko je prvi izpisek dodan, druga polja pa so še prazna, je naslednji korak v zavihku Podatki.
  function dodaj(novi, uvod, konec = '') {
    const r = dodajIzpiske(stanje.izpiski, novi);
    const deli = [r.dodani && `dodano ${r.dodani}`, r.zamenjani && `posodobljeno ${r.zamenjani}`, r.preskoceni && `že vneseno ${r.preskoceni}`].filter(Boolean);
    const novo = { ...stanje, izpiski: r.izpiski };
    spremeni({ izpiski: r.izpiski }, `${uvod}: ${deli.join(', ')}.${konec}`);
    if (jePrazno(stanje) && poljaLet(novo).some((p) => !p.izpiski.length)) window.location.hash = 'podatki';
  }

  const o = {
    stanje, knjiga, tecaji, vgrajeni, danes, leta, leto: izbranoLeto ?? leta[0] ?? letoOd(danes), setLeto, spremeni,
    // Vzorčni izpisek je lahko uvožen tudi ročno, zato XML zapre že njegova prisotnost.
    vPrimeru: Boolean(primer), jePrimer: Boolean(primer) || stanje.izpiski.some((iz) => iz.vzorec),
    odpri: setOkno,
    sporoci: (besedilo) => setObvestilo({ besedilo }),
    async uvoziIzpiske(datoteke) {
      const izidi = await Promise.all(datoteke.map(async (d) => ({ ime: d.name, ...await preberiDatoteko(d) })));
      // Napaka ostane na zaslonu, dokler je ne zapreš: manjkajoč izpisek spremeni davek.
      setNapakeUvoza(izidi.filter((x) => x.napaka).map((x) => `${x.ime}: ${x.napaka}`));
      const novi = izidi.flatMap((x) => x.izpiski);
      if (!novi.length) return;
      dodaj(novi, 'Izpiski');
    },
    // Vrne napako za prikaz ob polju ali null.
    prilepiIzpisek(leto, besedilo) {
      const r = izpiskiZaLeto(besedilo, leto);
      if (r.napaka) return r.napaka;
      const poslov = r.izpiski.reduce((v, iz) => v + iz.posli.length, 0);
      dodaj(r.izpiski, `Leto ${leto}`, ` Prebranih poslov: ${poslov}.${r.osebno ? ' V besedilu je bilo še ime ali številka računa. Od tega ostanejo shranjeni samo zadnji štirje znaki številke.' : ''}`);
      return null;
    },
    dodajTecaje(novi) {
      const vsi = structuredClone(stanje.tecaji);
      for (const [valuta, dnevi] of Object.entries(novi)) vsi[valuta] = { ...vsi[valuta], ...dnevi };
      spremeni({ tecaji: vsi }, 'Tečaji so dodani.');
    },
    async uvoziKopijo([datoteka]) {
      const novo = datoteka && izKopije(await datoteka.text());
      if (novo) spremeni(novo, 'Varnostna kopija je uvožena.');
      else if (datoteka) setObvestilo({ besedilo: 'To ni varnostna kopija tega izdelka.' });
    },
    izbrisiVse() { izbrisiPoskodovano(); setStanje(prazno()); setLeto(null); setObvestilo({ besedilo: 'Vsi podatki so izbrisani.' }); },
    async odpriPrimer() {
      const { default: csv } = await import('./vzorec/izpiski.csv?raw');
      setPrimer({ ...prazno(), izpiski: preberiIzpiske(csv).izpiski });
      setLeto(null);
      window.location.hash = 'pregled';
    },
    zapriPrimer() { setPrimer(null); setLeto(null); setObvestilo(null); },
  };

  const { Pogled } = pogled;
  const povezava = (p) => ({ href: `#${p.id}`, 'aria-current': p === pogled ? 'page' : undefined });

  return (
    <div className="sl dv">
      <div className="sl-shell">
        <aside className="sl-side">
          <div className="sl-brand">
            <span className="sl-brand-mark"><Ikona ime="dobicek" /></span>
            <div><div className="sl-brand-name">Naložbe in davek</div><div className="sl-brand-sub">Engineering Investor</div></div>
          </div>
          <nav aria-label="Glavni meni">
            {POGLEDI.map((p) => <a key={p.id} className="sl-side-link" {...povezava(p)}><Ikona ime={p.id} />{p.ime}{p.obrazec && <span className="dv-obrazec">{p.obrazec}</span>}</a>)}
          </nav>
          {NA_RACUNALNIKU && <div className="dv-testni"><TestniPodatki o={o} /></div>}
          <div className="dv-noga">
            <Tema />
            <p>Podatki ostanejo v tem brskalniku. Izračun je informativen, davek določi FURS z odločbo.</p>
          </div>
        </aside>
        <main className="sl-main">
          <div className="sl-content">
            {primer && (
              <Notice action={<Button size="sm" variant="secondary" onClick={o.zapriPrimer}>Zapri primer</Button>}>
                <strong>Primer.</strong> Papirji in cene so izmišljeni. Tvoji podatki so ostali, kot so bili.
              </Notice>
            )}
            {napakeUvoza.map((n) => <Notice key={n} tone="bad" action={<Button size="sm" variant="secondary" onClick={() => setNapakeUvoza((s) => s.filter((x) => x !== n))}>Zapri</Button>}>{n}</Notice>)}
            {neShranjeno && <Notice tone="warn">Brskalnik podatkov ni shranil (zasebno okno ali polna shramba). Pred zaprtjem prenesi varnostno kopijo v zavihku Podatki.</Notice>}
            {napakaTecajev && <Notice tone="bad" action={<Button size="sm" variant="secondary" onClick={naloziTecaje}>Poskusi znova</Button>}>Tečajev ni bilo mogoče naložiti, zato zneski v tujih valutah manjkajo.</Notice>}
            {!vgrajeni && !napakaTecajev ? <p className="dv-besedilo" role="status">Nalagam tečaje …</p>
              : jePrazno(stanje) && !pogled.brezPodatkov ? <Zacetek o={o} /> : <Pogled o={o} />}
            <div className="dv-tema-telefon"><TestniPodatki o={o} /><Tema /></div>
          </div>
        </main>
      </div>
      <nav className="sl-tabs" aria-label="Glavni meni">
        {POGLEDI.map((p) => <a key={p.id} className="sl-tab" {...povezava(p)}><Ikona ime={p.id} />{p.ime}</a>)}
      </nav>
      <Okna o={o} okno={okno} zapri={() => setOkno(null)} />
      <div role="status">
        {obvestilo && (
          <div key={obvestilo.besedilo} className="sl-toast">
            <span style={{ flex: 1 }}>{obvestilo.besedilo}</span>
            {obvestilo.razveljavi && <button type="button" className="sl-link" onClick={obvestilo.razveljavi}>Razveljavi</button>}
          </div>
        )}
      </div>
    </div>
  );
}
