import { useEffect, useReducer, useState } from 'react';
import './sledilnik.css';
import { loadState, saveState, fmtEur, postDueRecurring, todayIso, exportJson, exportXlsx, zadnjaKopija, potrebnaKopija, fmtDate, fmtDanMesec, nastaviKljucShrambe, pripraviPrototip, akcijaNasveta, koncaNasvet, KLJUC_PROTOTIP, KLJUC_PODATKOV } from './store.js';
import { NasvetiKontekst } from './NasvetiVAplikaciji.jsx';
import { reducer } from './reducer.js';
import { hasDemo } from './demo.js';
import { Button, Modal, Notice } from './ui.jsx';
import { VnosList } from './QuickAdd.jsx';
import Analysis from './views/Analysis.jsx';
import Dashboard from './views/Dashboard.jsx';
import Transactions from './views/Transactions.jsx';
import Accounts from './views/Accounts.jsx';
import Budget from './views/Budget.jsx';
import Goals from './views/Goals.jsx';
import Reports from './views/Reports.jsx';
import Recurring from './views/Recurring.jsx';
import Insights from './views/Insights.jsx';
import Settings from './views/Settings.jsx';
import Zelje from './views/Zelje.jsx';
import { spremljajSistem } from './tema.js';
import { pocistiSlike, slikeZaKopijo } from './slike.js';
import { T, zaPrevod, pripraviJezik, izberiJezik, trenutniJezik } from './jezik.js';

// Vsakdanji pogledi so spredaj, redkeje rabljeni pod "Več" (avtor, 3. 10. 2026: sledilnik naj bo enostaven;
// devet enakovrednih pogledov je bilo preveč). Nič ni odstranjeno, samo razvrščeno.
// Na telefonu je v spodnji vrstici TABS z gumbom + za vnos na sredini; vse drugo je pod "Več", Redni
// stroški in Proračun na vrhu (avtor, 18. 10. 2026: "kot na predlogu").
const NAV = [
  { id: 'pregled',     label: zaPrevod('Pregled'),     icon: 'dashboard' },
  { id: 'transakcije', label: zaPrevod('Transakcije'), icon: 'list' },
  { id: 'analiza',     label: zaPrevod('Analiza'),     icon: 'calendar' },
  { id: 'ponavljajoce', label: zaPrevod('Redni stroški'), icon: 'repeat' },
  { id: 'proracun',    label: zaPrevod('Proračun'),    icon: 'budget' },
  { id: 'porocila',    label: zaPrevod('Poročila'),    icon: 'chart',     more: true },
  { id: 'racuni',      label: zaPrevod('Računi'),      icon: 'card',      more: true },
  { id: 'cilji',       label: zaPrevod('Cilji'),       icon: 'target',    more: true },
  { id: 'zelje',       label: zaPrevod('Seznam želja'), icon: 'heart',    more: true },
  { id: 'vpogledi',    label: zaPrevod('Vpogledi'),    icon: 'lightbulb', more: true },
  { id: 'nastavitve',  label: zaPrevod('Nastavitve'),  icon: 'settings',  more: true },
];
const TABS = ['pregled', 'transakcije', 'analiza'];

