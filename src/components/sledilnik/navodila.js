/**
 * Navodila za preizkuševalce, zaklenjena s kodo (avtor, 14. 12. 2026: "dostopno na spletni strani eng investorja
 * ampak samo z neko kodo ki bi jim jo dal"). Besedilo je šifrirano (PBKDF2 in AES-GCM), zato ga brez kode ni
 * mogoče prebrati niti iz javne kode strani. Koda ni zapisana nikjer v repozitoriju: avtor jo da preizkuševalcem.
 * To zaklene navodila; aplikacija sama je na /aplikacija/ dostopna vsakomur, ki ima povezavo.
 *
 * Zaklepa scripts/aplikacija/navodila.mjs (ob spremembi besedila), odklepa stran aplikacija/preizkus.
 */

const ITERACIJE = 200000;

// Koda se vpisuje brez skrbi za velike črke, presledke ali vezaj.
export const pocistiKodo = (koda) => String(koda ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const vB64 = (bajti) => {
  let s = '';
  for (const b of bajti) s += String.fromCharCode(b);
  return btoa(s);
};
const izB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function kljuc(koda, sol, iteracije) {
  const osnova = await crypto.subtle.importKey('raw', new TextEncoder().encode(pocistiKodo(koda)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sol, iterations: iteracije, hash: 'SHA-256' },
    osnova, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function zakleni(besedilo, koda) {
  const sol = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const podatki = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await kljuc(koda, sol, ITERACIJE), new TextEncoder().encode(besedilo));
  return { iteracije: ITERACIJE, sol: vB64(sol), iv: vB64(iv), podatki: vB64(new Uint8Array(podatki)) };
}

// Napačna koda vrže napako (AES-GCM preveri, da se besedilo ni spremenilo).
export async function odkleni(zaklenjeno, koda) {
  const k = await kljuc(koda, izB64(zaklenjeno.sol), zaklenjeno.iteracije);
  const besedilo = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: izB64(zaklenjeno.iv) }, k, izB64(zaklenjeno.podatki));
  return new TextDecoder().decode(besedilo);
}
