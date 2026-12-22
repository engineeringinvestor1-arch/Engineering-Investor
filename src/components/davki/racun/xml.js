/**
 * Datoteki za uvoz v eDavke (Dokument > Uvoz): Doh-KDVP po shemi Doh_KDVP_9 in Doh-Div po shemi Doh_Div_3.
 * Vrstni red elementov določa shema. Oddaja in podpis ostaneta uporabniku.
 */

const SHEME = 'http://edavki.durs.si/Documents/Schemas';

const xml = (s) => String(s ?? '').trim()
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const el = (ime, vrednost) => `<${ime}>${xml(vrednost)}</${ime}>`;
const neobvezno = (ime, vrednost) => (String(vrednost ?? '').trim() ? el(ime, vrednost) : '');
// Shema dovoli največ osem decimalk, brez eksponenta.
const st8 = (x) => (Math.abs(x) < 5e-9 ? 0 : x).toFixed(8);
const znesek = (x) => (Math.round((x + Number.EPSILON) * 100) / 100).toFixed(2);

export const jeDavcna = (x) => /^[1-9]\d{7}$/.test(String(x ?? '').trim());

// Shema pri IsFond pravi: "Če je sklad potem je vrednost 'true'". Navodilo FURS tega ne razloži, nekatera druga orodja pa
// pri vseh papirjih pišejo false, zato je oznako mogoče izklopiti. Na davek ne vpliva.
export function kdvpXml({ leto, listi, zavezanec, oznaciSklade = true }) {
  const z = zavezanec;
  const vrstica = (v, i) => `<Row><ID>${i}</ID>${v.vrsta === 'nakup'
    ? `<Purchase><F1>${v.datum}</F1><F2>${v.nacin}</F2><F3>${st8(v.kolicina)}</F3><F4>${st8(v.cena)}</F4><F5>0.0000</F5></Purchase>`
    : `<Sale><F6>${v.datum}</F6><F7>${st8(v.kolicina)}</F7><F9>${st8(v.cena)}</F9><F10>${v.steje}</F10></Sale>`}<F8>${st8(v.zaloga)}</F8></Row>`;
  return [
    "<?xml version='1.0' encoding='UTF-8'?>",
    `<Envelope xmlns='${SHEME}/Doh_KDVP_9.xsd' xmlns:edp='${SHEME}/EDP-Common-1.xsd'>`,
    `<edp:Header><edp:taxpayer>${el('edp:taxNumber', z.davcna)}<edp:taxpayerType>FO</edp:taxpayerType>${neobvezno('edp:name', z.ime)}${neobvezno('edp:address1', z.naslov)}${neobvezno('edp:city', z.kraj)}${neobvezno('edp:postNumber', z.posta)}${neobvezno('edp:postName', z.kraj)}</edp:taxpayer></edp:Header>`,
    '<edp:AttachmentList/><edp:Signatures/><body><edp:bodyContent/><Doh_KDVP>',
    `<KDVP><DocumentWorkflowID>O</DocumentWorkflowID><Year>${leto}</Year><PeriodStart>${leto}-01-01</PeriodStart><PeriodEnd>${leto}-12-31</PeriodEnd><IsResident>true</IsResident>${neobvezno('TelephoneNumber', z.telefon)}<SecurityCount>${listi.length}</SecurityCount><SecurityShortCount>0</SecurityShortCount><SecurityWithContractCount>0</SecurityWithContractCount><SecurityWithContractShortCount>0</SecurityWithContractShortCount><ShareCount>0</ShareCount>${neobvezno('Email', z.eposta)}</KDVP>`,
    ...listi.map((l) => [
      `<KDVPItem><InventoryListType>PLVP</InventoryListType>${el('Name', l.ime.slice(0, 100))}<HasForeignTax>false</HasForeignTax><HasLossTransfer>false</HasLossTransfer><ForeignTransfer>false</ForeignTransfer><TaxDecreaseConformance>false</TaxDecreaseConformance>`,
      `<Securities>${l.isin ? el('ISIN', l.isin) : ''}${el('Code', l.oznaka.slice(0, 10))}${el('Name', l.ime.slice(0, 100))}<IsFond>${Boolean(oznaciSklade && l.sklad)}</IsFond>`,
      ...l.vrstice.map(vrstica),
      '</Securities></KDVPItem>',
    ].join('\n')),
    '</Doh_KDVP></body></Envelope>',
  ].join('\n') + '\n';
}

