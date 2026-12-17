// Vpogledi: deset korakov do urejenih financ (avtor, 17. 12. 2026, besedilo je avtorjevo). V vsebini je niz
// odstavek, polje pa seznam točk; pogled je stran aplikacije, ki jo gumb pri koraku odpre, kjer aplikacija pomaga.

export const NASVETI = [
  {
    naslov: 'Najprej 30 dni samo opazuj',
    vsebina: ['Zapiši vsak strošek, tudi kavo. Ne obsojaj se, samo zbiraj podatke. Brez tega je vsak proračun ugibanje.'],
    naredi: 'vnesi današnje stroške.',
  },
  {
    naslov: 'Začni s pravilom 50/30/20',
    vsebina: [
      '50 % za potrebe (najemnina, hrana, prevoz), 30 % za želje, 20 % za varčevanje in dolgove.',
      'Če je najemnina visoka, je 50 % nerealno. Začni z 10 % varčevanja, ker je rednost pomembnejša od odstotka.',
    ],
    naredi: 'razdeli zadnjo plačo v te tri skupine.',
    pogled: 'proracun', gumb: 'Odpri Proračun',
  },
  {
    naslov: 'Najprej plačaj sebi',
    vsebina: ['Varčuj na dan plače, ne s tistim, kar ostane konec meseca (ponavadi ne ostane nič).'],
    naredi: 'nastavi trajni nalog za dan po plači.',
    pogled: 'ponavljajoce', gumb: 'Odpri Redne stroške',
  },
  {
    naslov: 'Zgradi sklad za nujne primere',
    vsebina: ['Prvi cilj je 1.000 €, končni pa 3 do 6 mesečnih stroškov (ne plače). Imej ga na ločenem računu, do katerega hitro prideš, in ga ne vlagaj.'],
    naredi: 'odpri ločen varčevalni račun.',
  },
  {
    naslov: 'Najprej odplačaj drag dolg',
    vsebina: [
      'Limit, kreditna kartica, obročni nakupi. Izberi eno od dveh metod:',
      [
        'Plaz: najprej dolg z najvišjo obrestno mero (najceneje)',
        'Snežna kepa: najprej najmanjši dolg (hitre zmage, več motivacije)',
      ],
    ],
    naredi: 'zapiši vse dolgove z zneskom in obrestno mero.',
  },
  {
    naslov: 'Počisti naročnine',
    vsebina: ['Preglej zadnja dva bančna izpiska in označi vse, kar se ponavlja. Če česa nisi uporabil v zadnjih 30 dneh, to odpovej.'],
    naredi: 'odpovej vsaj eno naročnino.',
    pogled: 'ponavljajoce', gumb: 'Odpri Redne stroške',
  },
  {
    naslov: 'Pravilo 48 ur',
    vsebina: ['Pri nenačrtovanem nakupu nad 50 € počakaj dva dni in ga medtem daj na seznam želja. Pogosto želja mine sama.'],
    naredi: 'ustvari svoj seznam želja.',
    pogled: 'zelje', gumb: 'Odpri Seznam želja',
  },
  {
    naslov: 'Daj denarju nalogo',
    vsebina: ['Cilj potrebuje znesek in datum. Primer: »Počitnice, 1.200 € do julija« pomeni približno 171 € na mesec. Nejasen cilj (»več varčevati«) ne deluje.'],
    naredi: 'zapiši en cilj z zneskom in datumom.',
    pogled: 'cilji', gumb: 'Odpri Cilje',
  },
  {
    naslov: 'Tedenski pregled v 10 minutah',
    vsebina: ['Vsako nedeljo preveri stroške, jih razvrsti, primerjaj s planom in naredi en majhen popravek. Redni kratki pregledi so boljši od velikega mesečnega pospravljanja.'],
    naredi: 'v koledar dodaj ponavljajoč nedeljski opomnik.',
    pogled: 'analiza', gumb: 'Odpri Analizo',
  },
  {
    naslov: 'Vlagaj šele, ko so temelji postavljeni',
    vsebina: [
      'Vlaganje je zadnji korak, ne prvi. Preden začneš, preveri tri stvari:',
      [
        'imaš sklad za nujne primere,',
        'nimaš dragega dolga,',
        'vlagaš le denar, ki ga vsaj 5 let ne boš potreboval.',
      ],
      'Ko to drži, se drži nekaj osnovnih načel:',
      [
        'Razpršenost: ne stavi vsega na eno podjetje ali en trend.',
        'Nizki stroški: provizije dolgoročno pojedo velik del donosa.',
        'Rednost: manjši mesečni znesek je boljši od čakanja na »pravi trenutek«.',
        'Najprej razumi: ne vlagaj v nekaj, česar ne znaš razložiti v dveh stavkih.',
      ],
    ],
    naredi: 'ne kupuj še ničesar. Najprej si zapiši, za kaj vlagaš in koliko časa denarja ne boš potreboval.',
  },
];

export const OPOMBA = 'Izobraževalna vsebina, ne osebni finančni nasvet.';
