import { createContext, useContext, useEffect, useRef } from 'react';
import { Button } from './ui.jsx';
import { nasveti } from './nasveti.js';
import { T } from './jezik.js';

/**
 * Nasveti po aplikaciji (prototip, avtor 17. 12. 2026: "poskusi te nasvete nekako implementirati v samo aplikacijo
 * (te nasvete lahko z lahkoto tudi izklopiš ... samo z enim gumbom ki ne bo skrit)"). Korak iz Vpogledov se pokaže
 * na strani, kjer je uporaben, s tvojo številko. Vrednost konteksta je null v pravi aplikaciji, zato tam kartic ni.
 */
export const NasvetiKontekst = createContext(null);
export const useNasveti = () => useContext(NasvetiKontekst);

// Klik na nasvet odpre mesto, kjer ga izvedeš (avtor, 17. 12. 2026). Kaj odpre, pove akcijaNasveta v store.js; stran
// s tem kavljem odpre svoj obrazec z izpolnjenimi polji, ko namen pride do nje. odprto pove, ali je obrazec strani
// odprt: ko se obrazec, ki ga je odprl nasvet, zapre brez shranjevanja, te aplikacija vrne tja, kjer je bil nasvet
// (avtor, 17. 12. 2026: "tudi če ga ne izvršim in samo zaprem samodejno izgine"). V pravi aplikaciji ne naredi nič.
export function useNamen(vrsta, odpri, odprto = false) {
  const n = useNasveti();
  const namen = n?.namen;
  const cakaOdprtje = useRef(false);
  const zNamenom = useRef(false);
  useEffect(() => {
    if (!namen || namen.vrsta !== vrsta) return;
    n.porabiNamen();
    cakaOdprtje.current = true;
    odpri(namen.predloga ?? {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [namen]);
  useEffect(() => {
    if (odprto) {
      if (cakaOdprtje.current) { cakaOdprtje.current = false; zNamenom.current = true; }
      return;
    }
    if (!zNamenom.current) return;
    zNamenom.current = false;
    n?.zaprto();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [odprto]);
}

// Kartica koraka: številka in ime, tvoja številka (children), "Naredi zdaj", gumb, ki odpre mesto za izvedbo, in vedno
// viden gumb Izklopi nasvete, ki skrije vse kartice naenkrat (vklopiš jih na vrhu Vpogledov). Tudi dotik besedila
// kartice izvede nasvet; gumb je tam za jasnost in za tipkovnico. Kartica izgine, ko je korak opravljen: ko shraniš
// obrazec, ki ga je nasvet odprl (store.js koncaNasvet), ali ko ga v Vpogledih označiš kot opravljenega.
export function NasvetKartica({ korak, children }) {
  const n = useNasveti();
  if (!n?.vklopljeni || n.opravljeni.includes(korak - 1)) return null;
  const nasvet = nasveti()[korak - 1];
  const akcija = n.akcija(korak);
  const izvedi = akcija ? () => n.izvedi(korak) : undefined;
  return (
    <div className="sl-nasvet-kartica sl-fadein">
      <div className={akcija ? 'sl-nasvet-kartica-telo sl-nasvet-kartica-telo--klik' : 'sl-nasvet-kartica-telo'} onClick={izvedi}>
        <div className="sl-nasvet-kartica-glava">
          <span className="sl-nasvet-st" aria-hidden="true">{korak}</span>
          <span className="sl-nasvet-kartica-naslov">{nasvet.naslov}</span>
          <span className="sl-nasvet-kartica-oznaka">{T('Nasvet')}</span>
        </div>
        {children && <div className="sl-nasvet-kartica-vsebina">{children}</div>}
        <div className="sl-nasvet-kartica-naredi"><strong>{T('Naredi zdaj:')}</strong> {nasvet.naredi}</div>
      </div>
      <div className="sl-nasvet-kartica-gumbi">
        {akcija && <Button size="sm" onClick={izvedi}>{akcija.gumb}</Button>}
        <Button variant="ghost" size="sm" onClick={n.izklopi}>{T('Izklopi nasvete')}</Button>
      </div>
    </div>
  );
}
