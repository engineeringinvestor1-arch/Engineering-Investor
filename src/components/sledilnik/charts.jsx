/**
 * Lightweight SVG chart primitives (no dependencies).
 * All charts use CSS variables for theming.
 */

import { useEffect, useRef, useState } from 'react';
import { CatIcon } from './ikone.jsx';
import { fmtEur } from './store.js';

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
 * Oblika "poudarek": izbrani mesec v poudarjeni barvi z rahlim polnilom in končno piko, mesec prej v sivi
 * kot ozadje za primerjavo. Legenda je vedno prisotna (dve seriji), vrednost izbranega meseca je zapisana
 * ob koncu črte. Kazalec ali puščici levo/desno pokažeta navpično črto in obe vrednosti za tisti dan.
 *
 * current, previous: [vsota po 1. dnevu, po 2. dnevu, ...]; current je lahko krajši (tekoči mesec).
 */
export function CumulativeChart({ current, previous, days, currentLabel, previousLabel, format, height = 220 }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);

  const padL = 52, padR = 76, padT = 12, padB = 26;
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const maxVal = Math.max(current.at(-1) ?? 0, previous.at(-1) ?? 0);
  const ticks = niceTicks(maxVal);
  const top = ticks.at(-1);
  const x = (day) => padL + (days > 1 ? ((day - 1) / (days - 1)) * innerW : 0);
  const y = (v) => padT + innerH * (1 - v / top);
  const linePath = (values) => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const dayTicks = [1, 5, 10, 15, 20, 25, days].filter((d, i, all) => d <= days && all.indexOf(d) === i && (d === days || days - d >= 3));

  const lastDay = current.length;
  const endVal = current.at(-1) ?? 0;
  const prevEnd = previous.at(-1) ?? 0;
  // Oznaka prejšnjega meseca ob koncu črte samo, kadar se ne prekriva z oznako izbranega meseca.
  const showPrevLabel = previous.length > 0 && (lastDay < days - 2 || Math.abs(y(endVal) - y(prevEnd)) > 16);

  function dayFromPointer(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const day = Math.round(((px - padL) / Math.max(1, innerW)) * (days - 1)) + 1;
    return Math.min(days, Math.max(1, day));
  }
  function onKey(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setHover((h) => Math.min(days, Math.max(1, (h ?? lastDay ?? 1) + (e.key === 'ArrowRight' ? 1 : -1))));
  }

  const hoverCur = hover && hover <= current.length ? current[hover - 1] : null;
  const hoverPrev = hover && hover <= previous.length ? previous[hover - 1] : null;
  const tipLeft = hover ? Math.min(Math.max(x(hover) - 80, 0), Math.max(0, width - 170)) : 0;
  const key = (color, dashed) => ({ display: 'inline-block', width: 16, height: 0, borderTop: `2px ${dashed ? 'dashed' : 'solid'} ${color}`, verticalAlign: 'middle', marginRight: 6 });
  const summary = `Poraba skozi mesec. ${currentLabel}: ${format(endVal)} do ${lastDay}. dne. ${previousLabel}: ${format(prevEnd)} v celem mesecu.`;

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--sl-muted)', marginBottom: 8 }}>
        <span><span style={key('var(--sl-accent)')} />{currentLabel}</span>
        <span><span style={key('var(--sl-subtle)', true)} />{previousLabel}</span>
      </div>
      <div ref={ref} style={{ position: 'relative', height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={summary} tabIndex={0}
            onPointerMove={(e) => setHover(dayFromPointer(e))} onPointerLeave={() => setHover(null)}
            onKeyDown={onKey} onBlur={() => setHover(null)}
            style={{ display: 'block', outlineOffset: 2, touchAction: 'pan-y' }}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={padL + innerW} y1={y(t)} y2={y(t)} stroke="var(--sl-line)" strokeWidth="1" />
                <text x={padL - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="var(--sl-subtle)" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(t)}</text>
              </g>
            ))}
            {dayTicks.map((d) => (
              <text key={d} x={x(d)} y={height - 8} textAnchor="middle" fontSize="11" fill="var(--sl-subtle)">{d}.</text>
            ))}

            {previous.length > 1 && <path d={linePath(previous)} fill="none" stroke="var(--sl-subtle)" strokeWidth="1.75" strokeDasharray="4 4" strokeLinejoin="round" strokeLinecap="round" />}
            {current.length > 1 && (
              <path d={`${linePath(current)} L${x(lastDay).toFixed(1)},${y(0).toFixed(1)} L${x(1).toFixed(1)},${y(0).toFixed(1)} Z`} fill="var(--sl-accent)" opacity="0.08" />
            )}
            {current.length > 1 && <path d={linePath(current)} fill="none" stroke="var(--sl-accent)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />}
            {current.length > 0 && (
              <>
                <circle cx={x(lastDay)} cy={y(endVal)} r="5" fill="var(--sl-accent)" stroke="var(--sl-card)" strokeWidth="2.5" />
                <text x={x(lastDay) + 10} y={y(endVal)} dominantBaseline="middle" fontSize="12" fontWeight="500" fill="var(--sl-ink)" style={{ fontFamily: 'var(--sl-num)', letterSpacing: '-0.03em' }}>{format(endVal)}</text>
              </>
            )}
            {showPrevLabel && (
              <text x={x(previous.length) + 10} y={y(prevEnd)} dominantBaseline="middle" fontSize="11" fill="var(--sl-subtle)" style={{ fontFamily: 'var(--sl-num)', letterSpacing: '-0.03em' }}>{format(prevEnd)}</text>
            )}

            {hover && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + innerH} stroke="var(--sl-line-strong)" strokeWidth="1" />
                {hoverPrev != null && <circle cx={x(hover)} cy={y(hoverPrev)} r="4" fill="var(--sl-subtle)" stroke="var(--sl-card)" strokeWidth="2" />}
                {hoverCur != null && <circle cx={x(hover)} cy={y(hoverCur)} r="4" fill="var(--sl-accent)" stroke="var(--sl-card)" strokeWidth="2" />}
              </g>
            )}
          </svg>
        )}
        {hover && (
          <div role="status" style={{
            position: 'absolute', top: 4, left: tipLeft, width: 170, pointerEvents: 'none',
            background: 'var(--sl-card)', border: '1px solid var(--sl-line)', borderRadius: 10,
            padding: '0.5rem 0.65rem', fontSize: '0.78rem', boxShadow: '0 10px 28px rgba(0,0,0,0.14)', lineHeight: 1.55,
          }}>
            <div style={{ color: 'var(--sl-muted)' }}>Do {hover}. dne v mesecu</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ color: 'var(--sl-muted)' }}><span style={key('var(--sl-accent)')} />{currentLabel}</span>
              <strong className="sl-num" style={{ color: 'var(--sl-ink)', fontWeight: 500 }}>{hoverCur != null ? format(hoverCur) : 'še ni'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ color: 'var(--sl-muted)' }}><span style={key('var(--sl-subtle)', true)} />{previousLabel}</span>
              <strong className="sl-num" style={{ color: 'var(--sl-ink)', fontWeight: 500 }}>{hoverPrev != null ? format(hoverPrev) : 'ni dneva'}</strong>
            </div>
          </div>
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
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Tortni graf"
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
    <button type="button" onClick={dotik} aria-label="Pokaži kategorijo dela črte"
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
const kategorij = (n) => (n === 2 ? 'kategoriji' : n === 3 || n === 4 ? 'kategorije' : 'kategorij');