const ICONS = {
  dashboard: <><rect x="3.5" y="3.5" width="7" height="8.5" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.8" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.8" /><rect x="3.5" y="15" width="7" height="5.5" rx="1.8" /></>,
  list:      <><path d="M9 6.5h11" /><path d="M9 12h11" /><path d="M9 17.5h11" /><circle cx="4.75" cy="6.5" r="1.1" /><circle cx="4.75" cy="12" r="1.1" /><circle cx="4.75" cy="17.5" r="1.1" /></>,
  card:      <><rect x="2.75" y="5.5" width="18.5" height="13" rx="2.5" /><path d="M2.75 10h18.5" /><path d="M6.5 15h3" /></>,
  budget:    <><circle cx="12" cy="12" r="8.75" /><path d="M12 3.25V12l6.2 6.2" /></>,
  target:    <><circle cx="12" cy="12" r="8.75" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.25" /></>,
  chart:     <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M21 20H3" /></>,
  repeat:    <><path d="M17 2.5 20.5 6 17 9.5" /><path d="M3.5 11.5V10A4 4 0 0 1 7.5 6h13" /><path d="M7 21.5 3.5 18 7 14.5" /><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13" /></>,
  lightbulb: <><path d="M9 18h6" /><path d="M10 21.5h4" /><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.8.6 1.3 1.5 1.3 2.5v1.2h5v-1.2c0-1 .5-1.9 1.3-2.5A6.5 6.5 0 0 0 12 2.5z" /></>,
  settings:  <><path d="M4 6.5h9" /><path d="M17 6.5h3" /><circle cx="15" cy="6.5" r="2" /><path d="M4 12h3" /><path d="M11 12h9" /><circle cx="9" cy="12" r="2" /><path d="M4 17.5h11" /><path d="M19 17.5h1" /><circle cx="17" cy="17.5" r="2" /></>,
  more:      <><circle cx="6" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18" cy="12" r="1.4" /></>,
  calendar:  <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4M16 3v4" /><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.25h2M11 17.25h2" /></>,
  plus:      <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  lock:      <><rect x="5" y="10.5" width="14" height="10" rx="2.2" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" /></>,
  table:     <><rect x="3.5" y="4.5" width="17" height="15" rx="2.2" /><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10" /></>,
  shield:    <><path d="M12 3 4.75 6v5.5c0 4.5 3.1 8.2 7.25 9.5 4.15-1.3 7.25-5 7.25-9.5V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  chevron:   <path d="m9.5 6 6 6-6 6" />,
  heart:     <path d="M12 20s-7.5-4.5-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.5 12 20 12 20z" />,
};

function NavIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

// Aplikacija na telefonu za avtorjev poskusni mesec (18. 10. 2026): brez prijave, podatki samo na napravi.
// Prijava, sinhronizacija in premium iz stare strani (veja arhiv-2026-10-10) pridejo, ko gre izdelek na trg.
//
// prototip (avtor, 17. 12. 2026): stran /aplikacija/prototip/ z nasveti po aplikaciji. Dela na kopiji podatkov pod
// svojim ključem (store.js), ne briše slik računov in pravo aplikacijo pusti nedotaknjeno.
export default function MoneyTracker({ prototip = false }) {
  useState(() => {
    // Jezik pred nalaganjem podatkov: nov uporabnik dobi angleška imena kategorij in računov (jezik.js).
    pripraviJezik(KLJUC_PODATKOV);
    if (!prototip) return null;
    nastaviKljucShrambe(KLJUC_PROTOTIP);
    try { pripraviPrototip(localStorage); } catch { /* zasebno okno: prototip začne prazen */ }
    return null;
  });
  return <MoneyTrackerInner prototip={prototip} />;
}

