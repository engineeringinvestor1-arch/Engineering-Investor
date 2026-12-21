// Vpogledi: deset korakov do urejenih financ (avtor, 17. 12. 2026, besedilo je avtorjevo). V vsebini je niz
// odstavek, polje pa seznam točk; pogled je stran aplikacije, ki jo gumb pri koraku odpre, kjer aplikacija pomaga.
// Angleška različica (NASVETI_EN, 21. 12. 2026) ima enako zgradbo; nasveti() vrne seznam v izbranem jeziku.
import { trenutniJezik, zaPrevod } from './jezik.js';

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

export const NASVETI_EN = [
  {
    naslov: 'First, just observe for 30 days',
    vsebina: ['Write down every expense, even a coffee. Don’t judge yourself, just collect the data. Without it, every budget is guesswork.'],
    naredi: 'enter today’s expenses.',
  },
  {
    naslov: 'Start with the 50/30/20 rule',
    vsebina: [
      '50% for needs (rent, food, transport), 30% for wants, 20% for savings and debt.',
      'If your rent is high, 50% is unrealistic. Start by saving 10%, because consistency matters more than the percentage.',
    ],
    naredi: 'split your last salary into these three groups.',
    pogled: 'proracun', gumb: 'Open Budget',
  },
  {
    naslov: 'Pay yourself first',
    vsebina: ['Save on payday, not from whatever is left at the end of the month (usually nothing is).'],
    naredi: 'set up a standing order for the day after payday.',
    pogled: 'ponavljajoce', gumb: 'Open Recurring',
  },
  {
    naslov: 'Build an emergency fund',
    vsebina: ['The first goal is €1,000, the final one 3 to 6 months of expenses (not salary). Keep it in a separate account you can reach quickly, and don’t invest it.'],
    naredi: 'open a separate savings account.',
  },
  {
    naslov: 'Pay off expensive debt first',
    vsebina: [
      'Overdraft, credit card, instalment purchases. Choose one of two methods:',
      [
        'Avalanche: the debt with the highest interest rate first (cheapest)',
        'Snowball: the smallest debt first (quick wins, more motivation)',
      ],
    ],
    naredi: 'write down all your debts with the amount and interest rate.',
  },
  {
    naslov: 'Clean up your subscriptions',
    vsebina: ['Go through your last two bank statements and mark everything that repeats. If you haven’t used something in the last 30 days, cancel it.'],
    naredi: 'cancel at least one subscription.',
    pogled: 'ponavljajoce', gumb: 'Open Recurring',
  },
  {
    naslov: 'The 48-hour rule',
    vsebina: ['For an unplanned purchase over €50, wait two days and put it on your wishlist in the meantime. Often the urge passes by itself.'],
    naredi: 'create your own wishlist.',
    pogled: 'zelje', gumb: 'Open Wishlist',
  },
  {
    naslov: 'Give your money a job',
    vsebina: ['A goal needs an amount and a date. Example: “Holiday, €1,200 by July” means about €171 a month. A vague goal (“save more”) doesn’t work.'],
    naredi: 'write down one goal with an amount and a date.',
    pogled: 'cilji', gumb: 'Open Goals',
  },
  {
    naslov: 'A 10-minute weekly review',
    vsebina: ['Every Sunday, check your expenses, sort them, compare them with your plan and make one small adjustment. Short regular reviews beat a big monthly clean-up.'],
    naredi: 'add a recurring Sunday reminder to your calendar.',
    pogled: 'analiza', gumb: 'Open Analysis',
  },
  {
    naslov: 'Invest once the foundations are laid',
    vsebina: [
      'Investing is the last step, not the first. Before you start, check three things:',
      [
        'you have an emergency fund,',
        'you have no expensive debt,',
        'you only invest money you won’t need for at least 5 years.',
      ],
      'Once that holds, stick to a few basic principles:',
      [
        'Diversification: don’t bet everything on one company or one trend.',
        'Low costs: over the long run, fees eat a large part of the return.',
        'Consistency: a smaller monthly amount beats waiting for “the right moment”.',
        'Understand first: don’t invest in anything you can’t explain in two sentences.',
      ],
    ],
    naredi: 'don’t buy anything yet. First write down what you are investing for and how long you won’t need the money.',
  },
];

export const nasveti = () => (trenutniJezik() === 'en' ? NASVETI_EN : NASVETI);

export const OPOMBA = zaPrevod('Izobraževalna vsebina, ne osebni finančni nasvet.');
