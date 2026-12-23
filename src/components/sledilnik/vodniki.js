// Vodniki: kako v aplikaciji narediti zahtevnejše stvari (avtor, 23. 12. 2026: "naredi tutoriale v slovenščini ki
// bodo pomagali pri zahtevnejših nalogah v aplikaciji", nato "zaenkrat naredi samo najpomembnejše v slovenskem
// jeziku"). Vpogledi svetujejo o denarju, vodniki učijo uporabljati aplikacijo.
//
// Samo v slovenščini: v angleški aplikaciji strani in povezav nanje ni (vodnikiNaVoljo). Besedila zato niso v T().
// Pravilo za pisanje: v <b> je samo napis, ki v aplikaciji res obstaja (gumb, polje, stran). Preizkus vodniki.test.js
// tak napis poišče med besedili aplikacije in se ustavi, če ga nekdo preimenuje, vodnik pa ne.
//
// slika: pomanjšan zaslon iz pravih gradnikov aplikacije (VodnikSlika.jsx), seznam kosov { vrsta, ... };
// tu: true obkroži mesto, kamor pritisneš. Zneski na slikah so izmišljeni.
import { trenutniJezik } from './jezik.js';

export const vodnikiNaVoljo = () => trenutniJezik() === 'sl';
export const vodnik = (id) => VODNIKI.find((v) => v.id === id) ?? null;

// Napisi, ki so v vseh vodnikih enaki.
export const NAPISI = {
  podnaslov: 'Kako v aplikaciji narediti zahtevnejše stvari',
  zakaj: 'Zakaj',
  kdaj: 'Kdaj to rabiš',
  napaka: 'Najpogostejša napaka',
  dobro: 'Dobro je vedeti',
  sorodni: 'Povezan vodnik',
  telefon: 'Koraki so napisani za telefon. Na računalniku so vse strani v meniju na levi.',
  zapri: 'Zapri',
};

