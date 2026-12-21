import { useEffect, useState } from 'react';
import { Card, Button, Input, Field, Modal, PageHeader, Empty, Tag, SectionHeader } from '../ui.jsx';
import { ProgressBar } from '../charts.jsx';
import { fmtDate, fmtEur, prihranjenoZZeljami, stanjeZelje, todayIso, uid, ZELJA_UR } from '../store.js';
import { NasvetKartica, useNamen } from '../NasvetiVAplikaciji.jsx';
import { T, mnozina } from '../jezik.js';

/**
 * Seznam želja s pravilom 48 ur (korak 7 v Vpogledih; avtor, 17. 12. 2026: "seznam želja lahko dodaš"). Zapišeš, kar
 * želiš kupiti, in počakaš dva dni; potem se odločiš: kupljeno ali ne potrebujem. Opuščene z ceno so prihranek.
 * Izračuni so v store.js (stanjeZelje, prihranjenoZZeljami) s preizkusi.
 */

const prazna = () => ({ id: '', ime: '', znesek: '' });

// 1 uro, 2 uri, 3 ure, 5 ur

export default function Zelje({ state, dispatch }) {
  const zelje = state.zelje ?? [];
  const [editing, setEditing] = useState(null);
  // Odštevanje ur se osveži vsako minuto, dokler je stran odprta; čas se vzame ob vsakem izrisu, tudi za novo željo.
  const [, osvezi] = useState(0);
  useEffect(() => {
    const t = setInterval(() => osvezi((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);
  const zdaj = Date.now();
  useNamen('zelja', () => setEditing(prazna()), !!editing);

  const cakajo = zelje.filter((z) => z.stanje === 'caka').sort((a, b) => a.dodano.localeCompare(b.dodano));
  const odlocene = zelje.filter((z) => z.stanje !== 'caka').sort((a, b) => String(b.odlocitev).localeCompare(String(a.odlocitev)));
  const prihranjeno = prihranjenoZZeljami(zelje);

  function save(e) {
    e.preventDefault();
    const ime = editing.ime.trim();
    if (!ime) return;
    const vpisano = String(editing.znesek ?? '').trim();
    const znesek = vpisano === '' ? null : Math.abs(Number(vpisano.replace(',', '.'))) || null;
    if (editing.id) dispatch({ type: 'zelja/update', zelja: { ...editing, ime, znesek } });
    else dispatch({ type: 'zelja/add', zelja: { id: uid(), ime, znesek, dodano: new Date().toISOString(), stanje: 'caka' } });
    setEditing(null);
  }

  const odloci = (z, stanje) => dispatch({ type: 'zelja/update', zelja: { ...z, stanje, odlocitev: todayIso() } });

  function remove(id) {
    if (!confirm(T('Izbrišem to željo?'))) return;
    dispatch({ type: 'zelja/remove', id });
    setEditing(null);
  }

  const uredi = (z) => setEditing({ ...z, znesek: z.znesek == null ? '' : String(z.znesek) });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <PageHeader
        title={T('Seznam želja')}
        subtitle={T('Pravilo 48 ur: zapiši, kar želiš kupiti, in počakaj dva dni. Če si stvar potem še želiš, jo kupi.')}
        action={<Button size="sm" onClick={() => setEditing(prazna())}>{T('Nova želja')}</Button>}
      />
      <NasvetKartica korak={7} />

      {prihranjeno > 0 && (
        <Card>
          <div className="sl-sectitle">{T('Prihranjeno')}</div>
          <div className="sl-num" style={{ fontSize: '1.6rem', fontWeight: 500, marginTop: 4 }}>{fmtEur(prihranjeno)}</div>
          <div className="sl-secsub">{T('Za želje, ki jih po premisleku ne potrebuješ.')}</div>
        </Card>
      )}

      {zelje.length === 0 ? (
        <Empty
          title={T('Seznam je prazen')}
          description={T('Ko si nekaj zaželiš, to zapiši sem. Po 48 urah se odločiš, ali to res potrebuješ.')}
          action={<Button onClick={() => setEditing(prazna())}>{T('Nova želja')}</Button>}
        />
      ) : (
        <>
          {cakajo.length > 0 && (
            <Card padding="0" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '0.9rem 1rem 0.2rem' }}><SectionHeader title={T('Čakajo')} subtitle={T('Tapni ime, da ga urediš.')} /></div>
              {cakajo.map((z) => {
                const st = stanjeZelje(z, zdaj);
                return (
                  <div key={z.id} className="sl-zelja">
                    <button type="button" className="sl-zelja-glava" onClick={() => uredi(z)}>
                      <span className="sl-row-title">{z.ime}</span>
                      {z.znesek != null && <span className="sl-row-amount">{fmtEur(z.znesek, true)}</span>}
                    </button>
                    {st.lahko ? (
                      <>
                        <div className="sl-row-sub">{T('Minilo je 48 ur. Ali si to še želiš?')}</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Button size="sm" variant="secondary" onClick={() => odloci(z, 'kupljeno')}>{T('Kupljeno')}</Button>
                          <Button size="sm" variant="secondary" onClick={() => odloci(z, 'opusceno')}>{T('Ne potrebujem')}</Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="sl-row-sub">{mnozina(st.preostaloUr, ['Odločiš se čez {n} uro.', 'Odločiš se čez {n} uri.', 'Odločiš se čez {n} ure.', 'Odločiš se čez {n} ur.'], ['You decide in {n} hour.', 'You decide in {n} hours.'])}</div>
                        <ProgressBar value={ZELJA_UR - st.preostaloUr} max={ZELJA_UR} />
                      </>
                    )}
                  </div>
                );
              })}
            </Card>
          )}
          {odlocene.length > 0 && (
            <Card padding="0" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '0.9rem 1rem 0.2rem' }}><SectionHeader title={T('Odločeno')} /></div>
              {odlocene.map((z) => (
                <div key={z.id} className="sl-zelja">
                  <button type="button" className="sl-zelja-glava" onClick={() => uredi(z)}>
                    <span className="sl-row-title" style={{ color: z.stanje === 'opusceno' ? 'var(--sl-muted)' : undefined }}>{z.ime}</span>
                    {z.znesek != null && <span className="sl-row-amount" style={{ color: 'var(--sl-muted)' }}>{fmtEur(z.znesek, true)}</span>}
                  </button>
                  <div className="sl-row-sub" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Tag>{z.stanje === 'kupljeno' ? T('Kupljeno') : T('Ne potrebujem')}</Tag>
                    {z.odlocitev && fmtDate(z.odlocitev)}
                  </div>
                </div>
              ))}
            </Card>
          )}
        </>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? T('Uredi željo') : T('Nova želja')}>
        {editing && (
          <form onSubmit={save} className="sl-form">
            <Field label={T('Kaj želiš kupiti')}>
              <Input required autoFocus={!editing.id} value={editing.ime} placeholder={T('npr. Slušalke, nova jakna')}
                onChange={(e) => setEditing({ ...editing, ime: e.target.value })} />
            </Field>
            <Field label={T('Cena (€, ni obvezno)')}>
              <Input type="number" step="0.01" min="0" inputMode="decimal" className="sl-num" value={editing.znesek}
                onChange={(e) => setEditing({ ...editing, znesek: e.target.value })} />
            </Field>
            {!editing.id && <div className="sl-hint">{T('Čez 48 ur te seznam vpraša, ali si to še želiš.')}</div>}
            <div className="sl-form-actions">
              {editing.id ? <div><Button type="button" variant="danger" onClick={() => remove(editing.id)}>{T('Izbriši')}</Button></div> : <span />}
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
