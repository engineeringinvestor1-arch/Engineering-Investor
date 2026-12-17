import { useState } from 'react';
import { Card, Button, Input, Select, Field, Modal, PageHeader, Empty, Notice, Tag } from '../ui.jsx';
import { CatIcon } from '../ikone.jsx';
import { blockedRecurring, fmtEur, fmtDate, isoDay, nextOccurrence, redniStroskiNaMesec, todayIso, uid } from '../store.js';
import { NasvetKartica, useNamen } from '../NasvetiVAplikaciji.jsx';
import OpomnikiPrenosov from '../OpomnikiPrenosov.jsx';

const FREQS = [
  { id: 'monthly', label: 'Mesečno' },
  { id: 'weekly',  label: 'Tedensko' },
  { id: 'yearly',  label: 'Letno' },
];

// Začetek pravila sme biti največ leto dni nazaj: toliko zamujenih vpisov je še smiselno nadoknaditi,
// napačno vpisano leto pa ne zasuje sledilnika (store.js, MAX_CATCH_UP).
function earliestStart() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return isoDay(d);
}

function emptyRule(accountId = '') {
  return {
    id: '',
    name: '',
    type: 'expense',
    amount: '',
    accountId,
    categoryId: '',
    frequency: 'monthly',
    nextDate: todayIso(),
    active: true,
    notes: '',
  };
}

/**
 * Redni stroški in prihodki. Vpišejo se sami (avtor, 3. 10. 2026): ob odprtju sledilnika se vpiše vse,
 * kar je zapadlo, pravilo pa se premakne na naslednji datum (MoneyTracker.jsx, store.js postDueRecurring).
 */
