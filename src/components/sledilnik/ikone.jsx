/**
 * Ikone kategorij (18. 10. 2026, prenova videza): kategorija je prepoznavna po ikoni v svoji barvi,
 * namesto po barvni oznaki z napisom. Ikona se izbere po imenu kategorije; kategorija, ki je ne
 * prepozna nobeno pravilo, dobi začetnico v svoji barvi.
 *
 * Paleta je razširjena 14. 12. 2026 (avtor: "paleto simbolov ki bodo preprosti ampak lepše opisovali
 * segmente odhodkov ... zdaj je za pijačo simbol P ki deluje kot parking"): vse ikone so iz enakih
 * tankih črt na mreži 24 x 24, da so berljive tudi v majhni ploščici pri vnosu.
 */

import { ikonaKategorije } from './store.js';

export { ikonaKategorije };

const P = {
  dom: <><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9v11.5h13V9" /><path d="M10 20.5v-5.5h4v5.5" /></>,
  kozarec: <><path d="M7 3.5h10V7a5 5 0 0 1-10 0z" /><path d="M12 12v8" /><path d="M8.5 20.5h7" /></>,
  skodelica: <><path d="M4.5 9.5h11v4.5a4.5 4.5 0 0 1-4.5 4.5H9A4.5 4.5 0 0 1 4.5 14z" /><path d="M15.5 11h1.5a2.5 2.5 0 0 1 0 5h-1.5" /><path d="M8 3.5v3M12 3.5v3" /><path d="M4 21h12" /></>,
  pribor: <><path d="M6 3.5V8a2.5 2.5 0 0 0 5 0V3.5" /><path d="M8.5 3.5v17" /><path d="M17.5 20.5v-17c-2.2 1-3.5 3.6-3.5 7v3.5h3.5" /></>,
  gorivo: <><path d="M4.5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 13.5 5v15.5" /><path d="M3 20.5h12" /><path d="M7 7.5h4" /><path d="M13.5 10h1.5a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 0 3 0V8.5L17 6" /></>,
  avtobus: <><rect x="5" y="3.5" width="14" height="15" rx="2.5" /><path d="M5 11h14" /><path d="M5 7.5h14" /><path d="M8.5 14.8h.01M15.5 14.8h.01" /><path d="M7.5 18.5v2M16.5 18.5v2" /></>,
  parking: <><rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="M10 16.5v-9h3a2.5 2.5 0 0 1 0 5h-3" /></>,
  strela: <path d="M13 3 5.5 13.5h6l-1 7.5 7.5-10.5h-6z" />,
  kapljica: <path d="M12 3.5s-6 6.6-6 10.5a6 6 0 0 0 12 0c0-3.9-6-10.5-6-10.5z" />,
  telefon: <><rect x="7" y="3" width="10" height="18" rx="2.2" /><path d="M11 17.5h2" /></>,
  wifi: <><path d="M4.5 10a10.5 10.5 0 0 1 15 0" /><path d="M7.8 13.3a6 6 0 0 1 8.4 0" /><path d="M12 17h.01" /></>,
  ponavljanje: <><path d="M19.5 11A7.5 7.5 0 0 0 6.2 7.2L4.5 9" /><path d="M4.5 4.5V9H9" /><path d="M4.5 13a7.5 7.5 0 0 0 13.3 3.8l1.7-1.8" /><path d="M19.5 19.5V15H15" /></>,
  kriz: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></>,
  tableta: <><path d="M10.4 20.1 20.1 10.4a4.6 4.6 0 0 0-6.5-6.5l-9.7 9.7a4.6 4.6 0 0 0 6.5 6.5z" /><path d="m8.8 8.8 6.4 6.4" /></>,
  scit: <path d="M12 3 4.75 6v5.5c0 4.5 3.1 8.2 7.25 9.5 4.15-1.3 7.25-5 7.25-9.5V6z" />,
  utez: <><path d="M6.5 6.5v11M17.5 6.5v11" /><path d="M3.5 9.5v5M20.5 9.5v5" /><path d="M6.5 12h11" /></>,
  letalo: <path d="M12 3c.8 0 1.4 1 1.4 2.5v4l6.6 4v2l-6.6-2v3.8l2 1.6v1.6L12 19.5l-3.4 1v-1.6l2-1.6v-3.8l-6.6 2v-2l6.6-4v-4C10.6 4 11.2 3 12 3z" />,
  kapa: <><path d="M2.5 9 12 4.5 21.5 9 12 13.5z" /><path d="M6.5 11v4.5c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3V11" /><path d="M21.5 9v5" /></>,
  skarje: <><circle cx="6" cy="7" r="2.5" /><circle cx="6" cy="17" r="2.5" /><path d="M8.2 8.3 20 18" /><path d="M8.2 15.7 20 6" /></>,
  prenosnik: <><rect x="5" y="5" width="14" height="10" rx="1.5" /><path d="M2.5 18.5h19" /></>,
  tacka: <><circle cx="6.5" cy="10" r="1.7" /><circle cx="10" cy="6" r="1.7" /><circle cx="14" cy="6" r="1.7" /><circle cx="17.5" cy="10" r="1.7" /><path d="M12 12c-2.6 0-4.8 3-4.8 5.3 0 1.5 1.2 2.2 2.4 2.2.9 0 1.5-.5 2.4-.5s1.5.5 2.4.5c1.2 0 2.4-.7 2.4-2.2 0-2.3-2.2-5.3-4.8-5.3z" /></>,
  darilo: <><rect x="3.5" y="8" width="17" height="4" rx="1" /><path d="M5 12v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12" /><path d="M12 8v12.5" /><path d="M12 8S10.6 3.5 8.5 3.5a2.25 2.25 0 0 0 0 4.5M12 8s1.4-4.5 3.5-4.5a2.25 2.25 0 0 1 0 4.5" /></>,
  denarnica: <><path d="M18.5 7.5V5.8a1.3 1.3 0 0 0-1.3-1.3H5.5a2 2 0 0 0 0 4h13a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-13a2 2 0 0 1-2-2v-11.5" /><path d="M16 14h.01" /></>,
  kljuc: <><circle cx="8" cy="15.5" r="4" /><path d="m11 12.5 8.5-8.5" /><path d="m16 7.5 2.5 2.5" /><path d="m18.5 5 2 2" /></>,
  kosarica: <><circle cx="9.5" cy="19.5" r="1.3" /><circle cx="17.5" cy="19.5" r="1.3" /><path d="M3 4h2.4l2.2 11a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.3" /></>,
  avto: <><path d="M5 16.5H4a1 1 0 0 1-1-1v-3a2 2 0 0 1 .6-1.4L5.5 9l1.4-3.2A2 2 0 0 1 8.7 4.5h6.6a2 2 0 0 1 1.8 1.3L18.5 9l1.9 2.1a2 2 0 0 1 .6 1.4v3a1 1 0 0 1-1 1h-1" /><circle cx="7.5" cy="16.5" r="2" /><circle cx="16.5" cy="16.5" r="2" /><path d="M9.5 16.5h5" /><path d="M5.5 9h13" /></>,
  racun: <><path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z" /><path d="M9.5 8h5" /><path d="M9.5 12h5" /></>,
  srce: <path d="M12 20s-7.5-4.4-8.6-9.3A4.5 4.5 0 0 1 12 7.4a4.5 4.5 0 0 1 8.6 3.3C19.5 15.6 12 20 12 20z" />,
  vstopnica: <><path d="M4 6.5h16V10a2 2 0 0 0 0 4v3.5H4V14a2 2 0 0 0 0-4z" /><path d="M14.5 6.5v2" /><path d="M14.5 11v2" /><path d="M14.5 15.5v2" /></>,
  majica: <path d="M8.5 3.5 4 5.5l1.5 4.5 2-.7v11.2h9V9.3l2 .7L20 5.5l-4.5-2a3.5 3.5 0 0 1-7 0z" />,
  knjiga: <><path d="M5 5a1.5 1.5 0 0 1 1.5-1.5H19v14H6.5A1.5 1.5 0 0 0 5 19z" /><path d="M5 19a1.5 1.5 0 0 0 1.5 1.5H19" /></>,
  ustanova: <><path d="M4 20.5h16" /><path d="M5 10h14" /><path d="M12 3.5 19.5 8h-15z" /><path d="M7 10v7.5M10.3 10v7.5M13.7 10v7.5M17 10v7.5" /></>,
  rast: <><path d="m3.5 16.5 5.5-5.5 4 4 7.5-7.5" /><path d="M15 7.5h5.5V13" /></>,
  aktovka: <><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M8.5 7.5V6a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 6v1.5" /><path d="M3.5 12.5h17" /></>,
  kovanci: <><circle cx="9" cy="9" r="5.5" /><path d="M18.3 10.6a5.5 5.5 0 1 1-7.7 7.7" /></>,
  prihodek: <><path d="M12 19V5" /><path d="m6 11 6-6 6 6" /></>,
  prenos: <><path d="M5 8h13l-3.5-3.5" /><path d="M19 16H6l3.5 3.5" /></>,
  tehtnica: <><path d="M12 4v16" /><path d="M8 20h8" /><path d="M5 7h14" /><path d="M5 7 2.5 13a2.5 2.5 0 0 0 5 0z" /><path d="m19 7-2.5 6a2.5 2.5 0 0 0 5 0z" /></>,
  datoteka: <><path d="M13.5 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5z" /><path d="M13.5 3.5v5h5" /></>,
  drugo: <><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></>,
};

// Pravila za izbiro ikone po imenu kategorije so v store.js (ikonaKategorije), da jih preverjajo preizkusi.

// Sam znak iz palete, brez ploščice (vodniki).
export const Znak = ({ ime, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[ime]}</svg>
);

// Ikona v zaobljenem kvadratu, obarvana z barvo kategorije. kind: 'transfer' za prenos med računi.
export function CatIcon({ category, type, kind, size = 32 }) {
  const color = kind === 'transfer' ? 'var(--sl-muted)' : category?.color || 'var(--sl-muted)';
  const ikona = kind === 'transfer' ? 'prenos' : ikonaKategorije(category, type);
  // Barva gre v spremenljivko --c; ozadje in odtenek ikone za svetlo in temno temo določi sledilnik.css.
  return (
    <span className="sl-ico sl-ico--tint" aria-hidden="true" style={{ width: size, height: size, borderRadius: Math.round(size * 0.31), '--c': color }}>
      {ikona ? (
        <svg width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {P[ikona]}
        </svg>
      ) : (
        <span style={{ fontSize: Math.round(size * 0.4), fontWeight: 650 }}>{String(category?.name || '?').charAt(0).toLocaleUpperCase('sl-SI')}</span>
      )}
    </span>
  );
}
