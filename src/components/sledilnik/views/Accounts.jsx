import { useState } from 'react';
import { Card, Button, Input, Select, Field, Modal, Notice, PageHeader, Empty, Krepko } from '../ui.jsx';
import { Swatches } from '../QuickAdd.jsx';
import { fmtEur, accountBalance, parseStanje, skladZaNujnePrimere, uskladitevStanja, zacetnoZaStanje, ACCOUNT_TYPES, oznakaVrsteRacuna, PALETTE, uid, todayIso } from '../store.js';
import { NasvetKartica, useNamen } from '../NasvetiVAplikaciji.jsx';
import { VodnikPovezava } from '../VodnikiVAplikaciji.jsx';
import { T, mnozina } from '../jezik.js';

function emptyAccount() {
  return {
    id: '',
    name: '',
    type: 'checking',
    startingBalance: 0,
    stanje: '0',
    color: PALETTE[0],
    archived: false,
    notes: '',
  };
}

// Kartica in posojilo se vpišeta kot dolg (pozitiven znesek), shranita pa kot negativno stanje.
const jeDolg = (type) => type === 'loan' || type === 'card';

// V oknu se vpiše trenutno stanje, ne začetno (avtor, 4. 11. 2026); prikazano z decimalno vejico.
function stanjeZaVnos(state, a) {
  const bal = Math.round(accountBalance(state, a.id) * 100) / 100;
  return String(jeDolg(a.type) ? Math.abs(bal) : bal).replace('.', ',');
}

// Ikona vrste računa v barvi računa.
const VRSTA = {
  checking:   <><rect x="2.75" y="5.5" width="18.5" height="13" rx="2.5" /><path d="M2.75 10h18.5" /><path d="M6.5 15h3" /></>,
  savings:    <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><circle cx="12" cy="12" r="3.2" /><path d="M12 8.8V7.3M12 16.7v-1.5M15.2 12h1.5M7.3 12h1.5" /></>,
  cash:       <><rect x="2.75" y="6" width="18.5" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></>,
  card:       <><rect x="2.75" y="5.5" width="18.5" height="13" rx="2.5" /><path d="M2.75 9.5h18.5" /><path d="M2.75 12.5h18.5" /></>,
  investment: <><path d="m3.5 16.5 5.5-5.5 4 4 7.5-7.5" /><path d="M15 7.5h5.5V13" /></>,
  loan:       <><path d="M4 20.5h16" /><path d="M5 10h14" /><path d="M12 3.5 19.5 8h-15z" /><path d="M7 10v7.5M10.3 10v7.5M13.7 10v7.5M17 10v7.5" /></>,
};