export default function Recurring({ state, dispatch }) {
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const accounts = state.accounts.filter((a) => !a.archived);
  const cats = state.categories.filter((c) => !c.archived);
  const today = todayIso();

  function open(rule) {
    setError('');
    setEditing(rule);
  }
  useNamen('pravilo', (predloga) => open({ ...emptyRule(accounts[0]?.id), ...predloga }), !!editing);

  function save(e) {
    e.preventDefault();
    const amount = Math.abs(Number(String(editing.amount).replace(',', '.'))) || 0;
    if (!editing.name.trim()) return setError('Vpiši ime.');
    if (!(amount > 0)) return setError('Vpiši znesek, večji od nič.');
    if (!editing.accountId) return setError('Izberi račun.');
    const prenos = editing.type === 'transfer';
    if (prenos && !editing.transferToAccountId) return setError('Izberi račun, na katerega preneseš.');
    if (prenos && editing.transferToAccountId === editing.accountId) return setError('Računa morata biti različna.');
    if (!editing.nextDate) return setError('Izberi datum.');
    if (editing.nextDate < earliestStart()) return setError('Datum je lahko največ leto dni nazaj.');
    const rule = {
      ...editing,
      id: editing.id || uid(),
      name: editing.name.trim(),
      amount,
      categoryId: prenos ? '' : editing.categoryId,
      transferToAccountId: prenos ? editing.transferToAccountId : '',
      nacin: prenos ? editing.nacin || 'opomnik' : undefined,
      // Dan, ki se ga pravilo drži: 31. gre februarja na 28., marca nazaj na 31.
      anchorDay: Number(editing.nextDate.slice(8, 10)),
    };
    if (editing.id) dispatch({ type: 'recurring/update', rule });
    else dispatch({ type: 'recurring/add', rule });
    setEditing(null);
  }

  function remove(id) {
    if (!confirm('Izbrišem to pravilo? Že vpisane transakcije ostanejo.')) return;
    dispatch({ type: 'recurring/remove', id });
    setEditing(null);
  }

  // Preskoči naslednji vpis, na primer ko je mesec brez najemnine. Ne vpiše ničesar.
  function skipNext(rule) {
    dispatch({ type: 'recurring/update', rule: { ...rule, amount: Number(rule.amount) || 0, nextDate: nextOccurrence(rule, rule.nextDate) } });
    setEditing(null);
  }

  const blocked = blockedRecurring(state, today);
  const monthlyTotal = state.recurring
    .filter((r) => r.active)
    .reduce((s, r) => {
      const mult = r.frequency === 'monthly' ? 1 : r.frequency === 'weekly' ? 4.33 : 1 / 12;
      return s + (r.type === 'expense' ? r.amount * mult : r.type === 'income' ? -r.amount * mult : 0);
    }, 0);
  const rules = [...state.recurring].sort((a, b) => String(a.nextDate).localeCompare(String(b.nextDate)));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader
        title="Redni stroški"
        subtitle={`${state.recurring.length} pravil · mesečno neto ${fmtEur(-monthlyTotal)} · vpišejo se sami na svoj dan`}
        action={<Button size="sm" onClick={() => open(emptyRule(accounts[0]?.id))}>Novo pravilo</Button>}
      />
      <OpomnikiPrenosov state={state} dispatch={dispatch} />
      <NasvetRednih recurring={state.recurring} onOdpri={(id) => { const r = state.recurring.find((x) => x.id === id); if (r) open({ ...r, amount: String(r.amount) }); }} />

      {blocked.length > 0 && (
        <Notice tone="warn">
          <strong>Teh pravil ni bilo mogoče vpisati ({blocked.length})</strong>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {blocked.map((r) => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span>
                  <strong>{r.name}</strong> ({fmtDate(r.nextDate)}): {Number(r.amount) > 0 ? 'račun ne obstaja več' : 'znesek ni vpisan'}
                </span>
                <Button size="sm" variant="secondary" onClick={() => open({ ...r, amount: String(r.amount) })}>Uredi</Button>
              </div>
            ))}
          </div>
        </Notice>
      )}

      {state.recurring.length === 0 ? (
        <Empty
          title="Še ni rednih stroškov"
          description="Najemnina, naročnine, zavarovanje, kredit, plača, prenos na varčevanje: vpišeš enkrat, potem se vpisujejo sami na svoj dan."
          action={<Button onClick={() => open(emptyRule(accounts[0]?.id))}>Novo pravilo</Button>}
        />
      ) : (
        <Card padding="0" style={{ overflow: 'hidden' }}>
          <div className="sl-list">
            {rules.map((r) => {
              const acc = state.accounts.find((a) => a.id === r.accountId);
              const cat = state.categories.find((c) => c.id === r.categoryId);
              const prenos = r.type === 'transfer';
              const na = prenos ? state.accounts.find((a) => a.id === r.transferToAccountId) : null;
              const opomnik = prenos && r.nacin === 'opomnik';
              return (
                <button key={r.id} type="button" className="sl-row" onClick={() => open({ ...r, amount: String(r.amount) })} style={{ opacity: r.active ? 1 : 0.55 }}>
                  <CatIcon category={cat} type={r.type} kind={prenos ? 'transfer' : undefined} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
                      <span className="sl-row-title">{r.name}</span>
                      {!r.active && <Tag>Pavza</Tag>}
                    </div>
                    <div className="sl-row-sub">
                      {FREQS.find((f) => f.id === r.frequency)?.label} · {r.active ? `${opomnik ? 'opomnik' : 'naslednjič'} ${fmtDate(r.nextDate)}` : 'se ne vpisuje'} · {acc?.name || 'brez računa'}{prenos ? ` → ${na?.name || 'brez računa'}` : ''}{cat ? ` · ${cat.name}` : ''}
                    </div>
                  </div>
                  <span className={`sl-row-amount${r.type === 'income' ? ' sl-in' : ''}`} style={prenos ? { color: 'var(--sl-muted)' } : undefined}>
                    {prenos ? '' : r.type === 'income' ? '+' : '−'}{fmtEur(r.amount, true)}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Uredi pravilo' : 'Novo redno pravilo'}>
        {editing && (
          <form onSubmit={save} className="sl-form">
            <Field label="Ime">
              <Input required autoFocus={!editing.id} value={editing.name} placeholder="npr. Najemnina, Plača, Spotify"
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <div className="sl-form-2">
              <Field label="Vrsta">
                <Select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value, categoryId: '', nacin: e.target.value === 'transfer' ? editing.nacin || 'opomnik' : editing.nacin })}>
                  <option value="expense">Odhodek</option>
                  <option value="income">Prihodek</option>
                  <option value="transfer">Prenos</option>
                </Select>
              </Field>
              <Field label="Znesek (€)">
                <Input type="number" step="0.01" min="0" required inputMode="decimal" className="sl-num" value={editing.amount}
                  onChange={(e) => setEditing({ ...editing, amount: e.target.value })} />
              </Field>
            </div>
            <div className="sl-form-2">
              <Field label="Kako pogosto">
                <Select value={editing.frequency} onChange={(e) => setEditing({ ...editing, frequency: e.target.value })}>
                  {FREQS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </Select>
              </Field>
              <Field label={editing.type === 'transfer' && (editing.nacin || 'opomnik') === 'opomnik' ? 'Naslednji opomnik' : 'Naslednji vpis'}>
                <Input type="date" required value={editing.nextDate} min={earliestStart()}
                  onChange={(e) => setEditing({ ...editing, nextDate: e.target.value })} />
              </Field>
            </div>
            <div className="sl-hint" style={{ marginTop: -4 }}>
              {editing.type === 'transfer' && (editing.nacin || 'opomnik') === 'opomnik'
                ? 'Na ta dan te aplikacija opomni, potem po izbranem ritmu.'
                : 'Na ta dan se vpiše samo, potem po izbranem ritmu. Če izbereš datum v preteklosti, se vpišejo tudi zamujeni, največ za leto nazaj.'}
            </div>
            <Field label={editing.type === 'transfer' ? 'Iz računa' : 'Račun'}>
              <Select required value={editing.accountId}
                onChange={(e) => setEditing({ ...editing, accountId: e.target.value })}>
                <option value="">Izberi</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            {editing.type === 'transfer' ? (
              <>
                <Field label="Na račun">
                  <Select required value={editing.transferToAccountId || ''}
                    onChange={(e) => setEditing({ ...editing, transferToAccountId: e.target.value })}>
                    <option value="">Izberi</option>
                    {accounts.filter((a) => a.id !== editing.accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </Select>
                </Field>
                {/* Avtor, 17. 12. 2026: opomnik, dokler prenos ni avtomatiziran na banki, potem se vpisuje sam. */}
                <Field label="Kako se vpiše">
                  <Select value={editing.nacin || 'opomnik'} onChange={(e) => setEditing({ ...editing, nacin: e.target.value })}>
                    <option value="opomnik">Opomni me, potrdim sam</option>
                    <option value="samodejno">Vpiše se samo (trajni nalog na banki)</option>
                  </Select>
                </Field>
                <div className="sl-hint" style={{ marginTop: -4 }}>
                  Dokler na banki nimaš trajnega naloga, izberi opomnik: na dan prenosa te aplikacija spomni, ti pa potrdiš, ko denar preneseš. Ko trajni nalog nastaviš, izberi Vpiše se samo.
                </div>
              </>
            ) : (
              <Field label="Kategorija">
                <Select value={editing.categoryId || ''}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}>
                  <option value="">Brez</option>
                  {cats.filter((c) => c.type === editing.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.9rem' }}>
              <input type="checkbox" checked={editing.active} style={{ width: 18, height: 18, accentColor: 'var(--sl-accent)' }}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />
              Aktivno (odkljukaj za pavzo)
            </label>
            {error && <div role="alert" style={{ color: 'var(--sl-warn)', fontSize: '0.85rem', fontWeight: 600 }}>{error}</div>}
            <div className="sl-form-actions">
              {editing.id ? (
                <div>
                  <Button type="button" variant="danger" onClick={() => remove(editing.id)}>Izbriši</Button>
                  <Button type="button" variant="ghost" onClick={() => skipNext(editing)}>Preskoči naslednji vpis</Button>
                </div>
              ) : <span />}
              <div>
                <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Prekliči</Button>
                <Button type="submit">Shrani</Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// Nasvet 6 (prototip): koliko stanejo redni stroški na mesec in na leto.
function NasvetRednih({ recurring, onOdpri }) {
  const r = redniStroskiNaMesec(recurring);
  if (!r.postavke.length) return <NasvetKartica korak={6}>Ko dodaš naročnine in druge redne stroške, ti tu pokažem, koliko stanejo na leto.</NasvetKartica>;
  return (
    <NasvetKartica korak={6}>
      Tvoji redni stroški: <strong>{fmtEur(r.naMesec)} na mesec</strong>, kar je <strong>{fmtEur(r.naLeto)} na leto</strong>.
      Odpri naročnino in jo izbriši ali daj na pavzo, če je ne rabiš:
      <div className="sl-nasvet-izbire">
        {r.postavke.slice(0, 3).map((p) => (
          <button key={p.id} type="button" className="sl-chip" onClick={() => onOdpri(p.id)}>{p.ime} · {fmtEur(p.naMesec)}</button>
        ))}
      </div>
    </NasvetKartica>
  );
}
