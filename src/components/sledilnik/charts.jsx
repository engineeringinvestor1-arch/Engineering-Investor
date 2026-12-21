/**
 * Lightweight SVG chart primitives (no dependencies).
 * All charts use CSS variables for theming.
 */

import { useEffect, useId, useRef, useState } from 'react';
import { CatIcon } from './ikone.jsx';
import { fmtEur, gladkaPot, primerjavaDne } from './store.js';
import { T, mnozina, odstotek, zaporedna } from './jezik.js';

// Barva skupine Ostalo, kot nekategorizirani odhodki drugod v Poročilih.
const OSTALO = '#64748b';

// Širina vsebnika v slikovnih pikah, da se graf nariše v pravi velikosti (ostra črta in besedilo),
// namesto da bi ga brskalnik raztegnil.
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

// Okrogla zgornja meja osi in koraki: 0, 250, 500 ... namesto 0, 137, 274.
export function niceTicks(max, count = 4) {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw);
  const ticks = [];
  for (let v = 0; v < max + step * 0.999; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/**
 * Poraba skozi mesec: seštevek odhodkov po dnevih za izbrani mesec in mesec prej.
 *
 * Prenova (avtor, 20. 12. 2026: "bolj kakovosten (boljši, lepši, preglednejši)"). Nad grafom sta zneska obeh mesecev
 * do izbranega dne in razlika (zelena manj, oranžna več), zato oblaček nikoli ne prekrije črte; brez izbire velja
 * zadnji vpisani dan. Na grafu ju poveže siva črtkana navpična črta (avtor, 20. 12. 2026). Črti sta mehki, a nikoli ne padeta
 * (store.js gladkaPot), izbrani mesec ima polnilo, ki bledi navzdol. Dan izbereš z dotikom ali potegom po grafu,
 * ponovni dotik istega dne izbiro počisti; na računalniku z miško ali puščicama.
 *
 * current, previous: [vsota po 1. dnevu, po 2. dnevu, ...]; current je lahko krajši (tekoči mesec).
 */
const PREJSNJI = 'color-mix(in srgb, var(--sl-ink) 32%, transparent)';

function ZnesekMeseca({ barva, oznaka, znesek }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', color: 'var(--sl-muted)', whiteSpace: 'nowrap' }}>
        <span style={{ width: 12, height: 3, borderRadius: 2, background: barva, flex: 'none' }} />{oznaka}
      </div>
      <div className="sl-num" style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--sl-ink)', marginTop: 2, letterSpacing: '-0.02em' }}>{znesek}</div>
    </div>
  );
}

