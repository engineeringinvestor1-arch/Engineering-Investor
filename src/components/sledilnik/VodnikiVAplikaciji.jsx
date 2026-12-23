import { createContext, useContext, useEffect, useRef } from 'react';
import { Button, Krepko, Modal, Notice } from './ui.jsx';
import { NAPISI, vodnik, vodnikiNaVoljo } from './vodniki.js';
import NavIcon from './NavIcon.jsx';
import VodnikSlika from './VodnikSlika.jsx';

/**
 * Vodniki po aplikaciji (avtor, 23. 12. 2026). Vodnik se odpre v oknu: s strani Vodniki ali s povezavo tam, kjer se
 * zatakne (uvoz kopije, prenos, stanje računa, redni stroški). Vsebina je v vodniki.js, stanje v MoneyTracker.jsx.
 */
export const VodnikiKontekst = createContext(null);
export const useVodniki = () => useContext(VodnikiKontekst);

// Povezava, ki odpre vodnik; v angleški aplikaciji je ni. vObrazcu: povezava stoji v odprtem oknu ali obrazcu.
export function VodnikPovezava({ id, besedilo, vObrazcu = false }) {
  const v = useVodniki();
  const cilj = vodnik(id);
  if (!v || !cilj || !vodnikiNaVoljo()) return null;
  return (
    <button type="button" className="sl-link sl-vod-povezava" onClick={() => v.odpri(id, vObrazcu)}>
      <NavIcon name="book" size={16} />{besedilo ?? `${VODNIK} ${cilj.naslov}`}
    </button>
  );
}
const VODNIK = 'Vodnik:';

const Tocke = ({ tocke }) => <ul className="sl-vod-tocke">{tocke.map((t) => <li key={t}><Krepko besedilo={t} /></li>)}</ul>;

function Korak({ n, korak }) {
  return (
    <li className="sl-vod-korak">
      <span className="sl-nasvet-st" aria-hidden="true">{n}</span>
      <div className="sl-vod-telo">
        <p><Krepko besedilo={korak.besedilo} /></p>
        {korak.slika && <VodnikSlika kosi={korak.slika} />}
        {korak.opomba && <p className="sl-vod-opomba"><Krepko besedilo={korak.opomba} /></p>}
      </div>
    </li>
  );
}

function Del({ del }) {
  return (
    <section className="sl-vod-del">
      <h4 className="sl-vod-naslov">{del.naslov}</h4>
      {del.uvod && <p><Krepko besedilo={del.uvod} /></p>}
      {del.slika && <VodnikSlika kosi={del.slika} />}
      {del.koraki && <ol className="sl-vod-koraki">{del.koraki.map((k, i) => <Korak key={k.besedilo} n={i + 1} korak={k} />)}</ol>}
      {del.tocke && <Tocke tocke={del.tocke} />}
      {del.opozorilo && <Notice tone="warn"><Krepko besedilo={del.opozorilo} /></Notice>}
    </section>
  );
}

function Vsebina({ v, vObrazcu }) {
  const vodniki = useVodniki();
  const vrh = useRef(null);
  // Povezan vodnik zamenja vsebino istega okna: začne se spet na vrhu.
  useEffect(() => { vrh.current?.closest('.sl-dialog')?.scrollTo({ top: 0 }); }, [v.id]);
  const gumb = v.akcija && !vObrazcu && v.akcija.cilj !== vodniki.pogled;
  return (
    <div className="sl-vod" ref={vrh}>
      <section className="sl-vod-del">
        <h4 className="sl-vod-naslov">{NAPISI.zakaj}</h4>
        <p><Krepko besedilo={v.zakaj} /></p>
        {v.slika && <VodnikSlika kosi={v.slika} />}
      </section>
      <section className="sl-vod-del">
        <h4 className="sl-vod-naslov">{NAPISI.kdaj}</h4>
        <Tocke tocke={v.kdaj} />
      </section>
      {v.deli.map((d) => <Del key={d.naslov} del={d} />)}
      <Notice tone="warn"><strong>{NAPISI.napaka}</strong><br /><Krepko besedilo={v.napaka} /></Notice>
      {v.dobro && (
        <section className="sl-vod-del">
          <h4 className="sl-vod-naslov">{NAPISI.dobro}</h4>
          <Tocke tocke={v.dobro} />
        </section>
      )}
      {v.sorodni && (
        <div className="sl-vod-sorodni">
          <span className="sl-label">{NAPISI.sorodni}</span>
          {v.sorodni.map((id) => (
            <button key={id} type="button" className="sl-chip sl-chip--plain" onClick={() => vodniki.odpri(id, vObrazcu)}>{vodnik(id).naslov}</button>
          ))}
        </div>
      )}
      <p className="sl-hint">{NAPISI.telefon}</p>
      <div className="sl-form-actions">
        <span />
        <div>
          <Button type="button" variant="secondary" onClick={vodniki.zapri}>{NAPISI.zapri}</Button>
          {gumb && <Button type="button" onClick={() => vodniki.izvedi(v.akcija.cilj)}>{v.akcija.gumb}</Button>}
        </div>
      </div>
    </div>
  );
}

// Okno z vodnikom. odprt: { id, vObrazcu } ali null.
export function VodnikOkno({ odprt }) {
  const vodniki = useVodniki();
  const v = odprt && vodnik(odprt.id);
  return (
    <Modal open={Boolean(v)} onClose={vodniki.zapri} title={v?.naslov} width={580}>
      {v && <Vsebina v={v} vObrazcu={odprt.vObrazcu} />}
    </Modal>
  );
}
