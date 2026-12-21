import { Button, Notice } from './ui.jsx';
import { fmtDate, fmtEur, opomnikiPrenosov, todayIso } from './store.js';
import { T } from './jezik.js';

/**
 * Opomnik za redni prenos (avtor, 17. 12. 2026: "bi uporabnika spomnil da more preložit in uporabnik samo potrdi če je
 * to naredil"). Na dan prenosa se pokaže na pregledu in v Rednih stroških; ko denar preneseš na banki, potrdiš in prenos
 * se vpiše tudi v aplikacijo. Ko imaš na banki trajni nalog, v pravilu izbereš "Vpiše se samo" in opomnikov ni več.
 */
export default function OpomnikiPrenosov({ state, dispatch }) {
  const today = todayIso();
  const opomniki = opomnikiPrenosov(state, today);
  if (!opomniki.length) return null;
  const ime = (id) => state.accounts.find((a) => a.id === id)?.name ?? '';
  return opomniki.map((r) => (
    <Notice key={r.id} tone="info">
      <strong>{T('Čas za prenos: {znesek}', { znesek: fmtEur(r.amount) })}</strong> {T('iz {iz} na {na} ({ime}, {datum}).', { iz: ime(r.accountId), na: ime(r.transferToAccountId), ime: r.name, datum: fmtDate(r.nextDate) })}
      <div style={{ marginTop: 4 }}>{T('Ko denar preneseš na banki, potrdi. Prenos se vpiše tudi v aplikacijo.')}</div>
      <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        <Button size="sm" onClick={() => dispatch({ type: 'recurring/potrdi', id: r.id, today, preneseno: true })}>{T('Preneseno')}</Button>
        <Button size="sm" variant="ghost" onClick={() => dispatch({ type: 'recurring/potrdi', id: r.id, today, preneseno: false })}>{T('Tokrat preskoči')}</Button>
      </div>
    </Notice>
  ));
}
