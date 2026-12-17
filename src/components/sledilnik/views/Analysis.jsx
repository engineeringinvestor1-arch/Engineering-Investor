import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PageHeader, Button } from '../ui.jsx';
import { KoledarPorabe, TedniMeseca, ZadnjiMeseci } from '../pripomocki.jsx';
import { meseciAnalize, monthName, monthOverview, todayIso } from '../store.js';

/**
 * Analiza (avtor, 18. 10. 2026: "koledar za hiter pregled, kateri dan si največ zapravil, in primerjava
 * tednov in mesecev"). Koledar, tedni in meseci so v pripomocki.jsx, ker jih je mogoče dodati tudi na
 * pregled; izračuni so v store.js (dnevnaPoraba, stopnjePorabe, tedenskaPoraba, mesecnaPoraba) s preizkusi.
 *
 * Meseci so strani drug ob drugem, med katerimi drsiš s prstom (avtor, 17. 12. 2026: "zelim da te grafe lahko
 * skrolam levo desno tako da ko pritisnem na prejsnji mesec ne kar izgine"). Puščici in stolpec v grafu Meseci
 * stran gladko premakneta. Izriše se ta mesec, sosednji in vsi, do katerih si že prišel (meseciAnalize v store.js).
 */

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const Chevron = ({ dir }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'm14.5 6-6 6 6 6' : 'm9.5 6 6 6-6 6'} />
  </svg>
);

// En mesec analize. memo: med drsenjem se izriše na novo samo, ko se spremenijo podatki.
const MesecAnalize = memo(function MesecAnalize({ state, ym, today, onPick }) {
  const o = useMemo(() => monthOverview(state, ym, today), [state, ym, today]);
  return (
    <>
      <KoledarPorabe state={state} ym={ym} today={today} />
      <div className="sl-grid2">
        <TedniMeseca state={state} ym={ym} today={today} />
        <ZadnjiMeseci state={state} ym={ym} o={o} onPick={onPick} />
      </div>
    </>
  );
});

export default function Analysis({ state }) {
  const today = todayIso();
  const currentYm = today.slice(0, 7);
  const meseci = useMemo(() => meseciAnalize(state.transactions, currentYm), [state.transactions, currentYm]);
  const [ym, setYm] = useState(currentYm);
  // Najstarejši mesec, do katerega si prišel; starejši od njegovega soseda se še ne izrišejo.
  const [najstarejsi, setNajstarejsi] = useState(currentYm);
  const pager = useRef(null);
  const zdaj = useRef({ ym, meseci });
  zdaj.current = { ym, meseci };

  // Ob odprtju in ob spremembi seznama mesecev stran pokaže izbrani mesec brez premika.
  useLayoutEffect(() => {
    const el = pager.current;
    if (el) el.scrollLeft = Math.max(0, meseci.indexOf(zdaj.current.ym)) * el.clientWidth;
  }, [meseci.length]);

  // Ob obratu telefona ali spremembi širine ostane isti mesec.
  useLayoutEffect(() => {
    const el = pager.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let sirina = el.clientWidth;
    const ob = new ResizeObserver(() => {
      if (el.clientWidth === sirina) return;
      sirina = el.clientWidth;
      el.scrollLeft = Math.max(0, zdaj.current.meseci.indexOf(zdaj.current.ym)) * sirina;
    });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);

  function onScroll() {
    const el = pager.current;
    const m = meseci[Math.round(el.scrollLeft / el.clientWidth)];
    if (!m || m === zdaj.current.ym) return;
    setYm(m);
    setNajstarejsi((n) => (m < n ? m : n));
  }

  // Gladko na izbrani mesec; mesec pred prvim gre na prvega.
  const pojdi = useCallback((m) => {
    const { meseci: vsi } = zdaj.current;
    const el = pager.current;
    if (!el) return;
    const i = m < vsi[0] ? 0 : Math.max(0, vsi.indexOf(m > vsi.at(-1) ? vsi.at(-1) : m));
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  const i = meseci.indexOf(ym);
  const prvi = meseci[0];
  const izrisan = (m) => m >= najstarejsi || m === meseci[Math.max(0, meseci.indexOf(najstarejsi) - 1)];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader
        title="Analiza"
        subtitle={`${cap(monthName(ym))} ${ym.slice(0, 4)}`}
        action={(
          <div className="sl-monthbar-nav">
            {ym !== currentYm && <Button variant="ghost" size="sm" onClick={() => pojdi(currentYm)}>Ta mesec</Button>}
            <button type="button" className="sl-iconbtn" aria-label="Prejšnji mesec" disabled={ym <= prvi} onClick={() => pojdi(meseci[i - 1])}><Chevron dir="left" /></button>
            <button type="button" className="sl-iconbtn" aria-label="Naslednji mesec" disabled={ym >= currentYm} onClick={() => pojdi(meseci[i + 1])}><Chevron /></button>
          </div>
        )}
      />
      <div className="sl-pager" ref={pager} onScroll={onScroll}>
        {meseci.map((m) => (
          <div key={m} className="sl-pager-stran" aria-hidden={m !== ym} inert={m !== ym}>
            {izrisan(m) && <MesecAnalize state={state} ym={m} today={today} onPick={pojdi} />}
          </div>
        ))}
      </div>
    </div>
  );
}
