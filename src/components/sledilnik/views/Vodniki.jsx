import { Card, PageHeader } from '../ui.jsx';
import { Znak } from '../ikone.jsx';
import NavIcon from '../NavIcon.jsx';
import { NAPISI, VODNIKI } from '../vodniki.js';
import { useVodniki } from '../VodnikiVAplikaciji.jsx';
import { T } from '../jezik.js';

/** Seznam vodnikov (avtor, 23. 12. 2026). Izbrani se odpre v oknu, da je isti kot s povezave drugje v aplikaciji. */
export default function Vodniki() {
  const vodniki = useVodniki();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader title={T('Vodniki')} subtitle={NAPISI.podnaslov} />
      <Card padding="0" style={{ overflow: 'hidden' }}>
        <div className="sl-list">
          {VODNIKI.map((v) => (
            <button key={v.id} type="button" className="sl-row sl-vod-izbira" aria-haspopup="dialog" onClick={() => vodniki.odpri(v.id)}>
              <span className="sl-ico" style={{ background: 'var(--sl-accent-soft)', color: 'var(--sl-accent)' }}><Znak ime={v.ikona} /></span>
              <span style={{ minWidth: 0 }}>
                <span className="sl-row-title">{v.naslov}</span>
                <span className="sl-row-sub">{v.opis}</span>
              </span>
              <span className="sl-subtle"><NavIcon name="chevron" size={18} /></span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
