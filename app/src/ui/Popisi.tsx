import { useRef, useState } from 'react';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
  imaPlatitelje,
  poredaneRezije,
  premjestiGrupu,
  premjestiReziju,
  preimenujGrupu,
  otvorenPlan,
  platiteljPlacanja,
  rataZa,
  stanjeOtplate,
  zadaniPlatitelj,
} from '../domain/calc';
import { eur, godina, mjesec, nazivMjeseca, prikazDatuma } from '../domain/dates';
import { VRSTE, type Rezija, type Vrsta } from '../domain/types';
import { useStanje } from '../state';
import { bojaGrupe, cssBoje, Kartica, Modal, Oznaka, PALETA, Polje, PlatiteljFilter, prazneGrupe, useKlikIzvan, zamrzniBoje } from './common';
import { PopisPlacanja } from './Placanja';
import { RezijaForma } from './Rezija';
import { Povlacenje, usePovlacenje, type PodaciPovlacenja } from './Poredak';
import type { Ruta } from '../App';

export function RezijeStranica(props: { idi: (r: Ruta) => void }) {
  const { podaci, izmijeni } = useStanje();
  const [nova, setNova] = useState(false);
  const [novaGrupa, setNovaGrupa] = useState<string | null>(null);
  const [neaktivne, setNeaktivne] = useState(false);
  const vidljiva = (r: Rezija) => r.vrsta !== 'obrok' && r.vrsta !== 'kredit' && (neaktivne || r.aktivna);
  const lista = poredaneRezije(podaci.rezije.filter(vidljiva));
  const grupe = [...new Set(lista.map((r) => r.grupa))];
  const prazne = prazneGrupe(podaci);
  const brojNeaktivnih = podaci.rezije.filter((r) => !r.aktivna && r.vrsta !== 'obrok' && r.vrsta !== 'kredit').length;
  const spusteno = (id: string, naId: string, d: PodaciPovlacenja) =>
    izmijeni((p) => {
      const postavke = { ...p.postavke, bojeGrupa: zamrzniBoje(p) };
      if (d.vrsta === 'grupa') return { ...p, postavke, rezije: premjestiGrupu(p.rezije, id.slice(2), naId.slice(2)) };
      if (naId.startsWith('g:')) {
        // spušteno na praznu grupu
        const kraj = Math.max(0, ...p.rezije.map((x) => x.redoslijed)) + 1;
        return { ...p, postavke, rezije: p.rezije.map((x) => (x.id === id.slice(2) ? { ...x, grupa: naId.slice(2), redoslijed: kraj } : x)) };
      }
      return { ...p, postavke, rezije: premjestiReziju(p.rezije, id.slice(2), naId.slice(2)) };
    });
  const dodajGrupu = () => {
    const ime = novaGrupa?.trim();
    if (!ime) return;
    setNovaGrupa(null);
    if (grupe.includes(ime) || prazne.includes(ime) || podaci.rezije.some((r) => r.grupa === ime)) return;
    izmijeni((p) => {
      const boje = zamrzniBoje(p);
      const slobodna = PALETA.find((b) => !Object.values(boje).includes(b)) ?? PALETA[PALETA.length - 1];
      return { ...p, postavke: { ...p.postavke, bojeGrupa: { ...boje, [ime]: slobodna } } };
    });
  };
  return (
    <div className="stranica">
      <div className="naslov-stranice">
        <h1>Režije</h1>
        <div className="akcije">
          <button onClick={() => setNovaGrupa('')}>+ Nova grupa</button>
          <button className="primarno" onClick={() => setNova(true)}>
            + Nova režija
          </button>
        </div>
      </div>
      <Povlacenje spusteno={spusteno}>
        <SortableContext items={[...grupe, ...prazne].map((g) => `g:${g}`)} strategy={verticalListSortingStrategy}>
          {grupe.map((g) => (
            <GrupaKartica key={g} grupa={g} rezije={lista.filter((r) => r.grupa === g)} idi={props.idi} />
          ))}
          {prazne.map((g) => (
            <GrupaKartica key={g} grupa={g} rezije={[]} idi={props.idi} />
          ))}
        </SortableContext>
      </Povlacenje>
      {brojNeaktivnih > 0 && (
        <button className="tekst-gumb" onClick={() => setNeaktivne(!neaktivne)}>
          {neaktivne ? 'Sakrij neaktivne' : `Prikaži neaktivne (${brojNeaktivnih})`}
        </button>
      )}
      {nova && <RezijaForma zatvori={() => setNova(false)} nakon={(id) => id && props.idi({ stranica: 'rezija', id })} />}
      {novaGrupa !== null && (
        <Modal naslov="Nova grupa" zatvori={() => setNovaGrupa(null)}>
          <div className="forma">
            <Polje oznaka="Naziv" siroko>
              <input autoFocus value={novaGrupa} onChange={(e) => setNovaGrupa(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && dodajGrupu()} />
            </Polje>
          </div>
          <footer className="modal-podnozje">
            <span className="razmak" />
            <button onClick={() => setNovaGrupa(null)}>Odustani</button>
            <button className="primarno" disabled={!novaGrupa.trim()} onClick={dodajGrupu}>
              Dodaj
            </button>
          </footer>
        </Modal>
      )}
    </div>
  );
}

function GrupaKartica(props: { grupa: string; rezije: Rezija[]; idi: (r: Ruta) => void; obroci?: boolean }) {
  const { podaci, izmijeni } = useStanje();
  const g = props.grupa;
  const prazna = props.rezije.length === 0;
  const p = usePovlacenje(`g:${g}`, { vrsta: 'grupa', grupa: g, prazna });
  const [boje, setBoje] = useState(false);
  const [ime, setIme] = useState<string | null>(null);
  const okvir = useRef<HTMLSpanElement>(null);
  useKlikIzvan(okvir, boje, () => setBoje(false));
  const boja = bojaGrupe(podaci, g);
  const postaviBoju = (b: string) => izmijeni((d) => ({ ...d, postavke: { ...d.postavke, bojeGrupa: { ...zamrzniBoje(d), [g]: b } } }));
  const preimenuj = () => {
    const novo = ime?.trim();
    setIme(null);
    if (novo && novo !== g) izmijeni((d) => preimenujGrupu({ ...d, postavke: { ...d.postavke, bojeGrupa: zamrzniBoje(d) } }, g, novo));
  };
  const obrisi = () =>
    izmijeni((d) => {
      const bojeGrupa = { ...d.postavke.bojeGrupa };
      delete bojeGrupa[g];
      return { ...d, postavke: { ...d.postavke, bojeGrupa } };
    });
  return (
    <div ref={p.ref} style={p.stil} className={p.vuce ? 'vuce' : undefined}>
      <Kartica
        naslov={
          <>
            {p.rucka}
            <span className="boja-grupe" ref={okvir}>
              <button className="tocka-gumb" aria-label={`Boja grupe ${g}`} aria-expanded={boje} onClick={() => setBoje(!boje)}>
                <span className="tocka" style={{ background: boja }} />
              </button>
              {boje && (
                <span className="izbor-boja" aria-label="Boja grupe">
                  {PALETA.map((b) => (
                    <button
                      key={b}
                      aria-label={`boja ${b.slice(1)}`}
                      aria-pressed={boja === cssBoje(b)}
                      className={boja === cssBoje(b) ? 'odabrana' : ''}
                      style={{ background: cssBoje(b) }}
                      onClick={() => {
                        postaviBoju(b);
                        setBoje(false);
                      }}
                    />
                  ))}
                  <label className="vlastita-boja" title="Druga boja">
                    <input type="color" value={/^#/.test(boja) ? boja : '#888888'} onChange={(e) => postaviBoju(e.target.value)} />
                  </label>
                </span>
              )}
            </span>
            {ime === null ? (
              <button className="naziv-grupe" title="Promijeni naziv" onClick={() => setIme(g)}>
                {g}
              </button>
            ) : (
              <input
                className="naziv-grupe-unos"
                autoFocus
                value={ime}
                onChange={(e) => setIme(e.target.value)}
                onBlur={preimenuj}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') preimenuj();
                  if (e.key === 'Escape') setIme(null);
                }}
              />
            )}
          </>
        }
        akcije={
          prazna ? (
            <button className="malo" onClick={obrisi}>
              Obriši grupu
            </button>
          ) : undefined
        }
      >
        {prazna ? (
          <p className="muted prazna-grupa">Prazna grupa</p>
        ) : (
          <div className="popis">
            <SortableContext items={props.rezije.map((r) => `r:${r.id}`)} strategy={verticalListSortingStrategy}>
              {props.rezije.map((r) => (props.obroci ? <ObrokRed key={r.id} r={r} idi={props.idi} /> : <RezijaRed key={r.id} r={r} idi={props.idi} />))}
            </SortableContext>
          </div>
        )}
      </Kartica>
    </div>
  );
}

