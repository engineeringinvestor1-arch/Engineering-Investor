import { useMemo, useState } from 'react';
import { PageHeader, Button } from '../ui.jsx';
import { KamGreDenar, KoledarPorabe, TedniMeseca, ZadnjiMeseci } from '../pripomocki.jsx';
import { monthName, monthOverview, shiftMonth, todayIso } from '../store.js';
import { T } from '../jezik.js';

/**
 * Analiza (avtor, 18. 10. 2026: "koledar za hiter pregled, kateri dan si največ zapravil, in primerjava
 * tednov in mesecev"). Koledar, tedni in meseci so v pripomocki.jsx, ker jih je mogoče dodati tudi na
 * pregled; izračuni so v store.js (dnevnaPoraba, stopnjePorabe, tedenskaPoraba, mesecnaPoraba) s preizkusi.
 * Na vrhu je "Kam gre denar" (avtor, 20. 12. 2026): kategorije in trgovine izbranega meseca.
 */

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const Chevron = ({ dir }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'm14.5 6-6 6 6 6' : 'm9.5 6 6 6-6 6'} />
  </svg>
);

export default function Analysis({ state }) {
  const today = todayIso();
  const currentYm = today.slice(0, 7);
  const [ym, setYm] = useState(currentYm);
  const o = useMemo(() => monthOverview(state, ym, today), [state, ym, today]);
  const changeMonth = (next) => setYm(next > currentYm ? currentYm : next);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader
        title={T('Analiza')}
        subtitle={`${cap(monthName(ym))} ${ym.slice(0, 4)}`}
        action={(
          <div className="sl-monthbar-nav">
            {ym !== currentYm && <Button variant="ghost" size="sm" onClick={() => changeMonth(currentYm)}>{T('Ta mesec')}</Button>}
            <button type="button" className="sl-iconbtn" aria-label={T('Prejšnji mesec')} onClick={() => changeMonth(shiftMonth(ym, -1))}><Chevron dir="left" /></button>
            <button type="button" className="sl-iconbtn" aria-label={T('Naslednji mesec')} disabled={ym >= currentYm} onClick={() => changeMonth(shiftMonth(ym, 1))}><Chevron /></button>
          </div>
        )}
      />
      <div key={`kam-${ym}`} className="sl-fadein"><KamGreDenar state={state} ym={ym} /></div>
      <div key={`koledar-${ym}`} className="sl-fadein"><KoledarPorabe state={state} ym={ym} today={today} /></div>
      {/* Graf Meseci ostane na mestu, ko izbereš drug mesec; na novo se pokažejo samo tedni (avtor, 17. 12. 2026). */}
      <div className="sl-grid2">
        <div key={`tedni-${ym}`} className="sl-fadein"><TedniMeseca state={state} ym={ym} today={today} /></div>
        <ZadnjiMeseci state={state} ym={ym} o={o} onPick={changeMonth} />
      </div>
    </div>
  );
}
