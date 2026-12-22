/**
 * Davčna pravila na enem mestu. Če se zakon spremeni, se popravi samo ta datoteka in preizkusi ob njej.
 *
 * Viri (preverjeno 22. 12. 2026):
 * - stopnje od leta 2022: ZDoh-2, 132. člen, in opis FURS "Obresti, dividende in dobiček iz kapitala", 15. izdaja, avgust 2026;
 * - normirani stroški: ZDoh-2, 97. člen, prvi odstavek (skupaj največ do višine dobička);
 * - izgube in pravilo 30 dni: ZDoh-2, 97. člen, četrti in peti odstavek, ter opis FURS o navidezni odsvojitvi;
 * - FIFO, tečaj in popisni list: navodilo za izpolnjevanje DOHKAP št. 4 (eDavki, različica 2026).
 */

// Leta imetništva so dopolnjena leta od nakupa do prodaje; obletnica nakupa že šteje.
export const STOPNJE = [
  { let: 15, stopnja: 0 },
  { let: 10, stopnja: 0.15 },
  { let: 5, stopnja: 0.2 },
  { let: 0, stopnja: 0.25 },
];

// Pred letom 2022 so veljale druge stopnje, zato ocene davka za ta leta ni.
export const PRVO_LETO_STOPENJ = 2022;

export const NORMIRANI_STROSKI = 0.01;

// Dni pred prodajo z izgubo in po njej, ko nov nakup istega papirja izgubo razveljavi.
export const OKNO_DNI = 30;

export const STOPNJA_DIVIDEND = 0.25;

// Načini pridobitve iz obrazca DOHKAP št. 4 (različica 2026); oznaka I je v obrazcu samo pri papirjih v gospodarjenju.
export const NACINI = [
  { id: 'B', ime: 'nakup' },
  { id: 'F', ime: 'dedovanje' },
  { id: 'G', ime: 'darilo' },
  { id: 'K', ime: 'prenos z računa INR' },
  { id: 'A', ime: 'vložek kapitala' },
  { id: 'C', ime: 'povečanje kapitala z lastnimi sredstvi' },
  { id: 'D', ime: 'povečanje kapitala iz sredstev družbe' },
  { id: 'E', ime: 'zamenjava ob statusnih spremembah' },
  { id: 'J', ime: 'delnice v inovativnih zagonskih podjetjih' },
  { id: 'H', ime: 'drugo' },
];