function RezijaRed(props: { r: Rezija; idi: (r: Ruta) => void }) {
  const { podaci } = useStanje();
  const { r } = props;
  const p = usePovlacenje(`r:${r.id}`, { vrsta: 'rezija', grupa: r.grupa });
  const z = podaci.placanja
    .filter((x) => x.rezijaId === r.id)
    .sort((a, b) => (a.datum < b.datum ? -1 : 1))
    .pop();
  return (
    <div ref={p.ref} style={p.stil} className={`popis-red${p.vuce ? ' vuce' : ''}`}>
      {p.rucka}
      <button className="popis-stavka" onClick={() => props.idi({ stranica: 'rezija', id: r.id })}>
        <span className="popis-naziv">
          {r.naziv}
          {!r.aktivna && <Oznaka vrsta="neutralno">neaktivna</Oznaka>}
        </span>
        <span className="muted">{VRSTE.find((v) => v.id === r.vrsta)?.naziv}</span>
        <span className="br">
          {z ? (
            <>
              {eur(z.iznos)} <span className="muted mali">{prikazDatuma(z.datum)}</span>
            </>
          ) : (
            <span className="muted">–</span>
          )}
        </span>
      </button>
    </div>
  );
}

const jeObrok = (r: Rezija) => r.vrsta === 'obrok' || r.vrsta === 'kredit';