export function DenarniTok({ tok }) {
  const razpon = tok.max - tok.min || 1;
  const x = (v) => ((v - tok.min) / razpon) * 100;
  const delez = (v) => (tok.prihodki > 0 ? `${Math.round((Math.abs(v) / tok.prihodki) * 100)} %` : '');
  const plus = tok.ostane >= 0;
  const konec = plus ? 'var(--sl-in)' : 'var(--sl-warn)';

  const vrstice = [
    { kljuc: 'prihodki', ikona: { name: 'Prihodki', color: 'var(--sl-in)', type: 'income' }, ime: 'Prihodki', znesek: `+${fmtEur(tok.prihodki)}`, barva: 'var(--sl-in)', deli: [[0, tok.prihodki, 'var(--sl-in)']] },
    ...tok.koraki.map((k) => ({
      kljuc: k.id,
      ikona: k.count ? { name: 'Ostalo', color: OSTALO } : { name: k.label, color: k.color },
      ime: k.count ? `Ostalo (${k.count} ${kategorij(k.count)})` : k.label,
      znesek: `−${fmtEur(k.value)}`,
      delez: delez(k.value),
      deli: [...(k.do > 0 ? [[0, k.do, 'var(--sl-line-strong)']] : []), [k.do, k.od, k.color || OSTALO]],
    })),
    { kljuc: 'ostane', ime: plus ? 'Ostane' : 'Manjka', znesek: `${plus ? '+' : '−'}${fmtEur(Math.abs(tok.ostane))}`, barva: konec, delez: delez(tok.ostane), deli: [[0, tok.ostane, konec]] },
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
      <div className="sl-hint">Siva črta kaže, koliko denarja je še ostalo po vsaki kategoriji.</div>
    </div>
  );
}
