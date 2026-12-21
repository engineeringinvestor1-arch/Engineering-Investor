import { useMemo, useState } from 'react';
import { Card, SectionHeader, PageHeader, Select, Stats } from '../ui.jsx';
import { PieChart, BarChart, DenarniTok, StackedBar } from '../charts.jsx';
import { CatIcon } from '../ikone.jsx';
import { denarniTok, fmtDanMesec, fmtEur, kratekMesec, mesecevZVnosi, monthName, monthRange, obdobjePorocila, OBDOBJA_POROCIL, sumByCategory, sumByType, todayIso } from '../store.js';
import { T, mnozina, odstotek } from '../jezik.js';

// Prihodki zeleni, odhodki v barvi besedila (sledilnik.css).
const IN = 'var(--sl-in)';
const OUT = 'var(--sl-out)';

const mesecev = (n) => mnozina(n, ['{n} mesec', '{n} meseca', '{n} meseci', '{n} mesecev'], ['{n} month', '{n} months']);

// Sestava odhodkov po mesecih. Dotik barve pokaže kategorijo, znesek in delež v tem mesecu; legenda pod črtami
// pove barve vseh kategorij obdobja (avtor, 14. 12. 2026). Mesec brez vnosov pove to z besedo, ne z "-0 €".
function MesecnoPoKategorijah({ meseci, transactions, categories, legenda }) {
  const [izbran, setIzbran] = useState(null);
  return (
    <Card>
      <SectionHeader title={T('Mesečno po kategorijah')} subtitle={T('Sestava odhodkov v vsakem mesecu. Dotakni se barve, da vidiš kategorijo.')} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {meseci.map((m) => {
          const { from, to } = monthRange(m.key);
          const segs = [...sumByCategory(transactions.filter((t) => t.date >= from && t.date <= to), 'expense').entries()]
            .map(([cid, v]) => {
              const cat = categories.find((c) => c.id === cid);
              return { value: v, color: cat?.color || '#64748b', label: cat?.name || T('Brez kategorije') };
            })
            .sort((a, b) => b.value - a.value);
          const i = izbran?.mesec === m.key ? izbran.i : null;
          const del = i != null ? segs[i] : null;
          const ime = monthName(m.key);
          return (
            <div key={m.key}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6, fontSize: '0.84rem' }}>
                <span>{ime.charAt(0).toUpperCase() + ime.slice(1)} {m.key.slice(0, 4)}</span>
                {m.income || m.expense
                  ? <span className="sl-num" style={{ fontSize: '0.8rem' }}><span className="sl-in">+{fmtEur(m.income)}</span> <span className="sl-subtle">·</span> −{fmtEur(m.expense)}</span>
                  : <span className="sl-subtle" style={{ fontSize: '0.8rem' }}>{T('ni vnosov')}</span>}
              </div>
              <StackedBar segments={segs} height={12} izbran={i} onPick={(n) => setIzbran(n == null ? null : { mesec: m.key, i: n })} />
              {del && (
                <div className="sl-fadein" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: '0.82rem' }}>
                  <span className="sl-dot" style={{ background: del.color }} />
                  <span style={{ flex: 1, minWidth: 0 }}>{del.label}</span>
                  <span className="sl-num">{fmtEur(del.value, true)}</span>
                  <span className="sl-subtle" style={{ width: 38, textAlign: 'right' }}>{odstotek(m.expense > 0 ? Math.round((del.value / m.expense) * 100) : 0)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {legenda.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--sl-line)', fontSize: '0.76rem', color: 'var(--sl-muted)' }}>
          {legenda.map((c) => (
            <span key={c.id || 'brez'} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="sl-dot" style={{ background: c.color }} />{c.label}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

function Legend({ items }) {
  return (
    <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: '0.78rem', color: 'var(--sl-muted)', flexWrap: 'wrap' }}>
      {items.map(([label, color]) => (
        <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: color }} />{label}
        </span>
      ))}
    </div>
  );
}

const danMesec = (iso) => fmtDanMesec(iso);

// Seznam delov ob tortnem grafu: ikona kategorije, ime, znesek in delež. Dotik kategorije razpre njene vnose
// v izbranem obdobju (avtor, 4. 11. 2026: "ko pritisnem na npr oblacila da mi pokaze kaj vse je bilo").
function Breakdown({ items, total, vnosi }) {
  const [odprta, setOdprta] = useState(null);
  const poKategoriji = useMemo(() => {
    const out = {};
    for (const t of vnosi) (out[`${t.type}:${t.categoryId || ''}`] ||= []).push(t);
    for (const k of Object.keys(out)) out[k].sort((a, b) => b.date.localeCompare(a.date));
    return out;
  }, [vnosi]);
  return (
    <div className="sl-list" style={{ flex: 1, minWidth: 220 }}>
      {items.map((c) => {
        const kljuc = `${c.type}:${c.id || ''}`;
        const open = odprta === kljuc;
        return (
          <div key={kljuc} className="sl-row-wrap">
            <button type="button" className="sl-row" aria-expanded={open} onClick={() => setOdprta(open ? null : kljuc)} style={{ padding: '0.5rem 0' }}>
              <CatIcon category={{ name: c.label, color: c.color }} type={c.type} size={28} />
              <span className="sl-row-title">{c.label}</span>
              <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <span className="sl-row-amount" style={{ fontSize: '0.86rem' }}>{fmtEur(c.value)}</span>
                <span className="sl-subtle" style={{ width: 38, textAlign: 'right', fontSize: '0.78rem' }}>{odstotek(total > 0 ? ((c.value / total) * 100).toFixed(0) : 0)}</span>
              </span>
            </button>
            <div className="sl-expand" data-open={open}>
              <div>
                <div style={{ padding: '0 0 0.6rem 38px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(poKategoriji[kljuc] || []).map((t) => (
                    <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: '0.82rem', color: 'var(--sl-muted)' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{danMesec(t.date)} {t.payee || t.notes || T('brez opisa')}</span>
                      <span className="sl-row-amount" style={{ color: 'var(--sl-ink)', fontSize: '0.82rem' }}>{fmtEur(t.amount, true)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const kratkoIme = (ime) => (ime.length > 16 ? `${ime.slice(0, 15)}…` : ime);

// Krog in seznam kategorij. Dotik barve v krogu pokaže kategorijo, znesek in delež na sredini (avtor, 17. 12. 2026:
// "kliknem na zelen del grafa in napiše Naložbe"); seznam pod krogom je hkrati legenda barv.
function KrogKategorij({ naslov, items, total, vnosi }) {
  const [izbran, setIzbran] = useState(null);
  const del = izbran != null ? items[izbran] : null;
  return (
    <Card>
      <SectionHeader title={naslov} subtitle={items.length > 1 ? T('Dotakni se barve v krogu ali kategorije v seznamu.') : undefined} />
      {items.length === 0 ? (
        <div className="sl-muted">{T('Ni podatkov.')}</div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <PieChart data={items.map((c) => ({ value: c.value, color: c.color }))} size={180} thickness={22}
            centerValue={fmtEur(del ? del.value : total)}
            centerLabel={del ? `${kratkoIme(del.label)} · ${odstotek(total > 0 ? Math.round((del.value / total) * 100) : 0)}` : T('skupaj')}
            izbran={izbran} onPick={setIzbran} />
          <Breakdown items={items.slice(0, 10)} total={total} vnosi={vnosi} />
        </div>
      )}
    </Card>
  );
}

export default function Reports({ state }) {
  const [izbira, setIzbira] = useState(6);
  const [izbranMesec, setIzbranMesec] = useState(null);
  const obd = obdobjePorocila(izbira, todayIso());
  const months = obd.meseci;

  const allTx = useMemo(
    () => state.transactions.filter((t) => t.date >= obd.od && t.date <= obd.do),
    [state.transactions, obd.od, obd.do],
  );

  const monthlyData = useMemo(() => months.map((mk) => {
    const { from, to } = monthRange(mk);
    const txs = state.transactions.filter((t) => t.date >= from && t.date <= to);
    return {
      key: mk,
      label: kratekMesec(mk),
      income: sumByType(txs, 'income'),
      expense: sumByType(txs, 'expense'),
    };
  }), [state.transactions, months.join(',')]);

  const totalIncome = sumByType(allTx, 'income');
  const totalExpense = sumByType(allTx, 'expense');
  const totalNet = totalIncome - totalExpense;
  // Povprečje samo čez mesece od prvega vnosa naprej, ne čez prazne mesece pred začetkom uporabe.
  const steviloMesecev = Math.max(1, mesecevZVnosi(state.transactions, months));
  const stopnja = totalIncome > 0 ? (totalNet / totalIncome) * 100 : 0;

  const categorySpend = useMemo(() => {
    const m = sumByCategory(allTx, 'expense');
    return [...m.entries()]
      .map(([cid, v]) => {
        const cat = state.categories.find((c) => c.id === cid);
        return { id: cid, label: cat?.name || T('Brez kategorije'), value: v, color: cat?.color || '#64748b', type: 'expense' };
      })
      .sort((a, b) => b.value - a.value);
  }, [allTx, state.categories]);

  const incomeBreakdown = useMemo(() => {
    const m = sumByCategory(allTx, 'income');
    return [...m.entries()]
      .map(([cid, v]) => {
        const cat = state.categories.find((c) => c.id === cid);
        return { id: cid, label: cat?.name || T('Brez kategorije'), value: v, color: cat?.color || '#10b981', type: 'income' };
      })
      .sort((a, b) => b.value - a.value);
  }, [allTx, state.categories]);

  const header = (
    <PageHeader
      title={T('Poročila')}
      subtitle={T('Trend, kategorije in denarni tok')}
      action={state.transactions.length > 0 && (
        <Select value={izbira} aria-label={T('Obdobje')} style={{ width: 'auto', height: 38 }}
          onChange={(e) => { const v = e.target.value; setIzbira(/^\d+$/.test(v) ? Number(v) : v); setIzbranMesec(null); }}>
          {OBDOBJA_POROCIL.map((o) => <option key={o.v} value={o.v}>{T(o.label)}</option>)}
        </Select>
      )}
    />
  );

  if (state.transactions.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {header}
        <Card padding="2.75rem 1.5rem" style={{ textAlign: 'center', color: 'var(--sl-muted)' }}>
          {T('Vnesi nekaj transakcij, da vidiš poročila.')}
        </Card>
      </div>
    );
  }

  const varcevanje = stopnja >= 20 ? T('Odlično') : stopnja >= 0 ? T('V redu') : T('Pod ničlo');
  const skupaj = obd.kratko ? cap(obd.vObdobju) : T('{koliko} skupaj', { koliko: mesecev(months.length) });

  // Denarni tok: bistvo v enem stavku nad grafom.
  const tok = denarniTok(incomeBreakdown, categorySpend);
  const tokPovzetek = !tok ? '' : tok.prihodki === 0
    ? cap(T('{obdobje} ni vpisanih prihodkov, odhodkov je bilo {znesek}.', { obdobje: obd.vObdobju, znesek: fmtEur(tok.odhodki) }))
    : tok.ostane >= 0
      ? T('Od {prihodki} prihodkov {obdobje} je ostalo {ostane} ({odstotek}).', { prihodki: fmtEur(tok.prihodki), obdobje: obd.vObdobju, ostane: fmtEur(tok.ostane), odstotek: odstotek(Math.round((tok.ostane / tok.prihodki) * 100)) })
      : T('Odhodki {obdobje} so bili za {znesek} višji od prihodkov.', { obdobje: obd.vObdobju, znesek: fmtEur(-tok.ostane) });

  const mesec = izbranMesec != null ? monthlyData[izbranMesec] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {header}

      <Stats items={[
        { label: T('Prihodki'), value: fmtEur(totalIncome), sub: skupaj, color: IN },
        { label: T('Odhodki'), value: fmtEur(totalExpense), sub: skupaj },
        { label: T('Neto'), value: fmtEur(totalNet), color: totalNet >= 0 ? IN : 'var(--sl-warn)' },
        // Pri obdobju do enega meseca povprečje na mesec ne pove ničesar novega.
        !obd.kratko && { label: T('Povprečno na mesec'), value: fmtEur(totalNet / steviloMesecev), sub: T('prihodki manj odhodki, {koliko} z vnosi', { koliko: mesecev(steviloMesecev) }) },
        { label: T('Stopnja varčevanja'), value: odstotek(stopnja.toFixed(0)), sub: varcevanje, color: stopnja >= 20 ? IN : stopnja >= 0 ? undefined : 'var(--sl-warn)' },
      ]} />

      {/* Grafa po mesecih samo pri obdobju več mesecev; graf "Skupaj od začetka obdobja" je umaknjen (14. 12. 2026). */}
      {!obd.kratko && (
        <Card>
          <SectionHeader title={T('Prihodki in odhodki po mesecih')} subtitle={T('Dotakni se meseca za točne zneske.')} />
          <BarChart data={monthlyData} height={200} izbran={izbranMesec} onPick={setIzbranMesec} />
          {mesec ? (
            <div className="sl-fadein" style={{ marginTop: 10, padding: '0.6rem 0.75rem', borderRadius: 10, background: 'var(--sl-field)', fontSize: '0.82rem', lineHeight: 1.6 }}>
              <strong style={{ fontWeight: 600 }}>{cap(monthName(mesec.key))} {mesec.key.slice(0, 4)}</strong>
              <div className="sl-num" style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 14px' }}>
                <span className="sl-in">+{fmtEur(mesec.income, true)}</span>
                <span>−{fmtEur(mesec.expense, true)}</span>
                <span style={{ color: mesec.income - mesec.expense >= 0 ? 'var(--sl-in)' : 'var(--sl-warn)' }}>{T('ostane {znesek}', { znesek: fmtEur(mesec.income - mesec.expense, true) })}</span>
              </div>
            </div>
          ) : (
            <Legend items={[[T('Prihodki'), IN], [T('Odhodki'), OUT]]} />
          )}
        </Card>
      )}

      {tok && (
        <Card>
          <SectionHeader title={T('Denarni tok')} subtitle={tokPovzetek} />
          <DenarniTok tok={tok} />
        </Card>
      )}

      <div className="sl-grid2">
        <KrogKategorij key={`odhodki-${obd.od}`} naslov={T('Odhodki po kategorijah')} items={categorySpend} total={totalExpense} vnosi={allTx} />
        <KrogKategorij key={`prihodki-${obd.od}`} naslov={T('Viri prihodkov')} items={incomeBreakdown} total={totalIncome} vnosi={allTx} />
      </div>

      {!obd.kratko && (
        <MesecnoPoKategorijah meseci={monthlyData} transactions={state.transactions} categories={state.categories} legenda={categorySpend} />
      )}
    </div>
  );
}