export const VODNIKI = [
  {
    id: 'kopija',
    naslov: 'Varnostna kopija',
    opis: 'Zakaj, kdaj in kako shraniš datoteko .json ter kako jo uvoziš',
    ikona: 'scit',
    zakaj: 'Vnosi so shranjeni samo na tem telefonu, nikjer drugje. Če se telefon izgubi ali pokvari, jih brez varnostne kopije ni mogoče vrniti.',
    kdaj: [
      'enkrat na teden (po sedmih dneh te aplikacija sama opomni),',
      'pred menjavo telefona ali brskalnika,',
      'preden pobrišeš podatke brskalnika, odstraniš aplikacijo ali izbereš <b>Ponastavi vse</b>.',
    ],
    deli: [
      {
        naslov: 'Shrani kopijo',
        koraki: [
          {
            besedilo: 'Spodaj desno odpri <b>Več</b> in na dnu pritisni <b>Shrani kopijo</b>.',
            slika: [
              { vrsta: 'vrstice', vrstice: [{ znak: 'nastavitve', naslov: 'Nastavitve', puscica: true }] },
              { vrsta: 'noga', besedilo: 'Podatki so samo na tej napravi.', gumb: 'Shrani kopijo', tu: true },
            ],
          },
          {
            besedilo: 'Izberi <b>Varnostna kopija</b> s končnico .json.',
            opomba: 'Excel je samo za pregled in tiskanje. Nazaj v aplikacijo ga ni mogoče uvoziti.',
            slika: [
              {
                vrsta: 'vrstice',
                vrstice: [
                  { znak: 'tabela', naslov: 'Excel', pod: 'Preglednica za ogled in tiskanje', oznaka: '.xlsx' },
                  { znak: 'scit', naslov: 'Varnostna kopija', pod: 'Za obnovo na tem ali novem telefonu', oznaka: '.json', tu: true },
                ],
              },
            ],
          },
          {
            besedilo: 'Telefon shrani datoteko z današnjim datumom v imenu, običajno v mapo s prenosi. Kopiraj jo še nekam izven telefona: na računalnik, v svoj oblak ali v e-pošto sebi.',
            opomba: 'Datoteka ni zaščitena z geslom. Kdor jo odpre, vidi vse tvoje vnose, zato je ne pošiljaj drugim.',
            slika: [
              {
                vrsta: 'pot',
                postaje: [
                  { znak: 'telefon', ime: 'Telefon' },
                  { znak: 'datoteka', ime: 'sledilnik-2026-12-23.json' },
                  { znak: 'prenosnik', ime: 'Računalnik ali oblak' },
                ],
              },
            ],
          },
        ],
      },
      {
        naslov: 'Uvozi kopijo',
        uvod: 'Uvoz zamenja vse, kar je v aplikaciji. Vnosov iz kopije ne doda k obstoječim. Če je na primer kopija s 15. 12., poznejših vnosov po uvozu ni več:',
        slika: [
          {
            vrsta: 'primerjava',
            stolpca: [
              { naslov: 'Pred uvozom', vrstice: [['Do 15. 12.', 'so'], ['Po 15. 12.', 'so']] },
              { naslov: 'Po uvozu', vrstice: [['Do 15. 12.', 'so'], ['Po 15. 12.', 'ni jih več', 'slabo']] },
            ],
          },
        ],
        koraki: [
          {
            besedilo: 'Če je v aplikaciji kar koli, kar želiš obdržati, najprej shrani še trenutno stanje kot novo kopijo. Tako se lahko vrneš.',
          },
          {
            besedilo: 'Odpri <b>Več</b>, nato <b>Nastavitve</b>, in v kartici <b>Podatki</b> pritisni <b>Uvozi varnostno kopijo</b>. Izberi datoteko .json.',
            slika: [
              { vrsta: 'gumbi', gumbi: [{ ime: 'Shrani kopijo ali Excel', videz: 'primary' }, { ime: 'Uvozi varnostno kopijo', videz: 'secondary', tu: true }] },
            ],
          },
          {
            besedilo: 'Aplikacija vpraša, ali res prepiše vse trenutne podatke. Potrdi in preveri, ali so vnosi in stanja računov pravi.',
            opomba: 'Redni stroški, ki so zapadli po datumu kopije, se po uvozu vpišejo sami. Druge novejše vnose vpiši znova.',
          },
        ],
      },
    ],
    napaka: 'Kopija ostane samo na telefonu. Če se telefon izgubi, je izgubljena tudi kopija.',
    dobro: ['V kopiji so vnosi, računi, kategorije, proračun, cilji, redni stroški, seznam želja in slike računov. Teme, jezika in gesla v njej ni: temo in jezik znova izbereš v Nastavitvah, geslo pa vpišeš ob prvem odprtju.'],
    sorodni: ['selitev'],
    akcija: { cilj: 'kopija', gumb: 'Shrani kopijo zdaj' },
  },

  {
    id: 'selitev',
    naslov: 'Nov telefon ali drug brskalnik',
    opis: 'Kako vse vnose preneseš drugam in nič ne izgubiš',
    ikona: 'telefon',
    zakaj: 'Podatki se med napravami ne usklajujejo. Tudi dva brskalnika na istem telefonu imata vsak svoje. Vnose preneseš z varnostno kopijo.',
    kdaj: [
      'ob menjavi telefona,',
      'ko želiš aplikacijo uporabljati v drugem brskalniku,',
      'pred ponastavitvijo telefona na tovarniške nastavitve.',
    ],
    deli: [
      {
        naslov: 'Na starem telefonu',
        koraki: [
          { besedilo: 'Odpri <b>Več</b>, pritisni <b>Shrani kopijo</b> in izberi <b>Varnostna kopija</b>.' },
          {
            besedilo: 'Odpri <b>Nastavitve</b>, pod <b>Podatki</b> poglej, koliko je transakcij, in si število zapiši. Na koncu z njim preveriš, ali je preneseno vse.',
            slika: [{ vrsta: 'stevci', stevci: [['Računi', '3'], ['Kategorije', '16'], ['Transakcije', '412', true], ['Cilji', '2']] }],
          },
          { besedilo: 'Datoteko .json pošlji na novi telefon, na primer prek svojega oblaka ali e-pošte.' },
        ],
      },
      {
        naslov: 'Na novem telefonu',
        koraki: [
          {
            besedilo: 'V brskalniku odpri engineering-investor.com/aplikacija/ in v meniju brskalnika izberi namestitev ali dodajanje na domači zaslon. Nato aplikacijo odpri z njeno ikono in vpiši geslo, ki ga že uporabljaš.',
            opomba: 'Na iPhonu kopijo uvozi šele v aplikaciji, odprti z ikono. Podatki v Safariju so ločeni od njenih.',
          },
          {
            besedilo: 'Nova aplikacija je najprej v angleščini. Odpri <b>More</b>, nato <b>Settings</b>, in pod <b>Language</b> izberi Slovenščina.',
            slika: [{ vrsta: 'izbira', napis: 'Language', moznosti: ['Slovenščina', 'English'], izbrana: 1, tu: 0 }],
          },
          {
            besedilo: 'Na isti strani pod <b>Podatki</b> pritisni <b>Uvozi varnostno kopijo</b>, izberi datoteko .json in potrdi.',
            slika: [{ vrsta: 'gumbi', gumbi: [{ ime: 'Uvozi varnostno kopijo', videz: 'secondary', tu: true }] }],
          },
          {
            besedilo: 'Primerjaj število transakcij z zapisanim in preglej stanja računov. Šele ko se vse ujema, pobriši podatke na starem telefonu.',
            opomba: 'Število je lahko malo višje, če se je medtem vpisal kakšen redni strošek.',
          },
        ],
      },
    ],
    napaka: 'Vpisovanje na obeh telefonih. Vnosi se ne združijo, uvoz ene kopije pa prepiše drugo. Po selitvi vpisuj samo na novem.',
    sorodni: ['kopija'],
    akcija: { cilj: 'kopija', gumb: 'Shrani kopijo zdaj' },
  },

  {
    id: 'prenos',
    naslov: 'Prenos ni strošek',
    opis: 'Bankomat, varčevanje in kreditna kartica brez dvojnega štetja',
    ikona: 'prenos',
    zakaj: 'Denar, ki ga premakneš med svojimi računi, ni porabljen, samo drugje je. Če premik vpišeš kot odhodek, se poraba šteje dvakrat: ob premiku in še ob nakupu.',
    slika: [
      {
        vrsta: 'primerjava',
        stolpca: [
          { naslov: 'Narobe', ton: 'slabo', vrstice: [['Dvig kot odhodek', '50 €'], ['Kosilo (gotovina)', '12 €']], skupaj: ['Poraba', '62 €'] },
          { naslov: 'Prav', ton: 'dobro', vrstice: [['Dvig kot prenos', '↔ 50 €'], ['Kosilo (gotovina)', '12 €']], skupaj: ['Poraba', '12 €'] },
        ],
      },
    ],
    kdaj: [
      'dvig na bankomatu: z računa na banki v gotovino,',
      'nakazilo na varčevalni račun ali na naložbenega, če ga v aplikaciji vodiš med računi,',
      'poravnava kreditne kartice, če jo v aplikaciji vodiš kot svoj račun.',
    ],
    deli: [
      {
        naslov: 'Vpiši prenos',
        koraki: [
          {
            besedilo: 'Odpri <b>Transakcije</b> in pritisni <b>Podroben vnos ali prenos</b>. Pod gumbom + prenosa ni.',
            slika: [{ vrsta: 'gumbi', gumbi: [{ ime: 'Podroben vnos ali prenos', videz: 'secondary', tu: true }] }],
          },
          {
            besedilo: 'Na vrhu izberi <b>Prenos</b>.',
            slika: [{ vrsta: 'izbira', moznosti: ['Odhodek', 'Prihodek', 'Prenos'], izbrana: 2, tu: 2 }],
          },
          {
            besedilo: 'Vpiši znesek, nato izberi <b>Iz računa</b> in <b>Na račun</b>.',
            opomba: 'Če ciljnega računa še nimaš, ga prej dodaj na strani <b>Računi</b>.',
            slika: [{ vrsta: 'polja', polja: [['Iz računa', 'TRR', true], ['Na račun', 'Gotovina', true]] }],
          },
          {
            besedilo: 'Pritisni <b>Shrani</b>. Na enem računu je denarja manj, na drugem več, poraba pa ostane enaka.',
            slika: [
              { vrsta: 'vrstice', vrstice: [{ znak: 'prenos', naslov: 'Prenos', pod: 'Prenos · TRR → Gotovina', desno: '↔ 50,00 €' }] },
            ],
          },
          { besedilo: 'Ko plačaš z gotovino, nakup vpiši kot navaden odhodek in za račun izberi Gotovina.' },
        ],
      },
      {
        naslov: 'Kreditna kartica: izberi eno pot',
        tocke: [
          'Kartica kot svoj račun: na strani <b>Računi</b> dodaj račun vrste <b>Kreditna kartica</b>. Nakupe vpisuj na kartico, mesečno poravnavo pa kot prenos z računa na banki na kartico.',
          'Brez računa za kartico: nakupe vpisuj kar na račun na banki, mesečne poravnave pa ne vpiši.',
        ],
      },
      {
        naslov: 'Če je že vpisano kot odhodek',
        tocke: ['Vnos odpri na strani <b>Transakcije</b>, namesto <b>Odhodek</b> izberi <b>Prenos</b>, določi <b>Na račun</b> in shrani. Poraba se takoj popravi.'],
      },
    ],
    napaka: 'Nakupi s kartico in še njena mesečna poravnava, oboje kot odhodek. Kartična poraba je tako šteta dvakrat.',
    akcija: { cilj: 'transakcije', gumb: 'Odpri Transakcije' },
  },

  {
    id: 'uskladitev',
    naslov: 'Stanje se ne ujema z banko',
    opis: 'Kako razliko popraviš in kaj to naredi s porabo',
    ikona: 'tehtnica',
    zakaj: 'Manjša razlika je običajna: pozabljen nakup, zaokrožen znesek ali strošek banke. Popraviš jo brez brisanja vnosov.',
    kdaj: [
      'ko račun v aplikaciji kaže drugače kot banka,',
      'enkrat na mesec, da se razlike ne naberejo.',
    ],
    deli: [
      {
        naslov: 'Najprej preveri',
        tocke: [
          'Ali banka kakšnega plačila s kartico še ni knjižila?',
          'Ali manjka prenos ali pa je vpisan kot odhodek?',
          'Ali je kakšen nakup vpisan dvakrat?',
        ],
      },
      {
        naslov: 'Popravi razliko',
        koraki: [
          { besedilo: 'Odpri <b>Več</b>, nato <b>Računi</b>, in izberi račun, ki se ne ujema.' },
          {
            besedilo: 'V polje <b>Trenutno stanje (€)</b> vpiši znesek, ki ga kaže banka.',
            opomba: 'Pri kreditni kartici in posojilu se polje imenuje <b>Trenutni dolg (€)</b>. Dolg vpiši brez minusa.',
            slika: [{ vrsta: 'polja', polja: [['Trenutno stanje (€)', '1237,50', true]] }],
          },
          {
            besedilo: 'Aplikacija pokaže razliko. Izberi, kaj naj z njo naredi. Običajno je prava <b>Kot uskladitev</b>, ki je že izbrana.',
            slika: [{ vrsta: 'izbira', napis: 'Razlika −12,50 € glede na aplikacijo', moznosti: ['Kot uskladitev', 'Kot začetno stanje'], izbrana: 0, tu: 0 }],
          },
          { besedilo: 'Pritisni <b>Shrani</b>. Stanje je zdaj enako kot na banki.' },
        ],
      },
      {
        naslov: 'Katero možnost izbrati',
        slika: [
          {
            vrsta: 'primerjava',
            stolpca: [
              { naslov: 'Kot uskladitev', vrstice: [['Nov vnos', '−12,50 €'], ['Poraba', '+12,50 €']] },
              { naslov: 'Kot začetno stanje', vrstice: [['Nov vnos', 'brez'], ['Poraba', 'enaka']] },
            ],
          },
        ],
        tocke: [
          '<b>Kot uskladitev</b>: denar je res odšel ali prišel, samo vpisan ni. Razlika postane vnos v kategoriji Uskladitev z današnjim datumom: manjko je odhodek, presežek prihodek.',
          '<b>Kot začetno stanje</b>: napačen je bil že znesek, s katerim je bil račun dodan. Popravi se samo stanje.',
        ],
      },
    ],
    napaka: 'Vsaka razlika kot začetno stanje. Številka se sicer ujema, pozabljena poraba pa ni nikjer zapisana.',
    dobro: [
      'Če se pozneje spomniš, za kaj je šlo, odpri vnos Uskladitev na strani Transakcije in mu določi pravo kategorijo.',
      'Napačno uskladitev razveljaviš tako, da njen vnos izbrišeš.',
    ],
    sorodni: ['prenos'],
    akcija: { cilj: 'racuni', gumb: 'Odpri Račune' },
  },

  {
    id: 'redni',
    naslov: 'Redni stroški, ki se vpišejo sami',
    opis: 'Datum začetka, pavza, preskok in opomnik za prenos',
    ikona: 'ponavljanje',
    zakaj: 'Najemnino, naročnino ali plačo nastaviš enkrat, potem jo aplikacija vpisuje sama. Samo zapisuje: plačila na banki ne naredi.',
    kdaj: [
      'ko se znesek ponavlja vsak teden, mesec ali leto,',
      'ko se ponavlja, a ni vedno enak (na primer elektrika): vpiši približen znesek in ga po vpisu popravi na strani <b>Transakcije</b>.',
    ],
    deli: [
      {
        naslov: 'Nastavi pravilo',
        koraki: [
          {
            besedilo: 'Odpri <b>Več</b>, nato <b>Redni stroški</b>, in pritisni <b>Novo pravilo</b>.',
            slika: [{ vrsta: 'gumbi', gumbi: [{ ime: 'Novo pravilo', videz: 'primary', tu: true }] }],
          },
          { besedilo: 'Vpiši ime in znesek, izberi <b>Kako pogosto</b>, račun in kategorijo.' },
          {
            besedilo: 'V <b>Naslednji vpis</b> izberi dan prvega vpisa. Pri datumu v preteklosti se vpišejo tudi vsi zamujeni do danes, največ za leto nazaj.',
            opomba: 'Če so pretekli meseci že vpisani ročno, izberi prvi prihodnji datum, sicer bodo vpisani dvakrat.',
            slika: [{ vrsta: 'polja', polja: [['Kako pogosto', 'Mesečno'], ['Naslednji vpis', '5. 1. 2027', true]] }],
          },
          {
            besedilo: 'Pritisni <b>Shrani</b>. Na izbrani dan ali ob prvem odprtju po njem se strošek vpiše s pravim datumom, na vrhu zaslona pa se pokaže obvestilo.',
            slika: [{ vrsta: 'obvestilo', krepko: 'Redni stroški so vpisani sami (1):', besedilo: 'Najemnina 550,00 € (5. 1.)' }],
          },
        ],
      },
      {
        naslov: 'Ko se kaj spremeni',
        uvod: 'Odpri pravilo na strani <b>Redni stroški</b> in izberi:',
        tocke: [
          'Drug znesek: popravi ga v pravilu. Velja od naslednjega vpisa, stari vnosi ostanejo.',
          'Enkrat ne plačaš: <b>Preskoči naslednji vpis</b>.',
          'Nekaj časa ne plačuješ: odkljukaj <b>Aktivno (odkljukaj za pavzo)</b>. Ko kljukico vrneš, se vpisi med pavzo preskočijo, pravilo pa nadaljuje s prvim naslednjim datumom.',
          'Nikoli več: <b>Izbriši</b>. Že vpisane transakcije ostanejo.',
        ],
      },
      {
        naslov: 'Reden prenos na varčevanje',
        uvod: 'V pravilu za vrsto izberi <b>Prenos</b>, pod <b>Kako se vpiše</b> pa eno od možnosti:',
        tocke: [
          '<b>Opomni me, potrdim sam</b>: na dan prenosa te aplikacija ob odprtju spomni. Ko denar preneseš, pritisni <b>Preneseno</b>. Na zaklenjen telefon obvestila ne pošlje.',
          '<b>Vpiše se samo (trajni nalog na banki)</b>: izberi, ko denar že prenaša banka.',
        ],
        slika: [{ vrsta: 'gumbi', gumbi: [{ ime: 'Preneseno', videz: 'primary', tu: true }, { ime: 'Tokrat preskoči', videz: 'ghost' }], naslov: 'Čas za prenos: 100 €' }],
      },
    ],
    napaka: 'Najemnina, vpisana še ročno. Kar je v rednih stroških, se vpiše samo, zato je z ročnim vnosom šteta dvakrat.',
    sorodni: ['prenos'],
    akcija: { cilj: 'ponavljajoce', gumb: 'Odpri Redne stroške' },
  },
];
