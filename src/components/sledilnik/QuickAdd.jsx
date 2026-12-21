import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Field, Input, Modal, Sheet } from './ui.jsx';
import { CatIcon } from './ikone.jsx';
import { cistoIme, fmtDanMesec, fmtEur, findPayee, PALETTE, parseAmount, payeeKey, suggestPayees, todayIso, topPayees, uid, yesterdayIso } from './store.js';
import { T, trenutniJezik } from './jezik.js';

/**
 * Hiter vnos: znesek in en klik.
 *
 * Avtor, 3. 10. 2026: vnašanje mora biti čim hitrejše, trgovina naj se zapomni ("Hofer je za hrano").
 *  - znana trgovina: vpišeš znesek in klikneš trgovino, kategorija in račun sta že znana
 *  - nova trgovina: znesek, ime, klik na kategorijo; naslednjič je med pogostimi
 *  - brez trgovine (gotovina, kava): znesek in klik na kategorijo
 * Klik na trgovino ali kategorijo ob veljavnem znesku shrani takoj; zadnji vnos se da razveljaviti.
 *
 * Postopek je v useVnos; prikaza sta dva: kartica na računalniku (QuickAdd) in na telefonu okno, ki ga
 * odpre gumb + v spodnji vrstici (VnosList, avtor 18. 10. 2026). Znesek se v oknu vpiše s tipkovnico
 * telefona, kot v obrazcu za redni strošek (avtor, 19. 10. 2026: lastna številčnica je zasedla preveč prostora).
 */
const TELEFON = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

