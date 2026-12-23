import { Znak } from './ikone.jsx';
import NavIcon from './NavIcon.jsx';

/**
 * Sličica zaslona v vodniku: pomanjšan izrez aplikacije iz njenih pravih gradnikov (razredi iz sledilnik.css), zato
 * sledi temi in se ob spremembi videza spremeni z aplikacijo; posnetkov zaslona ni treba delati znova. Gumbi so samo
 * narisani. Bralniki zaslona sličico preskočijo, ker isto pove besedilo koraka; primerjavo preberejo.
 */
const ZNAKI_STRANI = { nastavitve: 'settings', tabela: 'table', scit: 'shield' };
const Ikona = ({ znak, size = 18 }) => (ZNAKI_STRANI[znak] ? <NavIcon name={ZNAKI_STRANI[znak]} size={size} /> : <Znak ime={znak} size={size} />);
const tu = (da, ...razredi) => [...razredi, da && 'sl-vod-tu'].filter(Boolean).join(' ');

const KOSI = {
  // Vrstice seznama, na primer izbira v oknu Shrani kopijo ali vnos v Transakcijah.
  vrstice: ({ vrstice }) => (
    <div className="sl-card sl-list">
      {vrstice.map((v) => (
        <div key={v.naslov} className={tu(v.tu, 'sl-row')}>
          <span className="sl-ico" style={{ background: 'var(--sl-field)' }}><Ikona znak={v.znak} /></span>
          <span style={{ minWidth: 0 }}>
            <span className="sl-row-title" style={{ display: 'block' }}>{v.naslov}</span>
            {v.pod && <span className="sl-row-sub" style={{ display: 'block' }}>{v.pod}</span>}
          </span>
          {v.oznaka ? <span className="sl-tag">{v.oznaka}</span>
            : v.puscica ? <span className="sl-subtle"><NavIcon name="chevron" size={18} /></span>
              : <span className="sl-row-amount sl-muted">{v.desno}</span>}
        </div>
      ))}
    </div>
  ),
  // Spodnja vrstica okna Več.
  noga: ({ besedilo, gumb, tu: obkrozi }) => (
    <div className="sl-vod-noga">
      <NavIcon name="lock" size={16} /><span style={{ flex: 1 }}>{besedilo}</span>
      <span className={tu(obkrozi, 'sl-btn sl-btn--secondary sl-btn--sm')}>{gumb}</span>
    </div>
  ),
  gumbi: ({ naslov, gumbi }) => (
    <div className="sl-vod-gumbi">
      {naslov && <span className="sl-vod-krepko">{naslov}</span>}
      {gumbi.map((g) => <span key={g.ime} className={tu(g.tu, `sl-btn sl-btn--${g.videz} sl-btn--md`)}>{g.ime}</span>)}
    </div>
  ),
  // Preklopnik z več možnostmi; tu je številka možnosti, ki jo pritisneš.
  izbira: ({ napis, moznosti, izbrana, tu: obkrozi }) => (
    <div className="sl-vod-polje">
      {napis && <span className="sl-label">{napis}</span>}
      <span className="sl-seg sl-vod-seg">
        {moznosti.map((m, i) => <span key={m} className={tu(obkrozi === i)} data-izbrana={izbrana === i || undefined}>{m}</span>)}
      </span>
    </div>
  ),
  polja: ({ polja }) => (
    <div className="sl-form-2">
      {polja.map(([napis, vrednost, obkrozi]) => (
        <div key={napis} className="sl-vod-polje">
          <span className="sl-label">{napis}</span>
          <span className={tu(obkrozi, 'sl-input sl-vod-vnos')}>{vrednost}</span>
        </div>
      ))}
    </div>
  ),
  stevci: ({ stevci }) => (
    <div className="sl-vod-stevci">
      {stevci.map(([ime, stevilo, obkrozi]) => <span key={ime} className={tu(obkrozi)}>{ime} <strong className="sl-num">{stevilo}</strong></span>)}
    </div>
  ),
  obvestilo: ({ krepko, besedilo }) => (
    <div className="sl-notice sl-notice--good">
      <span className="sl-notice-ico"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
      <span className="sl-notice-body"><strong>{krepko}</strong> {besedilo}</span>
    </div>
  ),
  // Pot datoteke: s telefona na računalnik ali v oblak.
  pot: ({ postaje }) => (
    <div className="sl-vod-pot">
      {postaje.map((p, i) => (
        <span key={p.ime} className="sl-vod-postaja">
          {i > 0 && <span className="sl-subtle"><NavIcon name="chevron" size={16} /></span>}
          <span className="sl-vod-postaja-ime"><span className="sl-ico" style={{ background: 'var(--sl-card)' }}><Ikona znak={p.znak} /></span>{p.ime}</span>
        </span>
      ))}
    </div>
  ),
  primerjava: ({ stolpca }) => (
    <div className="sl-vod-primerjava">
      {stolpca.map((s) => (
        <div key={s.naslov} className="sl-card sl-vod-stolpec">
          <div className="sl-vod-krepko" data-ton={s.ton}>{s.naslov}</div>
          {s.vrstice.map(([ime, vrednost, ton]) => <div key={ime} className="sl-vod-vrstica"><span>{ime}</span><span className="sl-vod-vrednost" data-ton={ton}>{vrednost}</span></div>)}
          {s.skupaj && <div className="sl-vod-vrstica sl-vod-skupaj"><span>{s.skupaj[0]}</span><span className="sl-vod-vrednost" data-ton={s.ton}>{s.skupaj[1]}</span></div>}
        </div>
      ))}
    </div>
  ),
};

export default function VodnikSlika({ kosi }) {
  const beri = kosi.some((k) => k.vrsta === 'primerjava');
  return (
    <div className="sl-vod-slika" aria-hidden={beri ? undefined : 'true'}>
      {kosi.map((k, i) => {
        const Kos = KOSI[k.vrsta];
        return <Kos key={i} {...k} />;
      })}
    </div>
  );
}
export const VRSTE_SLIK = Object.keys(KOSI);
