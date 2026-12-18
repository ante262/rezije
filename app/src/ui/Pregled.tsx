import { useMemo, useState, type ReactNode } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
  filtrirajMjesec,
  imaPlatitelje,
  platiteljiStavke,
  poPlatiteljima,
  pregledMjeseca,
  premjestiReziju,
  prviMjesec,
  trenutniPrag,
  zadaniPlatitelj,
  type StavkaMjeseca,
  mjesecZaPlacanje,
  rokPlacanja,
} from '../domain/calc';
import { ZADANO_DANA_OBAVIJESTI } from '../domain/types';
import { broj, datumUMjesecu, danas, dodajDane, dodajMjesece, eur, mjesec, nazivMjeseca, rasponMjeseci, round2 } from '../domain/dates';
import type { Placanje } from '../domain/types';
import { useStanje } from '../state';
import { bojaGrupe, zamrzniBoje, grupe, Kartica, MjesecBirac, Oznaka, PlatiteljFilter } from './common';
import { MjesecniGraf, NEPLACENO } from './Grafovi';
import { OcitanjeForma } from './Brojilo';
import { PlacanjeForma } from './Placanja';
import { OdvozForma } from './Odvoz';
import { Podsjetnici } from './Podsjetnici';
import { Povlacenje, usePovlacenje } from './Poredak';
import type { Rezija } from '../domain/types';

const NAZIVI_OCITANJA: Record<string, string> = {
  struja: 'Očitanje struje',
  voda: 'Očitanje vode',
  plin: 'Očitanje plina',
};
const gumbOcitanja = (r: Rezija) => NAZIVI_OCITANJA[r.naziv.trim().toLowerCase()] ?? `Očitanje: ${r.naziv}`;
import type { Ruta } from '../App';

const RASPONI = [
  { id: 12, naziv: '12 mj.' },
  { id: 24, naziv: '2 god.' },
  { id: 60, naziv: '5 god.' },
] as const;
const UNAPRIJED = [
  { id: 6, naziv: '6 mj.' },
  { id: 12, naziv: '1 god.' },
  { id: 24, naziv: '2 god.' },
] as const;

