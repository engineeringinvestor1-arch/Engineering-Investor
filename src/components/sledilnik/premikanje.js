import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { premakniPripomocek } from './store.js';

/**
 * Premikanje kartic z dolgim pritiskom (avtor, 17. 12. 2026: "če držim s prstom na enem ga lahko premikam naprej in
 * nazaj in tako spreminjam zaporedje kot si ga sam želim"). Pritisk, daljši od DRZI_MS, brez premika prime kartico:
 * telefon kratko zavibrira, seznam se skrči (brez predogledov), kartica sledi prstu in se postavi med druge; ob
 * spustu se red shrani. Navaden poteg pomika seznam, navaden dotik obkljuka kot prej.
 *
 * Dogodki dotika so na vsebniku seznama in med premikanjem ne gredo naprej, da se okno ne zapre s potegom navzdol
 * (Sheet v ui.jsx posluša na oknu nad seznamom). Kartice imajo atribut data-premik z oznako pripomočka.
 */
const DRZI_MS = 380;
const PRAG = 8;
const ROB = 70;

export function usePremikanje(red, onPremakni) {
  // Seznam je v oknu, ki se izriše šele ob odprtju, zato vsebnik pride s povratnim klicem ref.
  const [vsebnik, setVsebnik] = useState(null);
  const vsebnikRef = useRef(null);
  vsebnikRef.current = vsebnik;
  const [lokalno, setLokalno] = useState(null);
  const [vlecem, setVlecem] = useState(null);
  const s = useRef({ timer: 0, aktiven: false, id: null, x0: 0, y0: 0, x: 0, y: 0, grabX: 0, grabY: 0, tx: 0, ty: 0, okvir: 0 });
  const zadnjiKonec = useRef(0);
  const redRef = useRef(red);
  redRef.current = lokalno || red;
  const onPremakniRef = useRef(onPremakni);
  onPremakniRef.current = onPremakni;

  // Kartica naj bo pod prstom: premik glede na njeno mesto v postavitvi, ki se ob preurejanju spremeni.
  function postavi() {
    const st = s.current;
    const el = vsebnikRef.current?.querySelector(`[data-premik="${st.id}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const levo = r.left - st.tx;
    const zgoraj = r.top - st.ty;
    st.tx = st.x - st.grabX - levo;
    st.ty = st.y - st.grabY - zgoraj;
    el.style.transform = `translate(${st.tx}px, ${st.ty}px)`;
  }

  function preuredi() {
    const st = s.current;
    const pod = document.elementFromPoint(st.x, st.y)?.closest?.('[data-premik]');
    const cilj = pod?.dataset.premik;
    if (!cilj || cilj === st.id) return;
    const trenutni = redRef.current;
    const novi = premakniPripomocek(trenutni, st.id, trenutni.indexOf(cilj));
    if (novi.join() !== trenutni.join()) setLokalno(novi);
  }

  // Ob robu okna se seznam sam pomika, da kartico lahko odneseš daleč.
  function pomikajObRobu() {
    const st = s.current;
    if (!st.aktiven) return;
    const okno = vsebnikRef.current?.closest('.sl-dialog');
    const pomicni = okno && okno.scrollHeight > okno.clientHeight ? okno : vsebnikRef.current?.closest('.sl-overlay');
    if (pomicni) {
      const r = pomicni.getBoundingClientRect();
      const hitrost = st.y < r.top + ROB ? -12 : st.y > r.bottom - ROB ? 12 : 0;
      if (hitrost) {
        pomicni.scrollTop += hitrost;
        postavi();
        preuredi();
      }
    }
    st.okvir = requestAnimationFrame(pomikajObRobu);
  }

  function zacni(id, el) {
    const st = s.current;
    const r = el.getBoundingClientRect();
    st.aktiven = true;
    st.id = id;
    st.grabX = st.x - r.left;
    // Seznam se skrči na glave kartic, zato prijem ostane v glavi.
    st.grabY = Math.min(st.y - r.top, 28);
    st.tx = 0;
    st.ty = 0;
    navigator.vibrate?.(12);
    setLokalno(redRef.current);
    setVlecem(id);
    st.okvir = requestAnimationFrame(pomikajObRobu);
  }

  function koncaj() {
    const st = s.current;
    clearTimeout(st.timer);
    if (!st.aktiven) return;
    st.aktiven = false;
    cancelAnimationFrame(st.okvir);
    const el = vsebnikRef.current?.querySelector(`[data-premik="${st.id}"]`);
    if (el) el.style.transform = '';
    zadnjiKonec.current = Date.now();
    const novi = redRef.current;
    setVlecem(null);
    setLokalno(null);
    onPremakniRef.current(novi);
  }

  useLayoutEffect(() => { if (s.current.aktiven) postavi(); }, [lokalno, vlecem]);

  useEffect(() => {
    const el = vsebnik;
    if (!el) return undefined;
    const st = s.current;
    const pritisk = (x, y, cilj) => {
      const kartica = cilj.closest?.('[data-premik]');
      if (!kartica) return;
      Object.assign(st, { x0: x, y0: y, x, y });
      clearTimeout(st.timer);
      st.timer = setTimeout(() => zacni(kartica.dataset.premik, kartica), DRZI_MS);
    };
    const premik = (x, y) => {
      st.x = x;
      st.y = y;
      if (!st.aktiven) {
        if (Math.hypot(x - st.x0, y - st.y0) > PRAG) clearTimeout(st.timer);
        return false;
      }
      postavi();
      preuredi();
      return true;
    };

    const zacetek = (e) => { if (e.touches.length === 1) pritisk(e.touches[0].clientX, e.touches[0].clientY, e.target); };
    const poteg = (e) => {
      if (premik(e.touches[0].clientX, e.touches[0].clientY)) { e.preventDefault(); e.stopPropagation(); }
    };
    const spust = (e) => { if (st.aktiven) e.stopPropagation(); koncaj(); };
    // Miška na računalniku: enako, s pridržanim gumbom.
    const miskaDol = (e) => { if (e.pointerType === 'mouse' && e.button === 0) pritisk(e.clientX, e.clientY, e.target); };
    const miskaPremik = (e) => { if (e.pointerType === 'mouse' && premik(e.clientX, e.clientY)) e.preventDefault(); };
    const miskaGor = (e) => { if (e.pointerType === 'mouse') koncaj(); };
    const brezMenija = (e) => { if (e.target.closest?.('[data-premik]')) e.preventDefault(); };

    el.addEventListener('touchstart', zacetek, { passive: true });
    el.addEventListener('touchmove', poteg, { passive: false });
    el.addEventListener('touchend', spust);
    el.addEventListener('touchcancel', spust);
    el.addEventListener('pointerdown', miskaDol);
    window.addEventListener('pointermove', miskaPremik);
    window.addEventListener('pointerup', miskaGor);
    el.addEventListener('contextmenu', brezMenija);
    return () => {
      clearTimeout(st.timer);
      cancelAnimationFrame(st.okvir);
      el.removeEventListener('touchstart', zacetek);
      el.removeEventListener('touchmove', poteg);
      el.removeEventListener('touchend', spust);
      el.removeEventListener('touchcancel', spust);
      el.removeEventListener('pointerdown', miskaDol);
      window.removeEventListener('pointermove', miskaPremik);
      window.removeEventListener('pointerup', miskaGor);
      el.removeEventListener('contextmenu', brezMenija);
    };
  }, [vsebnik]);

  return {
    vsebnik: setVsebnik,
    red: lokalno || red,
    vlecem,
    // Klik, ki pride takoj po spustu kartice, ni obkljukanje.
    poVleki: () => Date.now() - zadnjiKonec.current < 450,
  };
}
