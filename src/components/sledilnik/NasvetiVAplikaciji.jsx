import { createContext, useContext } from 'react';
import { Button } from './ui.jsx';
import { NASVETI } from './nasveti.js';

/**
 * Nasveti po aplikaciji (prototip, avtor 17. 12. 2026: "poskusi te nasvete nekako implementirati v samo aplikacijo
 * (te nasvete lahko z lahkoto tudi izklopiš ... samo z enim gumbom ki ne bo skrit)"). Korak iz Vpogledov se pokaže
 * na strani, kjer je uporaben, s tvojo številko. Vrednost konteksta je null v pravi aplikaciji, zato tam kartic ni.
 */
export const NasvetiKontekst = createContext(null);
export const useNasveti = () => useContext(NasvetiKontekst);

// Kartica koraka: številka in ime, tvoja številka (children), "Naredi zdaj", po želji gumb na stran in vedno viden
// gumb Izklopi nasvete, ki skrije vse kartice naenkrat (vklopiš jih na vrhu Vpogledov).
export function NasvetKartica({ korak, children, pogled, gumb }) {
  const n = useNasveti();
  if (!n?.vklopljeni) return null;
  const nasvet = NASVETI[korak - 1];
  return (
    <div className="sl-nasvet-kartica sl-fadein">
      <div className="sl-nasvet-kartica-glava">
        <span className="sl-nasvet-st" aria-hidden="true">{korak}</span>
        <span className="sl-nasvet-kartica-naslov">{nasvet.naslov}</span>
        <span className="sl-nasvet-kartica-oznaka">Nasvet</span>
      </div>
      {children && <div className="sl-nasvet-kartica-vsebina">{children}</div>}
      <div className="sl-nasvet-kartica-naredi"><strong>Naredi zdaj:</strong> {nasvet.naredi}</div>
      <div className="sl-nasvet-kartica-gumbi">
        {pogled && <Button variant="secondary" size="sm" onClick={() => n.onNav(pogled)}>{gumb}</Button>}
        <Button variant="ghost" size="sm" onClick={n.izklopi}>Izklopi nasvete</Button>
      </div>
    </div>
  );
}
