import type { Osnovica, Rezija, StavkaCjenika, TarifniModel } from './types';

/**
 * Predlošci cjenika za nove korisnike.
 *
 * Struja: cijene su iste za cijelu Hrvatsku (opskrba HEP Elektra u univerzalnoj usluzi,
 * mrežarina HEP ODS/HOPS, naknada za OIE). Kad se cijene promijene, dodaj novi predložak
 * s novim `vrijediOd` (stari ostaju za povijest) ili ažuriraj postojeći.
 * Izvori: hep.hr/elektra/kucanstvo/tarifne-stavke-cijene/1547 (opskrba, od 1.11.2025.)
 * i hep.hr/ods/korisnici/kucanstvo/tarifne-stavke-cijene/160 (mreža, od 1.1.2026.).
 * Iznad praga (3000 kWh u polugodištu): energija +35 %.
 *
 * Voda i smeće ovise o gradu i komunalnom poduzeću; predložak je primjer koji
 * korisnik prilagodi cijenama sa svog računa.
 */
export interface Predlozak {
  id: string;
  naziv: string;
  vrsta: Rezija['vrsta'];
  tarifniModel?: TarifniModel;
  vrijediOd: string;
  stavke: { stavka: string; osnovica: Osnovica; cijena: number; cijenaIznadPraga?: number; uPdv: boolean; zaokruzi: boolean }[];
}

const PRAG = 1.35;
const iznad = (c: number) => Math.round(c * PRAG * 1e6) / 1e6;
const PDV = { stavka: 'PDV', osnovica: 'pdv' as const, cijena: 0.13, uPdv: false, zaokruzi: false };
const s = (stavka: string, osnovica: Osnovica, cijena: number, cijenaIznadPraga?: number) => ({ stavka, osnovica, cijena, cijenaIznadPraga, uPdv: true, zaokruzi: true });

export const PREDLOSCI: Predlozak[] = [
  {
    id: 'struja-bijeli',
    naziv: 'HEP – Bijeli (dvotarifni VT/NT)',
    vrsta: 'struja',
    tarifniModel: 'bijeli',
    vrijediOd: '2026-01',
    stavke: [
      s('Električna energija VT', 'vt', 0.097189, iznad(0.097189)),
      s('Distribucija VT', 'vt', 0.044446),
      s('Prijenos VT', 'vt', 0.021256),
      s('Naknada za OIE VT', 'vt', 0.013239),
      s('Električna energija NT', 'nt', 0.047688, iznad(0.047688)),
      s('Distribucija NT', 'nt', 0.020514),
      s('Prijenos NT', 'nt', 0.008175),
      s('Naknada za OIE NT', 'nt', 0.013239),
      s('Mjerna usluga', 'fiksno', 1.983),
      s('Opskrbna naknada', 'fiksno', 0.982),
      PDV,
    ],
  },
  {
    id: 'struja-plavi',
    naziv: 'HEP – Plavi (jednotarifni)',
    vrsta: 'struja',
    tarifniModel: 'plavi',
    vrijediOd: '2026-01',
    stavke: [
      s('Električna energija', 'vt', 0.091324, iznad(0.091324)),
      s('Distribucija', 'vt', 0.037608),
      s('Prijenos', 'vt', 0.014716),
      s('Naknada za OIE', 'vt', 0.013239),
      s('Mjerna usluga', 'fiksno', 1.983),
      s('Opskrbna naknada', 'fiksno', 0.982),
      PDV,
    ],
  },
  {
    id: 'voda',
    naziv: 'Voda – primjer (prilagodi cijene sa svog računa)',
    vrsta: 'voda',
    vrijediOd: '2024-07',
    stavke: [
      { stavka: 'Fiksni dio', osnovica: 'fiksno', cijena: 1.45, uPdv: true, zaokruzi: false },
      { stavka: 'Isporuka vode', osnovica: 'kolicina', cijena: 0.56009, uPdv: true, zaokruzi: false },
      { stavka: 'Odvodnja', osnovica: 'kolicina', cijena: 0.3703, uPdv: true, zaokruzi: false },
      { stavka: 'Pročišćavanje', osnovica: 'kolicina', cijena: 0.33977, uPdv: true, zaokruzi: false },
      { stavka: 'Naknada za zaštitu voda', osnovica: 'kolicina', cijena: 0.026, uPdv: false, zaokruzi: false },
      { stavka: 'Naknada za korištenje voda', osnovica: 'kolicina', cijena: 0.3, uPdv: false, zaokruzi: false },
      { stavka: 'Naknada za razvoj', osnovica: 'kolicina', cijena: 0.26545, uPdv: false, zaokruzi: false },
      PDV,
    ],
  },
  {
    id: 'smece',
    naziv: 'Smeće – primjer (prilagodi cijene sa svog računa)',
    vrsta: 'smece',
    vrijediOd: '2026-09',
    stavke: [
      { stavka: 'Fiksni dio', osnovica: 'fiksno', cijena: 7.04, uPdv: true, zaokruzi: false },
      { stavka: 'Odvoz', osnovica: 'kolicina', cijena: 4.25, uPdv: true, zaokruzi: false },
      PDV,
    ],
  },
];

export const predlosciZa = (vrsta: Rezija['vrsta']) => PREDLOSCI.filter((p) => p.vrsta === vrsta);

/** Stavke predloška kao cjenik režije od zadanog mjeseca. */
export const cjenikIzPredloska = (p: Predlozak, rezijaId: string, vrijediOd: string, noviId: () => string): StavkaCjenika[] =>
  p.stavke.map((x) => ({ ...x, id: noviId(), rezijaId, vrijediOd }));

/** Struja s dvotarifnim brojilom (VT i NT); Plavi model ima jedno stanje. */
export const dvotarifno = (r: Pick<Rezija, 'vrsta' | 'tarifniModel'>) => r.vrsta === 'struja' && r.tarifniModel !== 'plavi';