export function CumulativeChart({ current, previous, days, currentLabel, previousLabel, format, height = 220 }) {
  const [ref, width] = useWidth();
  const [izbran, setIzbran] = useState(null);
  const polnilo = `skozi${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const padL = 4, padR = 10, padT = 20, padB = 24;
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const maxVal = Math.max(current.at(-1) ?? 0, previous.at(-1) ?? 0);
  const ticks = niceTicks(maxVal, 3);
  const top = ticks.at(-1);
  const x = (day) => padL + (days > 1 ? ((day - 1) / (days - 1)) * innerW : innerW / 2);
  const y = (v) => padT + innerH * (1 - v / top);
  const pot = (values) => gladkaPot(values.map((v, i) => [x(i + 1), y(v)]));
  const dayTicks = [1, 5, 10, 15, 20, 25, days].filter((d, i, all) => d <= days && all.indexOf(d) === i && (d === days || days - d >= 3));

  const p = primerjavaDne(current, previous, izbran);
  const lastDay = current.length;
  const prevEnd = previous.at(-1) ?? 0;
  const barvaRazlike = p.razlika == null || Math.abs(p.razlika) < 0.005 ? 'var(--sl-subtle)' : p.razlika > 0 ? 'var(--sl-warn)' : 'var(--sl-in)';
  // Znesek celega prejšnjega meseca ob koncu sive črte, kadar ga ne prekrije konec izbranega meseca.
  const oznakaPrej = previous.length > 1 && (lastDay < previous.length - 5 || Math.abs(y(current.at(-1) ?? 0) - y(prevEnd)) > 16);

  function danIzDotika(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const day = Math.round(((e.clientX - rect.left - padL) / Math.max(1, innerW)) * (days - 1)) + 1;
    return Math.min(days, Math.max(1, day));
  }
  function onKey(e) {
    if (e.key === 'Escape') { setIzbran(null); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setIzbran((h) => Math.min(days, Math.max(1, (h ?? p.dan) + (e.key === 'ArrowRight' ? 1 : -1))));
  }

  // Mesec brez porabe v obeh mesecih nima kaj primerjati.
  const razlika = p.razlika == null || (!p.zdaj && !p.prej) ? null : Math.abs(p.razlika) < 0.005
    ? T('enako')
    : `${p.razlika < 0 ? '▼' : '▲'} ${format(Math.abs(p.razlika))} ${p.razlika < 0 ? T('manj') : T('več')}`;
  const summary = T('Poraba skozi mesec. {mesec}: {znesek} do {dan}. dne.', { mesec: currentLabel, znesek: p.zdaj != null ? format(p.zdaj) : T('še ni'), dan: p.dan })
    + (p.prej != null ? ` ${T('{mesec}: {znesek} do istega dne, {skupaj} v celem mesecu.', { mesec: previousLabel, znesek: format(p.prej), skupaj: format(prevEnd) })}` : '');

  return (
    <div>
      <div role="status" aria-live="polite" style={{ marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 22, marginBottom: 6 }}>
          <span style={{ fontSize: '0.76rem', color: 'var(--sl-muted)' }}>{T('Do {dan}. dne', { dan: p.dan })}{izbran == null ? '' : ` ${T('(izbrano)')}`}</span>
          {razlika && (
            <span className="sl-num" style={{ fontSize: '0.74rem', fontWeight: 600, color: barvaRazlike, background: `color-mix(in srgb, ${barvaRazlike} 13%, transparent)`, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>
              {razlika}
            </span>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: previous.length ? '1fr 1fr' : '1fr', gap: 12 }}>
          <ZnesekMeseca barva="var(--sl-accent)" oznaka={currentLabel} znesek={p.zdaj != null ? format(p.zdaj) : T('še ni')} />
          {previous.length > 0 && <ZnesekMeseca barva={PREJSNJI} oznaka={previousLabel} znesek={format(p.prej)} />}
        </div>
      </div>
      <div ref={ref} style={{ position: 'relative', height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={summary} tabIndex={0}
            onPointerDown={(e) => { const d = danIzDotika(e); setIzbran((h) => (e.pointerType === 'mouse' || h !== d ? d : null)); }}
            onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) setIzbran(danIzDotika(e)); }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') setIzbran(null); }}
            onKeyDown={onKey} onBlur={() => setIzbran(null)}
            style={{ display: 'block', outlineOffset: 2, touchAction: 'pan-y', cursor: 'crosshair', WebkitTapHighlightColor: 'transparent' }}>
            <defs>
              <linearGradient id={polnilo} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: 'var(--sl-accent)', stopOpacity: 0.26 }} />
                <stop offset="1" style={{ stopColor: 'var(--sl-accent)', stopOpacity: 0 }} />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={padL + innerW} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--sl-line-strong)' : 'var(--sl-line)'} strokeWidth="1" strokeDasharray={t === 0 ? undefined : '2 4'} />
                {t > 0 && <text x={padL} y={y(t) - 5} fontSize="10.5" fill="var(--sl-subtle)" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(t)}</text>}
              </g>
            ))}
            {dayTicks.map((d, i) => (
              <text key={d} x={x(d)} y={height - 6} textAnchor={i === 0 ? 'start' : d === days ? 'end' : 'middle'} fontSize="10.5"
                fill={d === p.dan ? 'var(--sl-ink)' : 'var(--sl-subtle)'}>{zaporedna(d)}</text>
            ))}

            {previous.length > 1 && <path d={pot(previous)} fill="none" stroke={PREJSNJI} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
            {oznakaPrej && (
              <text x={x(previous.length)} y={y(prevEnd) - 8} textAnchor="end" fontSize="10.5" fill="var(--sl-subtle)" style={{ fontFamily: 'var(--sl-num)', letterSpacing: '-0.02em' }}>{format(prevEnd)}</text>
            )}
            {current.length > 1 && (
              <path d={`${pot(current)} L${x(lastDay).toFixed(1)},${y(0).toFixed(1)} L${x(1).toFixed(1)},${y(0).toFixed(1)} Z`} fill={`url(#${polnilo})`} />
            )}
            {current.length > 1 && <path d={pot(current)} fill="none" stroke="var(--sl-accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
            {lastDay > 0 && p.dan !== lastDay && <circle cx={x(lastDay)} cy={y(current.at(-1))} r="3.5" fill="var(--sl-accent)" stroke="var(--sl-card)" strokeWidth="2" />}

            <g pointerEvents="none">
              {izbran != null && <line x1={x(p.dan)} x2={x(p.dan)} y1={padT - 6} y2={padT + innerH} stroke="var(--sl-line-strong)" strokeWidth="1" />}
              {p.zdaj != null && p.prej != null && Math.abs(y(p.zdaj) - y(p.prej)) > 2 && (
                <line x1={x(p.dan)} x2={x(p.dan)} y1={y(p.zdaj)} y2={y(p.prej)} stroke="var(--sl-subtle)" strokeWidth="1.75" strokeDasharray="3 4" strokeLinecap="round" />
              )}
              {p.prej != null && <circle cx={x(p.dan)} cy={y(p.prej)} r="4" fill="var(--sl-card)" stroke={PREJSNJI} strokeWidth="2.5" />}
              {p.zdaj != null && <circle cx={x(p.dan)} cy={y(p.zdaj)} r="5.5" fill="var(--sl-accent)" stroke="var(--sl-card)" strokeWidth="2.5" />}
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}

