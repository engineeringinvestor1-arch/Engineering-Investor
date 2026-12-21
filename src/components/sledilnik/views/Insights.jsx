import { useState } from 'react';
import { Button, Card, PageHeader } from '../ui.jsx';
import { NASVETI, OPOMBA, nasveti } from '../nasveti.js';
import { ProgressBar } from '../charts.jsx';
import { useNasveti } from '../NasvetiVAplikaciji.jsx';
import { T } from '../jezik.js';

/**
 * Vpogledi (avtor, 17. 12. 2026: "vpoglede morava ponovno napisati ker to je zelo slabo narejeno"). Namesto
 * splošnih izračunov (pravilo 50/30/20 po imenih kategorij, FIRE s predpostavljenim donosom) deset korakov, ki jih
 * je napisal avtor (nasveti.js). Korak se razpre z dotikom; kjer aplikacija pri koraku pomaga, gumb odpre stran.
 */

const PUSCICA = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9.5 6 6 6-6 6" />
  </svg>
);

// "Plaz: najprej ..." pokaže ime metode krepko.
function Tocka({ besedilo }) {
  const m = besedilo.match(/^([^:]{2,25}):\s(.*)$/);
  return <li>{m ? <><strong>{m[1]}:</strong> {m[2]}</> : besedilo}</li>;
}

export default function Insights({ onNav }) {
  // Vklop nasvetov po aplikaciji in kljukica "opravljeno" pri vsakem koraku. Po vrnitvi iz zaprtega
  // obrazca je odprt isti korak kot prej.
  const n = useNasveti();
  const [odprt, setOdprt] = useState(() => n?.vrnitev ?? 0);
  const opravljenih = n ? n.opravljeni.length : 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader title={T('Vpogledi')} subtitle={T('Deset korakov do urejenih financ')} />
      {n && (
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="sl-sectitle">{T('Nasveti po aplikaciji')}</div>
              <div className="sl-secsub">{T('Korak se pokaže na strani, kjer ti pomaga, s tvojimi številkami.')}</div>
            </div>
            <div className="sl-seg" role="group" aria-label={T('Nasveti po aplikaciji')} style={{ flex: 'none' }}>
              <button type="button" aria-pressed={n.vklopljeni} onClick={n.vklopi}>{T('Vklopljeni')}</button>
              <button type="button" aria-pressed={!n.vklopljeni} onClick={n.izklopi}>{T('Izklopljeni')}</button>
            </div>
          </div>
          <div style={{ marginTop: 14, fontSize: '0.8rem', color: 'var(--sl-muted)' }}>{T('Opravljeno {n} od {skupaj}', { n: opravljenih, skupaj: NASVETI.length })}</div>
          <div style={{ marginTop: 6 }}><ProgressBar value={opravljenih} max={NASVETI.length} color="var(--sl-in)" /></div>
        </Card>
      )}
      <Card padding="0" style={{ overflow: 'hidden' }}>
        <div className="sl-list">
          {nasveti().map((korak, i) => {
            const open = odprt === i;
            return (
              <div key={korak.naslov} className="sl-row-wrap">
                <button type="button" className="sl-row" aria-expanded={open} onClick={() => setOdprt(open ? null : i)}>
                  <span className={n?.opravljeni.includes(i) ? 'sl-nasvet-st sl-nasvet-st--opravljen' : 'sl-nasvet-st'} aria-hidden="true">{n?.opravljeni.includes(i) ? '✓' : i + 1}</span>
                  <span className="sl-row-title" style={{ whiteSpace: 'normal' }}>{korak.naslov}</span>
                  <span className="sl-subtle" style={{ display: 'flex', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>{PUSCICA}</span>
                </button>
                <div className="sl-expand" data-open={open}>
                  <div>
                    <div className="sl-nasvet">
                      {korak.vsebina.map((del, j) => (Array.isArray(del)
                        ? <ul key={j}>{del.map((t) => <Tocka key={t} besedilo={t} />)}</ul>
                        : <p key={j}>{del}</p>))}
                      <div className="sl-nasvet-naredi"><strong>{T('Naredi zdaj:')}</strong> {korak.naredi}</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {n ? (
                          // Gumb odpre mesto, kjer korak izvedeš, z izpolnjenim obrazcem (store.js akcijaNasveta).
                          n.akcija(i + 1) && <Button size="sm" onClick={() => n.izvedi(i + 1)}>{n.akcija(i + 1).gumb}</Button>
                        ) : korak.pogled && onNav && (
                          <Button variant="secondary" size="sm" onClick={() => onNav(korak.pogled)}>{korak.gumb}</Button>
                        )}
                        {n && (
                          <Button variant={n.opravljeni.includes(i) ? 'secondary' : 'ghost'} size="sm" onClick={() => n.preklopiOpravljeno(i)}>
                            {n.opravljeni.includes(i) ? T('Opravljeno ✓') : T('Označi kot opravljeno')}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <div className="sl-hint" style={{ textAlign: 'center' }}>{T(OPOMBA)}</div>
    </div>
  );
}