function useVnos({ state, dispatch, onAdded, focusAmount = () => {} }) {
  const accounts = state.accounts.filter((a) => !a.archived);
  const lastTx = state.transactions[state.transactions.length - 1];

  const [type, setType] = useState('expense');
  const [amountText, setAmountText] = useState('');
  const [payeeText, setPayeeText] = useState('');
  // Opomba pri hitrem vnosu (avtor, 14. 12. 2026: "manjka vrstica za opombe").
  const [notesText, setNotesText] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState(() => (accounts.some((a) => a.id === lastTx?.accountId) ? lastTx.accountId : accounts[0]?.id || ''));
  const [date, setDate] = useState(todayIso());
  const [hint, setHint] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [newCat, setNewCat] = useState(null);

  const cats = state.categories.filter((c) => c.type === type && !c.archived);
  const catById = useMemo(() => Object.fromEntries(state.categories.map((c) => [c.id, c])), [state.categories]);
  const validCat = (id) => (cats.some((c) => c.id === id) ? id : '');
  const aliveAccount = (id) => (accounts.some((a) => a.id === id) ? id : '');

  const amount = parseAmount(amountText);
  const known = findPayee(state.payees, payeeText, type);
  const shownCategoryId = categoryId || validCat(known?.categoryId);
  const top = topPayees(state.payees, type, 8);
  const suggestions = suggestOpen ? suggestPayees(state.payees, type, payeeText) : [];

  function commit({ payee, catId, accId }) {
    const tx = {
      id: uid(), date, type, amount,
      accountId: accId, transferToAccountId: '',
      categoryId: catId, payee: cistoIme(payee), notes: notesText.trim(), tags: [],
    };
    dispatch({ type: 'tx/add', tx });
    setAccountId(accId);
    setAmountText('');
    setPayeeText('');
    setNotesText('');
    setCategoryId('');
    setHint('');
    setSuggestOpen(false);
    setActiveIdx(-1);
    onAdded?.(tx);
    focusAmount();
  }

  // Izbira znane trgovine: s kategorijo in računom, ki ju pozna. Ob veljavnem znesku shrani takoj.
  function pickPayee(p) {
    const catId = validCat(p.categoryId);
    const accId = aliveAccount(p.accountId) || accountId;
    if (amount && catId && accId) return commit({ payee: p.name, catId, accId });
    setPayeeText(p.name);
    setCategoryId(catId);
    setAccountId(accId);
    setSuggestOpen(false);
    setActiveIdx(-1);
    setHint(amount ? T('Izberi kategorijo.') : T('Vpiši znesek.'));
    if (!amount) focusAmount();
  }

  function pickCategory(c) {
    if (amount && accountId) return commit({ payee: payeeText, catId: c.id, accId: accountId });
    setCategoryId(c.id);
    setHint(T('Vpiši znesek.'));
    focusAmount();
  }

  function submit(e) {
    e?.preventDefault();
    if (!amount) {
      setHint(amountText.trim() ? T('Znesek ni veljaven. Primer: 12,50') : T('Vpiši znesek.'));
      focusAmount();
      return;
    }
    if (!accountId) return setHint(T('Najprej dodaj račun v pogledu Računi.'));
    if (!shownCategoryId) return setHint(T('Izberi kategorijo.'));
    commit({ payee: payeeText, catId: shownCategoryId, accId: accountId });
  }

  function onPayeeKey(e) {
    if (e.key === 'ArrowDown' && suggestions.length) {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp' && suggestions.length) {
      e.preventDefault();
      setActiveIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter' && activeIdx >= 0 && suggestions[activeIdx]) {
      e.preventDefault();
      pickPayee(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setSuggestOpen(false);
      setActiveIdx(-1);
    }
  }

  // Nova kategorija kar pri vnosu (avtor, 3. 10. 2026), brez poti v Nastavitve. Prva prosta barva je privzeta.
  function openNewCategory() {
    const used = new Set(state.categories.filter((c) => !c.archived).map((c) => c.color));
    setNewCat({ name: '', color: PALETTE.find((c) => !used.has(c)) || PALETTE[0] });
  }

  function saveNewCategory(e) {
    e.preventDefault();
    const name = cistoIme(newCat.name);
    if (!name) return;
    // Enako ime že obstaja: uporabi obstoječo (arhivirano obnovi), ne podvajaj.
    let cat = state.categories.find((c) => c.type === type && payeeKey(c.name) === payeeKey(name));
    if (cat?.archived) {
      cat = { ...cat, archived: false };
      dispatch({ type: 'category/update', category: cat });
    } else if (!cat) {
      cat = { id: uid(), name, type, color: newCat.color, archived: false };
      dispatch({ type: 'category/add', category: cat });
    }
    setNewCat(null);
    // Enako kot klik na kategorijo: ob veljavnem znesku shrani takoj.
    if (amount && accountId) return commit({ payee: payeeText, catId: cat.id, accId: accountId });
    setCategoryId(cat.id);
    setHint(T('Vpiši znesek.'));
    focusAmount();
  }

  function switchType(next) {
    setType(next);
    setCategoryId('');
    setPayeeText('');
    setHint('');
  }

  function typePayee(text) {
    setPayeeText(text);
    setSuggestOpen(true);
    setActiveIdx(-1);
    setHint('');
  }

  return {
    accounts, type, switchType, amountText, setAmountText, amount, payeeText, typePayee, notesText, setNotesText, setSuggestOpen, activeIdx,
    accountId, setAccountId, date, setDate, hint, setHint, newCat, setNewCat, cats, catById, known, shownCategoryId,
    top, suggestions, pickPayee, pickCategory, submit, onPayeeKey, openNewCategory, saveNewCategory,
  };
}

// Polje za trgovino s predlogi med tipkanjem.
function NotesInput({ v }) {
  return (
    <input
      className="sl-input" autoComplete="off" enterKeyHint="done" aria-label={T('Opomba')} placeholder={T('Opomba (ni obvezno)')}
      value={v.notesText} onChange={(e) => v.setNotesText(e.target.value)}
    />
  );
}

function PayeeInput({ v }) {
  return (
    <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
      <input
        className="sl-input" autoComplete="off" aria-label={v.type === 'expense' ? T('Trgovina ali storitev') : T('Plačnik')}
        placeholder={v.type === 'expense' ? T('Trgovina (ni obvezno)') : T('Plačnik (ni obvezno)')}
        value={v.payeeText}
        onChange={(e) => v.typePayee(e.target.value)}
        onFocus={() => v.setSuggestOpen(true)}
        onBlur={() => setTimeout(() => v.setSuggestOpen(false), 150)}
        onKeyDown={v.onPayeeKey}
      />
      {v.suggestions.length > 0 && (
        <div role="listbox" className="sl-suggest">
          {v.suggestions.map((p, i) => (
            <button key={p.id} type="button" role="option" aria-selected={i === v.activeIdx}
              onMouseDown={(e) => { e.preventDefault(); v.pickPayee(p); }}>
              <span>{p.name}</span>
              <span className="sl-subtle" style={{ fontSize: '0.8rem' }}>{v.catById[p.categoryId]?.name || ''}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Pogoste trgovine samo z imenom, brez zadnjega zneska (avtor, 4. 11. 2026): najprej znesek, nato dotik
// trgovine shrani vnos z njeno kategorijo.
function PayeeChips({ v }) {
  if (!v.top.length) return null;
  return (
    <div className="sl-scrollrow">
      {v.top.map((p) => (
        <button key={p.id} type="button" onClick={() => v.pickPayee(p)} data-payee={p.name} className="sl-chip sl-chip--plain"
          aria-pressed={v.known?.id === p.id}
          aria-label={`${p.name}, ${v.catById[p.categoryId]?.name || T('brez kategorije')}`}
          title={v.catById[p.categoryId]?.name || T('Brez kategorije')}>
          <span className="sl-dot" style={{ background: v.catById[p.categoryId]?.color || 'var(--sl-subtle)' }} />
          {p.name}
        </button>
      ))}
    </div>
  );
}

function NovaKategorija({ v, amount }) {
  return (
    <Modal open={!!v.newCat} onClose={() => v.setNewCat(null)} title={v.type === 'expense' ? T('Nova kategorija odhodkov') : T('Nova kategorija prihodkov')} width={420}>
      {v.newCat && (
        <form onSubmit={v.saveNewCategory} className="sl-form">
          <Field label={T('Ime')}>
            <Input required autoFocus value={v.newCat.name} placeholder={T('npr. Hišni ljubljenčki')}
              onChange={(e) => v.setNewCat({ ...v.newCat, name: e.target.value })} />
          </Field>
          <Field label={T('Barva')}>
            <Swatches value={v.newCat.color} onChange={(color) => v.setNewCat({ ...v.newCat, color })} />
          </Field>
          <div className="sl-form-actions">
            <span />
            <div>
              <Button type="button" variant="secondary" onClick={() => v.setNewCat(null)}>{T('Prekliči')}</Button>
              <Button type="submit">{amount ? T('Dodaj in shrani vnos') : T('Dodaj')}</Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}

const dayLabel = (iso) => (iso === todayIso() ? T('danes') : iso === yesterdayIso() ? T('včeraj') : fmtDanMesec(iso));

// Kartica na računalniku. Na telefonu je skrita (sledilnik.css, .sl-qa-inline), tam vnos odpre gumb +.
export default function QuickAdd({ state, dispatch, autoFocus = !TELEFON }) {
  const amountRef = useRef(null);
  const [added, setAdded] = useState(null);
  const v = useVnos({ state, dispatch, onAdded: setAdded, focusAmount: () => amountRef.current?.focus() });
  const today = todayIso();
  const yesterday = yesterdayIso();

  return (
    <>
    <form onSubmit={v.submit} className="sl-card sl-qa sl-qa-inline" data-quick-add>
      <div className="sl-qa-head">
        <span className="sl-qa-title">{T('Hiter vnos')}</span>
        <div className="sl-seg" role="group" aria-label={T('Vrsta vnosa')}>
          <button type="button" aria-pressed={v.type === 'expense'} onClick={() => v.switchType('expense')}>{T('Odhodek')}</button>
          <button type="button" aria-pressed={v.type === 'income'} onClick={() => v.switchType('income')}>{T('Prihodek')}</button>
        </div>
      </div>

      <div className="sl-qa-amount">
        <input
          ref={amountRef} autoFocus={autoFocus} inputMode="decimal" autoComplete="off" aria-label={T('Znesek v evrih')} placeholder={T('0,00')}
          value={v.amountText} onChange={(e) => { v.setAmountText(e.target.value); v.setHint(''); }}
        />
        <span aria-hidden="true">€</span>
      </div>

      <div className="sl-qa-payee">
        <PayeeInput v={v} />
        <Button type="submit" style={{ height: 44, padding: '0 1.2rem' }}>{T('Dodaj')}</Button>
      </div>
      <NotesInput v={v} />

      {v.top.length > 0 && (
        <div className="sl-field">
          <span className="sl-label">{v.type === 'expense' ? T('Pogoste trgovine in storitve') : T('Pogosti plačniki')}</span>
          <PayeeChips v={v} />
        </div>
      )}

      <div className="sl-field">
        <span className="sl-label">{T('Kategorija')}</span>
        <div className="sl-chiprow">
          {v.cats.map((c) => (
            <button key={c.id} type="button" onClick={() => v.pickCategory(c)} data-category={c.name} className="sl-chip" aria-pressed={v.shownCategoryId === c.id}>
              <CatIcon category={c} size={24} />
              {c.name}
            </button>
          ))}
          <button type="button" onClick={v.openNewCategory} aria-label={T('Dodaj novo kategorijo')} title={T('Dodaj novo kategorijo')} className="sl-chip sl-chip--dashed">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14" /><path d="M5 12h14" /></svg>
            {T('Nova')}
          </button>
        </div>
      </div>

      <div className="sl-qa-meta">
        <div className="sl-seg" role="group" aria-label={T('Datum')}>
          <button type="button" aria-pressed={v.date === today} onClick={() => v.setDate(today)}>{T('Danes')}</button>
          <button type="button" aria-pressed={v.date === yesterday} onClick={() => v.setDate(yesterday)}>{T('Včeraj')}</button>
        </div>
        <input type="date" className="sl-input" aria-label={T('Datum')} value={v.date} max={today} onChange={(e) => e.target.value && v.setDate(e.target.value)}
          style={v.date !== today ? { borderColor: 'var(--sl-warn)' } : undefined} />
        <select className="sl-select" aria-label={T('Račun')} value={v.accountId} onChange={(e) => v.setAccountId(e.target.value)}>
          {v.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      <div aria-live="polite" className="sl-qa-msg">
        {v.hint ? (
          <span style={{ color: 'var(--sl-warn)', fontWeight: 600 }}>{v.hint}</span>
        ) : added ? (
          <span className="sl-muted">
            <span className="sl-in" style={{ fontWeight: 600 }}>{T('Dodano:')}</span>{' '}
            {[added.payee, v.catById[added.categoryId]?.name, fmtEur(added.amount, true)].filter(Boolean).join(' · ')}
            {added.date !== today && ` · ${fmtDanMesec(added.date)}`}{' '}
            <button type="button" className="sl-link" onClick={() => { dispatch({ type: 'tx/remove', id: added.id }); setAdded(null); }}>
              {T('Razveljavi')}
            </button>
          </span>
        ) : (
          <span className="sl-subtle">{T('Vpiši znesek, nato izberi trgovino ali kategorijo. Nova trgovina se zapomni sama.')}</span>
        )}
      </div>
    </form>
    <NovaKategorija v={v} amount={v.amount} />
    </>
  );
}

// Kratko ime za ploščico: del pred "&" ali "/" ("Hrana & gospodinjstvo" -> "Hrana").
const kratko = (name) => name.split(/\s*[&/]\s*/)[0];

const KOLEDAR = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4M16 3v4" /></svg>;

// Vnos na telefonu: okno od spodaj z znesekom, trgovinami in kategorijami (avtor, 18. 10. 2026). Polje za
// znesek je ob odprtju izbrano, zato se takoj pokaže številčna tipkovnica telefona. Okno je Sheet: zapre se
// s potegom navzdol in ob zaprtju zdrsne dol. Vsako odprtje začne s praznim vnosom (nov ključ vsebine).
export function VnosList({ open, onClose, ...rest }) {
  const [odprtje, setOdprtje] = useState(0);
  useEffect(() => { if (open) setOdprtje((n) => n + 1); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} label={T('Nov vnos')} width={480} className="sl-vnos">
      <VnosVsebina key={odprtje} onClose={onClose} {...rest} />
    </Sheet>
  );
}

function VnosVsebina({ state, dispatch, onClose, onAdded }) {
  const amountRef = useRef(null);
  const v = useVnos({ state, dispatch, onAdded: (tx) => { onAdded?.(tx); onClose(); }, focusAmount: () => amountRef.current?.focus() });
  const today = todayIso();
  const yesterday = yesterdayIso();
  const account = v.accounts.find((a) => a.id === v.accountId);
  const vrstaRef = useRef(null);

  // Okno ostane enako visoko, ko preklopiš na Prihodek, ki ima manj kategorij (avtor, 4. 11. 2026: "ne da se
  // spusti"). Najmanjša višina je zdajšnja, a največ toliko kot okno sme biti, da ostane nad tipkovnico.
  function zamenjajVrsto(type) {
    const okno = vrstaRef.current?.closest('.sl-dialog');
    if (okno) okno.style.minHeight = `min(${okno.offsetHeight}px, 94dvh)`;
    v.switchType(type);
  }

  return (
    <>
        <div className="sl-dialog-head" style={{ marginBottom: 0 }}>
          <div ref={vrstaRef} className="sl-seg" role="group" aria-label={T('Vrsta vnosa')} style={{ display: 'flex', flex: 1 }}>
            <button type="button" aria-pressed={v.type === 'expense'} onClick={() => zamenjajVrsto('expense')}>{T('Odhodek')}</button>
            <button type="button" aria-pressed={v.type === 'income'} onClick={() => zamenjajVrsto('income')}>{T('Prihodek')}</button>
          </div>
          <button type="button" className="sl-iconbtn" onClick={onClose} aria-label={T('Zapri')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6 6 18" /></svg>
          </button>
        </div>

        <div className="sl-qa-amount sl-vnos-amount">
          <input
            ref={amountRef} autoFocus inputMode="decimal" autoComplete="off" enterKeyHint="done" aria-label={T('Znesek v evrih')} placeholder={T('0,00')}
            value={v.amountText} onChange={(e) => { v.setAmountText(e.target.value); v.setHint(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
          />
          <span aria-hidden="true">€</span>
        </div>

        <PayeeInput v={v} />
        <NotesInput v={v} />
        <PayeeChips v={v} />

        <div className="sl-vnos-cats">
          {v.cats.map((c) => (
            <button key={c.id} type="button" className="sl-tile" onClick={() => v.pickCategory(c)} data-category={c.name}
              aria-pressed={v.shownCategoryId === c.id} aria-label={c.name} title={c.name}>
              <CatIcon category={c} size={24} />
              <span>{kratko(c.name)}</span>
            </button>
          ))}
          <button type="button" className="sl-tile sl-tile--dashed" onClick={v.openNewCategory} aria-label={T('Dodaj novo kategorijo')}>
            <span className="sl-ico" style={{ width: 24, height: 24 }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14" /><path d="M5 12h14" /></svg>
            </span>
            <span>{T('Nova')}</span>
          </button>
        </div>

        <div className="sl-vnos-meta">
          <div className="sl-seg" role="group" aria-label={T('Datum')}>
            <button type="button" aria-pressed={v.date === today} onClick={() => v.setDate(today)}>{T('Danes')}</button>
            <button type="button" aria-pressed={v.date === yesterday} onClick={() => v.setDate(yesterday)}>{T('Včeraj')}</button>
          </div>
          {/* Drug dan: izbirnik datuma telefona se odpre ob dotiku ikone. */}
          <label className="sl-iconbtn" style={{ position: 'relative', color: v.date !== today && v.date !== yesterday ? 'var(--sl-accent)' : undefined }} aria-label={T('Drug datum')}>
            {KOLEDAR}
            <input type="date" value={v.date} max={today} onChange={(e) => e.target.value && v.setDate(e.target.value)}
              style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%' }} />
          </label>
          <select className="sl-select" aria-label={T('Račun')} value={v.accountId} onChange={(e) => v.setAccountId(e.target.value)} style={{ height: 38, width: 'auto', marginLeft: 'auto', fontSize: '0.86rem' }}>
            {v.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>

        {v.hint && <div role="alert" style={{ color: 'var(--sl-warn)', fontWeight: 600, fontSize: '0.86rem', textAlign: 'center' }}>{v.hint}</div>}

        <Button size="lg" onClick={v.submit} style={{ width: '100%', height: 48 }}>
          {T('Shrani')} · {dayLabel(v.date)}{account ? `, ${account.name}` : ''}
        </Button>
    <NovaKategorija v={v} amount={v.amount} />
    </>
  );
}

// Izbira barve: okrogli vzorci, izbrani ima obroč.
export function Swatches({ value, onChange }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {PALETTE.map((c) => (
        <button key={c} type="button" aria-label={`${T('Barva')} ${c}`} aria-pressed={value === c} onClick={() => onChange(c)}
          style={{
            width: 30, height: 30, borderRadius: '50%', background: c, cursor: 'pointer', border: 'none',
            boxShadow: value === c ? `0 0 0 2px var(--sl-card), 0 0 0 4px ${c}` : 'none',
          }} />
      ))}
    </div>
  );
}
