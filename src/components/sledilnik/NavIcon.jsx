// Ikone strani v meniju in spodnji vrstici. Iz MoneyTracker.jsx preseljene 23. 12. 2026, ker jih uporabljajo tudi vodniki.
const ICONS = {
  dashboard: <><rect x="3.5" y="3.5" width="7" height="8.5" rx="1.8" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.8" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.8" /><rect x="3.5" y="15" width="7" height="5.5" rx="1.8" /></>,
  list:      <><path d="M9 6.5h11" /><path d="M9 12h11" /><path d="M9 17.5h11" /><circle cx="4.75" cy="6.5" r="1.1" /><circle cx="4.75" cy="12" r="1.1" /><circle cx="4.75" cy="17.5" r="1.1" /></>,
  card:      <><rect x="2.75" y="5.5" width="18.5" height="13" rx="2.5" /><path d="M2.75 10h18.5" /><path d="M6.5 15h3" /></>,
  budget:    <><circle cx="12" cy="12" r="8.75" /><path d="M12 3.25V12l6.2 6.2" /></>,
  target:    <><circle cx="12" cy="12" r="8.75" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.25" /></>,
  chart:     <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M21 20H3" /></>,
  repeat:    <><path d="M17 2.5 20.5 6 17 9.5" /><path d="M3.5 11.5V10A4 4 0 0 1 7.5 6h13" /><path d="M7 21.5 3.5 18 7 14.5" /><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13" /></>,
  lightbulb: <><path d="M9 18h6" /><path d="M10 21.5h4" /><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.8.6 1.3 1.5 1.3 2.5v1.2h5v-1.2c0-1 .5-1.9 1.3-2.5A6.5 6.5 0 0 0 12 2.5z" /></>,
  settings:  <><path d="M4 6.5h9" /><path d="M17 6.5h3" /><circle cx="15" cy="6.5" r="2" /><path d="M4 12h3" /><path d="M11 12h9" /><circle cx="9" cy="12" r="2" /><path d="M4 17.5h11" /><path d="M19 17.5h1" /><circle cx="17" cy="17.5" r="2" /></>,
  more:      <><circle cx="6" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18" cy="12" r="1.4" /></>,
  calendar:  <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4M16 3v4" /><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.25h2M11 17.25h2" /></>,
  plus:      <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  lock:      <><rect x="5" y="10.5" width="14" height="10" rx="2.2" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" /></>,
  table:     <><rect x="3.5" y="4.5" width="17" height="15" rx="2.2" /><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10" /></>,
  shield:    <><path d="M12 3 4.75 6v5.5c0 4.5 3.1 8.2 7.25 9.5 4.15-1.3 7.25-5 7.25-9.5V6z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  book:      <><path d="M12 6.5C10.2 5 7.6 4.5 3.5 4.5v13.5c4.1 0 6.7.5 8.5 2 1.8-1.5 4.4-2 8.5-2V4.5c-4.1 0-6.7.5-8.5 2z" /><path d="M12 6.5V20" /></>,
  chevron:   <path d="m9.5 6 6 6-6 6" />,
  heart:     <path d="M12 20s-7.5-4.5-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.5 12 20 12 20z" />,
};

export default function NavIcon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