/**
 * Vrstice za Doh-Div: podatki o izplačevalcu iz nastavitev papirja, sicer ime papirja in država iz ISIN.
 * FURS zahteva naziv, naslov in državo, pri slovenskem izplačevalcu tudi davčno številko; kar manjka, je v polju
 * manjka. Šifra 4 je dohodek sklada, 1 navadna dividenda.
 */
export function vrsticeDiv(izplacila, podatki) {
  const uporabljene = new Map();
  // Navodilo FURS: ista številka tujega izplačevalca pri več izplačilih istega dne je kritična napaka, zato priporoča
  // zaporedne številke. Vpisana številka velja, dokler se tisti dan ne ponovi.
  const stevilka = (datum, vpisana) => {
    if (!uporabljene.has(datum)) uporabljene.set(datum, new Set());
    const dneva = uporabljene.get(datum);
    let id = vpisana;
    for (let n = 1; !id || dneva.has(id); n++) id = String(n);
    dneva.add(id);
    return id;
  };
  return izplacila.filter((d) => Math.round(d.bruto * 100) > 0).sort((a, b) => a.datum.localeCompare(b.datum) || a.oznaka.localeCompare(b.oznaka)).map((d) => {
    const p = podatki(d.kljuc).nastavitve.placnik ?? {};
    const drzava = p.drzava || d.drzava;
    const v = {
      datum: d.datum, oznaka: d.oznaka, kljuc: d.kljuc, ime: p.ime || d.ime, naslov: p.naslov || '', drzava, id: drzava === 'SI' ? p.id || '' : stevilka(d.datum, p.id),
      vir: d.drzava || p.drzava || '', vrsta: d.sklad ? '4' : '1', bruto: d.bruto, tuji: Math.max(0, d.tuji),
    };
    return { ...v, manjka: [!v.ime && 'naziv', !v.naslov && 'naslov', !v.drzava && 'država', v.drzava === 'SI' && !v.id && 'davčna številka'].filter(Boolean) };
  });
}

export function divXml({ leto, vrstice, zavezanec }) {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<Envelope xmlns="${SHEME}/Doh_Div_3.xsd" xmlns:edp="${SHEME}/EDP-Common-1.xsd">`,
    `<edp:Header><edp:taxpayer>${el('edp:taxNumber', zavezanec.davcna)}<edp:taxpayerType>FO</edp:taxpayerType></edp:taxpayer><edp:Workflow><edp:DocumentWorkflowID>O</edp:DocumentWorkflowID><edp:DocumentWorkflowName/></edp:Workflow><edp:domain>edavki.durs.si</edp:domain></edp:Header>`,
    '<edp:AttachmentList/><edp:Signatures/><body>',
    `<Doh_Div><Period>${leto}</Period>${neobvezno('EmailAddress', zavezanec.eposta)}${neobvezno('PhoneNumber', zavezanec.telefon)}<ResidentCountry>SI</ResidentCountry><IsResident>true</IsResident><SelfReport>false</SelfReport><WfTypeU>false</WfTypeU></Doh_Div>`,
    // Pri slovenskem izplačevalcu navodilo zahteva davčno številko in prazen tuji davek.
    ...vrstice.map((v) => `<Dividend>${el('Date', v.datum)}${v.drzava === 'SI' ? el('PayerTaxNumber', v.id) : el('PayerIdentificationNumber', v.id)}${el('PayerName', v.ime)}${el('PayerAddress', v.naslov)}${el('PayerCountry', v.drzava)}${el('Type', v.vrsta)}${el('Value', znesek(v.bruto))}${v.drzava === 'SI' ? '' : el('ForeignTax', znesek(v.tuji))}${el('SourceCountry', v.vir)}</Dividend>`),
    '</body></Envelope>',
  ].join('\n') + '\n';
}