function ObrokRed(props: { r: Rezija; idi: (r: Ruta) => void; bezPovlacenja?: boolean }) {
  const { podaci, sada } = useStanje();
  const { r } = props;
  const p = usePovlacenje(`r:${r.id}`, { vrsta: 'rezija', grupa: r.grupa });
  const s = stanjeOtplate(podaci, r, sada);
  const otv = otvorenPlan(r);
  return (
    <div ref={props.bezPovlacenja ? undefined : p.ref} style={props.bezPovlacenja ? undefined : p.stil} className={`popis-red${p.vuce ? ' vuce' : ''}`}>
      {!props.bezPovlacenja && p.rucka}
      <button className="popis-stavka obrok" onClick={() => props.idi({ stranica: 'rezija', id: r.id })}>
        <span className="popis-naziv">
          {r.naziv} <span className="muted mali">{r.vrsta === 'kredit' ? 'kredit' : 'obroci'}</span>
        </span>
        <span>
          {otv ? (
            <Oznaka vrsta="upozorenje">kraj nije upisan</Oznaka>
          ) : (
            <>
              <span className="traka mala" aria-hidden>
                <span style={{ width: `${(s.placenoRata / Math.max(1, s.plan.length)) * 100}%` }} />
              </span>
              <span className="muted mali">
                {s.placenoRata}/{s.plan.length} · do {s.zavrsava ? nazivMjeseca(s.zavrsava) : ''}
              </span>
            </>
          )}
        </span>
        <span className="br">
          {eur(rataZa(podaci.promjeneRata, r, sada).iznos)}
          {!otv && s.preostaloIznos > 0 && <span className="muted mali"> · još {eur(s.preostaloIznos)}</span>}
        </span>
      </button>
    </div>
  );
}

