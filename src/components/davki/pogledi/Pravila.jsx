import { Card, PageHeader, SectionHeader } from '../../sledilnik/ui.jsx';

const V = {
  navodilo: ['FURS, navodilo za Doh-KDVP 2026', 'https://edavki.durs.si/OpenPortal/Dokumenti/doh_odm_kdvp_26.n.sl.pdf'],
  opis: ['FURS, opis dohodka iz kapitala', 'https://www.fu.gov.si/davki_in_druge_dajatve/podrocja/dohodnina/dohodnina_dohodek_iz_kapitala/'],
  c97: ['ZDoh-2, 97. člen', 'https://www.racunovodstvo.net/zakonodaja/zdoh/97-clen'],
  c132: ['ZDoh-2, 132. člen', 'https://www.racunovodstvo.net/zakonodaja/zdoh/132-clen'],
  navidezna: ['FURS, pravilo navidezne odsvojitve', 'https://www.fu.gov.si/fileadmin/Internet/Davki_in_druge_dajatve/Podrocja/Dohodnina/Dohodek_iz_kapitala/Opis/Dobicek_iz_kapitala_-_pravilo_navidezne_odsvojitve_kapitala.docx'],
  c137: ['ZDoh-2, 137. člen', 'https://www.racunovodstvo.net/zakonodaja/zdoh/137-clen'],
  shema: ['eDavki, shema Doh-KDVP', 'https://edavki.durs.si/Documents/Schemas/Doh_KDVP_9.xsd'],
  bsi: ['Banka Slovenije, tečajnica', 'https://www.bsi.si/_data/tecajnice/dtecbs-l.xml'],
};

const PRAVILA = [
  ['Vrstni red', 'Najprej se proda najstarejši nakup (FIFO). Isti ISIN se obravnava skupaj, ne glede na borznika ali borzo.', V.navodilo],
  ['Cena', 'Cena posla brez provizij. Namesto njih FURS prizna normirane stroške: 1 % nabavne in 1 % prodajne vrednosti, skupaj največ do višine dobička. Provizije so upoštevane samo v pregledu naložb.', V.c97],
  ['Tečaj', 'Uradni tečaj, ki ga objavlja Banka Slovenije, na dan nakupa, prodaje ali izplačila. Za dan brez objave velja zadnji prejšnji.', V.bsi],
  ['Stopnja', '25 % do 5 let imetništva, 20 % po dopolnjenih 5 letih, 15 % po 10 letih, po 15 letih davka ni. Leta štejejo od dneva nakupa do dneva prodaje, za vsak nakup posebej.', V.c132],
  ['Izgube', 'Zmanjšajo dobičke istega leta. V naslednje leto se ne prenesejo.', V.c97],
  ['Pravilo 30 dni', 'Izguba ne šteje za količino, ki je bila nadomeščena z nakupom istega papirja v 30 dneh pred prodajo ali po njej. Šteje tudi nakup družinskega člana ali družbe s tvojim vsaj 25 % deležem. Račun se ujema z vsemi 23 primeri iz razlage FURS.', V.navidezna],
  ['Delitev delnic', 'Količina in cena starih nakupov se preračunata, datum nakupa ostane.', null],
  ['Dividende', 'Stopnja je 25 %. Davek, plačan v tujini, se odšteje, če ga dokažeš, največ do višine iz mednarodne pogodbe. Izplačilo sklada ali ETF ima v obrazcu vrsto 4.', V.c137],
  ['Skladi in ETF', 'Za prodajo veljajo ista pravila in stopnje kot za delnice. V datoteki za Doh-KDVP dobijo oznako sklada, ki na davek ne vpliva. Vrsto papirja lahko popraviš v zavihku Podatki.', V.shema],
  ['Rok', 'Doh-KDVP in Doh-Div se oddata do 28. februarja za preteklo leto. Če je to sobota ali nedelja, je rok prvi delavnik.', V.opis],
];

const NI_ZRAVEN = [
  'Opcije, terminske pogodbe, CFD in drugi izvedeni instrumenti (obrazec D-IFI). Pri ETC in ETN preveri, ali sodijo tja.',
  'Obresti, tudi od obveznic in zakladnih menic (obrazec Doh-Obr). Prodaja obveznic se v Doh-KDVP ne napove.',
  'Kratke prodaje, oddelitve in združitve družb. Kontrole nanje opozorijo, vpišeš jih ročno.',
  'Prodaje po 15 letih imetništva, ker niso obdavčene in jih v obrazcu ni.',
  'Računi INR. Zanje veljajo posebna pravila, papir, prenesen z njega, pa vpišeš kot nakup z načinom K.',
];

export default function Pravila() {
  return (
    <>
      <PageHeader title="Pravila izračuna" subtitle="Stanje pravil december 2026. Izračun je informativen, znesek davka določi FURS z odločbo." />
      <Card>
        <dl className="dv-pravila">
          {PRAVILA.map(([ime, opis, vir]) => (
            <div key={ime}>
              <dt>{ime}</dt>
              <dd>{opis}{vir && <> <a className="sl-link" href={vir[1]} target="_blank" rel="noreferrer">{vir[0]}</a></>}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card>
        <SectionHeader title="Česa ni zraven" />
        <ul className="dv-tocke dv-tocke--prve">{NI_ZRAVEN.map((x) => <li key={x}>{x}</li>)}</ul>
      </Card>
      <Card>
        <SectionHeader title="Zasebnost" />
        <p className="dv-besedilo">Izpiski se berejo v brskalniku. Stran jih ne pošlje nikamor in ji brskalnik povezave z drugimi strežniki za podatke tudi prepove. Iz izpiska se shranijo posli, dividende, papirji, stanje in zadnje štiri številke računa. Ime, naslov in cela številka računa se ne shranijo. Če želiš, jih lahko pred uvozom izbrišeš že iz datoteke, postopek je v zavihku Podatki.</p>
      </Card>
    </>
  );
}