function MoneyTrackerInner({ prototip }) {
  const [state, dispatch] = useReducer(reducer, null, () => loadState());
  const [view, setView] = useState('pregled');
  const [moreOpen, setMoreOpen] = useState(false);
  const [vnosOpen, setVnosOpen] = useState(false);
  const [vnos, setVnos] = useState(null);
  const [autoPosted, setAutoPosted] = useState([]);
  const [kopija, setKopija] = useState(() => zadnjaKopija());
  const [kopijaOpen, setKopijaOpen] = useState(false);
  const [namen, setNamen] = useState(null);
  // Prototip: nasvet, ki je odprl obrazec (korak in stran, s katere je prišel), in korak, ki naj bo odprt v Vpogledih
  // po vrnitvi.
  const [aktivni, setAktivni] = useState(null);
  const [vrnitev, setVrnitev] = useState(null);
  const [jezik, setJezik] = useState(() => trenutniJezik());

  // Menjava jezika v Nastavitvah: velja takoj, privzeta imena se prevedejo, vsi pogledi se izrišejo na novo.
  function zamenjajJezik(j) {
    izberiJezik(j);
    dispatch({ type: 'jezik/prevedi', jezik: j });
    setJezik(j);
  }

  // Brskalnik sme podatke spletne strani ob pomanjkanju prostora izbrisati; trajna shramba to prepreči.
  // Nameščena aplikacija jo na Androidu običajno dobi brez vprašanja.
  useEffect(() => { navigator.storage?.persist?.().catch(() => {}); }, []);

  // Tema po izbiri v Nastavitvah; pri sistemski sledi telefonu tudi med uporabo (tema.js).
  useEffect(() => spremljajSistem(), []);

  // Slike računov, ki jih ne uporablja več noben vnos (izbrisan vnos, preklicano urejanje), se pobrišejo ob odprtju.
  // V prototipu ne, ker si shrambo slik deli s pravo aplikacijo.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!prototip) pocistiSlike(state).catch(() => {}); }, []);

  // "Shrani kopijo" ponudi izbiro: Excel za pregled ali JSON za obnovo (avtor, 21. 10. 2026).
  function shraniKopijo() {
    setMoreOpen(false);
    setKopijaOpen(true);
  }

  // Varnostna kopija vsebuje tudi slike računov (avtor, 4. 11. 2026). Če jih ni mogoče prebrati, gre kopija brez njih.
  async function shraniJson() {
    let slike = {};
    try {
      slike = await slikeZaKopijo(state);
    } catch {
      alert(T('Slik računov ni bilo mogoče dodati v kopijo. Kopija vsebuje vse vnose brez slik.'));
    }
    exportJson(state, slike);
    setKopija(zadnjaKopija());
    setKopijaOpen(false);
  }

  function shraniExcel() {
    const napaka = exportXlsx(state);
    if (napaka) alert(napaka);
    else setKopijaOpen(false);
  }

  // Nov pogled se odpre na vrhu, kot v aplikaciji; brez tega bi ostal na višini prejšnjega.
  function go(id) {
    setView(id);
    setVrnitev(null);
    setMoreOpen(false);
    window.scrollTo({ top: 0 });
  }

  // Redni stroški se vpišejo sami: ob odprtju in ob vsaki spremembi pravil (avtor, 3. 10. 2026).
  // Kaj je bilo vpisano, pove obvestilo, da se nič ne zgodi potiho.
  useEffect(() => {
    const today = todayIso();
    const { posted } = postDueRecurring(state, today);
    if (!posted.length) return;
    setAutoPosted((prev) => [...prev, ...posted]);
    dispatch({ type: 'recurring/run', today });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.recurring, state.accounts]);

  // Vsaka sprememba se takoj shrani na napravo.
  useEffect(() => { saveState(state); }, [state]);

  // Obvestilo po vnosu s telefona izgine samo po nekaj sekundah.
  useEffect(() => {
    if (!vnos) return undefined;
    const t = setTimeout(() => setVnos(null), 6000);
    return () => clearTimeout(t);
  }, [vnos]);



  const daily = NAV.filter((n) => !n.more);
  const more = NAV.filter((n) => n.more);
  const tabs = TABS.map((id) => NAV.find((n) => n.id === id));
  const vec = NAV.filter((n) => !TABS.includes(n.id));
  const inMore = !TABS.includes(view);
  const kopijaBesedilo = T('Zadnja varnostna kopija: {datum}.', { datum: kopija ? fmtDate(kopija) : T('še nobene') });

  // Nasveti po aplikaciji (v pravi aplikaciji od 20. 12. 2026, prej samo v prototipu); izklop in vklop z enim
  // gumbom (settings.nasveti). prototip pove Nastavitvam, da se briše samo kopija.
  const nasveti = {
    prototip,
    vklopljeni: state.settings.nasveti !== false,
    izklopi: () => dispatch({ type: 'settings/update', settings: { nasveti: false } }),
    vklopi: () => dispatch({ type: 'settings/update', settings: { nasveti: true } }),
    opravljeni: state.settings.nasvetiOpravljeni ?? [],
    preklopiOpravljeno: (i) => {
      const zdaj = state.settings.nasvetiOpravljeni ?? [];
      dispatch({ type: 'settings/update', settings: { nasvetiOpravljeni: zdaj.includes(i) ? zdaj.filter((x) => x !== i) : [...zdaj, i] } });
    },
    onNav: go,
    // Klik na nasvet: odpre stran in na njej obrazec z izpolnjenimi polji (store.js akcijaNasveta, useNamen).
    akcija: (korak) => akcijaNasveta(korak, state, todayIso(), view),
    izvedi: (korak) => {
      const a = akcijaNasveta(korak, state, todayIso(), view);
      if (!a) return;
      if (a.namen?.vrsta === 'vnos') { setVnosOpen(true); return; }
      if (a.namen) {
        setNamen({ ...a.namen, kdaj: Date.now() });
        setAktivni({ korak, izvor: view });
      }
      if (a.pogled && a.pogled !== view) go(a.pogled);
    },
    namen,
    porabiNamen: () => setNamen(null),
    // Obrazec iz nasveta je zaprt brez shranjevanja: nazaj na stran z nasvetom, ki ostane (v Vpogledih isti korak).
    zaprto: () => {
      if (!aktivni) return;
      setAktivni(null);
      if (aktivni.izvor === view) return;
      go(aktivni.izvor);
      if (aktivni.izvor === 'vpogledi') setVrnitev(aktivni.korak - 1);
    },
    vrnitev,
  };

  // Shranjen obrazec iz nasveta konča korak (store.js koncaNasvet): korak se označi kot opravljen in njegova kartica
  // izgine.
  const dispatchStrani = (action) => {
    dispatch(action);
    if (!aktivni || !koncaNasvet(aktivni.korak, action)) return;
    const opravljeni = state.settings.nasvetiOpravljeni ?? [];
    if (!opravljeni.includes(aktivni.korak - 1)) dispatch({ type: 'settings/update', settings: { nasvetiOpravljeni: [...opravljeni, aktivni.korak - 1] } });
    setAktivni(null);
  };

  function renderView() {
    switch (view) {
      // Hiter vnos je na vrhu pregleda in transakcij (avtor, 3. 10. 2026: na telefonu pred vsem drugim).
      case 'pregled':      return <Dashboard state={state} dispatch={dispatchStrani} onNav={go} />;
      case 'transakcije':  return <Transactions state={state} dispatch={dispatchStrani} />;
      case 'analiza':      return <Analysis state={state} />;
      case 'racuni':       return <Accounts state={state} dispatch={dispatchStrani} />;
      case 'proracun':     return <Budget state={state} dispatch={dispatchStrani} />;
      case 'cilji':        return <Goals state={state} dispatch={dispatchStrani} />;
      case 'zelje':        return <Zelje state={state} dispatch={dispatchStrani} />;
      case 'porocila':     return <Reports state={state} />;
      case 'ponavljajoce': return <Recurring state={state} dispatch={dispatchStrani} />;
      case 'vpogledi':     return <Insights onNav={go} />;
      case 'nastavitve':   return <Settings state={state} dispatch={dispatchStrani} onKopija={shraniKopijo} jezik={jezik} onJezik={zamenjajJezik} />;
      default: return null;
    }
  }
  function osveziKopijo() {
    if (!confirm(T('Kopijo v prototipu zamenjam s tvojimi pravimi podatki? Spremembe v prototipu se izgubijo.'))) return;
    try { pripraviPrototip(localStorage, true); } catch { /* zasebno okno */ }
    location.reload();
  }

  return (
    <NasvetiKontekst.Provider value={nasveti}>
    <div className="sl" key={jezik}>
      <div className="sl-shell">
        <aside className="sl-side">
          <div className="sl-brand">
            <span className="sl-brand-mark"><NavIcon name="chart" size={18} /></span>
            <div>
              <div className="sl-brand-name">{T('Sledilnik financ')}</div>
              <div className="sl-brand-sub">Engineering Investor</div>
            </div>
          </div>
          <nav aria-label={T('Pogledi')}>
            {daily.map((n) => (
              <button key={n.id} className="sl-side-link" aria-current={view === n.id ? 'page' : undefined} onClick={() => go(n.id)}>
                <NavIcon name={n.icon} />{T(n.label)}
              </button>
            ))}
            <div className="sl-side-group">{T('Več')}</div>
            {more.map((n) => (
              <button key={n.id} className="sl-side-link" aria-current={view === n.id ? 'page' : undefined} onClick={() => go(n.id)}>
                <NavIcon name={n.icon} />{T(n.label)}
              </button>
            ))}
          </nav>
          <div className="sl-side-foot sl-card" style={{ padding: '0.8rem 0.85rem', fontSize: '0.78rem', color: 'var(--sl-muted)', lineHeight: 1.5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--sl-ink)', marginBottom: 2 }}>
              <NavIcon name="lock" size={15} />{T('Samo na tej napravi')}
            </div>
            {kopijaBesedilo}{' '}
            <button className="sl-link" onClick={shraniKopijo}>{T('Shrani kopijo')}</button>
          </div>
        </aside>

        <main className="sl-main">
          <div className="sl-content">
            {prototip && (
              <div className="sl-notice" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                <div><strong>{T('Prototip.')}</strong> {T('Delaš na kopiji svojih podatkov, prava aplikacija ostane nespremenjena.')}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <Button variant="secondary" size="sm" onClick={osveziKopijo}>{T('Osveži kopijo')}</Button>
                  <a className="sl-btn sl-btn--secondary sl-btn--sm" href="/aplikacija/" style={{ textDecoration: 'none' }}>{T('Prava aplikacija')}</a>
                </div>
              </div>
            )}
            {potrebnaKopija(state, kopija) && (
              <Notice tone="warn" action={<Button variant="secondary" size="sm" onClick={shraniKopijo}>{T('Shrani kopijo')}</Button>}>
                <strong>{T('Podatki so samo na tem telefonu.')}</strong> {kopija ? T('Zadnja varnostna kopija je bila {datum}.', { datum: fmtDate(kopija) }) : T('Varnostne kopije še nisi shranil.')}
              </Notice>
            )}
            {hasDemo(state) && (
              <Notice tone="info" action={<Button variant="secondary" size="sm" onClick={() => dispatch({ type: 'demo/remove' })}>{T('Odstrani')}</Button>}>
                <strong>{T('Prikazani so testni podatki.')}</strong> {T('Tvoji vnosi so med njimi in ostanejo, ko testne odstraniš.')}
              </Notice>
            )}
            {autoPosted.length > 0 && (
              <Notice tone="good" onClose={() => setAutoPosted([])}>
                <strong>{T('Redni stroški so vpisani sami ({n}):', { n: autoPosted.length })}</strong>{' '}
                {autoPosted.slice(0, 6).map((t) => `${t.payee} ${fmtEur(t.amount, true)} (${fmtDanMesec(t.date)})`).join(', ')}
                {autoPosted.length > 6 && T(' in še {n}', { n: autoPosted.length - 6 })}.{' '}
                <button className="sl-link" onClick={() => { go('ponavljajoce'); setAutoPosted([]); }}>{T('Uredi pravila')}</button>
              </Notice>
            )}
            {/* Nov pogled se pokaže z rahlim prehodom (ključ: ob menjavi se izriše na novo). */}
            <div key={view} className="sl-view">{renderView()}</div>
          </div>
        </main>
      </div>

      <nav className="sl-tabs" aria-label={T('Pogledi')}>
        {tabs.map((n, i) => (
          <span key={n.id} style={{ display: 'contents' }}>
            {i === 2 && (
              <button className="sl-tab sl-tab-add" aria-label={T('Nov vnos')} aria-haspopup="dialog" onClick={() => setVnosOpen(true)}>
                <span className="sl-fab"><NavIcon name="plus" size={24} /></span>
              </button>
            )}
            <button className="sl-tab" aria-current={view === n.id ? 'page' : undefined} onClick={() => go(n.id)}>
              <NavIcon name={n.icon} size={21} />{T(n.label)}
            </button>
          </span>
        ))}
        <button className="sl-tab" aria-current={inMore ? 'page' : undefined} aria-haspopup="dialog" onClick={() => setMoreOpen(true)}>
          <NavIcon name="more" size={21} />{T('Več')}
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title={T('Več')}>
        <div className="sl-card sl-list">
          {vec.map((n) => (
            <button key={n.id} className="sl-row" onClick={() => go(n.id)} style={view === n.id ? { color: 'var(--sl-accent)' } : undefined}>
              <span className="sl-ico" style={{ background: 'var(--sl-field)', color: view === n.id ? 'var(--sl-accent)' : 'var(--sl-ink)' }}><NavIcon name={n.icon} /></span>
              <span className="sl-row-title" style={{ color: 'inherit' }}>{T(n.label)}</span>
              <span className="sl-subtle"><NavIcon name="chevron" size={18} /></span>
            </button>
          ))}
        </div>
        <div style={{ marginTop: '0.9rem', display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: 'var(--sl-muted)', lineHeight: 1.5 }}>
          <NavIcon name="lock" size={16} />
          <span style={{ flex: 1 }}>{T('Podatki so samo na tej napravi.')} {kopijaBesedilo}</span>
          <Button variant="secondary" size="sm" onClick={shraniKopijo}>{T('Shrani kopijo')}</Button>
        </div>
      </Modal>

      <Modal open={kopijaOpen} onClose={() => setKopijaOpen(false)} title={T('Shrani kopijo')}>
        <div className="sl-card sl-list">
          {[
            ['table', 'Excel', T('Preglednica za ogled in tiskanje'), '.xlsx', shraniExcel],
            ['shield', T('Varnostna kopija'), T('Za obnovo na tem ali novem telefonu'), '.json', shraniJson],
          ].map(([ikona, ime, opis, koncnica, akcija]) => (
            <button key={koncnica} className="sl-row" onClick={akcija}>
              <span className="sl-ico" style={{ background: 'var(--sl-field)', color: 'var(--sl-ink)' }}><NavIcon name={ikona} /></span>
              <span style={{ minWidth: 0 }}>
                <div className="sl-row-title">{ime}</div>
                <div className="sl-row-sub">{opis}</div>
              </span>
              <span className="sl-tag">{koncnica}</span>
            </button>
          ))}
        </div>
        <p className="sl-hint" style={{ margin: '0.75rem 0 0' }}>
          {T('Excel ima liste Po mesecih, Transakcije, Računi, Proračun in Redni stroški. Nazaj v aplikacijo se uvozi samo varnostna kopija.')} {kopijaBesedilo}
        </p>
      </Modal>

      <VnosList open={vnosOpen} state={state} dispatch={dispatch} onClose={() => setVnosOpen(false)} onAdded={setVnos} />
      {vnos && (
        <div key={vnos.id} className="sl-toast" role="status">
          <span style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ fontWeight: 600 }}>{T('Dodano:')}</strong>{' '}
            {[vnos.payee, state.categories.find((c) => c.id === vnos.categoryId)?.name, fmtEur(vnos.amount, true)].filter(Boolean).join(' · ')}
          </span>
          <button className="sl-link" onClick={() => { dispatch({ type: 'tx/remove', id: vnos.id }); setVnos(null); }}>{T('Razveljavi')}</button>
        </div>
      )}
    </div>
    </NasvetiKontekst.Provider>
  );
}
