import { lazy, Suspense, useEffect, useState } from 'react';
import './sledilnik.css';
import { Button, Card, Field, Input, Notice } from './ui.jsx';
import NavIcon from './NavIcon.jsx';
import { KLJUC_PODATKOV } from './store.js';
import { T, pripraviJezik } from './jezik.js';
import { jeOdklenjeno, poskusiGeslo, poskusiShranjena, shranjenaGesla } from './vrata.js';
import zaklenjeno from './vrata.json';

/**
 * Vrata pred aplikacijo: geslo vpišeš enkrat na napravo (vrata.js). Aplikacija se naloži šele za njimi, vnosov se vrata
 * ne dotaknejo. Service worker shrani tudi del za vrati, da po vpisu deluje brez povezave (public/aplikacija/sw.js).
 */
const naloziAplikacijo = () => import('./MoneyTracker.jsx');
const MoneyTracker = lazy(naloziAplikacijo);

const shramba = () => window.localStorage;
function zacetek() {
  try {
    // Jezik kot v aplikaciji: nov uporabnik angleško, obstoječi slovensko, izbira v Nastavitvah pred vsem.
    pripraviJezik(KLJUC_PODATKOV);
    if (jeOdklenjeno(shramba(), zaklenjeno)) { naloziAplikacijo(); return 'odprto'; }
    return shranjenaGesla(shramba()).length ? 'preverjam' : 'zaprto';
  } catch { return 'zaprto'; }
}

export default function Vrata({ prototip = false }) {
  const [stanje, setStanje] = useState(zacetek);
  const [geslo, setGeslo] = useState('');
  const [odpiram, setOdpiram] = useState(false);
  const [napaka, setNapaka] = useState(false);

  // Geslo iz navodil ali izpred menjave: poskusi ga potiho, brez obrazca, ki bi samo utripnil.
  useEffect(() => {
    if (stanje !== 'preverjam') return;
    poskusiShranjena(shramba(), zaklenjeno).then((pravo) => setStanje(pravo ? 'odprto' : 'zaprto'), () => setStanje('zaprto'));
  }, [stanje]);

  async function poslji(e) {
    e.preventDefault();
    setNapaka(false);
    setOdpiram(true);
    const pravo = await poskusiGeslo(shramba(), zaklenjeno, geslo);
    setOdpiram(false);
    if (pravo) setStanje('odprto');
    else setNapaka(true);
  }

  if (stanje === 'odprto') return <Suspense fallback={null}><MoneyTracker prototip={prototip} /></Suspense>;
  if (stanje === 'preverjam') return null;
  return (
    <div className="sl">
      <main className="sl-vrata">
        <div className="sl-brand">
          <span className="sl-brand-mark"><NavIcon name="chart" size={18} /></span>
          <div>
            <h1 className="sl-brand-name">{T('Sledilnik financ')}</h1>
            <div className="sl-brand-sub">Engineering Investor</div>
          </div>
        </div>
        <Card>
          <form className="sl-form" onSubmit={poslji}>
            <Field label={T('Geslo')} hint={T('Vpišeš ga enkrat, ta naprava si ga zapomni. Vnosi v aplikaciji ostanejo, kot so.')}>
              <Input type="password" autoComplete="current-password" autoFocus required value={geslo}
                onChange={(e) => { setGeslo(e.target.value); setNapaka(false); }} />
            </Field>
            {napaka && <Notice tone="bad">{T('Geslo ni pravo. Preveri ga in poskusi znova.')}</Notice>}
            <Button type="submit" size="lg" disabled={odpiram}>{odpiram ? T('Odpiram …') : T('Odpri aplikacijo')}</Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