export function Pregled(props: { idi: (r: Ruta) => void }) {
  const { podaci, izmijeni, sada, serije, platitelj, unaprijed, setUnaprijed } = useStanje();
  const platitelji = podaci.postavke.platitelji;
  const zadani = zadaniPlatitelj(podaci);
  const svi = useMemo(() => new Map<string, ReturnType<typeof pregledMjeseca>>(), [podaci, sada, serije]); // eslint-disable-line react-hooks/exhaustive-deps
  const mjesecSvi = (m: string) => {
    if (!svi.has(m)) svi.set(m, pregledMjeseca(podaci, m, sada, serije));
    return svi.get(m)!;
  };
  const pregled = (m: string) => filtrirajMjesec(mjesecSvi(m), platitelj, zadani);
  const [odabran, setOdabran] = useState(sada);
  const [raspon, setRaspon] = useState<number>(24);
  const [placanje, setPlacanje] = useState<Partial<Placanje> | null>(null);
  const [ocitanje, setOcitanje] = useState<string | null>(null);
  const [odvoz, setOdvoz] = useState<string | null>(null);
  const brojila = podaci.rezije.filter((r) => r.aktivna && (r.vrsta === 'struja' || r.vrsta === 'voda')).sort((a, b) => a.redoslijed - b.redoslijed);
  const smeca = podaci.rezije.filter((r) => r.aktivna && r.vrsta === 'smece');

  const prvi = prviMjesec(podaci) ?? sada;
  const zadnji = dodajMjesece(sada, unaprijed);
  const mjeseci = useMemo(() => {
    const od = [dodajMjesece(sada, -raspon + 1), prvi].sort()[1];
    return rasponMjeseci(od, zadnji).map(pregled);
  }, [svi, platitelj, raspon, prvi, zadnji]); // eslint-disable-line react-hooks/exhaustive-deps
  const gr = grupe(podaci);
  const grafPodaci = mjeseci.map((m) => {
    const o: Record<string, number | string | boolean> = {
      mjesec: m.mjesec,
      procjena: m.mjesec > sada || (m.mjesec === sada && m.ocekivano > 0),
    };
    for (const g of gr) {
      const st = m.stavke.filter((s) => s.rezija.grupa === g);
      const zbroj = (x: typeof st) => round2(x.reduce((a, s) => a + s.iznos + s.naknada, 0));
      o[g] = zbroj(st.filter((s) => s.status !== 'ocekivano'));
      o[g + NEPLACENO] = zbroj(st.filter((s) => s.status === 'ocekivano'));
    }
    return o as { mjesec: string; procjena: boolean } & Record<string, number>;
  });

  const ovaj = pregled(odabran);
  // označene režije za informativni zbroj (vrijedi i kad se promijeni mjesec)
  const [oznacene, setOznacene] = useState<Set<string>>(() => new Set());
  const oznaci = (id: string) =>
    setOznacene((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const oznaceneStavke = ovaj.stavke.filter((s) => oznacene.has(s.rezija.id));
  const zbrojOznacenih = round2(oznaceneStavke.reduce((a, s) => a + s.iznos + s.naknada, 0));
  const sveOznacene = ovaj.stavke.length > 0 && oznaceneStavke.length === ovaj.stavke.length;
  const sljedeci = pregled(dodajMjesece(sada, 1));
  const tekuci = pregled(sada);
  const neplaceno = tekuci.stavke.filter((s) => s.status === 'ocekivano');
  const prosli12 = rasponMjeseci(dodajMjesece(sada, -12), dodajMjesece(sada, -1)).map((m) => pregled(m).ukupno);
  const raspodjela = imaPlatitelje(podaci) && platitelj === null ? poPlatiteljima(mjesecSvi(odabran), platitelji) : [];
  const sPlatiteljima = raspodjela.filter((x) => x.mjesec.ukupno > 0);
  const prosjek = prosli12.reduce((a, x) => a + x, 0) / Math.max(1, prosli12.length);

  const struja = podaci.rezije.find((r) => r.vrsta === 'struja' && r.aktivna);
  const prag = struja && serije.get(struja.id) ? trenutniPrag(podaci, serije.get(struja.id)!, sada) : undefined;

  const plati = (s: StavkaMjeseca) => {
    const r = s.rezija;
    setPlacanje({
      rezijaId: r.id,
      datum: odabran === mjesec(danas()) ? danas() : datumUMjesecu(odabran, r.danPlacanja ?? 1),
      zaMjesec: mjesecZaPlacanje(r, odabran),
      iznos: s.iznos,
      naknada: s.naknada || undefined,
      platitelj: s.rezija.platitelj,
    });
  };

  return (
    <div className="stranica">
      <div className="naslov-stranice">
        <h1>Pregled</h1>
        <div className="akcije">
          {brojila.map((r) => (
            <button key={r.id} onClick={() => setOcitanje(r.id)}>
              {gumbOcitanja(r)}
            </button>
          ))}
          {smeca.map((r) => (
            <button key={r.id} onClick={() => setOdvoz(r.id)}>
              + Odvoz{smeca.length > 1 ? ` (${r.naziv})` : ''}
            </button>
          ))}
          <button className="primarno" onClick={() => setPlacanje({})}>
            + Plaćanje
          </button>
        </div>
      </div>

      <Podsjetnici />

      {imaPlatitelje(podaci) && (
        <div className="filteri">
          <span className="muted mali">Platitelj</span>
          <PlatiteljFilter />
          {platitelj !== null && <span className="muted mali">ukupno za sve ovaj mjesec: {eur(mjesecSvi(sada).ukupno)}</span>}
        </div>
      )}

      <div className="plocice">
        <button
          className="plocica klik istaknuta"
          onClick={() => {
            setOdabran(sada);
            document.getElementById('popis-mjeseca')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        >
          <span className="plocica-naslov">Još za platiti · {nazivMjeseca(sada)}</span>
          <span className="plocica-broj">{eur(tekuci.ocekivano)}</span>
          <span className="plocica-opis">
            {neplaceno.length === 0
              ? 'sve je plaćeno ✓'
              : `${neplaceno.length} ${neplaceno.length === 1 ? 'račun' : 'računa'}: ${neplaceno
                  .slice(0, 4)
                  .map((s) => s.rezija.naziv)
                  .join(', ')}${neplaceno.length > 4 ? ` i još ${neplaceno.length - 4}` : ''}`}
          </span>
        </button>
        <div className="plocica">
          <span className="plocica-naslov">Ovaj mjesec · {nazivMjeseca(sada)}</span>
          <span className="plocica-broj">{eur(tekuci.ukupno)}</span>
          <span className="plocica-opis">
            procjena za {nazivMjeseca(dodajMjesece(sada, 1))}: {eur(sljedeci.ukupno)}
          </span>
        </div>
        <div className="plocica">
          <span className="plocica-naslov">Prosjek zadnjih 12 mj.</span>
          <span className="plocica-broj">{eur(prosjek)}</span>
          <span className="plocica-opis">godišnje {eur(prosli12.reduce((a, x) => a + x, 0))}</span>
        </div>
        {prag && (
          <button className="plocica klik" onClick={() => props.idi({ stranica: 'rezija', id: struja!.id })}>
            <span className="plocica-naslov">Struja · prag {broj(prag.prag)} kWh</span>
            <span className="plocica-broj">
              {broj(prag.stvarno)} <small>kWh</small>
            </span>
            <span className="plocica-opis">
              {nazivMjeseca(prag.od).split(' ')[0]} – {nazivMjeseca(prag.do)} · procjena {broj(prag.procjena)}
              {prag.procjena > prag.prag && <Oznaka vrsta="upozorenje">iznad praga</Oznaka>}
            </span>
            <span className="traka" aria-hidden>
              <span
                style={{
                  width: `${Math.min(100, (prag.stvarno / prag.prag) * 100)}%`,
                }}
              />
              <span
                className="procjena"
                style={{
                  width: `${Math.max(0, Math.min(100, ((prag.procjena - prag.stvarno) / prag.prag) * 100))}%`,
                }}
              />
            </span>
          </button>
        )}
      </div>

      <Kartica
        naslov="Mjesečni troškovi"
        akcije={
          <div className="graf-izbori">
            <span className="muted mali">unatrag</span>
            <div className="segment" role="group" aria-label="Razdoblje unatrag">
              {RASPONI.map((r) => (
                <button key={r.id} className={raspon === r.id ? 'aktivno' : ''} onClick={() => setRaspon(r.id)}>
                  {r.naziv}
                </button>
              ))}
            </div>
            <span className="muted mali">procjena</span>
            <div className="segment" role="group" aria-label="Procjena unaprijed">
              {UNAPRIJED.map((r) => (
                <button key={r.id} className={unaprijed === r.id ? 'aktivno' : ''} onClick={() => setUnaprijed(r.id)}>
                  {r.naziv}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <MjesecniGraf
          podaci={grafPodaci}
          serije={gr.filter((g) => grafPodaci.some((d) => d[g] + d[g + NEPLACENO] > 0)).map((g) => ({ kljuc: g, boja: bojaGrupe(podaci, g) }))}
          odabran={odabran}
          klik={setOdabran}
        />
      </Kartica>

      <div id="popis-mjeseca" />
      <Kartica
        naslov={<MjesecBirac mjesec={odabran} promjena={setOdabran} min={prvi} max={zadnji} />}
        akcije={
          <span className="zbroj">
            {sPlatiteljima.length > 1 && sPlatiteljima.map((x) => (
              <Preostalo key={x.platitelj} naziv={x.platitelj} m={x.mjesec} />
            ))}
            <Preostalo naziv={platitelj ?? 'ukupno'} m={ovaj} />
            {platitelj !== null && <Preostalo naziv="svi" m={mjesecSvi(odabran)} />}
          </span>
        }
      >
        <div className="tablica-omot">
          <Povlacenje
            spusteno={(id, naId, _d, ispod) =>
              izmijeni((p) => ({
                ...p,
                postavke: { ...p.postavke, bojeGrupa: zamrzniBoje(p) },
                rezije: premjestiReziju(p.rezije, id.slice(2), naId.slice(2), ispod),
              }))
            }
          >
            <table className="tablica">
              <thead>
                <tr>
                  <th className="oznaci">
                    <input
                      type="checkbox"
                      aria-label="Označi sve"
                      checked={sveOznacene}
                      onChange={() => setOznacene(sveOznacene ? new Set() : new Set(ovaj.stavke.map((s) => s.rezija.id)))}
                    />
                  </th>
                  <th>Režija</th>
                  <th>Status</th>
                  <th className="br">Iznos</th>
                  <th className="br sakrij-mob">Naknada</th>
                  {imaPlatitelje(podaci) && <th className="sakrij-mob">Platitelj</th>}
                  <th className="sakrij-mob">Napomena</th>
                  <th />
                </tr>
              </thead>
              <SortableContext items={ovaj.stavke.map((s) => `r:${s.rezija.id}`)} strategy={verticalListSortingStrategy}>
                <tbody>
                  {ovaj.stavke.map((s) => (
                    <RedPovlacenja
                      key={s.rezija.id}
                      id={`r:${s.rezija.id}`}
                      grupa={s.rezija.grupa}
                      className={`klik${oznacene.has(s.rezija.id) ? ' oznaceno' : ''}`}
                      onClick={() => props.idi({ stranica: 'rezija', id: s.rezija.id })}
                      rucka={(rucka) => (
                        <>
                          <td
                            className="oznaci"
                            onClick={(e) => {
                              e.stopPropagation();
                              oznaci(s.rezija.id);
                            }}
                          >
                            <input type="checkbox" aria-label={`Označi ${s.rezija.naziv}`} checked={oznacene.has(s.rezija.id)} readOnly tabIndex={-1} />
                          </td>
                          <td className="s-ruckom">
                            {rucka}
                            <span
                              className="tocka"
                              style={{
                                background: bojaGrupe(podaci, s.rezija.grupa),
                              }}
                            />
                            {s.rezija.naziv}
                          </td>
                          <td>
                            {s.status === 'placeno' && <Oznaka vrsta="placeno">plaćeno</Oznaka>}
                            {s.status === 'ocekivano' && <OznakaRoka r={s.rezija} m={odabran} />}
                            {s.status === 'automatski' && <Oznaka vrsta="automatski">rata</Oznaka>}
                          </td>
                          <td className="br">
                            {s.status === 'ocekivano' ? '~' : ''}
                            {eur(s.iznos)}
                          </td>
                          <td className="br muted sakrij-mob">{s.naknada ? eur(s.naknada) : ''}</td>
                          {imaPlatitelje(podaci) && <td className="muted sakrij-mob">{platiteljiStavke(s, zadani).join(', ')}</td>}
                          <td className="muted sakrij-mob">
                            {s.napomena ??
                              s.placanja
                                .map((x) => x.napomena)
                                .filter(Boolean)
                                .join('; ')}
                          </td>
                          <td className="br">
                            {s.status === 'ocekivano' && (
                              <button
                                className="malo"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  plati(s);
                                }}
                              >
                                Plati
                              </button>
                            )}
                          </td>
                        </>
                      )}
                    />
                  ))}
                  {!ovaj.stavke.length && (
                    <tr>
                      <td colSpan={8} className="prazno">
                        Nema troškova u ovom mjesecu.
                      </td>
                    </tr>
                  )}
                </tbody>
              </SortableContext>
            </table>
          </Povlacenje>
        </div>
        {oznaceneStavke.length > 0 && (
          <div className="zbroj-oznacenih" role="status">
            <span>
              Označeno {oznaceneStavke.length} · zbroj <b>{eur(zbrojOznacenih)}</b>
              {(() => {
                const napomene = [
                  oznaceneStavke.some((s) => s.status === 'ocekivano') && 's procjenama',
                  oznaceneStavke.some((s) => s.naknada > 0) && 's naknadama',
                ].filter(Boolean);
                return napomene.length ? <span className="muted mali"> ({napomene.join(', ')})</span> : null;
              })()}
            </span>
            <button className="tekst-gumb" onClick={() => setOznacene(new Set())}>
              Poništi
            </button>
          </div>
        )}
      </Kartica>

      {placanje && <PlacanjeForma pocetno={placanje} zatvori={() => setPlacanje(null)} />}
      {odvoz && <OdvozForma rezijaId={odvoz} zatvori={() => setOdvoz(null)} />}
      {ocitanje && <OcitanjeForma rezijaId={ocitanje} zatvori={() => setOcitanje(null)} />}
    </div>
  );
}

/** Redak tablice koji se povlači za ručku (u prvoj ćeliji s nazivom). */
function RedPovlacenja(props: { id: string; grupa: string; className: string; onClick: () => void; rucka: (r: ReactNode) => ReactNode }) {
  const p = usePovlacenje(props.id, { vrsta: 'rezija', grupa: props.grupa });
  return (
    <tr ref={p.ref} style={p.stil} className={`${props.className}${p.vuce ? ' vuce' : ''}${p.umetni}`} onClick={props.onClick}>
      {props.rucka(p.rucka)}
    </tr>
  );
}

/** Preostalo za platiti, a u zagradi plaćeno od ukupnog. */
function Preostalo(props: { naziv: string; m: { placeno: number; ocekivano: number; ukupno: number } }) {
  const { placeno, ocekivano, ukupno } = props.m;
  return (
    <span>
      {props.naziv} <b>{eur(ocekivano)}</b>
      {placeno > 0 && (
        <span className="muted">
          {' '}
          (plaćeno {eur(placeno)} od {eur(ukupno)})
        </span>
      )}
    </span>
  );
}

/** Očekivano plaćanje: dan dospijeća, žuto kad se približava, crveno na dan dospijeća i poslije. */
function OznakaRoka(props: { r: Rezija; m: string }) {
  if (!props.r.danPlacanja) return <Oznaka vrsta="ocekivano">očekivano</Oznaka>;
  const rok = rokPlacanja(props.r, props.m);
  const d = danas();
  const klasa = rok <= d ? 'kasni' : dodajDane(rok, -(props.r.obavijestDana ?? ZADANO_DANA_OBAVIJESTI)) <= d ? 'uskoro' : undefined;
  return (
    <Oznaka vrsta="ocekivano" klasa={klasa}>
      {Number(rok.slice(8, 10))}.{Number(rok.slice(5, 7))}.
    </Oznaka>
  );
}