// Krožni graf. Z onPick se odzove na dotik (avtor, 17. 12. 2026: "kliknem na zelen del grafa in napiše Naložbe"):
// dotaknjeni del (izbran, indeks v data) ostane poln, drugi zbledijo; dotik sredine ali istega dela izbiro počisti.
export function PieChart({ data, size = 200, thickness = 32, centerLabel, centerValue, izbran = null, onPick }) {
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0);
  const r = size / 2 - thickness / 2;
  const cx = size / 2, cy = size / 2;
  let acc = 0;

  function dotik(e) {
    const okvir = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - okvir.left) / okvir.width) * size - cx;
    const dy = ((e.clientY - okvir.top) / okvir.height) * size - cy;
    const razdalja = Math.hypot(dx, dy);
    if (razdalja > r + thickness / 2 + 8) return;
    if (razdalja < r - thickness / 2 - 4 || total <= 0) return onPick(null);
    // Kot od vrha v smeri urinega kazalca, kot so narisani deli.
    let kot = Math.atan2(dx, -dy);
    if (kot < 0) kot += 2 * Math.PI;
    const delez = kot / (2 * Math.PI);
    let vsota = 0;
    const i = data.findIndex((d) => (vsota += Math.max(0, d.value) / total) >= delez);
    onPick(i < 0 || i === izbran ? null : i);
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={T('Tortni graf')}
      onClick={onPick ? dotik : undefined} style={onPick ? { cursor: 'pointer' } : undefined}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--sl-field)" strokeWidth={thickness} />
      {total > 0 && data.map((d, i) => {
        const v = Math.max(0, d.value);
        if (v === 0) return null;
        const len = (v / total) * (2 * Math.PI * r);
        const gap = data.filter((x) => x.value > 0).length > 1 ? Math.min(2, len / 2) : 0;
        const dash = `${len - gap} ${2 * Math.PI * r - len + gap}`;
        const offset = -acc;
        acc += len;
        return (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={d.color || 'var(--color-accent)'}
            strokeWidth={thickness}
            strokeDasharray={dash}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            strokeLinecap="butt"
            opacity={izbran == null || izbran === i ? 1 : 0.3}
            style={{ transition: 'opacity 0.15s' }}
          />
        );
      })}
      {(centerLabel || centerValue) && (
        <g>
          {centerValue && (
            <text x={cx} y={cy - 2} textAnchor="middle" dominantBaseline="middle"
              fill="var(--sl-ink)" fontSize={Math.round(size * 0.12)} fontWeight="500" style={{ fontFamily: 'var(--sl-num)', letterSpacing: '-0.03em' }}>
              {centerValue}
            </text>
          )}
          {centerLabel && (
            <text x={cx} y={cy + 16} textAnchor="middle" dominantBaseline="middle"
              fill="var(--sl-muted)" fontSize={Math.round(size * 0.065)}>
              {centerLabel}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

// Stolpci. Z onPick se odzove na dotik (avtor, 17. 12. 2026: "dodaj možnost klikanja po grafu za točno vrednost"):
// izbrani stolpci (izbran, indeks v data) ostanejo polni, drugi zbledijo; ponovni dotik izbiro počisti.
export function BarChart({ data, height = 220, format = (v) => String(v), izbran = null, onPick }) {
  const max = Math.max(1, ...data.map((d) => Math.max(Math.abs(d.income || 0), Math.abs(d.expense || 0), Math.abs(d.value || 0))));
  const w = 100;
  const padX = 6;
  const usableW = w - 2 * padX;
  const barAreaW = usableW / data.length;
  const isDual = data.some((d) => 'income' in d || 'expense' in d);

  function dotik(e) {
    const okvir = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - okvir.left) / okvir.width) * w;
    const i = Math.min(data.length - 1, Math.max(0, Math.floor((x - padX) / barAreaW)));
    onPick(i === izbran ? null : i);
  }
  const prosojnost = (i) => (izbran == null || izbran === i ? 1 : 0.35);

  return (
    <div style={{ position: 'relative', cursor: onPick ? 'pointer' : undefined }} onClick={onPick ? dotik : undefined}>
      <svg viewBox={`0 0 ${w} 100`} preserveAspectRatio="none" width="100%" height={height} style={{ display: 'block' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <line key={p} x1={padX} x2={w - padX} y1={5 + 90 * (1 - p)} y2={5 + 90 * (1 - p)}
            stroke="var(--sl-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        {data.map((d, i) => {
          const x = padX + i * barAreaW;
          if (isDual) {
            const inc = Math.max(0, d.income || 0);
            const exp = Math.max(0, d.expense || 0);
            const ih = (inc / max) * 90;
            const eh = (exp / max) * 90;
            const bw = barAreaW * 0.35;
            return (
              <g key={i} opacity={prosojnost(i)} style={{ transition: 'opacity 0.15s' }}>
                <rect x={x + barAreaW * 0.1} y={5 + (90 - ih)} width={bw} height={ih} fill="var(--sl-in)" rx="0.6" />
                <rect x={x + barAreaW * 0.1 + bw + 1} y={5 + (90 - eh)} width={bw} height={eh} fill="var(--sl-out)" rx="0.6" />
              </g>
            );
          }
          const v = Math.max(0, d.value || 0);
          const h = (v / max) * 90;
          return <rect key={i} x={x + barAreaW * 0.15} y={5 + (90 - h)} width={barAreaW * 0.7} height={h} fill={d.color || 'var(--sl-accent)'} rx="0.6" opacity={prosojnost(i)} />;
        })}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.72rem', color: 'var(--sl-subtle)' }}>
        {data.map((d, i) => (
          <div key={i} style={{ flex: 1, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProgressBar({ value, max, color = 'var(--sl-accent)', height = 6 }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div style={{
      width: '100%', height, background: 'var(--sl-field)', borderRadius: height,
      overflow: 'hidden',
    }}>
      <div style={{
        width: `${pct * 100}%`, height: '100%', borderRadius: height,
        background: color,
        transition: 'width 0.3s ease',
      }} />
    </div>
  );
}

// Črta deležev. Z onPick se odzove na dotik (avtor, 14. 12. 2026: "ko se s prstom dotaknem barve mi napiše
// katera kategorija je"): dotaknjeni del (izbran) ostane poln, drugi zbledijo, ponovni dotik izbiro počisti.
// Del se določi po mestu dotika, ker so ozki deli preozki za prst; območje dotika je višje od črte.
export function StackedBar({ segments, height = 10, izbran = null, onPick }) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  const deli = total > 0
    ? segments.map((s, i) => ({ ...s, i, pct: (Math.max(0, s.value) / total) * 100 })).filter((s) => s.pct > 0)
    : [];

  function dotik(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    let vsota = 0;
    const del = deli.find((s) => (vsota += s.pct) >= x) || deli[deli.length - 1];
    onPick(del.i === izbran ? null : del.i);
  }

  const crta = (
    <div style={{
      display: 'flex', gap: 2, width: '100%', height, borderRadius: height,
      overflow: 'hidden', background: total > 0 ? 'transparent' : 'var(--sl-field)',
    }}>
      {deli.map((s) => (
        <div key={s.i} title={s.label}
          style={{ width: `${s.pct}%`, background: s.color, opacity: izbran == null || izbran === s.i ? 1 : 0.3, transition: 'width 0.3s ease, opacity 0.15s' }}
        />
      ))}
    </div>
  );
  if (!onPick || deli.length === 0) return crta;
  return (
    <button type="button" onClick={dotik} aria-label={T('Pokaži kategorijo dela črte')}
      style={{ display: 'block', width: '100%', padding: '8px 0', margin: '-8px 0', background: 'none', border: 'none', cursor: 'pointer' }}>
      {crta}
    </button>
  );
}

/**
 * Denarni tok (avtor, 21. 10. 2026: prejšnji graf "ni najbolj intuitiven", ker ni imel imen ne zneskov).
 * Zgoraj prihodki, pod njimi odhodki od največjega navzdol, spodaj kar ostane. Barvni del črte je kategorija,
 * siva črta pred njim denar, ki je po njej še ostal. Izračun s preizkusom je denarniTok v store.js.
 */

export function DenarniTok({ tok }) {
  const razpon = tok.max - tok.min || 1;
  const x = (v) => ((v - tok.min) / razpon) * 100;
  const delez = (v) => (tok.prihodki > 0 ? odstotek(Math.round((Math.abs(v) / tok.prihodki) * 100)) : '');
  const plus = tok.ostane >= 0;
  const konec = plus ? 'var(--sl-in)' : 'var(--sl-warn)';

  const vrstice = [
    { kljuc: 'prihodki', ikona: { name: 'Prihodki', color: 'var(--sl-in)', type: 'income' }, ime: T('Prihodki'), znesek: `+${fmtEur(tok.prihodki)}`, barva: 'var(--sl-in)', deli: [[0, tok.prihodki, 'var(--sl-in)']] },
    ...tok.koraki.map((k) => ({
      kljuc: k.id,
      ikona: k.count ? { name: 'Ostalo', color: OSTALO } : { name: k.label, color: k.color },
      ime: k.count ? mnozina(k.count, ['Ostalo ({n} kategorija)', 'Ostalo ({n} kategoriji)', 'Ostalo ({n} kategorije)', 'Ostalo ({n} kategorij)'], ['Other ({n} category)', 'Other ({n} categories)']) : k.label,
      znesek: `−${fmtEur(k.value)}`,
      delez: delez(k.value),
      deli: [...(k.do > 0 ? [[0, k.do, 'var(--sl-line-strong)']] : []), [k.do, k.od, k.color || OSTALO]],
    })),
    { kljuc: 'ostane', ime: plus ? T('Ostane') : T('Manjka'), znesek: `${plus ? '+' : '−'}${fmtEur(Math.abs(tok.ostane))}`, barva: konec, delez: delez(tok.ostane), deli: [[0, tok.ostane, konec]] },
  ];

  return (
    <div className="sl-tok">
      {vrstice.map((v) => (
        <div key={v.kljuc} className={v.ikona ? 'sl-tok-row' : 'sl-tok-row sl-tok-row--end'}>
          {v.ikona ? <CatIcon category={v.ikona} type={v.ikona.type} size={28} /> : <span />}
          <div className="sl-tok-body">
            <div className="sl-tok-head">
              <span className="sl-tok-name">{v.ime}</span>
              <span className="sl-tok-amount" style={v.barva ? { color: v.barva } : undefined}>{v.znesek}</span>
              <span className="sl-tok-pct">{v.delez}</span>
            </div>
            <div className="sl-tok-bar">
              {v.deli.map(([a, b, barva]) => (
                <span key={`${a}:${b}`} style={{ left: `${x(Math.min(a, b))}%`, width: `${Math.abs(x(b) - x(a))}%`, background: barva }} />
              ))}
              {tok.min < 0 && <i style={{ left: `${x(0)}%` }} />}
            </div>
          </div>
        </div>
      ))}
      <div className="sl-hint">{T('Siva črta kaže, koliko denarja je še ostalo po vsaki kategoriji.')}</div>
    </div>
  );
}
