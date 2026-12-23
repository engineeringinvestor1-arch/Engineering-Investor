/**
 * Vrata pred izdelkom: odpre jih geslo (avtor, 23. 12. 2026: "zavaruj z geslom, enako kot si naredil za sledilnik").
 * Isti način kot pri navodilih Sledilnika: v vrata.json je zaklenjeno besedilo, ki ga odklene samo pravo geslo.
 * Ustavijo naključnega obiskovalca, ne poznavalca: koda strani je javna. Podatki uporabnika so samo v njegovem brskalniku.
 *
 * Novo geslo: DAVKI_GESLO=... node scripts/davki/geslo.mjs
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import '../sledilnik/sledilnik.css';
import './davki.css';
import { Button, Card, Field, Input, Notice, PageHeader } from '../sledilnik/ui.jsx';
import { odkleni, pocistiKodo } from '../sledilnik/navodila.js';
import zaklenjeno from './vrata.json';

const Davki = lazy(() => import('./Davki.jsx'));
// Pravo geslo se zapomni v tem brskalniku. Ključ ni del podatkov izdelka (ei-davki-v1).
const KLJUC = 'ei-davki-geslo';

const preberi = () => { try { return localStorage.getItem(KLJUC); } catch { return null; } };
const zapisi = (geslo) => {
  try {
    if (geslo) localStorage.setItem(KLJUC, geslo); else localStorage.removeItem(KLJUC);
  } catch { /* zasebno okno */ }
};
const jePravo = (geslo) => odkleni(zaklenjeno, geslo).then(() => true, () => false);

export default function Vrata() {
  const [odprto, setOdprto] = useState(false);
  const [preverjam, setPreverjam] = useState(() => Boolean(preberi()));
  const [geslo, setGeslo] = useState('');
  const [napaka, setNapaka] = useState(false);

  useEffect(() => {
    const shranjeno = preberi();
    if (!shranjeno) return;
    jePravo(shranjeno).then((pravo) => {
      if (!pravo) zapisi(null);
      setOdprto(pravo);
      setPreverjam(false);
    });
  }, []);

  async function poslji(e) {
    e.preventDefault();
    setNapaka(false);
    setPreverjam(true);
    const pravo = await jePravo(geslo);
    if (pravo) zapisi(pocistiKodo(geslo));
    setNapaka(!pravo);
    setOdprto(pravo);
    setPreverjam(false);
  }

  if (odprto) return <Suspense fallback={null}><Davki /></Suspense>;
  if (preverjam && !geslo) return null;
  return (
    <div className="sl dv">
      <main className="dv-vrata">
        <PageHeader title="Naložbe in davek" subtitle="Poskusna različica" />
        <Card>
          <form onSubmit={poslji}>
            <Field label="Geslo">
              <Input type="password" autoComplete="current-password" autoFocus required value={geslo} onChange={(e) => { setGeslo(e.target.value); setNapaka(false); }} />
            </Field>
            {napaka && <Notice tone="bad">Geslo ni pravo. Preveri ga in poskusi znova.</Notice>}
            <Button type="submit" disabled={preverjam}>{preverjam ? 'Odpiram …' : 'Odpri'}</Button>
          </form>
        </Card>
      </main>
    </div>
  );
}