export default function Accounts({ state, dispatch }) {
  const [editing, setEditing] = useState(null);
  useNamen('racun', (predloga) => setEditing({ ...emptyAccount(), ...predloga }), !!editing);

  function save(e) {
    e.preventDefault();
    if (!editing.name) return;
    const { stanje, napaka, nacin, ...racun } = editing;
    const vpisano = parseStanje(stanje);
    if (vpisano === null) return setEditing({ ...editing, napaka: T('Znesek ni veljaven. Primer: 1569,04') });
    const trenutno = jeDolg(editing.type) ? -Math.abs(vpisano) : vpisano;
    // Razlika pri računu z vnosi je privzeto uskladitev (vnos v kategoriji Uskladitev), ne novo začetno stanje.
    const uskladitev = editing.id && imaVnose(editing.id) && nacin !== 'zacetno' ? uskladitevStanja(state, editing.id, trenutno, todayIso()) : null;
    const acc = {
      ...racun,
      id: editing.id || uid(),
      startingBalance: uskladitev ? Number(racun.startingBalance) || 0 : zacetnoZaStanje(state, editing.id, trenutno),
      createdAt: editing.createdAt || todayIso(),
    };
    if (editing.id) dispatch({ type: 'account/update', account: acc });
    else dispatch({ type: 'account/add', account: acc });
    if (uskladitev?.kategorija) dispatch({ type: 'category/add', category: uskladitev.kategorija });
    if (uskladitev) dispatch({ type: 'tx/add', tx: uskladitev.tx });
    setEditing(null);
  }

  const imaVnose = (id) => state.transactions.some((t) => t.accountId === id || t.transferToAccountId === id);

  // Razlika med vpisanim stanjem in stanjem v aplikaciji, ko okno ureja račun z vnosi.
  const vpisanoZdaj = editing ? parseStanje(editing.stanje) : null;
  const razlika = editing?.id && vpisanoZdaj !== null && imaVnose(editing.id)
    ? Math.round(((jeDolg(editing.type) ? -Math.abs(vpisanoZdaj) : vpisanoZdaj) - accountBalance(state, editing.id)) * 100) / 100
    : 0;
  const nacin = editing?.nacin === 'zacetno' ? 'zacetno' : 'uskladitev';

  function remove(id) {
    const used = state.transactions.some((t) => t.accountId === id || t.transferToAccountId === id);
    if (used) {
      if (!confirm(T('Račun je vezan na obstoječe transakcije. Arhiviram ga (transakcije ostanejo).'))) return;
      dispatch({ type: 'account/update', account: { ...state.accounts.find((a) => a.id === id), archived: true } });
    } else {
      if (!confirm(T('Izbrišem račun?'))) return;
      dispatch({ type: 'account/remove', id });
    }
    setEditing(null);
  }

  const aliveAccounts = state.accounts.filter((a) => !a.archived);
  const archivedAccounts = state.accounts.filter((a) => a.archived);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader
        title={T('Računi')}
        subtitle={T('{n} aktivnih · skupaj {znesek}', { n: aliveAccounts.length, znesek: fmtEur(aliveAccounts.reduce((s, a) => s + accountBalance(state, a.id), 0)) })}
        action={<Button size="sm" onClick={() => setEditing(emptyAccount())}>{T('Nov račun')}</Button>}
      />
      <NasvetRacunov state={state} />

      {aliveAccounts.length === 0 && (
        <Empty title={T('Še ni računov')} description={T('Dodaj svoj prvi račun: tekoči, varčevalni, gotovina, kreditna kartica ali posojilo.')} action={<Button onClick={() => setEditing(emptyAccount())}>{T('Nov račun')}</Button>} />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.85rem' }}>
        {aliveAccounts.map((a) => {
          const bal = accountBalance(state, a.id);
          const txCount = state.transactions.filter((t) => t.accountId === a.id || t.transferToAccountId === a.id).length;
          const isDebt = a.type === 'loan' || a.type === 'card';
          return (
            <button key={a.id} type="button" className="sl-card" onClick={() => setEditing({ ...a, stanje: stanjeZaVnos(state, a) })}
              style={{ padding: '1.05rem', textAlign: 'left', cursor: 'pointer', color: 'inherit', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="sl-ico sl-ico--tint" style={{ '--c': a.color }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{VRSTA[a.type] || VRSTA.checking}</svg>
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="sl-row-title">{a.name}</div>
                  <div className="sl-row-sub">{oznakaVrsteRacuna(a.type)}</div>
                </div>
              </div>
              <div>
                <div className="sl-num" style={{ fontSize: '1.5rem', fontWeight: 500, color: isDebt ? 'var(--sl-warn)' : bal >= 0 ? 'var(--sl-ink)' : 'var(--sl-bad)' }}>
                  {fmtEur(isDebt ? -Math.abs(bal) : bal)}
                </div>
                <div className="sl-row-sub">{mnozina(txCount, ['{n} transakcija', '{n} transakciji', '{n} transakcije', '{n} transakcij'], ['{n} transaction', '{n} transactions'])}</div>
              </div>
            </button>
          );
        })}
      </div>

      {archivedAccounts.length > 0 && (
        <details>
          <summary className="sl-label" style={{ cursor: 'pointer' }}>
            {T('Arhivirani ({n})', { n: archivedAccounts.length })}
          </summary>
          <Card padding="0" style={{ marginTop: '0.75rem', overflow: 'hidden' }}>
            <div className="sl-list">
              {archivedAccounts.map((a) => (
                <div key={a.id} className="sl-row" style={{ gridTemplateColumns: 'minmax(0, 1fr) auto' }}>
                  <span className="sl-muted">{a.name}</span>
                  <Button variant="ghost" size="sm" onClick={() => dispatch({ type: 'account/update', account: { ...a, archived: false } })}>
                    {T('Obnovi')}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </details>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? T('Uredi račun') : T('Nov račun')}>
        {editing && (
          <form onSubmit={save} className="sl-form">
            <Field label={T('Ime')}>
              <Input required value={editing.name} placeholder={T('npr. NLB tekoči')}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <div className="sl-form-2">
              <Field label={T('Vrsta')}>
                <Select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })}>
                  {ACCOUNT_TYPES.map((t) => <option key={t.id} value={t.id}>{T(t.label)}</option>)}
                </Select>
              </Field>
              <Field label={jeDolg(editing.type) ? T('Trenutni dolg (€)') : T('Trenutno stanje (€)')}
                hint={editing.napaka || (jeDolg(editing.type) ? T('Dolg danes. Vsak nov vnos ga od zdaj spremeni.') : T('Stanje danes. Vsak nov vnos ga od zdaj spremeni.'))}>
                <Input inputMode="decimal" autoComplete="off" className="sl-num" value={editing.stanje} placeholder={T('0,00')}
                  onChange={(e) => setEditing({ ...editing, stanje: e.target.value, napaka: '' })} />
              </Field>
            </div>
            {/* Da je jasno, da popravek stanja ne spremeni vpisanega (avtor, 4. 11. 2026). */}
            {editing.id && imaVnose(editing.id) && razlika === 0 && (
              <Notice tone="info">
                <strong>{T('Se stanje ne ujema z banko?')}</strong> {T('V Trenutno stanje vpiši znesek z banke. Vnosi ostanejo, kot so, razliko pa zapišeš kot uskladitev.')}
              </Notice>
            )}
            {razlika !== 0 && (
              <Field label={T('Razlika {znesek} glede na aplikacijo', { znesek: `${razlika > 0 ? '+' : '−'}${fmtEur(Math.abs(razlika), true)}` })}
                hint={nacin === 'uskladitev'
                  ? T('Razlika se zapiše kot vnos v kategoriji Uskladitev (pozabljen račun, zaokrožen znesek) in šteje v porabo.')
                  : T('Razlika se ne zapiše kot vnos. Izberi, če je bilo narobe že začetno stanje.')}>
                <div className="sl-seg" role="group" aria-label={T('Kaj naj bo z razliko')} style={{ display: 'flex' }}>
                  {[['uskladitev', T('Kot uskladitev')], ['zacetno', T('Kot začetno stanje')]].map(([id, ime]) => (
                    <button key={id} type="button" aria-pressed={nacin === id} onClick={() => setEditing({ ...editing, nacin: id })}>{ime}</button>
                  ))}
                </div>
              </Field>
            )}
            {editing.id && imaVnose(editing.id) && <VodnikPovezava id="uskladitev" vObrazcu />}
            <Field label={T('Barva')}>
              <Swatches value={editing.color} onChange={(color) => setEditing({ ...editing, color })} />
            </Field>
            <Field label={T('Opombe')}>
              <Input value={editing.notes || ''}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
            </Field>
            <div className="sl-form-actions">
              {editing.id ? (
                <Button type="button" variant="danger" onClick={() => remove(editing.id)}>{T('Izbriši')}</Button>
              ) : <span />}
              <div>
                <Button type="button" variant="secondary" onClick={() => setEditing(null)}>{T('Prekliči')}</Button>
                <Button type="submit">{T('Shrani')}</Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// Nasveta 4 in 5 (prototip): koliko naj bo v skladu za nujne primere in, če je dolg, katerega odplačati najprej.
function NasvetRacunov({ state }) {
  const sklad = skladZaNujnePrimere(state, todayIso());
  const dolgovi = state.accounts
    .filter((a) => !a.archived && (a.type === 'card' || a.type === 'loan'))
    .map((a) => ({ ime: a.name, znesek: -accountBalance(state, a.id) }))
    .filter((d) => d.znesek > 0);
  return (
    <>
      {dolgovi.length > 0 && (
        <NasvetKartica korak={5}>
          {T('Tvoji dolgovi: {seznam}. Najprej odplačaj tistega z najvišjo obrestno mero.', { seznam: dolgovi.map((d) => `${d.ime} ${fmtEur(d.znesek)}`).join(', ') })}
        </NasvetKartica>
      )}
      <NasvetKartica korak={4}>
        <Krepko besedilo={T('Prvi cilj je <b>{znesek}</b>.', { znesek: fmtEur(1000) })} />{' '}
        {sklad
          ? <Krepko besedilo={T('Končni sklad: <b>{najmanj} do {najvec}</b>, to je 3 do 6 tvojih mesečnih stroškov (povprečno {povprecje} na mesec, brez naložb).', { najmanj: fmtEur(sklad.od), najvec: fmtEur(sklad.do), povprecje: fmtEur(sklad.povprecje) })} />
          : T('Ko imaš vpisane stroške za cel mesec, ti tu izračunam še končni cilj.')}
      </NasvetKartica>
    </>
  );
}