export function ObrociStranica(props: { idi: (r: Ruta) => void }) {
  const { podaci, izmijeni, sada } = useStanje();
  const [nova, setNova] = useState<Vrsta | null>(null);
  const [pokaziZavrsene, setPokaziZavrsene] = useState(false);
  const lista = poredaneRezije(podaci.rezije.filter(jeObrok));
  const aktivni = lista.filter((r) => r.aktivna && (otvorenPlan(r) || (stanjeOtplate(podaci, r, sada).zavrsava ?? '') >= sada));
  const zavrseni = lista
    .filter((r) => !aktivni.includes(r))
    .sort((a, b) => ((stanjeOtplate(podaci, a, sada).zavrsava ?? '') < (stanjeOtplate(podaci, b, sada).zavrsava ?? '') ? 1 : -1));
  const grupe = [...new Set(aktivni.map((r) => r.grupa))];
  const rata = (r: Rezija) => rataZa(podaci.promjeneRata, r, sada).iznos;
  const mjesecno = aktivni.reduce((a, r) => a + rata(r), 0);
  const zbroj = (v: 'kredit' | 'obrok') => {
    const rs = aktivni.filter((r) => r.vrsta === v);
    return {
      broj: rs.length,
      mjesecno: rs.reduce((a, r) => a + rata(r), 0),
      preostalo: rs.reduce((a, r) => a + (otvorenPlan(r) ? 0 : stanjeOtplate(podaci, r, sada).preostaloIznos), 0),
    };
  };
  const krediti = zbroj('kredit');
  const obroci = zbroj('obrok');
  const spusteno = (id: string, naId: string, d: PodaciPovlacenja) =>
    izmijeni((p) => ({
      ...p,
      postavke: { ...p.postavke, bojeGrupa: zamrzniBoje(p) },
      rezije: d.vrsta === 'grupa' ? premjestiGrupu(p.rezije, id.slice(2), naId.slice(2)) : premjestiReziju(p.rezije, id.slice(2), naId.slice(2)),
    }));

  return (
    <div className="stranica">
      <div className="naslov-stranice">
        <h1>Obroci i krediti</h1>
        <div className="akcije">
          <button onClick={() => setNova('kredit')}>+ Kredit</button>
          <button className="primarno" onClick={() => setNova('obrok')}>
            + Obročna otplata
          </button>
        </div>
      </div>
      <div className="plocice">
        <div className="plocica">
          <span className="plocica-naslov">Mjesečno na rate</span>
          <span className="plocica-broj">{eur(mjesecno)}</span>
          <span className="plocica-opis">{aktivni.length} aktivnih</span>
        </div>
        <div className="plocica">
          <span className="plocica-naslov">Ukupno krediti</span>
          <span className="plocica-broj">{eur(krediti.preostalo)}</span>
          <span className="plocica-opis">
            mjesečno {eur(krediti.mjesecno)} · {krediti.broj} aktivnih
          </span>
        </div>
        <div className="plocica">
          <span className="plocica-naslov">Ukupno obroci</span>
          <span className="plocica-broj">{eur(obroci.preostalo)}</span>
          <span className="plocica-opis">
            mjesečno {eur(obroci.mjesecno)} · {obroci.broj} aktivnih
          </span>
        </div>
      </div>
      {!aktivni.length && <p className="muted">Nema aktivnih otplata.</p>}
      <Povlacenje spusteno={spusteno} unutarGrupe>
        <SortableContext items={grupe.map((g) => `g:${g}`)} strategy={verticalListSortingStrategy}>
          {grupe.map((g) => (
            <GrupaKartica key={g} grupa={g} rezije={aktivni.filter((r) => r.grupa === g)} idi={props.idi} obroci />
          ))}
        </SortableContext>
      </Povlacenje>
      {zavrseni.length > 0 && (
        <Kartica
          naslov="Završeni"
          akcije={
            <button className="tekst-gumb" onClick={() => setPokaziZavrsene(!pokaziZavrsene)}>
              {pokaziZavrsene ? 'Sakrij' : `Prikaži (${zavrseni.length})`}
            </button>
          }
        >
          {pokaziZavrsene && (
            <div className="popis">
              {zavrseni.map((r) => (
                <ObrokRed key={r.id} r={r} idi={props.idi} bezPovlacenja />
              ))}
            </div>
          )}
        </Kartica>
      )}
      {nova && <RezijaForma vrsta={nova} zatvori={() => setNova(null)} nakon={(id) => id && props.idi({ stranica: 'rezija', id })} />}
    </div>
  );
}

export function PovijestStranica() {
  const { podaci, platitelj } = useStanje();
  const zadani = zadaniPlatitelj(podaci);
  const odabrana = podaci.placanja.filter((p) => platitelj === null || platiteljPlacanja(p, zadani) === platitelj);
  const godine = [...new Set(podaci.placanja.map((p) => godina(mjesec(p.datum))))].sort().reverse();
  return (
    <div className="stranica">
      <div className="naslov-stranice">
        <h1>Sva plaćanja</h1>
      </div>
      {imaPlatitelje(podaci) && (
        <div className="filteri">
          <span className="muted mali">Platitelj</span>
          <PlatiteljFilter />
        </div>
      )}
      <div className="plocice">
        {godine.slice(0, 4).map((g) => {
          const sve = odabrana.filter((p) => p.datum.startsWith(String(g)));
          const ukupnoSvi =
            platitelj === null
              ? undefined
              : podaci.placanja
                  .filter((p) => p.datum.startsWith(String(g)) && !podaci.rezije.some((r) => r.id === p.rezijaId && r.vrsta === 'jednokratno'))
                  .reduce((a, p) => a + p.iznos + (p.naknada ?? 0), 0);
          const jednokratno = new Set(podaci.rezije.filter((r) => r.vrsta === 'jednokratno').map((r) => r.id));
          const redovno = sve.filter((p) => !jednokratno.has(p.rezijaId)).reduce((a, p) => a + p.iznos + (p.naknada ?? 0), 0);
          const jedn = sve.filter((p) => jednokratno.has(p.rezijaId)).reduce((a, p) => a + p.iznos, 0);
          return (
            <div key={g} className="plocica">
              <span className="plocica-naslov">{g}.</span>
              <span className="plocica-broj">{eur(redovno)}</span>
              <span className="plocica-opis">
                {ukupnoSvi !== undefined && (
                  <>
                    {platitelj} · svi {eur(ukupnoSvi)}
                  </>
                )}
                {ukupnoSvi === undefined && (jedn > 0 ? `+ jednokratno ${eur(jedn)}` : 'redovni troškovi')}
              </span>
            </div>
          );
        })}
      </div>
      <Kartica>
        <PopisPlacanja limit={60} platitelj={platitelj} />
      </Kartica>
    </div>
  );
}
