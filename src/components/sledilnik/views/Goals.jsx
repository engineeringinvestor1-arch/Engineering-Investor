import { useState } from 'react';
import { Card, Button, Input, Field, Modal, PageHeader, Empty, Krepko } from '../ui.jsx';
import { ProgressBar } from '../charts.jsx';
import { Swatches } from '../QuickAdd.jsx';
import { fmtEur, fmtDate, mesecnoZaCilj, todayIso, uid, PALETTE } from '../store.js';
import { NasvetKartica, useNamen } from '../NasvetiVAplikaciji.jsx';
import { T, mnozina, odstotek } from '../jezik.js';

function emptyGoal() {
  return {
    id: '',
    name: '',
    targetAmount: '',
    currentAmount: '0',
    deadline: '',
    accountId: '',
    color: PALETTE[1],
    notes: '',
  };
}

export default function Goals({ state, dispatch }) {
  const [editing, setEditing] = useState(null);
  useNamen('cilj', (predloga) => setEditing({ ...emptyGoal(), ...predloga }), !!editing);

  function save(e) {
    e.preventDefault();
    if (!editing.name || !editing.targetAmount) return;
    const goal = {
      ...editing,
      id: editing.id || uid(),
      targetAmount: Number(editing.targetAmount) || 0,
      currentAmount: Number(editing.currentAmount) || 0,
      createdAt: editing.createdAt || todayIso(),
    };
    if (editing.id) dispatch({ type: 'goal/update', goal });
    else dispatch({ type: 'goal/add', goal });
    setEditing(null);
  }

  function remove(id) {
    if (!confirm(T('Izbrišem cilj?'))) return;
    dispatch({ type: 'goal/remove', id });
    setEditing(null);
  }

  function addToGoal(g, amt) {
    const next = Math.max(0, Number(g.currentAmount || 0) + amt);
    dispatch({ type: 'goal/update', goal: { ...g, currentAmount: next } });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader
        title={T('Cilji')}
        subtitle={T('Varčevalni cilji z rokom in napredkom')}
        action={<Button size="sm" onClick={() => setEditing(emptyGoal())}>{T('Nov cilj')}</Button>}
      />
      <NasvetCiljev goals={state.goals} />

      {state.goals.length === 0 ? (
        <Empty
          title={T('Še ni ciljev')}
          description={T('Cilji ti pomagajo varčevati za konkretne stvari: rezervni sklad, dopust, stanovanje, upokojitev.')}
          action={<Button onClick={() => setEditing(emptyGoal())}>{T('Nov cilj')}</Button>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '0.85rem' }}>
          {state.goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
            const remaining = Math.max(0, g.targetAmount - g.currentAmount);
            const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline) - new Date()) / 86400000) : null;
            const monthlyNeeded = daysLeft && daysLeft > 0 ? (remaining / (daysLeft / 30)) : null;
            return (
              <Card key={g.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span className="sl-dot" style={{ background: g.color }} />
                    <span className="sl-row-title">{g.name}</span>
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setEditing({ ...g, targetAmount: String(g.targetAmount), currentAmount: String(g.currentAmount) })}>{T('Uredi')}</Button>
                </div>
                <div className="sl-num" style={{ fontSize: '1.5rem', fontWeight: 500, margin: '6px 0 10px' }}>
                  {fmtEur(g.currentAmount)} <span className="sl-subtle" style={{ fontSize: '0.95rem' }}>/ {fmtEur(g.targetAmount)}</span>
                </div>
                <ProgressBar value={g.currentAmount} max={g.targetAmount} color={g.color} height={6} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '0.78rem', color: 'var(--sl-muted)' }}>
                  <span>{T('{odstotek} doseženo', { odstotek: odstotek(pct.toFixed(0)) })}</span>
                  <span>{T('še {znesek}', { znesek: fmtEur(remaining) })}</span>
                </div>
                {g.deadline && (
                  <div style={{ marginTop: 8, fontSize: '0.78rem', color: daysLeft < 0 ? 'var(--sl-bad)' : 'var(--sl-subtle)', lineHeight: 1.5 }}>
                    {T('Rok {datum}', { datum: fmtDate(g.deadline) })} {daysLeft != null && (daysLeft < 0
                      ? mnozina(-daysLeft, ['(zamuda {n} dan)', '(zamuda {n} dneva)', '(zamuda {n} dnevi)', '(zamuda {n} dni)'], ['({n} day late)', '({n} days late)'])
                      : mnozina(daysLeft, ['(še {n} dan)', '(še {n} dneva)', '(še {n} dnevi)', '(še {n} dni)'], ['({n} day left)', '({n} days left)']))}
                    {monthlyNeeded != null && monthlyNeeded > 0 && (
                      <div>{T('Mesečno potrebno:')} <strong style={{ color: 'var(--sl-ink)' }}>{fmtEur(monthlyNeeded)}</strong></div>
                    )}
                  </div>
                )}
                {g.notes && <div style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--sl-muted)' }}>{g.notes}</div>}
                <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
                  <Button variant="secondary" size="sm" onClick={() => addToGoal(g, 50)}>+{fmtEur(50)}</Button>
                  <Button variant="secondary" size="sm" onClick={() => addToGoal(g, 100)}>+{fmtEur(100)}</Button>
                  <Button variant="secondary" size="sm" onClick={() => {
                    const v = prompt(T('Znesek (€):'));
                    const n = Number(v);
                    if (n) addToGoal(g, n);
                  }}>{T('Drug znesek')}</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? T('Uredi cilj') : T('Nov cilj')}>
        {editing && (
          <form onSubmit={save} className="sl-form">
            <Field label={T('Ime cilja')}>
              <Input required value={editing.name} placeholder={T('npr. Rezervni sklad, Dopust, Stanovanje')}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </Field>
            <div className="sl-form-2">
              <Field label={T('Ciljni znesek (€)')}>
                <Input type="number" step="0.01" min="0" required inputMode="decimal" className="sl-num" value={editing.targetAmount}
                  onChange={(e) => setEditing({ ...editing, targetAmount: e.target.value })} />
              </Field>
              <Field label={T('Trenutno (€)')}>
                <Input type="number" step="0.01" min="0" inputMode="decimal" className="sl-num" value={editing.currentAmount}
                  onChange={(e) => setEditing({ ...editing, currentAmount: e.target.value })} />
              </Field>
            </div>
            <Field label={T('Rok (ni obvezno)')}>
              <Input type="date" value={editing.deadline}
                onChange={(e) => setEditing({ ...editing, deadline: e.target.value })} />
            </Field>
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

// Nasvet 8 (prototip): koliko je treba na mesec za vsak cilj z zneskom in rokom.
function NasvetCiljev({ goals }) {
  const danes = todayIso();
  const z = (goals ?? []).map((g) => ({ g, naMesec: mesecnoZaCilj(g, danes) })).filter((x) => x.naMesec != null);
  return (
    <NasvetKartica korak={8}>
      {z.length
        ? <ul className="sl-nasvet-seznam">{z.map(({ g, naMesec }) => <li key={g.id}><Krepko besedilo={T('{ime}: <b>{znesek} na mesec</b> do {datum}', { ime: g.name, znesek: fmtEur(naMesec), datum: fmtDate(g.deadline) })} /></li>)}</ul>
        : T('Cilj potrebuje znesek in datum. Ko ju vpišeš, ti tu pokažem, koliko moraš odložiti na mesec.')}
    </NasvetKartica>
  );
}
